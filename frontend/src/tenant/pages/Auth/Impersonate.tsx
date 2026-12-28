import { useEffect, useState } from 'react';
import { useSearchParams, Navigate, useNavigate } from 'react-router-dom';
import { useTenantAuth } from '../../hooks/useTenantAuth';
import { tenantApi, tenantWebApi } from '@/shared/utils/api';

export default function Impersonate() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [error, setError] = useState<string | null>(null);
  const { setAuth } = useTenantAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      setError('No impersonation token provided.');
      return;
    }

    // Call the backend to resolve the token
    tenantWebApi
      .post('/impersonate', { token })
      .then((res) => {
        const { token: authTok, user } = res.data;
        setAuth(user, authTok);
        navigate('/dashboard', { replace: true });
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to resolve impersonation token.');
      });
  }, [token, setAuth, navigate]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8 bg-slate-900 p-8 rounded-xl shadow-2xl border border-slate-800 text-center">
          <h2 className="text-2xl font-bold text-slate-100">Impersonation Failed</h2>
          <p className="text-red-400 mt-2">{error}</p>
          <button
            onClick={() => navigate('/login')}
            className="mt-6 w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 transition"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
        <p className="text-slate-400">Authenticating as tenant...</p>
      </div>
    </div>
  );
}
