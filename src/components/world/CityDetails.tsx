import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CITY_LAYOUT } from '../../data/cityLayout';
import { QUALITY_PRESETS } from '../../config/qualityConfig';
import { useGameStore } from '../../state/gameStore';

const _dummy = new THREE.Object3D();

export function CityDetails() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const pineLowRef = useRef<THREE.InstancedMesh>(null);
  const pineMidRef = useRef<THREE.InstancedMesh>(null);
  const pineTopRef = useRef<THREE.InstancedMesh>(null);
  const broadMainRef = useRef<THREE.InstancedMesh>(null);
  const broadSubRef = useRef<THREE.InstancedMesh>(null);
  const lampPostRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const flagRefs = useRef<Array<THREE.Mesh | null>>([]);
  const quality = useGameStore((s) => s.quality);
  const qCfg = QUALITY_PRESETS[quality];
  void qCfg;

  const { pineTrees, broadTrees } = useMemo(
    () => ({
      pineTrees: CITY_LAYOUT.trees.filter((t) => t.kind === 'pine'),
      broadTrees: CITY_LAYOUT.trees.filter((t) => t.kind === 'broad'),
    }),
    [],
  );

  // Populate multi-tier instanced tree & streetlamp transforms once
  useEffect(() => {
    const allTrees = CITY_LAYOUT.trees;
    if (trunkRef.current) {
      allTrees.forEach((t, i) => {
        _dummy.position.set(t.x, 1.9 * t.scale, t.z);
        _dummy.rotation.set(0, i * 0.7, 0);
        _dummy.scale.set(t.scale, t.scale, t.scale);
        _dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }

    // Layered 3-tier conifer pines (zero naked primitive single-cone silhouettes!)
    if (pineLowRef.current && pineMidRef.current && pineTopRef.current) {
      pineTrees.forEach((t, i) => {
        _dummy.rotation.set(0, i * 1.1, 0);
        _dummy.position.set(t.x, 4.4 * t.scale, t.z);
        _dummy.scale.set(t.scale * 1.15, t.scale * 0.85, t.scale * 1.15);
        _dummy.updateMatrix();
        pineLowRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.rotation.set(0, i * 1.1 + 0.45, 0);
        _dummy.position.set(t.x, 6.4 * t.scale, t.z);
        _dummy.scale.set(t.scale * 0.86, t.scale * 0.78, t.scale * 0.86);
        _dummy.updateMatrix();
        pineMidRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.rotation.set(0, i * 1.1 + 0.9, 0);
        _dummy.position.set(t.x, 8.2 * t.scale, t.z);
        _dummy.scale.set(t.scale * 0.56, t.scale * 0.68, t.scale * 0.56);
        _dummy.updateMatrix();
        pineTopRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      pineLowRef.current.instanceMatrix.needsUpdate = true;
      pineMidRef.current.instanceMatrix.needsUpdate = true;
      pineTopRef.current.instanceMatrix.needsUpdate = true;
    }

    // Organic 2-cluster broadleaf canopies
    if (broadMainRef.current && broadSubRef.current) {
      broadTrees.forEach((t, i) => {
        _dummy.rotation.set(0.2, i * 0.9, 0.1);
        _dummy.position.set(t.x, 5.1 * t.scale, t.z);
        _dummy.scale.set(t.scale * 1.12, t.scale * 0.92, t.scale * 1.12);
        _dummy.updateMatrix();
        broadMainRef.current!.setMatrixAt(i, _dummy.matrix);

        const ox = Math.cos(i * 1.7) * 0.95 * t.scale;
        const oz = Math.sin(i * 1.7) * 0.95 * t.scale;
        _dummy.position.set(t.x + ox, 4.7 * t.scale, t.z + oz);
        _dummy.scale.set(t.scale * 0.78, t.scale * 0.72, t.scale * 0.78);
        _dummy.updateMatrix();
        broadSubRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      broadMainRef.current.instanceMatrix.needsUpdate = true;
      broadSubRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lampPostRef.current && lampBulbRef.current) {
      CITY_LAYOUT.lamps.forEach((l, i) => {
        _dummy.position.set(l.x, 2.15, l.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        lampPostRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(l.x, 4.45, l.z);
        _dummy.updateMatrix();
        lampBulbRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      lampPostRef.current.instanceMatrix.needsUpdate = true;
      lampBulbRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [pineTrees, broadTrees]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < CITY_LAYOUT.flags.length; i++) {
      const mesh = flagRefs.current[i];
      if (!mesh) continue;
      const phase = CITY_LAYOUT.flags[i].phase;
      mesh.rotation.z = Math.sin(t * 2.2 + phase) * 0.12;
      mesh.rotation.x = Math.cos(t * 1.7 + phase * 1.3) * 0.06;
    }
  });

  return (
    <group name="city-details">
      <instancedMesh ref={trunkRef} args={[undefined, undefined, CITY_LAYOUT.trees.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.48, 4.0, 7]} />
        <meshStandardMaterial color="#453528" roughness={0.96} />
      </instancedMesh>

      {/* 3-tier layered conifer pines */}
      <instancedMesh ref={pineLowRef} args={[undefined, undefined, pineTrees.length]} castShadow receiveShadow>
        <coneGeometry args={[2.5, 4.2, 7]} />
        <meshStandardMaterial color="#2D422E" roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={pineMidRef} args={[undefined, undefined, pineTrees.length]} castShadow receiveShadow>
        <coneGeometry args={[2.2, 3.8, 7]} />
        <meshStandardMaterial color="#344B34" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={pineTopRef} args={[undefined, undefined, pineTrees.length]} castShadow>
        <coneGeometry args={[1.8, 3.4, 7]} />
        <meshStandardMaterial color="#3B553B" roughness={0.9} />
      </instancedMesh>

      {/* Organic 2-cluster broadleaf trees */}
      <instancedMesh ref={broadMainRef} args={[undefined, undefined, broadTrees.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[2.35, 1]} />
        <meshStandardMaterial color="#415836" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={broadSubRef} args={[undefined, undefined, broadTrees.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[2.0, 1]} />
        <meshStandardMaterial color="#4B633D" roughness={0.9} />
      </instancedMesh>

      {/* Street lamps */}
      <instancedMesh ref={lampPostRef} args={[undefined, undefined, CITY_LAYOUT.lamps.length]} castShadow>
        <cylinderGeometry args={[0.09, 0.14, 4.3, 6]} />
        <meshStandardMaterial color="#262A2E" roughness={0.55} metalness={0.72} />
      </instancedMesh>
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, CITY_LAYOUT.lamps.length]}>
        <sphereGeometry args={[0.21, 8, 8]} />
        <meshStandardMaterial color="#F2E4C4" emissive="#D49A4A" emissiveIntensity={1.25} />
      </instancedMesh>

      {/* Waving banners */}
      {CITY_LAYOUT.flags.map((flag, i) => (
        <group key={i} position={[flag.x, flag.y, flag.z]} rotation={[0, flag.rotationY, 0]}>
          <mesh position={[0, flag.height * 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 1.85, 6]} />
            <meshStandardMaterial color="#9F834B" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh ref={(el) => { flagRefs.current[i] = el; }}>
            <planeGeometry args={[1.5, flag.height, 1, 2]} />
            <meshStandardMaterial color={flag.color} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* Removed redundant square dust Points — Atmosphere.tsx renders soft circular bokeh motes */}
    </group>
  );
}
