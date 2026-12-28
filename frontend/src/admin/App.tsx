import { Routes, Route, Navigate } from 'react-router-dom';
import { useAdminAuth } from './hooks/useAdminAuth';
import AdminLayout from './components/layout/AdminLayout';
import Login from './pages/Auth/Login';
import Dashboard from './pages/Dashboard/Index';
import TenantList from './pages/Tenants/TenantList';
import TenantDetail from './pages/Tenants/TenantDetail';
import Revenue from './pages/Billing/Revenue';
import Plans from './pages/Billing/Plans';
import PaymentReceipts from './pages/Billing/PaymentReceipts';
import LiveMonitor from './pages/Messages/LiveMonitor';
import DeliveryHealth from './pages/Messages/DeliveryHealth';
import Health from './pages/System/Health';
import AuditLog from './pages/Security/AuditLog';
import AbuseDetection from './pages/Security/AbuseDetection';
import AdminUsers from './pages/Security/AdminUsers';
import GlobalSearch from './pages/Support/GlobalSearch';
import ImpersonationLog from './pages/Support/ImpersonationLog';
import UserAccounts from './pages/Users/UserAccounts';
import PlatformSettings from './pages/Settings/PlatformSettings';
import FeatureFlags from './pages/Settings/FeatureFlags';
import Announcements from './pages/Settings/Announcements';
import ProfileChanges from './pages/Billing/ProfileChanges';

function Protected({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAdminAuth();
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/login" element={<Login />} />

      <Route
        path="/admin"
        element={
          <Protected>
            <AdminLayout />
          </Protected>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="tenants" element={<TenantList />} />
        <Route path="tenants/:id" element={<TenantDetail />} />
        <Route path="users" element={<UserAccounts />} />
        <Route path="billing/revenue" element={<Revenue />} />
        <Route path="billing/plans" element={<Plans />} />
        <Route path="billing/receipts" element={<PaymentReceipts />} />
        <Route path="billing/invoices" element={<PaymentReceipts />} />
        <Route path="billing/profile-changes" element={<ProfileChanges />} />
        <Route path="profile-changes" element={<ProfileChanges />} />
        <Route path="messages/live" element={<LiveMonitor />} />
        <Route path="messages/health" element={<DeliveryHealth />} />
        <Route path="system/health" element={<Health />} />
        <Route path="security/audit-log" element={<AuditLog />} />
        <Route path="security/abuse" element={<AbuseDetection />} />
        <Route path="security/admins" element={<AdminUsers />} />
        <Route path="support/search" element={<GlobalSearch />} />
        <Route path="support/impersonation-log" element={<ImpersonationLog />} />
        <Route path="settings" element={<PlatformSettings />} />
        <Route path="settings/feature-flags" element={<FeatureFlags />} />
        <Route path="settings/announcements" element={<Announcements />} />
      </Route>

      <Route path="*" element={<Navigate to="/admin/login" replace />} />
    </Routes>
  );
}