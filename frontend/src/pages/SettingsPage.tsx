import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Save, XCircle } from 'lucide-react';
import { api } from '../services/api';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['settings'],
    queryFn: api.getSettings,
  });

  const [aiProvider, setAiProvider] = useState<'openai' | 'gemini'>('openai');
  const [aiModel, setAiModel] = useState('gpt-4o-mini');
  const [searchProvider, setSearchProvider] = useState<'tavily' | 'serper'>('tavily');
  const [maxTime, setMaxTime] = useState(180);
  const [maxTokens, setMaxTokens] = useState(120000);
  const [maxCost, setMaxCost] = useState(0.5);
  const [maxSearchCalls, setMaxSearchCalls] = useState(18);
  const [maxPages, setMaxPages] = useState(20);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) {
      setAiProvider(data.settings.aiProvider);
      setAiModel(data.settings.aiModel);
      setSearchProvider(data.settings.searchProvider);
      setMaxTime(data.settings.maxResearchTimeSeconds);
      setMaxTokens(data.settings.maxTokenBudget);
      setMaxCost(data.settings.maxEstimatedCost);
      setMaxSearchCalls(data.settings.maxSearchCalls);
      setMaxPages(data.settings.maxPagesPerRun);
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: api.updateSettings,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['health'] });
      setSavedMsg('Settings updated successfully.');
      setTimeout(() => setSavedMsg(null), 3000);
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-300 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading settings...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        {(error as Error)?.message || 'Failed to load settings.'}
      </div>
    );
  }

  const providers = data.providers;

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Settings & Integrations</h1>
        <p className="mt-1 text-sm text-slate-300">
          Configure AI/search providers and default execution budgets. API keys are managed
          exclusively via server environment variables and are never exposed to the browser.
        </p>
      </div>

      {/* API Configuration Status */}
      <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-6 space-y-4">
        <h2 className="text-base font-medium text-white">API Configuration Status</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <StatusRow label="MongoDB Atlas (MONGODB_URI)" ok={providers.database.configured} />
          <StatusRow label="OpenAI (OPENAI_API_KEY)" ok={providers.ai.openaiConfigured} />
          <StatusRow label="Google Gemini (GEMINI_API_KEY)" ok={providers.ai.geminiConfigured} />
          <StatusRow label="Tavily Search (TAVILY_API_KEY)" ok={providers.search.tavilyConfigured} />
          <StatusRow label="Serper Search (SERPER_API_KEY)" ok={providers.search.serperConfigured} />
        </div>
      </div>

      {/* Runtime Configuration Form */}
      <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-6 space-y-5">
        <h2 className="text-base font-medium text-white">Provider & Budget Defaults</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">AI Provider</label>
            <select
              value={aiProvider}
              onChange={(e) => {
                const p = e.target.value as 'openai' | 'gemini';
                setAiProvider(p);
                setAiModel(p === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini');
              }}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            >
              <option value="openai">OpenAI</option>
              <option value="gemini">Google Gemini</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">AI Model</label>
            <input
              type="text"
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">Search Provider</label>
            <select
              value={searchProvider}
              onChange={(e) => setSearchProvider(e.target.value as 'tavily' | 'serper')}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            >
              <option value="tavily">Tavily Search API</option>
              <option value="serper">Serper Google Search API</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Max Execution Time (seconds)
            </label>
            <input
              type="number"
              value={maxTime}
              onChange={(e) => setMaxTime(Number(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Max Token Budget
            </label>
            <input
              type="number"
              value={maxTokens}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Max Estimated Cost (USD)
            </label>
            <input
              type="number"
              step="0.05"
              value={maxCost}
              onChange={(e) => setMaxCost(Number(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Max Search Calls per Run
            </label>
            <input
              type="number"
              value={maxSearchCalls}
              onChange={(e) => setMaxSearchCalls(Number(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1.5">
              Max Pages Retrieved per Run
            </label>
            <input
              type="number"
              value={maxPages}
              onChange={(e) => setMaxPages(Number(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {savedMsg && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
            {savedMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={() =>
              mutation.mutate({
                aiProvider,
                aiModel,
                searchProvider,
                maxResearchTimeSeconds: maxTime,
                maxTokenBudget: maxTokens,
                maxEstimatedCost: maxCost,
                maxSearchCalls,
                maxPagesPerRun: maxPages,
              })
            }
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}

function StatusRow({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/65 px-3.5 py-2.5 text-xs">
      <span className="text-slate-200">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
          <CheckCircle2 className="h-3.5 w-3.5" /> Configured
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-slate-400">
          <XCircle className="h-3.5 w-3.5" /> Not Set
        </span>
      )}
    </div>
  );
}
