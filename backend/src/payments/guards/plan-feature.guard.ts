import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_FEATURE_KEY } from '../decorators/require-feature.decorator';
import { FeatureKey, getUserPlanLimits, PLANS } from '../plans.config';

@Injectable()
export class PlanFeatureGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredFeature = this.reflector.getAllAndOverride<FeatureKey>(
      REQUIRE_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If route doesn't require any specific plan feature, allow access
    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required to access this feature.');
    }

    // Admins bypass all plan feature blocks
    if (user.is_admin || user.role === 'ADMIN') {
      return true;
    }

    const limits = getUserPlanLimits(user.subscription);
    const featureValue = limits[requiredFeature];

    // Boolean feature gate check
    if (typeof featureValue === 'boolean') {
      if (!featureValue) {
        // Find which plans unlock this feature to provide helpful upgrade message
        const unlockingPlans = Object.values(PLANS)
          .filter((p) => p.limits[requiredFeature] === true)
          .map((p) => p.name)
          .join(' or ');

        throw new ForbiddenException(
          `This feature is locked on your current plan. Upgrade to ${unlockingPlans || 'a higher plan'} to unlock it.`,
        );
      }
      return true;
    }

    // Numerical quota check (0 = locked, -1 = unlimited, >0 = has quota)
    if (typeof featureValue === 'number' && featureValue === 0) {
      throw new ForbiddenException(
        `Feature limit reached for your current plan. Please upgrade your subscription.`,
      );
    }

    return true;
  }
}

