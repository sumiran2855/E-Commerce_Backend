import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type UserProfileDocument = HydratedDocument<UserProfile>;

export enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER',
  PREFER_NOT_TO_SAY = 'PREFER_NOT_TO_SAY',
}

@Schema({ _id: true, timestamps: true })
export class DeliveryAddress {
  _id?: Types.ObjectId;

  @Prop({ required: true, trim: true, default: 'Home' })
  label: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ required: true, trim: true })
  line1: string;

  @Prop({ trim: true })
  line2?: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  state: string;

  @Prop({ required: true, trim: true })
  pinCode: string;

  @Prop({ required: true, trim: true, default: 'India' })
  country: string;

  @Prop({ trim: true })
  landmark?: string;

  @Prop({ default: false })
  isDefaultShipping: boolean;

  @Prop({ default: false })
  isDefaultBilling: boolean;

  /** Backward-compatible flag kept in sync with isDefaultShipping. */
  @Prop({ default: false })
  isDefault: boolean;
}

export const DeliveryAddressSchema = SchemaFactory.createForClass(DeliveryAddress);

@Schema({ _id: false })
export class AccountPreferences {
  @Prop({ default: true })
  emailNotifications: boolean;

  @Prop({ default: true })
  smsNotifications: boolean;

  @Prop({ default: true })
  promoOffers: boolean;
}

@Schema({ timestamps: true, collection: 'user_profiles' })
export class UserProfile {
  @Prop({ required: true, unique: true, index: true })
  authUserId: string;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop()
  avatarUrl?: string;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ type: String, enum: Object.values(Gender) })
  gender?: Gender;

  @Prop({
    type: AccountPreferences,
    default: () => ({ emailNotifications: true, smsNotifications: true, promoOffers: true }),
  })
  preferences: AccountPreferences;

  @Prop({ type: Date, default: null })
  deletionRequestedAt?: Date | null;

  @Prop({ type: String, default: null })
  deletionReason?: string | null;

  @Prop({ type: [DeliveryAddressSchema], default: [] })
  addresses: DeliveryAddress[];

  createdAt?: Date;
  updatedAt?: Date;
}

export const UserProfileSchema = SchemaFactory.createForClass(UserProfile);
