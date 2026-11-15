'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { fetchApi } from '@/lib/api';
import {
  Check,
  Sparkles,
  ShieldCheck,
  Zap,
  Crown,
  ArrowRight,
  Lock,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

import { PLANS, PlanLimits, PlanConfig } from '@/lib/plans.config';

type PlanItem = PlanConfig;

// Fallback plans if backend is unreachable during static build
const FALLBACK_PLANS: PlanItem[] = [
  PLANS.starter,
  PLANS.pro,
].filter(Boolean);

export default function PlansPage() {
  const router = useRouter();
  const { user, profile } = useAuth();

  const [plans, setPlans] = useState<PlanItem[]>(FALLBACK_PLANS);
  const [activePlanId, setActivePlanId] = useState<string>('free');
  const [currentPeriodEnd, setCurrentPeriodEnd] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Load plans from backend & user subscription
  useEffect(() => {
    fetchApi('/payments/plans')
      .then((res) => {
        if (res && res.plans && Array.isArray(res.plans)) {
          setPlans(res.plans);
        }
      })
      .catch((err) => {
        console.warn('Could not load plans from API, using default plans:', err);
      });

    if (user) {
      fetchApi('/payments/subscription')
        .then((res) => {
          if (res && res.subscription) {
            setActivePlanId(res.subscription.planId || 'free');
            setCurrentPeriodEnd(res.subscription.currentPeriodEnd);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  // Dynamically load Razorpay Checkout script
  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window !== 'undefined' && (window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSubscribe = async (plan: PlanItem) => {
    setStatusMessage(null);

    // 1. Unauthenticated check
    if (!user) {
      router.push(`/login?redirect=/plans`);
      return;
    }

    // 2. Already on this plan
    if (activePlanId === plan.id) {
      setStatusMessage({
        type: 'success',
        text: `You are already subscribed to the ${plan.name}.`,
      });
      return;
    }

    setLoading(true);
    setSelectedPlanId(plan.id);

    try {
      // 3. Request backend to create Razorpay Order
      const res = await fetchApi('/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ planId: plan.id }),
      });

      if (!res || !res.data) {
        throw new Error('Failed to initiate checkout order.');
      }

      const orderData = res.data;

      // 4. Handle Mock/Sandbox flow (if Razorpay live keys are not configured yet)
      if (orderData.gatewayOrderId.startsWith('order_mock_')) {
        const verifyRes = await fetchApi('/payments/verify', {
          method: 'POST',
          body: JSON.stringify({
            gatewayOrderId: orderData.gatewayOrderId,
            gatewayPaymentId: `pay_mock_${Date.now()}`,
            gatewaySignature: 'mock_signature_dev',
          }),
        });

        if (verifyRes && verifyRes.success) {
          setActivePlanId(plan.id);
          setStatusMessage({
            type: 'success',
            text: `🎉 Payment successful! You have been upgraded to ${plan.name}.`,
          });
        }
        setLoading(false);
        setSelectedPlanId(null);
        return;
      }

      // 5. Real Razorpay Checkout flow
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Razorpay payment gateway failed to load. Please check your internet connection.');
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Applyra',
        description: `${plan.name} (30 Days)`,
        order_id: orderData.gatewayOrderId,
        prefill: {
          email: user.email || '',
          name: profile?.fullName || '',
          ...(profile?.phone ? { contact: profile.phone } : {}),
        },
        theme: {
          color: '#2563EB',
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setSelectedPlanId(null);
          },
        },
        handler: async (response: any) => {
          try {
            const verifyRes = await fetchApi('/payments/verify', {
              method: 'POST',
              body: JSON.stringify({
                gatewayOrderId: response.razorpay_order_id || orderData.gatewayOrderId,
                gatewayPaymentId: response.razorpay_payment_id,
                gatewaySignature: response.razorpay_signature,
              }),
            });

            if (verifyRes && verifyRes.success) {
              setActivePlanId(plan.id);
              setCurrentPeriodEnd(verifyRes.data?.currentPeriodEnd || null);
              setStatusMessage({
                type: 'success',
                text: `🎉 Payment successful! Welcome to ${plan.name}.`,
              });
            } else {
              throw new Error('Verification failed.');
            }
          } catch (verifyErr: any) {
            setStatusMessage({
              type: 'error',
              text: verifyErr.message || 'Payment verification failed. Please contact support.',
            });
          } finally {
            setLoading(false);
            setSelectedPlanId(null);
          }
        },
      };

      const razorpayInstance = new (window as any).Razorpay(options);
      razorpayInstance.open();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Payment initiation failed. Please try again.',
      });
      setLoading(false);
      setSelectedPlanId(null);
    }
  };

  const faqs = [
    {
      q: 'Which payment methods are accepted?',
      a: 'We accept all major Indian payment methods: UPI (Google Pay, PhonePe, Paytm, BHIM), Credit/Debit Cards (Visa, MasterCard, RuPay), and NetBanking across 50+ banks.',
    },
    {
      q: 'How quickly do features activate after payment?',
      a: 'Instantly! As soon as your transaction completes on UPI or Card, your account is immediately upgraded and your ATS resume quota and alerts are unlocked.',
    },
    {
      q: 'Can I upgrade or switch plans later?',
      a: 'Yes. You can upgrade from Starter to Pro or Elite at any time to unlock unlimited scans and priority company feeds.',
    },
    {
      q: 'Is my payment information safe?',
      a: '100% secure. Applyra never stores your card or banking details. All transactions are securely processed by Razorpay with 256-bit bank-grade encryption.',
    },
    {
      q: 'What happens when my 30-day plan expires?',
      a: 'Your account safely returns to the Free Tier. All your previously saved jobs, uploaded resumes, and application tracking history remain completely intact.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300 border border-brand-200 dark:border-brand-800 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <span>Simple, Transparent Pricing</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Accelerate Your Job Search with{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-600 to-teal-500">
              Applyra Pro
            </span>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400">
            Get unlimited ATS score diagnostics, instant alerts for newly scraped company feeds, and advanced resume optimization.
          </p>

          {activePlanId !== 'free' && (
            <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>
                Active Plan: <strong className="uppercase">{activePlanId}</strong>
                {currentPeriodEnd && ` (Valid until ${new Date(currentPeriodEnd).toLocaleDateString()})`}
              </span>
            </div>
          )}
        </div>

        {/* Status Alert Banner */}
        {statusMessage && (
          <div
            className={`max-w-xl mx-auto mb-8 p-4 rounded-2xl border text-sm flex items-start gap-3 shadow-sm ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/70 dark:border-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/70 dark:border-rose-800 dark:text-rose-300'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-600" />
            )}
            <div className="flex-1 font-medium">{statusMessage.text}</div>
          </div>
        )}

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto items-stretch">
          {plans.filter(Boolean).map((plan) => {
            const isCurrent = activePlanId === plan.id;
            const isProcessing = loading && selectedPlanId === plan.id;

            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-8 flex flex-col justify-between transition-all duration-200 ${
                  plan.popular
                    ? 'bg-white dark:bg-slate-900 border-2 border-brand-500 shadow-xl shadow-brand-500/10 md:-translate-y-2'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md'
                }`}
              >
                {/* Popular or Best Value Badge */}
                {plan.badge && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="px-3.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-gradient-to-r from-brand-600 to-teal-600 text-white shadow-md">
                      {plan.badge}
                    </span>
                  </div>
                )}

                <div>
                  {/* Plan Name & Tagline */}
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      {plan.name}
                    </h3>
                    {plan.popular && <Crown className="w-5 h-5 text-amber-500" />}
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 min-h-[32px] leading-relaxed">
                    {plan.tagline}
                  </p>

                  {/* Price */}
                  <div className="mt-6 mb-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold text-slate-900 dark:text-white">
                        ₹{plan.price}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        / 30 days
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-1">
                      One-time pass • No auto-debit surprise
                    </span>
                  </div>

                  {/* Feature Checklist */}
                  <div className="space-y-3 mb-8">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Included features:
                    </p>
                    {plan.features.map((feature, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <div className="w-4 h-4 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                        <span className="leading-relaxed">{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action CTA Button */}
                <div>
                  <button
                    onClick={() => handleSubscribe(plan)}
                    disabled={isCurrent || loading}
                    className={`w-full py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm ${
                      isCurrent
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-200 dark:border-slate-700'
                        : plan.popular
                        ? 'bg-brand-600 hover:bg-brand-700 text-white shadow-brand-500/25 hover:shadow-brand-500/35'
                        : 'bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
                    }`}
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : isCurrent ? (
                      <span>Current Active Plan</span>
                    ) : (
                      <>
                        <span>Get {plan.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>UPI, GPay, Cards & NetBanking</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Trust & Guarantee Banner */}
        <div className="mt-16 max-w-4xl mx-auto p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-600 flex items-center justify-center flex-shrink-0">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Instant Activation & Direct Company Redirects
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Applyra never holds your data or automates forms on third parties. Apply with 100% control on official portals.
              </p>
            </div>
          </div>
          <Link
            href="/jobs"
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap transition"
          >
            Explore Jobs First →
          </Link>
        </div>

        {/* FAQs */}
        <div className="mt-20 max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Have questions about billing, plans, or features? We're here to help.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="w-full p-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                  >
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {faq.q}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
