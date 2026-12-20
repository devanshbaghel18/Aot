import { useEffect, useState } from 'react';
import { liveTelemetry } from '../world/TelemetryCollector';
import { playerRuntime, useGameStore } from '../../state/gameStore';

/**
 * Optional developer performance telemetry overlay.
 * Disabled by default; toggle via F3.
 * Reports ONLY real browser/Three.js/Rapier measurements.
 */
export function DebugTelemetry() {
  const show = useGameStore((s) => s.showDebugOverlay);
  const quality = useGameStore((s) => s.quality);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!show) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 350);
    return () => window.clearInterval(id);
  }, [show]);

  if (!show) return null;

  return (
    <div className="fixed top-20 left-4 z-30 pointer-events-none font-mono text-[10px] leading-relaxed bg-[#0B0E11]/95 backdrop-blur-sm border border-[#52A8B8]/60 text-[#E8DFCA] p-3 w-56 shadow-2xl rounded-lg">
      <div className="text-[#52A8B8] tracking-[0.22em] uppercase mb-1.5 border-b border-[#E8DFCA]/10 pb-1">
        Telemetry [F3]
      </div>
      <div className="flex justify-between"><span>FPS</span><b className="text-[#6ED3A5]">{liveTelemetry.fps}</b></div>
      <div className="flex justify-between"><span>FRAME TIME</span><span>{liveTelemetry.frameMs} ms</span></div>
      <div className="flex justify-between"><span>DRAW CALLS</span><span>{liveTelemetry.drawCalls}</span></div>
      <div className="flex justify-between"><span>TRIANGLES</span><span>{liveTelemetry.triangles.toLocaleString()}</span></div>
      <div className="flex justify-between"><span>PHYSICS BODIES</span><span>{liveTelemetry.physicsBodies}</span></div>
      {liveTelemetry.jsHeapMb !== null && (
        <div className="flex justify-between"><span>JS HEAP</span><span>{liveTelemetry.jsHeapMb} MB</span></div>
      )}
      <div className="flex justify-between"><span>QUALITY</span><span className="uppercase text-[#C9A258]">{quality}</span></div>
      <div className="flex justify-between"><span>AUTO DPR</span><span>{liveTelemetry.currentDpr.toFixed(2)}×</span></div>
      <div className="border-t border-[#E8DFCA]/10 mt-1.5 pt-1.5 flex justify-between">
        <span>STATE</span><span className="uppercase text-[#7ECAD6]">{playerRuntime.traversalState}</span>
      </div>
      <div className="flex justify-between">
        <span>SPEED</span><span>{Math.round(playerRuntime.speed * 3.6)} km/h</span>
      </div>
      <div className="flex justify-between">
        <span>HOOKS</span>
        <span>
          L:{playerRuntime.hooks.left.attached ? 'ON' : 'OFF'} / R:{playerRuntime.hooks.right.attached ? 'ON' : 'OFF'}
        </span>
      </div>
    </div>
  );
}
