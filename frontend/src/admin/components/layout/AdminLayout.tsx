import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { useAdminAuth } from '@/admin/hooks/useAdminAuth';
import {
  DashboardIcon,
  TenantsIcon,
  UsersIcon,
  BillingIcon,
  ReceiptIcon,
  PlansIcon,
  LiveMessagesIcon,
  DeliveryHealthIcon,
  AdminUsersIcon,
  GlobalSearchIcon,
  PlatformSettingsIcon,
  AnnouncementsIcon,
  LightningIcon,
} from '@/admin/components/icons/BootstrapIcons';

interface NavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    section: 'Overview',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: DashboardIcon, path: '/admin/dashboard' },
    ],
  },
  {
    section: 'Management',
    items: [
      { key: 'tenants', label: 'Tenants', icon: TenantsIcon, path: '/admin/tenants' },
      { key: 'users', label: 'User Accounts', icon: UsersIcon, path: '/admin/users' },
      { key: 'billing', label: 'Billing & Revenue', icon: BillingIcon, path: '/admin/billing/revenue' },
      { key: 'receipts', label: 'Payment Receipts', icon: ReceiptIcon, path: '/admin/billing/receipts' },
      { key: 'profile-changes', label: 'Profile Changes', icon: ReceiptIcon, path: '/admin/billing/profile-changes' },
      { key: 'plans', label: 'Plans & Pricing', icon: PlansIcon, path: '/admin/billing/plans' },
    ],
  },
  {
    section: 'Monitoring',
    items: [
      { key: 'live', label: 'Live Messages', icon: LiveMessagesIcon, path: '/admin/messages/live' },
      { key: 'delivery', label: 'Delivery Health', icon: DeliveryHealthIcon, path: '/admin/messages/health' },
    ],
  },
  {
    section: 'Security',
    items: [
      { key: 'admins', label: 'Admin Users', icon: AdminUsersIcon, path: '/admin/security/admins' },
    ],
  },
  {
    section: 'Support',
    items: [
      { key: 'search', label: 'Global Search', icon: GlobalSearchIcon, path: '/admin/support/search' },
    ],
  },
  {
    section: 'Settings',
    items: [
      { key: 'settings', label: 'Platform Settings', icon: PlatformSettingsIcon, path: '/admin/settings' },
      { key: 'announcements', label: 'Announcements', icon: AnnouncementsIcon, path: '/admin/settings/announcements' },
    ],
  },
];

export default function AdminLayout() {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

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

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const sidebarContent = (
    <aside
      className={`${
        collapsed ? 'w-16' : 'w-64'
      } transition-all duration-200 bg-slate-900 text-slate-200 flex flex-col h-screen select-none border-r border-slate-800`}
    >
      {/* Header / Brand */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/vone-logo-black.png?v=2"
            alt="VOne CRM"
            className="w-8 h-8 rounded-lg object-contain shadow-sm shrink-0"
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-white text-sm tracking-tight truncate">
                VOne <span className="text-red-500 font-bold">CRM</span>
              </div>
              <div className="text-[10px] text-red-400 font-semibold uppercase tracking-wider">Super Admin</div>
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

      {/* Navigation list */}
      <nav className="flex-1 overflow-y-auto py-3 scrollbar-thin space-y-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.section}>
            {!collapsed && (
              <div className="px-4 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {section.section}
              </div>
            )}
            <div className="space-y-0.5 px-2">
              {section.items.map((item) => {
                const IconComponent = item.icon;
                return (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all group ${
                        isActive
                          ? 'bg-red-600 text-white shadow-md shadow-red-600/30 font-semibold'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <IconComponent className="w-4 h-4 shrink-0 opacity-80 group-hover:opacity-100" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer / User Profile */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm shadow-red-600/30">
            {admin?.name?.[0]?.toUpperCase() || 'A'}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{admin?.name || 'Super Admin'}</div>
              <div className="text-[10px] text-slate-400 truncate">{admin?.email || 'admin@example.com'}</div>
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

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="bg-slate-900 border-b border-slate-800 px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between sticky top-0 z-30 shadow-sm">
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
            <h1 className="text-xs sm:text-sm font-semibold text-slate-200 truncate max-w-[130px] sm:max-w-none">Platform Control Center</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <div className="hidden sm:block text-xs text-slate-400 font-medium">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2.5 sm:pl-3 sm:border-l sm:border-slate-800">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-red-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm shadow-red-600/30">
                {admin?.name?.[0]?.toUpperCase() || 'A'}
              </div>
              <div className="hidden lg:block">
                <div className="text-xs font-semibold text-white">{admin?.name || 'Admin'}</div>
                <div className="text-[10px] text-slate-400 font-medium capitalize">{admin?.role || 'Super Admin'}</div>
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

        <main className="flex-1 p-3 sm:p-5 md:p-6 overflow-y-auto overflow-x-hidden bg-slate-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
