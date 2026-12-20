import { useEffect } from 'react';
import { inputState, useGameStore } from '../../state/gameStore';

/**
 * Native Gamepad API polling hook:
 * - Left Stick: Move
 * - Right Stick: Camera Look
 * - LT / RT (buttons 6/7): Left / Right ODM Grapple Hooks
 * - LB (button 4): Reel In  |  RB (button 5): Gas Burst / Jump
 * - X (button 2): Slash  |  Y (button 3): Reload  |  A (button 0): Jump / Escape QTE
 * - B (button 1): Thunder Spear  |  D-Pad Up/Down: Flare / Squad Assist
 */
export function useGamepad() {
  useEffect(() => {
    let rafId = 0;
    const prevButtons: boolean[] = [];

    const poll = () => {
      const store = useGameStore.getState();
      const pads = navigator.getGamepads?.();
      const gp = pads ? Array.from(pads).find((p) => p && p.connected) : null;

      if (gp && store.phase === 'playing' && !store.paused) {
        const dz = (v: number, dead = 0.16) => (Math.abs(v) < dead ? 0 : v);
        const lx = dz(gp.axes[0] ?? 0);
        const ly = dz(gp.axes[1] ?? 0);
        const rx = dz(gp.axes[2] ?? 0);
        const ry = dz(gp.axes[3] ?? 0);

        // Apply movement only when stick is deflected so keyboard isn't overridden
        if (Math.abs(lx) > 0 || Math.abs(ly) > 0) {
          inputState.touchAxisX = lx;
          inputState.touchAxisY = -ly;
        }
        if (Math.abs(rx) > 0 || Math.abs(ry) > 0) {
          inputState.mouseDeltaX += rx * 14;
          inputState.mouseDeltaY += ry * 11;
        }

        const btn = (i: number) => Boolean(gp.buttons[i]?.pressed);
        const just = (i: number) => btn(i) && !prevButtons[i];

        // Triggers: LT (6) = Left Hook, RT (7) = Right Hook
        if (just(6)) {
          inputState.fireLeft = true;
          inputState.leftHookQueued = true;
        } else if (!btn(6) && prevButtons[6]) {
          inputState.fireLeft = false;
          inputState.leftReleaseQueued = true;
        }
        if (just(7)) {
          inputState.fireRight = true;
          inputState.rightHookQueued = true;
        } else if (!btn(7) && prevButtons[7]) {
          inputState.fireRight = false;
          inputState.rightReleaseQueued = true;
        }

        if (btn(4)) inputState.reel = true;
        else if (prevButtons[4]) inputState.reel = false;

        if (just(0) || just(5)) {
          inputState.jumpJustPressed = true;
          inputState.jump = true;
        } else if (!btn(0) && !btn(5) && (prevButtons[0] || prevButtons[5])) {
          inputState.jump = false;
        }

        if (just(2)) inputState.slashJustPressed = true;
        if (just(3)) inputState.reloadJustPressed = true;
        if (just(1)) inputState.spearJustPressed = true;
        if (just(12)) inputState.flareJustPressed = true;
        if (just(13)) inputState.buddyJustPressed = true;

        gp.buttons.forEach((b, i) => {
          prevButtons[i] = b.pressed;
        });
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, []);
}
