import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import { type Model, Types } from 'mongoose';
import { INTERNAL_SERVICE_HEADER } from '@dmarket/common';
import type { CreateOrderDto } from './order.dto';
import {
  Order,
  OrderStatus,
  VALID_ORDER_TRANSITIONS,
  type OrderDocument,
} from './order.schema';

interface ReservedCouponResponse {
  redemptionId: string;
  couponId: string;
  code: string;
  discountAmountInPaise: number;
  freeDelivery: boolean;
}

@Injectable()
export class OrderService {
  private readonly authServiceUrl = process.env['AUTH_SERVICE_URL'] ?? 'http://localhost:4001';
  private readonly promotionServiceUrl =
    process.env['PROMOTION_SERVICE_URL'] ?? 'http://localhost:4009';
  private readonly internalSecret = process.env['INTERNAL_SERVICE_SECRET'] ?? '';

  constructor(@InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>) {}

  async resolveUserId(req: Request): Promise<string> {
    const authHeader = req.headers.authorization;
    const cookieHeader = req.headers.cookie;

    if (!authHeader && !cookieHeader) {
      throw new UnauthorizedException('Authentication required to access orders');
    }

    try {
      const headers: Record<string, string> = {};
      if (authHeader) headers['authorization'] = authHeader;
      if (cookieHeader) headers['cookie'] = cookieHeader;

      const res = await fetch(`${this.authServiceUrl}/api/v1/auth/me`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5_000),
      });

      if (!res.ok) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      const payload = (await res.json()) as { data?: { sub?: string } };
      if (!payload.data?.sub) {
        throw new UnauthorizedException('Invalid session claims');
      }
      return payload.data.sub;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Unable to verify authentication session');
    }
  }

  private generateOrderNumber(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `DM-${y}${m}${d}-${suffix}`;
  }

  private async callPromotionInternal<T>(
    path: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.promotionServiceUrl}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [INTERNAL_SERVICE_HEADER]: this.internalSecret,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6_000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'Promotion service is temporarily unavailable. Please try again.',
      );
    }

    const payload = (await res.json().catch(() => ({}))) as {
      data?: T;
      message?: string;
    };

    if (!res.ok) {
      throw new BadRequestException(payload.message ?? 'Unable to process coupon');
    }

    return payload.data as T;
  }

  async createOrder(userId: string, dto: CreateOrderDto) {
    const deliveryMethod = dto.deliveryMethod ?? 'standard';
    const items = dto.items.map((item) => ({
      productId: item.productId,
      sku: item.sku ?? `SKU-${item.productId.toUpperCase()}`,
      sellerId: item.sellerId ?? 'dmarket-verified-seller',
      titleSnapshot: item.titleSnapshot,
      unitPriceInPaise: item.unitPriceInPaise,
      quantity: item.quantity,
      imageSnapshot: item.imageSnapshot,
    }));

    const subtotalInPaise = items.reduce(
      (sum, item) => sum + item.unitPriceInPaise * item.quantity,
      0,
    );
    const baseDeliveryChargeInPaise =
      deliveryMethod === 'express' ? 9900 : subtotalInPaise >= 49900 ? 0 : 4900;

    // Pre-generate ObjectId so coupon reservation binds cleanly to the exact order ID
    const orderObjectId = new Types.ObjectId();
    const orderNumber = this.generateOrderNumber();

    let couponSnapshot: {
      couponId?: string;
      couponCode?: string;
      couponDiscountInPaise: number;
      couponFreeDelivery: boolean;
      couponRedemptionId?: string;
      couponRedemptionStatus?: 'RESERVED';
    } = {
      couponDiscountInPaise: 0,
      couponFreeDelivery: false,
    };

    const normalizedCouponCode = dto.couponCode?.trim().toUpperCase();
    if (normalizedCouponCode) {
      const reserved = await this.callPromotionInternal<ReservedCouponResponse>(
        '/api/v1/coupons/internal/reserve',
        {
          code: normalizedCouponCode,
          userId,
          orderId: String(orderObjectId),
          orderNumber,
          subtotalInPaise,
          deliveryChargeInPaise: baseDeliveryChargeInPaise,
        },
      );

      couponSnapshot = {
        couponId: reserved.couponId,
        couponCode: reserved.code,
        couponDiscountInPaise: reserved.discountAmountInPaise,
        couponFreeDelivery: reserved.freeDelivery,
        couponRedemptionId: reserved.redemptionId,
        couponRedemptionStatus: 'RESERVED',
      };
    }

    const deliveryChargeInPaise = couponSnapshot.couponFreeDelivery
      ? 0
      : baseDeliveryChargeInPaise;
    const totalInPaise = Math.max(
      0,
      subtotalInPaise - couponSnapshot.couponDiscountInPaise + deliveryChargeInPaise,
    );

    try {
      const created = await this.orderModel.create({
        _id: orderObjectId,
        orderNumber,
        userId,
        status: OrderStatus.PENDING,
        paymentStatus: 'PENDING_PAYMENT',
        deliveryMethod,
        items,
        shippingAddress: dto.shippingAddress,
        subtotalInPaise,
        deliveryChargeInPaise,
        ...couponSnapshot,
        totalInPaise,
      });

      return created.toObject();
    } catch (err) {
      // Compensate coupon reservation if order creation fails
      if (couponSnapshot.couponCode) {
        await this.callPromotionInternal('/api/v1/coupons/internal/release', {
          orderId: String(orderObjectId),
          couponId: couponSnapshot.couponId,
          reason: 'ORDER_CREATION_FAILED',
        }).catch(() => {});
      }
      throw err;
    }
  }

  async confirmOrderPayment(userId: string, id: string) {
    const order = await this.orderModel.findOne({ _id: id, userId });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.paymentStatus === 'PAID' && order.status === OrderStatus.CONFIRMED) {
      return order.toObject();
    }

    if (!VALID_ORDER_TRANSITIONS[order.status].includes(OrderStatus.CONFIRMED)) {
      throw new BadRequestException(`Cannot confirm payment for order in status "${order.status}"`);
    }

    if (order.couponCode && order.couponRedemptionStatus === 'RESERVED') {
      await this.callPromotionInternal('/api/v1/coupons/internal/confirm', {
        orderId: String(order._id),
        couponId: order.couponId,
      });
      order.couponRedemptionStatus = 'REDEEMED';
    }

    order.status = OrderStatus.CONFIRMED;
    order.paymentStatus = 'PAID';
    const saved = await order.save();
    return saved.toObject();
  }

  async cancelOrder(userId: string, id: string, reason?: string) {
    const order = await this.orderModel.findOne({ _id: id, userId });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (!VALID_ORDER_TRANSITIONS[order.status].includes(OrderStatus.CANCELLED)) {
      throw new BadRequestException(`Order in status "${order.status}" cannot be cancelled`);
    }

    if (
      order.couponCode &&
      (order.couponRedemptionStatus === 'RESERVED' ||
        order.couponRedemptionStatus === 'REDEEMED')
    ) {
      const releaseResult = await this.callPromotionInternal<{
        status: 'RELEASED' | 'RESTORED' | 'REDEEMED';
      }>('/api/v1/coupons/internal/release', {
        orderId: String(order._id),
        couponId: order.couponId,
        reason: reason ?? 'ORDER_CANCELLED',
      });
      order.couponRedemptionStatus = releaseResult.status;
    }

    order.status = OrderStatus.CANCELLED;
    if (order.paymentStatus === 'PAID') {
      order.paymentStatus = 'REFUND_PENDING';
    }
    const saved = await order.save();
    return saved.toObject();
  }

  async refundOrder(userId: string, id: string, reason?: string) {
    const order = await this.orderModel.findOne({ _id: id, userId });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (
      order.status !== OrderStatus.CANCELLED &&
      order.status !== OrderStatus.RETURNED &&
      order.status !== OrderStatus.REFUND_PENDING
    ) {
      throw new BadRequestException(`Order in status "${order.status}" is not eligible for refund`);
    }

    if (order.couponCode && order.couponRedemptionStatus === 'REDEEMED') {
      const releaseResult = await this.callPromotionInternal<{
        status: 'RELEASED' | 'RESTORED' | 'REDEEMED';
      }>('/api/v1/coupons/internal/release', {
        orderId: String(order._id),
        couponId: order.couponId,
        reason: reason ?? 'ORDER_REFUNDED',
      });
      order.couponRedemptionStatus = releaseResult.status;
    }

    order.status = OrderStatus.REFUNDED;
    order.paymentStatus = 'REFUNDED';
    const saved = await order.save();
    return saved.toObject();
  }

  async listOrders(userId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));
    const [items, total] = await Promise.all([
      this.orderModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
      this.orderModel.countDocuments({ userId }),
    ]);

    return {
      items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  async getOrderById(userId: string, id: string) {
    const order = await this.orderModel.findOne({ _id: id, userId }).lean();
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }
}
