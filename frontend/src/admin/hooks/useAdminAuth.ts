import { useEffect, useState } from 'react';
import { useAdminAuth as useAdminAuthStore } from '../store/authStore';
import { adminApi } from '@/shared/utils/api';

export function useAdminAuth() {
  const { isAuthenticated, admin, login, logout, loadSession, isLoading } = useAdminAuthStore();
  const [profile, setProfile] = useState(admin);

  useEffect(() => {
    if (isAuthenticated && !profile) {
      adminApi
        .get('/me')
        .then((res) => setProfile(res.data))
        .catch(() => {
          localStorage.removeItem('admin_token');
          loadSession();
        });
    }
  }, [isAuthenticated, profile, loadSession]);

  return { isAuthenticated, admin: profile, login, logout, loadSession, isLoading };
}

export function usePlatformMetrics(pollMs = 10000) {
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = () => {
      adminApi
        .get('/dashboard/metrics')
        .then((res) => {
          setMetrics(res.data);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, pollMs);

    return () => clearInterval(interval);
  }, [pollMs]);

  return { metrics, loading };
}

export function useImpersonate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const impersonate = async (tenantId: number) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await adminApi.post(`/tenants/${tenantId}/impersonate`);
      if (data?.url) {
        // Resolve to the same origin as the admin app so the popup opens
        // synchronously within the user-gesture call stack (no about:blank).
        const absolute = data.url.startsWith('http')
          ? data.url
          : `${location.origin}${data.url}`;
        window.open(absolute, '_blank', 'noopener,noreferrer');
      }
      return data;
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Failed to start impersonation.');
      throw e;
    } finally {
      setLoading(false);
    }
  };

  return { impersonate, loading, error };
}
