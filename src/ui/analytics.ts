export type AnalyticsEventName =
  | 'round_start'
  | 'round_end'
  | 'share_copy'
  | 'share_card_download'
  | 'locale_change';

interface AnalyticsPayload {
  event: AnalyticsEventName;
  props?: Record<string, string | number | boolean>;
}

/**
 * Lightweight analytics hook ready for Cloudflare Web Analytics or a custom beacon endpoint.
 */
export function trackEvent(
  event: AnalyticsEventName,
  props?: Record<string, string | number | boolean>
): void {
  const endpoint = (import.meta.env?.VITE_ANALYTICS_ENDPOINT as string | undefined) || '';
  if (!endpoint || typeof navigator === 'undefined') return;
  const payload: AnalyticsPayload = { event, props };
  try {
    if (typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(endpoint, JSON.stringify(payload));
    }
  } catch {
    // Non-blocking analytics
  }
}
