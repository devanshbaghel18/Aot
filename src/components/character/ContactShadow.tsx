import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

let sharedShadowTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(10, 10, 10, 0.56)');
  g.addColorStop(0.55, 'rgba(10, 10, 10, 0.28)');
  g.addColorStop(1, 'rgba(10, 10, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  sharedShadowTex = tex;
  return tex;
}

/**
 * Ultra-cheap grounded contact shadow decal (works even on Low quality with shadows off).
 */
export function ContactShadow({
  radius = 1.1,
  y = 0.09,
  opacity = 0.52,
}: {
  radius?: number;
  y?: number;
  opacity?: number;
}) {
  const tex = useMemo(() => getContactShadowTexture(), []);

  useEffect(() => {
    // Shared texture intentionally kept alive across mounts
  }, []);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} renderOrder={1}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={opacity}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
}
