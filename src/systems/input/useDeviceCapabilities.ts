import { useEffect, useState } from 'react';
import { useGameStore } from '../../state/gameStore';

export interface DeviceCapabilities {
  hasTouch: boolean;
  isMobileViewport: boolean;
  isPortrait: boolean;
  showTouchControls: boolean;
}

/**
 * Capability-based input detection (supports phones in portrait & landscape,
 * tablets, desktop, and hybrid touchscreen laptops) with user override in Settings.
 */
export function useDeviceCapabilities(): DeviceCapabilities {
  const touchMode = useGameStore((s) => s.settings.touchControls ?? 'auto');
  const [raw, setRaw] = useState(() => readRaw());

  useEffect(() => {
    const onResize = () => setRaw(readRaw());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const showTouchControls =
    touchMode === 'on'
      ? true
      : touchMode === 'off'
        ? false
        : raw.hasTouch && raw.isMobileViewport;

  return {
    ...raw,
    showTouchControls,
  };
}

function readRaw() {
  if (typeof window === 'undefined') {
    return { hasTouch: false, isMobileViewport: false, isPortrait: false };
  }
  const coarse = window.matchMedia?.('(pointer: coarse)').matches === true;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0 || coarse;
  // Cover large landscape phones (e.g. 932px iPhone Pro Max) & compact tablets
  const isMobileViewport = window.innerWidth < 1100 || (coarse && window.innerHeight < 760);
  const isPortrait = window.innerHeight > window.innerWidth;
  return { hasTouch, isMobileViewport, isPortrait };
}
