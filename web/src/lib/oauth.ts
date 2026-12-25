export interface OAuthBrokerResult {
  token: string;
  scope?: string;
}

export const OAUTH_RESULT_TYPE = 'nocturne-oauth-result';

export function oauthBrokerUrl(): string | null {
  const raw = (import.meta.env as Record<string, string | undefined>).PUBLIC_OAUTH_BROKER_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

export function startOAuthBrokerFlow(brokerUrl: string, timeoutMs = 180_000): Promise<OAuthBrokerResult> {
  return new Promise((resolve, reject) => {
    let brokerOrigin: string;
    try {
      brokerOrigin = new URL(brokerUrl).origin;
    } catch {
      reject(new Error('invalid_broker'));
      return;
    }
    if (typeof window === 'undefined') {
      reject(new Error('no_window'));
      return;
    }
    const authorizeUrl = `${brokerUrl.replace(/\/$/, '')}/authorize?origin=${encodeURIComponent(window.location.origin)}`;
    const popup = window.open(authorizeUrl, 'nocturne-oauth', 'popup=yes,width=720,height=760');
    if (!popup) {
      reject(new Error('popup_blocked'));
      return;
    }
    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(closedPoll);
      window.clearTimeout(timer);
    };
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== brokerOrigin) return;
      const data = event.data as { type?: unknown; ok?: unknown; token?: unknown; scope?: unknown; error?: unknown } | null;
      if (!data || data.type !== OAUTH_RESULT_TYPE) return;
      finish(() => {
        if (data.ok === true && typeof data.token === 'string' && data.token.length > 0) {
          resolve({ token: data.token, ...(typeof data.scope === 'string' ? { scope: data.scope } : {}) });
        } else {
          reject(new Error(typeof data.error === 'string' ? data.error : 'oauth_failed'));
        }
      });
    };
    const closedPoll = window.setInterval(() => {
      if (popup.closed) finish(() => reject(new Error('popup_closed')));
    }, 500);
    const timer = window.setTimeout(() => {
      finish(() => {
        try {
          popup.close();
        } catch {
          // Ignore already closed windows.
        }
        reject(new Error('timeout'));
      });
    }, timeoutMs);
    window.addEventListener('message', onMessage);
  });
}
