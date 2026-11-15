import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as crypto from 'crypto';
import {
  PlanHistory,
  PlanHistoryDocument,
  PlanPaymentStatus,
} from './schemas/plan-history.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { PLANS, PlanConfig, getUserPlanLimits } from './plans.config';

// Require razorpay safely
const Razorpay = require('razorpay');

export interface CreateOrderResult {
  orderId: string;
  gatewayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
  plan: PlanConfig;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private razorpayClient: any = null;
  private keyId: string = '';
  private keySecret: string = '';

  constructor(
    @InjectModel(PlanHistory.name)
    private readonly planHistoryModel: Model<PlanHistoryDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly configService: ConfigService,
  ) {
    this.keyId = this.configService.get<string>('RAZORPAY_KEY_ID') || '';
    this.keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET') || '';

    if (this.keyId && this.keySecret && !this.keyId.includes('placeholder')) {
      try {
        this.razorpayClient = new Razorpay({
          key_id: this.keyId,
          key_secret: this.keySecret,
        });
        this.logger.log('Razorpay client initialized successfully.');
      } catch (err: any) {
        this.logger.warn(`Could not initialize Razorpay client: ${err.message}`);
      }
    } else {
      this.logger.warn(
        'RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is not configured. Running in sandbox/development mode.',
      );
    }
  }

  getPlans(): PlanConfig[] {
    return Object.values(PLANS).filter((p) => p.id !== 'free');
  }

  getPlanById(planId: string): PlanConfig {
    const plan = PLANS[planId];
    if (!plan) {
      throw new NotFoundException(`Plan '${planId}' does not exist.`);
    }
    return plan;
  }

  async createOrder(user: UserDocument, planId: string): Promise<CreateOrderResult> {
    const plan = this.getPlanById(planId);
    let gatewayOrderId: string;

    if (this.razorpayClient) {
      try {
        const rzpOrder = await this.razorpayClient.orders.create({
          amount: plan.amountPaise,
          currency: 'INR',
          receipt: `rcpt_${user._id.toString().slice(-8)}_${Date.now().toString().slice(-6)}`,
          notes: {
            userId: user._id.toString(),
            userEmail: user.email,
            planId: plan.id,
            planName: plan.name,
          },
        });
        gatewayOrderId = rzpOrder.id;
      } catch (err: any) {
        this.logger.error(`Razorpay order creation failed: ${err.message}`, err.stack);
        throw new InternalServerErrorException(
          `Unable to initiate checkout with payment gateway: ${err.message}`,
        );
      }
    } else {
      gatewayOrderId = `order_mock_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      this.logger.log(`Created sandbox mock order: ${gatewayOrderId}`);
    }

    const historyRecord = new this.planHistoryModel({
      userId: user._id,
      userEmail: user.email,
      planId: plan.id,
      planName: plan.name,
      amount: plan.amountPaise,
      currency: 'INR',
      gateway: 'RAZORPAY',
      gatewayOrderId,
      status: PlanPaymentStatus.PENDING,
      metadata: {
        planTagline: plan.tagline,
        durationDays: plan.durationDays,
      },
    });

    await historyRecord.save();

    return {
      orderId: historyRecord._id.toString(),
      gatewayOrderId,
      amount: plan.amountPaise,
      currency: 'INR',
      keyId: this.keyId || 'rzp_test_applyra_mock',
      plan,
    };
  }

  async verifyPayment(
    user: UserDocument,
    data: {
      gatewayOrderId: string;
      gatewayPaymentId: string;
      gatewaySignature: string;
    },
  ) {
    const { gatewayOrderId, gatewayPaymentId, gatewaySignature } = data;

    const historyRecord = await this.planHistoryModel.findOne({
      gatewayOrderId,
      userId: user._id,
    });

    if (!historyRecord) {
      throw new NotFoundException('Plan transaction not found for this user.');
    }

    if (historyRecord.status === PlanPaymentStatus.PAID) {
      return {
        success: true,
        message: 'Plan was already verified and active.',
        planId: historyRecord.planId,
      };
    }

    // Verify HMAC-SHA256 signature if real Razorpay secret is present
    if (this.keySecret && !gatewayOrderId.startsWith('order_mock_')) {
      const generatedSignature = crypto
        .createHmac('sha256', this.keySecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');

      if (generatedSignature !== gatewaySignature) {
        this.logger.warn(`Signature verification failed for order ${gatewayOrderId}`);
        historyRecord.status = PlanPaymentStatus.FAILED;
        await historyRecord.save();
        throw new BadRequestException('Payment verification failed: invalid signature.');
      }
    }

    // Mark plan transaction as PAID
    historyRecord.status = PlanPaymentStatus.PAID;
    historyRecord.gatewayPaymentId = gatewayPaymentId;
    historyRecord.gatewaySignature = gatewaySignature;
    historyRecord.paidAt = new Date();
    await historyRecord.save();

    // Upgrade user subscription in MongoDB
    const plan = this.getPlanById(historyRecord.planId);
    const expiresAt = new Date(Date.now() + plan.durationDays * 24 * 60 * 60 * 1000);

    user.subscription = {
      planId: plan.id,
      status: 'ACTIVE',
      currentPeriodEnd: expiresAt,
      orderId: historyRecord._id.toString(),
      updatedAt: new Date(),
    };
    await user.save();

    this.logger.log(
      `User ${user.email} successfully upgraded to ${plan.name} (Valid until ${expiresAt.toISOString()})`,
    );

    return {
      success: true,
      planId: plan.id,
      planName: plan.name,
      status: 'ACTIVE',
      currentPeriodEnd: expiresAt,
      message: `Congratulations! Your account has been upgraded to ${plan.name}.`,
    };
  }

  async getUserSubscription(user: UserDocument) {
    const rawSub = user.subscription || { planId: 'free', status: 'INACTIVE', currentPeriodEnd: null };
    const isExpired =
      rawSub.currentPeriodEnd && new Date(rawSub.currentPeriodEnd).getTime() < Date.now();

    const effectivePlanId = isExpired ? 'free' : rawSub.planId || 'free';
    const planConfig = effectivePlanId !== 'free' ? PLANS[effectivePlanId] : null;

    return {
      planId: effectivePlanId,
      planName: planConfig ? planConfig.name : 'Free Member',
      status: isExpired ? 'EXPIRED' : rawSub.status || 'INACTIVE',
      currentPeriodEnd: rawSub.currentPeriodEnd,
      limits: getUserPlanLimits(user.subscription),
    };
  }

  async handleWebhook(body: any, signature: string) {
    const webhookSecret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (webhookSecret && signature) {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(body))
        .digest('hex');

      if (expectedSignature !== signature) {
        throw new BadRequestException('Invalid webhook signature');
      }
    }

    const event = body.event;
    if (event === 'order.paid' || event === 'payment.captured') {
      const paymentEntity = body.payload?.payment?.entity;
      const gatewayOrderId = paymentEntity?.order_id;
      const gatewayPaymentId = paymentEntity?.id;

      if (gatewayOrderId) {
        const historyRecord = await this.planHistoryModel.findOne({ gatewayOrderId });
        if (historyRecord && historyRecord.status !== PlanPaymentStatus.PAID) {
          historyRecord.status = PlanPaymentStatus.PAID;
          historyRecord.gatewayPaymentId = gatewayPaymentId;
          historyRecord.paidAt = new Date();
          await historyRecord.save();

          const user = await this.userModel.findById(historyRecord.userId);
          if (user) {
            const plan = this.getPlanById(historyRecord.planId);
            user.subscription = {
              planId: plan.id,
              status: 'ACTIVE',
              currentPeriodEnd: new Date(Date.now() + plan.durationDays * 86400000),
              orderId: historyRecord._id.toString(),
              updatedAt: new Date(),
            };
            await user.save();
            this.logger.log(`Webhook: Upgraded subscription for user ${user.email}`);
          }
        }
      }
    }

    return { received: true };
  }
}
