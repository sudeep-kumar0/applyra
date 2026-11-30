import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import {
  PlanHistory,
  PlanHistorySchema,
} from './schemas/plan-history.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { PlanFeatureGuard } from './guards/plan-feature.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PlanHistory.name, schema: PlanHistorySchema },
      { name: User.name, schema: UserSchema },
    ]),
    AuthModule,
    UsersModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, PlanFeatureGuard],
  exports: [PaymentsService, PlanFeatureGuard],
})
export class PaymentsModule {}
