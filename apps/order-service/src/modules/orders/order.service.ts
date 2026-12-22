import { randomBytes } from 'node:crypto';
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import type { Model } from 'mongoose';
import type { CreateOrderDto } from './order.dto';
import { Order, OrderStatus, type OrderDocument } from './order.schema';

@Injectable()
export class OrderService {
  private readonly authServiceUrl = process.env['AUTH_SERVICE_URL'] ?? 'http://localhost:4001';

  constructor(@InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>) {}

  async resolveUserId(req: Request): Promise<string> {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Please sign in to place or view orders');
    }

    try {
      const res = await fetch(`${this.authServiceUrl}/api/v1/auth/me`, {
        headers: { authorization: authHeader },
        signal: AbortSignal.timeout(4000),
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
    const deliveryChargeInPaise =
      deliveryMethod === 'express' ? 9900 : subtotalInPaise >= 49900 ? 0 : 4900;
    const totalInPaise = subtotalInPaise + deliveryChargeInPaise;

    const created = await this.orderModel.create({
      orderNumber: this.generateOrderNumber(),
      userId,
      status: OrderStatus.PENDING,
      paymentStatus: 'PENDING_PAYMENT',
      deliveryMethod,
      items,
      shippingAddress: dto.shippingAddress,
      subtotalInPaise,
      deliveryChargeInPaise,
      totalInPaise,
    });

    return created.toObject();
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
