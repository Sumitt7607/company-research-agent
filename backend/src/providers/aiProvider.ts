import axios from 'axios';
import OpenAI from 'openai';
import type { z, ZodType, ZodTypeDef } from 'zod';
import { env, getRuntimeSettings } from '../config/env.js';

export interface AIUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCost: number;
  tokenUsageAvailable: boolean;
  costIsEstimated: boolean;
}

export interface AICallResult<T> {
  data: T;
  usage: AIUsage;
  latencyMs: number;
  provider: 'openai' | 'gemini';
  model: string;
}

const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 2.5, output: 10.0 },
  'gpt-4.1-mini': { input: 0.4, output: 1.6 },
  'gpt-4.1': { input: 2.0, output: 8.0 },
  'gemini-3.8-flash': { input: 0.15, output: 0.6 },
  'gemini-2.5-flash': { input: 0.15, output: 0.6 },
  'gemini-1.5-flash': { input: 0.075, output: 0.3 },
  'gemini-1.5-pro': { input: 1.25, output: 5.0 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING_PER_1M[model] ?? { input: 0.5, output: 1.5 };
  return Number(
    ((inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output).toFixed(6)
  );
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2, delayMs = 800): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export interface AIProvider {
  providerName: 'openai' | 'gemini';
  modelName: string;
  generateJson<T>(options: {
    systemPrompt: string;
    userPrompt: string;
    schema: ZodType<T, ZodTypeDef, unknown>;
    temperature?: number;
    timeoutMs?: number;
  }): Promise<AICallResult<T>>;
}

export class OpenAIProvider implements AIProvider {
  public readonly providerName = 'openai' as const;
  public readonly modelName: string;
  private client: OpenAI;

  constructor(modelName?: string) {
    if (!env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured. Please add it to your .env file.');
    }
    this.modelName = modelName || 'gpt-4o-mini';
    this.client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      timeout: 45000,
    });
  }

  async generateJson<T>(options: {
    systemPrompt: string;
    userPrompt: string;
    schema: ZodType<T, ZodTypeDef, unknown>;
    temperature?: number;
    timeoutMs?: number;
  }): Promise<AICallResult<T>> {
    const start = Date.now();
    const completion = await withRetry(() =>
      this.client.chat.completions.create(
        {
          model: this.modelName,
          temperature: options.temperature ?? 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: options.systemPrompt },
            { role: 'user', content: options.userPrompt },
          ],
        },
        { timeout: options.timeoutMs ?? 45000 }
      )
    );

    const rawText = completion.choices[0]?.message?.content ?? '';
    const parsedJson = JSON.parse(stripJsonCodeFences(rawText));
    const validated = options.schema.parse(parsedJson);

    const hasUsage = Boolean(completion.usage);
    const inputTokens = completion.usage?.prompt_tokens ?? 0;
    const outputTokens = completion.usage?.completion_tokens ?? 0;
    const totalTokens = completion.usage?.total_tokens ?? inputTokens + outputTokens;

    return {
      data: validated,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens,
        estimatedCost: hasUsage ? estimateCostUsd(this.modelName, inputTokens, outputTokens) : 0,
        tokenUsageAvailable: hasUsage,
        costIsEstimated: true,
      },
      latencyMs: Date.now() - start,
      provider: 'openai',
      model: this.modelName,
    };
  }
}

export class GeminiProvider implements AIProvider {
  public readonly providerName = 'gemini' as const;
  public readonly modelName: string;

  constructor(modelName?: string) {
    if (!env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured. Please add it to your .env file.');
    }
    this.modelName = modelName || 'gemini-3.5-flash-lite';
  }

  async generateJson<T>(options: {
    systemPrompt: string;
    userPrompt: string;
    schema: ZodType<T, ZodTypeDef, unknown>;
    temperature?: number;
    timeoutMs?: number;
  }): Promise<AICallResult<T>> {
    const start = Date.now();
    const candidateModels = Array.from(
      new Set([
        this.modelName,
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-3.8-flash',
      ])
    );

    let lastError: unknown;
    for (const candidateModel of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        candidateModel
      )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

      try {
        const response = await withRetry(
          () =>
            axios.post(
              url,
              {
                systemInstruction: {
                  parts: [{ text: options.systemPrompt }],
                },
                contents: [
                  {
                    role: 'user',
                    parts: [{ text: options.userPrompt }],
                  },
                ],
                generationConfig: {
                  temperature: options.temperature ?? 0.1,
                  responseMimeType: 'application/json',
                },
              },
              {
                timeout: options.timeoutMs ?? 45000,
                headers: { 'Content-Type': 'application/json' },
              }
            ),
          1,
          600
        );

        const rawText =
          response.data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        if (!rawText) {
          throw new Error(`Gemini API (${candidateModel}) returned an empty response.`);
        }

        const parsedJson = JSON.parse(stripJsonCodeFences(rawText));
        const validated = options.schema.parse(parsedJson);

        const meta = response.data?.usageMetadata;
        const hasUsage = Boolean(meta);
        const inputTokens = Number(meta?.promptTokenCount ?? 0);
        const outputTokens = Number(meta?.candidatesTokenCount ?? 0);
        const totalTokens = Number(meta?.totalTokenCount ?? inputTokens + outputTokens);

        return {
          data: validated,
          usage: {
            inputTokens,
            outputTokens,
            totalTokens,
            estimatedCost: hasUsage ? estimateCostUsd(candidateModel, inputTokens, outputTokens) : 0,
            tokenUsageAvailable: hasUsage,
            costIsEstimated: true,
          },
          latencyMs: Date.now() - start,
          provider: 'gemini',
          model: candidateModel,
        };
      } catch (err) {
        lastError = err;
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        // If 503 (overloaded) or 429 (rate-limited) or 404 (retired model), try next fallback model
        if (status === 503 || status === 429 || status === 404) {
          continue;
        }
        throw err;
      }
    }

    if (axios.isAxiosError(lastError) && lastError.response?.data?.error?.message) {
      throw new Error(`Gemini API Error (${lastError.response.status}): ${lastError.response.data.error.message}`);
    }
    throw lastError;
  }
}

export function getActiveAIProvider(
  overrideProvider?: 'openai' | 'gemini',
  overrideModel?: string
): AIProvider {
  const settings = getRuntimeSettings();
  const provider = overrideProvider ?? settings.aiProvider;
  const model = overrideModel ?? settings.aiModel;

  if (provider === 'gemini') {
    return new GeminiProvider(model.startsWith('gemini') ? model : 'gemini-3.5-flash-lite');
  }
  return new OpenAIProvider(model.startsWith('gpt') ? model : 'gpt-4o-mini');
}
