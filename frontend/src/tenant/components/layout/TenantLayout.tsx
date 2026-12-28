import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { useTenantAuth } from '@/tenant/hooks/useTenantAuth';
import { tenantWebApi } from '@/shared/utils/api';
import {
  DashboardIcon,
  InboxIcon,
  ContactsIcon,
  BroadcastIcon,
  TemplatesIcon,
  FlowsIcon,
  AIAgentIcon,
  CatalogIcon,
  AnalyticsIcon,
  TeamIcon,
  BillingIcon,
  SettingsIcon,
  WhatsAppBrandIcon,
  WhatsAppProfileIcon,
  LockIcon,
} from '@/tenant/components/icons/TenantIcons';

interface NavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  lockable: boolean;
  minPlan?: 'starter' | 'professional' | 'enterprise';
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: DashboardIcon, path: '/dashboard', lockable: false },
  { key: 'inbox', label: 'Live Inbox', icon: InboxIcon, path: '/inbox', lockable: false },
  { key: 'contacts', label: 'Contacts', icon: ContactsIcon, path: '/contacts', lockable: false },
  { key: 'broadcast', label: 'Broadcasts', icon: BroadcastIcon, path: '/broadcast', lockable: true, minPlan: 'starter' },
  { key: 'templates', label: 'Templates', icon: TemplatesIcon, path: '/templates', lockable: true, minPlan: 'starter' },
  { key: 'whatsapp-profile', label: 'WhatsApp Profile', icon: WhatsAppProfileIcon, path: '/settings/whatsapp-profile', lockable: false },
  { key: 'flows', label: 'Flow Builder', icon: FlowsIcon, path: '/flows', lockable: true, minPlan: 'professional' },
  { key: 'ai', label: 'AI Agent', icon: AIAgentIcon, path: '/ai-agent', lockable: true, minPlan: 'professional' },
  // Catalog tab removed from user sidebar as it's not in use
  { key: 'analytics', label: 'Analytics', icon: AnalyticsIcon, path: '/analytics', lockable: true, minPlan: 'professional' },
  { key: 'team', label: 'Team', icon: TeamIcon, path: '/team', lockable: true, minPlan: 'starter' },
  { key: 'billing', label: 'Billing & Plans', icon: BillingIcon, path: '/billing', lockable: false },
  { key: 'settings', label: 'Settings', icon: SettingsIcon, path: '/settings', lockable: false },
];

export default function TenantLayout() {
  const { user, logout } = useTenantAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [metaConnected, setMetaConnected] = useState(false);
  const [isPaid, setIsPaid] = useState<boolean>(() => {
    const cached = localStorage.getItem('tenant_is_paid');
    return cached !== null ? cached === 'true' : true;
  });
  const [planSlug, setPlanSlug] = useState<string | null>(() => {
    return localStorage.getItem('tenant_plan_slug') || 'enterprise';
  });
  const [billingLoaded, setBillingLoaded] = useState(false);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  useEffect(() => {
    Promise.all([
      tenantWebApi.get('/settings/meta/status').catch(() => ({ data: { connected: false } })),
      tenantWebApi.get('/billing/summary').catch(() => ({ data: null })),
    ]).then(([metaRes, billRes]) => {
      const isMeta = Boolean(metaRes.data?.connected);
      setMetaConnected(isMeta);

      const billData = billRes.data;
      if (billData) {
        const paid = Boolean(
          billData.is_paid ||
          billData.status === 'active' ||
          (billData.plan && billData.status !== 'expired')
        );
        setIsPaid(paid);
        localStorage.setItem('tenant_is_paid', String(paid));

        const slug = billData?.plan?.slug || (paid ? 'enterprise' : 'starter');
        setPlanSlug(slug);
        localStorage.setItem('tenant_plan_slug', slug);
      }
      setBillingLoaded(true);
    });
  }, []);

  const planTierLevel: Record<string, number> = {
    starter: 1,
    professional: 2,
    enterprise: 3,
  };

  const userTierLevel = (isPaid && planSlug) ? (planTierLevel[planSlug] || 2) : 2;

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
  };

  const sidebarContent = (
    <aside
      className={`${
        collapsed ? 'w-[68px]' : 'w-60'
      } transition-all duration-200 bg-slate-900 text-slate-200 flex flex-col h-screen select-none border-r border-slate-800`}
    >
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/vone-logo-black.png?v=2"
            alt="WhatsApp CRM"
            className="w-8 h-8 rounded-lg object-contain shadow-sm shrink-0"
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-white text-sm truncate">
                VOne <span className="text-red-500 font-bold">CRM</span>
              </div>
              <div className="text-[10px] text-red-400 font-medium truncate">{user?.email}</div>
            </div>
          )}
        </div>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden md:flex w-6 h-6 rounded items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-xs font-mono"
          aria-label="Toggle sidebar"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '»' : '«'}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 scrollbar-thin space-y-0.5 px-2">
        {NAV_ITEMS.map((item) => {
          // When tenant is unlocked / paid, all features are unlocked without sidebar locks.
          // Lock badge is only shown if the tenant is unpaid or expired.
          const isItemLocked = billingLoaded && item.lockable && !isPaid;
          const IconComponent = item.icon;

          return (
            <NavLink
              key={item.key}
              to={item.path}
              onClick={closeMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all group ${
                  isActive
                    ? 'bg-red-600 text-white font-semibold shadow-md shadow-red-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`
              }
              title={collapsed ? item.label : undefined}
            >
              <IconComponent className="w-4 h-4 shrink-0 opacity-80 group-hover:opacity-100" />
              {!collapsed && (
                <div className="flex items-center justify-between flex-1 min-w-0">
                  <span className="truncate">{item.label}</span>
                  {isItemLocked && (
                    <span className="flex items-center gap-1 text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-semibold">
                      <LockIcon className="w-2.5 h-2.5" />
                      <span>Lock</span>
                    </span>
                  )}
                </div>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer / User Session */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm shadow-red-600/30">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.name || 'User'}</div>
              <div className="text-[10px] text-slate-400 capitalize truncate">{user?.role || 'Agent'}</div>
            </div>
          )}
        </div>
        {!collapsed && (
          <button
            onClick={handleLogout}
            className="text-xs text-red-400 hover:text-red-300 p-1.5 hover:bg-red-950/40 rounded transition-colors"
            title="Logout"
          >
            Logout
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex overflow-hidden font-sans">
      {/* Desktop sidebar */}
      <div className="hidden md:flex h-full shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={closeMobile}
        />
      )}

      {/* Mobile drawer */}
      <div
        className={`fixed inset-y-0 left-0 z-50 md:hidden transform transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </div>

      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="bg-slate-900 border-b border-slate-800 px-3 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden text-slate-300 hover:text-white p-1 -ml-1 shrink-0"
              aria-label="Open menu"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <img
              src="/vone-logo-black.png?v=2"
              alt="VOne"
              className="w-6 h-6 rounded object-contain shrink-0 md:hidden shadow-xs"
            />
            <div className="text-xs font-semibold text-slate-200 truncate max-w-[150px] sm:max-w-none">
              VOne <span className="text-red-500 font-bold">CRM</span> Workspace
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 ml-auto shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm shadow-red-600/30">
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div className="hidden lg:block">
                <div className="text-xs font-semibold text-white leading-tight">{user?.name}</div>
                <div className="text-[10px] text-slate-400 capitalize">{user?.role}</div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="text-xs font-medium text-red-400 hover:text-red-300 border border-red-900/60 hover:border-red-600 bg-red-950/30 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg shrink-0 transition-colors"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 overflow-y-auto overflow-x-hidden bg-slate-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
