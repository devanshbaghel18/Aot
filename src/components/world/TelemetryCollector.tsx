import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { useGameStore } from '../../state/gameStore';

/**
 * Shared real measured renderer/physics telemetry updated when debug overlay is active
 * PLUS an automatic DPR (dynamic resolution) governor that keeps browser FPS smooth!
 */
export const liveTelemetry = {
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  physicsBodies: 0,
  jsHeapMb: null as number | null,
  currentDpr: 1,
};

export function TelemetryCollector() {
  const showDebug = useGameStore((s) => s.showDebugOverlay);
  const quality = useGameStore((s) => s.quality);
  const { gl, setDpr } = useThree();
  const { world } = useRapier();
  const accum = useRef(0);
  const frames = useRef(0);
  const dprAccum = useRef(0);
  const dprFrames = useRef(0);
  const startDpr =
    quality === 'low'
      ? 0.75
      : quality === 'balanced'
        ? Math.min(window.devicePixelRatio || 1, 1.25)
        : Math.min(window.devicePixelRatio || 1, 1.5);
  const currentDprRef = useRef(startDpr);

  // Immediately snap DPR when quality tier changes (zero laggy opening seconds on 3x phones!)
  useEffect(() => {
    const target =
      quality === 'low'
        ? 0.75
        : quality === 'balanced'
          ? Math.min(window.devicePixelRatio || 1, 1.25)
          : Math.min(window.devicePixelRatio || 1, 1.5);
    currentDprRef.current = target;
    liveTelemetry.currentDpr = target;
    setDpr(target);
  }, [quality, setDpr]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.25);

    // 1. Always-on gentle Auto-DPR governor (keeps Balanced/Low crisp AND locked near 60 FPS!)
    dprAccum.current += dt;
    dprFrames.current++;
    if (dprAccum.current >= 1.8) {
      const avgFps = dprFrames.current / dprAccum.current;
      const maxDpr = quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : quality === 'balanced' ? 1.5 : 1.0;
      const minDpr = quality === 'low' ? 0.65 : 0.85;
      let nextDpr = currentDprRef.current;

      if (avgFps < 45 && nextDpr > minDpr) {
        nextDpr = Math.max(minDpr, Number((nextDpr - 0.15).toFixed(2)));
      } else if (avgFps >= 57 && nextDpr < maxDpr) {
        nextDpr = Math.min(maxDpr, Number((nextDpr + 0.1).toFixed(2)));
      }

      if (Math.abs(nextDpr - currentDprRef.current) > 0.01) {
        currentDprRef.current = nextDpr;
        setDpr(nextDpr);
      }
      liveTelemetry.currentDpr = currentDprRef.current;
      dprAccum.current = 0;
      dprFrames.current = 0;
    }

    // 2. Detailed telemetry when F3 debug overlay is visible
    if (!showDebug) return;
    accum.current += dt;
    frames.current++;
    if (accum.current < 0.35) return;

    liveTelemetry.fps = Math.round(frames.current / accum.current);
    liveTelemetry.frameMs = Number(((accum.current / frames.current) * 1000).toFixed(1));
    liveTelemetry.drawCalls = gl.info.render.calls;
    liveTelemetry.triangles = gl.info.render.triangles;
    liveTelemetry.physicsBodies = world.bodies.len();

    const perf = performance as unknown as { memory?: { usedJSHeapSize: number } };
    liveTelemetry.jsHeapMb = perf.memory
      ? Math.round(perf.memory.usedJSHeapSize / (1024 * 1024))
      : null;

    accum.current = 0;
    frames.current = 0;
  });

  return null;
}
