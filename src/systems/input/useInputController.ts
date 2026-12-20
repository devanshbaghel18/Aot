import { useEffect } from 'react';
import { inputState, resetInputState, useGameStore } from '../../state/gameStore';
import { safeRequestPointerLock } from './pointerLock';
import { soundEngine } from '../audio/soundEngine';
import { useNetStore } from '../multiplayer/netClient';
import { useVoiceStore } from '../multiplayer/voiceChat';

/**
 * Centralized input manager for keyboard, mouse buttons, pointer lock, and scroll zoom.
 * Prevents browser defaults (Space scroll, Right-click context menu) during play.
 */
export function useInputController(canvasElement: HTMLElement | null) {
  const phase = useGameStore((s) => s.phase);
  const paused = useGameStore((s) => s.paused);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const store = useGameStore.getState();

      if (e.code === 'Escape') {
        e.preventDefault();
        if (store.phase === 'playing') {
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          store.setPaused(!store.paused);
        }
        return;
      }

      if (e.code === 'F3') {
        e.preventDefault();
        store.toggleDebugOverlay();
        return;
      }

      if (e.code === 'KeyP' && !e.repeat && store.phase === 'playing') {
        e.preventDefault();
        store.togglePhotoMode();
        return;
      }

      if (store.phase !== 'playing' || store.paused) return;
      soundEngine.unlock();

      if (store.photoMode) return;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inputState.forward = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inputState.backward = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inputState.left = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inputState.right = true;
          break;
        case 'Space':
          if (!inputState.jump) {
            inputState.jumpJustPressed = true;
          }
          inputState.jump = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          inputState.reel = true;
          break;
        case 'KeyC':
        case 'ControlLeft':
          inputState.reelOut = true;
          break;
        case 'KeyF':
          if (!e.repeat) {
            inputState.slashJustPressed = true;
          }
          break;
        case 'KeyQ':
          if (!e.repeat) {
            inputState.reloadJustPressed = true;
          }
          break;
        case 'KeyG':
          if (!e.repeat) {
            inputState.flareJustPressed = true;
          }
          break;
        case 'KeyV':
          if (!e.repeat) {
            inputState.spearJustPressed = true;
          }
          break;
        case 'KeyB':
          if (!e.repeat) {
            inputState.buddyJustPressed = true;
          }
          break;
        case 'KeyH':
          if (!e.repeat) {
            inputState.horseJustPressed = true;
          }
          break;
        case 'KeyT':
          if (!e.repeat) {
            inputState.shifterJustPressed = true;
          }
          break;
        case 'KeyE':
          inputState.refillHeld = true;
          break;
        case 'KeyM':
          if (!e.repeat && useNetStore.getState().roomCode) {
            void useVoiceStore.getState().toggleMic();
          }
          break;
        case 'KeyZ':
          if (!e.repeat && useNetStore.getState().roomCode) {
            void useVoiceStore.getState().setPtt(true);
          }
          break;
        case 'KeyR':
          if (!e.repeat) {
            store.requestReset();
          }
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inputState.forward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inputState.backward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inputState.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inputState.right = false;
          break;
        case 'Space':
          inputState.jump = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          inputState.reel = false;
          break;
        case 'KeyC':
        case 'ControlLeft':
          inputState.reelOut = false;
          break;
        case 'KeyE':
          inputState.refillHeld = false;
          break;
        case 'KeyZ':
          if (useNetStore.getState().roomCode) {
            void useVoiceStore.getState().setPtt(false);
          }
          break;
      }
    };

    let dragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (store.phase !== 'playing' || store.paused) return;
      if (document.pointerLockElement === canvasElement) {
        inputState.mouseDeltaX += e.movementX;
        inputState.mouseDeltaY += e.movementY;
      } else if (dragging) {
        inputState.mouseDeltaX += (e.clientX - lastDragX) * 1.45;
        inputState.mouseDeltaY += (e.clientY - lastDragY) * 1.45;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (store.phase !== 'playing' || store.paused) return;

      if (e.target !== canvasElement) return;

      dragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;

      if (store.photoMode) return;

      // Ignore the initial click that acquires pointer lock so focusing the canvas
      // never accidentally fires an ODM hook straight into a Titan!
      if (document.pointerLockElement !== canvasElement) {
        safeRequestPointerLock(canvasElement);
        soundEngine.unlock();
        return;
      }
      soundEngine.unlock();

      if (e.button === 0) {
        inputState.fireLeft = true;
        inputState.leftHookQueued = true;
      } else if (e.button === 2) {
        e.preventDefault();
        inputState.fireRight = true;
        inputState.rightHookQueued = true;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      dragging = false;
      if (e.button === 0) {
        inputState.fireLeft = false;
        inputState.leftReleaseQueued = true;
      } else if (e.button === 2) {
        inputState.fireRight = false;
        inputState.rightReleaseQueued = true;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (store.phase === 'playing') {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      const store = useGameStore.getState();
      if (store.phase !== 'playing' || store.paused) return;
      inputState.scrollDelta += e.deltaY * 0.008;
    };

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === canvasElement;
      const store = useGameStore.getState();
      store.setPointerLocked(locked);
      if (!locked && store.phase === 'playing') {
        resetInputState();
      }
    };

    const handleBlur = () => {
      resetInputState();
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('blur', handleBlur);
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
    };
  }, [canvasElement, phase, paused]);
}
