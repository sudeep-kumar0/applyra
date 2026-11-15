import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PlanHistoryDocument = PlanHistory & Document;

export enum PlanPaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
}

@Schema({ timestamps: true, collection: 'plan_histories' })
export class PlanHistory {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  userEmail: string;

  @Prop({ required: true })
  planId: string;

  @Prop({ required: true })
  planName: string;

  @Prop({ required: true })
  amount: number; // in paise (e.g. 4900 = ₹49, 9900 = ₹99)

  @Prop({ default: 'INR' })
  currency: string;

  @Prop({ default: 'RAZORPAY' })
  gateway: string;

  @Prop({ required: true, unique: true, index: true })
  gatewayOrderId: string; // Razorpay order_id (e.g. order_EKwx7UQflvd9hM)

  @Prop({ default: null, index: true })
  gatewayPaymentId?: string; // Razorpay pay_id (e.g. pay_29QQoUBi66xm2f)

  @Prop({ default: null })
  gatewaySignature?: string;

  @Prop({ required: true, enum: PlanPaymentStatus, default: PlanPaymentStatus.PENDING, index: true })
  status: PlanPaymentStatus;

  @Prop({ type: Object, default: {} })
  metadata?: Record<string, any>;

  @Prop({ default: null })
  paidAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export const PlanHistorySchema = SchemaFactory.createForClass(PlanHistory);

