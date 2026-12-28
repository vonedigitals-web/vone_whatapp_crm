import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { tenantWebApi } from '@/shared/utils/api';
import { Spinner } from '@/shared/components/ui/Spinner';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { formatCurrency } from '@/shared/utils/formatters';

interface Plan {
  id: number;
  name: string;
  slug: string;
  badge?: string;
  price_monthly: number;
  message_quota: number;
  max_agents?: number;
  features: string[];
}

interface FeaturePaywallProps {
  featureName: string;
  featureIcon: string;
  featureDescription: string;
  minPlan?: 'starter' | 'professional' | 'enterprise';
  children: React.ReactNode;
}

export default function FeaturePaywall({
  featureName,
  featureIcon,
  featureDescription,
  minPlan = 'starter',
  children,
}: FeaturePaywallProps) {
  const [loading, setLoading] = useState(true);
  const [metaConnected, setMetaConnected] = useState(false);
  const [planActive, setPlanActive] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<any>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadRazorpay = () => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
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

  const checkStatus = async () => {
    try {
      const [metaRes, billingRes, plansRes] = await Promise.all([
        tenantWebApi.get('/settings/meta/status').catch(() => ({ data: { connected: false } })),
        tenantWebApi.get('/billing/summary').catch(() => ({ data: null })),
        tenantWebApi.get('/billing/plans').catch(() => ({ data: [] })),
      ]);

      const isMeta = Boolean(metaRes.data?.connected);
      setMetaConnected(isMeta);

      const billing = billingRes.data;
      const isPaidActive = Boolean(
        billing?.is_paid ||
        billing?.status === 'active' ||
        (billing?.status !== 'expired' && billing?.plan)
      );
      setPlanActive(isPaidActive);
      setCurrentPlan(isPaidActive ? (billing?.plan || { slug: billing?.plan_slug || 'starter' }) : null);

      const planList = Array.isArray(plansRes.data) ? plansRes.data : [];
      setPlans(planList);
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleActivatePlan = async (slug: string) => {
    setUpgrading(slug);
    try {
      // 1. Request checkout order from backend
      const res = await tenantWebApi.get<any>(`/billing/checkout/${slug}`);
      const data = res.data?.data || res.data;

      if (data.provider === 'razorpay') {
        const isLoaded = await loadRazorpay();
        if (!isLoaded) {
          alert('Razorpay payment gateway failed to load. Please check your internet connection.');
          return;
        }

        const options = {
          key: data.key,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'VONE DIGITALS WhatsApp CRM',
          description: `Activate ${slug.toUpperCase()} Plan (${data.currency} ${data.amount / 100})`,
          order_id: data.order_id,
          handler: async function (paymentRes: any) {
            try {
              setSubscribing(slug);
              const verifyRes = await tenantWebApi.post('/billing/verify', {
                razorpay_order_id: paymentRes.razorpay_order_id,
                razorpay_payment_id: paymentRes.razorpay_payment_id,
                razorpay_signature: paymentRes.razorpay_signature,
                plan_slug: slug,
              });

              if (verifyRes.data?.success || verifyRes.status === 200) {
                setSuccessMessage(`🎉 Payment verified! ${slug.toUpperCase()} plan activated. Unlocking ${featureName}...`);
                setTimeout(() => {
                  setPlanActive(true);
                  setSuccessMessage(null);
                  window.location.reload();
                }, 1500);
              }
            } catch (err: any) {
              alert(err?.response?.data?.message || 'Payment verification failed. Please contact support.');
            } finally {
              setSubscribing(null);
            }
          },
          prefill: {
            name: '',
            email: '',
          },
          theme: {
            color: '#2563eb',
          },
          modal: {
            ondismiss: function () {
              setSubscribing(null);
            },
          },
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', function (response: any) {
          alert('Payment Failed: ' + (response.error?.description || 'Transaction declined.'));
          setSubscribing(null);
        });
        rzp.open();
      } else if (data.checkout_url) {
        window.location.href = data.checkout_url;
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to initiate payment session. Please try again.');
    } finally {
      setUpgrading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  const planTierLevel: Record<string, number> = {
    starter: 1,
    professional: 2,
    enterprise: 3,
  };

  const requiredLevel = planTierLevel[minPlan] || 1;
  const userCurrentLevel = currentPlan?.slug ? (planTierLevel[currentPlan.slug] || 1) : (planActive ? 1 : 0);
  const isTierSatisfied = planActive && userCurrentLevel >= requiredLevel;

  // When plan tier is satisfied (or unlocked by admin), unlock the feature immediately!
  const isUnlocked = isTierSatisfied || planActive;

  if (isUnlocked) {
    return (
      <div className="space-y-4">
        {!metaConnected && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base">⚡</span>
              <span>
                <strong>Plan Active:</strong> You can build and configure your {featureName} now. Connect your WhatsApp Business API under <Link to="/settings" className="underline font-bold text-amber-950">Settings</Link> to start sending live WhatsApp messages to customers.
              </span>
            </div>
            <Link to="/settings" className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shrink-0 text-xs shadow-xs">
              Connect API →
            </Link>
          </div>
        )}
        {children}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6 animate-fade-in">
      {/* Paywall Header */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-sm text-center space-y-4">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-red-950/60 text-3xl shadow-inner border border-red-800/80 mx-auto">
          {featureIcon}
        </div>

        <div className="max-w-xl mx-auto space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-950/60 text-red-300 border border-red-800/80">
            <span>🔒</span> {minPlan === 'professional' ? 'Professional Plan Feature' : minPlan === 'enterprise' ? 'Enterprise Plan Feature' : 'Subscription Required'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
            Unlock {featureName}
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {featureDescription}
          </p>
          {planActive && !isTierSatisfied && (
            <p className="text-xs font-semibold text-red-300 bg-red-950/60 border border-red-800/80 rounded-lg p-2 max-w-md mx-auto">
              ℹ️ You are currently on the <strong>{currentPlan?.name || currentPlan?.slug || 'Starter'}</strong> plan. Upgrade to <strong>{minPlan.toUpperCase()}</strong> to unlock this feature.
            </p>
          )}
        </div>

        {/* 2-Step Checklist */}
        <div className="grid sm:grid-cols-2 gap-4 max-w-2xl mx-auto pt-4 text-left">
          {/* Step 1 */}
          <div className={`p-4 rounded-2xl border transition-all ${
            metaConnected ? 'bg-emerald-950/40 border-emerald-800/80' : 'bg-slate-950 border-slate-800 shadow-sm'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step 1</span>
              {metaConnected ? (
                <span className="text-xs font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-800/80 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  ✓ Connected
                </span>
              ) : (
                <span className="text-xs font-bold text-amber-300 bg-amber-950/80 border border-amber-800/80 px-2.5 py-0.5 rounded-full">
                  Required
                </span>
              )}
            </div>
            <h4 className="text-sm font-bold text-slate-100 mt-2">Connect Meta WhatsApp API</h4>
            <p className="text-xs text-slate-400 mt-1">
              Link your official WhatsApp Business Account (WABA) and phone number.
            </p>
            {!metaConnected && (
              <div className="mt-3">
                <Link
                  to="/settings/meta"
                  className="inline-flex items-center gap-1 text-xs font-bold text-red-400 hover:text-red-300 hover:underline"
                >
                  Connect with Meta Now →
                </Link>
              </div>
            )}
          </div>

          {/* Step 2 */}
          <div className={`p-4 rounded-2xl border transition-all ${
            planActive ? 'bg-emerald-950/40 border-emerald-800/80' : 'bg-slate-950 border-slate-800 shadow-sm'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step 2</span>
              {planActive ? (
                <span className="text-xs font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-800/80 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  ✓ Active ({currentPlan?.name || 'Starter'})
                </span>
              ) : (
                <span className="text-xs font-bold text-amber-300 bg-amber-950/80 border border-amber-800/80 px-2.5 py-0.5 rounded-full">
                  Payment Required
                </span>
              )}
            </div>
            <h4 className="text-sm font-bold text-slate-100 mt-2">
              {planActive ? `${currentPlan?.name || 'Starter'} Plan Active` : 'Activate Starter Plan (₹999/mo)'}
            </h4>
            <p className="text-xs text-slate-400 mt-1">
              {planActive
                ? `Your ${currentPlan?.name || 'Starter'} plan is active with verified payment. All plan features are unlocked.`
                : 'Includes 2,000 Messages/mo, Shared Inbox (2 Agents), and Broadcast Manager. Complete payment below to activate and unlock.'}
            </p>
            {!planActive && (
              <div className="mt-3">
                <span className="text-xs font-bold text-red-400">
                  Select a plan below to complete payment via Razorpay & unlock ↓
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-800/80 bg-emerald-950/60 p-4 text-emerald-300 text-center font-bold text-sm shadow-sm animate-pulse">
          {successMessage}
        </div>
      )}

      {/* Plan Selection Cards */}
      {!planActive && (
        <div className="space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-extrabold text-slate-100">Choose the Plan That Fits Your Scale</h2>
            <p className="text-xs text-slate-400">
              All plans include official Meta Cloud API connectivity and unlimited contacts.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* Starter Plan - Highlighted */}
            <div className="relative rounded-2xl border-2 border-red-600 bg-slate-900 p-6 shadow-xl flex flex-col justify-between">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider bg-red-600 text-white rounded-full shadow-sm">
                  Recommended to Unlock
                </span>
              </div>

              <div>
                <div className="text-center mb-4 pt-2">
                  <h3 className="text-lg font-bold text-slate-100">Starter</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Perfect for small businesses starting with WhatsApp marketing.</p>
                  <div className="mt-3 text-3xl font-extrabold text-slate-100">
                    ₹999
                    <span className="text-xs text-slate-400 font-normal"> /month</span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-300 mb-6">
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span><strong>1</strong> Official WhatsApp Phone Number</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Up to <strong>2,000</strong> Messages / mo</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Shared Team Inbox (<strong>2 Agents</strong>)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Meta Template Manager</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Basic Broadcast Campaigns</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Standard Support</span>
                  </li>
                </ul>
              </div>

              <Button
                variant="primary"
                onClick={() => handleActivatePlan('starter')}
                loading={subscribing === 'starter' || upgrading === 'starter'}
                className="w-full font-bold shadow-md shadow-red-950 py-2.5 bg-red-600 hover:bg-red-700 text-white"
              >
                Pay ₹999 & Activate Starter →
              </Button>
            </div>

            {/* Professional Plan */}
            <div className="relative rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-sm hover:border-slate-700 transition flex flex-col justify-between">
              <div>
                <div className="text-center mb-4">
                  <h3 className="text-lg font-bold text-slate-100">Professional</h3>
                  <p className="text-xs text-slate-400 mt-0.5">For growing businesses requiring AI automation and higher volumes.</p>
                  <div className="mt-3 text-3xl font-extrabold text-slate-100">
                    ₹2,499
                    <span className="text-xs text-slate-400 font-normal"> /month</span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-300 mb-6">
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span><strong>1</strong> Official WhatsApp Phone Number</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Up to <strong>15,000</strong> Messages / mo</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span><strong>5</strong> Team Members / Agents</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>⚡ Smart AI Agent Auto-Responder</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Visual Drag & Drop Flow Builder</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Priority Support</span>
                  </li>
                </ul>
              </div>

              <Button
                variant="primary"
                onClick={() => handleActivatePlan('professional')}
                loading={subscribing === 'professional' || upgrading === 'professional'}
                className="w-full font-bold shadow-md shadow-red-950 py-2.5 bg-red-600 hover:bg-red-700 text-white"
              >
                Pay ₹2,499 & Activate Pro →
              </Button>
            </div>

            {/* Enterprise Plan */}
            <div className="relative rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-sm hover:border-slate-700 transition flex flex-col justify-between">
              <div>
                <div className="text-center mb-4">
                  <h3 className="text-lg font-bold text-slate-100">Enterprise</h3>
                  <p className="text-xs text-slate-400 mt-0.5">High-volume businesses needing custom integrations and dedicated support.</p>
                  <div className="mt-3 text-3xl font-extrabold text-slate-100">
                    ₹5,999
                    <span className="text-xs text-slate-400 font-normal"> /month</span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs text-slate-300 mb-6">
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span><strong>1</strong> Official WhatsApp Phone Number</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span><strong>Unlimited</strong> Message Throughput</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span><strong>Unlimited</strong> Team Agents</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Custom AI Agent Training</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>Dedicated Webhook & API</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-red-500 font-bold">✓</span>
                    <span>24/7 Dedicated Account Manager</span>
                  </li>
                </ul>
              </div>

              <Button
                variant="outline"
                onClick={() => handleActivatePlan('enterprise')}
                loading={subscribing === 'enterprise' || upgrading === 'enterprise'}
                className="w-full font-bold py-2.5 text-slate-200 border-slate-700 hover:border-red-500"
              >
                Pay ₹5,999 & Activate Enterprise →
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
