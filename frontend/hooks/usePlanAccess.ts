'use client';

import { useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getEffectiveLimits, FeatureKey, PLANS, PlanLimits } from '@/lib/plans.config';

export function usePlanAccess() {
  const { mongoUser, isAdmin } = useAuth();

  const activePlanId = useMemo(() => {
    // Check if user has an explicit active subscription in MongoDB
    const sub = mongoUser?.subscription;
    if (sub && sub.status === 'ACTIVE') {
      const isNotExpired =
        !sub.currentPeriodEnd || new Date(sub.currentPeriodEnd).getTime() > Date.now();
      if (isNotExpired && PLANS[sub.planId]) {
        return sub.planId;
      }
    }

    // Only grant Pro to admins if they don't have a specific test subscription
    if (isAdmin) return 'pro';

    return 'free';
  }, [mongoUser, isAdmin]);

  const limits: PlanLimits = useMemo(() => {
    // If user has a specific plan (e.g. starter), respect that plan's exact limits
    const sub = mongoUser?.subscription;
    if (sub && sub.status === 'ACTIVE') {
      const isNotExpired =
        !sub.currentPeriodEnd || new Date(sub.currentPeriodEnd).getTime() > Date.now();
      if (isNotExpired && PLANS[sub.planId]) {
        return PLANS[sub.planId].limits;
      }
    }

    if (isAdmin) {
      return {
        atsScans: -1,
        maxResumes: -1,
        jobAlerts: true,
        applicationAnalytics: true,
        savedJobsLimit: -1,
        maxVisibleJobs: -1,
        fullDirectFeeds: true,
      };
    }

    return getEffectiveLimits(mongoUser?.subscription);
  }, [mongoUser, isAdmin]);

  /**
   * Check if a feature is unlocked (boolean or quota > 0 / unlimited)
   */
  const canAccess = (feature: FeatureKey): boolean => {
    const value = limits[feature];
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    return false;
  };

  /**
   * Get maximum quota allowed for numerical limits
   */
  const getLimit = (
    feature: 'atsScans' | 'maxResumes' | 'savedJobsLimit' | 'maxVisibleJobs',
  ): number => {
    return limits[feature];
  };

  /**
   * Find the minimum tier name required to unlock a feature
   */
  const getRequiredTier = (feature: FeatureKey): string => {
    const plansWithFeature = Object.values(PLANS).filter((p) => {
      const val = p.limits[feature];
      return val === true || (typeof val === 'number' && val === -1);
    });
    return plansWithFeature[0]?.name || 'Pro Career Pass';
  };

  return {
    activePlanId,
    activePlan: PLANS[activePlanId] || PLANS.free,
    limits,
    canAccess,
    getLimit,
    getRequiredTier,
    isAdmin,
  };
}
