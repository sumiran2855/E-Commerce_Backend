import { createHmac, timingSafeEqual } from 'node:crypto';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentDocument = HydratedDocument<PaymentRecord>;

export enum PaymentMethod {
  DIGITAL = 'DIGITAL',
  COD = 'COD',
}

export enum PaymentStatus {
  INITIATED = 'INITIATED',
  AUTHORIZED = 'AUTHORIZED',
  CAPTURED = 'CAPTURED',
  FAILED = 'FAILED',
  COD_PENDING_COLLECTION = 'COD_PENDING_COLLECTION',
  COD_COLLECTED = 'COD_COLLECTED',
  REFUNDED = 'REFUNDED',
}

@Schema({ timestamps: true, collection: 'payments' })
export class PaymentRecord {
  @Prop({ required: true, index: true })
  orderId: string;

  @Prop({ required: true, unique: true })
  idempotencyKey: string;

  @Prop({ type: String, enum: Object.values(PaymentMethod), required: true })
  method: PaymentMethod;

  @Prop({ type: String, enum: Object.values(PaymentStatus), default: PaymentStatus.INITIATED })
  status: PaymentStatus;

  @Prop({ required: true })
  amountInPaise: number;

  @Prop()
  providerReference?: string;
}

export const PaymentRecordSchema = SchemaFactory.createForClass(PaymentRecord);

export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
): boolean {
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
