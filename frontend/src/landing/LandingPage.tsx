import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Bootstrap Icons for Landing Page
const WhatsAppIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.707 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232" />
  </svg>
);

const RobotIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M6 12.5a.5.5 0 0 1 .5-.5h3a.5.5 0 0 1 0 1h-3a.5.5 0 0 1-.5-.5M3 8.062C3 6.76 4.235 5.7 5.789 5.7h4.422C11.765 5.7 13 6.76 13 8.062v1.876C13 11.24 11.765 12.3 10.211 12.3H5.789C4.235 12.3 3 11.24 3 9.938zm1.5 0v1.876c0 .546.602 1.062 1.289 1.062h4.422c.687 0 1.289-.516 1.289-1.062V8.062c0-.546-.602-1.062-1.289-1.062H5.789C5.102 7 4.5 7.516 4.5 8.062" />
    <path d="M7.5 1.5v2h1v-2a.5.5 0 0 0-1 0M5 3.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5M1 7.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1-.5-.5m12 0a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 0 1h-1a.5.5 0 0 1-.5-.5M6 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0m6 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />
  </svg>
);

const MegaphoneIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M13 2.5a1.5 1.5 0 0 1 3 0v11a1.5 1.5 0 0 1-3 0zm-1 .724c-2.067.95-4.539 1.481-7 1.656v6.237a25 25 0 0 1 1.088.085l2.42 2.42a.5.5 0 0 0 .708 0l1.292-1.293a.5.5 0 0 0 .146-.353V3.224zm-7.5 2.2a29 29 0 0 0-3.162.185A.5.5 0 0 0 1 6.11v3.78a.5.5 0 0 0 .438.496 29 29 0 0 0 3.062.18z" />
  </svg>
);

const FileTextIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M9.293 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4.707A1 1 0 0 0 13.707 4L10 .293A1 1 0 0 0 9.293 0M9.5 3.5v-2l3 3h-2a1 1 0 0 1-1-1M4.5 9a.5.5 0 0 1 0-1h7a.5.5 0 0 1 0 1zM4 10.5a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 0 1h-7a.5.5 0 0 1-.5-.5m.5 2.5a.5.5 0 0 1 0-1h4a.5.5 0 0 1 0 1z" />
  </svg>
);

const GraphUpIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path fillRule="evenodd" d="M0 0h1v15h15v1H0zm14.817 3.113a.5.5 0 0 1 .07.704l-4.5 5.5a.5.5 0 0 1-.74.037L7.06 6.767l-3.656 5.027a.5.5 0 0 1-.808-.588l4-5.5a.5.5 0 0 1 .758-.06l2.609 2.61 4.15-5.073a.5.5 0 0 1 .704-.07" />
  </svg>
);

const PeopleIcon = ({ className = 'w-6 h-6' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M7 14s-1 0-1-1 1-4 5-4 5 3 5 4-1 1-1 1zm4-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6m-5.784 6A2.24 2.24 0 0 1 5 13c0-1.355.68-2.75 1.936-3.72A6.3 6.3 0 0 0 5 9c-4 0-5 3-5 4s1 1 1 1zM4.5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5" />
  </svg>
);

const LightningIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 16 16" fill="currentColor">
    <path d="M5.52.359A.5.5 0 0 1 6 0h4a.5.5 0 0 1 .474.658L8.694 6H12.5a.5.5 0 0 1 .395.807l-7 9a.5.5 0 0 1-.873-.454L6.82 9H3.5a.5.5 0 0 1-.48-.641z" />
  </svg>
);

const FEATURES = [
  {
    icon: WhatsAppIcon,
    iconColor: 'text-emerald-600 bg-emerald-50',
    title: 'Official WhatsApp Cloud API',
    description: 'Direct integration with Meta Graph API for maximum message throughput, official green tick support, and zero ban risks.',
    tag: 'Official Meta Partner',
  },
  {
    icon: RobotIcon,
    iconColor: 'text-blue-600 bg-blue-50',
    title: 'Autonomous AI Customer Agent',
    description: 'Ultra-fast sub-second AI responses that automatically answer customer inquiries, qualify leads, and hand off to human agents.',
    tag: '0.1s Response Time',
  },
  {
    icon: MegaphoneIcon,
    iconColor: 'text-amber-600 bg-amber-50',
    title: 'Smart Broadcast Campaigns',
    description: 'Send targeted broadcasts with verified Meta templates, personalized dynamic tags, scheduling, and live delivery tracking.',
    tag: 'High Delivery Rate',
  },
  {
    icon: FileTextIcon,
    iconColor: 'text-purple-600 bg-purple-50',
    title: 'Meta Template Manager',
    description: 'Create, edit, preview, and submit WhatsApp message templates directly to Meta for instant approval right inside the CRM.',
    tag: 'One-Click Sync',
  },
  {
    icon: GraphUpIcon,
    iconColor: 'text-teal-600 bg-teal-50',
    title: 'Real-Time Analytics',
    description: 'Track sent, delivered, read rates, response times, conversation costs, and team performance metrics in a live dashboard.',
    tag: 'Live ROI Tracking',
  },
  {
    icon: PeopleIcon,
    iconColor: 'text-indigo-600 bg-indigo-50',
    title: 'Multi-Agent Team Inbox',
    description: 'Shared inbox with internal notes, agent assignment, quick canned responses, custom contact labels, and customer service windows.',
    tag: 'Seamless Collaboration',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Connect WhatsApp WABA',
    description: 'Link your Meta Business Account and phone number in less than 2 minutes using our automated setup wizard.',
    badge: 'Quick Setup',
  },
  {
    step: '02',
    title: 'Set Up AI & Automation Flows',
    description: 'Deploy our visual drag-and-drop conversational workflows and connect the smart AI agent for 24/7 auto-replies.',
    badge: 'Drag & Drop',
  },
  {
    step: '03',
    title: 'Engage, Broadcast & Grow',
    description: 'Launch personalized marketing campaigns, support customers in real time, and scale your business revenue.',
    badge: 'Scale Fast',
  },
];

interface LandingPlan {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  popular: boolean;
  badgeText?: string | null;
  cta: string;
}

const DEFAULT_PLANS: LandingPlan[] = [
  {
    name: 'Starter',
    price: '₹999',
    period: '/month',
    description: 'Perfect for small businesses starting with WhatsApp marketing.',
    features: [
      '1 Official WhatsApp Business Number',
      'Up to 2,000 Messages / mo',
      'Shared Team Inbox (2 Agents)',
      'Meta Template Manager',
      'Basic Broadcast Campaigns',
      'Standard Support',
    ],
    popular: false,
    badgeText: null,
    cta: 'Start Free Trial',
  },
  {
    name: 'Professional',
    price: '₹2,499',
    period: '/month',
    description: 'For growing businesses requiring AI automation and higher volumes.',
    features: [
      '1 Official WhatsApp Business Number',
      'Up to 15,000 Messages / mo',
      '5 Team Members / Agents (Shared Inbox)',
      '⚡ Smart AI Auto-Responder (24/7)',
      'Visual Drag & Drop Flow Builder',
      'Advanced Analytics & Reports',
      'Priority Support',
    ],
    popular: true,
    badgeText: 'Most Popular',
    cta: 'Get Started Now',
  },
  {
    name: 'Enterprise',
    price: '₹5,999',
    period: '/month',
    description: 'High-volume businesses needing custom integrations and dedicated support.',
    features: [
      'Dedicated Official WhatsApp Number Setup',
      'Unlimited Message Throughput',
      'Unlimited Team Agents',
      'Custom AI Agent Training',
      'Dedicated Webhook & API Access',
      'Custom Integrations (CRM / ERP)',
      'Dedicated Account Manager',
    ],
    popular: false,
    badgeText: null,
    cta: 'Contact Sales',
  },
];

const TESTIMONIALS = [
  {
    name: 'Rajesh Sharma',
    role: 'Founder & CEO, RetailKart',
    comment: 'VOne CRM transformed our customer support. Our broadcast open rate went from 18% on email to 94% on WhatsApp. The AI assistant handles 60% of routine questions instantly!',
    rating: 5,
    avatar: 'RS',
  },
  {
    name: 'Priya Sundaram',
    role: 'Head of Growth, EduSphere',
    comment: 'The visual flow builder is fantastic. We built a course inquiry bot in 15 minutes that qualifies students and routes them to counselors. Highly recommended!',
    rating: 5,
    avatar: 'PS',
  },
  {
    name: 'Vikram Malhotra',
    role: 'Operations Director, CleanCare Services',
    comment: 'Automated appointment reminders cut our no-show rate by 75%. The multi-agent shared inbox keeps our entire team coordinated without any duplicate messages.',
    rating: 5,
    avatar: 'VM',
  },
];

const FAQS = [
  {
    q: 'What is VOne CRM?',
    a: 'VOne CRM is an enterprise-grade WhatsApp Business CRM platform powered by the official Meta WhatsApp Cloud API and Advanced AI. It helps businesses manage customer conversations, run high-converting broadcast campaigns, and automate support.',
  },
  {
    q: 'Do I need an official Meta WhatsApp Business Account (WABA)?',
    a: 'Yes. Our platform connects directly to Meta Cloud API using your WABA credentials. This ensures your account remains 100% compliant with WhatsApp policies with no risk of number bans.',
  },
  {
    q: 'How does the AI Assistant integration work?',
    a: 'We leverage state-of-the-art AI inference to provide instant, contextual customer support answers in under 0.2 seconds. When complex queries occur, it seamlessly hands off the conversation to a human team member.',
  },
  {
    q: 'Can multiple agents use the same WhatsApp phone number?',
    a: 'Yes! VOne CRM provides a unified Multi-Agent Shared Inbox so your entire team can reply from a single official WhatsApp business number without conflicting or missing chats.',
  },
  {
    q: 'How fast can I start sending messages?',
    a: 'Setup takes under 5 minutes. As soon as you link your Meta credentials and select an approved template, you can start sending campaigns and responding to inbound messages immediately.',
  },
];

const FEATURE_NAME_MAP: Record<string, string> = {
  broadcast: 'Broadcast Campaigns & Bulk Messaging',
  templates: 'Official Meta Template Approval & Sync',
  flows: 'Visual Drag & Drop Flow Builder',
  ai_agent: '⚡ Smart AI Auto-Responder (24/7)',
  catalog: 'WhatsApp Product Catalog & Cart',
  analytics: 'Advanced Analytics & Delivery Reports',
  team: 'Multi-Agent Shared Inbox & Routing',
  api: 'Dedicated Webhooks & REST API Access',
};

function buildPlanFeatures(p: any): string[] {
  const rawFeatures: string[] = Array.isArray(p.features) ? p.features : [];
  
  // If the plan has full sentence features stored (custom admin text with spaces)
  const hasFullSentences = rawFeatures.length > 0 && rawFeatures.every(f => typeof f === 'string' && (f.includes(' ') || f.length > 25));
  if (hasFullSentences) {
    return rawFeatures.map((f: string) => f.replace(/groq\s*ai/gi, 'Smart AI').replace(/groq/gi, 'Smart AI'));
  }

  const list: string[] = [];

  // 1. Quota & Limits
  if (p.max_waba !== undefined && p.max_waba !== null) {
    list.push(p.max_waba > 0 ? `${p.max_waba} Official WhatsApp Phone Number${p.max_waba === 1 ? '' : 's'}` : 'Unlimited Official WhatsApp Numbers');
  } else {
    list.push('1 Official WhatsApp Phone Number');
  }

  if (p.message_quota !== undefined && p.message_quota !== null) {
    list.push(p.message_quota > 0 ? `Up to ${Number(p.message_quota).toLocaleString('en-IN')} Messages / mo` : 'Unlimited Message Throughput');
  }

  if (p.max_agents !== undefined && p.max_agents !== null) {
    list.push(p.max_agents > 0 ? `${p.max_agents} Team Member${p.max_agents === 1 ? '' : 's'} (Shared Inbox)` : 'Unlimited Team Agents');
  }

  // 2. Feature modules mapped from slugs
  rawFeatures.forEach((f: string) => {
    if (typeof f !== 'string') return;
    const key = f.trim().toLowerCase();
    if (FEATURE_NAME_MAP[key]) {
      list.push(FEATURE_NAME_MAP[key]);
    } else if (f.trim().length > 0) {
      list.push(f.trim().replace(/groq\s*ai/gi, 'Smart AI').replace(/groq/gi, 'Smart AI'));
    }
  });

  // 3. Support / SLA
  const slug = (p.slug || p.name || '').toLowerCase();
  if (slug.includes('enterprise')) {
    list.push('Dedicated Webhooks & REST API Access');
    list.push('Dedicated Account Manager & 99.9% SLA');
  } else if (slug.includes('professional') || slug.includes('pro')) {
    list.push('Priority WhatsApp & Email Support');
  } else {
    list.push('Standard Community & Email Support');
  }

  return Array.from(new Set(list));
}

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [plansList, setPlansList] = useState<LandingPlan[]>(DEFAULT_PLANS);
  const [simStep, setSimStep] = useState(0);
  const [isTyping, setIsTyping] = useState(false);

  // Live Auto-Simulated WhatsApp Conversation Animation
  useEffect(() => {
    const timer = setInterval(() => {
      setSimStep((prev) => {
        if (prev === 0) {
          setIsTyping(true);
          return 1;
        } else if (prev === 1) {
          setIsTyping(false);
          return 2;
        } else if (prev === 2) {
          return 3;
        } else if (prev === 3) {
          return 4;
        } else {
          return 0; // loop back
        }
      });
    }, 2800);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    axios
      .get('/api/plans')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          const mapped = res.data.map((p: any) => ({
            name: p.name,
            price: `₹${Number(p.price_monthly ?? p.price ?? 0).toLocaleString('en-IN')}`,
            period: '/month',
            description: p.description || 'All-in-one official WhatsApp CRM plan for your business.',
            features: buildPlanFeatures(p),
            popular: Boolean(p.badge && p.badge.toLowerCase().includes('popular')) || /professional|popular/i.test(p.slug || ''),
            badgeText: p.badge || (/professional|popular/i.test(p.slug || '') ? 'Most Popular' : null),
            cta: p.cta_text || (p.slug?.includes('enterprise') ? 'Contact Sales' : p.slug?.includes('professional') ? 'Get Started Now' : 'Start Free Trial'),
          }));
          setPlansList(mapped);
        }
      })
      .catch(() => {
        // Fallback to DEFAULT_PLANS
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-red-600 selection:text-white">
      {/* 1. Navbar */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-slate-950/90 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/vone-logo-black.png?v=2"
              alt="VOne CRM"
              className="h-10 w-10 rounded-xl shadow-md shadow-slate-950/80 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <span className="text-xl font-black tracking-tight text-white whitespace-nowrap">
                VOne <span className="text-red-600 font-black">CRM</span>
              </span>
              <span className="ml-2 hidden sm:inline-flex items-center gap-1 rounded-full bg-red-950/60 px-2 py-0.5 text-[10px] font-semibold text-red-400 border border-red-800/60">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                WhatsApp Official
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#features" className="hover:text-red-400 transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-red-400 transition-colors">How It Works</a>
            <a href="#pricing" className="hover:text-red-400 transition-colors">Pricing</a>
            <a href="#testimonials" className="hover:text-red-400 transition-colors">Testimonials</a>
            <a href="#faq" className="hover:text-red-400 transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/login"
              className="inline-flex items-center justify-center px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-600/30 transition-all hover:shadow-lg whitespace-nowrap"
            >
              User Login
            </a>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-24 lg:pt-24 lg:pb-32">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(45rem_50rem_at_top,rgba(220,38,38,0.15),theme(colors.slate.950))]" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-950/70 text-red-300 text-xs font-semibold mb-6 border border-red-800/60 shadow-sm">
              <LightningIcon className="w-3.5 h-3.5 text-red-400" />
              <span>Next-Gen WhatsApp Business Automation & AI Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight sm:leading-none">
              Supercharge Customer Engagement on{' '}
              <span className="bg-gradient-to-r from-red-500 via-rose-500 to-red-400 bg-clip-text text-transparent">
                WhatsApp
              </span>
            </h1>

            <p className="mt-6 text-lg sm:text-xl text-slate-400 leading-relaxed">
              Connect your official Meta WhatsApp Business API in minutes. Run broadcast campaigns, deploy lightning-fast AI bots, and collaborate in a shared multi-agent team inbox.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-3.5 rounded-xl text-base font-bold bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/30 hover:shadow-xl transition-all"
              >
                Get Started Free →
              </a>
              <a
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-base font-semibold bg-slate-900 text-slate-200 border border-slate-800 hover:bg-slate-850 hover:border-slate-700 transition-all"
              >
                Access User Login
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="text-red-500 font-bold">✓</span> Meta Official API
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-red-500 font-bold">✓</span> No Ban Risk
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-red-500 font-bold">✓</span> Sub-second Smart AI
              </span>
            </div>
          </div>

          {/* Interactive Hero Chat UI Mockup with Live Animation */}
          <div className="mt-16 max-w-4xl mx-auto rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
            <div className="bg-slate-950 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-white text-xs border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-3 w-3 rounded-full bg-red-500 shrink-0" />
                <div className="h-3 w-3 rounded-full bg-yellow-500 shrink-0" />
                <div className="h-3 w-3 rounded-full bg-green-500 shrink-0" />
                <span className="ml-2 font-mono text-slate-300 font-semibold truncate">
                  VOne WhatsApp Live Automation Preview
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => setSimStep(0)}
                  className="text-[11px] text-slate-400 hover:text-white underline"
                >
                  Restart Demo
                </button>
                <span className="inline-flex items-center gap-1 text-red-400">
                  <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                  Live AI Engine
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-6 bg-slate-950/90 space-y-4 min-h-[380px] transition-all">
              {/* Message 1: Inbound Lead */}
              <div className={`flex justify-start transition-all duration-500 ${simStep >= 0 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                <div className="max-w-[85%] sm:max-w-md rounded-2xl rounded-bl-sm bg-slate-900 border border-slate-800 px-4 py-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-xs text-slate-200 font-bold">Customer</p>
                    <span className="text-[10px] bg-red-950/60 text-red-400 font-semibold px-2 py-0.5 rounded-full border border-red-800/50">
                      Verified Lead
                    </span>
                  </div>
                  <p className="text-sm text-slate-300">Hi! I’d like to know more about your WhatsApp CRM & automation packages.</p>
                  <span className="text-[10px] text-slate-500 mt-1 block text-right">12:30 pm</span>
                </div>
              </div>

              {/* Typing Indicator */}
              {isTyping && simStep === 1 && (
                <div className="flex justify-end animate-pulse">
                  <div className="rounded-2xl rounded-br-sm bg-red-950/60 border border-red-800/60 text-red-300 px-4 py-2 text-xs flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
                    <RobotIcon className="w-4 h-4 text-red-400" />
                    <span>AI Assistant is generating instant response...</span>
                  </div>
                </div>
              )}

              {/* Message 2: Smart AI Instant Auto-Reply */}
              {simStep >= 2 && (
                <div className="flex justify-end animate-fadeIn">
                  <div className="max-w-[85%] sm:max-w-md rounded-2xl rounded-br-sm bg-red-600 text-white px-4 py-3 shadow-md">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-red-100 font-semibold mb-1">
                      <span className="inline-flex items-center gap-1.5"><RobotIcon className="w-3.5 h-3.5" /> Smart AI Assistant (0.1s)</span>
                      <span className="bg-red-700/60 px-1.5 py-0.5 rounded text-[10px]">Auto-Reply</span>
                    </div>
                    <p className="text-sm leading-relaxed">
                      Hello! Welcome to V ONE DIGITALS. We offer official Meta Cloud API, AI Auto-Replies, Broadcast Campaigns, and Multi-Agent Inboxes. Would you like our services catalogue or to schedule a live demo call?
                    </p>
                    <span className="text-[10px] text-red-200 mt-1 block text-right">12:30 pm ✓✓</span>
                  </div>
                </div>
              )}

              {/* Message 3: Customer follow-up */}
              {simStep >= 3 && (
                <div className="flex justify-start animate-fadeIn">
                  <div className="max-w-[85%] sm:max-w-md rounded-2xl rounded-bl-sm bg-slate-900 border border-slate-800 px-4 py-3 shadow-sm">
                    <p className="text-xs text-slate-200 font-bold mb-1">Customer</p>
                    <p className="text-sm text-slate-300">Please connect me with a consultant for a quick call.</p>
                    <span className="text-[10px] text-slate-500 mt-1 block text-right">12:31 pm</span>
                  </div>
                </div>
              )}

              {/* Message 4: Live Human Agent Hand-off */}
              {simStep >= 4 && (
                <div className="flex justify-end animate-fadeIn">
                  <div className="max-w-[85%] sm:max-w-md rounded-2xl rounded-br-sm bg-slate-850 border border-slate-700 text-white px-4 py-3 shadow-md">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-300 font-semibold mb-1">
                      <span className="inline-flex items-center gap-1.5"><PeopleIcon className="w-3.5 h-3.5 text-red-400" /> Assigned Agent (Live Support)</span>
                      <span className="bg-red-950/60 text-red-400 border border-red-800/50 px-1.5 py-0.5 rounded text-[10px]">Human Hand-off</span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-200">
                      Sure thing! I have scheduled a callback for today at 3:00 PM. Looking forward to speaking with you!
                    </p>
                    <span className="text-[10px] text-slate-400 mt-1 block text-right">12:31 pm ✓✓</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Features Section */}
      <section id="features" className="py-20 bg-slate-950 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-red-500">Built for Growth</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">Everything You Need to Scale on WhatsApp</h2>
            <p className="text-slate-400 mt-3 text-base">Comprehensive tools designed to maximize conversions, automate workflows, and retain customers.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {FEATURES.map((feat) => {
              const IconComp = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-800 p-6 hover:border-red-500/80 hover:shadow-xl hover:shadow-red-950/20 transition-all duration-300 bg-slate-900/90 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center transition-colors shadow-sm bg-red-950/60 text-red-400 border border-red-800/50">
                        <IconComp className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] font-semibold text-red-400 bg-red-950/60 px-2.5 py-1 rounded-full border border-red-800/60">
                        {feat.tag}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white mt-4">{feat.title}</h3>
                    <p className="text-sm text-slate-400 mt-2 leading-relaxed">{feat.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. How It Works Section */}
      <section id="how-it-works" className="py-20 bg-slate-900/60 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-red-500">Simplicity First</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">How VOne <span className="text-red-500 font-bold">CRM</span> Works</h2>
            <p className="text-slate-400 mt-3 text-base">Go live in three simple steps without writing a single line of code.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {STEPS.map((s) => (
              <div key={s.step} className="relative rounded-2xl bg-slate-900 border border-slate-800 p-8 shadow-sm">
                <span className="text-4xl font-black text-red-500/20">{s.step}</span>
                <span className="ml-3 text-xs font-semibold text-red-400 bg-red-950/60 px-2 py-0.5 rounded-full border border-red-800/60">
                  {s.badge}
                </span>
                <h3 className="text-xl font-bold text-white mt-4">{s.title}</h3>
                <p className="text-sm text-slate-400 mt-2 leading-relaxed">{s.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Pricing Section */}
      <section id="pricing" className="py-20 bg-slate-950 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-red-500">Simple Transparent Pricing</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">Choose the Plan That Fits Your Scale</h2>
            <p className="text-slate-400 mt-3 text-base">All plans include official Meta Cloud API connectivity and unlimited contacts.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
            {plansList.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-3xl p-8 flex flex-col justify-between transition-all duration-300 ${
                  plan.popular
                    ? 'bg-slate-900 text-white shadow-2xl border-2 border-red-500 scale-105 z-10'
                    : 'bg-slate-900/90 text-white border border-slate-800 shadow-sm hover:border-slate-700'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-20">
                    <span className="inline-flex items-center gap-1.5 bg-red-600 text-white text-xs font-black uppercase tracking-wider px-4 py-1.5 rounded-full shadow-lg shadow-red-600/40 border border-red-400/40 whitespace-nowrap">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      {plan.badgeText || 'Most Popular'}
                    </span>
                  </div>
                )}

                <div className={plan.popular ? 'pt-2' : ''}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-2xl font-black text-white tracking-tight">{plan.name}</h3>
                      <p className="text-xs mt-1.5 text-slate-400 leading-relaxed min-h-[34px]">{plan.description}</p>
                    </div>
                  </div>
                  
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">{plan.price}</span>
                    <span className="text-sm font-semibold text-slate-400">{plan.period}</span>
                  </div>

                  <ul className="mt-8 space-y-3.5 text-sm">
                    {plan.features.map((f: string) => {
                      const isHighlight = f.includes('⚡') || f.includes('AI') || f.includes('Unlimited');
                      return (
                        <li key={f} className="flex items-start gap-3">
                          <span className="mt-0.5 text-red-500 font-black shrink-0 text-base">✓</span>
                          <span className={isHighlight ? 'font-semibold text-white' : 'text-slate-300'}>
                            {f}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-800">
                  <a
                    href="/login"
                    className={`w-full inline-flex items-center justify-center py-3.5 px-4 rounded-xl text-sm font-bold transition-all shadow-sm ${
                      plan.popular
                        ? 'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/30'
                        : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    {plan.cta} →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Testimonials Section */}
      <section id="testimonials" className="py-20 bg-slate-900/60 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-red-500">Loved by Businesses</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">What Our Customers Say</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex text-amber-400 text-sm mb-3">{'★'.repeat(t.rating)}</div>
                  <p className="text-sm text-slate-300 leading-relaxed italic">"{t.comment}"</p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-red-950/70 text-red-400 border border-red-800/60 font-bold flex items-center justify-center text-xs">
                    {t.avatar}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">{t.name}</h4>
                    <p className="text-xs text-slate-400">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ Accordion Section */}
      <section id="faq" className="py-20 bg-slate-950 border-t border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-red-500">Got Questions?</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white mt-2">Frequently Asked Questions</h2>
          </div>

          <div className="space-y-4">
            {FAQS.map((faq, idx) => (
              <div key={faq.q} className="rounded-2xl border border-slate-800 overflow-hidden transition-colors bg-slate-900/80">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 font-bold text-white hover:bg-slate-850 text-base"
                >
                  <span>{faq.q}</span>
                  <span className="text-slate-400 text-xl font-normal">{openFaq === idx ? '−' : '+'}</span>
                </button>
                {openFaq === idx && (
                  <div className="px-6 pb-5 pt-1 text-sm text-slate-300 leading-relaxed bg-slate-950/60 border-t border-slate-800/60">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Ultra-Professional Modern SaaS Footer */}
      <footer className="bg-slate-950 text-slate-400 pt-16 pb-12 border-t border-slate-800 text-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
            {/* Column 1: Brand & Bio */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/vone-logo-black.png?v=2"
                  alt="VOne CRM"
                  className="h-10 w-10 rounded-xl shadow-md shadow-slate-900/30 object-contain shrink-0"
                />
                <div>
                  <span className="text-xl font-black text-white tracking-tight">VOne <span className="text-red-500">CRM</span></span>
                  <span className="block text-[11px] text-red-400 font-semibold tracking-wide">
                    WhatsApp Business Solution Provider
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                Enterprise WhatsApp Cloud API CRM platform. Scale conversations, broadcast approved templates, build visual automation workflows, and resolve customer queries 24/7 with Autonomous AI.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 text-slate-300 px-3 py-1 rounded-full">
                  <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                  Meta Official API Partner
                </span>
                <span className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 text-slate-300 px-3 py-1 rounded-full">
                  🔒 256-Bit SSL Encrypted
                </span>
              </div>
            </div>

            {/* Column 2: Platform Features */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Platform</h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li><a href="#features" className="hover:text-red-400 transition-colors">Meta WhatsApp Cloud API</a></li>
                <li><a href="#features" className="hover:text-red-400 transition-colors">Smart AI Auto-Responder</a></li>
                <li><a href="#features" className="hover:text-red-400 transition-colors">Visual Drag & Drop Flows</a></li>
                <li><a href="#features" className="hover:text-red-400 transition-colors">Smart Broadcast Campaigns</a></li>
                <li><a href="#features" className="hover:text-red-400 transition-colors">Shared Multi-Agent Inbox</a></li>
                <li><a href="#features" className="hover:text-red-400 transition-colors">E-Commerce & WhatsApp Catalog</a></li>
              </ul>
            </div>

            {/* Column 3: Solutions */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Solutions</h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li><a href="#pricing" className="hover:text-red-400 transition-colors">For E-Commerce & Retail</a></li>
                <li><a href="#pricing" className="hover:text-red-400 transition-colors">For Education & Coaching</a></li>
                <li><a href="#pricing" className="hover:text-red-400 transition-colors">For Real Estate & Auto</a></li>
                <li><a href="#pricing" className="hover:text-red-400 transition-colors">Customer Support Desk</a></li>
                <li><a href="#how-it-works" className="hover:text-red-400 transition-colors">Lead Qualification Bot</a></li>
              </ul>
            </div>

            {/* Column 4: Portals & Access */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Access & Support</h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li><a href="/login" className="hover:text-red-400 transition-colors font-medium">User & Team Login →</a></li>
                <li><a href="/signup" className="hover:text-red-400 transition-colors font-medium">Create New Workspace →</a></li>
                <li><a href="#faq" className="hover:text-red-400 transition-colors">Knowledge Base & FAQ</a></li>
                <li><a href="mailto:support@vonedigitals.com" className="hover:text-red-400 transition-colors">support@vonedigitals.com</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar: Copyright & System Status */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-4 text-center sm:text-left">
              <p>© {new Date().getFullYear()} V ONE DIGITALS. All rights reserved.</p>
              <span className="hidden sm:inline text-slate-700">•</span>
              <p>Powered by Official Meta WhatsApp Graph API v25.0 & Advanced AI.</p>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-red-400 bg-red-950/80 px-3 py-1 rounded-full border border-red-800/50 font-mono text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                All Cloud Services Operational
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
