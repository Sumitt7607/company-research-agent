import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const { user, quota, login, register, logout } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const guestLimit = quota?.guestLimit ?? 3;
  const authLimit = quota?.authenticatedLimit ?? 25;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, name || undefined);
      }
      navigate('/');
    } catch (err) {
      setError((err as Error).message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="rounded-xl border border-white/10 bg-slate-900/70 backdrop-blur-xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Signed in</h1>
              <p className="text-xs text-slate-300">{user.email}</p>
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-slate-950/65 p-4 text-sm space-y-1">
            <p className="text-slate-200">
              Daily search quota:{' '}
              <span className="font-semibold text-indigo-400">
                {quota ? `${quota.used} / ${quota.limit} used` : `${user.searchLimit} / day`}
              </span>
            </p>
            <p className="text-xs text-slate-400">
              Your email account unlocks up to {user.searchLimit} company research searches per day.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/25 border border-indigo-400/40 text-indigo-200">
          <Sparkles className="h-5 w-5" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          {mode === 'login' ? 'Sign in with Email' : 'Create your Account'}
        </h1>
        <p className="text-sm text-slate-300">
          Increase your daily search limit from{' '}
          <span className="text-white font-medium">{guestLimit}</span> (guest) to{' '}
          <span className="text-indigo-300 font-semibold">{authLimit} searches/day</span>.
        </p>
      </div>

      <div className="rounded-xl border border-white/10 bg-slate-900/70 backdrop-blur-xl p-6 space-y-5">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 rounded-lg bg-slate-950/65 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-white/10 text-white'
                : 'text-slate-300 hover:text-slate-100'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
              mode === 'register'
                ? 'bg-white/10 text-white'
                : 'text-slate-300 hover:text-slate-100'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-200 mb-1.5">
                Name <span className="text-slate-400">(optional)</span>
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full rounded-lg border border-white/10 bg-slate-950/65 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-lg border border-white/10 bg-slate-950/65 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                className="w-full rounded-lg border border-white/10 bg-slate-950/65 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Sign In & Unlock Higher Limit' : 'Create Account'}
          </button>
        </form>
      </div>

      <div className="text-center">
        <Link to="/" className="text-xs text-slate-300 hover:text-slate-100">
          ← Continue as guest ({guestLimit} searches/day)
        </Link>
      </div>
    </div>
  );
}
