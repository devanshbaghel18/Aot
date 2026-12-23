import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, useGameStore } from '../../state/gameStore';
import { liveTitans } from '../../systems/titans/titanTypes';
import { soundEngine } from '../../systems/audio/soundEngine';
import { adaptiveMusic } from '../../systems/audio/adaptiveMusic';

const EMBER_RADIUS = 58;
const EMBER_HEIGHT = 44;

function buildEmberTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,220,145,1)');
  g.addColorStop(0.45, 'rgba(255,140,60,0.65)');
  g.addColorStop(1, 'rgba(255,100,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Lightweight single-draw-call WeatherSystem + Adaptive Music driver.
 *   - Rain: slanted falling streaks (`<lineSegments>`) around player.
 *   - Embers / Ash: glowing drifting flecks (`<points>`) auto-active in Colossal Raid / Ch IV.
 *   - Capped strictly by quality preset (`CPU Safe` / `Balanced` / `GPU Realistic`).
 */
export function WeatherSystem() {
  const quality = useGameStore((s) => s.quality);
  const rainCount = quality === 'low' ? 220 : quality === 'balanced' ? 420 : 680;
  const emberCount = quality === 'low' ? 110 : quality === 'balanced' ? 220 : 340;

  const rainGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const emberGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const rainLinesRef = useRef<THREE.LineSegments>(null);
  const emberPtsRef = useRef<THREE.Points>(null);
  const rainArr = useMemo(() => new Float32Array(rainCount * 6), [rainCount]);
  const rainVel = useMemo(() => new Float32Array(rainCount), [rainCount]);
  const emberArr = useMemo(() => new Float32Array(emberCount * 3), [emberCount]);
  const emberPhase = useMemo(() => new Float32Array(emberCount), [emberCount]);
  const emberTex = useMemo(() => buildEmberTex(), []);

  useEffect(() => {
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 55;
      const rz = (Math.random() - 0.5) * 90;
      rainArr[i * 6] = rx;
      rainArr[i * 6 + 1] = ry;
      rainArr[i * 6 + 2] = rz;
      rainArr[i * 6 + 3] = rx - 0.35;
      rainArr[i * 6 + 4] = ry - 2.4;
      rainArr[i * 6 + 5] = rz;
      rainVel[i] = 36 + Math.random() * 14;
    }
    for (let i = 0; i < emberCount; i++) {
      emberArr[i * 3] = (Math.random() - 0.5) * EMBER_RADIUS * 2;
      emberArr[i * 3 + 1] = Math.random() * EMBER_HEIGHT;
      emberArr[i * 3 + 2] = (Math.random() - 0.5) * EMBER_RADIUS * 2;
      emberPhase[i] = Math.random() * Math.PI * 2;
    }
  }, [rainCount, emberCount, rainArr, rainVel, emberArr, emberPhase]);

  useEffect(() => {
    return () => {
      emberTex.dispose();
    };
  }, [emberTex]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const store = useGameStore.getState();

    // Determine effective weather mode ('auto' activates ash/embers in Colossal Raid & Ch IV!)
    const setting = store.settings.weather ?? 'auto';
    const autoEmbers =
      store.mode === 'colossal' ||
      (store.mode === 'campaign' && store.campaignChapter >= 3) ||
      store.bossActive;
    const effective = setting === 'auto' ? (autoEmbers ? 'embers' : 'clear') : setting;

    const showRain = effective === 'rain';
    const showEmbers = effective === 'embers';

    if (rainLinesRef.current) rainLinesRef.current.visible = showRain;
    if (emberPtsRef.current) emberPtsRef.current.visible = showEmbers;

    const px = playerRuntime.position.x;
    const py = playerRuntime.position.y;
    const pz = playerRuntime.position.z;

    if (showRain && rainGeoRef.current) {
      const attr = rainGeoRef.current.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < rainCount; i++) {
        let y = rainArr[i * 6 + 1] - rainVel[i] * dt;
        let x = rainArr[i * 6] - 4.5 * dt;
        let z = rainArr[i * 6 + 2];
        if (y < py - 12 || Math.abs(x - px) > 52 || Math.abs(z - pz) > 52) {
          x = px + (Math.random() - 0.5) * 90;
          y = py + 28 + Math.random() * 24;
          z = pz + (Math.random() - 0.5) * 90;
        }
        rainArr[i * 6] = x;
        rainArr[i * 6 + 1] = y;
        rainArr[i * 6 + 2] = z;
        rainArr[i * 6 + 3] = x - 0.35;
        rainArr[i * 6 + 4] = y - 2.6;
        rainArr[i * 6 + 5] = z;
      }
      attr.needsUpdate = true;
    }

    if (showEmbers && emberGeoRef.current) {
      const attr = emberGeoRef.current.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const ph = emberPhase[i];
        let x = emberArr[i * 3] + Math.sin(t * 0.9 + ph) * 1.6 * dt;
        let y = emberArr[i * 3 + 1] + (2.4 + Math.sin(ph) * 0.9) * dt;
        let z = emberArr[i * 3 + 2] + Math.cos(t * 0.7 + ph) * 1.2 * dt;
        if (
          y > py + EMBER_HEIGHT * 0.75 ||
          Math.abs(x - px) > EMBER_RADIUS ||
          Math.abs(z - pz) > EMBER_RADIUS
        ) {
          x = px + (Math.random() - 0.5) * EMBER_RADIUS * 2;
          y = Math.max(0.5, py - 10 + Math.random() * 14);
          z = pz + (Math.random() - 0.5) * EMBER_RADIUS * 2;
        }
        emberArr[i * 3] = x;
        emberArr[i * 3 + 1] = y;
        emberArr[i * 3 + 2] = z;
      }
      attr.needsUpdate = true;
    }

    // Drive original adaptive Web Audio score cleanly from live gameplay intensity
    if (!soundEngine.isMuted() && store.settings.musicEnabled !== false && store.phase === 'playing') {
      adaptiveMusic.unlock();
    }
    let nearestDist = 999;
    let chasing = false;
    for (const ti of liveTitans) {
      if (ti.state === 'dead' || ti.state === 'dying') continue;
      const d = Math.hypot(ti.position.x - px, ti.position.z - pz);
      if (d < nearestDist) nearestDist = d;
      if (ti.state === 'chase' || ti.state === 'bull_rush' || ti.state === 'boulder_throw' || ti.state === 'crystal_spikes') {
        chasing = true;
      }
    }
    const tension = Math.max(chasing ? 0.55 : 0, Math.min(1, 1 - (nearestDist - 25) / 140));
    const speedFactor = Math.min(1, Math.max(0, (playerRuntime.speed - 14) / 22));
    const assault = playerRuntime.shifterActive
      ? 1.0
      : store.bossActive
        ? Math.max(0.75, speedFactor)
        : chasing
          ? speedFactor * 0.85
          : speedFactor * 0.35;

    adaptiveMusic.update({
      active: store.phase === 'playing' && !store.paused && !store.isDead && !store.photoMode,
      enabled: !soundEngine.isMuted() && store.settings.musicEnabled !== false,
      volume: soundEngine.getVolume(),
      tension,
      assault,
      dt,
    });
  });

  return (
    <group name="weather-system">
      <lineSegments ref={rainLinesRef} visible={false} frustumCulled={false}>
        <bufferGeometry ref={rainGeoRef}>
          <bufferAttribute attach="attributes-position" args={[rainArr, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#BFD4E4" transparent opacity={0.38} depthWrite={false} />
      </lineSegments>

      <points ref={emberPtsRef} visible={false} frustumCulled={false}>
        <bufferGeometry ref={emberGeoRef}>
          <bufferAttribute attach="attributes-position" args={[emberArr, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={emberTex}
          color="#FFB866"
          size={1.65}
          sizeAttenuation
          transparent
          opacity={0.82}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
