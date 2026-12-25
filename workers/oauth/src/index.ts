import { createOAuthBroker, type OAuthBroker } from '@nocturne/oauth-broker';

export interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  ALLOWED_ORIGINS: string;
  OAUTH_SCOPE?: string;
}

let cached: OAuthBroker | null = null;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!cached) {
      cached = createOAuthBroker({
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        allowedOrigins: env.ALLOWED_ORIGINS.split(',').map((value) => value.trim()).filter(Boolean),
        ...(env.OAUTH_SCOPE ? { scope: env.OAUTH_SCOPE } : {}),
      });
    }
    return cached.fetch(request);
  },
};
