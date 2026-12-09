import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from monorepo root or backend directory
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const normalizedEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (val) => (typeof val === 'string' ? (val.trim().toLowerCase() || undefined) : val),
    z.enum(values)
  );

const positiveIntEnv = (fallback: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().int().positive()).default(fallback);

const positiveNumEnv = (fallback: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().positive()).default(fallback);

const envSchema = z.object({
  PORT: positiveIntEnv(5000),
  NODE_ENV: normalizedEnum(['development', 'production', 'test'] as const).default('development'),
  FRONTEND_URL: z.preprocess(emptyToUndefined, z.string().trim()).default('http://localhost:5173'),
  MONGODB_URI: z.string().trim().default(''),

  AI_PROVIDER: normalizedEnum(['openai', 'gemini'] as const).default('openai'),
  AI_MODEL: z.string().trim().default(''),
  OPENAI_API_KEY: z.string().trim().default(''),
  GEMINI_API_KEY: z.string().trim().default(''),

  SEARCH_PROVIDER: normalizedEnum(['tavily', 'serper'] as const).default('tavily'),
  TAVILY_API_KEY: z.string().trim().default(''),
  SERPER_API_KEY: z.string().trim().default(''),

  MAX_RESEARCH_TIME_SECONDS: positiveIntEnv(180),
  MAX_TOKEN_BUDGET: positiveIntEnv(120000),
  MAX_ESTIMATED_COST: positiveNumEnv(0.5),
  DEFAULT_MAX_SEARCH_CALLS: positiveIntEnv(18),
  DEFAULT_MAX_PAGES_PER_RUN: positiveIntEnv(20),

  AUTH_SECRET: z
    .preprocess(emptyToUndefined, z.string().min(8))
    .default('dev-company-research-secret-change-me'),
  GUEST_SEARCH_LIMIT: positiveIntEnv(3),
  USER_SEARCH_LIMIT: positiveIntEnv(25),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(): EnvConfig {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment variables');
  }
  return parsed.data;
}

export const env = loadEnv();

export interface RuntimeSettings {
  aiProvider: 'openai' | 'gemini';
  aiModel: string;
  searchProvider: 'tavily' | 'serper';
  maxResearchTimeSeconds: number;
  maxTokenBudget: number;
  maxEstimatedCost: number;
  maxSearchCalls: number;
  maxPagesPerRun: number;
}

let runtimeSettings: RuntimeSettings = {
  aiProvider: env.AI_PROVIDER,
  aiModel:
    env.AI_MODEL ||
    (env.AI_PROVIDER === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini'),
  searchProvider: env.SEARCH_PROVIDER,
  maxResearchTimeSeconds: env.MAX_RESEARCH_TIME_SECONDS,
  maxTokenBudget: env.MAX_TOKEN_BUDGET,
  maxEstimatedCost: env.MAX_ESTIMATED_COST,
  maxSearchCalls: env.DEFAULT_MAX_SEARCH_CALLS,
  maxPagesPerRun: env.DEFAULT_MAX_PAGES_PER_RUN,
};

export function getRuntimeSettings(): RuntimeSettings {
  return { ...runtimeSettings };
}

export function updateRuntimeSettings(patch: Partial<RuntimeSettings>): RuntimeSettings {
  const nextProvider = patch.aiProvider ?? runtimeSettings.aiProvider;
  let nextModel = patch.aiModel ?? runtimeSettings.aiModel;
  if (patch.aiProvider && !patch.aiModel) {
    nextModel = nextProvider === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini';
  }
  runtimeSettings = {
    ...runtimeSettings,
    ...patch,
    aiProvider: nextProvider,
    aiModel: nextModel,
  };
  return getRuntimeSettings();
}

export function getProviderStatus() {
  return {
    database: {
      configured: Boolean(env.MONGODB_URI && env.MONGODB_URI.trim().length > 0),
    },
    ai: {
      openaiConfigured: Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 0),
      geminiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0),
      activeProvider: runtimeSettings.aiProvider,
      activeModel: runtimeSettings.aiModel,
    },
    search: {
      tavilyConfigured: Boolean(env.TAVILY_API_KEY && env.TAVILY_API_KEY.trim().length > 0),
      serperConfigured: Boolean(env.SERPER_API_KEY && env.SERPER_API_KEY.trim().length > 0),
      activeProvider: runtimeSettings.searchProvider,
    },
  };
}
