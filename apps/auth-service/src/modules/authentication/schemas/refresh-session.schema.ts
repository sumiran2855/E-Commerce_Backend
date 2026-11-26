import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RefreshSessionDocument = HydratedDocument<RefreshSession>;

@Schema({ timestamps: true, collection: 'refresh_sessions' })
export class RefreshSession {
  @Prop({ type: Types.ObjectId, ref: 'AuthUser', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  tokenHash: string;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop({ type: Date, default: null })
  revokedAt: Date | null;

  @Prop({ type: String, default: null })
  replacedByTokenHash: string | null;
}

export const RefreshSessionSchema = SchemaFactory.createForClass(RefreshSession);
// TTL index automatically removes expired refresh sessions from MongoDB
RefreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
