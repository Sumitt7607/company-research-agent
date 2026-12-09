import { Link, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Building2,
  GitCompare,
  LogIn,
  LogOut,
  Settings,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export function AppLayout() {
  const location = useLocation();
  const { user, quota, logout } = useAuth();
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: api.getHealth,
    refetchInterval: 30000,
  });

  const navItems = [
    { to: '/', label: 'Dashboard', icon: Building2 },
    { to: '/compare', label: 'Compare', icon: GitCompare },
    { to: '/evaluation', label: 'Evaluation', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen text-slate-900 flex flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-slate-950/70 backdrop-blur-xl shadow-lg shadow-slate-950/20">
        <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center group">
              <span className="text-sm font-bold tracking-tight text-white group-hover:text-indigo-200 transition-colors">
                Company Research Agent
              </span>
            </Link>

            <nav className="hidden sm:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                      active
                        ? 'bg-white/15 text-white border border-white/15 shadow-xs'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {quota && (
              <span
                className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  quota.remaining > 0
                    ? 'border-indigo-400/30 bg-indigo-500/20 text-indigo-200'
                    : 'border-rose-400/30 bg-rose-500/20 text-rose-200'
                }`}
                title="Daily company research search quota"
              >
                {quota.used}/{quota.limit} Searches
              </span>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-slate-100">
                  <UserCheck className="h-3 w-3 text-emerald-400" />
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white transition-colors"
                >
                  <LogOut className="h-3 w-3" />
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/30 hover:from-indigo-400 hover:to-violet-500 transition-all"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}

            <Link
              to="/settings"
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                health?.status === 'healthy'
                  ? 'border-emerald-400/30 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/30 bg-amber-500/20 text-amber-200'
              }`}
            >
              <Activity className="h-3 w-3" />
              {health
                ? health.status === 'healthy'
                  ? 'System Healthy'
                  : `${health.missingIntegrations.length} Config Issue(s)`
                : 'Checking...'}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
