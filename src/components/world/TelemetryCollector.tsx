import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import { useGameStore } from '../../state/gameStore';

/**
 * Shared real measured renderer/physics telemetry updated ONLY when debug overlay is active.
 * Zero fake or estimated values.
 */
export const liveTelemetry = {
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  physicsBodies: 0,
  jsHeapMb: null as number | null,
};

export function TelemetryCollector() {
  const showDebug = useGameStore((s) => s.showDebugOverlay);
  const { gl } = useThree();
  const { world } = useRapier();
  const accum = useRef(0);
  const frames = useRef(0);

  useFrame((_, delta) => {
    if (!showDebug) return;
    accum.current += delta;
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
