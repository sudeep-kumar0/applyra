/**
 * Central Plan Configuration for Applyra (Frontend)
 * 
 * Rules:
 * - Free Member (₹0): Basic job discovery, preview up to 10 jobs, save up to 5 jobs.
 * - Starter Pass (₹49) [1st Paid Plan]:
 *   - Shows at least 25-50 jobs (direct employer previews + alerts + 50 saved jobs)
 *   - No ATS / Resume vault (strictly starts from Pro)
 * - Pro Career Pass (₹99) [2nd Paid Plan]:
 *   - All uncapped jobs & full feeds
 *   - Unlimited ATS Resume Matching & Private Vault
 *   - Full analytics & pipeline tracking
 */

export interface PlanLimits {
  atsScans: number; // 0 = locked/disabled, -1 = unlimited, >0 = scans/month
  maxResumes: number; // 0 = locked/disabled, -1 = unlimited, >0 = max saved
  jobAlerts: boolean;
  applicationAnalytics: boolean;
  savedJobsLimit: number; // Max saved jobs (-1 = unlimited)
  maxVisibleJobs: number; // Max job search results preview (-1 = unlimited, 25 for starter)
  fullDirectFeeds: boolean;
}

export type FeatureKey = keyof PlanLimits;

export interface PlanConfig {
  id: string;
  name: string;
  tagline: string;
  price: number; // in INR
  amountPaise: number; // 100 paise = 1 INR
  durationDays: number;
  popular?: boolean;
  badge?: string;
  features: string[];
  limits: PlanLimits;
}

export const PLANS: Record<string, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Free Member',
    tagline: 'Basic access to browse standard job listings and track applications',
    price: 0,
    amountPaise: 0,
    durationDays: 3650,
    features: [
      'Browse Standard Job Listings (Preview 10 jobs)',
      'Save up to 5 Target Jobs',
      'Basic Application Status Tracking',
      'Email Notifications for Applied Jobs',
    ],
    limits: {
      atsScans: 0, // No ATS
      maxResumes: 0, // No Resume Vault
      jobAlerts: false,
      applicationAnalytics: false,
      savedJobsLimit: 5,
      maxVisibleJobs: 10,
      fullDirectFeeds: false,
    },
  },
  starter: {
    id: 'starter',
    name: 'Starter Pass',
    tagline: 'Instant alerts and direct employer feeds to apply before the crowd',
    price: 49,
    amountPaise: 4900,
    durationDays: 30,
    popular: false,
    features: [
      'Browse up to 25 Verified Jobs per Search',
      'Matched Job Alerts & Push Feeds',
      'Preview Direct Employer & Career Portal Feeds',
      'Save up to 50 Target Jobs in Watchlist',
      'Direct Employer Application Links',
    ],
    limits: {
      atsScans: 0, // NO ATS in 1st plan
      maxResumes: 0, // NO Resume Vault in 1st plan
      jobAlerts: true,
      applicationAnalytics: false,
      savedJobsLimit: 50,
      maxVisibleJobs: 25, // At least 25 jobs in 1st plan
      fullDirectFeeds: false,
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro Career Pass',
    tagline: 'Complete career accelerator with ATS resume intelligence & full feeds',
    price: 99,
    amountPaise: 9900,
    durationDays: 30,
    popular: true,
    badge: 'Best Value',
    features: [
      'Unlimited Job Browsing & Full Direct Feeds',
      'Unlimited ATS Resume Matching & Scans',
      'Store Resumes in Private Vault',
      'Skill Gap Diagnostics (Matched vs Missing)',
      'Real-Time Matched Job Alerts',
      'Unlimited Saved Jobs Watchlist',
      'Full Job Search Analytics Dashboard',
    ],
    limits: {
      atsScans: -1, // Unlimited ATS in Pro!
      maxResumes: -1, // Unlimited Resumes in Pro!
      jobAlerts: true,
      applicationAnalytics: true,
      savedJobsLimit: -1,
      maxVisibleJobs: -1, // Unlimited
      fullDirectFeeds: true,
    },
  },
};

export function getEffectiveLimits(subscription?: {
  planId?: string;
  status?: string;
  currentPeriodEnd?: Date | string | null;
}): PlanLimits {
  if (!subscription) {
    return PLANS.free.limits;
  }
  const { planId = 'free', status, currentPeriodEnd } = subscription;
  const isActive = status === 'ACTIVE';
  const isNotExpired =
    !currentPeriodEnd || new Date(currentPeriodEnd).getTime() > Date.now();

  if (isActive && isNotExpired && PLANS[planId]) {
    return PLANS[planId].limits;
  }
  return PLANS.free.limits;
}
