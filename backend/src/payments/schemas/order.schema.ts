import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type OrderDocument = Order & Document;

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
}

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, lowercase: true, trim: true })
  userEmail: string;

  @Prop({ required: true })
  planId: string;

  @Prop({ required: true })
  planName: string;

  @Prop({ required: true })
  amount: number; // in paise (e.g. 19900 = ₹199)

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

  @Prop({ required: true, enum: OrderStatus, default: OrderStatus.PENDING, index: true })
  status: OrderStatus;

  @Prop({ type: Object, default: {} })
  metadata?: Record<string, any>;

  @Prop({ default: null })
  paidAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

