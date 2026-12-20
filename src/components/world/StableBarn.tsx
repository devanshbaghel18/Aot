import { useEffect, useMemo } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CITY_LAYOUT } from '../../data/cityLayout';

function buildStableSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2B2017';
  ctx.fillRect(0, 0, 768, 160);
  ctx.strokeStyle = '#B8965A';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 748, 140);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F2E7D3';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText('SURVEY CORPS STABLE', 384, 74);
  ctx.fillStyle = '#DFB86B';
  ctx.font = 'bold 23px monospace';
  ctx.fillText('WALK UP TO A HORSE · [H / E] MOUNT', 384, 124);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Physical Survey Corps Stable Barn & Paddock with solid Rapier colliders,
 * open stalls for the 3 selectable horses, hay bales, water trough & wooden fencing.
 */
export function StableBarn() {
  const { x, z } = CITY_LAYOUT.stableBarn;
  const signTex = useMemo(() => buildStableSignTexture(), []);
  useEffect(() => () => signTex.dispose(), [signTex]);

  return (
    <group position={[x, 0, z]} name="survey-corps-stable">
      {/* Grounded dirt & straw paddock floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-3.5, 0.03, 0]} receiveShadow>
        <planeGeometry args={[20, 22]} />
        <meshStandardMaterial color="#6B5C47" roughness={0.98} />
      </mesh>

      {/* Main Timber Barn Structure (open front facing West/-X toward the canal bridge & spawn!) */}
      <RigidBody type="fixed" colliders={false} userData={{ kind: 'building', grappleable: true }}>
        {/* Back East wall */}
        <CuboidCollider args={[0.35, 3.8, 9.5]} position={[4.8, 3.8, 0]} />
        <mesh position={[4.8, 3.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 7.6, 19]} />
          <meshStandardMaterial color="#6F5138" roughness={0.9} />
        </mesh>

        {/* North & South side walls */}
        {[-9.2, 9.2].map((sz, i) => (
          <group key={i}>
            <CuboidCollider args={[5.5, 3.8, 0.35]} position={[-0.3, 3.8, sz]} />
            <mesh position={[-0.3, 3.8, sz]} castShadow receiveShadow>
              <boxGeometry args={[11, 7.6, 0.7]} />
              <meshStandardMaterial color="#75563D" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Front wooden stall pillars */}
        {[-8.8, -2.7, 2.7, 8.8].map((pz, i) => (
          <group key={`p-${i}`}>
            <CuboidCollider args={[0.3, 3.8, 0.3]} position={[-5.4, 3.8, pz]} />
            <mesh position={[-5.4, 3.8, pz]} castShadow receiveShadow>
              <boxGeometry args={[0.6, 7.6, 0.6]} />
              <meshStandardMaterial color="#34251A" roughness={0.94} />
            </mesh>
          </group>
        ))}

        {/* Solid low stall dividers between the 3 horse bays */}
        {[-2.7, 2.7].map((dz, i) => (
          <group key={`div-${i}`}>
            <CuboidCollider args={[3.4, 0.9, 0.14]} position={[1.2, 0.9, dz]} />
            <mesh position={[1.2, 0.9, dz]} castShadow receiveShadow>
              <boxGeometry args={[6.8, 1.8, 0.28]} />
              <meshStandardMaterial color="#5C422E" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Sloped Barn Roofs (with solid colliders so players stand cleanly on top!) */}
        {[-1, 1].map((side) => (
          <group
            key={`roof-${side}`}
            position={[-0.2, 8.85, side * 5.0]}
            rotation={[side * 0.26, 0, 0]}
          >
            <CuboidCollider args={[6.6, 0.32, 5.8]} />
            <mesh castShadow receiveShadow>
              <boxGeometry args={[13.2, 0.64, 11.6]} />
              <meshStandardMaterial color="#382B24" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* West front wooden lintel beam + crisp hanging signboard */}
        <mesh position={[-5.6, 7.2, 0]} castShadow>
          <boxGeometry args={[0.6, 0.95, 19.2]} />
          <meshStandardMaterial color="#34251A" roughness={0.94} />
        </mesh>
        <mesh position={[-6.05, 8.2, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[10.4, 2.15]} />
          <meshStandardMaterial map={signTex} roughness={0.62} />
        </mesh>

        {/* Paddock low rail fencing framing the horse yard (with grounded corner posts!) */}
        {[-9.8, 9.8].map((fz, i) => (
          <group key={`fence-s-${i}`}>
            <CuboidCollider args={[3.2, 0.7, 0.14]} position={[-8.8, 0.7, fz]} />
            <mesh position={[-8.8, 1.15, fz]} castShadow>
              <boxGeometry args={[6.4, 0.22, 0.2]} />
              <meshStandardMaterial color="#4D3726" roughness={0.92} />
            </mesh>
            <mesh position={[-8.8, 0.58, fz]} castShadow>
              <boxGeometry args={[6.4, 0.22, 0.2]} />
              <meshStandardMaterial color="#4D3726" roughness={0.92} />
            </mesh>
            {[-11.8, -8.8, -5.8].map((px) => (
              <mesh key={`fp-${i}-${px}`} position={[px, 0.72, fz]} castShadow>
                <boxGeometry args={[0.26, 1.44, 0.26]} />
                <meshStandardMaterial color="#38271B" roughness={0.94} />
              </mesh>
            ))}
          </group>
        ))}
      </RigidBody>

      {/* Hay bales & wooden water trough for lived-in stable atmosphere */}
      {[
        [2.8, 0.55, -7.2, 0.15],
        [2.8, 0.55, 7.1, -0.2],
        [1.4, 0.55, -7.5, 0.4],
        [3.1, 1.45, -7.2, 0.05],
      ].map(([hx, hy, hz, hr], i) => (
        <mesh key={`hay-${i}`} position={[hx, hy, hz]} rotation={[0, hr, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.95, 1.1]} />
          <meshStandardMaterial color="#A88E4A" roughness={0.96} />
        </mesh>
      ))}
      <group position={[-9.5, 0, -6.2]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 0.9, 2.8]} />
          <meshStandardMaterial color="#433022" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.84, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.15, 2.5]} />
          <meshStandardMaterial color="#3A5F6B" roughness={0.18} metalness={0.18} />
        </mesh>
      </group>

      {/* Warm subtle stable entrance lanterns + soft interior fill light */}
      {[-6.2, 6.2].map((lz) => (
        <mesh key={`lan-${lz}`} position={[-5.95, 6.2, lz]}>
          <sphereGeometry args={[0.28, 8, 8]} />
          <meshStandardMaterial color="#FFE2A8" emissive="#D49A4A" emissiveIntensity={1.5} />
        </mesh>
      ))}
      <pointLight position={[-1.5, 5.2, 0]} color="#FFD699" intensity={42} distance={28} decay={1.4} />
      {/* Subtle amber beacon marker so players spot the Barn from across the plaza */}
      <mesh position={[-5.8, 13.8, 0]}>
        <cylinderGeometry args={[0.12, 0.55, 10, 8, 1, true]} />
        <meshBasicMaterial color="#DFB86B" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}
