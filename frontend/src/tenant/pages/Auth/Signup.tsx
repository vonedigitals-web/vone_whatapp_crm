import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTenantAuth } from '@/tenant/hooks/useTenantAuth';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Card } from '@/shared/components/ui/Card';
import { tenantWebApi } from '@/shared/utils/api';

export default function Signup() {
  const navigate = useNavigate();
  const { setAuth } = useTenantAuth();
  
  const [businessName, setBusinessName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const res = await tenantWebApi.post('/register', {
        business_name: businessName,
        name,
        email,
        password
      });
      
      const { token, user } = res.data;
      setAuth(user, token);
      
      navigate('/inbox');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-8 relative">
      {/* Back to Home Button */}
      <div className="w-full max-w-md mb-4 flex justify-between items-center">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-300 hover:text-white transition-colors bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 shadow-sm hover:border-slate-700"
        >
          <span>←</span> Back to Home
        </a>
        <a
          href="/login"
          className="text-xs font-medium text-red-400 hover:text-red-300 hover:underline"
        >
          Already registered? Sign in →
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
          <p className="mt-1 text-sm text-slate-400">Create your business workspace</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Business Name"
            type="text"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Acme Corp"
            required
          />
          <Input
            label="Your Name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
            required
          />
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
            autoComplete="new-password"
            required
            hint="Minimum 8 characters"
          />

          {error && (
            <div className="rounded-md bg-red-950/80 border border-red-800 px-3 py-2 text-sm text-red-300">{error}</div>
          )}

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Create Account
          </Button>
          
          <div className="mt-4 text-center text-sm">
            <span className="text-slate-400">Already have an account? </span>
            <Link to="/login" className="font-semibold text-red-400 hover:text-red-300 hover:underline">
              Sign in
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
