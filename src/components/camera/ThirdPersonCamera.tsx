import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { CAMERA_CONFIG } from '../../config/gameConfig';
import { inputState, playerRuntime, useGameStore } from '../../state/gameStore';
import { castCameraRay } from '../../systems/physics/worldRaycast';

const _pivot = new THREE.Vector3();
const _idealPos = new THREE.Vector3();
const _orbitPos = new THREE.Vector3();
const _backDir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Third-person cinematic camera with:
 * - Sweeping aerial intro orbit on the title screen.
 * - Smooth mouse-look orbit with scroll-wheel distance control during play.
 * - Rapier raycast collision avoidance to prevent clipping into buildings/walls.
 * - Dynamic FOV scaling with player speed & gas boost.
 */
export function ThirdPersonCamera() {
  const { camera } = useThree();
  const { world, rapier } = useRapier();
  const smoothPos = useRef(new THREE.Vector3(0, 6, 42));
  const smoothLook = useRef(new THREE.Vector3(0, 3, 22));
  const initialized = useRef(false);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const phase = useGameStore.getState().phase;
    const paused = useGameStore.getState().paused;

    // Sweeping establishing shot showcasing the 540m walled district, canal, breached gate & Forest of Giant Trees
    if (phase === 'title') {
      const t = clock.getElapsedTime();
      const orbitAngle = Math.sin(t * 0.11) * 0.55 + Math.PI - 0.35;
      const radius = 165 + Math.sin(t * 0.18) * 12;
      const camX = Math.sin(orbitAngle) * radius;
      const camZ = Math.cos(orbitAngle) * radius - 30;
      const camY = 92 + Math.sin(t * 0.24) * 6;

      _orbitPos.set(camX, camY, camZ);
      camera.position.lerp(_orbitPos, Math.min(1, dt * 3));
      _lookTarget.set(0, 20, 120);
      smoothLook.current.lerp(_lookTarget, Math.min(1, dt * 3));
      camera.lookAt(smoothLook.current);

      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, 50, Math.min(1, dt * 3));
        camera.updateProjectionMatrix();
      }
      initialized.current = false;
      return;
    }

    // Consume mouse look & scroll zoom while actively playing or orbiting in Photo Mode
    const photoMode = useGameStore.getState().photoMode;
    const settings = useGameStore.getState().settings;
    if (!paused || photoMode) {
      const sens = CAMERA_CONFIG.mouseSensitivity * settings.mouseSensitivity;
      const ySign = settings.invertY ? -1 : 1;
      playerRuntime.yaw -= inputState.mouseDeltaX * sens;
      playerRuntime.pitch = THREE.MathUtils.clamp(
        playerRuntime.pitch + inputState.mouseDeltaY * sens * ySign,
        CAMERA_CONFIG.minPitch,
        CAMERA_CONFIG.maxPitch,
      );
      inputState.mouseDeltaX = 0;
      inputState.mouseDeltaY = 0;

      if (Math.abs(inputState.scrollDelta) > 0.0001) {
        playerRuntime.cameraDistance = THREE.MathUtils.clamp(
          playerRuntime.cameraDistance + inputState.scrollDelta,
          CAMERA_CONFIG.minDistance,
          CAMERA_CONFIG.maxDistance,
        );
        inputState.scrollDelta = 0;
      }
    }

    const yaw = playerRuntime.yaw;
    const pitch = playerRuntime.pitch;
    const cosPitch = Math.cos(pitch);

    // Direction pointing backward from pivot toward camera
    _backDir.set(
      Math.sin(yaw) * cosPitch,
      Math.sin(pitch),
      Math.cos(yaw) * cosPitch,
    ).normalize();

    // Forward horizontal right axis for subtle over-the-shoulder framing
    _right.crossVectors(_up, _backDir);
    if (_right.lengthSq() > 0.0001) _right.normalize();

    // Slight dynamic camera lift when airborne / riding horse / transformed as Attack Titan
    const formDistOffset = playerRuntime.shifterActive ? 18.5 : playerRuntime.onHorse ? 2.4 : 0;
    const dynamicDist =
      playerRuntime.cameraDistance +
      formDistOffset +
      THREE.MathUtils.clamp((playerRuntime.speed - 14) * 0.09, 0, 2.8);

    const formHeightOffset = playerRuntime.shifterActive ? 12.8 : playerRuntime.onHorse ? 1.4 : 0;
    _pivot
      .copy(playerRuntime.position)
      .addScaledVector(_up, CAMERA_CONFIG.heightOffset + formHeightOffset)
      .addScaledVector(_right, CAMERA_CONFIG.shoulderOffset);

    // Collision-aware raycast from pivot to desired camera location
    const safeDist =
      castCameraRay(world, rapier.Ray, _pivot, _backDir, dynamicDist + 0.4) -
      CAMERA_CONFIG.collisionPadding;
    const clampedDist = Math.max(1.8, Math.min(dynamicDist, safeDist));

    _idealPos.copy(_pivot).addScaledVector(_backDir, clampedDist);

    // Prevent camera from dipping below cobblestone ground
    if (_idealPos.y < 1.1) {
      _idealPos.y = 1.1;
    }

    if (!initialized.current || smoothPos.current.distanceTo(_idealPos) > 24) {
      smoothPos.current.copy(_idealPos);
      smoothLook.current.copy(_pivot);
      initialized.current = true;
    } else {
      const followRate = Math.min(1, dt * CAMERA_CONFIG.followLerp);
      smoothPos.current.lerp(_idealPos, followRate);
      smoothLook.current.lerp(_pivot, Math.min(1, dt * 22));
    }

    camera.position.copy(smoothPos.current);

    // Subtle decaying camera micro-shake on hook latch / rooftop landing impact
    if (playerRuntime.cameraShake > 0.004) {
      const s = playerRuntime.cameraShake * 0.24;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      playerRuntime.cameraShake = Math.max(0, playerRuntime.cameraShake - dt * 2.8);
    }

    // Look slightly forward past the player along exact aim vector so crosshair matches world point
    _lookTarget
      .copy(smoothLook.current)
      .addScaledVector(_backDir, -14);
    camera.lookAt(_lookTarget);

    // Apply subtle dynamic camera roll banking during wall runs & sharp aerial swings
    if (Math.abs(playerRuntime.cameraBank) > 0.001) {
      camera.rotateZ(playerRuntime.cameraBank);
    }

    // Dynamic cinematic FOV punch when swinging fast or boosting gas
    if (camera instanceof THREE.PerspectiveCamera) {
      const speedFactor = THREE.MathUtils.clamp((playerRuntime.speed - 10) / 36, 0, 1);
      const baseFov = CAMERA_CONFIG.baseFov + settings.fovOffset;
      const targetFov =
        baseFov +
        speedFactor * (CAMERA_CONFIG.maxBoostFov + settings.fovOffset - baseFov) +
        (playerRuntime.boosting ? 4.5 : 0) +
        (playerRuntime.shifterActive && playerRuntime.titanAction !== 'idle' ? 6.0 : 0);
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6.5));
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
