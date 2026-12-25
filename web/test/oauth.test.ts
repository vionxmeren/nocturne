import { afterEach, describe, expect, it, vi } from 'vitest';
import { OAUTH_RESULT_TYPE, startOAuthBrokerFlow } from '../src/lib/oauth';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('oauth broker client', () => {
  it('opens the broker and resolves only for the broker origin', async () => {
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(popup);
    const pending = startOAuthBrokerFlow('https://broker.example', 5000);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(String(openSpy.mock.calls[0]![0])).toBe(`https://broker.example/authorize?origin=${encodeURIComponent(window.location.origin)}`);
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://evil.example', data: { type: OAUTH_RESULT_TYPE, ok: true, token: 'wrong' } }));
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://broker.example', data: { type: 'other', ok: true, token: 'wrong' } }));
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://broker.example', data: { type: OAUTH_RESULT_TYPE, ok: true, token: 'gho_ok', scope: 'public_repo' } }));
    await expect(pending).resolves.toEqual({ token: 'gho_ok', scope: 'public_repo' });
  });

  it('rejects when the popup is blocked or reports an error', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    await expect(startOAuthBrokerFlow('https://broker.example', 100)).rejects.toThrow('popup_blocked');
    vi.restoreAllMocks();
    const popup = { closed: false, close: vi.fn() } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(popup);
    const pending = startOAuthBrokerFlow('https://broker.example', 5000);
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://broker.example', data: { type: OAUTH_RESULT_TYPE, ok: false, error: 'exchange_failed' } }));
    await expect(pending).rejects.toThrow('exchange_failed');
  });
});
