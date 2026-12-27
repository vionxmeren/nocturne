import { describe, expect, it, vi } from 'vitest';
import { createOAuthBroker, oauthBrokerConstants } from '../src/index.js';

const origin = 'https://editor.example';
const brokerUrl = 'https://broker.example';

function makeBroker(fetchImpl?: typeof fetch, extra = {}) {
  return createOAuthBroker({
    clientId: 'client-123',
    clientSecret: 'secret-456',
    allowedOrigins: [origin],
    fetchImpl: fetchImpl ?? (vi.fn() as unknown as typeof fetch),
    ...extra,
  });
}

function authorizeRequest(originValue = origin): Request {
  return new Request(`${brokerUrl}/authorize?origin=${encodeURIComponent(originValue)}`);
}

function callbackRequest(state: string, code = 'code-1'): Request {
  return new Request(`${brokerUrl}/callback?code=${code}&state=${encodeURIComponent(state)}`);
}

describe('oauth broker', () => {
  it('redirects to GitHub with signed state and validates origin', async () => {
    const broker = makeBroker();
    const response = await broker.fetch(authorizeRequest());
    expect(response.status).toBe(302);
    const location = new URL(response.headers.get('location')!);
    expect(location.origin + location.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(location.searchParams.get('client_id')).toBe('client-123');
    expect(location.searchParams.get('scope')).toBe('public_repo');
    expect(location.searchParams.get('redirect_uri')).toBe('https://broker.example/callback');
    const state = location.searchParams.get('state')!;
    expect(state.length).toBeGreaterThan(40);
    expect(state.split('.')).toHaveLength(2);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('permissions-policy')).toContain('geolocation=()');
    expect((await broker.fetch(authorizeRequest('https://evil.example'))).status).toBe(400);
    expect((await broker.fetch(new Request(`${brokerUrl}/authorize`))).status).toBe(400);
  });

  it('exchanges the code and posts the token only to the allowed opener origin', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ access_token: 'gho_test_token', scope: 'public_repo', token_type: 'bearer' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ) as unknown as typeof fetch;
    const broker = makeBroker(fetchImpl);
    const auth = await broker.fetch(authorizeRequest());
    const state = new URL(auth.headers.get('location')!).searchParams.get('state')!;
    const callback = await broker.fetch(callbackRequest(state));
    expect(callback.status).toBe(200);
    expect(callback.headers.get('cache-control')).toBe('no-store');
    expect(callback.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(callback.headers.get('strict-transport-security')).toBe('max-age=31536000');
    expect(callback.headers.get('x-frame-options')).toBe('DENY');
    expect(callback.headers.get('permissions-policy')).toContain('camera=()');
    expect(callback.headers.get('set-cookie')).toBeNull();
    const html = await callback.text();
    expect(html).toContain('gho_test_token');
    expect(html).toContain(`"${origin}"`);
    expect(html).not.toContain('secret-456');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(url).toBe('https://github.com/login/oauth/access_token');
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body).toMatchObject({ client_id: 'client-123', client_secret: 'secret-456', code: 'code-1' });
  });

  it('rejects missing values, tampered or expired states and exchange failures without leaking secrets', async () => {
    let time = 0;
    const broker = makeBroker(undefined as unknown as typeof fetch, { now: () => time });
    expect((await broker.fetch(new Request(`${brokerUrl}/callback?state=state`))).status).toBe(400);
    expect(await (await broker.fetch(new Request(`${brokerUrl}/callback?code=code`))).json()).toEqual({
      error: 'invalid_request',
    });
    const auth = await broker.fetch(authorizeRequest());
    const state = new URL(auth.headers.get('location')!).searchParams.get('state')!;
    expect((await broker.fetch(callbackRequest(`${state}x`))).status).toBe(400);
    expect(await (await broker.fetch(callbackRequest('not-a-signed-state'))).json()).toEqual({
      error: 'state_mismatch',
    });
    const otherSecret = createOAuthBroker({
      clientId: 'client-123',
      clientSecret: 'other-secret',
      allowedOrigins: [origin],
      fetchImpl: vi.fn() as unknown as typeof fetch,
    });
    expect((await otherSecret.fetch(callbackRequest(state))).status).toBe(400);
    time = oauthBrokerConstants.stateTtlMs + 1;
    expect(await (await broker.fetch(callbackRequest(state))).json()).toEqual({ error: 'state_mismatch' });
    const failedFetch = vi.fn(async () => new Response(JSON.stringify({ error: 'bad_verification_code' }), { status: 200, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;
    const failed = makeBroker(failedFetch);
    const auth2 = await failed.fetch(authorizeRequest());
    const state2 = new URL(auth2.headers.get('location')!).searchParams.get('state')!;
    const response = await failed.fetch(callbackRequest(state2));
    expect(response.status).toBe(502);
    const html = await response.text();
    expect(html).toContain('exchange_failed');
    expect(html).not.toContain('secret-456');
  });

  it('serves health, 404, rate limiting and validates configuration', async () => {
    let time = 0;
    const broker = makeBroker(undefined as unknown as typeof fetch, { rateLimit: { limit: 3, windowMs: 1000 }, now: () => time });
    const health = await broker.fetch(new Request(`${brokerUrl}/health`));
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ ok: true, service: 'nocturne-oauth-broker' });
    expect((await broker.fetch(new Request(`${brokerUrl}/missing`))).status).toBe(404);
    expect((await broker.fetch(new Request(`${brokerUrl}/health`))).status).toBe(200);
    expect((await broker.fetch(new Request(`${brokerUrl}/health`))).status).toBe(429);
    time = 1000;
    expect((await broker.fetch(new Request(`${brokerUrl}/health`))).status).toBe(200);
    expect(() => createOAuthBroker({ clientId: '', clientSecret: 'x', allowedOrigins: [origin] })).toThrow(/clientId/);
    expect(() => createOAuthBroker({ clientId: 'x', clientSecret: 'y', allowedOrigins: [] })).toThrow(/allowed origin/);
    expect(health.headers.get('strict-transport-security')).toBe('max-age=31536000');
    expect(health.headers.get('x-frame-options')).toBe('DENY');
  });

  it('enforces the Cloudflare rate limit binding and fails closed when it errors', async () => {
    const limit = vi.fn(async () => ({ success: true }));
    const broker = makeBroker(undefined as unknown as typeof fetch, { rateLimitBinding: { limit } });
    const health = await broker.fetch(
      new Request(`${brokerUrl}/health`, { headers: { 'cf-connecting-ip': '203.0.113.9' } }),
    );
    expect(health.status).toBe(200);
    expect(limit).not.toHaveBeenCalled();
    const auth = await broker.fetch(
      new Request(`${brokerUrl}/authorize?origin=${encodeURIComponent(origin)}`, {
        headers: { 'cf-connecting-ip': '203.0.113.9' },
      }),
    );
    expect(auth.status).toBe(302);
    expect(limit).toHaveBeenLastCalledWith({ key: 'oauth:203.0.113.9', delta: 1 });
    const callback = await broker.fetch(
      new Request(`${brokerUrl}/callback?code=x&state=y`, {
        headers: { 'cf-connecting-ip': '203.0.113.9' },
      }),
    );
    expect(callback.status).toBe(400);
    expect(limit).toHaveBeenLastCalledWith({ key: 'oauth:203.0.113.9', delta: 2 });

    const denied = makeBroker(undefined as unknown as typeof fetch, {
      rateLimitBinding: { limit: vi.fn(async () => ({ success: false })) },
    });
    const deniedResponse = await denied.fetch(authorizeRequest());
    expect(deniedResponse.status).toBe(429);
    expect(deniedResponse.headers.get('retry-after')).toBe('60');
    expect(await deniedResponse.json()).toEqual({ error: 'rate_limited' });

    const broken = makeBroker(undefined as unknown as typeof fetch, {
      rateLimitBinding: {
        limit: vi.fn(async () => {
          throw new Error('binding unavailable');
        }),
      },
    });
    const brokenResponse = await broken.fetch(authorizeRequest());
    expect(brokenResponse.status).toBe(503);
    expect(brokenResponse.headers.get('retry-after')).toBe('60');
    expect(await brokenResponse.json()).toEqual({ error: 'rate_limiter_unavailable' });
  });
});
