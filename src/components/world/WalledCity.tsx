import { useEffect, useMemo, useRef } from 'react';
import { ConvexHullCollider, CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CITY_LAYOUT, type SupplyStationDef } from '../../data/cityLayout';
import { WORLD_CONFIG } from '../../config/gameConfig';
import { QUALITY_PRESETS } from '../../config/qualityConfig';
import { useGameStore } from '../../state/gameStore';
import { CanalWater } from './CanalWater';
import { createCityMaterials } from './CityMaterials';
import { loadRealPbrSet } from './RealPbrMaterials';

/**
 * Unit gable prism geometry (width=1, height=1, depth=1, base at y=0)
 * shared across ALL roofs via InstancedMesh scaling — 2 draw calls instead of ~120!
 */
function createUnitGableRoofGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0, 1);
  shape.lineTo(0.5, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

function DepotSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1E2A2E';
  ctx.fillRect(0, 0, 768, 160);
  ctx.strokeStyle = '#6CC9D8';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 752, 144);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F2F9FA';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('SUPPLY DEPOT HQ', 384, 76);
  ctx.fillStyle = '#8CE2F2';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('[E] REFILL GAS · BLADES · HEALTH', 384, 126);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function HQDepotBadge({ x, z, depth }: { x: number; z: number; depth: number }) {
  const tex = useMemo(() => DepotSignTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group position={[x, 0, z + depth * 0.5]}>
      <mesh position={[0, 11.2, 1.38]}>
        <planeGeometry args={[12.5, 2.6]} />
        <meshStandardMaterial
          map={tex}
          emissive="#FFFFFF"
          emissiveMap={tex}
          emissiveIntensity={0.28}
          roughness={0.45}
        />
      </mesh>
      <mesh position={[0, 4.1, 0.28]}>
        <boxGeometry args={[8.2, 8.2, 0.6]} />
        <meshStandardMaterial color="#1F2426" roughness={0.9} />
      </mesh>
      {[-5.2, 5.2].map((sx) => (
        <mesh key={sx} position={[sx, 5.2, 1.9]}>
          <sphereGeometry args={[0.32, 8, 8]} />
          <meshStandardMaterial color="#CFF5FC" emissive="#5CC8D7" emissiveIntensity={1.6} />
        </mesh>
      ))}
    </group>
  );
}

function SupplyStationPad({ station }: { station: SupplyStationDef }) {
  return (
    <group position={[station.x, station.y, station.z]} name={station.id}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[station.radius - 1.2, station.radius - 0.35, 32]} />
        <meshBasicMaterial color="#5CC8D7" transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <circleGeometry args={[station.radius - 1.2, 32]} />
        <meshBasicMaterial color="#183840" transparent opacity={0.32} />
      </mesh>
      <mesh position={[-1.4, 0.7, -1.2]} receiveShadow>
        <boxGeometry args={[1.8, 1.4, 1.3]} />
        <meshStandardMaterial color="#3A4A44" roughness={0.78} />
      </mesh>
      <mesh position={[1.3, 0.55, -1.1]} receiveShadow>
        <boxGeometry args={[1.5, 1.1, 1.1]} />
        <meshStandardMaterial color="#4A3C2A" roughness={0.82} />
      </mesh>
      <mesh position={[0, 14, 0]}>
        <cylinderGeometry args={[0.14, 0.65, 28, 8, 1, true]} />
        <meshBasicMaterial color="#6CC9D8" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 2.4, -1.2]}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshBasicMaterial color="#8CE2F2" />
      </mesh>
    </group>
  );
}

const _dummy = new THREE.Object3D();

/**
 * Instanced & compound-collider Walled City:
 * Slashes static draw calls from ~1,500+ down to ~35-55 draw calls
 * while preserving 100% of the visual architecture and exact Rapier physics!
 */
export function WalledCity() {
  const quality = useGameStore((s) => s.quality);
  const useRealPbr = QUALITY_PRESETS[quality].useRealPbr;
  const materials = useMemo(() => createCityMaterials(quality === 'low'), [quality]);
  const unitGableGeo = useMemo(() => createUnitGableRoofGeometry(), []);

  // Lazy-load real CC0 Poly Haven 1K PBR sets strictly in GPU Realistic Mode (zero cost in CPU Safe!)
  useEffect(() => {
    if (useRealPbr) {
      void loadRealPbrSet(materials);
    }
  }, [materials, useRealPbr]);

  useEffect(() => {
    return () => {
      materials.dispose();
      unitGableGeo.dispose();
    };
  }, [materials, unitGableGeo]);

  // Pre-bucket buildings by wall material (plaster 0..3 & stoneTower) and roof material
  const buckets = useMemo(() => {
    const plasterGroups: Array<typeof CITY_LAYOUT.buildings> = [[], [], [], []];
    const stoneBuildings: typeof CITY_LAYOUT.buildings = [];
    const terracottaRoofs: typeof CITY_LAYOUT.buildings = [];
    const slateRoofs: typeof CITY_LAYOUT.buildings = [];
    const chimneys: typeof CITY_LAYOUT.buildings = [];
    let hqBuilding = CITY_LAYOUT.buildings[0];

    for (const b of CITY_LAYOUT.buildings) {
      if (b.kind === 'hqDepot') hqBuilding = b;
      if (b.kind === 'hqDepot' || b.kind === 'tower') stoneBuildings.push(b);
      else plasterGroups[b.plasterIndex % 4].push(b);

      if (!b.platformTop) {
        if (b.style === 'terracotta') terracottaRoofs.push(b);
        else slateRoofs.push(b);
        if (b.hasChimney) chimneys.push(b);
      }
    }
    const solidWalls = CITY_LAYOUT.wallSegments.filter((s) => !s.openArch);
    const archWalls = CITY_LAYOUT.wallSegments.filter((s) => s.openArch);
    return { plasterGroups, stoneBuildings, terracottaRoofs, slateRoofs, chimneys, hqBuilding, solidWalls, archWalls };
  }, []);

  const mountainSpecs = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + 0.1;
      const dist = 1040 + (i % 3) * 75;
      const sy = 88 + (i % 5) * 24;
      items.push({
        x: Math.sin(a) * dist,
        y: sy * 0.2 - 22,
        z: Math.cos(a) * dist,
        sx: 240 + (i % 4) * 58,
        sy,
        sz: 165 + (i % 3) * 44,
        rot: a + Math.PI / 2,
      });
    }
    return items;
  }, []);

  const plasterRefs = useRef<Array<THREE.InstancedMesh | null>>([]);
  const stoneBldgRef = useRef<THREE.InstancedMesh>(null);
  const plinthRef = useRef<THREE.InstancedMesh>(null);
  const corniceRef = useRef<THREE.InstancedMesh>(null);
  const terraRoofRef = useRef<THREE.InstancedMesh>(null);
  const slateRoofRef = useRef<THREE.InstancedMesh>(null);
  const chimneyRef = useRef<THREE.InstancedMesh>(null);
  const cannonBaseRef = useRef<THREE.InstancedMesh>(null);
  const cannonBarrelRef = useRef<THREE.InstancedMesh>(null);
  const giantTrunkRef = useRef<THREE.InstancedMesh>(null);
  const giantCanopyRef = useRef<THREE.InstancedMesh>(null);
  const giantCanopyTopRef = useRef<THREE.InstancedMesh>(null);
  const bastionBodyRef = useRef<THREE.InstancedMesh>(null);
  const bastionRoofRef = useRef<THREE.InstancedMesh>(null);
  const mountainRef = useRef<THREE.InstancedMesh>(null);
  const wallBodyRef = useRef<THREE.InstancedMesh>(null);
  const wallCapRef = useRef<THREE.InstancedMesh>(null);
  const wingWallRef = useRef<THREE.InstancedMesh>(null);
  const wingCapRef = useRef<THREE.InstancedMesh>(null);

  // Sweeping East–West Main Wall horizon wings anchored tangent to the circular flanks (|x|=246, z=110)
  // extending visibly out to ±1000m across both horizons (authentic Shiganshina / Wall Maria silhouette!)
  const mainWallWings = useMemo(() => {
    const wings: Array<{ x: number; z: number; width: number; height: number; depth: number; rotY: number }> = [];
    const segLen = 96;
    const steps = 8; // 8 * 96m = 768m each side (reaches ±1014m horizon!)
    const startX = 244;
    const startZ = 112;
    for (const side of [-1, 1]) {
      for (let s = 0; s < steps; s++) {
        const dist = startX + (s + 0.5) * segLen;
        // Subtle sweeping curve framing the Titan plain & distant mountain skyline
        const z = startZ + Math.pow(s / steps, 1.55) * 68;
        const nextZ = startZ + Math.pow((s + 1) / steps, 1.55) * 68;
        const rotY = side * Math.atan2(-(nextZ - z), segLen);
        wings.push({
          x: side * dist,
          z,
          width: segLen + 8,
          height: WORLD_CONFIG.wallHeight,
          depth: WORLD_CONFIG.wallThickness + 2,
          rotY,
        });
      }
    }
    return wings;
  }, []);

  useEffect(() => {
    // 1. Building bodies
    buckets.plasterGroups.forEach((group, gIdx) => {
      const mesh = plasterRefs.current[gIdx];
      if (!mesh) return;
      group.forEach((b, i) => {
        _dummy.position.set(b.x, b.height * 0.5, b.z);
        _dummy.rotation.set(0, b.rotationY, 0);
        _dummy.scale.set(b.width, b.height, b.depth);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });

    if (stoneBldgRef.current) {
      buckets.stoneBuildings.forEach((b, i) => {
        _dummy.position.set(b.x, b.height * 0.5, b.z);
        _dummy.rotation.set(0, b.rotationY, 0);
        _dummy.scale.set(b.width, b.height, b.depth);
        _dummy.updateMatrix();
        stoneBldgRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      stoneBldgRef.current.instanceMatrix.needsUpdate = true;
    }

    // 2. Plinths & Upper Cornices (all buildings in 2 draw calls!)
    if (plinthRef.current && corniceRef.current) {
      CITY_LAYOUT.buildings.forEach((b, i) => {
        _dummy.position.set(b.x, 1.3, b.z);
        _dummy.rotation.set(0, b.rotationY, 0);
        _dummy.scale.set(b.width + 0.45, 2.6, b.depth + 0.45);
        _dummy.updateMatrix();
        plinthRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(b.x, b.height - 0.35, b.z);
        _dummy.scale.set(b.width + 0.85, 0.85, b.depth + 0.85);
        _dummy.updateMatrix();
        corniceRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      plinthRef.current.instanceMatrix.needsUpdate = true;
      corniceRef.current.instanceMatrix.needsUpdate = true;
    }

    // 3. Gabled Roofs (2 instanced calls!)
    if (terraRoofRef.current) {
      buckets.terracottaRoofs.forEach((b, i) => {
        _dummy.position.set(b.x, b.height, b.z);
        _dummy.rotation.set(0, b.rotationY, 0);
        _dummy.scale.set(b.width + 1.3, b.roofHeight, b.depth + 1.1);
        _dummy.updateMatrix();
        terraRoofRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      terraRoofRef.current.instanceMatrix.needsUpdate = true;
    }
    if (slateRoofRef.current) {
      buckets.slateRoofs.forEach((b, i) => {
        _dummy.position.set(b.x, b.height, b.z);
        _dummy.rotation.set(0, b.rotationY, 0);
        _dummy.scale.set(b.width + 1.3, b.roofHeight, b.depth + 1.1);
        _dummy.updateMatrix();
        slateRoofRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      slateRoofRef.current.instanceMatrix.needsUpdate = true;
    }

    // 4. Chimneys
    if (chimneyRef.current) {
      buckets.chimneys.forEach((b, i) => {
        const lx = b.chimneyOffset;
        const lz = -b.depth * 0.2;
        const wx = b.x + lx * Math.cos(b.rotationY) + lz * Math.sin(b.rotationY);
        const wz = b.z - lx * Math.sin(b.rotationY) + lz * Math.cos(b.rotationY);
        _dummy.position.set(wx, b.height + b.roofHeight * 0.72, wz);
        _dummy.rotation.set(0, b.rotationY, 0);
        _dummy.scale.set(1.25, 4.2, 1.25);
        _dummy.updateMatrix();
        chimneyRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      chimneyRef.current.instanceMatrix.needsUpdate = true;
    }

    // 5. Wall-top Cannons
    if (cannonBaseRef.current && cannonBarrelRef.current) {
      CITY_LAYOUT.cannons.forEach((cn, i) => {
        _dummy.position.set(cn.x, cn.y + 0.45, cn.z);
        _dummy.rotation.set(0, cn.rotationY, 0);
        _dummy.scale.set(2.6, 0.7, 3.0);
        _dummy.updateMatrix();
        cannonBaseRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(cn.x + Math.sin(cn.rotationY) * 1.2, cn.y + 1.25, cn.z + Math.cos(cn.rotationY) * 1.2);
        _dummy.rotation.set(Math.PI / 2 - 0.14, cn.rotationY, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        cannonBarrelRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      cannonBaseRef.current.instanceMatrix.needsUpdate = true;
      cannonBarrelRef.current.instanceMatrix.needsUpdate = true;
    }

    // 6. Forest of Giant Trees (3 instanced calls instead of ~180!)
    if (giantTrunkRef.current && giantCanopyRef.current && giantCanopyTopRef.current) {
      CITY_LAYOUT.giantTrees.forEach((gt, i) => {
        _dummy.position.set(gt.x, gt.height * 0.5, gt.z);
        _dummy.rotation.set(0, i * 0.5, 0);
        _dummy.scale.set(gt.radius, gt.height, gt.radius);
        _dummy.updateMatrix();
        giantTrunkRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(gt.x, gt.height - 2, gt.z);
        _dummy.rotation.set(0, i * 0.7, 0);
        _dummy.scale.set(gt.canopyRadius * 1.15, gt.canopyRadius * 0.72, gt.canopyRadius * 1.15);
        _dummy.updateMatrix();
        giantCanopyRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(gt.x + gt.canopyRadius * 0.45, gt.height + 5, gt.z - gt.canopyRadius * 0.3);
        _dummy.scale.set(gt.canopyRadius * 0.72, gt.canopyRadius * 0.55, gt.canopyRadius * 0.72);
        _dummy.updateMatrix();
        giantCanopyTopRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      giantTrunkRef.current.instanceMatrix.needsUpdate = true;
      giantCanopyRef.current.instanceMatrix.needsUpdate = true;
      giantCanopyTopRef.current.instanceMatrix.needsUpdate = true;
    }

    // 7. Bastion Watchtowers
    if (bastionBodyRef.current && bastionRoofRef.current) {
      CITY_LAYOUT.bastions.forEach((bt, i) => {
        _dummy.position.set(bt.x, bt.height * 0.5, bt.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(bt.radius, bt.height, bt.radius);
        _dummy.updateMatrix();
        bastionBodyRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(bt.x, bt.height + 7.2, bt.z);
        _dummy.scale.set(bt.radius + 1.1, 12, bt.radius + 1.1);
        _dummy.updateMatrix();
        bastionRoofRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      bastionBodyRef.current.instanceMatrix.needsUpdate = true;
      bastionRoofRef.current.instanceMatrix.needsUpdate = true;
    }

    // 8. Distant horizon mountains (1 draw call, detail=0!)
    if (mountainRef.current) {
      mountainSpecs.forEach((m, i) => {
        _dummy.position.set(m.x, m.y, m.z);
        _dummy.rotation.set(0, m.rot, 0);
        _dummy.scale.set(m.sx, m.sy, m.sz);
        _dummy.updateMatrix();
        mountainRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      mountainRef.current.instanceMatrix.needsUpdate = true;
    }
    // 9. Solid Outer Wall Segments (2 draw calls instead of ~68!)
    if (wallBodyRef.current && wallCapRef.current) {
      buckets.solidWalls.forEach((seg, i) => {
        _dummy.position.set(seg.x, seg.height * 0.5, seg.z);
        _dummy.rotation.set(0, seg.rotationY, 0);
        _dummy.scale.set(seg.width, seg.height, seg.depth);
        _dummy.updateMatrix();
        wallBodyRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(seg.x, seg.height + 0.35, seg.z);
        _dummy.scale.set(seg.width + 0.4, 1.0, seg.depth + 1.4);
        _dummy.updateMatrix();
        wallCapRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      wallBodyRef.current.instanceMatrix.needsUpdate = true;
      wallCapRef.current.instanceMatrix.needsUpdate = true;
      wallBodyRef.current.computeBoundingSphere();
      wallCapRef.current.computeBoundingSphere();
    }
    // 10. Sweeping East–West Main Wall Horizon Wings (2 draw calls total!)
    if (wingWallRef.current && wingCapRef.current) {
      mainWallWings.forEach((w, i) => {
        _dummy.position.set(w.x, w.height * 0.5, w.z);
        _dummy.rotation.set(0, w.rotY, 0);
        _dummy.scale.set(w.width, w.height, w.depth);
        _dummy.updateMatrix();
        wingWallRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(w.x, w.height + 0.35, w.z);
        _dummy.scale.set(w.width + 0.6, 1.0, w.depth + 1.6);
        _dummy.updateMatrix();
        wingCapRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      wingWallRef.current.instanceMatrix.needsUpdate = true;
      wingCapRef.current.instanceMatrix.needsUpdate = true;
      wingWallRef.current.computeBoundingSphere();
      wingCapRef.current.computeBoundingSphere();
    }
    // Recompute bounds across all instanced meshes so Three.js never culls the city on the origin unit sphere
    const allRefs = [
      ...plasterRefs.current,
      stoneBldgRef.current,
      plinthRef.current,
      corniceRef.current,
      terraRoofRef.current,
      slateRoofRef.current,
      chimneyRef.current,
      cannonBaseRef.current,
      cannonBarrelRef.current,
      giantTrunkRef.current,
      giantCanopyRef.current,
      giantCanopyTopRef.current,
      bastionBodyRef.current,
      bastionRoofRef.current,
      mountainRef.current,
    ];
    for (const m of allRefs) {
      m?.computeBoundingSphere();
    }
  }, [buckets, mountainSpecs, mainWallWings]);

  return (
    <group name="walled-city">
      {/* Main Ground Plane & Compound Physics Floor */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'ground', grappleable: false }}>
        <CuboidCollider args={[WORLD_CONFIG.terrainRadius, 1, WORLD_CONFIG.terrainRadius]} position={[0, -1, 0]} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} material={materials.grass} receiveShadow>
          <circleGeometry args={[WORLD_CONFIG.terrainRadius, 48]} />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} material={materials.cobble} receiveShadow>
          <circleGeometry args={[WORLD_CONFIG.wallRadius + 2, 48]} />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -20]} material={materials.plazaAccent} receiveShadow>
          <circleGeometry args={[WORLD_CONFIG.plazaRadius, 32]} />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={materials.plazaAccent} receiveShadow>
          <planeGeometry args={[WORLD_CONFIG.wallRadius * 2, 24]} />
        </mesh>

        <CanalWater />

        {[-1, 1].map((side) => (
          <mesh
            key={`curb-${side}`}
            position={[side * (WORLD_CONFIG.canalWidth * 0.5 + 0.45), 0.25, 0]}
            material={materials.stoneTrim}
            receiveShadow
          >
            <boxGeometry args={[0.9, 0.5, WORLD_CONFIG.wallRadius * 2 - 14]} />
          </mesh>
        ))}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 410]} receiveShadow>
          <planeGeometry args={[28, 290]} />
          <meshStandardMaterial color="#7C705B" roughness={0.96} />
        </mesh>
      </RigidBody>

      {/* Compound Physics Body for ALL City Buildings + Slanted Gable Roofs (1 RigidBody instead of ~200!) */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'building', grappleable: true }}>
        {CITY_LAYOUT.buildings.map((b) => {
          const rw = b.width + 1.3;
          const rh = b.roofHeight;
          const rd = b.depth + 1.1;
          const hw = rw * 0.5;
          const hd = rd * 0.5;
          return (
            <group key={`bc-${b.id}`}>
              <CuboidCollider
                args={[b.width * 0.5, b.height * 0.5, b.depth * 0.5]}
                position={[b.x, b.height * 0.5, b.z]}
                rotation={[0, b.rotationY, 0]}
              />
              {!b.platformTop && rh > 0.2 && (
                <ConvexHullCollider
                  args={[
                    [
                      -hw, 0, -hd,
                      hw, 0, -hd,
                      0, rh, -hd,
                      -hw, 0, hd,
                      hw, 0, hd,
                      0, rh, hd,
                    ],
                  ]}
                  position={[b.x, b.height, b.z]}
                  rotation={[0, b.rotationY, 0]}
                />
              )}
            </group>
          );
        })}
      </RigidBody>

      {/* Compound Physics Body for ALL Giant Trees */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'giantTree', grappleable: true }}>
        {CITY_LAYOUT.giantTrees.map((gt) => (
          <CylinderCollider
            key={`gtc-${gt.id}`}
            args={[gt.height * 0.5, gt.radius]}
            position={[gt.x, gt.height * 0.5, gt.z]}
          />
        ))}
      </RigidBody>

      {/* Compound Physics Body for Bastion Watchtowers */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'tower', grappleable: true }}>
        {CITY_LAYOUT.bastions.map((bt) => (
          <CylinderCollider
            key={`btc-${bt.id}`}
            args={[bt.height * 0.5, bt.radius]}
            position={[bt.x, bt.height * 0.5, bt.z]}
          />
        ))}
      </RigidBody>

      {/* Instanced Building Bodies (5 draw calls total!) */}
      {buckets.plasterGroups.map((grp, gIdx) =>
        grp.length > 0 ? (
          <instancedMesh
            key={`pl-${gIdx}`}
            ref={(el) => { plasterRefs.current[gIdx] = el; }}
            args={[undefined, undefined, grp.length]}
            material={materials.plasters[gIdx]}
            castShadow
            receiveShadow
            frustumCulled={false}
          >
            <boxGeometry args={[1, 1, 1]} />
          </instancedMesh>
        ) : null,
      )}
      {buckets.stoneBuildings.length > 0 && (
        <instancedMesh
          ref={stoneBldgRef}
          args={[undefined, undefined, buckets.stoneBuildings.length]}
          material={materials.stoneTower}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
      )}

      {/* Instanced Plinths, Cornices, Roofs & Chimneys */}
      <instancedMesh
        ref={plinthRef}
        args={[undefined, undefined, CITY_LAYOUT.buildings.length]}
        material={materials.stoneTrim}
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={corniceRef}
        args={[undefined, undefined, CITY_LAYOUT.buildings.length]}
        material={materials.stoneTrim}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      {buckets.terracottaRoofs.length > 0 && (
        <instancedMesh
          ref={terraRoofRef}
          args={[unitGableGeo, undefined, buckets.terracottaRoofs.length]}
          material={materials.roofTerracotta}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      )}
      {buckets.slateRoofs.length > 0 && (
        <instancedMesh
          ref={slateRoofRef}
          args={[unitGableGeo, undefined, buckets.slateRoofs.length]}
          material={materials.roofSlate}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      )}
      {buckets.chimneys.length > 0 && (
        <instancedMesh
          ref={chimneyRef}
          args={[undefined, undefined, buckets.chimneys.length]}
          material={materials.chimney}
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
      )}

      {/* HQ Supply Depot Entrance Badge */}
      <HQDepotBadge x={buckets.hqBuilding.x} z={buckets.hqBuilding.z} depth={buckets.hqBuilding.depth} />

      {/* Supply Stations */}
      {CITY_LAYOUT.supplyStations.map((st) => (
        <SupplyStationPad key={st.id} station={st} />
      ))}

      {/* 4 Arched Stone Canal Bridges */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'bridge', grappleable: true }}>
        {CITY_LAYOUT.bridges.map((br) => (
          <group key={br.id} position={[br.x, br.y, br.z]}>
            <CuboidCollider args={[br.length * 0.5, 0.45, br.width * 0.5]} />
            <mesh material={materials.stoneTrim} receiveShadow>
              <boxGeometry args={[br.length, 0.9, br.width]} />
            </mesh>
            <mesh position={[0, 0.95, br.width * 0.46]} material={materials.stoneWall}>
              <boxGeometry args={[br.length, 1.0, 0.48]} />
            </mesh>
            <mesh position={[0, 0.95, -br.width * 0.46]} material={materials.stoneWall}>
              <boxGeometry args={[br.length, 1.0, 0.48]} />
            </mesh>
          </group>
        ))}
      </RigidBody>

      {/* 50m Circular Outer Defensive Wall: 2 open gate arches + 1 compound instanced ring (saves ~68 draw calls & ~34 RigidBodies!) */}
      {buckets.archWalls.map((seg) => {
        const archOpening = 28;
        const pierW = Math.max(8, (seg.width - archOpening) * 0.5);
        const archHeight = 24;
        const upperH = seg.height - archHeight;

        return (
          <RigidBody
            key={seg.id}
            type="fixed"
            colliders={false}
            position={[seg.x, 0, seg.z]}
            rotation={[0, seg.rotationY, 0]}
            userData={{ kind: 'wall', grappleable: true }}
          >
            <CuboidCollider
              args={[pierW * 0.5, seg.height * 0.5, seg.depth * 0.5]}
              position={[-(archOpening * 0.5 + pierW * 0.5), seg.height * 0.5, 0]}
            />
            <mesh
              position={[-(archOpening * 0.5 + pierW * 0.5), seg.height * 0.5, 0]}
              material={materials.stoneWall}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[pierW, seg.height, seg.depth]} />
            </mesh>
            <CuboidCollider
              args={[pierW * 0.5, seg.height * 0.5, seg.depth * 0.5]}
              position={[archOpening * 0.5 + pierW * 0.5, seg.height * 0.5, 0]}
            />
            <mesh
              position={[archOpening * 0.5 + pierW * 0.5, seg.height * 0.5, 0]}
              material={materials.stoneWall}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[pierW, seg.height, seg.depth]} />
            </mesh>
            <CuboidCollider
              args={[archOpening * 0.5 + 1, upperH * 0.5, seg.depth * 0.5]}
              position={[0, archHeight + upperH * 0.5, 0]}
            />
            <mesh
              position={[0, archHeight + upperH * 0.5, 0]}
              material={materials.stoneWall}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[archOpening + 2, upperH, seg.depth]} />
            </mesh>
            <CuboidCollider
              args={[(seg.width + 0.5) * 0.5, 0.5, (seg.depth + 1.4) * 0.5]}
              position={[0, seg.height + 0.4, 0]}
            />
            <mesh position={[0, seg.height + 0.4, 0]} material={materials.stoneTrim}>
              <boxGeometry args={[seg.width + 0.5, 1.0, seg.depth + 1.4]} />
            </mesh>
            <CuboidCollider
              args={[seg.width * 0.36, 3.4, (seg.depth + 1.8) * 0.5]}
              position={[0, seg.height + 4.4, 0]}
            />
            <mesh position={[0, seg.height + 4.4, 0]} material={materials.roofSlate}>
              <boxGeometry args={[seg.width * 0.72, 6.8, seg.depth + 1.8]} />
            </mesh>
            {/* Iron-Barred Canal Sluice Grate (North Inner Gate intact) / Raised Shattered Portcullis (South Breach) */}
            {seg.hasSluice && !seg.breached && (
              <group position={[0, 0, -0.5]}>
                {/* Heavy wrought-iron horizontal sluice beams */}
                {[2.2, 5.4, 8.6, 11.4].map((gy) => (
                  <mesh key={`sb-${gy}`} position={[0, gy, 0]}>
                    <boxGeometry args={[28.4, 0.55, 0.65]} />
                    <meshStandardMaterial color="#23272B" metalness={0.82} roughness={0.44} />
                  </mesh>
                ))}
                {/* Heavy vertical canal sluice grate bars */}
                {[-12, -9.6, -7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2, 9.6, 12].map((gx) => (
                  <mesh key={`sg-${gx}`} position={[gx, 5.9, 0]}>
                    <cylinderGeometry args={[0.24, 0.24, 12.2, 6]} />
                    <meshStandardMaterial color="#2A2F35" metalness={0.85} roughness={0.4} />
                  </mesh>
                ))}
              </group>
            )}
            {seg.breached && (
              <group>
                {/* Raised shattered iron portcullis hovering above the South Gate breach */}
                <group position={[0, 14.2, 0.6]}>
                  {[1.2, 4.2, 7.2].map((gy) => (
                    <mesh key={`pb-${gy}`} position={[0, gy, 0]}>
                      <boxGeometry args={[28.2, 0.5, 0.6]} />
                      <meshStandardMaterial color="#23272B" metalness={0.82} roughness={0.46} />
                    </mesh>
                  ))}
                  {[-12, -9.6, -7.2, -4.8, -2.4, 0, 2.4, 4.8, 7.2, 9.6, 12].map((gx, gi) => {
                    const h = 8.4 + ((gi * 3) % 4) * 0.45;
                    const skew = (gi % 2 === 0 ? 1 : -1) * (Math.abs(gx) < 5 ? 0.08 : 0.015);
                    return (
                      <mesh key={`pg-${gx}`} position={[gx, 4.8 - (gi % 3) * 0.25, 0]} rotation={[0, 0, skew]}>
                        <cylinderGeometry args={[0.22, 0.14, h, 6]} />
                        <meshStandardMaterial color="#2B3036" metalness={0.84} roughness={0.42} />
                      </mesh>
                    );
                  })}
                </group>
                {[
                  [-11.5, 1.1, 7.5, 3.6],
                  [11.8, 0.9, 6.5, 3.2],
                  [-10.2, 0.8, -8.2, 2.8],
                  [10.8, 1.2, -9.0, 3.8],
                ].map(([rx, ry, rz, rs], ri) => (
                  <mesh key={ri} position={[rx, ry, rz]} rotation={[ri * 0.5, ri * 1.1, ri * 0.3]}>
                    <dodecahedronGeometry args={[rs, 0]} />
                    <meshStandardMaterial color="#7C776E" roughness={0.94} />
                  </mesh>
                ))}
                {[-14.5, 14.5].map((fx) => (
                  <mesh key={fx} position={[fx, 10, 0]}>
                    <cylinderGeometry args={[0.18, 0.4, 20, 6, 1, true]} />
                    <meshBasicMaterial color="#C84C3F" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
                  </mesh>
                ))}
              </group>
            )}
          </RigidBody>
        );
      })}

      {/* Compound Physics Body for ALL 34 Solid Outer Wall Segments + Top Stone Walkway Caps */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'wall', grappleable: true }}>
        {buckets.solidWalls.map((seg) => (
          <group key={`wc-${seg.id}`}>
            <CuboidCollider
              args={[seg.width * 0.5, seg.height * 0.5, seg.depth * 0.5]}
              position={[seg.x, seg.height * 0.5, seg.z]}
              rotation={[0, seg.rotationY, 0]}
            />
            <CuboidCollider
              args={[(seg.width + 0.4) * 0.5, 0.5, (seg.depth + 1.4) * 0.5]}
              position={[seg.x, seg.height + 0.35, seg.z]}
              rotation={[0, seg.rotationY, 0]}
            />
          </group>
        ))}
      </RigidBody>
      <instancedMesh
        ref={wallBodyRef}
        args={[undefined, undefined, buckets.solidWalls.length]}
        material={materials.stoneWall}
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={wallCapRef}
        args={[undefined, undefined, buckets.solidWalls.length]}
        material={materials.stoneTrim}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Sweeping East–West Main Wall Horizon Wings (2 draw calls + compound solid colliders!) */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'wall', grappleable: true }}>
        {mainWallWings.map((w, wi) => (
          <group key={`wing-${wi}`}>
            <CuboidCollider
              args={[w.width * 0.5, w.height * 0.5, w.depth * 0.5]}
              position={[w.x, w.height * 0.5, w.z]}
              rotation={[0, w.rotY, 0]}
            />
            <CuboidCollider
              args={[(w.width + 0.6) * 0.5, 0.5, (w.depth + 1.6) * 0.5]}
              position={[w.x, w.height + 0.35, w.z]}
              rotation={[0, w.rotY, 0]}
            />
          </group>
        ))}
      </RigidBody>
      <instancedMesh
        ref={wingWallRef}
        args={[undefined, undefined, mainWallWings.length]}
        material={materials.stoneWall}
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={wingCapRef}
        args={[undefined, undefined, mainWallWings.length]}
        material={materials.stoneTrim}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Instanced Bastion Watchtowers (2 draw calls!) */}
      <instancedMesh
        ref={bastionBodyRef}
        args={[undefined, undefined, CITY_LAYOUT.bastions.length]}
        material={materials.stoneTower}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1.08, 1, 10]} />
      </instancedMesh>
      <instancedMesh
        ref={bastionRoofRef}
        args={[undefined, undefined, CITY_LAYOUT.bastions.length]}
        material={materials.roofSlate}
        frustumCulled={false}
      >
        <coneGeometry args={[1, 1, 10]} />
      </instancedMesh>

      {/* Instanced Wall-Top Cannons (2 draw calls!) */}
      <instancedMesh ref={cannonBaseRef} args={[undefined, undefined, CITY_LAYOUT.cannons.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3A2F26" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={cannonBarrelRef} args={[undefined, undefined, CITY_LAYOUT.cannons.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.32, 0.44, 4.4, 8]} />
        <meshStandardMaterial color="#25292E" metalness={0.82} roughness={0.38} />
      </instancedMesh>

      {/* Instanced Forest of Giant Trees (3 draw calls instead of ~180!) */}
      <instancedMesh
        ref={giantTrunkRef}
        args={[undefined, undefined, CITY_LAYOUT.giantTrees.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.82, 1.18, 1, 8]} />
        <meshStandardMaterial color="#4B392B" roughness={0.96} />
      </instancedMesh>
      <instancedMesh ref={giantCanopyRef} args={[undefined, undefined, CITY_LAYOUT.giantTrees.length]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#2D432B" roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={giantCanopyTopRef} args={[undefined, undefined, CITY_LAYOUT.giantTrees.length]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#385435" roughness={0.92} />
      </instancedMesh>

      {/* Instanced Distant Horizon Mountains (1 draw call, detail=0!) */}
      <instancedMesh ref={mountainRef} args={[undefined, undefined, mountainSpecs.length]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#76838B" roughness={1} metalness={0} />
      </instancedMesh>
    </group>
  );
}
