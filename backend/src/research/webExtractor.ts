import axios from 'axios';
import * as cheerio from 'cheerio';
import { Readability } from '@mozilla/readability';
import crypto from 'node:crypto';
import { sanitizeUntrustedText, validatePublicUrl } from '../utils/security.js';

export interface ExtractedWebPage {
  url: string;
  normalizedUrl: string;
  domain: string;
  title: string;
  extractedText: string;
  publishedAt: string | null;
  retrievedAt: Date;
  sourceType: 'official' | 'government' | 'filing' | 'news' | 'database' | 'other';
  fetchStatus: 'SUCCESS' | 'FAILED' | 'TIMEOUT' | 'BLOCKED' | 'PAYWALL' | 'IRRELEVANT';
  httpStatus?: number;
  errorReason?: string;
  contentHash?: string;
  wordCount: number;
  injectionDetected: boolean;
  matchedInjectionPatterns: string[];
}

const PAYWALL_INDICATORS = [
  'subscribe to read',
  'subscription required',
  'sign in to continue reading',
  'create a free account to read',
  'this content is for subscribers only',
  'you have reached your article limit',
];

const NEWS_DOMAINS = [
  'reuters.com',
  'bloomberg.com',
  'techcrunch.com',
  'ft.com',
  'wsj.com',
  'cnbc.com',
  'forbes.com',
  'nytimes.com',
  'bbc.com',
  'economictimes.indiatimes.com',
  'livemint.com',
  'moneycontrol.com',
  'yourstory.com',
  'inc42.com',
  'entrackr.com',
  'theverge.com',
  'wired.com',
  'businessinsider.com',
];

const DATABASE_DOMAINS = [
  'crunchbase.com',
  'pitchbook.com',
  'linkedin.com',
  'wikipedia.org',
  'tracxn.com',
  'cbinsights.com',
  'yahoo.com',
  'finance.yahoo.com',
  'screener.in',
];

export function classifySourceType(
  url: string,
  officialWebsite?: string
): 'official' | 'government' | 'filing' | 'news' | 'database' | 'other' {
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    if (officialWebsite) {
      const officialHost = new URL(officialWebsite).hostname.toLowerCase().replace(/^www\./, '');
      if (hostname === officialHost || hostname.endsWith(`.${officialHost}`)) {
        return 'official';
      }
    }
    if (
      hostname.endsWith('.gov') ||
      hostname.endsWith('.gov.in') ||
      hostname.endsWith('.gov.uk') ||
      hostname.includes('sec.gov') ||
      hostname.includes('mca.gov.in')
    ) {
      return hostname.includes('sec.gov') || url.toLowerCase().includes('filing')
        ? 'filing'
        : 'government';
    }
    if (url.toLowerCase().includes('10-k') || url.toLowerCase().includes('annual-report')) {
      return 'filing';
    }
    if (NEWS_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
      return 'news';
    }
    if (DATABASE_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
      return 'database';
    }
    return 'other';
  } catch {
    return 'other';
  }
}

function extractPublishedDate($: cheerio.CheerioAPI): string | null {
  const selectors = [
    'meta[property="article:published_time"]',
    'meta[name="article:published_time"]',
    'meta[name="publish-date"]',
    'meta[name="pubdate"]',
    'meta[name="date"]',
    'meta[itemprop="datePublished"]',
    'time[datetime]',
  ];
  for (const sel of selectors) {
    const el = $(sel).first();
    const val = el.attr('content') || el.attr('datetime');
    if (val && val.trim().length > 0) {
      const parsed = Date.parse(val.trim());
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toISOString();
      }
      return val.trim().slice(0, 64);
    }
  }
  return null;
}

export async function extractTextFromHtml(
  html: string,
  pageUrl: string
): Promise<{
  title: string;
  text: string;
  publishedAt: string | null;
  injectionDetected: boolean;
  matchedInjectionPatterns: string[];
}> {
  const $ = cheerio.load(html);
  const publishedAt = extractPublishedDate($);

  // Remove dangerous or hidden elements before Readability/Cheerio extraction
  $('script, style, noscript, iframe, svg, template, [hidden]').remove();
  $('[style*="display:none"], [style*="display: none"], [style*="visibility:hidden"], [style*="opacity:0"]').remove();

  // Remove HTML comments
  $('*')
    .contents()
    .filter((_, el) => el.type === 'comment')
    .remove();

  const cleanedHtml = $.html();
  let title = $('title').first().text().trim() || $('h1').first().text().trim() || 'Untitled';
  let rawText = '';

  try {
    const { JSDOM } = await import('jsdom');
    const dom = new JSDOM(cleanedHtml, { url: pageUrl });
    const reader = new Readability(dom.window.document);
    const article = reader.parse();
    if (article && article.textContent && article.textContent.trim().length > 150) {
      title = article.title?.trim() || title;
      rawText = article.textContent;
    }
  } catch {
    // Fallback to Cheerio extraction below
  }

  if (!rawText || rawText.trim().length < 150) {
    rawText = $('main, article, [role="main"]').text().trim();
    if (!rawText || rawText.length < 150) {
      rawText = $('body').text().trim();
    }
  }

  const sanitized = sanitizeUntrustedText(rawText, 16000);
  return {
    title: sanitizeUntrustedText(title, 300).sanitizedText || 'Untitled',
    text: sanitized.sanitizedText,
    publishedAt,
    injectionDetected: sanitized.injectionDetected,
    matchedInjectionPatterns: sanitized.matchedPatterns,
  };
}

export async function fetchAndExtractWebPage(
  rawUrl: string,
  options?: {
    officialWebsite?: string;
    timeoutMs?: number;
    allowLocalhostForTest?: boolean;
  }
): Promise<ExtractedWebPage> {
  const retrievedAt = new Date();
  const validation = await validatePublicUrl(rawUrl, {
    allowLocalhostForTest: options?.allowLocalhostForTest,
  });

  if (!validation.valid || !validation.normalizedUrl || !validation.hostname) {
    return {
      url: rawUrl,
      normalizedUrl: rawUrl,
      domain: 'invalid',
      title: 'Blocked URL',
      extractedText: '',
      publishedAt: null,
      retrievedAt,
      sourceType: 'other',
      fetchStatus: 'BLOCKED',
      errorReason: validation.reason ?? 'URL failed SSRF validation',
      wordCount: 0,
      injectionDetected: false,
      matchedInjectionPatterns: [],
    };
  }

  const normalizedUrl = validation.normalizedUrl;
  const domain = validation.hostname.replace(/^www\./, '');
  const sourceType = classifySourceType(normalizedUrl, options?.officialWebsite);

  try {
    const response = await axios.get<string>(normalizedUrl, {
      timeout: options?.timeoutMs ?? 10000,
      maxRedirects: 4,
      maxContentLength: 2 * 1024 * 1024,
      responseType: 'text',
      validateStatus: () => true,
      ...(options?.allowLocalhostForTest ? { proxy: false as const } : {}),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; CompanyResearchAgent/1.0; +https://github.com/company-research-agent)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    const status = response.status;
    if (status === 401 || status === 402 || status === 403) {
      return {
        url: rawUrl,
        normalizedUrl,
        domain,
        title: `Access restricted (${status})`,
        extractedText: '',
        publishedAt: null,
        retrievedAt,
        sourceType,
        fetchStatus: status === 402 ? 'PAYWALL' : 'BLOCKED',
        httpStatus: status,
        errorReason: `HTTP ${status} returned by server`,
        wordCount: 0,
        injectionDetected: false,
        matchedInjectionPatterns: [],
      };
    }

    if (status >= 400) {
      return {
        url: rawUrl,
        normalizedUrl,
        domain,
        title: `HTTP Error ${status}`,
        extractedText: '',
        publishedAt: null,
        retrievedAt,
        sourceType,
        fetchStatus: 'FAILED',
        httpStatus: status,
        errorReason: `HTTP ${status}`,
        wordCount: 0,
        injectionDetected: false,
        matchedInjectionPatterns: [],
      };
    }

    const contentType = String(response.headers['content-type'] ?? '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml+xml') &&
      !contentType.includes('text/plain')
    ) {
      return {
        url: rawUrl,
        normalizedUrl,
        domain,
        title: `Unsupported content type: ${contentType}`,
        extractedText: '',
        publishedAt: null,
        retrievedAt,
        sourceType,
        fetchStatus: 'FAILED',
        httpStatus: status,
        errorReason: `Non-HTML content type: ${contentType}`,
        wordCount: 0,
        injectionDetected: false,
        matchedInjectionPatterns: [],
      };
    }

    const html = typeof response.data === 'string' ? response.data : String(response.data ?? '');
    const extracted = await extractTextFromHtml(html, normalizedUrl);
    const lowerText = extracted.text.toLowerCase();
    const isPaywall =
      extracted.text.length < 600 &&
      PAYWALL_INDICATORS.some((indicator) => lowerText.includes(indicator));

    const wordCount = extracted.text ? extracted.text.split(/\s+/).filter(Boolean).length : 0;
    const contentHash = crypto.createHash('sha256').update(extracted.text).digest('hex');

    if (isPaywall) {
      return {
        url: rawUrl,
        normalizedUrl,
        domain,
        title: extracted.title,
        extractedText: extracted.text,
        publishedAt: extracted.publishedAt,
        retrievedAt,
        sourceType,
        fetchStatus: 'PAYWALL',
        httpStatus: status,
        errorReason: 'Paywall detected',
        contentHash,
        wordCount,
        injectionDetected: extracted.injectionDetected,
        matchedInjectionPatterns: extracted.matchedInjectionPatterns,
      };
    }

    if (wordCount < 25) {
      return {
        url: rawUrl,
        normalizedUrl,
        domain,
        title: extracted.title,
        extractedText: extracted.text,
        publishedAt: extracted.publishedAt,
        retrievedAt,
        sourceType,
        fetchStatus: 'FAILED',
        httpStatus: status,
        errorReason: 'Insufficient readable content extracted',
        contentHash,
        wordCount,
        injectionDetected: extracted.injectionDetected,
        matchedInjectionPatterns: extracted.matchedInjectionPatterns,
      };
    }

    return {
      url: rawUrl,
      normalizedUrl,
      domain,
      title: extracted.title,
      extractedText: extracted.text,
      publishedAt: extracted.publishedAt,
      retrievedAt,
      sourceType,
      fetchStatus: 'SUCCESS',
      httpStatus: status,
      contentHash,
      wordCount,
      injectionDetected: extracted.injectionDetected,
      matchedInjectionPatterns: extracted.matchedInjectionPatterns,
    };
  } catch (err) {
    const isTimeout =
      axios.isAxiosError(err) && (err.code === 'ECONNABORTED' || err.message.includes('timeout'));
    return {
      url: rawUrl,
      normalizedUrl,
      domain,
      title: 'Fetch failed',
      extractedText: '',
      publishedAt: null,
      retrievedAt,
      sourceType,
      fetchStatus: isTimeout ? 'TIMEOUT' : 'FAILED',
      errorReason: err instanceof Error ? err.message : 'Network error',
      wordCount: 0,
      injectionDetected: false,
      matchedInjectionPatterns: [],
    };
  }
}
