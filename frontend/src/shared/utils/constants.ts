export const CONVERSATION_STATUSES = ['open', 'pending', 'resolved', 'needs_human'] as const;
export const MESSAGE_TYPES = ['text', 'image', 'video', 'audio', 'document', 'location'] as const;
export const TEMPLATE_CATEGORIES = ['marketing', 'utility', 'authentication'] as const;
export const TEMPLATE_STATUS = { PENDING: 'pending', APPROVED: 'approved', REJECTED: 'rejected' } as const;
export const PLAN_SLUGS = { STATER: 'starter', PRO: 'pro', BUSINESS: 'business' } as const;

export const STATUS_COLORS: Record<string, string> = {
  open: 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60',
  pending: 'bg-amber-950/80 text-amber-400 border border-amber-800/60',
  resolved: 'bg-slate-850 text-slate-300 border border-slate-700',
  needs_human: 'bg-red-950/80 text-red-400 border border-red-800/60',
  active: 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60',
  trial: 'bg-blue-950/80 text-blue-400 border border-blue-800/60',
  suspended: 'bg-red-950/80 text-red-400 border border-red-800/60',
  cancelled: 'bg-slate-800 text-slate-400 border border-slate-700',
  approved: 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60',
  rejected: 'bg-red-950/80 text-red-400 border border-red-800/60',
  sending: 'bg-blue-950/80 text-blue-400 border border-blue-800/60',
  completed: 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60',
  scheduled: 'bg-purple-950/80 text-purple-400 border border-purple-800/60',
  draft: 'bg-slate-800 text-slate-300 border border-slate-700',
  failed: 'bg-red-950/80 text-red-400 border border-red-800/60',
};

export const ACTIVITY_ACTIONS: Record<string, string> = {
  'message.sent': 'Sent a message',
  'message.received': 'Received a message',
  'contact.created': 'Contact created',
  'contact.updated': 'Contact updated',
  'template.submit': 'Template submitted',
  'template.approved': 'Template approved',
  'campaign.created': 'Campaign created',
  'campaign.launched': 'Campaign launched',
  'conversation.assigned': 'Conversation assigned',
  'agent.login': 'Agent logged in',
};