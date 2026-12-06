import { Router } from 'express';
import { getDatabaseStatus } from '../database/connection.js';
import { getProviderStatus } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const db = getDatabaseStatus();
  const providers = getProviderStatus();

  const missingIntegrations: string[] = [];
  if (!db.configured) missingIntegrations.push('MONGODB_URI');
  if (!providers.ai.openaiConfigured && !providers.ai.geminiConfigured) {
    missingIntegrations.push('OPENAI_API_KEY or GEMINI_API_KEY');
  } else if (providers.ai.activeProvider === 'openai' && !providers.ai.openaiConfigured) {
    missingIntegrations.push('OPENAI_API_KEY (active AI provider is openai)');
  } else if (providers.ai.activeProvider === 'gemini' && !providers.ai.geminiConfigured) {
    missingIntegrations.push('GEMINI_API_KEY (active AI provider is gemini)');
  }

  if (!providers.search.tavilyConfigured && !providers.search.serperConfigured) {
    missingIntegrations.push('TAVILY_API_KEY or SERPER_API_KEY');
  } else if (providers.search.activeProvider === 'tavily' && !providers.search.tavilyConfigured) {
    missingIntegrations.push('TAVILY_API_KEY (active search provider is tavily)');
  } else if (providers.search.activeProvider === 'serper' && !providers.search.serperConfigured) {
    missingIntegrations.push('SERPER_API_KEY (active search provider is serper)');
  }

  const healthy = db.connected && missingIntegrations.length === 0;

  res.status(200).json({
    success: true,
    data: {
      status: healthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        configured: db.configured,
        connected: db.connected,
        error: db.error,
      },
      integrations: providers,
      missingIntegrations,
    },
  });
});
