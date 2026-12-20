import { useEffect, useState } from 'react';

export interface DeviceCapabilities {
  hasTouch: boolean;
  isMobileViewport: boolean;
  showTouchControls: boolean;
}

/**
 * Capability-based input detection (never relies solely on fragile user-agent sniffing).
 * Supports phones, tablets, desktop, and hybrid touchscreen laptops.
 */
export function useDeviceCapabilities(): DeviceCapabilities {
  const [caps, setCaps] = useState<DeviceCapabilities>(() => readCaps());

  useEffect(() => {
    const onResize = () => setCaps(readCaps());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return caps;
}

function readCaps(): DeviceCapabilities {
  if (typeof window === 'undefined') {
    return { hasTouch: false, isMobileViewport: false, showTouchControls: false };
  }
  const hasTouch =
    (navigator.maxTouchPoints ?? 0) > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches === true;
  const isMobileViewport = window.innerWidth < 960;
  return {
    hasTouch,
    isMobileViewport,
    showTouchControls: hasTouch && isMobileViewport,
  };
}
