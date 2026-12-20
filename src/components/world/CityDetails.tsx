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

  // Procedural organic leaf-dappled foliage & rough bark maps (kills Lego green-ball/cone look!)
  const { foliageGeo, pineGeo, foliageMap, foliageBump, barkMap } = useMemo(() => {
    const fGeo = new THREE.IcosahedronGeometry(2.15, 2);
    const pos = fGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 1 + Math.sin(x * 2.1 + y * 1.7) * 0.16 + Math.cos(z * 2.4 - x * 1.5) * 0.12;
      pos.setXYZ(i, x * n, y * n * 0.88, z * n);
    }
    fGeo.computeVertexNormals();

    const pGeo = new THREE.ConeGeometry(2.45, 4.1, 10, 2);
    const pPos = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const y = pPos.getY(i);
      const z = pPos.getZ(i);
      const n = 1 + Math.sin(Math.atan2(z, x) * 5 + y * 1.4) * 0.14;
      pPos.setXYZ(i, x * n, y, z * n);
    }
    pGeo.computeVertexNormals();

    const fc = document.createElement('canvas');
    fc.width = fc.height = 256;
    const fCtx = fc.getContext('2d')!;
    const fb = document.createElement('canvas');
    fb.width = fb.height = 256;
    const fbCtx = fb.getContext('2d')!;
    fCtx.fillStyle = '#33482C';
    fCtx.fillRect(0, 0, 256, 256);
    fbCtx.fillStyle = '#606060';
    fbCtx.fillRect(0, 0, 256, 256);
    let s = 31415;
    const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 650; i++) {
      const lx = rand() * 256;
      const ly = rand() * 256;
      const lr = 4 + rand() * 9;
      fCtx.fillStyle = rand() > 0.5 ? `rgba(${72 + Math.floor(rand() * 32)}, ${98 + Math.floor(rand() * 36)}, ${52 + Math.floor(rand() * 24)}, 0.72)` : `rgba(34, 48, 28, 0.75)`;
      fCtx.beginPath();
      fCtx.ellipse(lx, ly, lr, lr * 0.58, rand() * Math.PI, 0, Math.PI * 2);
      fCtx.fill();
      const bv = Math.floor(75 + rand() * 145);
      fbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      fbCtx.beginPath();
      fbCtx.arc(lx, ly, lr * 0.75, 0, Math.PI * 2);
      fbCtx.fill();
    }
    const fMap = new THREE.CanvasTexture(fc);
    fMap.colorSpace = THREE.SRGBColorSpace;
    fMap.wrapS = fMap.wrapT = THREE.RepeatWrapping;
    const fBump = new THREE.CanvasTexture(fb);
    fBump.wrapS = fBump.wrapT = THREE.RepeatWrapping;

    const bc = document.createElement('canvas');
    bc.width = bc.height = 128;
    const bCtx = bc.getContext('2d')!;
    bCtx.fillStyle = '#4B3A2C';
    bCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 90; i++) {
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(32,24,18,0.45)' : 'rgba(98,78,58,0.28)';
      bCtx.fillRect(rand() * 128, 0, 2 + rand() * 4, 128);
    }
    const bMap = new THREE.CanvasTexture(bc);
    bMap.colorSpace = THREE.SRGBColorSpace;
    return { foliageGeo: fGeo, pineGeo: pGeo, foliageMap: fMap, foliageBump: fBump, barkMap: bMap };
  }, []);

  useEffect(() => () => {
    foliageGeo.dispose();
    pineGeo.dispose();
    foliageMap.dispose();
    foliageBump.dispose();
    barkMap.dispose();
  }, [foliageGeo, pineGeo, foliageMap, foliageBump, barkMap]);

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
      <instancedMesh ref={trunkRef} args={[undefined, undefined, CITY_LAYOUT.trees.length]} receiveShadow frustumCulled={false}>
        <cylinderGeometry args={[0.24, 0.52, 4.0, 8]} />
        <meshStandardMaterial map={barkMap} color="#6B5644" roughness={0.95} />
      </instancedMesh>

      {/* Organic serrated multi-tier conifer pines */}
      <instancedMesh ref={pineLowRef} args={[pineGeo, undefined, pineTrees.length]} receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={foliageMap} bumpMap={foliageBump} bumpScale={0.18} color="#8CA086" roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={pineMidRef} args={[pineGeo, undefined, pineTrees.length]} frustumCulled={false}>
        <meshStandardMaterial map={foliageMap} bumpMap={foliageBump} bumpScale={0.16} color="#9BB094" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={pineTopRef} args={[pineGeo, undefined, pineTrees.length]} frustumCulled={false}>
        <meshStandardMaterial map={foliageMap} bumpMap={foliageBump} bumpScale={0.14} color="#AABEA2" roughness={0.9} />
      </instancedMesh>

      {/* Irregular organic leaf-dappled broadleaf canopies */}
      <instancedMesh ref={broadMainRef} args={[foliageGeo, undefined, broadTrees.length]} receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={foliageMap} bumpMap={foliageBump} bumpScale={0.22} color="#B4C49F" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={broadSubRef} args={[foliageGeo, undefined, broadTrees.length]} frustumCulled={false}>
        <meshStandardMaterial map={foliageMap} bumpMap={foliageBump} bumpScale={0.2} color="#C4D4AB" roughness={0.9} />
      </instancedMesh>

      {/* Street lamps */}
      <instancedMesh ref={lampPostRef} args={[undefined, undefined, CITY_LAYOUT.lamps.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.09, 0.14, 4.3, 5]} />
        <meshStandardMaterial color="#262A2E" roughness={0.55} metalness={0.72} />
      </instancedMesh>
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, CITY_LAYOUT.lamps.length]} frustumCulled={false}>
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
