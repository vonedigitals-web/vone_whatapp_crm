import { Navigate, Route, Routes } from 'react-router-dom';
import { useTenantAuth } from './hooks/useTenantAuth';
import TenantLayout from './components/layout/TenantLayout';
import Login from './pages/Auth/Login';
import Signup from './pages/Auth/Signup';
import Impersonate from './pages/Auth/Impersonate';
import Dashboard from './pages/Dashboard/Index';
import Inbox from './pages/Inbox/Index';
import ConversationView from './pages/Inbox/ConversationView';
import Contacts from './pages/Contacts/Index';
import ContactDetail from './pages/Contacts/ContactDetail';
import Broadcast from './pages/Broadcast/Index';
import CampaignDetail from './pages/Broadcast/CampaignDetail';
import Templates from './pages/Templates/Index';
import TemplateEditor from './pages/Templates/TemplateEditor';
import Flows from './pages/Flows/Index';
import FlowBuilder from './pages/Flows/FlowBuilder';
import AIAgent from './pages/AIAgent/Index';
import Analytics from './pages/Analytics/Index';
import Catalog from './pages/Catalog/Index';
import Team from './pages/Team/Index';
import MetaSetup from './pages/Settings/MetaSetup';
import Billing from './pages/Billing/Index';
import Settings from './pages/Settings/Index';
import Compliance from './pages/Settings/Compliance';
import WhatsAppProfile from './pages/Settings/WhatsAppProfile';

function Protected({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useTenantAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/impersonate" element={<Impersonate />} />
      <Route
        path="/"
        element={
          <Protected>
            <TenantLayout />
          </Protected>
        }
      >
        <Route index element={<Navigate to="/inbox" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="inbox" element={<Inbox />} />
        <Route path="inbox/:conversationId" element={<ConversationView />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="contacts/:id" element={<ContactDetail />} />
        <Route path="broadcast" element={<Broadcast />} />
        <Route path="broadcast/:id" element={<CampaignDetail />} />
        <Route path="templates" element={<Templates />} />
        <Route path="templates/new" element={<TemplateEditor />} />
        <Route path="templates/:id/edit" element={<TemplateEditor />} />
        <Route path="flows" element={<Flows />} />
        <Route path="flows/new" element={<FlowBuilder />} />
        <Route path="flows/:id/builder" element={<FlowBuilder />} />
        <Route path="ai-agent" element={<AIAgent />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="team" element={<Team />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/meta" element={<MetaSetup />} />
        <Route path="settings/compliance" element={<Compliance />} />
        <Route path="settings/whatsapp-profile" element={<WhatsAppProfile />} />
        <Route path="whatsapp-profile" element={<WhatsAppProfile />} />
        <Route path="billing" element={<Billing />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}