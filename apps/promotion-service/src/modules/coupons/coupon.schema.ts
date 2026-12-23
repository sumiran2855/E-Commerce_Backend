import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type CouponDocument = HydratedDocument<Coupon>;
export type CouponUserUsageDocument = HydratedDocument<CouponUserUsage>;
export type CouponRedemptionDocument = HydratedDocument<CouponRedemption>;

export enum DiscountType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
  FREE_SHIPPING = 'FREE_SHIPPING',
}

export enum CouponAudience {
  PUBLIC = 'PUBLIC',
  MEMBER = 'MEMBER',
}

export enum RedemptionStatus {
  RESERVED = 'RESERVED',
  REDEEMED = 'REDEEMED',
  RELEASED = 'RELEASED',
  RESTORED = 'RESTORED',
}

@Schema({ timestamps: true, collection: 'coupons' })
export class Coupon {
  @Prop({ required: true, unique: true, uppercase: true, trim: true, index: true })
  code: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ type: String, enum: Object.values(DiscountType), required: true })
  discountType: DiscountType;

  /** Percentage (1-100) for PERCENTAGE, amount in paise for FIXED, 0 for FREE_SHIPPING. */
  @Prop({ required: true, min: 0 })
  discountValue: number;

  @Prop({ default: 0, min: 0 })
  minOrderValueInPaise: number;

  /** Maximum discount cap in paise (used for PERCENTAGE coupons). */
  @Prop({ min: 0 })
  maxDiscountInPaise?: number;

  /** Global usage cap across all users. Undefined/null means unlimited. */
  @Prop({ min: 1 })
  usageLimit?: number;

  /** Maximum uses allowed per individual user. Defaults to 1 (single-use per user). */
  @Prop({ default: 1, min: 1 })
  perUserLimit: number;

  @Prop({ default: 0, min: 0 })
  usedCount: number;

  @Prop({ default: 0, min: 0 })
  reservedCount: number;

  @Prop({ type: String, enum: Object.values(CouponAudience), default: CouponAudience.PUBLIC })
  audience: CouponAudience;

  @Prop({ trim: true })
  category?: string;

  @Prop({ required: true, type: Date })
  startDate: Date;

  @Prop({ required: true, type: Date })
  expiryDate: Date;

  @Prop({ default: true, index: true })
  isActive: boolean;

  /** Whether to restore coupon usage when a paid order is cancelled or refunded. */
  @Prop({ default: true })
  restoreOnCancel: boolean;

  @Prop()
  createdBy?: string;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);
CouponSchema.index({ isActive: 1, startDate: 1, expiryDate: 1 });
CouponSchema.index({ audience: 1, isActive: 1 });

@Schema({ timestamps: true, collection: 'coupon_user_usages' })
export class CouponUserUsage {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Coupon.name, required: true, index: true })
  couponId: Types.ObjectId;

  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ default: 0, min: 0 })
  usageCount: number;

  @Prop({ default: 0, min: 0 })
  reservedCount: number;
}

export const CouponUserUsageSchema = SchemaFactory.createForClass(CouponUserUsage);
// Unique compound index ensures one atomic usage counter doc per (coupon, user)
CouponUserUsageSchema.index({ couponId: 1, userId: 1 }, { unique: true });

@Schema({ timestamps: true, collection: 'coupon_redemptions' })
export class CouponRedemption {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Coupon.name, required: true, index: true })
  couponId: Types.ObjectId;

  @Prop({ required: true, uppercase: true, trim: true })
  couponCode: string;

  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  orderId: string;

  @Prop()
  orderNumber?: string;

  @Prop({ required: true, min: 0 })
  subtotalInPaise: number;

  @Prop({ required: true, min: 0 })
  discountAmountInPaise: number;

  @Prop({ default: false })
  freeDelivery: boolean;

  @Prop({
    type: String,
    enum: Object.values(RedemptionStatus),
    default: RedemptionStatus.RESERVED,
    index: true,
  })
  status: RedemptionStatus;

  @Prop({ type: Date, required: true })
  reservedAt: Date;

  @Prop({ type: Date })
  redeemedAt?: Date;

  @Prop({ type: Date })
  releasedAt?: Date;

  @Prop({ type: Date })
  restoredAt?: Date;

  @Prop()
  reason?: string;
}

export const CouponRedemptionSchema = SchemaFactory.createForClass(CouponRedemption);
// Prevent duplicate reservations/redemptions for the same coupon on the same order
CouponRedemptionSchema.index({ couponId: 1, orderId: 1 }, { unique: true });
CouponRedemptionSchema.index({ userId: 1, createdAt: -1 });
