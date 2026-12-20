import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  playerRuntime,
  spawnDamagePopup,
  triggerSparkBurst,
  triggerSteamBurst,
  useGameStore,
} from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { liveTitans } from '../../systems/titans/titanTypes';
import { useNetStore } from '../../systems/multiplayer/netClient';

interface AllyState {
  pos: THREE.Vector3;
  angle: number;
  radius: number;
  heightBase: number;
  speed: number;
  strikeTimer: number;
  targetPos: THREE.Vector3;
}

/**
 * 2 live grappling Survey Corps AI wingmen swinging around the district!
 * - Pressing [B] triggers a Buddy Action: nearest wingman zips in to blind/cripple the closest Titan
 *   OR immediately rescues the player mid-grab!
 */
export function SquadManager() {
  const phase = useGameStore((s) => s.phase);
  const netMembers = useNetStore((s) => s.members.length);
  const inMatch = useNetStore((s) => s.inMatch);
  const hideAiWingmen = inMatch && netMembers >= 2;
  const allyRefs = useRef<Array<THREE.Group | null>>([]);
  const alliesRef = useRef<AllyState[]>([
    { pos: new THREE.Vector3(-30, 26, 40), angle: 0, radius: 52, heightBase: 26, speed: 0.72, strikeTimer: 0, targetPos: new THREE.Vector3() },
    { pos: new THREE.Vector3(35, 32, 95), angle: Math.PI, radius: 64, heightBase: 32, speed: -0.62, strikeTimer: 0, targetPos: new THREE.Vector3() },
  ]);

  useFrame(({ clock }, delta) => {
    const store = useGameStore.getState();
    if (phase !== 'playing' || store.paused || store.photoMode || hideAiWingmen) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (playerRuntime.buddyCooldown > 0) {
      playerRuntime.buddyCooldown = Math.max(0, playerRuntime.buddyCooldown - dt);
      store.setBuddyCooldown(playerRuntime.buddyCooldown);
    }

    // Handle Buddy Action Command [B]
    if (playerRuntime.buddyCommandQueued) {
      playerRuntime.buddyCommandQueued = false;
      if (playerRuntime.buddyCooldown <= 0) {
        playerRuntime.buddyCooldown = 12.0;
        store.setBuddyCooldown(12.0);
        soundEngine.playBladeSlash();

        // Priority 1: Rescue player mid-grab!
        if (playerRuntime.grabbedByTitanId !== null) {
          const grabber = liveTitans.find((ti) => ti.id === playerRuntime.grabbedByTitanId);
          if (grabber) {
            grabber.state = 'staggered';
            grabber.stateTimer = 0;
            alliesRef.current[0].strikeTimer = 0.8;
            alliesRef.current[0].targetPos.copy(grabber.napeWorld);
            triggerSparkBurst(grabber.torsoWorld, new THREE.Vector3(0, 1, 0), '#8CE2F2');
            triggerSteamBurst(grabber.torsoWorld, 2.2, 10);
            spawnDamagePopup(grabber.eyesWorld, 'ALLY RESCUE!', '#8CE2F2');
          }
          playerRuntime.grabbedByTitanId = null;
          playerRuntime.grabProgress = 0;
          playerRuntime.invulnTimer = 1.5;
          playerRuntime.pendingKnockback.set(0, 15, 0);
          store.setGrabState(false, 0);
        } else {
          // Priority 2: Blind & stagger closest live Titan!
          let nearest = null;
          let bestDist = 220;
          for (const ti of liveTitans) {
            if (ti.state === 'dead' || ti.state === 'dying') continue;
            const d = ti.position.distanceTo(playerRuntime.position);
            if (d < bestDist) {
              bestDist = d;
              nearest = ti;
            }
          }
          if (nearest) {
            alliesRef.current[0].strikeTimer = 0.9;
            alliesRef.current[0].targetPos.copy(nearest.eyesWorld);
            if (nearest.kind === 'colossal') {
              nearest.hp = Math.max(100, nearest.hp - 500);
              spawnDamagePopup(nearest.eyesWorld, '500', '#8CE2F2', 'SQUAD STRIKE');
            } else {
              nearest.blindTimer = 4.0;
              nearest.state = 'blinded';
              nearest.stateTimer = 0;
              spawnDamagePopup(nearest.eyesWorld, 'SQUAD BLIND!', '#8CE2F2');
            }
            triggerSparkBurst(nearest.eyesWorld, new THREE.Vector3(0, 1, 0), '#8CE2F2');
            triggerSteamBurst(nearest.eyesWorld, 2.0, 8);
            soundEngine.playAnchorImpact();
          }
        }
      }
    }

    // Smooth aerial swinging patrol around player
    alliesRef.current.forEach((ally, idx) => {
      const mesh = allyRefs.current[idx];
      if (!mesh) return;

      if (ally.strikeTimer > 0) {
        ally.strikeTimer = Math.max(0, ally.strikeTimer - dt);
        ally.pos.lerp(ally.targetPos, Math.min(1, dt * 8.5));
      } else {
        ally.angle += ally.speed * dt;
        const desired = new THREE.Vector3(
          playerRuntime.position.x + Math.cos(ally.angle) * ally.radius,
          Math.max(12, ally.heightBase + Math.sin(t * 1.4 + idx * 2) * 8),
          playerRuntime.position.z + Math.sin(ally.angle) * ally.radius,
        );
        ally.pos.lerp(desired, Math.min(1, dt * 2.2));
      }

      mesh.position.copy(ally.pos);
      mesh.rotation.y = -ally.angle + (ally.speed > 0 ? 0 : Math.PI);
    });
  });

  if (phase !== 'playing' || hideAiWingmen) return null;

  return (
    <group name="scout-squadmates">
      {[0, 1].map((i) => (
        <group key={i} ref={(el) => { allyRefs.current[i] = el; }}>
          {/* Compact recognizable Survey Corps ally silhouette */}
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.26, 0.22, 1.15, 8]} />
            <meshStandardMaterial color="#344736" roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.4, 0.25]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.72, 1.0, 0.08]} />
            <meshStandardMaterial color="#2C3D2E" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <sphereGeometry args={[0.22, 8, 8]} />
            <meshStandardMaterial color="#E5C8A8" roughness={0.7} />
          </mesh>
          {/* Subtle ally beacon dot so players spot their squadmates mid-air */}
          <mesh position={[0, 2.55, 0]}>
            <octahedronGeometry args={[0.22, 0]} />
            <meshBasicMaterial color="#6CC9D8" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
