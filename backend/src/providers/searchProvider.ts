import axios from 'axios';
import { env, getRuntimeSettings } from '../config/env.js';

export interface SearchResultItem {
  url: string;
  title: string;
  snippet: string;
  publishedAt: string | null;
  score?: number;
}

export interface SearchResponse {
  provider: 'tavily' | 'serper';
  query: string;
  results: SearchResultItem[];
  latencyMs: number;
}

export interface SearchProvider {
  name: 'tavily' | 'serper';
  search(query: string, maxResults?: number): Promise<SearchResponse>;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2, delayMs = 750): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export class TavilySearchProvider implements SearchProvider {
  public readonly name = 'tavily' as const;

  async search(query: string, maxResults = 6): Promise<SearchResponse> {
    if (!env.TAVILY_API_KEY) {
      throw new Error('TAVILY_API_KEY is not configured. Please add it to your .env file.');
    }

    const start = Date.now();
    const response = await withRetry(() =>
      axios.post(
        'https://api.tavily.com/search',
        {
          api_key: env.TAVILY_API_KEY,
          query,
          search_depth: 'advanced',
          max_results: maxResults,
          include_answer: false,
          include_raw_content: false,
        },
        {
          timeout: 15000,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const results: SearchResultItem[] = Array.isArray(response.data?.results)
      ? response.data.results.map((item: Record<string, unknown>) => ({
          url: String(item.url ?? ''),
          title: String(item.title ?? 'Untitled'),
          snippet: String(item.content ?? ''),
          publishedAt: item.published_date ? String(item.published_date) : null,
          score: typeof item.score === 'number' ? item.score : undefined,
        }))
      : [];

    return {
      provider: 'tavily',
      query,
      results: results.filter((r) => Boolean(r.url)),
      latencyMs: Date.now() - start,
    };
  }
}

export class SerperSearchProvider implements SearchProvider {
  public readonly name = 'serper' as const;

  async search(query: string, maxResults = 6): Promise<SearchResponse> {
    if (!env.SERPER_API_KEY) {
      throw new Error('SERPER_API_KEY is not configured. Please add it to your .env file.');
    }

    const start = Date.now();
    const response = await withRetry(() =>
      axios.post(
        'https://google.serper.dev/search',
        {
          q: query,
          num: maxResults,
        },
        {
          timeout: 15000,
          headers: {
            'X-API-KEY': env.SERPER_API_KEY,
            'Content-Type': 'application/json',
          },
        }
      )
    );

    const organic = Array.isArray(response.data?.organic) ? response.data.organic : [];
    const results: SearchResultItem[] = organic.map((item: Record<string, unknown>) => ({
      url: String(item.link ?? ''),
      title: String(item.title ?? 'Untitled'),
      snippet: String(item.snippet ?? ''),
      publishedAt: item.date ? String(item.date) : null,
    }));

    return {
      provider: 'serper',
      query,
      results: results.filter((r) => Boolean(r.url)),
      latencyMs: Date.now() - start,
    };
  }
}

export function getActiveSearchProvider(
  override?: 'tavily' | 'serper'
): SearchProvider {
  const settings = getRuntimeSettings();
  const provider = override ?? settings.searchProvider;
  if (provider === 'serper') {
    return new SerperSearchProvider();
  }
  return new TavilySearchProvider();
}
