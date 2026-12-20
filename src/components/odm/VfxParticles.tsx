import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime } from '../../state/gameStore';

const SPARK_COUNT = 56;
const STEAM_COUNT = 110; // Combined gas puffs + rising Titan steam plumes in 1 soft Billboard Points draw call!

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

const _tmpVec = new THREE.Vector3();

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
 * Generates a soft feathered billowing smoke/steam billboard sprite texture
 * (eliminates ugly faceted icosahedron polygon puffs completely!).
 */
function buildSoftSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(252, 250, 245, 0.72)');
  g.addColorStop(0.38, 'rgba(235, 233, 228, 0.45)');
  g.addColorStop(0.72, 'rgba(210, 212, 214, 0.14)');
  g.addColorStop(1, 'rgba(200, 202, 204, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 246, 205, 1)');
  g.addColorStop(0.45, 'rgba(255, 198, 108, 0.75)');
  g.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Ultra-fast soft volumetric Billboard `Points` VFX (2 draw calls total for ALL sparks, gas, & steam!).
 */
export function VfxParticles() {
  const smokeTex = useMemo(() => buildSoftSmokeTexture(), []);
  const sparkTex = useMemo(() => buildSparkTexture(), []);

  const sparkPositions = useMemo(() => new Float32Array(SPARK_COUNT * 3), []);
  const steamPositions = useMemo(() => new Float32Array(STEAM_COUNT * 3), []);

  const sparkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    return g;
  }, [sparkPositions]);

  const steamGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
    return g;
  }, [steamPositions]);

  const sparkPool = useRef<Particle[]>(makePool(SPARK_COUNT));
  const steamPool = useRef<Particle[]>(makePool(STEAM_COUNT));
  const gasSpawnAccum = useRef(0);

  useEffect(() => {
    return () => {
      smokeTex.dispose();
      sparkTex.dispose();
      sparkGeo.dispose();
      steamGeo.dispose();
    };
  }, [smokeTex, sparkTex, sparkGeo, steamGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Drain spark events
    while (playerRuntime.sparkQueue.length > 0) {
      const ev = playerRuntime.sparkQueue.shift()!;
      let spawned = 0;
      for (const p of sparkPool.current) {
        if (p.active) continue;
        p.active = true;
        p.pos.copy(ev.position);
        p.vel.copy(ev.normal).multiplyScalar(4 + Math.random() * 8);
        p.vel.x += (Math.random() - 0.5) * 10;
        p.vel.y += Math.random() * 7;
        p.vel.z += (Math.random() - 0.5) * 10;
        p.life = 0;
        p.maxLife = 0.25 + Math.random() * 0.28;
        p.scale = 1;
        spawned++;
        if (spawned >= 8) break;
      }
    }

    // 2. Drain steam bursts (Titan deaths, Colossal steam vents, cannon blasts, dust kicks)
    while (playerRuntime.steamQueue.length > 0) {
      const ev = playerRuntime.steamQueue.shift()!;
      let spawned = 0;
      for (const p of steamPool.current) {
        if (p.active) continue;
        p.active = true;
        _tmpVec.set(
          (Math.random() - 0.5) * ev.scale * 1.4,
          (Math.random() - 0.3) * ev.scale * 0.9,
          (Math.random() - 0.5) * ev.scale * 1.4,
        );
        p.pos.copy(ev.position).add(_tmpVec);
        p.vel.set(
          (Math.random() - 0.5) * 4.5,
          3.5 + Math.random() * 6.5,
          (Math.random() - 0.5) * 4.5,
        );
        p.life = 0;
        p.maxLife = 1.0 + Math.random() * 1.0;
        p.scale = ev.scale;
        spawned++;
        if (spawned >= ev.count) break;
      }
    }

    // 3. Continuous gas exhaust puffs while boosting
    if (playerRuntime.boosting) {
      gasSpawnAccum.current += dt;
      if (gasSpawnAccum.current >= 0.032) {
        gasSpawnAccum.current = 0;
        for (const p of steamPool.current) {
          if (p.active) continue;
          p.active = true;
          p.pos.copy(playerRuntime.chestPosition);
          p.vel.copy(playerRuntime.velocity).multiplyScalar(-0.2);
          p.vel.x += (Math.random() - 0.5) * 2.4;
          p.vel.y += (Math.random() - 0.5) * 1.5;
          p.vel.z += (Math.random() - 0.5) * 2.4;
          p.life = 0;
          p.maxLife = 0.42;
          p.scale = 1.2;
          break;
        }
      }
    }

    // 4. Step sparks buffer
    for (let i = 0; i < SPARK_COUNT; i++) {
      const p = sparkPool.current[i];
      if (!p.active) {
        sparkPositions[i * 3 + 1] = -9999;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        sparkPositions[i * 3 + 1] = -9999;
      } else {
        p.vel.y -= 18 * dt;
        p.pos.addScaledVector(p.vel, dt);
        sparkPositions[i * 3] = p.pos.x;
        sparkPositions[i * 3 + 1] = p.pos.y;
        sparkPositions[i * 3 + 2] = p.pos.z;
      }
    }
    (sparkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    // 5. Step soft steam buffer
    for (let i = 0; i < STEAM_COUNT; i++) {
      const p = steamPool.current[i];
      if (!p.active) {
        steamPositions[i * 3 + 1] = -9999;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        steamPositions[i * 3 + 1] = -9999;
      } else {
        p.pos.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.985);
        steamPositions[i * 3] = p.pos.x;
        steamPositions[i * 3 + 1] = p.pos.y;
        steamPositions[i * 3 + 2] = p.pos.z;
      }
    }
    (steamGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <group name="vfx-particles">
      <points geometry={sparkGeo} frustumCulled={false}>
        <pointsMaterial
          map={sparkTex}
          size={1.6}
          sizeAttenuation
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points geometry={steamGeo} frustumCulled={false}>
        <pointsMaterial
          map={smokeTex}
          size={11.5}
          sizeAttenuation
          transparent
          opacity={0.42}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
