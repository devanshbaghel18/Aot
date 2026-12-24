import { useEffect, useMemo, useRef } from 'react';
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
  autoStrikeCd: number;
  targetPos: THREE.Vector3;
}

/**
 * 2 live swinging Survey Corps AI wingmen with visible steel ODM grapple cables
 * anchored overhead so they never look frozen/floating mid-air!
 *   - [B] triggers a Buddy Action rescue or blind strike.
 *   - [G] Signal Flares issue real squad commands:
 *       * GREEN = Flanking Assault (both allies strike nearby Titans)
 *       * RED   = Alert / Rally (briefly pulls aggro & speeds orbit)
 *       * BLACK = Focus Shifter Boss (coordinated strike on active boss!)
 */
export function SquadManager() {
  const phase = useGameStore((s) => s.phase);
  const netMembers = useNetStore((s) => s.members.length);
  const inMatch = useNetStore((s) => s.inMatch);
  const hideAiWingmen = inMatch && netMembers >= 2;
  const allyRefs = useRef<Array<THREE.Group | null>>([]);
  const cableLineGeos = useMemo(() => {
    return [0, 1].map(() => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      return g;
    });
  }, []);
  const cableMat = useMemo(
    () => new THREE.LineBasicMaterial({ color: '#B8C4CC', transparent: true, opacity: 0.65 }),
    [],
  );

  useEffect(() => {
    return () => {
      cableLineGeos.forEach((g) => g.dispose());
      cableMat.dispose();
    };
  }, [cableLineGeos, cableMat]);

  const alliesRef = useRef<AllyState[]>([
    { pos: new THREE.Vector3(-24, 15, 36), angle: 0, radius: 42, heightBase: 16, speed: 0.85, strikeTimer: 0, autoStrikeCd: 2.5, targetPos: new THREE.Vector3() },
    { pos: new THREE.Vector3(28, 18, 72), angle: Math.PI, radius: 52, heightBase: 19, speed: -0.76, strikeTimer: 0, autoStrikeCd: 3.5, targetPos: new THREE.Vector3() },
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

    const activeFlare =
      playerRuntime.flareCommand && performance.now() / 1000 < playerRuntime.flareCommand.expiresAt
        ? playerRuntime.flareCommand.color
        : null;

    // Handle Buddy Action Command [B]
    if (playerRuntime.buddyCommandQueued) {
      playerRuntime.buddyCommandQueued = false;
      if (playerRuntime.buddyCooldown <= 0) {
        playerRuntime.buddyCooldown = 12.0;
        store.setBuddyCooldown(12.0);
        soundEngine.playBladeSlash();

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

    // Active ODM swinging patrol + Signal Flare command responses!
    alliesRef.current.forEach((ally, idx) => {
      const mesh = allyRefs.current[idx];
      if (!mesh) return;

      // Auto-strike support during Green (flank) or Black (focus boss) signal flares!
      if (activeFlare === 'green' || activeFlare === 'black') {
        ally.autoStrikeCd -= dt;
        if (ally.autoStrikeCd <= 0) {
          ally.autoStrikeCd = activeFlare === 'black' ? 3.2 : 3.8;
          const target = liveTitans.find((ti) => {
            if (ti.state === 'dead' || ti.state === 'dying') return false;
            if (activeFlare === 'black') {
              return (
                ti.kind === 'colossal' ||
                ti.kind === 'armored' ||
                ti.kind === 'female' ||
                ti.kind === 'warhammer' ||
                ti.kind === 'beast'
              );
            }
            return ti.position.distanceTo(playerRuntime.position) < 160;
          });
          if (target) {
            ally.strikeTimer = 0.75;
            ally.targetPos.copy(target.napeWorld);
            const dmg = activeFlare === 'black' ? 360 : 240;
            target.hp = Math.max(50, target.hp - dmg);
            triggerSparkBurst(target.napeWorld, new THREE.Vector3(0, 1, 0), activeFlare === 'black' ? '#FFE08A' : '#4AD67D');
            spawnDamagePopup(
              target.napeWorld,
              `${dmg}`,
              activeFlare === 'black' ? '#FFE08A' : '#4AD67D',
              activeFlare === 'black' ? 'BOSS FOCUS' : 'SQUAD FLANK',
            );
            soundEngine.playBladeSlash();
          }
        }
      }

      const speedBoost = activeFlare === 'red' ? 1.55 : activeFlare ? 1.28 : 1.0;
      const orbitR = activeFlare === 'red' ? 28 : ally.radius;

      if (ally.strikeTimer > 0) {
        ally.strikeTimer = Math.max(0, ally.strikeTimer - dt);
        ally.pos.lerp(ally.targetPos, Math.min(1, dt * 8.5));
      } else {
        ally.angle += ally.speed * speedBoost * dt;
        const desired = new THREE.Vector3(
          playerRuntime.position.x + Math.cos(ally.angle) * orbitR,
          Math.max(8, Math.min(26, ally.heightBase + Math.sin(t * 2.1 + idx * 2.4) * 5.5)),
          playerRuntime.position.z + Math.sin(ally.angle) * orbitR,
        );
        ally.pos.lerp(desired, Math.min(1, dt * 3.0));
      }

      mesh.position.copy(ally.pos);
      mesh.rotation.y = -ally.angle + (ally.speed > 0 ? 0 : Math.PI);
      mesh.rotation.x = -0.34; // Forward ODM flight lean

      // Update live overhead steel grapple tether so allies visibly swing (never float idle!)
      const attr = cableLineGeos[idx].getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      arr[0] = ally.pos.x;
      arr[1] = ally.pos.y + 1.1;
      arr[2] = ally.pos.z;
      const anchorX = ally.pos.x + Math.cos(ally.angle + 0.5) * 18;
      const anchorY = Math.min(48, ally.pos.y + 22);
      const anchorZ = ally.pos.z + Math.sin(ally.angle + 0.5) * 18;
      arr[3] = anchorX;
      arr[4] = anchorY;
      arr[5] = anchorZ;
      attr.needsUpdate = true;
    });
  });

  if (phase !== 'playing' || hideAiWingmen) return null;

  return (
    <group name="scout-squadmates">
      {[0, 1].map((i) => (
        <group key={i}>
          <lineSegments geometry={cableLineGeos[i]} material={cableMat} frustumCulled={false} />
          <group ref={(el) => { allyRefs.current[i] = el; }}>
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
            <mesh position={[0, 2.55, 0]}>
              <octahedronGeometry args={[0.22, 0]} />
              <meshBasicMaterial color="#6CC9D8" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
