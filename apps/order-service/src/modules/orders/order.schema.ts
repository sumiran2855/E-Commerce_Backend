import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type OrderDocument = HydratedDocument<Order>;

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PROCESSING = 'PROCESSING',
  SHIPPED = 'SHIPPED',
  OUT_FOR_DELIVERY = 'OUT_FOR_DELIVERY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
  RETURN_REQUESTED = 'RETURN_REQUESTED',
  RETURNED = 'RETURNED',
  REFUND_PENDING = 'REFUND_PENDING',
  REFUNDED = 'REFUNDED',
}

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.OUT_FOR_DELIVERY],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [OrderStatus.RETURN_REQUESTED],
  [OrderStatus.CANCELLED]: [OrderStatus.REFUND_PENDING],
  [OrderStatus.RETURN_REQUESTED]: [OrderStatus.RETURNED],
  [OrderStatus.RETURNED]: [OrderStatus.REFUND_PENDING],
  [OrderStatus.REFUND_PENDING]: [OrderStatus.REFUNDED],
  [OrderStatus.REFUNDED]: [],
};

@Schema({ _id: false })
export class OrderItemSnapshot {
  @Prop({ required: true })
  productId: string;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  sellerId: string;

  @Prop({ required: true })
  titleSnapshot: string;

  @Prop({ required: true })
  unitPriceInPaise: number;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop()
  imageSnapshot?: string;
}

@Schema({ _id: false })
export class ShippingAddressSnapshot {
  @Prop({ required: true })
  fullName: string;

  @Prop({ required: true })
  phone: string;

  @Prop({ required: true })
  line1: string;

  @Prop()
  line2?: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  state: string;

  @Prop({ required: true })
  pincode: string;

  @Prop()
  landmark?: string;
}

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({ required: true, unique: true })
  orderNumber: string;

  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ type: String, enum: Object.values(OrderStatus), default: OrderStatus.PENDING })
  status: OrderStatus;

  @Prop({ default: 'PENDING_PAYMENT' })
  paymentStatus: string;

  @Prop({ default: 'standard' })
  deliveryMethod: string;

  @Prop({ type: [OrderItemSnapshot], required: true })
  items: OrderItemSnapshot[];

  @Prop({ type: ShippingAddressSnapshot })
  shippingAddress?: ShippingAddressSnapshot;

  @Prop({ default: 0 })
  subtotalInPaise: number;

  @Prop({ default: 0 })
  deliveryChargeInPaise: number;

  @Prop({ index: true })
  couponId?: string;

  @Prop({ uppercase: true, trim: true })
  couponCode?: string;

  @Prop({ default: 0, min: 0 })
  couponDiscountInPaise: number;

  @Prop({ default: false })
  couponFreeDelivery: boolean;

  @Prop()
  couponRedemptionId?: string;

  @Prop({ type: String, enum: ['RESERVED', 'REDEEMED', 'RELEASED', 'RESTORED'] })
  couponRedemptionStatus?: 'RESERVED' | 'REDEEMED' | 'RELEASED' | 'RESTORED';

  @Prop({ required: true })
  totalInPaise: number;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
