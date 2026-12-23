import { timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import { type ClientSession, type Connection, type Model, Types } from 'mongoose';
import { INTERNAL_SERVICE_HEADER } from '@dmarket/common';
import type {
  ConfirmCouponDto,
  CreateCouponDto,
  ReleaseCouponDto,
  ReserveCouponDto,
  UpdateCouponDto,
  ValidateCouponDto,
} from './coupon.dto';
import {
  Coupon,
  CouponAudience,
  CouponRedemption,
  CouponUserUsage,
  DiscountType,
  RedemptionStatus,
  type CouponDocument,
  type CouponRedemptionDocument,
  type CouponUserUsageDocument,
} from './coupon.schema';

export interface AuthContext {
  userId: string;
  role: string;
}

export interface DiscountCalculationResult {
  discountAmountInPaise: number;
  freeDelivery: boolean;
  deliveryDiscountInPaise: number;
  finalSubtotalInPaise: number;
  totalPayableInPaise: number;
}

function isTransactionUnsupportedError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  return (
    message.includes('transaction numbers are only allowed on a replica set') ||
    message.includes('standalone') ||
    message.includes('does not support retryable writes')
  );
}

@Injectable()
export class CouponService {
  private readonly authServiceUrl = process.env['AUTH_SERVICE_URL'] ?? 'http://localhost:4001';
  private readonly internalSecret = process.env['INTERNAL_SERVICE_SECRET'] ?? '';

  constructor(
    @InjectModel(Coupon.name) private readonly couponModel: Model<CouponDocument>,
    @InjectModel(CouponUserUsage.name)
    private readonly userUsageModel: Model<CouponUserUsageDocument>,
    @InjectModel(CouponRedemption.name)
    private readonly redemptionModel: Model<CouponRedemptionDocument>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async resolveSession(req: Request): Promise<AuthContext | null> {
    const authHeader = req.headers.authorization;
    const cookieHeader = req.headers.cookie;
    if (!authHeader && !cookieHeader) {
      return null;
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

      if (!res.ok) return null;
      const payload = (await res.json()) as { data?: { sub?: string; role?: string } };
      if (!payload.data?.sub) return null;

      return {
        userId: payload.data.sub,
        role: String(payload.data.role ?? 'CUSTOMER').toUpperCase(),
      };
    } catch {
      return null;
    }
  }

  async requireAuth(req: Request): Promise<AuthContext> {
    const session = await this.resolveSession(req);
    if (!session) {
      throw new UnauthorizedException('Authentication required');
    }
    return session;
  }

  async requireAdmin(req: Request): Promise<AuthContext> {
    const session = await this.requireAuth(req);
    if (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Admin access required to manage coupons');
    }
    return session;
  }

  assertInternalSecret(req: Request): void {
    const provided = String(req.headers[INTERNAL_SERVICE_HEADER] ?? '');
    if (!this.internalSecret || !provided) {
      throw new UnauthorizedException('Invalid internal service credentials');
    }
    const a = Buffer.from(this.internalSecret);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid internal service credentials');
    }
  }

  private normalizeCode(code: string): string {
    return code.trim().toUpperCase();
  }

  private validateCouponRules(
    discountType: DiscountType,
    discountValue: number,
    startDate: Date,
    expiryDate: Date,
  ): void {
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(expiryDate.getTime())) {
      throw new BadRequestException('Invalid startDate or expiryDate');
    }
    if (expiryDate <= startDate) {
      throw new BadRequestException('expiryDate must be later than startDate');
    }
    if (discountType === DiscountType.PERCENTAGE && (discountValue <= 0 || discountValue > 100)) {
      throw new BadRequestException('Percentage discountValue must be between 1 and 100');
    }
    if (discountType === DiscountType.FIXED && discountValue <= 0) {
      throw new BadRequestException('Fixed discountValue must be greater than 0 paise');
    }
  }

  calculateDiscount(
    coupon: Pick<Coupon, 'discountType' | 'discountValue' | 'maxDiscountInPaise'>,
    subtotalInPaise: number,
    deliveryChargeInPaise = 0,
  ): DiscountCalculationResult {
    let discountAmountInPaise = 0;
    let freeDelivery = false;

    if (coupon.discountType === DiscountType.FIXED) {
      discountAmountInPaise = Math.min(Math.round(coupon.discountValue), subtotalInPaise);
    } else if (coupon.discountType === DiscountType.PERCENTAGE) {
      const raw = Math.round((subtotalInPaise * coupon.discountValue) / 100);
      const capped =
        coupon.maxDiscountInPaise != null ? Math.min(raw, coupon.maxDiscountInPaise) : raw;
      discountAmountInPaise = Math.min(capped, subtotalInPaise);
    } else if (coupon.discountType === DiscountType.FREE_SHIPPING) {
      freeDelivery = true;
    }

    const deliveryDiscountInPaise = freeDelivery ? Math.max(0, deliveryChargeInPaise) : 0;
    const finalSubtotalInPaise = Math.max(0, subtotalInPaise - discountAmountInPaise);
    const totalPayableInPaise =
      finalSubtotalInPaise + Math.max(0, deliveryChargeInPaise - deliveryDiscountInPaise);

    return {
      discountAmountInPaise,
      freeDelivery,
      deliveryDiscountInPaise,
      finalSubtotalInPaise,
      totalPayableInPaise,
    };
  }

  async createCoupon(dto: CreateCouponDto, adminUserId?: string) {
    const code = this.normalizeCode(dto.code);
    const startDate = new Date(dto.startDate);
    const expiryDate = new Date(dto.expiryDate);
    this.validateCouponRules(dto.discountType, dto.discountValue, startDate, expiryDate);

    try {
      const created = await this.couponModel.create({
        ...dto,
        code,
        discountValue: dto.discountType === DiscountType.FREE_SHIPPING ? 0 : dto.discountValue,
        minOrderValueInPaise: dto.minOrderValueInPaise ?? 0,
        perUserLimit: dto.perUserLimit ?? 1,
        audience: dto.audience ?? CouponAudience.PUBLIC,
        startDate,
        expiryDate,
        isActive: dto.isActive ?? true,
        restoreOnCancel: dto.restoreOnCancel ?? true,
        createdBy: adminUserId,
      });
      return created.toObject();
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) {
        throw new ConflictException(`Coupon with code "${code}" already exists`);
      }
      throw err;
    }
  }

  async updateCoupon(id: string, dto: UpdateCouponDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Coupon not found');
    }
    const existing = await this.couponModel.findById(id);
    if (!existing) {
      throw new NotFoundException('Coupon not found');
    }

    const nextType = dto.discountType ?? existing.discountType;
    const nextValue =
      dto.discountValue !== undefined
        ? dto.discountValue
        : nextType === DiscountType.FREE_SHIPPING
          ? 0
          : existing.discountValue;
    const nextStart = dto.startDate ? new Date(dto.startDate) : existing.startDate;
    const nextExpiry = dto.expiryDate ? new Date(dto.expiryDate) : existing.expiryDate;

    this.validateCouponRules(nextType, nextValue, nextStart, nextExpiry);

    Object.assign(existing, {
      ...dto,
      discountType: nextType,
      discountValue: nextType === DiscountType.FREE_SHIPPING ? 0 : nextValue,
      startDate: nextStart,
      expiryDate: nextExpiry,
    });

    const saved = await existing.save();
    return saved.toObject();
  }

  async setCouponStatus(id: string, isActive: boolean) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Coupon not found');
    }
    const updated = await this.couponModel
      .findByIdAndUpdate(id, { $set: { isActive } }, { new: true })
      .lean();
    if (!updated) {
      throw new NotFoundException('Coupon not found');
    }
    return updated;
  }

  async getCouponById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Coupon not found');
    }
    const coupon = await this.couponModel.findById(id).lean();
    if (!coupon) {
      throw new NotFoundException('Coupon not found');
    }
    return coupon;
  }

  async listCoupons(params: {
    page?: number;
    limit?: number;
    isActive?: boolean;
    category?: string;
    isAdmin: boolean;
    isAuthenticated: boolean;
  }) {
    const safePage = Math.max(1, params.page ?? 1);
    const safeLimit = Math.min(50, Math.max(1, params.limit ?? 20));
    const now = new Date();
    const filter: Record<string, unknown> = {};

    if (params.isAdmin) {
      if (params.isActive !== undefined) {
        filter['isActive'] = params.isActive;
      }
    } else {
      filter['isActive'] = true;
      filter['startDate'] = { $lte: now };
      filter['expiryDate'] = { $gte: now };
      if (!params.isAuthenticated) {
        filter['audience'] = CouponAudience.PUBLIC;
      }
    }

    if (params.category && params.category !== 'all') {
      filter['category'] = params.category;
    }

    const [items, total] = await Promise.all([
      this.couponModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
      this.couponModel.countDocuments(filter),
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

  async validateCoupon(dto: ValidateCouponDto, userId?: string) {
    const code = this.normalizeCode(dto.code);
    const now = new Date();
    const coupon = await this.couponModel.findOne({ code }).lean();

    if (!coupon) {
      throw new NotFoundException(`Coupon "${code}" does not exist`);
    }
    if (!coupon.isActive) {
      throw new BadRequestException(`Coupon "${code}" is currently inactive`);
    }
    if (now < new Date(coupon.startDate)) {
      throw new BadRequestException(`Coupon "${code}" is not active yet`);
    }
    if (now > new Date(coupon.expiryDate)) {
      throw new BadRequestException(`Coupon "${code}" has expired`);
    }
    if (coupon.audience === CouponAudience.MEMBER && !userId) {
      throw new UnauthorizedException(
        `Coupon "${code}" is exclusive to signed-in members. Please sign in to apply it.`,
      );
    }
    if (dto.subtotalInPaise < coupon.minOrderValueInPaise) {
      const shortfallRupees = ((coupon.minOrderValueInPaise - dto.subtotalInPaise) / 100).toFixed(
        0,
      );
      throw new BadRequestException(
        `Minimum order value not met. Add ₹${shortfallRupees} more to use "${code}".`,
      );
    }

    const totalGlobalConsumed = coupon.usedCount + coupon.reservedCount;
    if (coupon.usageLimit != null && totalGlobalConsumed >= coupon.usageLimit) {
      throw new BadRequestException(`Coupon "${code}" has reached its maximum usage limit`);
    }

    let userConsumed = 0;
    if (userId) {
      const userUsage = await this.userUsageModel
        .findOne({ couponId: coupon._id, userId })
        .lean();
      userConsumed = (userUsage?.usageCount ?? 0) + (userUsage?.reservedCount ?? 0);
      if (userConsumed >= coupon.perUserLimit) {
        throw new BadRequestException(
          `You have already reached the usage limit for coupon "${code}"`,
        );
      }
    }

    const calc = this.calculateDiscount(
      coupon,
      dto.subtotalInPaise,
      dto.deliveryChargeInPaise ?? 0,
    );

    return {
      valid: true,
      couponId: String(coupon._id),
      code: coupon.code,
      title: coupon.title,
      discountType: coupon.discountType,
      audience: coupon.audience,
      ...calc,
      remainingGlobalUses:
        coupon.usageLimit != null ? Math.max(0, coupon.usageLimit - totalGlobalConsumed) : null,
      remainingUserUses: userId ? Math.max(0, coupon.perUserLimit - userConsumed) : null,
    };
  }

  private async runWithOptionalTransaction<T>(
    fn: (session: ClientSession | null) => Promise<T>,
  ): Promise<T> {
    if (typeof this.connection.startSession !== 'function') {
      return fn(null);
    }

    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (err) {
      if (isTransactionUnsupportedError(err)) {
        return fn(null);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  async reserveCoupon(dto: ReserveCouponDto) {
    const code = this.normalizeCode(dto.code);
    const now = new Date();

    return this.runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const coupon = await this.couponModel.findOne({ code }, null, sessionOpt).lean();

      if (!coupon) {
        throw new NotFoundException(`Coupon "${code}" does not exist`);
      }
      if (!coupon.isActive) {
        throw new BadRequestException(`Coupon "${code}" is currently inactive`);
      }
      if (now < new Date(coupon.startDate)) {
        throw new BadRequestException(`Coupon "${code}" is not active yet`);
      }
      if (now > new Date(coupon.expiryDate)) {
        throw new BadRequestException(`Coupon "${code}" has expired`);
      }
      if (dto.subtotalInPaise < coupon.minOrderValueInPaise) {
        throw new BadRequestException(
          `Minimum order value not met for coupon "${code}"`,
        );
      }

      // Idempotency guard: if this order already reserved/redeemed this coupon, return it
      const existingRedemption = await this.redemptionModel
        .findOne({ couponId: coupon._id, orderId: dto.orderId }, null, sessionOpt)
        .lean();
      if (
        existingRedemption &&
        (existingRedemption.status === RedemptionStatus.RESERVED ||
          existingRedemption.status === RedemptionStatus.REDEEMED)
      ) {
        return {
          redemptionId: String(existingRedemption._id),
          couponId: String(coupon._id),
          code: coupon.code,
          status: existingRedemption.status,
          discountAmountInPaise: existingRedemption.discountAmountInPaise,
          freeDelivery: existingRedemption.freeDelivery,
        };
      }

      // Atomic global usage reservation
      const globalFilter: Record<string, unknown> = {
        _id: coupon._id,
        isActive: true,
        startDate: { $lte: now },
        expiryDate: { $gte: now },
      };
      if (coupon.usageLimit != null) {
        globalFilter['$expr'] = {
          $lt: [{ $add: ['$usedCount', '$reservedCount'] }, '$usageLimit'],
        };
      }

      const reservedGlobal = await this.couponModel.findOneAndUpdate(
        globalFilter,
        { $inc: { reservedCount: 1 } },
        { new: true, ...sessionOpt },
      );

      if (!reservedGlobal) {
        throw new BadRequestException(`Coupon "${code}" has reached its maximum usage limit`);
      }

      // Ensure per-user usage counter doc exists, then reserve atomically
      await this.userUsageModel.findOneAndUpdate(
        { couponId: coupon._id, userId: dto.userId },
        { $setOnInsert: { usageCount: 0, reservedCount: 0 } },
        { upsert: true, new: true, ...sessionOpt },
      );

      const reservedUser = await this.userUsageModel.findOneAndUpdate(
        {
          couponId: coupon._id,
          userId: dto.userId,
          $expr: {
            $lt: [{ $add: ['$usageCount', '$reservedCount'] }, coupon.perUserLimit],
          },
        },
        { $inc: { reservedCount: 1 } },
        { new: true, ...sessionOpt },
      );

      if (!reservedUser) {
        // Compensate global reservation when running without multi-doc transactions
        if (!session) {
          await this.couponModel.updateOne(
            { _id: coupon._id, reservedCount: { $gt: 0 } },
            { $inc: { reservedCount: -1 } },
          );
        }
        throw new BadRequestException(
          `You have already reached the usage limit for coupon "${code}"`,
        );
      }

      const calc = this.calculateDiscount(
        coupon,
        dto.subtotalInPaise,
        dto.deliveryChargeInPaise ?? 0,
      );

      try {
        const [redemption] = await this.redemptionModel.create(
          [
            {
              couponId: coupon._id,
              couponCode: coupon.code,
              userId: dto.userId,
              orderId: dto.orderId,
              orderNumber: dto.orderNumber,
              subtotalInPaise: dto.subtotalInPaise,
              discountAmountInPaise: calc.discountAmountInPaise,
              freeDelivery: calc.freeDelivery,
              status: RedemptionStatus.RESERVED,
              reservedAt: now,
            },
          ],
          sessionOpt,
        );

        return {
          redemptionId: String(redemption!._id),
          couponId: String(coupon._id),
          code: coupon.code,
          status: RedemptionStatus.RESERVED,
          ...calc,
        };
      } catch (err) {
        // Compensate counters on standalone MongoDB if insert fails (e.g. duplicate key race)
        if (!session) {
          await Promise.all([
            this.couponModel.updateOne(
              { _id: coupon._id, reservedCount: { $gt: 0 } },
              { $inc: { reservedCount: -1 } },
            ),
            this.userUsageModel.updateOne(
              { couponId: coupon._id, userId: dto.userId, reservedCount: { $gt: 0 } },
              { $inc: { reservedCount: -1 } },
            ),
          ]);
        }
        if ((err as { code?: number })?.code === 11000) {
          throw new ConflictException(`Coupon "${code}" has already been applied to this order`);
        }
        throw err;
      }
    });
  }

  async confirmRedemption(dto: ConfirmCouponDto) {
    const now = new Date();

    return this.runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const query: Record<string, unknown> = { orderId: dto.orderId };
      if (dto.couponId && Types.ObjectId.isValid(dto.couponId)) {
        query['couponId'] = new Types.ObjectId(dto.couponId);
      }

      const redemption = await this.redemptionModel.findOneAndUpdate(
        { ...query, status: RedemptionStatus.RESERVED },
        { $set: { status: RedemptionStatus.REDEEMED, redeemedAt: now } },
        { new: true, ...sessionOpt },
      );

      if (!redemption) {
        const already = await this.redemptionModel
          .findOne(query, null, sessionOpt)
          .lean();
        if (already?.status === RedemptionStatus.REDEEMED) {
          return {
            redemptionId: String(already._id),
            status: RedemptionStatus.REDEEMED,
            idempotent: true,
          };
        }
        throw new NotFoundException('Active coupon reservation not found for this order');
      }

      await Promise.all([
        this.couponModel.updateOne(
          { _id: redemption.couponId, reservedCount: { $gt: 0 } },
          { $inc: { reservedCount: -1, usedCount: 1 } },
          sessionOpt,
        ),
        this.userUsageModel.updateOne(
          { couponId: redemption.couponId, userId: redemption.userId, reservedCount: { $gt: 0 } },
          { $inc: { reservedCount: -1, usageCount: 1 } },
          sessionOpt,
        ),
      ]);

      return {
        redemptionId: String(redemption._id),
        couponId: String(redemption.couponId),
        code: redemption.couponCode,
        status: RedemptionStatus.REDEEMED,
        redeemedAt: now.toISOString(),
      };
    });
  }

  async releaseOrRestore(dto: ReleaseCouponDto) {
    const now = new Date();

    return this.runWithOptionalTransaction(async (session) => {
      const sessionOpt = session ? { session } : {};
      const query: Record<string, unknown> = { orderId: dto.orderId };
      if (dto.couponId && Types.ObjectId.isValid(dto.couponId)) {
        query['couponId'] = new Types.ObjectId(dto.couponId);
      }

      // Case 1: Pending reservation released (payment failed / expired / cancelled pre-payment)
      const released = await this.redemptionModel.findOneAndUpdate(
        { ...query, status: RedemptionStatus.RESERVED },
        {
          $set: {
            status: RedemptionStatus.RELEASED,
            releasedAt: now,
            reason: dto.reason ?? 'RESERVATION_RELEASED',
          },
        },
        { new: true, ...sessionOpt },
      );

      if (released) {
        await Promise.all([
          this.couponModel.updateOne(
            { _id: released.couponId, reservedCount: { $gt: 0 } },
            { $inc: { reservedCount: -1 } },
            sessionOpt,
          ),
          this.userUsageModel.updateOne(
            { couponId: released.couponId, userId: released.userId, reservedCount: { $gt: 0 } },
            { $inc: { reservedCount: -1 } },
            sessionOpt,
          ),
        ]);

        return {
          redemptionId: String(released._id),
          status: RedemptionStatus.RELEASED,
          restored: true,
        };
      }

      // Case 2: Already redeemed — check coupon restoreOnCancel policy
      const existing = await this.redemptionModel.findOne(query, null, sessionOpt);
      if (!existing) {
        throw new NotFoundException('Coupon redemption record not found for this order');
      }

      if (
        existing.status === RedemptionStatus.RELEASED ||
        existing.status === RedemptionStatus.RESTORED
      ) {
        return {
          redemptionId: String(existing._id),
          status: existing.status,
          restored: true,
          idempotent: true,
        };
      }

      const coupon = await this.couponModel.findById(existing.couponId, null, sessionOpt).lean();
      if (!coupon?.restoreOnCancel) {
        return {
          redemptionId: String(existing._id),
          status: existing.status,
          restored: false,
          reason: 'Coupon policy does not restore usage after cancellation or refund',
        };
      }

      const restored = await this.redemptionModel.findOneAndUpdate(
        { _id: existing._id, status: RedemptionStatus.REDEEMED },
        {
          $set: {
            status: RedemptionStatus.RESTORED,
            restoredAt: now,
            reason: dto.reason ?? 'ORDER_CANCELLED_OR_REFUNDED',
          },
        },
        { new: true, ...sessionOpt },
      );

      if (restored) {
        await Promise.all([
          this.couponModel.updateOne(
            { _id: restored.couponId, usedCount: { $gt: 0 } },
            { $inc: { usedCount: -1 } },
            sessionOpt,
          ),
          this.userUsageModel.updateOne(
            { couponId: restored.couponId, userId: restored.userId, usageCount: { $gt: 0 } },
            { $inc: { usageCount: -1 } },
            sessionOpt,
          ),
        ]);
      }

      return {
        redemptionId: String(existing._id),
        status: RedemptionStatus.RESTORED,
        restored: true,
      };
    });
  }

  async getUserUsageHistory(userId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));

    const [items, total] = await Promise.all([
      this.redemptionModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
      this.redemptionModel.countDocuments({ userId }),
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

  async getCouponUsageHistory(couponId: string, page = 1, limit = 20) {
    if (!Types.ObjectId.isValid(couponId)) {
      throw new NotFoundException('Coupon not found');
    }
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));
    const oid = new Types.ObjectId(couponId);

    const [items, total] = await Promise.all([
      this.redemptionModel
        .find({ couponId: oid })
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean(),
      this.redemptionModel.countDocuments({ couponId: oid }),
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
}
