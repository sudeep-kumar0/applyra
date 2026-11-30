'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, CheckCircle2, Lock, ArrowRight, X } from 'lucide-react';
import { PLANS } from '@/lib/plans.config';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureName?: string;
  recommendedPlanId?: 'starter' | 'pro' | 'elite';
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  featureName = 'This premium feature',
  recommendedPlanId = 'pro',
}) => {
  if (!isOpen) return null;

  const plan = PLANS[recommendedPlanId] || PLANS.pro;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden transform transition-all scale-100">
        {/* Header gradient banner */}
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 p-6 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors text-white"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/20 backdrop-blur-md mb-3 ring-4 ring-white/10">
            <Lock className="w-6 h-6 text-yellow-300" />
          </div>
          <h3 className="text-xl font-bold tracking-tight">Unlock {featureName}</h3>
          <p className="text-xs text-blue-100 mt-1">
            Supercharge your job search with higher limits and real-time alerts.
          </p>
        </div>

        {/* Plan highlight body */}
        <div className="p-6">
          <div className="border border-blue-100 bg-blue-50/50 rounded-xl p-4 mb-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                Recommended Plan
              </span>
              <div className="text-right">
                <span className="text-2xl font-bold text-gray-900">₹{plan.price}</span>
                <span className="text-xs text-gray-500"> / 30 days</span>
              </div>
            </div>
            <h4 className="font-semibold text-gray-900 text-sm">{plan.name}</h4>
            <p className="text-xs text-gray-600 mt-0.5">{plan.tagline}</p>
          </div>

          <div className="space-y-2 mb-6">
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
              Included with upgrade:
            </p>
            {plan.features.slice(0, 4).map((f, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-gray-600">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>{f}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <Link
              href="/plans"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-500/20 transition-all hover:scale-[1.01]"
            >
              <Sparkles className="w-4 h-4" />
              View All Plans & Upgrade
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              onClick={onClose}
              className="w-full py-2 text-xs font-medium text-gray-500 hover:text-gray-700 transition-colors"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

