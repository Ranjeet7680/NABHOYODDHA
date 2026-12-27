import { Capacitor, registerPlugin } from '@capacitor/core';

interface NabhoyoddhaAdsPlugin {
  showBanner(): Promise<{ visible: boolean }>;
  hideBanner(): Promise<void>;
  preloadInterstitial(): Promise<{ ready: boolean }>;
  showInterstitial(): Promise<{ shown: boolean }>;
}

const NabhoyoddhaAds = registerPlugin<NabhoyoddhaAdsPlugin>('NabhoyoddhaAds');

const INTERSTITIAL_COOLDOWN_MS = 60_000;
let lastInterstitialAt = 0;

const BANNER_ROUTE_PREFIXES = [
  '/hangar',
  '/missions',
  '/briefing',
  '/aircraft',
  '/world-map',
  '/training',
  '/profile',
  '/achievements',
  '/records',
  '/settings',
  '/results',
];

function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function shouldShowBannerForRoute(pathname: string): boolean {
  return BANNER_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function syncBannerForRoute(pathname: string): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    if (shouldShowBannerForRoute(pathname)) {
      await NabhoyoddhaAds.showBanner();
    } else {
      await NabhoyoddhaAds.hideBanner();
    }
  } catch {
    // Ignore bridge errors on unsupported environments
  }
}

export async function preloadInterstitialAd(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await NabhoyoddhaAds.preloadInterstitial();
  } catch {
    // Ignore preload errors
  }
}

export async function maybeShowInterstitialAd(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  const now = Date.now();
  if (now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) {
    return false;
  }
  try {
    const res = await NabhoyoddhaAds.showInterstitial();
    if (res.shown) {
      lastInterstitialAt = Date.now();
    }
    return Boolean(res.shown);
  } catch {
    return false;
  }
}
