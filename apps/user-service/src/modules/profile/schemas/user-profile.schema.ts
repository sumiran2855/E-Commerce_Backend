import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserProfileDocument = HydratedDocument<UserProfile>;

@Schema({ _id: false })
export class DeliveryAddress {
  @Prop({ required: true })
  label: string;

  @Prop({ required: true })
  line1: string;

  @Prop({ required: true })
  city: string;

  @Prop({ required: true })
  state: string;

  @Prop({ required: true })
  pinCode: string;

  @Prop({ default: false })
  isDefault: boolean;
}

@Schema({ timestamps: true, collection: 'user_profiles' })
export class UserProfile {
  @Prop({ required: true, unique: true, index: true })
  authUserId: string;

  @Prop({ required: true })
  fullName: string;

  @Prop({ required: true, lowercase: true })
  email: string;

  @Prop()
  phone?: string;

  @Prop({ type: [DeliveryAddress], default: [] })
  addresses: DeliveryAddress[];
}

export const UserProfileSchema = SchemaFactory.createForClass(UserProfile);
