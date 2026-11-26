import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SellerProfileDocument = HydratedDocument<SellerProfile>;

export enum SellerOnboardingStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

@Schema({ timestamps: true, collection: 'seller_profiles' })
export class SellerProfile {
  @Prop({ required: true, unique: true, index: true })
  authUserId: string;

  @Prop({ required: true })
  businessName: string;

  @Prop({ required: true, uppercase: true })
  gstin: string;

  @Prop({ required: true, uppercase: true })
  pan: string;

  @Prop({
    type: String,
    enum: Object.values(SellerOnboardingStatus),
    default: SellerOnboardingStatus.DRAFT,
    index: true,
  })
  onboardingStatus: SellerOnboardingStatus;

  @Prop({ type: [String], default: [] })
  documentObjectKeys: string[];
}

export const SellerProfileSchema = SchemaFactory.createForClass(SellerProfile);
