import { lazy, Suspense, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { PHYSICS_CONFIG } from '../config/gameConfig';
import { detectDefaultQuality, QUALITY_PRESETS } from '../config/qualityConfig';
import { resetInputState, useGameStore } from '../state/gameStore';
import { soundEngine } from '../systems/audio/soundEngine';
import { Atmosphere } from '../components/world/Atmosphere';
import { WeatherSystem } from '../components/world/WeatherSystem';
import { WalledCity } from '../components/world/WalledCity';
import { CityDetails } from '../components/world/CityDetails';
import { WallTitans } from '../components/world/WallTitans';
import { TitanManager } from '../components/titans/TitanManager';
import { TelemetryCollector } from '../components/world/TelemetryCollector';
import { PlayerController } from '../components/controller/PlayerController';
import { ThirdPersonCamera } from '../components/camera/ThirdPersonCamera';
import { GrappleCables } from '../components/odm/GrappleCables';
import { VfxParticles } from '../components/odm/VfxParticles';
import { DebrisPool } from '../components/odm/DebrisPool';
import { BattleDamage } from '../components/world/BattleDamage';
import { TacticalProjectiles } from '../components/odm/TacticalProjectiles';
import { SquadManager } from '../components/squad/SquadManager';
import { RemotePlayers } from '../components/squad/RemotePlayers';
import { ScoutHorse } from '../components/world/ScoutHorse';
import { StableBarn } from '../components/world/StableBarn';
import { AerialRingCourse } from '../components/world/AerialRingCourse';
import { WorldInteractiveProps } from '../components/world/WorldInteractiveProps';
import { AttackTitanRig } from '../components/character/AttackTitanRig';
import { useInputController } from '../systems/input/useInputController';
import { useGamepad } from '../systems/input/useGamepad';

const GpuPostProcessing = lazy(() => import('../components/world/GpuPostProcessing'));
const GpuHdriEnvironment = lazy(() => import('../components/world/GpuHdriEnvironment'));

function SceneContent() {
  const quality = useGameStore((s) => s.quality);
  const qCfg = QUALITY_PRESETS[quality];
  return (
    <>
      <Atmosphere />
      <WeatherSystem />
      {qCfg.useHdri && (
        <Suspense fallback={null}>
          <GpuHdriEnvironment />
        </Suspense>
      )}
      <Physics gravity={[0, PHYSICS_CONFIG.gravity, 0]} timeStep="vary">
        <WalledCity />
        <StableBarn />
        <WorldInteractiveProps />
        <PlayerController />
        <ThirdPersonCamera />
        <TelemetryCollector />
      </Physics>
      <CityDetails />
      <WallTitans />
      <TitanManager />
      <GrappleCables />
      <VfxParticles />
      <DebrisPool />
      <BattleDamage />
      <TacticalProjectiles />
      <SquadManager />
      <RemotePlayers />
      <ScoutHorse />
      <AttackTitanRig />
      <AerialRingCourse />
      {qCfg.postProcessing && (
        <Suspense fallback={null}>
          <GpuPostProcessing />
        </Suspense>
      )}
    </>
  );
}

export function GameScene() {
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const quality = useGameStore((s) => s.quality);
  const qCfg = QUALITY_PRESETS[quality];
  useInputController(canvasEl);
  useGamepad();

  // Suspend input & audio cleanly when browser tab loses visibility
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        resetInputState();
        soundEngine.updateLoop({
          speed: 0,
          grounded: true,
          horizontalSpeed: 0,
          boosting: false,
          tension: 0,
          active: false,
          dt: 0,
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // WebGL context loss / restoration handling
  useEffect(() => {
    if (!canvasEl) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', onLost);
    canvasEl.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvasEl.removeEventListener('webglcontextlost', onLost);
      canvasEl.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [canvasEl]);

  const initialQuality = detectDefaultQuality();
  const isLowStart = initialQuality === 'low';

  return (
    <div className="fixed inset-0 w-full h-full">
      <Canvas
        shadows={qCfg.shadows ? 'percentage' : false}
        dpr={qCfg.dpr}
        camera={{ fov: 50, near: 0.25, far: isLowStart ? 1900 : 2400, position: [-20, 92, -195] }}
        gl={{
          antialias: !isLowStart,
          powerPreference: isLowStart ? 'default' : 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
        onCreated={({ gl }) => {
          setCanvasEl(gl.domElement);
          requestAnimationFrame(() => setInitializing(false));
        }}
      >
        <Suspense fallback={null}>
          <SceneContent />
        </Suspense>
      </Canvas>

      {/* Lightweight opaque initialization overlay */}
      {initializing && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#14100D] text-[#FBF4E4] font-mono">
          <div className="w-8 h-8 border-2 border-[#B08F4F]/30 border-t-[#B08F4F] rounded-full animate-spin mb-4" />
          <p className="text-[11px] tracking-[0.28em] uppercase text-[#B08F4F]">
            Initializing Walled City & Physics
          </p>
        </div>
      )}

      {/* Graceful WebGL context-loss recovery */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F1316]/95 text-[#E8DFCA] p-6 text-center font-mono">
          <h2 className="font-display text-2xl text-[#B08F4F] mb-2">GRAPHICS CONTEXT LOST</h2>
          <p className="text-xs text-[#E8DFCA]/70 mb-5 max-w-sm">
            The browser suspended the WebGL context. Click below to restore the 3D scene.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2 border border-[#B08F4F] text-xs tracking-[0.2em] uppercase hover:bg-[#B08F4F] hover:text-[#0F1316]"
          >
            Restore World
          </button>
        </div>
      )}
    </div>
  );
}
