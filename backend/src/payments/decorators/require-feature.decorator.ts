import { SetMetadata } from '@nestjs/common';
import { FeatureKey } from '../plans.config';

export const REQUIRE_FEATURE_KEY = 'require_feature';

/**
 * Decorator to enforce plan entitlement on backend routes.
 * Usage: @RequireFeature('aiOptimizer')
 */
export const RequireFeature = (feature: FeatureKey) =>
  SetMetadata(REQUIRE_FEATURE_KEY, feature);

