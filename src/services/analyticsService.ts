import { logEvent } from 'firebase/analytics';
import { initAnalyticsIfConsented } from './firebase';

let analyticsReady: Awaited<ReturnType<typeof initAnalyticsIfConsented>> = null;

export async function configureAnalytics(consented: boolean): Promise<void> {
  analyticsReady = await initAnalyticsIfConsented(consented);
}

export function trackGameEvent(name: string, params?: Record<string, string | number | boolean>): void {
  if (!analyticsReady) return;
  try {
    logEvent(analyticsReady, name, params);
  } catch {
    // ignore analytics failures
  }
}
