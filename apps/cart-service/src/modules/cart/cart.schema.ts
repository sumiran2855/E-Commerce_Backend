import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CartDocument = HydratedDocument<Cart>;

@Schema({ _id: false })
export class CartItem {
  @Prop({ required: true })
  productId: string;

  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  sellerId: string;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop({ required: true })
  displayPriceInPaise: number;

  @Prop()
  titleSnapshot?: string;

  @Prop()
  imageSnapshot?: string;
}

@Schema({ timestamps: true, collection: 'carts' })
export class Cart {
  @Prop({ index: true })
  userId?: string;

  @Prop({ index: true })
  guestSessionId?: string;

  @Prop({ type: [CartItem], default: [] })
  items: CartItem[];

  @Prop({ required: true })
  expiresAt: Date;
}

export const CartSchema = SchemaFactory.createForClass(Cart);
CartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
