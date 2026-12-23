import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { AuthUser } from './auth-user.schema';

export type EmailVerificationOtpDocument = HydratedDocument<EmailVerificationOtp>;

@Schema({ timestamps: true, collection: 'email_verification_otps' })
export class EmailVerificationOtp {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: AuthUser.name, required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true })
  codeHash: string;

  @Prop({ required: true, type: Date })
  expiresAt: Date;

  @Prop({ default: 0, min: 0 })
  attempts: number;

  @Prop({ type: Date, default: null })
  consumedAt: Date | null;

  @Prop({ required: true, type: Date })
  lastSentAt: Date;
}

export const EmailVerificationOtpSchema = SchemaFactory.createForClass(EmailVerificationOtp);
// Automatically purge expired OTP documents in MongoDB
EmailVerificationOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
EmailVerificationOtpSchema.index({ email: 1, consumedAt: 1, createdAt: -1 });
