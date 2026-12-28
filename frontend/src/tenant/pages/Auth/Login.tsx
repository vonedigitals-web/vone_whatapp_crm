import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTenantAuth } from '@/tenant/hooks/useTenantAuth';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Card } from '@/shared/components/ui/Card';

export default function Login() {
  const navigate = useNavigate();
  const { login, isLoading } = useTenantAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      navigate('/inbox');
    } catch {
      setError('Invalid email or password. Please try again.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-8 relative">
      {/* Back to Home Button */}
      <div className="w-full max-w-md mb-4 flex items-center">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-white transition-colors bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 shadow-sm hover:border-slate-700"
        >
          <span>←</span> Back to Home
        </a>
      </div>

      <Card className="w-full max-w-md shadow-2xl border-slate-800 bg-slate-900/90 text-slate-100">
        <div className="mb-6 text-center">
          <img
            src="/vone-logo-black.png?v=2"
            alt="WhatsApp CRM"
            className="mx-auto mb-3 h-14 w-14 rounded-2xl shadow-md shadow-slate-950/80 object-contain"
          />
          <h1 className="text-xl font-bold text-white">VOne <span className="text-red-500">CRM</span></h1>
          <p className="mt-1 text-sm text-slate-400">Sign in to your business workspace</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />

          {error && (
            <div className="rounded-md bg-red-950/80 border border-red-800 px-3 py-2 text-sm text-red-300">{error}</div>
          )}

          <Button type="submit" loading={isLoading} className="w-full" size="lg">
            Sign in
          </Button>
          
          <div className="mt-4 text-center text-sm">
            <span className="text-slate-400">Don't have an account? </span>
            <Link to="/signup" className="font-semibold text-red-400 hover:text-red-300 hover:underline">
              Create workspace
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
