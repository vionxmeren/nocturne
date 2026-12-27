import { DurableObject } from 'cloudflare:workers';

interface RateLimitWindow {
  count: number;
  resetAt: number;
}

interface CheckInput {
  limit?: number;
  windowMs?: number;
  delta?: number;
}

const MAX_LIMIT = 1000;
const MAX_WINDOW_MS = 3_600_000;

export class OAuthRateLimiter extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return Response.json({ success: false, error: 'method_not_allowed' }, { status: 405 });
    }
    let input: CheckInput;
    try {
      input = (await request.json()) as CheckInput;
    } catch {
      return Response.json({ success: false, error: 'invalid_request' }, { status: 400 });
    }
    const limit = Math.min(MAX_LIMIT, Math.max(1, Number(input?.limit) || 20));
    const windowMs = Math.min(MAX_WINDOW_MS, Math.max(1000, Number(input?.windowMs) || 60_000));
    const delta = Math.min(limit, Math.max(1, Number(input?.delta) || 1));
    const now = Date.now();
    const stored = await this.ctx.storage.get<RateLimitWindow>('window');
    const isNewWindow = !stored || stored.resetAt <= now;
    let window = isNewWindow ? { count: 0, resetAt: now + windowMs } : stored;
    let success = true;
    if (window.count + delta <= limit) {
      window = { count: window.count + delta, resetAt: window.resetAt };
      await this.ctx.storage.put('window', window);
      if (isNewWindow) await this.ctx.storage.setAlarm(window.resetAt);
    } else {
      success = false;
    }
    return Response.json({
      success,
      retryAfter: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
    });
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.delete('window');
  }
}
