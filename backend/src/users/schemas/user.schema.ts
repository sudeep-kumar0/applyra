import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, index: true })
  supabaseUserId: string;

  @Prop({ required: true, unique: true, index: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, enum: UserRole, default: UserRole.USER, index: true })
  role: UserRole;

  @Prop({ type: Boolean, default: false, index: true })
  is_admin: boolean;

  @Prop({
    type: {
      planId: { type: String, default: 'free' },
      status: { type: String, default: 'INACTIVE' },
      currentPeriodEnd: { type: Date, default: null },
      orderId: { type: String, default: null },
      updatedAt: { type: Date, default: Date.now },
    },
    default: () => ({
      planId: 'free',
      status: 'INACTIVE',
      currentPeriodEnd: null,
      orderId: null,
      updatedAt: new Date(),
    }),
  })
  subscription?: {
    planId: string;
    status: string;
    currentPeriodEnd?: Date | null;
    orderId?: string | null;
    updatedAt?: Date;
  };

  @Prop({ default: Date.now })
  lastLoginAt: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

