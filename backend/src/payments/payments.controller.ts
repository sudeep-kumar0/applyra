import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { OptionalAuthGuard } from '../auth/optional-auth.guard';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('plans')
  getPlans() {
    return {
      success: true,
      plans: this.paymentsService.getPlans(),
    };
  }

  @Get('subscription')
  @UseGuards(SupabaseAuthGuard)
  async getSubscription(@Request() req: any) {
    const sub = await this.paymentsService.getUserSubscription(req.user);
    return {
      success: true,
      subscription: sub,
    };
  }

  @Post('create-order')
  @UseGuards(SupabaseAuthGuard)
  async createOrder(@Request() req: any, @Body('planId') planId: string) {
    const orderData = await this.paymentsService.createOrder(req.user, planId);
    return {
      success: true,
      data: orderData,
    };
  }

  @Post('verify')
  @UseGuards(SupabaseAuthGuard)
  async verifyPayment(
    @Request() req: any,
    @Body()
    dto: {
      gatewayOrderId: string;
      gatewayPaymentId: string;
      gatewaySignature: string;
    },
  ) {
    const result = await this.paymentsService.verifyPayment(req.user, dto);
    return {
      success: true,
      data: result,
    };
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async webhook(
    @Body() body: any,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    return this.paymentsService.handleWebhook(body, signature);
  }
}

