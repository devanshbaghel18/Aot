import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, triggerSteamBurst, useGameStore } from '../../state/gameStore';
import { liveHorses, type PersistentHorse } from '../../systems/horses/horseTypes';
import { netClient, netRuntime, useNetStore } from '../../systems/multiplayer/netClient';

function SculptedHorseMesh({ horse }: { horse: PersistentHorse }) {
  const rootRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const legRefs = useRef<Array<THREE.Group | null>>([]);
  const tailRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef(horse.id * 1.4);
  const dustAccum = useRef(0);

  const coatMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: horse.coat, roughness: 0.78, metalness: 0.04 }),
    [horse.coat],
  );
  const legMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: horse.legs, roughness: 0.84 }),
    [horse.legs],
  );
  const maneMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: horse.mane, roughness: 0.94 }),
    [horse.mane],
  );

  useFrame(({ clock }, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const dt = Math.min(delta, 0.05);

    if (!horse.alive) {
      root.visible = false;
      horse.respawnTimer -= dt;
      if (horse.respawnTimer <= 0) {
        horse.position.copy(horse.homePos);
        horse.yaw = horse.homeYaw;
        horse.hp = horse.maxHp;
        horse.alive = true;
        horse.mounted = false;
        horse.hitFlash = 0;
        triggerSteamBurst(horse.homePos, 1.4, 4);
      }
      return;
    }

    root.visible = true;
    horse.damageCooldown = Math.max(0, horse.damageCooldown - dt);
    horse.hitFlash = Math.max(0, horse.hitFlash - dt * 3.5);
    coatMat.emissive.set(horse.hitFlash > 0.05 ? '#7A1A14' : '#000000');
    coatMat.emissiveIntensity = horse.hitFlash * 0.85;

    if (horse.mounted && !playerRuntime.shifterActive) {
      horse.position.set(playerRuntime.position.x, Math.max(0, playerRuntime.position.y - 0.9), playerRuntime.position.z);
      horse.yaw = playerRuntime.characterYaw;
    }

    root.position.copy(horse.position);
    root.rotation.y = horse.yaw;

    const moving = horse.mounted ? playerRuntime.horizontalSpeed : 0;
    const t = clock.getElapsedTime();

    if (moving > 0.8) {
      phaseRef.current += dt * (4.5 + moving * 0.58);
      const amp = Math.min(0.88, moving * 0.042);
      const offsets = [0, Math.PI, Math.PI * 0.8, Math.PI * 1.8];
      legRefs.current.forEach((leg, i) => {
        if (leg) leg.rotation.x = Math.sin(phaseRef.current + offsets[i]) * amp;
      });
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = 0.08 + Math.sin(phaseRef.current * 2) * 0.07;
      }
      if (tailRef.current) {
        tailRef.current.rotation.x = 0.55 + Math.sin(phaseRef.current * 0.9) * 0.22;
      }
      if (moving > 11 && !useGameStore.getState().photoMode) {
        dustAccum.current += dt;
        if (dustAccum.current >= 0.08) {
          dustAccum.current = 0;
          triggerSteamBurst(new THREE.Vector3(horse.position.x, 0.28, horse.position.z), 0.58, 1);
        }
      }
    } else {
      // Calm parked idle stance: legs straight, subtle breathing head-nod & tail swish!
      legRefs.current.forEach((leg) => {
        if (leg) leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, 0, Math.min(1, dt * 8));
      });
      if (headGroupRef.current) {
        headGroupRef.current.rotation.x = 0.28 + Math.sin(t * 1.2 + horse.id * 2.1) * 0.08;
      }
      if (tailRef.current) {
        tailRef.current.rotation.z = Math.sin(t * 1.8 + horse.id) * 0.14;
        tailRef.current.rotation.x = 0.28;
      }
    }
  });

  return (
    <group ref={rootRef} name={`horse-${horse.id}`}>
      {/* Sculpted organic barrel torso (chest + midsection + hindquarters) */}
      <mesh position={[0, 1.22, -0.02]} rotation={[Math.PI / 2, 0, 0]} material={coatMat} castShadow receiveShadow>
        <capsuleGeometry args={[0.38, 1.28, 7, 12]} />
      </mesh>
      <mesh position={[0, 1.24, -0.58]} scale={[1.02, 1.08, 1.08]} material={coatMat} castShadow>
        <sphereGeometry args={[0.41, 10, 8]} />
      </mesh>
      <mesh position={[0, 1.26, 0.58]} scale={[1.05, 1.04, 1.12]} material={coatMat} castShadow>
        <sphereGeometry args={[0.42, 10, 8]} />
      </mesh>

      {/* Olive Survey Corps Saddle Blanket + Sculpted Leather Saddle */}
      <mesh position={[0, 1.38, -0.02]} scale={[1.06, 0.62, 1.02]} castShadow>
        <cylinderGeometry args={[0.41, 0.44, 0.88, 10, 1, false, Math.PI * 0.5, Math.PI]} />
        <meshStandardMaterial color="#2D3E30" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.62, -0.04]} scale={[0.92, 0.42, 1.0]} castShadow>
        <boxGeometry args={[0.56, 0.28, 0.72]} />
        <meshStandardMaterial color="#3B2618" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.72, 0.28]}>
        <boxGeometry args={[0.48, 0.2, 0.14]} />
        <meshStandardMaterial color="#321F13" roughness={0.78} />
      </mesh>

      {/* Arched Tapered Neck, Head, Ears & Mane */}
      <group ref={headGroupRef} position={[0, 1.48, -0.78]}>
        <mesh position={[0, 0.36, -0.22]} rotation={[0.58, 0, 0]} material={coatMat} castShadow>
          <capsuleGeometry args={[0.21, 0.68, 6, 10]} />
        </mesh>
        {/* Mane crest */}
        <mesh position={[0, 0.44, -0.06]} rotation={[0.58, 0, 0]} material={maneMat}>
          <boxGeometry args={[0.08, 0.78, 0.18]} />
        </mesh>
        {/* Contoured skull & muzzle */}
        <group position={[0, 0.74, -0.52]} rotation={[0.52, 0, 0]}>
          <mesh material={coatMat} castShadow>
            <capsuleGeometry args={[0.17, 0.42, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.24, 0.04]} material={legMat}>
            <sphereGeometry args={[0.125, 8, 7]} />
          </mesh>
          {/* Pointed ears */}
          {[-0.1, 0.1].map((ex, ei) => (
            <mesh key={ei} position={[ex, 0.24, -0.08]} rotation={[-0.2, 0, ex > 0 ? -0.2 : 0.2]} material={coatMat}>
              <coneGeometry args={[0.052, 0.18, 6]} />
            </mesh>
          ))}
          {/* Dark leather bridle eyes */}
          {[-0.13, 0.13].map((ex, ei) => (
            <mesh key={ei} position={[ex, 0.05, 0.09]}>
              <sphereGeometry args={[0.032, 6, 6]} />
              <meshStandardMaterial color="#14100D" roughness={0.25} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Flowing tapered horse tail */}
      <mesh ref={tailRef} position={[0, 1.18, 1.02]} rotation={[0.3, 0, 0]} material={maneMat} castShadow>
        <coneGeometry args={[0.12, 0.96, 7]} />
      </mesh>

      {/* 4 Articulated Legs with hooves */}
      {[
        [-0.24, 0.98, -0.66],
        [0.24, 0.98, -0.66],
        [-0.24, 0.98, 0.64],
        [0.24, 0.98, 0.64],
      ].map(([lx, ly, lz], i) => (
        <group
          key={i}
          ref={(el) => { legRefs.current[i] = el; }}
          position={[lx, ly, lz]}
        >
          <mesh position={[0, -0.26, 0]} material={coatMat} castShadow>
            <capsuleGeometry args={[0.092, 0.38, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.68, 0]} material={legMat} castShadow>
            <capsuleGeometry args={[0.068, 0.36, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.92, -0.02]}>
            <cylinderGeometry args={[0.072, 0.088, 0.12, 8]} />
            <meshStandardMaterial color="#1C1714" roughness={0.68} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Renders all 3 persistent Survey Corps horses parked at the Stable Barn or left anywhere in the city!
 * Syncs positions, riders, and HP across Co-Op teammates (~5 Hz).
 */
export function ScoutHorse() {
  const sendAccum = useRef(0);

  useFrame((_, delta) => {
    if (!netClient.isCoopActive()) return;
    const dt = Math.min(delta, 0.1);

    // Apply incoming horse updates from teammates/host (never overwrite our own mounted horse!)
    while (netRuntime.horseQueue.length > 0) {
      const snap = netRuntime.horseQueue.shift()!;
      const h = liveHorses.find((x) => x.id === snap.id);
      if (!h || h.mounted) continue;
      h.position.set(snap.x, snap.y, snap.z);
      h.yaw = snap.yaw;
      h.hp = snap.hp;
      h.alive = snap.al;
    }

    sendAccum.current += dt;
    if (sendAccum.current < 0.2) return; // ~5 Hz lightweight horse sync
    sendAccum.current = 0;

    const isHost = useNetStore.getState().isHost;
    const list = liveHorses
      .filter((h) => isHost || h.mounted)
      .map((h) => ({
        id: h.id,
        x: Number(h.position.x.toFixed(1)),
        y: Number(h.position.y.toFixed(1)),
        z: Number(h.position.z.toFixed(1)),
        yaw: Number(h.yaw.toFixed(2)),
        hp: Math.round(h.hp),
        al: h.alive,
        mt: h.mounted,
      }));
    if (list.length > 0) {
      netClient.sendHorses(list);
    }
  });

  return (
    <group name="persistent-horses">
      {liveHorses.map((horse) => (
        <SculptedHorseMesh key={horse.id} horse={horse} />
      ))}
    </group>
  );
}
