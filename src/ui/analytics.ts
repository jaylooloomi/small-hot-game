export type AnalyticsEventName =
  | 'round_start'
  | 'round_end'
  | 'share_copy'
  | 'share_card_download'
  | 'locale_change';

/** localStorage key for the anonymous random ID. Random only: no account, email or IP is ever attached. */
export const ANON_ID_STORAGE_KEY = 'dlb_anon_id';
const ANON_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Returns this browser's anonymous random ID, creating it on first use.
 * Returns '' when storage is blocked; the server then simply does not link the event to a player.
 */
export function getAnonId(): string {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  try {
    const existing = window.localStorage.getItem(ANON_ID_STORAGE_KEY);
    if (existing && ANON_ID_PATTERN.test(existing)) return existing;
    const created = randomHex(16);
    window.localStorage.setItem(ANON_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return '';
  }
}

/** Event endpoint: explicit VITE_ANALYTICS_ENDPOINT, otherwise `<VITE_RANKING_API>/api/event`. */
export function resolveEventEndpoint(): string {
  const explicit = import.meta.env?.VITE_ANALYTICS_ENDPOINT as string | undefined;
  if (explicit) return explicit;
  const apiBase = import.meta.env?.VITE_RANKING_API as string | undefined;
  return apiBase ? `${apiBase.replace(/\/$/, '')}/api/event` : '';
}

/**
 * Sends one anonymous usage event (name, random anon ID, skin ID only).
 * Fire-and-forget: any failure is swallowed so the game is never affected.
 */
export function trackEvent(
  event: AnalyticsEventName,
  props?: Record<string, string | number | boolean>
): void {
  const endpoint = resolveEventEndpoint();
  if (!endpoint || typeof fetch !== 'function') return;
  const anonId = getAnonId();
  if (!anonId) return;
  const skinId = typeof props?.skin === 'string' ? props.skin : undefined;
  try {
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, anonId, skinId }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Non-blocking analytics
  }
}
