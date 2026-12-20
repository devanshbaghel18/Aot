import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime } from '../../state/gameStore';

const SPARK_COUNT = 64;
const GAS_COUNT = 40;
const STEAM_COUNT = 72;

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

const _dummy = new THREE.Object3D();

function makePool(count: number): Particle[] {
  return Array.from({ length: count }, () => ({
    active: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    life: 0,
    maxLife: 0.4,
    scale: 1,
  }));
}

/**
 * Pooled instanced VFX system:
 * - Metallic golden spark bursts on ODM anchor impact & blade hits.
 * - Pressurized white-cyan gas exhaust puffs while boosting.
 * - Rising billowing steam plumes when Titans are wounded or slain.
 */
export function VfxParticles() {
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const gasMeshRef = useRef<THREE.InstancedMesh>(null);
  const steamMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkPool = useRef<Particle[]>(makePool(SPARK_COUNT));
  const gasPool = useRef<Particle[]>(makePool(GAS_COUNT));
  const steamPool = useRef<Particle[]>(makePool(STEAM_COUNT));
  const gasSpawnAccum = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Drain queued anchor/blade spark burst events
    while (playerRuntime.sparkQueue.length > 0) {
      const ev = playerRuntime.sparkQueue.shift()!;
      let spawned = 0;
      for (const p of sparkPool.current) {
        if (p.active) continue;
        p.active = true;
        p.pos.copy(ev.position);
        p.vel
          .copy(ev.normal)
          .multiplyScalar(4 + Math.random() * 8)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 10,
              Math.random() * 7,
              (Math.random() - 0.5) * 10,
            ),
          );
        p.life = 0;
        p.maxLife = 0.25 + Math.random() * 0.28;
        p.scale = 0.14 + Math.random() * 0.16;
        spawned++;
        if (spawned >= 10) break;
      }
    }

    // 2. Drain queued Titan steam bursts
    while (playerRuntime.steamQueue.length > 0) {
      const ev = playerRuntime.steamQueue.shift()!;
      let spawned = 0;
      for (const p of steamPool.current) {
        if (p.active) continue;
        p.active = true;
        p.pos.copy(ev.position).add(
          new THREE.Vector3(
            (Math.random() - 0.5) * ev.scale * 1.4,
            (Math.random() - 0.3) * ev.scale * 0.9,
            (Math.random() - 0.5) * ev.scale * 1.4,
          ),
        );
        p.vel.set(
          (Math.random() - 0.5) * 4.0,
          4.5 + Math.random() * 7.5,
          (Math.random() - 0.5) * 4.0,
        );
        p.life = 0;
        p.maxLife = 1.1 + Math.random() * 1.0;
        p.scale = ev.scale * (0.45 + Math.random() * 0.55);
        spawned++;
        if (spawned >= ev.count) break;
      }
    }

    // 3. Spawn continuous pressurized gas puffs when boosting
    if (playerRuntime.boosting) {
      gasSpawnAccum.current += dt;
      if (gasSpawnAccum.current >= 0.028) {
        gasSpawnAccum.current = 0;
        for (const p of gasPool.current) {
          if (p.active) continue;
          p.active = true;
          p.pos
            .copy(playerRuntime.chestPosition)
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.55,
                (Math.random() - 0.5) * 0.25,
                (Math.random() - 0.5) * 0.55,
              ),
            );
          p.vel
            .copy(playerRuntime.velocity)
            .multiplyScalar(-0.22)
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 2.5,
                (Math.random() - 0.5) * 1.5,
                (Math.random() - 0.5) * 2.5,
              ),
            );
          p.life = 0;
          p.maxLife = 0.35 + Math.random() * 0.25;
          p.scale = 0.24 + Math.random() * 0.22;
          break;
        }
      }
    }

    // 4. Step spark pool
    if (sparkMeshRef.current) {
      for (let i = 0; i < SPARK_COUNT; i++) {
        const p = sparkPool.current[i];
        if (!p.active) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          sparkMeshRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dummy.scale.set(0, 0, 0);
        } else {
          p.vel.y -= 18 * dt;
          p.pos.addScaledVector(p.vel, dt);
          const s = p.scale * (1 - p.life / p.maxLife);
          _dummy.position.copy(p.pos);
          _dummy.scale.set(s, s * 1.8, s);
          _dummy.rotation.set(p.life * 8, p.life * 5, 0);
        }
        _dummy.updateMatrix();
        sparkMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      sparkMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Step gas puff pool
    if (gasMeshRef.current) {
      for (let i = 0; i < GAS_COUNT; i++) {
        const p = gasPool.current[i];
        if (!p.active) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          gasMeshRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dummy.scale.set(0, 0, 0);
        } else {
          const prog = p.life / p.maxLife;
          p.pos.addScaledVector(p.vel, dt);
          const s = p.scale * (1 + prog * 2.2) * (1 - prog * 0.7);
          _dummy.position.copy(p.pos);
          _dummy.scale.set(s, s, s);
        }
        _dummy.updateMatrix();
        gasMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      gasMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 6. Step Titan steam plume pool
    if (steamMeshRef.current) {
      for (let i = 0; i < STEAM_COUNT; i++) {
        const p = steamPool.current[i];
        if (!p.active) {
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          steamMeshRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _dummy.scale.set(0, 0, 0);
        } else {
          const prog = p.life / p.maxLife;
          p.pos.addScaledVector(p.vel, dt);
          const s = p.scale * (0.7 + prog * 2.1) * (1 - prog * 0.65);
          _dummy.position.copy(p.pos);
          _dummy.scale.set(s, s, s);
        }
        _dummy.updateMatrix();
        steamMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      steamMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="vfx-particles">
      <instancedMesh ref={sparkMeshRef} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#F2CFA0" />
      </instancedMesh>
      <instancedMesh ref={gasMeshRef} args={[undefined, undefined, GAS_COUNT]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#DDE3E6" transparent opacity={0.42} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={steamMeshRef} args={[undefined, undefined, STEAM_COUNT]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#F2F2EE" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}
