export interface WebPermissionSnapshot {
  motionSupported: boolean;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  persistentStorageSupported: boolean;
  persistentStorageGranted: boolean;
  fullscreenSupported: boolean;
  vibrationSupported: boolean;
}

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, cb: () => void) => void;
};

let activeWakeLock: WakeLockSentinelLike | null = null;

export async function acquireScreenWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
  };
  if (!nav.wakeLock?.request) return false;
  if (activeWakeLock && !activeWakeLock.released) return true;
  try {
    activeWakeLock = await nav.wakeLock.request('screen');
    activeWakeLock.addEventListener?.('release', () => {
      activeWakeLock = null;
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  if (!activeWakeLock) return;
  try {
    await activeWakeLock.release();
  } catch {
    // ignore wake lock release errors
  } finally {
    activeWakeLock = null;
  }
}

export async function requestMotionSensorPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof window === 'undefined') return 'unsupported';
  const reqOrient = (
    window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }
  )?.requestPermission;
  const reqMotion = (
    window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }
  )?.requestPermission;

  try {
    if (typeof reqOrient === 'function') {
      const res = await reqOrient();
      if (res !== 'granted') return 'denied';
    }
    if (typeof reqMotion === 'function') {
      const res = await reqMotion();
      if (res !== 'granted') return 'denied';
    }
    return 'DeviceOrientationEvent' in window ? 'granted' : 'unsupported';
  } catch {
    return 'denied';
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function requestLandscapeFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: 'landscape') => Promise<void>;
    };
    await orientation?.lock?.('landscape');
    return true;
  } catch {
    return false;
  }
}

export async function requestAllFlightPermissions(): Promise<{
  motion: 'granted' | 'denied' | 'unsupported';
  wakeLock: boolean;
  storage: boolean;
}> {
  const [motion, wakeLock, storage] = await Promise.all([
    requestMotionSensorPermission(),
    acquireScreenWakeLock(),
    requestPersistentStorage(),
  ]);
  return { motion, wakeLock, storage };
}

export async function getBrowserPermissionSnapshot(): Promise<WebPermissionSnapshot> {
  const hasNav = typeof navigator !== 'undefined';
  const hasWin = typeof window !== 'undefined';
  let persistentGranted = false;
  if (hasNav && navigator.storage?.persisted) {
    try {
      persistentGranted = await navigator.storage.persisted();
    } catch {
      persistentGranted = false;
    }
  }
  return {
    motionSupported: hasWin && 'DeviceOrientationEvent' in window,
    wakeLockSupported: hasNav && 'wakeLock' in navigator,
    wakeLockActive: Boolean(activeWakeLock && !activeWakeLock.released),
    persistentStorageSupported: hasNav && Boolean(navigator.storage?.persist),
    persistentStorageGranted: persistentGranted,
    fullscreenSupported: typeof document !== 'undefined' && Boolean(document.documentElement.requestFullscreen),
    vibrationSupported: hasNav && typeof navigator.vibrate === 'function',
  };
}
