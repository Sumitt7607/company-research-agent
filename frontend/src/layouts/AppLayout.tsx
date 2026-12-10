import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  Building2,
  GitCompare,
  LogIn,
  LogOut,
  Menu,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export function AppLayout() {
  const location = useLocation();
  const { user, quota, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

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
    <div className="min-h-screen text-slate-900 flex flex-col overflow-x-hidden">
      <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-slate-950/75 backdrop-blur-xl shadow-lg shadow-slate-950/20">
        <div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <Link to="/" className="flex items-center group shrink-0">
              <span className="text-sm font-bold tracking-tight text-white group-hover:text-indigo-200 transition-colors truncate">
                Company Research Agent
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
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

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {quota && (
              <span
                className={`hidden lg:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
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
              <div className="hidden sm:flex items-center gap-2">
                <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-slate-100">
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
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/30 hover:from-indigo-400 hover:to-violet-500 transition-all"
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
              title={
                health
                  ? health.status === 'healthy'
                    ? 'System Healthy'
                    : `${health.missingIntegrations.length} Config Issue(s)`
                  : 'Checking...'
              }
            >
              <Activity className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">
                {health
                  ? health.status === 'healthy'
                    ? 'System Healthy'
                    : `${health.missingIntegrations.length} Config Issue(s)`
                  : 'Checking...'}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white transition-colors"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-slate-950/95 px-4 py-3 space-y-3">
            <nav className="grid grid-cols-2 gap-2">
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
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                      active
                        ? 'bg-white/15 text-white border border-white/15'
                        : 'text-slate-300 bg-white/5 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                {quota && (
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
                      quota.remaining > 0
                        ? 'border-indigo-400/30 bg-indigo-500/20 text-indigo-200'
                        : 'border-rose-400/30 bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {quota.used}/{quota.limit} Searches
                  </span>
                )}
                {user && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs text-slate-100">
                    <UserCheck className="h-3 w-3 text-emerald-400" />
                    {user.email}
                  </span>
                )}
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/30"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
