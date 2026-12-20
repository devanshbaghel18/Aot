import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOADOUTS } from '../../config/loadouts';
import {
  applyPlayerDamage,
  playerRuntime,
  spawnDamagePopup,
  triggerSparkBurst,
  triggerSteamBurst,
  useGameStore,
  type FlareColor,
} from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { liveTitans, TITAN_SPECS } from '../../systems/titans/titanTypes';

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

const FLARE_HEX: Record<FlareColor, string> = {
  red: '#E0483E',
  green: '#4AD67D',
  black: '#262A2D',
};

let nextProjId = 1;

/**
 * Handles Signal Flares (G), Thunder Spears (V), Wall Cannonballs (E on 50m crest),
 * and Beast Titan Boulder Volleys!
 */
export function TacticalProjectiles() {
  const meshPoolRef = useRef<Array<THREE.Mesh | null>>([]);
  const plumePoolRef = useRef<Array<THREE.Mesh | null>>([]);
  const projectilesRef = useRef<ActiveProj[]>([]);
  const plumesRef = useRef<Array<{ pos: THREE.Vector3; color: string; age: number; maxAge: number; scale: number }>>([]);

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
        if (p.smokeAccum >= 0.055 && plumesRef.current.length < 44) {
          p.smokeAccum = 0;
          plumesRef.current.push({
            pos: p.pos.clone(),
            color: FLARE_HEX[p.flareColor],
            age: 0,
            maxAge: 4.2,
            scale: 1.4,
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
          continue;
        }
        alive.push(p);
        continue;
      }

      // Thunder Spear / Wall Cannonball
      if (p.kind === 'cannon') p.vel.y -= 16 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.smokeAccum += dt;
      if (p.smokeAccum >= 0.03) {
        p.smokeAccum = 0;
        triggerSteamBurst(p.pos, p.kind === 'cannon' ? 1.1 : 0.7, 1);
      }

      let exploded = p.pos.y <= 0.5;
      for (const t of liveTitans) {
        if (t.state === 'dead' || t.state === 'dying') continue;
        const dNape = p.pos.distanceTo(t.napeWorld);
        const dTorso = p.pos.distanceTo(t.torsoWorld);
        if (dNape < t.napeRadius + 3.8 || dTorso < t.height * 0.28 + 3.0) {
          exploded = true;
          break;
        }
      }

      if (exploded) {
        soundEngine.playNapeKill();
        soundEngine.playGasBurst();
        triggerSparkBurst(p.pos, new THREE.Vector3(0, 1, 0), p.kind === 'cannon' ? '#FFD08A' : '#FFAA48');
        triggerSteamBurst(p.pos, p.kind === 'cannon' ? 6.0 : 4.5, 16);
        playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 1.15);

        const blastRadius = p.kind === 'cannon' ? 28 : 18 * loadoutSpec.spearDamageMult;
        for (const t of liveTitans) {
          if (t.state === 'dead' || t.state === 'dying') continue;
          const dist = Math.min(p.pos.distanceTo(t.napeWorld), p.pos.distanceTo(t.torsoWorld));
          if (dist <= (t.kind === 'colossal' ? blastRadius + 14 : blastRadius)) {
            const baseDmg = p.kind === 'cannon' ? 1100 : Math.round(1650 * loadoutSpec.spearDamageMult);
            // Thunder Spears shatter Armored Titan's hardened plates!
            if (t.kind === 'armored' && !t.armorBroken && p.kind === 'spear') {
              t.armorBroken = true;
              spawnDamagePopup(t.torsoWorld, 'ARMOR SHATTERED!', '#FFE08A');
            }
            t.hp = Math.max(0, t.hp - baseDmg);
            spawnDamagePopup(
              t.napeWorld,
              `${baseDmg}`,
              '#FF9F38',
              p.kind === 'cannon' ? 'CANNON!' : 'THUNDER SPEAR!',
            );
            if (t.hp <= 0) {
              t.state = 'dying';
              t.stateTimer = 0;
              t.deathProgress = 0;
              store.addKill(TITAN_SPECS[t.kind].scoreValue, true);
              triggerSteamBurst(t.torsoWorld, t.height * 0.35, 14);
            } else {
              t.state = t.kind === 'colossal' ? 'exposed' : 'staggered';
              t.stateTimer = 0;
            }
          }
        }
        continue;
      }

      alive.push(p);
    }
    projectilesRef.current = alive;

    plumesRef.current = plumesRef.current.filter((pl) => {
      pl.age += dt;
      pl.pos.y += 2.2 * dt;
      return pl.age < pl.maxAge;
    });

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

    for (let i = 0; i < 44; i++) {
      const m = plumePoolRef.current[i];
      if (!m) continue;
      const pl = plumesRef.current[i];
      if (!pl) {
        m.visible = false;
      } else {
        m.visible = true;
        m.position.copy(pl.pos);
        const prog = pl.age / pl.maxAge;
        m.scale.setScalar(pl.scale * (1 + prog * 3.8));
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(pl.color);
        mat.opacity = 0.65 * (1 - prog);
      }
    }
  });

  return (
    <group name="tactical-projectiles">
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={`pr-${i}`} ref={(el) => { meshPoolRef.current[i] = el; }} visible={false}>
          <dodecahedronGeometry args={[0.55, 0]} />
          <meshBasicMaterial color="#FFD060" />
        </mesh>
      ))}
      {Array.from({ length: 44 }).map((_, i) => (
        <mesh key={`pl-${i}`} ref={(el) => { plumePoolRef.current[i] = el; }} visible={false}>
          <icosahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color="#E0483E" transparent opacity={0.6} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
