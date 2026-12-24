import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOADOUTS } from '../../config/loadouts';
import {
  applyPlayerDamage,
  playerRuntime,
  spawnDamagePopup,
  triggerDebrisBurst,
  triggerScorchMark,
  triggerSparkBurst,
  triggerSteamBurst,
  useGameStore,
  type FlareColor,
} from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { liveTitans, TITAN_SPECS } from '../../systems/titans/titanTypes';
import { netClient } from '../../systems/multiplayer/netClient';

interface ActiveProj {
  id: number;
  kind: 'flare' | 'spear' | 'cannon' | 'boulder';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  flareColor: FlareColor;
  smokeAccum: number;
}

const FLARE_RGB: Record<FlareColor, [number, number, number]> = {
  red: [0.9, 0.28, 0.24],
  green: [0.3, 0.85, 0.5],
  black: [0.16, 0.17, 0.19],
};

const FLARE_HEX: Record<FlareColor, string> = {
  red: '#E0483E',
  green: '#4AD67D',
  black: '#2A2E32',
};

const PLUME_MAX = 64;

function buildPlumeTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.42, 'rgba(240,240,240,0.48)');
  g.addColorStop(0.75, 'rgba(220,220,220,0.12)');
  g.addColorStop(1, 'rgba(220,220,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let nextProjId = 1;
const _prevPos = new THREE.Vector3();

function distPointToSegmentSq(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  px: number, py: number, pz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-6) {
    t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / abLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const cx = ax + abx * t - px;
  const cy = ay + aby * t - py;
  const cz = az + abz * t - pz;
  return cx * cx + cy * cy + cz * cz;
}

function hitsTitanSwept(
  prev: THREE.Vector3,
  cur: THREE.Vector3,
  t: (typeof liveTitans)[number],
  pad: number,
): boolean {
  // Check full vertical torso column (base to crown) so cannonballs NEVER pass cleanly through legs/body!
  const minY = t.position.y - 1;
  const maxY = t.position.y + t.height + 1;
  const hitR = Math.max(t.radius * 1.45, 3.4) + pad;
  const midY = Math.max(minY, Math.min(maxY, (prev.y + cur.y) * 0.5));
  if (distPointToSegmentSq(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z, t.position.x, midY, t.position.z) <= hitR * hitR) {
    return true;
  }
  const napeR = t.napeRadius + pad;
  if (distPointToSegmentSq(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z, t.napeWorld.x, t.napeWorld.y, t.napeWorld.z) <= napeR * napeR) {
    return true;
  }
  const torsoR = t.height * 0.28 + pad;
  if (distPointToSegmentSq(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z, t.torsoWorld.x, t.torsoWorld.y, t.torsoWorld.z) <= torsoR * torsoR) {
    return true;
  }
  return false;
}

/**
 * Handles Signal Flares (G — soft feathered billowing smoke billboard Points!),
 * Thunder Spears (V), Wall Cannonballs (E), and Beast Titan Boulder Volleys!
 */
export function TacticalProjectiles() {
  const meshPoolRef = useRef<Array<THREE.Mesh | null>>([]);
  const projectilesRef = useRef<ActiveProj[]>([]);
  const plumesRef = useRef<Array<{ pos: THREE.Vector3; rgb: [number, number, number]; age: number; maxAge: number }>>([]);

  const plumeTex = useMemo(() => buildPlumeTexture(), []);
  const plumePosArr = useMemo(() => new Float32Array(PLUME_MAX * 3), []);
  const plumeColArr = useMemo(() => new Float32Array(PLUME_MAX * 3), []);

  const plumeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(plumePosArr, 3));
    g.setAttribute('color', new THREE.BufferAttribute(plumeColArr, 3));
    return g;
  }, [plumePosArr, plumeColArr]);

  useEffect(() => {
    return () => {
      plumeTex.dispose();
      plumeGeo.dispose();
    };
  }, [plumeTex, plumeGeo]);

  useFrame((_, delta) => {
    const store = useGameStore.getState();
    if (store.photoMode || store.paused) return;
    const dt = Math.min(delta, 0.05);

    while (playerRuntime.projectileQueue.length > 0) {
      const ev = playerRuntime.projectileQueue.shift()!;
      if (ev.kind === 'flare') {
        projectilesRef.current.push({
          id: nextProjId++,
          kind: 'flare',
          pos: ev.origin.clone(),
          vel: ev.direction.clone().multiplyScalar(58).add(new THREE.Vector3(0, 32, 0)),
          age: 0,
          maxAge: 3.4,
          flareColor: ev.flareColor || 'red',
          smokeAccum: 0,
        });
      } else if (ev.kind === 'cannon') {
        projectilesRef.current.push({
          id: nextProjId++,
          kind: 'cannon',
          pos: ev.origin.clone(),
          vel: ev.direction.clone().multiplyScalar(ev.speed || 105),
          age: 0,
          maxAge: 4.0,
          flareColor: 'black',
          smokeAccum: 0,
        });
      } else if (ev.kind === 'boulder') {
        projectilesRef.current.push({
          id: nextProjId++,
          kind: 'boulder',
          pos: ev.origin.clone(),
          vel: ev.direction.clone().multiplyScalar(ev.speed || 64),
          age: 0,
          maxAge: 4.5,
          flareColor: 'black',
          smokeAccum: 0,
        });
      } else {
        projectilesRef.current.push({
          id: nextProjId++,
          kind: 'spear',
          pos: ev.origin.clone(),
          vel: ev.direction.clone().multiplyScalar(96),
          age: 0,
          maxAge: 2.2,
          flareColor: 'red',
          smokeAccum: 0,
        });
      }
    }

    const loadoutSpec = LOADOUTS[store.loadout];
    const alive: ActiveProj[] = [];

    for (const p of projectilesRef.current) {
      p.age += dt;
      if (p.age >= p.maxAge) continue;

      if (p.kind === 'flare') {
        p.vel.y -= 9.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.smokeAccum += dt;
        if (p.smokeAccum >= 0.05 && plumesRef.current.length < PLUME_MAX) {
          p.smokeAccum = 0;
          plumesRef.current.push({
            pos: p.pos.clone(),
            rgb: FLARE_RGB[p.flareColor],
            age: 0,
            maxAge: 5.5,
          });
        }
        alive.push(p);
        continue;
      }

      if (p.kind === 'boulder') {
        p.vel.y -= 18 * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.distanceTo(playerRuntime.chestPosition) < 4.5) {
          const hit = applyPlayerDamage(22, p.vel.x * 0.03, p.vel.z * 0.03, 12);
          if (hit) soundEngine.playPlayerDamage();
          triggerSteamBurst(p.pos, 2.2, 6);
          continue;
        }
        if (p.pos.y <= 0.6) {
          triggerSteamBurst(p.pos, 2.6, 5);
          triggerDebrisBurst(p.pos, 10, 12, 0.48, ['#6D645B', '#585049', '#8A8075']);
          soundEngine.playCrateImpact(0.9, p.pos);
          continue;
        }
        alive.push(p);
        continue;
      }

      _prevPos.copy(p.pos);
      if (p.kind === 'cannon') p.vel.y -= 10.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.smokeAccum += dt;
      if (p.smokeAccum >= 0.03) {
        p.smokeAccum = 0;
        triggerSteamBurst(p.pos, p.kind === 'cannon' ? 1.8 : 1.0, 1);
      }

      let exploded = p.pos.y <= 0.6;
      const hitPad = p.kind === 'cannon' ? 4.2 : 3.4;
      for (const t of liveTitans) {
        if (t.state === 'dead' || t.state === 'dying') continue;
        if (hitsTitanSwept(_prevPos, p.pos, t, hitPad)) {
          exploded = true;
          break;
        }
      }

      if (exploded) {
        soundEngine.playNapeKill();
        soundEngine.playGasBurst();
        soundEngine.playTitanStep(1.0, 2.2, p.pos);
        triggerSparkBurst(p.pos, new THREE.Vector3(0, 1, 0), p.kind === 'cannon' ? '#FFAE42' : '#FFAA48');
        triggerSteamBurst(p.pos, p.kind === 'cannon' ? 9.5 : 5.5, p.kind === 'cannon' ? 20 : 14);
        triggerScorchMark(p.pos, p.kind === 'cannon' ? 6.5 : 4.2, true);
        triggerDebrisBurst(
          p.pos,
          p.kind === 'cannon' ? 18 : 12,
          p.kind === 'cannon' ? 19 : 14,
          p.kind === 'cannon' ? 0.68 : 0.45,
          p.kind === 'cannon'
            ? ['#6B665F', '#4E4B46', '#9C7F54', '#2A2D30']
            : ['#FFE08A', '#8C6245', '#5C4430', '#A39788'],
        );
        playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, p.kind === 'cannon' ? 1.45 : 1.1);

        const blastRadius = p.kind === 'cannon' ? 36 : 20 * loadoutSpec.spearDamageMult;
        let hitCount = 0;
        let killCount = 0;
        for (const t of liveTitans) {
          if (t.state === 'dead' || t.state === 'dying') continue;
          const distColumn = Math.hypot(p.pos.x - t.position.x, p.pos.z - t.position.z);
          const distVert = Math.max(0, p.pos.y - (t.position.y + t.height), t.position.y - p.pos.y);
          const dist = Math.min(
            p.pos.distanceTo(t.napeWorld),
            p.pos.distanceTo(t.torsoWorld),
            Math.hypot(distColumn, distVert),
          );
          const effectiveR = t.kind === 'colossal' ? blastRadius + 18 : blastRadius + t.radius;
          if (dist <= effectiveR) {
            hitCount++;
            const falloff = Math.max(0.55, 1 - (dist / Math.max(effectiveR, 1)) * 0.45);
            const rawMax = p.kind === 'cannon' ? 1850 : Math.round(1650 * loadoutSpec.spearDamageMult);
            const baseDmg = Math.round(rawMax * falloff);
            if ((t.kind === 'armored' || t.kind === 'warhammer' || t.kind === 'female') && !t.armorBroken) {
              if (p.kind === 'spear' || baseDmg >= 1450) {
                t.armorBroken = true;
                if (netClient.isCoopActive()) {
                  netClient.sendCombat({ kind: 'armor_break', titanId: t.id });
                }
                spawnDamagePopup(
                  t.torsoWorld,
                  t.kind === 'armored' ? 'ARMOR SHATTERED!' : 'CRYSTAL SHATTERED!',
                  t.kind === 'armored' ? '#FFE08A' : '#B8ECFF',
                );
              }
            }
            t.hp = Math.max(0, t.hp - baseDmg);
            t.regenCooldown = 4.2;
            spawnDamagePopup(
              t.napeWorld,
              `${baseDmg}`,
              p.kind === 'cannon' ? '#FFD06A' : '#FF9F38',
              p.kind === 'cannon' ? 'CANNON BLAST!' : 'THUNDER SPEAR!',
            );
            if (t.hp <= 0) {
              killCount++;
              t.state = 'dying';
              t.stateTimer = 0;
              t.deathProgress = 0;
              store.addKill(TITAN_SPECS[t.kind].scoreValue, true);
              triggerSteamBurst(t.torsoWorld, t.height * 0.42, 16);
            } else {
              t.state = t.kind === 'colossal' ? 'exposed' : 'staggered';
              t.stateTimer = 0;
            }
          }
        }
        if (p.kind === 'cannon' && hitCount > 0) {
          playerRuntime.killFlash = killCount > 0 ? 0.9 : 0.4;
          spawnDamagePopup(
            playerRuntime.chestPosition.clone().add(new THREE.Vector3(0, 2.2, 0)),
            killCount > 0 ? `CANNON KILL ×${killCount}!` : `CANNON HIT ×${hitCount}`,
            '#FFE08A',
          );
        }
        continue;
      }

      alive.push(p);
    }
    projectilesRef.current = alive;

    // Update soft feathered flare smoke plume buffer (1 draw call!)
    plumesRef.current = plumesRef.current.filter((pl) => {
      pl.age += dt;
      pl.pos.y += 2.2 * dt;
      pl.pos.x += 0.6 * dt;
      return pl.age < pl.maxAge;
    });

    for (let i = 0; i < PLUME_MAX; i++) {
      const pl = plumesRef.current[i];
      if (!pl) {
        plumePosArr[i * 3 + 1] = -9999;
      } else {
        const fade = 1 - pl.age / pl.maxAge;
        plumePosArr[i * 3] = pl.pos.x;
        plumePosArr[i * 3 + 1] = pl.pos.y;
        plumePosArr[i * 3 + 2] = pl.pos.z;
        plumeColArr[i * 3] = pl.rgb[0] * fade + 0.15 * (1 - fade);
        plumeColArr[i * 3 + 1] = pl.rgb[1] * fade + 0.15 * (1 - fade);
        plumeColArr[i * 3 + 2] = pl.rgb[2] * fade + 0.15 * (1 - fade);
      }
    }
    (plumeGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (plumeGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

    for (let i = 0; i < 16; i++) {
      const m = meshPoolRef.current[i];
      if (!m) continue;
      const p = projectilesRef.current[i];
      if (!p) {
        m.visible = false;
      } else {
        m.visible = true;
        m.position.copy(p.pos);
        const s = p.kind === 'boulder' ? 2.6 : p.kind === 'cannon' ? 1.5 : 1.0;
        m.scale.setScalar(s);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(
          p.kind === 'boulder'
            ? '#6D645B'
            : p.kind === 'cannon'
              ? '#2A2D30'
              : p.kind === 'spear'
                ? '#FFD060'
                : FLARE_HEX[p.flareColor],
        );
      }
    }
  });

  return (
    <group name="tactical-projectiles">
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={`pr-${i}`} ref={(el) => { meshPoolRef.current[i] = el; }} visible={false}>
          <sphereGeometry args={[0.55, 8, 8]} />
          <meshBasicMaterial color="#FFD060" />
        </mesh>
      ))}
      <points geometry={plumeGeo} frustumCulled={false}>
        <pointsMaterial
          map={plumeTex}
          vertexColors
          size={18}
          sizeAttenuation
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
