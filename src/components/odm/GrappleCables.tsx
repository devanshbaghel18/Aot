import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ODM_CONFIG } from '../../config/gameConfig';
import { playerRuntime } from '../../state/gameStore';
import type { HookSide } from '../../systems/grappling/grappleTypes';

const SEGMENTS = 14;
const _up = new THREE.Vector3(0, 1, 0);
const _diff = new THREE.Vector3();
const _tip = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _quat = new THREE.Quaternion();

function SingleCable({ side }: { side: HookSide }) {
  const lineRef = useRef<THREE.Line>(null);
  const anchorGroupRef = useRef<THREE.Group>(null);
  const sparkRingRef = useRef<THREE.Mesh>(null);
  const coreTubeRef = useRef<THREE.Mesh>(null);

  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((SEGMENTS + 1) * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#B8C0C7',
      transparent: true,
      opacity: 0.9,
    });
    return new THREE.Line(geo, mat);
  }, []);

  useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [lineObj]);

  useFrame(({ clock }) => {
    const hook = playerRuntime.hooks[side];
    const origin =
      side === 'left' ? playerRuntime.leftNozzleWorld : playerRuntime.rightNozzleWorld;

    if (!hook.attached) {
      if (lineRef.current) lineRef.current.visible = false;
      if (anchorGroupRef.current) anchorGroupRef.current.visible = false;
      if (coreTubeRef.current) coreTubeRef.current.visible = false;
      return;
    }

    const t = clock.getElapsedTime();
    const fullDist = Math.max(origin.distanceTo(hook.anchor), 0.01);
    const travelTime = Math.min(0.14, fullDist / ODM_CONFIG.hookProjectileSpeed);
    const zipProgress = Math.min(1, hook.shootTime / Math.max(travelTime, 0.02));

    // Tip travels fast from launcher muzzle to exact anchor surface!
    _tip.lerpVectors(origin, hook.anchor, zipProgress);

    if (lineRef.current) {
      lineRef.current.visible = true;
      const attr = lineObj.geometry.getAttribute('position') as THREE.BufferAttribute;
      _diff.subVectors(_tip, origin);

      _perp.crossVectors(_diff, _up);
      if (_perp.lengthSq() < 0.0001) _perp.set(1, 0, 0);
      _perp.normalize();

      const shootWhip = Math.exp(-hook.shootTime * 18) * 0.75;
      const slack = (1 - hook.tension) * Math.min(fullDist * 0.02, 0.65);

      for (let i = 0; i <= SEGMENTS; i++) {
        const f = i / SEGMENTS;
        const arc = Math.sin(f * Math.PI);
        const whip = Math.sin(f * Math.PI * 2 + t * 32) * shootWhip * arc;
        attr.setXYZ(
          i,
          origin.x + _diff.x * f + _perp.x * whip,
          origin.y + _diff.y * f - slack * arc,
          origin.z + _diff.z * f + _perp.z * whip,
        );
      }
      attr.needsUpdate = true;
    }

    // Crisp realistic gunmetal steel wire core (no neon glow!)
    if (coreTubeRef.current) {
      coreTubeRef.current.visible = true;
      _diff.subVectors(_tip, origin);
      const len = Math.max(_diff.length(), 0.01);
      coreTubeRef.current.position.copy(origin).addScaledVector(_diff, 0.5);
      _quat.setFromUnitVectors(_up, _diff.normalize());
      coreTubeRef.current.quaternion.copy(_quat);
      const thickness = 0.022 + hook.tension * 0.012;
      coreTubeRef.current.scale.set(thickness, len, thickness);
    }

    // Iron grapple piton embedded flush along surface normal upon arrival
    if (anchorGroupRef.current) {
      anchorGroupRef.current.visible = zipProgress >= 0.92;
      anchorGroupRef.current.position.copy(hook.anchor);
      _quat.setFromUnitVectors(_up, hook.normal);
      anchorGroupRef.current.quaternion.copy(_quat);
    }

    if (sparkRingRef.current) {
      const impactAge = hook.shootTime - travelTime;
      const flashLife = Math.min(Math.max(impactAge, 0) / 0.18, 1);
      sparkRingRef.current.visible = impactAge >= 0 && flashLife < 1;
      const s = 0.35 + flashLife * 1.45;
      sparkRingRef.current.scale.set(s, s, s);
      const mat = sparkRingRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - flashLife) * 0.65;
    }
  });

  return (
    <group>
      <primitive ref={lineRef} object={lineObj} visible={false} />
      <mesh ref={coreTubeRef} visible={false}>
        <cylinderGeometry args={[1, 1, 1, 5]} />
        <meshStandardMaterial color="#596068" metalness={0.88} roughness={0.28} />
      </mesh>
      <group ref={anchorGroupRef} visible={false}>
        <mesh position={[0, 0.14, 0]}>
          <coneGeometry args={[0.14, 0.52, 4]} />
          <meshStandardMaterial color="#8F969E" metalness={0.9} roughness={0.28} />
        </mesh>
        <mesh ref={sparkRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[0.28, 0.44, 16]} />
          <meshBasicMaterial
            color="#E8D7B0"
            transparent
            opacity={0.65}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

export function GrappleCables() {
  return (
    <group name="grapple-cables">
      <SingleCable side="left" />
      <SingleCable side="right" />
    </group>
  );
}
