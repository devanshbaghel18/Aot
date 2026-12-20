import { useEffect, useRef, useState } from 'react';
import { RotateCw, X } from 'lucide-react';
import { inputState, playerRuntime, useGameStore } from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { useDeviceCapabilities } from '../../systems/input/useDeviceCapabilities';

/**
 * Ergonomic 2-thumb mobile & tablet ODM controls:
 * - Fixes z-25 bug -> z-30 (valid Tailwind v3.4 layer above HUD pills).
 * - Zero backdrop-blur for smooth mobile GPU compositing.
 * - Safe-area inset aware for notched phones.
 * - Smart Tap-to-Toggle + Auto-Reel Dual HOOK so 2 thumbs can swing, aim & slash!
 * - Contextual buttons only appear when relevant (Refill/Cannon/Mount, Spear, Ally, Shift, RLD).
 */
export function MobileControls() {
  const { showTouchControls, isPortrait } = useDeviceCapabilities();
  const paused = useGameStore((s) => s.paused);
  const isDead = useGameStore((s) => s.isDead);
  const nearDepotName = useGameStore((s) => s.nearDepotName);
  const nearCannonIdx = useGameStore((s) => s.nearCannonIdx);
  const nearHorseName = useGameStore((s) => s.nearHorseName);
  const onHorse = useGameStore((s) => s.onHorse);
  const grabbedActive = useGameStore((s) => s.grabbedActive);
  const thunderSpears = useGameStore((s) => s.thunderSpears);
  const buddyCooldown = useGameStore((s) => s.buddyCooldown);
  const shifterRage = useGameStore((s) => s.shifterRage);
  const shifterActive = useGameStore((s) => s.shifterActive);

  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [hookToggled, setHookToggled] = useState(false);
  const [hideRotateTip, setHideRotateTip] = useState(false);
  const [hookLive, setHookLive] = useState(false);
  const [lowBlade, setLowBlade] = useState(false);

  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  // Sync visual latch state lightly without per-frame React spam
  useEffect(() => {
    if (!showTouchControls) return;
    const id = window.setInterval(() => {
      const latched = playerRuntime.hooks.left.attached || playerRuntime.hooks.right.attached;
      setHookLive(latched);
      setLowBlade(playerRuntime.bladeDurability < 60 && playerRuntime.spareBlades > 0);
      if (!latched && hookToggled && !inputState.fireLeft && !inputState.fireRight) {
        setHookToggled(false);
      }
    }, 140);
    return () => window.clearInterval(id);
  }, [showTouchControls, hookToggled]);

  // Safety cleanup if paused/died while toggled hooked
  useEffect(() => {
    if (paused || isDead) {
      setHookToggled(false);
      joyPointerId.current = null;
      camPointerId.current = null;
      setJoyOffset({ x: 0, y: 0 });
      inputState.touchAxisX = 0;
      inputState.touchAxisY = 0;
      inputState.reel = false;
      inputState.refillHeld = false;
    }
  }, [paused, isDead]);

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
    inputState.touchAxisY = -oy / MAX_RADIUS;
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
    // Smooth thumb sensitivity tuned for quick Titan nape tracking
    inputState.mouseDeltaX += dx * 2.6;
    inputState.mouseDeltaY += dy * 2.2;
  };

  const onCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current === e.pointerId) {
      camPointerId.current = null;
    }
  };

  const toggleDualHook = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    soundEngine.unlock();
    if (hookToggled || hookLive) {
      setHookToggled(false);
      inputState.fireLeft = false;
      inputState.fireRight = false;
      inputState.leftReleaseQueued = true;
      inputState.rightReleaseQueued = true;
      inputState.reel = false;
    } else {
      setHookToggled(true);
      inputState.fireLeft = true;
      inputState.fireRight = true;
      inputState.leftHookQueued = true;
      inputState.rightHookQueued = true;
      // Auto-reel so 2-thumb players swing straight toward the target without a 3rd finger!
      inputState.reel = true;
    }
  };

  const releaseAllHooks = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setHookToggled(false);
    inputState.fireLeft = false;
    inputState.fireRight = false;
    inputState.leftReleaseQueued = true;
    inputState.rightReleaseQueued = true;
    inputState.reel = false;
  };

  const contextActionLabel = nearDepotName
    ? 'REFILL'
    : nearCannonIdx >= 0
      ? 'FIRE'
      : nearHorseName && !onHorse
        ? 'MOUNT'
        : null;

  return (
    <div
      className="fixed inset-0 z-30 pointer-events-none select-none font-mono"
      style={{
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Dismissible Landscape Suggestion (never blocks play or overlaps radar!) */}
      {isPortrait && !hideRotateTip && (
        <div className="pointer-events-auto fixed top-32 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#12181C]/90 border border-[#DFB86B]/60 text-[#F5DFB0] text-[10px] tracking-[0.1em] uppercase shadow-xl whitespace-nowrap">
          <RotateCw className="w-3.5 h-3.5 text-[#DFB86B] shrink-0" />
          <span>Rotate for best ODM play</span>
          <button
            type="button"
            aria-label="Dismiss rotate hint"
            onClick={() => setHideRotateTip(true)}
            className="p-0.5 text-[#E8DFCA]/70 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Wide right-side touch-drag zone for camera aiming */}
      <div
        onPointerDown={onCamDown}
        onPointerMove={onCamMove}
        onPointerUp={onCamUp}
        onPointerCancel={onCamUp}
        style={{ touchAction: 'none' }}
        className="pointer-events-auto fixed top-14 bottom-0 left-[34%] right-0"
      />

      {/* Left Thumb: Virtual Movement Joystick */}
      <div
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        style={{
          touchAction: 'none',
          left: 'max(16px, env(safe-area-inset-left))',
          bottom: 'max(18px, env(safe-area-inset-bottom))',
        }}
        className="pointer-events-auto fixed w-28 h-28 rounded-full border-2 border-[#E8DFCA]/45 bg-[#0F1316]/60 flex items-center justify-center"
      >
        <div
          className="w-12 h-12 rounded-full border-2 border-[#C49A52] bg-[#C49A52]/50"
          style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
        />
      </div>

      {/* Left-upper utility pills (Dismount / Flare / Reload / Shift) — zero overlap with joystick */}
      <div
        className="pointer-events-auto fixed flex flex-col gap-2"
        style={{
          left: 'max(16px, env(safe-area-inset-left))',
          bottom: 'calc(max(18px, env(safe-area-inset-bottom)) + 124px)',
        }}
      >
        {onHorse && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              inputState.horseJustPressed = true;
            }}
            style={{ touchAction: 'none' }}
            className="px-3 py-1.5 rounded-full border border-[#6ED3A5]/80 bg-[#142920]/90 text-[#9BE8C5] text-[9px] font-bold uppercase shadow-lg"
          >
            DISMOUNT
          </button>
        )}
        {(shifterRage >= 100 || shifterActive) && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              inputState.shifterJustPressed = true;
            }}
            style={{ touchAction: 'none' }}
            className="px-3 py-1.5 rounded-full border-2 border-[#FFE08A] bg-[#3B260C]/90 text-[#FFE08A] text-[9px] font-bold uppercase shadow-lg animate-pulse"
          >
            {shifterActive ? 'TITAN ON' : 'SHIFT!'}
          </button>
        )}
        {lowBlade && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              inputState.reloadJustPressed = true;
            }}
            style={{ touchAction: 'none' }}
            className="px-3 py-1.5 rounded-full border border-[#DFB86B]/80 bg-[#211A10]/90 text-[#FFE08A] text-[9px] font-bold uppercase shadow-lg"
          >
            RELOAD
          </button>
        )}
      </div>

      {/* Right Thumb: Clean 2-Thumb Combat Arc */}
      <div
        className="pointer-events-auto fixed flex flex-col items-end gap-2"
        style={{
          right: 'max(14px, env(safe-area-inset-right))',
          bottom: 'max(16px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Contextual Row: Depot/Cannon/Horse + Spear + Ally/Rescue */}
        <div className="flex items-center gap-1.5">
          {contextActionLabel && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                soundEngine.unlock();
                if (contextActionLabel === 'MOUNT') {
                  inputState.horseJustPressed = true;
                } else {
                  inputState.refillHeld = true;
                }
              }}
              onPointerUp={() => { inputState.refillHeld = false; }}
              onPointerCancel={() => { inputState.refillHeld = false; }}
              style={{ touchAction: 'none' }}
              className="px-3.5 py-2 rounded-full border-2 border-[#6CC9D8] bg-[#102E34]/95 text-[#CCF4FA] text-[10px] font-bold uppercase shadow-lg"
            >
              {contextActionLabel}
            </button>
          )}
          {shifterActive && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                soundEngine.unlock();
                inputState.flareJustPressed = true;
              }}
              style={{ touchAction: 'none' }}
              className="px-3 py-2 rounded-full border border-[#4DFF9B]/80 bg-[#0F2C1E]/90 text-[#9BE8C5] text-[9px] font-bold uppercase shadow-lg"
            >
              ROAR
            </button>
          )}
          {(grabbedActive || buddyCooldown <= 0 || shifterActive) && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                soundEngine.unlock();
                inputState.buddyJustPressed = true;
              }}
              style={{ touchAction: 'none' }}
              className={`px-3 py-2 rounded-full border text-[9px] font-bold uppercase shadow-lg ${
                grabbedActive
                  ? 'border-[#FFE08A] bg-[#5C1914]/95 text-[#FFE08A] animate-pulse'
                  : 'border-[#6CC9D8]/70 bg-[#10242A]/90 text-[#9BE8F5]'
              }`}
            >
              {grabbedActive ? 'RESCUE!' : shifterActive ? 'CHARGE' : 'ALLY'}
            </button>
          )}
          {(thunderSpears > 0 || shifterActive) && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                soundEngine.unlock();
                inputState.spearJustPressed = true;
              }}
              style={{ touchAction: 'none' }}
              className="px-3 py-2 rounded-full border border-[#FF9F38]/80 bg-[#331B0B]/90 text-[#FFD099] text-[9px] font-bold uppercase shadow-lg"
            >
              {shifterActive ? 'SLAM' : `SPEAR ${thunderSpears}`}
            </button>
          )}
        </div>

        {/* Middle Row: Primary HOOK (hidden while shifted!) & Big SLASH/PUNCH */}
        <div className="flex items-center gap-2.5">
          {!shifterActive && (
            <button
              type="button"
              onPointerDown={toggleDualHook}
              style={{ touchAction: 'none' }}
              className={`w-16 h-16 rounded-full border-2 text-[10px] font-bold uppercase shadow-xl transition-colors ${
                hookToggled || hookLive
                  ? 'border-[#FFE08A] bg-[#5C4418]/90 text-[#FFE08A]'
                  : 'border-[#6CC9D8] bg-[#12272D]/85 text-[#9BE8F5]'
              }`}
            >
              {hookToggled || hookLive ? 'HOOKED' : 'HOOK'}
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              inputState.slashJustPressed = true;
            }}
            style={{ touchAction: 'none' }}
            className="w-20 h-20 rounded-full border-2 border-[#E85A4A] bg-[#4A1714]/90 text-[#FFE0DA] text-[11px] font-bold uppercase shadow-xl"
          >
            {shifterActive ? 'PUNCH' : 'SLASH'}
          </button>
        </div>

        {/* Bottom Row: DROP (hidden while shifted!) + JUMP / BURST */}
        <div className="flex items-center gap-2">
          {!shifterActive && (
            <button
              type="button"
              onPointerDown={releaseAllHooks}
              style={{ touchAction: 'none' }}
              className="px-3.5 py-2.5 rounded-full border border-[#E8DFCA]/45 bg-[#12161A]/85 text-[#E8DFCA] text-[9px] font-bold uppercase shadow-lg"
            >
              DROP
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              if (!inputState.jump) inputState.jumpJustPressed = true;
              inputState.jump = true;
            }}
            onPointerUp={() => { inputState.jump = false; }}
            onPointerCancel={() => { inputState.jump = false; }}
            style={{ touchAction: 'none' }}
            className="px-5 py-3 rounded-full border-2 border-[#B8C6CC] bg-[#1E262C]/90 text-[#F2F6F8] text-[10px] font-bold uppercase shadow-lg"
          >
            JUMP / GAS
          </button>
        </div>
      </div>
    </div>
  );
}
