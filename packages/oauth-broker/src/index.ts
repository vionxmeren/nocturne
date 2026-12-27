export interface OAuthRateLimitBinding {
  limit(input: { key: string; delta?: number }): Promise<{ success: boolean }>;
}

export interface OAuthBrokerConfig {
  clientId: string;
  clientSecret: string;
  allowedOrigins: string[];
  fetchImpl?: typeof fetch;
  githubAuthorizeUrl?: string;
  githubTokenUrl?: string;
  scope?: string;
  rateLimit?: { limit: number; windowMs: number };
  rateLimitBinding?: OAuthRateLimitBinding;
  now?: () => number;
}

export interface OAuthBroker {
  fetch(request: Request): Promise<Response>;
}

const STATE_TTL_MS = 600_000;
const DEFAULT_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const DEFAULT_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const RESULT_TYPE = 'nocturne-oauth-result';
const EDGE_RATE_LIMIT_RETRY_SECONDS = 60;
const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
} as const;

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncode(value: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function base64UrlDecodeBytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  } catch {
    return null;
  }
}

function base64UrlDecode(value: string): string | null {
  const bytes = base64UrlDecodeBytes(value);
  return bytes ? new TextDecoder().decode(bytes) : null;
}

function randomState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return base64UrlEncodeBytes(bytes);
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function createSignedState(secret: string, origin: string, nowMs: number): Promise<string> {
  const payload = base64UrlEncode(
    JSON.stringify({ origin, expiresAt: nowMs + STATE_TTL_MS, nonce: randomState() }),
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', await hmacKey(secret), new TextEncoder().encode(payload)),
  );
  return `${payload}.${base64UrlEncodeBytes(signature)}`;
}

async function verifySignedState(secret: string, state: string, nowMs: number): Promise<string | null> {
  const [payload, signature, extra] = state.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  const signatureBytes = base64UrlDecodeBytes(signature);
  if (!signatureBytes) return null;
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret),
      signatureBytes,
      new TextEncoder().encode(payload),
    );
    if (!valid) return null;
    const decoded = base64UrlDecode(payload);
    if (!decoded) return null;
    const data = JSON.parse(decoded) as { origin?: unknown; expiresAt?: unknown; nonce?: unknown };
    if (
      typeof data.origin !== 'string' ||
      typeof data.expiresAt !== 'number' ||
      typeof data.nonce !== 'string' ||
      data.expiresAt <= nowMs
    ) {
      return null;
    }
    return normalizeOrigin(data.origin);
  } catch {
    return null;
  }
}

function htmlResponse(body: string, status: number, headers: Record<string, string>, nonce?: string): Response {
  const scriptNonce = nonce ?? '';
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${scriptNonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      ...SECURITY_HEADERS,
      ...headers,
    },
  });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...SECURITY_HEADERS,
      ...headers,
    },
  });
}

function resultHtml(origin: string, payload: Record<string, unknown>, status: number, nonce: string): Response {
  const safePayload = JSON.stringify({ type: RESULT_TYPE, ...payload }).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const safeOrigin = JSON.stringify(origin).replace(/</g, '\\u003c');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Nocturne sign-in</title></head><body><p>Return to Nocturne.</p><script nonce="${nonce}">(() => { const payload = ${safePayload}; if (window.opener) { window.opener.postMessage(payload, ${safeOrigin}); window.close(); } })();</script></body></html>`;
  return htmlResponse(html, status, {}, nonce);
}

export function createOAuthBroker(config: OAuthBrokerConfig): OAuthBroker {
  const clientId = config.clientId.trim();
  const clientSecret = config.clientSecret.trim();
  if (!clientId || !clientSecret) throw new Error('OAuth broker requires clientId and clientSecret');
  const allowedOrigins = new Set(
    config.allowedOrigins
      .map((origin) => normalizeOrigin(origin))
      .filter((origin): origin is string => Boolean(origin)),
  );
  if (allowedOrigins.size === 0) throw new Error('OAuth broker requires at least one allowed origin');
  const fetchImpl = config.fetchImpl ?? fetch;
  const authorizeUrl = config.githubAuthorizeUrl ?? DEFAULT_AUTHORIZE_URL;
  const tokenUrl = config.githubTokenUrl ?? DEFAULT_TOKEN_URL;
  const scope = config.scope ?? 'public_repo';
  const limit = Math.max(1, config.rateLimit?.limit ?? 30);
  const windowMs = Math.max(1000, config.rateLimit?.windowMs ?? 60_000);
  const now = config.now ?? (() => Date.now());
  const buckets = new Map<string, { start: number; count: number }>();

  const clientIp = (request: Request): string =>
    request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';

  const checkRate = (request: Request): boolean => {
    const ip = clientIp(request);
    const current = now();
    const bucket = buckets.get(ip);
    if (!bucket || current - bucket.start >= windowMs) {
      buckets.set(ip, { start: current, count: 1 });
      return true;
    }
    bucket.count += 1;
    return bucket.count <= limit;
  };

  async function handleAuthorize(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const requested = url.searchParams.get('origin');
    const origin = requested ? normalizeOrigin(requested) : null;
    if (!origin || !allowedOrigins.has(origin)) {
      return jsonResponse({ error: 'origin_not_allowed' }, 400);
    }
    const state = await createSignedState(clientSecret, origin, now());
    const callbackUrl = new URL('/callback', url.origin).toString();
    const redirect = new URL(authorizeUrl);
    redirect.searchParams.set('client_id', clientId);
    redirect.searchParams.set('redirect_uri', callbackUrl);
    redirect.searchParams.set('scope', scope);
    redirect.searchParams.set('state', state);
    return new Response(null, {
      status: 302,
      headers: {
        Location: redirect.toString(),
        'Cache-Control': 'no-store',
        ...SECURITY_HEADERS,
      },
    });
  }

  async function handleCallback(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const nonce = randomState().slice(0, 24);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    if (!code || !state) {
      return jsonResponse({ error: 'invalid_request' }, 400);
    }
    const origin = await verifySignedState(clientSecret, state, now());
    if (!origin || !allowedOrigins.has(origin)) {
      return jsonResponse({ error: 'state_mismatch' }, 400);
    }
    const callbackUrl = new URL('/callback', url.origin).toString();
    try {
      const response = await fetchImpl(tokenUrl, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'nocturne-oauth-broker' },
        body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: callbackUrl }),
      });
      if (!response.ok) {
        console.error('nocturne-oauth exchange failed', response.status);
        return resultHtml(origin, { ok: false, error: 'exchange_failed' }, 502, nonce);
      }
      const data = (await response.json()) as { access_token?: unknown; scope?: unknown; error?: unknown };
      if (typeof data.access_token !== 'string' || data.access_token === '' || data.error) {
        console.error('nocturne-oauth exchange rejected', typeof data.error === 'string' ? data.error : 'unknown');
        return resultHtml(origin, { ok: false, error: 'exchange_failed' }, 502, nonce);
      }
      const grantedScope = typeof data.scope === 'string' ? data.scope : scope;
      return resultHtml(origin, { ok: true, token: data.access_token, scope: grantedScope }, 200, nonce);
    } catch (error) {
      console.error('nocturne-oauth exchange error', error instanceof Error ? error.message : 'unknown');
      return resultHtml(origin, { ok: false, error: 'exchange_failed' }, 502, nonce);
    }
  }

  async function handle(request: Request): Promise<Response> {
    if (!checkRate(request)) return jsonResponse({ error: 'rate_limited' }, 429, { 'Retry-After': String(Math.ceil(windowMs / 1000)) });
    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'nocturne-oauth-broker' });
    }
    if (config.rateLimitBinding) {
      const delta = url.pathname === '/callback' ? 2 : 1;
      let allowed = false;
      try {
        allowed = Boolean(
          (await config.rateLimitBinding.limit({ key: `oauth:${clientIp(request)}`, delta })).success,
        );
      } catch {
        return jsonResponse({ error: 'rate_limiter_unavailable' }, 503, {
          'Retry-After': String(EDGE_RATE_LIMIT_RETRY_SECONDS),
        });
      }
      if (!allowed) {
        return jsonResponse({ error: 'rate_limited' }, 429, {
          'Retry-After': String(EDGE_RATE_LIMIT_RETRY_SECONDS),
        });
      }
    }
    if (url.pathname === '/authorize' && request.method === 'GET') return handleAuthorize(request);
    if (url.pathname === '/callback' && request.method === 'GET') return handleCallback(request);
    return jsonResponse({ error: 'not_found' }, 404);
  }

  return {
    fetch: async (request: Request) => {
      try {
        return await handle(request);
      } catch {
        return jsonResponse({ error: 'internal_error' }, 500);
      }
    },
  };
}

export const oauthBrokerConstants = {
  stateTtlMs: STATE_TTL_MS,
  resultType: RESULT_TYPE,
} as const;
