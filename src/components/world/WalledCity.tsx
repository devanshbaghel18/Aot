import { useEffect, useMemo } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CITY_LAYOUT, type BuildingDef, type SupplyStationDef } from '../../data/cityLayout';
import { WORLD_CONFIG } from '../../config/gameConfig';
import { CanalWater } from './CanalWater';
import { createCityMaterials, type CityMaterialSet } from './CityMaterials';

function createGableRoofGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  const hw = width * 0.5 + 0.65;
  const hd = depth * 0.5 + 0.55;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(0, height);
  shape.lineTo(hw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: hd * 2,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -hd);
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

function HQDepotBadge() {
  const tex = useMemo(() => DepotSignTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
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
  );
}

function BuildingMesh({
  building,
  materials,
}: {
  building: BuildingDef;
  materials: CityMaterialSet;
}) {
  const roofGeo = useMemo(() => {
    if (building.platformTop) return null;
    return createGableRoofGeometry(building.width, building.roofHeight, building.depth);
  }, [building.width, building.roofHeight, building.depth, building.platformTop]);

  useEffect(() => {
    return () => {
      roofGeo?.dispose();
    };
  }, [roofGeo]);

  const wallMat =
    building.kind === 'hqDepot' || building.kind === 'tower'
      ? materials.stoneTower
      : materials.plasters[building.plasterIndex % materials.plasters.length];

  const roofMat =
    building.style === 'terracotta' ? materials.roofTerracotta : materials.roofSlate;

  const isHQ = building.kind === 'hqDepot';

  return (
    <RigidBody
      type="fixed"
      colliders={false}
      position={[building.x, 0, building.z]}
      rotation={[0, building.rotationY, 0]}
      userData={{ kind: isHQ ? 'tower' : building.kind, grappleable: true }}
    >
      <CuboidCollider
        args={[building.width * 0.5, building.height * 0.5, building.depth * 0.5]}
        position={[0, building.height * 0.5, 0]}
      />

      {!building.platformTop && (
        <CuboidCollider
          args={[building.width * 0.36, building.roofHeight * 0.36, building.depth * 0.5]}
          position={[0, building.height + building.roofHeight * 0.34, 0]}
        />
      )}

      <mesh
        position={[0, building.height * 0.5, 0]}
        material={wallMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[building.width, building.height, building.depth]} />
      </mesh>

      <mesh position={[0, 1.3, 0]} material={materials.stoneTrim} receiveShadow>
        <boxGeometry args={[building.width + 0.45, 2.6, building.depth + 0.45]} />
      </mesh>

      {isHQ && (
        <group position={[0, 0, building.depth * 0.5]}>
          <mesh position={[-5.2, 4.5, 0.85]} material={materials.stoneTrim} castShadow>
            <boxGeometry args={[2.1, 9.0, 1.9]} />
          </mesh>
          <mesh position={[5.2, 4.5, 0.85]} material={materials.stoneTrim} castShadow>
            <boxGeometry args={[2.1, 9.0, 1.9]} />
          </mesh>
          <mesh position={[0, 9.2, 1.0]} material={materials.stoneTrim} castShadow>
            <boxGeometry args={[13.2, 1.4, 2.3]} />
          </mesh>
          <HQDepotBadge />
          <mesh position={[0, 4.1, 0.28]}>
            <boxGeometry args={[8.2, 8.2, 0.6]} />
            <meshStandardMaterial color="#1F2426" roughness={0.9} />
          </mesh>
          {/* Twin cyan supply beacons */}
          {[-5.2, 5.2].map((sx) => (
            <mesh key={sx} position={[sx, 5.2, 1.9]}>
              <sphereGeometry args={[0.32, 8, 8]} />
              <meshStandardMaterial color="#CFF5FC" emissive="#5CC8D7" emissiveIntensity={1.6} />
            </mesh>
          ))}
        </group>
      )}

      <mesh
        position={[0, building.height - 0.35, 0]}
        material={materials.stoneTrim}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[building.width + 0.85, 0.85, building.depth + 0.85]} />
      </mesh>

      {building.height >= 20 && !isHQ && (
        <mesh position={[0, building.height * 0.46, 0]} material={materials.stoneTrim} receiveShadow>
          <boxGeometry args={[building.width + 0.42, 0.48, building.depth + 0.42]} />
        </mesh>
      )}

      {(building.kind === 'guild' || building.kind === 'market' || building.kind === 'tower') && !isHQ && (
        <>
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([sx, sz], qi) => (
            <mesh
              key={`quoin-${qi}`}
              position={[sx * (building.width * 0.5), building.height * 0.5, sz * (building.depth * 0.5)]}
              material={materials.stoneTrim}
              castShadow
            >
              <boxGeometry args={[0.92, building.height, 0.92]} />
            </mesh>
          ))}
        </>
      )}

      {building.hasBalcony && !isHQ && (
        <group position={[0, building.height * 0.56, building.depth * 0.5 + 0.55]}>
          <mesh material={materials.timber} castShadow>
            <boxGeometry args={[building.width * 0.46, 0.32, 1.15]} />
          </mesh>
          <mesh position={[0, 0.55, 0.5]} material={materials.timber}>
            <boxGeometry args={[building.width * 0.46, 0.22, 0.14]} />
          </mesh>
        </group>
      )}

      {building.platformTop ? (
        <group position={[0, building.height, 0]}>
          <mesh position={[0, 0.15, 0]} material={materials.stoneTrim} receiveShadow>
            <boxGeometry args={[building.width + 1.1, 0.3, building.depth + 1.1]} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={`parapet-${s}`}>
              <mesh
                position={[0, 0.9, s * (building.depth * 0.5 + 0.3)]}
                material={materials.stoneWall}
                castShadow
              >
                <boxGeometry args={[building.width + 1.1, 1.2, 0.55]} />
              </mesh>
              <mesh
                position={[s * (building.width * 0.5 + 0.3), 0.9, 0]}
                material={materials.stoneWall}
                castShadow
              >
                <boxGeometry args={[0.55, 1.2, building.depth + 1.1]} />
              </mesh>
            </group>
          ))}
          {isHQ && (
            <mesh position={[0, 8.0, 0]} material={materials.roofSlate} castShadow>
              <coneGeometry args={[7.2, 14, 4]} />
            </mesh>
          )}
        </group>
      ) : (
        roofGeo && (
          <group position={[0, building.height, 0]}>
            <mesh geometry={roofGeo} material={roofMat} castShadow receiveShadow />
            {building.hasDormers && (
              <mesh
                position={[0, building.roofHeight * 0.38, building.depth * 0.24]}
                material={materials.timber}
                castShadow
              >
                <boxGeometry args={[2.1, 1.9, 2.0]} />
              </mesh>
            )}
            {building.hasChimney && (
              <group position={[building.chimneyOffset, building.roofHeight * 0.72, -building.depth * 0.2]}>
                <mesh material={materials.chimney} castShadow>
                  <boxGeometry args={[1.25, 4.2, 1.25]} />
                </mesh>
                <mesh position={[0, 2.2, 0]} material={materials.stoneTrim}>
                  <boxGeometry args={[1.55, 0.4, 1.55]} />
                </mesh>
              </group>
            )}
          </group>
        )
      )}
    </RigidBody>
  );
}

function SupplyStationPad({ station }: { station: SupplyStationDef }) {
  return (
    <group position={[station.x, station.y, station.z]} name={station.id}>
      {/* Grounded glowing supply ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[station.radius - 1.2, station.radius - 0.35, 36]} />
        <meshBasicMaterial color="#5CC8D7" transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <circleGeometry args={[station.radius - 1.2, 36]} />
        <meshBasicMaterial color="#183840" transparent opacity={0.32} />
      </mesh>
      {/* Gas & Blade supply crates cluster */}
      <mesh position={[-1.4, 0.7, -1.2]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 1.4, 1.3]} />
        <meshStandardMaterial color="#3A4A44" roughness={0.78} />
      </mesh>
      <mesh position={[1.3, 0.55, -1.1]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 1.1, 1.1]} />
        <meshStandardMaterial color="#4A3C2A" roughness={0.82} />
      </mesh>
      {/* Tall subtle teal supply flare beacon */}
      <mesh position={[0, 14, 0]}>
        <cylinderGeometry args={[0.14, 0.65, 28, 10, 1, true]} />
        <meshBasicMaterial color="#6CC9D8" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 2.4, -1.2]}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshBasicMaterial color="#8CE2F2" />
      </mesh>
    </group>
  );
}

function DistantMountains() {
  const ridges = useMemo(() => {
    const items: Array<{ x: number; z: number; sx: number; sy: number; sz: number; rot: number }> = [];
    const count = 30;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.1;
      const dist = 1040 + (i % 3) * 75;
      items.push({
        x: Math.sin(a) * dist,
        z: Math.cos(a) * dist,
        sx: 240 + (i % 4) * 58,
        sy: 88 + (i % 5) * 24,
        sz: 165 + (i % 3) * 44,
        rot: a + Math.PI / 2,
      });
    }
    return items;
  }, []);

  return (
    <group name="distant-mountains">
      {ridges.map((p, i) => (
        <mesh
          key={i}
          position={[p.x, p.sy * 0.2 - 22, p.z]}
          rotation={[0, p.rot, 0]}
          scale={[p.sx, p.sy, p.sz]}
        >
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#7E8A91' : '#717E86'}
            roughness={1}
            metalness={0}
          />
        </mesh>
      ))}
    </group>
  );
}

export function WalledCity() {
  const materials = useMemo(() => createCityMaterials(), []);

  useEffect(() => {
    return () => {
      materials.dispose();
    };
  }, [materials]);

  return (
    <group name="walled-city">
      {/* Main Ground Plane & Physics Floor */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'ground', grappleable: false }}>
        <CuboidCollider args={[WORLD_CONFIG.terrainRadius, 1, WORLD_CONFIG.terrainRadius]} position={[0, -1, 0]} />

        {/* Outer rolling meadow grass plain */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} material={materials.grass} receiveShadow>
          <circleGeometry args={[WORLD_CONFIG.terrainRadius, 64]} />
        </mesh>

        {/* Inner city cobblestone disc */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} material={materials.cobble} receiveShadow>
          <circleGeometry args={[WORLD_CONFIG.wallRadius + 2, 56]} />
        </mesh>

        {/* Central district paved plaza */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -20]} material={materials.plazaAccent} receiveShadow>
          <circleGeometry args={[WORLD_CONFIG.plazaRadius, 40]} />
        </mesh>

        {/* Broad cross E-W avenue */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={materials.plazaAccent} receiveShadow>
          <planeGeometry args={[WORLD_CONFIG.wallRadius * 2, 24]} />
        </mesh>

        {/* Canal Bank Stone Promenades flanking the N-S river */}
        {[-1, 1].map((side) => (
          <mesh
            key={`bank-${side}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[side * (WORLD_CONFIG.canalWidth * 0.5 + 8), 0.025, 0]}
            material={materials.plazaAccent}
            receiveShadow
          >
            <planeGeometry args={[16, WORLD_CONFIG.wallRadius * 2]} />
          </mesh>
        ))}

        {/* Central North-South River / Canal animated GLSL water */}
        <CanalWater />
        {/* Low stone canal curb edges */}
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

        {/* Dirt road leading straight from South Breached Gate toward Forest of Giant Trees */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 410]} receiveShadow>
          <planeGeometry args={[28, 290]} />
          <meshStandardMaterial color="#7C705B" roughness={0.96} />
        </mesh>
      </RigidBody>

      {/* City Buildings */}
      {CITY_LAYOUT.buildings.map((b) => (
        <BuildingMesh key={b.id} building={b} materials={materials} />
      ))}

      {/* Supply Stations (HP / Gas / Blade refill pads) */}
      {CITY_LAYOUT.supplyStations.map((st) => (
        <SupplyStationPad key={st.id} station={st} />
      ))}

      {/* 4 Arched Stone Canal Bridges */}
      {CITY_LAYOUT.bridges.map((br) => (
        <RigidBody
          key={br.id}
          type="fixed"
          colliders={false}
          position={[br.x, br.y, br.z]}
          rotation={[0, br.rotationY, 0]}
          userData={{ kind: 'bridge', grappleable: true }}
        >
          <CuboidCollider args={[br.length * 0.5, 0.45, br.width * 0.5]} />
          <mesh material={materials.stoneTrim} castShadow receiveShadow>
            <boxGeometry args={[br.length, 0.9, br.width]} />
          </mesh>
          <mesh position={[0, 0.95, br.width * 0.46]} material={materials.stoneWall} castShadow>
            <boxGeometry args={[br.length, 1.0, 0.48]} />
          </mesh>
          <mesh position={[0, 0.95, -br.width * 0.46]} material={materials.stoneWall} castShadow>
            <boxGeometry args={[br.length, 1.0, 0.48]} />
          </mesh>
        </RigidBody>
      ))}

      {/* 50m Circular Outer Defensive Wall (with PASSABLE open arch tunnels at North & South Gates!) */}
      {CITY_LAYOUT.wallSegments.map((seg) => {
        if (seg.openArch) {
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
              {/* Left Pier */}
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
              {/* Right Pier */}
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
              {/* Upper Gatehouse Wall Bridge (spanning over the open tunnel!) */}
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
              {/* Gatehouse roofline & parapet */}
              <mesh position={[0, seg.height + 0.4, 0]} material={materials.stoneTrim}>
                <boxGeometry args={[seg.width + 0.5, 1.0, seg.depth + 1.4]} />
              </mesh>
              <mesh position={[0, seg.height + 4.4, 0]} material={materials.roofSlate} castShadow>
                <boxGeometry args={[seg.width * 0.72, 6.8, seg.depth + 1.8]} />
              </mesh>

              {/* Breached stone rubble flanking the South Outer Gate */}
              {seg.breached && (
                <group>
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
                  {/* Twin red alert flare pillars at the breach */}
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
        }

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
              args={[seg.width * 0.5, seg.height * 0.5, seg.depth * 0.5]}
              position={[0, seg.height * 0.5, 0]}
            />
            <mesh position={[0, seg.height * 0.5, 0]} material={materials.stoneWall} castShadow receiveShadow>
              <boxGeometry args={[seg.width, seg.height, seg.depth]} />
            </mesh>
            <mesh position={[0, seg.height + 0.35, 0]} material={materials.stoneTrim} receiveShadow>
              <boxGeometry args={[seg.width + 0.4, 1.0, seg.depth + 1.4]} />
            </mesh>
            {[-seg.width * 0.32, 0, seg.width * 0.32].map((cx, i) => (
              <mesh
                key={i}
                position={[cx, seg.height + 1.55, -seg.depth * 0.42]}
                material={materials.stoneTrim}
                castShadow
              >
                <boxGeometry args={[3.4, 1.6, 1.1]} />
              </mesh>
            ))}
            <mesh position={[-seg.width * 0.28, seg.height * 0.38, -seg.depth * 0.6]} material={materials.stoneTrim} castShadow>
              <boxGeometry args={[2.8, seg.height * 0.76, 2.3]} />
            </mesh>
            <mesh position={[seg.width * 0.28, seg.height * 0.38, -seg.depth * 0.6]} material={materials.stoneTrim} castShadow>
              <boxGeometry args={[2.8, seg.height * 0.76, 2.3]} />
            </mesh>
            {seg.isGate && (
              <group>
                <mesh position={[-6.2, 8.2, -seg.depth * 0.55]} material={materials.stoneTrim} castShadow>
                  <boxGeometry args={[2.2, 16.4, 2.4]} />
                </mesh>
                <mesh position={[6.2, 8.2, -seg.depth * 0.55]} material={materials.stoneTrim} castShadow>
                  <boxGeometry args={[2.2, 16.4, 2.4]} />
                </mesh>
                <mesh position={[0, 16.2, -seg.depth * 0.55]} material={materials.stoneTrim} castShadow>
                  <boxGeometry args={[14.8, 2.2, 2.8]} />
                </mesh>
                <mesh position={[0, 7.6, -seg.depth * 0.52]}>
                  <boxGeometry args={[10.4, 15.2, 1.0]} />
                  <meshStandardMaterial color="#18191A" roughness={0.94} />
                </mesh>
                {[-3.6, -1.8, 0, 1.8, 3.6].map((gx) => (
                  <mesh key={`vb-${gx}`} position={[gx, 7.6, -seg.depth * 0.58]}>
                    <boxGeometry args={[0.24, 15.0, 0.24]} />
                    <meshStandardMaterial color="#2C3034" metalness={0.82} roughness={0.38} />
                  </mesh>
                ))}
                {[3.2, 7.4, 11.6].map((gy) => (
                  <mesh key={`hb-${gy}`} position={[0, gy, -seg.depth * 0.58]}>
                    <boxGeometry args={[10.2, 0.26, 0.26]} />
                    <meshStandardMaterial color="#2C3034" metalness={0.82} roughness={0.38} />
                  </mesh>
                ))}
                <mesh position={[0, seg.height + 4.5, 0]} material={materials.roofSlate} castShadow>
                  <boxGeometry args={[seg.width * 0.68, 6.5, seg.depth + 1.6]} />
                </mesh>
              </group>
            )}
          </RigidBody>
        );
      })}

      {/* 8 Bastion Watchtowers */}
      {CITY_LAYOUT.bastions.map((bt) => (
        <RigidBody
          key={bt.id}
          type="fixed"
          colliders={false}
          position={[bt.x, 0, bt.z]}
          userData={{ kind: 'tower', grappleable: true }}
        >
          <CylinderCollider args={[bt.height * 0.5, bt.radius]} position={[0, bt.height * 0.5, 0]} />
          <mesh position={[0, bt.height * 0.5, 0]} material={materials.stoneTower} castShadow receiveShadow>
            <cylinderGeometry args={[bt.radius, bt.radius * 1.08, bt.height, 12]} />
          </mesh>
          <mesh position={[0, bt.height + 0.6, 0]} material={materials.stoneTrim} castShadow>
            <cylinderGeometry args={[bt.radius + 0.7, bt.radius + 0.2, 1.8, 12]} />
          </mesh>
          <mesh position={[0, bt.height + 7.2, 0]} material={materials.roofSlate} castShadow>
            <coneGeometry args={[bt.radius + 1.1, 12, 12]} />
          </mesh>
        </RigidBody>
      ))}

      {/* Wall-top rail-mounted cannons along the 50m crest */}
      {CITY_LAYOUT.cannons.map((cn) => (
        <group key={cn.id} position={[cn.x, cn.y, cn.z]} rotation={[0, cn.rotationY, 0]}>
          <mesh position={[0, 0.45, 0]}>
            <boxGeometry args={[2.6, 0.7, 3.0]} />
            <meshStandardMaterial color="#3A2F26" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.25, 1.2]} rotation={[Math.PI / 2 - 0.14, 0, 0]}>
            <cylinderGeometry args={[0.32, 0.44, 4.4, 10]} />
            <meshStandardMaterial color="#25292E" metalness={0.82} roughness={0.38} />
          </mesh>
        </group>
      ))}

      {/* Forest of Giant Trees (74-92m tall grappleable trunks south of Outer Gate!) */}
      {CITY_LAYOUT.giantTrees.map((gt) => (
        <RigidBody
          key={gt.id}
          type="fixed"
          colliders={false}
          position={[gt.x, 0, gt.z]}
          userData={{ kind: 'giantTree', grappleable: true }}
        >
          <CylinderCollider args={[gt.height * 0.5, gt.radius]} position={[0, gt.height * 0.5, 0]} />
          {/* Towering bark trunk */}
          <mesh position={[0, gt.height * 0.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[gt.radius * 0.82, gt.radius * 1.18, gt.height, 9]} />
            <meshStandardMaterial color="#4B392B" roughness={0.96} />
          </mesh>
          {/* High canopy crown */}
          <mesh position={[0, gt.height - 2, 0]} scale={[1.15, 0.72, 1.15]}>
            <dodecahedronGeometry args={[gt.canopyRadius, 1]} />
            <meshStandardMaterial color="#2D432B" roughness={0.94} />
          </mesh>
          <mesh position={[gt.canopyRadius * 0.45, gt.height + 5, -gt.canopyRadius * 0.3]} scale={[0.85, 0.65, 0.85]}>
            <dodecahedronGeometry args={[gt.canopyRadius * 0.85, 1]} />
            <meshStandardMaterial color="#385435" roughness={0.92} />
          </mesh>
        </RigidBody>
      ))}

      <DistantMountains />
    </group>
  );
}
