import { useRef, useState } from 'react';
import { inputState, useGameStore } from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { useDeviceCapabilities } from '../../systems/input/useDeviceCapabilities';

/**
 * Multi-touch mobile & tablet controls supporting simultaneous movement,
 * camera aiming, left/right grappling, jump/boost, reel, and release-all.
 */
export function MobileControls() {
  const { showTouchControls } = useDeviceCapabilities();
  const paused = useGameStore((s) => s.paused);
  const isDead = useGameStore((s) => s.isDead);
  const nearDepotName = useGameStore((s) => s.nearDepotName);

  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  if (!showTouchControls || paused || isDead) return null;

  const MAX_RADIUS = 38;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    soundEngine.unlock();
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    const dx = e.clientX - joyCenter.current.x;
    const dy = e.clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setJoyOffset({ x: ox, y: oy });
    inputState.touchAxisX = ox / MAX_RADIUS;
    inputState.touchAxisY = -oy / MAX_RADIUS; // up on stick = forward
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyOffset({ x: 0, y: 0 });
    inputState.touchAxisX = 0;
    inputState.touchAxisY = 0;
  };

  const onCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundEngine.unlock();
    camPointerId.current = e.pointerId;
    camLast.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    const dx = e.clientX - camLast.current.x;
    const dy = e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
    inputState.mouseDeltaX += dx * 2.4;
    inputState.mouseDeltaY += dy * 2.1;
  };

  const onCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current === e.pointerId) {
      camPointerId.current = null;
    }
  };

  return (
    <div className="fixed inset-0 z-25 pointer-events-none select-none font-mono">
      {/* Right-side invisible touch drag area for camera rotation */}
      <div
        onPointerDown={onCamDown}
        onPointerMove={onCamMove}
        onPointerUp={onCamUp}
        onPointerCancel={onCamUp}
        style={{ touchAction: 'none' }}
        className="pointer-events-auto absolute top-16 bottom-40 right-0 w-1/2"
      />

      {/* Left virtual movement joystick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        style={{ touchAction: 'none' }}
        className="pointer-events-auto absolute bottom-8 left-6 w-28 h-28 rounded-full border-2 border-[#E8DFCA]/45 bg-[#0F1316]/55 backdrop-blur-sm flex items-center justify-center"
      >
        <div
          className="w-12 h-12 rounded-full border-2 border-[#C49A52] bg-[#C49A52]/40 transition-transform duration-75"
          style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
        />
      </div>

      {/* Right action cluster: Refill, Slash, Reload, L-Hook, R-Hook, Jump/Gas, Release */}
      <div className="pointer-events-auto absolute bottom-7 right-5 flex flex-col items-end gap-2.5">
        {nearDepotName && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputState.refillHeld = true;
            }}
            onPointerUp={() => { inputState.refillHeld = false; }}
            onPointerCancel={() => { inputState.refillHeld = false; }}
            style={{ touchAction: 'none' }}
            className="px-4 py-2 rounded-full border-2 border-[#6CC9D8] bg-[#102E34]/90 text-[#9BE8F5] text-[10px] font-bold tracking-[0.14em] uppercase"
          >
            Hold Refill
          </button>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              soundEngine.unlock();
              inputState.reloadJustPressed = true;
            }}
            style={{ touchAction: 'none' }}
            className="px-3 py-2 rounded-full border border-[#DFB86B]/60 bg-[#1B1813]/85 text-[#F2D59B] text-[9px] font-bold uppercase"
          >
            RLD
          </button>
          <button
            type="button"
            onPointerDown={() => {
              soundEngine.unlock();
              inputState.slashJustPressed = true;
            }}
            style={{ touchAction: 'none' }}
            className="w-16 h-16 rounded-full border-2 border-[#E85A4A] bg-[#3B1816]/85 text-[#FFE0DA] text-[10px] font-bold"
          >
            SLASH
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={() => {
              soundEngine.unlock();
              inputState.fireLeft = true;
              inputState.leftHookQueued = true;
            }}
            onPointerUp={() => {
              inputState.fireLeft = false;
              inputState.leftReleaseQueued = true;
            }}
            onPointerCancel={() => {
              inputState.fireLeft = false;
              inputState.leftReleaseQueued = true;
            }}
            style={{ touchAction: 'none' }}
            className="w-14 h-14 rounded-full border-2 border-[#5CC8D7] bg-[#12272D]/75 text-[#8EE6F2] text-[10px] font-bold"
          >
            L-HK
          </button>

          <button
            type="button"
            onPointerDown={() => {
              soundEngine.unlock();
              inputState.fireRight = true;
              inputState.rightHookQueued = true;
            }}
            onPointerUp={() => {
              inputState.fireRight = false;
              inputState.rightReleaseQueued = true;
            }}
            onPointerCancel={() => {
              inputState.fireRight = false;
              inputState.rightReleaseQueued = true;
            }}
            style={{ touchAction: 'none' }}
            className="w-14 h-14 rounded-full border-2 border-[#C49A52] bg-[#282012]/75 text-[#F2D59B] text-[10px] font-bold"
          >
            R-HK
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={() => {
              inputState.leftReleaseQueued = true;
              inputState.rightReleaseQueued = true;
              inputState.reel = false;
            }}
            style={{ touchAction: 'none' }}
            className="px-3 py-2 rounded-full border border-[#E8DFCA]/45 bg-[#0F1316]/70 text-[#E8DFCA] text-[9px] uppercase"
          >
            DROP
          </button>

          <button
            type="button"
            onPointerDown={() => {
              soundEngine.unlock();
              inputState.reel = true;
            }}
            onPointerUp={() => {
              inputState.reel = false;
            }}
            onPointerCancel={() => {
              inputState.reel = false;
            }}
            style={{ touchAction: 'none' }}
            className="w-12 h-12 rounded-full border border-[#E8DFCA]/50 bg-[#1B2228]/75 text-[#E8DFCA] text-[9px]"
          >
            REEL
          </button>

          <button
            type="button"
            onPointerDown={() => {
              soundEngine.unlock();
              if (!inputState.jump) inputState.jumpJustPressed = true;
              inputState.jump = true;
            }}
            onPointerUp={() => {
              inputState.jump = false;
            }}
            onPointerCancel={() => {
              inputState.jump = false;
            }}
            style={{ touchAction: 'none' }}
            className="w-16 h-16 rounded-full border-2 border-[#B8C6CC] bg-[#1E262C]/80 text-[#E6ECEF] text-[10px] font-bold"
          >
            BURST
          </button>
        </div>
      </div>
    </div>
  );
}
