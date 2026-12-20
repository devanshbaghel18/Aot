import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/gameConfig';
import { QUALITY_PRESETS } from '../../config/qualityConfig';
import { playerRuntime, useGameStore } from '../../state/gameStore';

const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  varying vec3 vWorldPosition;

  void main() {
    vec3 dir = normalize(vWorldPosition);
    float h = clamp(dir.y, 0.0, 1.0);

    // Restrained cinematic European daylight: pale cream mist -> steel slate -> deep charcoal-blue zenith
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, h));
    col = mix(col, uZenithColor, smoothstep(0.26, 0.92, h));

    float below = smoothstep(0.0, -0.22, dir.y);
    col = mix(col, vec3(0.66, 0.69, 0.68), below * 0.78);

    // Subtle natural sun glow (no harsh orange wash or blowout!)
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunDot, 10.0) * 0.16;
    col += vec3(0.98, 0.95, 0.88) * smoothstep(0.9972, 0.9993, sunDot) * 0.52;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SUN_DIRECTION = new THREE.Vector3(165, 138, 125).normalize();

function buildCloudTexture(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const cx = w * (0.22 + t * 0.56) + (rand() - 0.5) * 28;
    const cy = h * (0.58 - Math.sin(t * Math.PI) * 0.15) + (rand() - 0.5) * 16;
    const rx = 46 + rand() * 44;
    const ry = rx * (0.4 + rand() * 0.22);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, -rx * 0.22, 4, 0, 0, rx);
    g.addColorStop(0, 'rgba(232, 234, 230, 0.34)');
    g.addColorStop(0.55, 'rgba(188, 194, 196, 0.17)');
    g.addColorStop(1, 'rgba(148, 158, 164, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.14, w / 2, h / 2, w * 0.46);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.72, 'rgba(255,255,255,0.58)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CloudSpriteSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  speed: number;
  texIdx: number;
  opacity: number;
}

const BIRDS = Array.from({ length: 12 }, (_, i) => ({
  radius: 30 + (i % 4) * 16,
  height: 48 + (i % 4) * 10,
  speed: 0.16 + (i % 3) * 0.04,
  phase: (i / 12) * Math.PI * 2,
  centerX: i % 2 === 0 ? -8 : 10,
  centerZ: -46 + ((i % 3) - 1) * 18,
  scale: 0.8 + (i % 3) * 0.22,
}));

function SoaringBirds() {
  const refs = useRef<Array<THREE.Group | null>>([]);
  const lwRefs = useRef<Array<THREE.Mesh | null>>([]);
  const rwRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    BIRDS.forEach((b, i) => {
      const grp = refs.current[i];
      if (!grp) return;
      const a = t * b.speed + b.phase;
      grp.position.set(
        b.centerX + Math.cos(a) * b.radius,
        b.height + Math.sin(t * 0.65 + b.phase) * 3.0,
        b.centerZ + Math.sin(a) * b.radius,
      );
      grp.rotation.y = -a + Math.PI / 2;
      grp.rotation.z = 0.2;
      const flap = Math.sin(t * 4.8 + b.phase * 3) * 0.42;
      if (lwRefs.current[i]) lwRefs.current[i]!.rotation.z = flap;
      if (rwRefs.current[i]) rwRefs.current[i]!.rotation.z = -flap;
    });
  });

  return (
    <group name="soaring-birds">
      {BIRDS.map((b, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} scale={b.scale}>
          <mesh>
            <boxGeometry args={[0.18, 0.11, 0.78]} />
            <meshBasicMaterial color="#2C3236" />
          </mesh>
          <mesh ref={(el) => { lwRefs.current[i] = el; }} position={[-0.58, 0, 0.04]}>
            <boxGeometry args={[1.15, 0.05, 0.3]} />
            <meshBasicMaterial color="#2C3236" />
          </mesh>
          <mesh ref={(el) => { rwRefs.current[i] = el; }} position={[0.58, 0, 0.04]}>
            <boxGeometry args={[1.15, 0.05, 0.3]} />
            <meshBasicMaterial color="#2C3236" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Atmosphere() {
  const { gl, scene } = useThree();
  const cloudsGroupRef = useRef<THREE.Group>(null);
  const motesRef = useRef<THREE.Points>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const quality = useGameStore((s) => s.quality);
  const mood = useGameStore((s) => s.mood);
  const qCfg = QUALITY_PRESETS[quality];

  const moodPalette = useMemo(() => {
    if (mood === 'sunset') {
      return {
        zenith: '#2E3C54',
        mid: '#A86E5C',
        horizon: '#F0BC88',
        sun: '#FFE0B0',
        fog: '#D6AC8C',
        fogDensity: 0.00088,
        hemiSky: '#F2C69C',
        hemiGround: '#5A4538',
        hemiInt: 1.15,
        sunInt: 2.35,
        fillCol: '#8EA2BE',
        fillInt: 0.85,
      };
    }
    if (mood === 'night') {
      return {
        zenith: '#0B111C',
        mid: '#19283D',
        horizon: '#2C3D52',
        sun: '#BFD4EC',
        fog: '#1B2838',
        fogDensity: 0.00145,
        hemiSky: '#5C7FA8',
        hemiGround: '#1B1E24',
        hemiInt: 0.65,
        sunInt: 1.35,
        fillCol: '#385275',
        fillInt: 0.55,
      };
    }
    return {
      zenith: PALETTE.skyZenith,
      mid: PALETTE.skyMid,
      horizon: PALETTE.skyHorizon,
      sun: PALETTE.sunColor,
      fog: PALETTE.fogColor,
      fogDensity: 0.00095,
      hemiSky: '#CAD4DC',
      hemiGround: '#524E46',
      hemiInt: 1.08,
      sunInt: 2.25,
      fillCol: '#9BB2C8',
      fillInt: 0.82,
    };
  }, [mood]);

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenithColor: { value: new THREE.Color(PALETTE.skyZenith) },
          uMidColor: { value: new THREE.Color(PALETTE.skyMid) },
          uHorizonColor: { value: new THREE.Color(PALETTE.skyHorizon) },
          uSunColor: { value: new THREE.Color(PALETTE.sunGlow) },
          uSunDir: { value: SUN_DIRECTION.clone() },
        },
      }),
    [],
  );

  const cloudTextures = useMemo(
    () => [buildCloudTexture(101), buildCloudTexture(202), buildCloudTexture(303)],
    [],
  );

  const moteTexture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(244, 236, 214, 0.92)');
    g.addColorStop(0.45, 'rgba(220, 212, 194, 0.38)');
    g.addColorStop(1, 'rgba(200, 196, 184, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  const clouds = useMemo<CloudSpriteSpec[]>(() => {
    const specs: CloudSpriteSpec[] = [];
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 250 + (i % 5) * 72;
      const scale = 140 + (i % 4) * 52;
      specs.push({
        x: Math.cos(angle) * dist,
        y: 118 + (i % 4) * 28,
        z: Math.sin(angle) * dist,
        sx: scale * 2.0,
        sy: scale * 0.72,
        speed: 0.72 + (i % 3) * 0.45,
        texIdx: i % 3,
        opacity: 0.56 + (i % 3) * 0.1,
      });
    }
    return specs;
  }, []);

  const moteGeo = useMemo(() => {
    const count = 95;
    const pos = new Float32Array(count * 3);
    let s = 4242;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 90;
      pos[i * 3 + 1] = 1.2 + rand() * 14;
      pos[i * 3 + 2] = (rand() - 0.5) * 90 - 8;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      cloudTextures.forEach((t) => t.dispose());
      moteTexture.dispose();
      moteGeo.dispose();
    };
  }, [skyMaterial, cloudTextures, moteTexture, moteGeo]);

  useEffect(() => {
    skyMaterial.uniforms.uZenithColor.value.set(moodPalette.zenith);
    skyMaterial.uniforms.uMidColor.value.set(moodPalette.mid);
    skyMaterial.uniforms.uHorizonColor.value.set(moodPalette.horizon);
    skyMaterial.uniforms.uSunColor.value.set(moodPalette.sun);

    // Bake lightweight procedural Sky-Dome IBL environment map (0 ms/frame once baked!)
    // Gives steel blades, ODM canisters, Armored bronze plates, and wet Colossal muscle real reflections.
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 16, 10),
      skyMaterial,
    );
    envScene.add(envSky);
    const groundBounce = new THREE.Mesh(
      new THREE.SphereGeometry(19, 12, 6, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ color: moodPalette.hemiGround, side: THREE.BackSide }),
    );
    envScene.add(groundBounce);
    const rt = pmrem.fromScene(envScene, 0.04);
    const prevEnv = scene.environment;
    scene.environment = rt.texture;
    prevEnv?.dispose?.();
    envSky.geometry.dispose();
    groundBounce.geometry.dispose();
    (groundBounce.material as THREE.Material).dispose();
    pmrem.dispose();
  }, [gl, scene, skyMaterial, moodPalette]);

  useFrame(({ clock }, delta) => {
    // Player-following tight 160m shadow frustum (texel-snapped = ~5x sharper & faster GPU pass!)
    if (sunLightRef.current && qCfg.shadows) {
      const frustumSize = 160;
      const texelSize = frustumSize / qCfg.shadowMapSize;
      const px = Math.round(playerRuntime.position.x / texelSize) * texelSize;
      const pz = Math.round(playerRuntime.position.z / texelSize) * texelSize;
      const ox = mood === 'sunset' ? 140 : 115;
      const oy = mood === 'sunset' ? 68 : 135;
      const oz = mood === 'sunset' ? 120 : 95;
      sunLightRef.current.position.set(px + ox, oy, pz + oz);
      sunLightRef.current.target.position.set(px, 0, pz);
      sunLightRef.current.target.updateMatrixWorld();
    }

    if (useGameStore.getState().photoMode) return;
    const dt = Math.min(delta, 0.05);
    if (cloudsGroupRef.current) {
      cloudsGroupRef.current.children.forEach((child, idx) => {
        const speed = clouds[idx]?.speed ?? 1;
        child.position.x += speed * dt;
        if (child.position.x > 640) child.position.x = -640;
      });
    }
    if (motesRef.current) {
      const t = clock.getElapsedTime();
      motesRef.current.rotation.y = t * 0.014;
      motesRef.current.position.y = Math.sin(t * 0.35) * 0.4;
    }
  });

  return (
    <>
      <color attach="background" args={[moodPalette.fog]} />
      <fogExp2 attach="fog" args={[moodPalette.fog, moodPalette.fogDensity]} />

      {/* Natural cinematic European daylight sky dome */}
      <mesh material={skyMaterial} scale={1520} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
      </mesh>

      {/* Mood-balanced hemisphere ambient */}
      <hemisphereLight args={[moodPalette.hemiSky, moodPalette.hemiGround, moodPalette.hemiInt]} />

      {/* Tight player-following shadow frustum: 5x sharper shadows & faster rasterization */}
      <directionalLight
        ref={sunLightRef}
        position={mood === 'sunset' ? [140, 68, 120] : [115, 135, 95]}
        intensity={moodPalette.sunInt}
        color={moodPalette.sun}
        castShadow={qCfg.shadows}
        shadow-mapSize={[qCfg.shadowMapSize, qCfg.shadowMapSize]}
        shadow-camera-near={15}
        shadow-camera-far={420}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-bias={-0.0006}
        shadow-normalBias={0.07}
      />

      {/* Fill light */}
      <directionalLight position={[-155, 96, -150]} intensity={moodPalette.fillInt} color={moodPalette.fillCol} />

      {qCfg.showDistantDetails && (
        <group ref={cloudsGroupRef}>
          {clouds.map((c, idx) => (
            <sprite key={idx} position={[c.x, c.y, c.z]} scale={[c.sx, c.sy, 1]}>
              <spriteMaterial
                map={cloudTextures[c.texIdx]}
                transparent
                opacity={c.opacity}
                depthWrite={false}
              />
            </sprite>
          ))}
        </group>
      )}

      <SoaringBirds />

      {/* Subtle circular cream dust motes catching light */}
      <points ref={motesRef} geometry={moteGeo}>
        <pointsMaterial
          map={moteTexture}
          color="#EDE5D2"
          size={0.38}
          transparent
          opacity={0.42}
          sizeAttenuation
          depthWrite={false}
        />
      </points>
    </>
  );
}
