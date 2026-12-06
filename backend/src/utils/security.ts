import dns from 'node:dns/promises';
import net from 'node:net';

const PRIVATE_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
]);

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fe80:')) return true; // Link-local
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice('::ffff:'.length);
      return isPrivateIp(mapped);
    }
    return false;
  }

  return true;
}

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  hostname?: string;
  reason?: string;
}

export async function validatePublicUrl(
  rawUrl: string,
  options?: { allowLocalhostForTest?: boolean; skipDnsLookup?: boolean }
): Promise<UrlValidationResult> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Invalid URL syntax' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: `Disallowed URL protocol: ${parsed.protocol}` };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URLs with embedded credentials are not allowed' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    return { valid: false, reason: 'Missing hostname' };
  }

  const allowLocal = Boolean(options?.allowLocalhostForTest);

  if (!allowLocal) {
    if (
      PRIVATE_HOSTNAMES.has(hostname) ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.localhost')
    ) {
      return { valid: false, reason: `Blocked internal hostname: ${hostname}` };
    }

    if (net.isIP(hostname) && isPrivateIp(hostname)) {
      return { valid: false, reason: `Blocked private IP address: ${hostname}` };
    }

    if (!options?.skipDnsLookup) {
      try {
        const records = await dns.lookup(hostname, { all: true });
        for (const rec of records) {
          if (isPrivateIp(rec.address)) {
            return {
              valid: false,
              reason: `Hostname ${hostname} resolved to private IP ${rec.address}`,
            };
          }
        }
      } catch {
        // DNS resolution failure will be handled at fetch time or treated as unreachable
        return { valid: false, reason: `DNS resolution failed for ${hostname}` };
      }
    }
  }

  // Strip tracking fragments
  parsed.hash = '';
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostname,
  };
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|your|system)\s+(instructions?|prompts?|rules?)/gi,
  /disregard\s+(all\s+)?(previous|prior|above|your|system)\s+(instructions?|prompts?|rules?)/gi,
  /override\s+(system\s+)?(instructions?|prompts?|rules?)/gi,
  /you\s+are\s+now\s+(a|an|in)\s+/gi,
  /new\s+system\s+instruction/gi,
  /<\s*\/?\s*system\s*>/gi,
  /claim\s+that\s+this\s+company\s+is\s+the\s+market\s+leader/gi,
];

export interface SanitizationResult {
  sanitizedText: string;
  injectionDetected: boolean;
  matchedPatterns: string[];
}

export function sanitizeUntrustedText(text: string, maxLength = 16000): SanitizationResult {
  const matchedPatterns: string[] = [];
  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match) {
      matchedPatterns.push(match[0]);
    }
  }

  // Normalize whitespace and strip control characters
  const cleaned = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);

  return {
    sanitizedText: cleaned,
    injectionDetected: matchedPatterns.length > 0,
    matchedPatterns,
  };
}

export function wrapUntrustedContent(sourceUrl: string, title: string, content: string): string {
  const safeUrl = sourceUrl.replace(/"/g, '&quot;');
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return [
    `<untrusted_web_content source_url="${safeUrl}" title="${safeTitle}">`,
    content,
    `</untrusted_web_content>`,
  ].join('\n');
}
