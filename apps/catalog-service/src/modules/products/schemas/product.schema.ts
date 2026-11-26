import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProductDocument = HydratedDocument<Product>;

export enum ProductStatus {
  DRAFT = 'DRAFT',
  PENDING_MODERATION = 'PENDING_MODERATION',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  ARCHIVED = 'ARCHIVED',
}

@Schema({ _id: false })
export class ProductVariant {
  @Prop({ required: true })
  sku: string;

  @Prop({ required: true })
  priceInPaise: number;

  @Prop()
  mrpInPaise?: number;

  @Prop({ type: Map, of: String, default: {} })
  attributes: Record<string, string>;
}

@Schema({ timestamps: true, collection: 'products' })
export class Product {
  @Prop({ required: true, index: true })
  sellerId: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true, index: true })
  category: string;

  @Prop({
    type: String,
    enum: Object.values(ProductStatus),
    default: ProductStatus.DRAFT,
    index: true,
  })
  status: ProductStatus;

  @Prop({ type: [ProductVariant], default: [] })
  variants: ProductVariant[];
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ category: 1, status: 1 });
