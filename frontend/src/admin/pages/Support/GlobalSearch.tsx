import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '@/shared/utils/api';
import { SearchBar } from '@/shared/components/ui/SearchBar';
import { Select } from '@/shared/components/ui/Select';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Button } from '@/shared/components/ui/Button';

interface SearchResults {
  tenants: { id: number; name: string; business_name?: string; slug?: string; email?: string; status?: string; phone_number?: string }[];
  users: { id: number; name: string; email?: string; tenant_id?: number }[];
  contacts: { id: number; name: string; phone?: string; email?: string; tenant_id?: number }[];
  conversations: { id: number; tenant_id?: number; status?: string; last_message_preview?: string; last_message_at?: string }[];
  templates: { id: number; tenant_id?: number; name: string; category?: string; status?: string }[];
  campaigns: { id: number; tenant_id?: number; name: string; status?: string }[];
}

interface SearchApiResponse {
  data: SearchResults;
}

const TYPES = [
  { value: '', label: 'All types' },
  { value: 'tenants', label: 'Tenants' },
  { value: 'contacts', label: 'Contacts' },
  { value: 'conversations', label: 'Conversations' },
  { value: 'templates', label: 'Templates' },
  { value: 'campaigns', label: 'Campaigns' },
];

export default function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const runSearch = () => {
    if (!query.trim()) return;
    setLoading(true);
    adminApi
      .get<SearchApiResponse>('/search', { params: { q: query, type: type || undefined } })
      .then((res) => setResults(res.data?.data ?? null))
      .catch(() => setResults(null))
      .finally(() => {
        setLoading(false);
        setSearched(true);
      });
  };

  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      setSearched(false);
    }
  }, [query]);

  const total =
    (results?.tenants?.length ?? 0) +
    (results?.users?.length ?? 0) +
    (results?.contacts?.length ?? 0) +
    (results?.conversations?.length ?? 0) +
    (results?.templates?.length ?? 0) +
    (results?.campaigns?.length ?? 0);

  const groupCard = (title: string, count: number, children: React.ReactNode) =>
    count > 0 ? (
      <Card title={`${title} (${count})`}>
        <ul className="divide-y divide-slate-800">{children}</ul>
      </Card>
    ) : null;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-100">Global Search</h1>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-auto sm:w-full sm:max-w-sm">
          <SearchBar value={query} onChange={setQuery} placeholder="Search tenants, contacts, templates..." />
        </div>
        <div className="w-full sm:w-48">
          <Select label="" value={type} onChange={(e) => setType(e.target.value)} options={TYPES} />
        </div>
        <Button onClick={runSearch} loading={loading} className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold">
          Search
        </Button>
      </div>

      {loading && (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      )}

      {!loading && searched && !total && (
        <Card>
          <EmptyState title="No results found" description={`Nothing matched "${query}".`} />
        </Card>
      )}

      {!loading && searched && total > 0 && (
        <div className="space-y-5">
          {groupCard(
            'Tenants',
            results?.tenants?.length ?? 0,
            results?.tenants?.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link to={`/admin/tenants/${t.id}`} className="font-medium text-red-400 hover:text-red-300 hover:underline min-w-0">
                  {t.business_name || t.name}
                </Link>
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  {t.phone_number}
                  {t.status && <Badge color={t.status}>{t.status}</Badge>}
                </div>
              </li>
            ))
          )}

          {groupCard(
            'Users',
            results?.users?.length ?? 0,
            results?.users?.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-1 py-2">
                <span className="font-medium text-slate-100 min-w-0">{u.name}</span>
                <span className="text-sm text-slate-400">{u.email || '—'}</span>
              </li>
            ))
          )}

          {groupCard(
            'Contacts',
            results?.contacts?.length ?? 0,
            results?.contacts?.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-1 py-2">
                <span className="font-medium text-slate-100 min-w-0">{c.name}</span>
                <span className="text-sm text-slate-400">{c.phone || c.email || '—'}</span>
              </li>
            ))
          )}

          {groupCard(
            'Conversations',
            results?.conversations?.length ?? 0,
            results?.conversations?.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span className="truncate text-sm text-slate-300">
                  {typeof c.last_message_preview === 'string'
                    ? c.last_message_preview
                    : c.last_message_preview
                    ? (c.last_message_preview as any).text || (c.last_message_preview as any).message || 'Template message'
                    : '—'}
                </span>
                <Badge color={c.status || 'pending'}>{c.status || '—'}</Badge>
              </li>
            ))
          )}

          {groupCard(
            'Templates',
            results?.templates?.length ?? 0,
            results?.templates?.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium text-slate-100 min-w-0">{t.name}</span>
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
                  <span>{t.category}</span>
                  {t.status && <Badge color={t.status}>{t.status}</Badge>}
                </div>
              </li>
            ))
          )}

          {groupCard(
            'Campaigns',
            results?.campaigns?.length ?? 0,
            results?.campaigns?.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <span className="font-medium text-slate-100">{c.name}</span>
                {c.status && <Badge color={c.status}>{c.status}</Badge>}
              </li>
            ))
          )}
        </div>
      )}

      {!searched && !loading && (
        <Card>
          <EmptyState title="Search the platform" description="Enter a query to search across all resource types." />
        </Card>
      )}
    </div>
  );
}
