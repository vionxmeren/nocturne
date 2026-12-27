import { createOAuthBroker, type OAuthBroker, type OAuthRateLimitBinding } from '@nocturne/oauth-broker';
import { OAuthRateLimiter } from './rate-limiter';

export { OAuthRateLimiter };

interface DurableObjectId {
  toString(): string;
}

interface DurableObjectStub {
  fetch(input: string, init?: RequestInit): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): DurableObjectStub;
}

export interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  ALLOWED_ORIGINS: string;
  OAUTH_SCOPE?: string;
  OAUTH_RATE_LIMITER?: DurableObjectNamespace;
}

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

let cached: OAuthBroker | null = null;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!cached) {
      const namespace = env.OAUTH_RATE_LIMITER;
      const rateLimitBinding: OAuthRateLimitBinding | undefined = namespace
        ? {
            async limit({ key, delta = 1 }) {
              const stub = namespace.get(namespace.idFromName(key));
              const response = await stub.fetch('https://ratelimit/check', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS, delta }),
              });
              if (!response.ok) throw new Error('rate_limiter_unavailable');
              const data = (await response.json()) as { success?: unknown };
              return { success: data.success === true };
            },
          }
        : undefined;
      cached = createOAuthBroker({
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        allowedOrigins: env.ALLOWED_ORIGINS.split(',').map((value) => value.trim()).filter(Boolean),
        ...(env.OAUTH_SCOPE ? { scope: env.OAUTH_SCOPE } : {}),
        ...(rateLimitBinding ? { rateLimitBinding } : {}),
      });
    }
    return cached.fetch(request);
  },
};
