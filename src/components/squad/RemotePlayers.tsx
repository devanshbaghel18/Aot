import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOADOUTS } from '../../config/loadouts';
import { playerRuntime, useGameStore } from '../../state/gameStore';
import { netClient, netRuntime, useNetStore } from '../../systems/multiplayer/netClient';
import { voiceChat } from '../../systems/multiplayer/voiceChat';

const _up = new THREE.Vector3(0, 1, 0);
const _diff = new THREE.Vector3();
const _quat = new THREE.Quaternion();

function makeLabelTexture(text: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(12, 16, 18, 0.8)';
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FBF4E4';
  ctx.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function RemoteScoutAvatar({ peerId, name }: { peerId: string; name: string }) {
  const rootRef = useRef<THREE.Group>(null);
  const leftCableRef = useRef<THREE.Mesh>(null);
  const rightCableRef = useRef<THREE.Mesh>(null);
  const speakDotRef = useRef<THREE.Mesh>(null);
  const alertSpriteRef = useRef<THREE.Sprite>(null);
  const labelSpriteRef = useRef<THREE.Sprite>(null);
  const titanGroupRef = useRef<THREE.Group>(null);
  const scoutBodyRef = useRef<THREE.Group>(null);

  const recInit = netRuntime.remotePlayers.get(peerId);
  const accent = LOADOUTS[recInit?.state.ld ?? 'scout'].accent;
  const labelTex = useMemo(() => makeLabelTexture(name, accent), [name, accent]);
  const helpTex = useMemo(() => makeLabelTexture('HELP! / REVIVE', '#FF5A4E'), []);
  const posRef = useRef(new THREE.Vector3(0, 2, -76));

  useEffect(
    () => () => {
      labelTex.dispose();
      helpTex.dispose();
    },
    [labelTex, helpTex],
  );

  useFrame((_, delta) => {
    const rec = netRuntime.remotePlayers.get(peerId);
    const root = rootRef.current;
    if (!rec || !root) return;
    const dt = Math.min(delta, 0.08);
    const lerpT = Math.min(1, dt * 14);

    posRef.current.x = THREE.MathUtils.lerp(posRef.current.x, rec.targetPos[0], lerpT);
    posRef.current.y = THREE.MathUtils.lerp(posRef.current.y, rec.targetPos[1], lerpT);
    posRef.current.z = THREE.MathUtils.lerp(posRef.current.z, rec.targetPos[2], lerpT);
    root.position.set(posRef.current.x, posRef.current.y - 0.9, posRef.current.z);

    let yawDiff = rec.targetYaw - root.rotation.y;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    root.rotation.y += yawDiff * lerpT;

    const isTitan = Boolean(rec.state.sh);
    if (scoutBodyRef.current) scoutBodyRef.current.visible = !isTitan;
    if (titanGroupRef.current) titanGroupRef.current.visible = isTitan;
    if (labelSpriteRef.current) labelSpriteRef.current.position.y = isTitan ? 16.8 : 2.55;
    if (speakDotRef.current) {
      speakDotRef.current.position.y = isTitan ? 16.8 : 2.55;
      speakDotRef.current.visible = netRuntime.speakingPeers.has(peerId);
    }
    if (alertSpriteRef.current) {
      alertSpriteRef.current.position.y = isTitan ? 17.8 : 3.25;
      alertSpriteRef.current.visible = Boolean(rec.state.dn || (rec.state.gr !== null && rec.state.gr !== undefined));
    }

    // Update live remote grappling cables in world space!
    const updateCable = (mesh: THREE.Mesh | null, anchor: [number, number, number] | null | undefined) => {
      if (!mesh) return;
      if (!anchor) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const sx = posRef.current.x;
      const sy = posRef.current.y + 0.35;
      const sz = posRef.current.z;
      _diff.set(anchor[0] - sx, anchor[1] - sy, anchor[2] - sz);
      const len = Math.max(_diff.length(), 0.05);
      mesh.position.set(sx + _diff.x * 0.5, sy + _diff.y * 0.5, sz + _diff.z * 0.5);
      _quat.setFromUnitVectors(_up, _diff.normalize());
      mesh.quaternion.copy(_quat);
      mesh.scale.set(0.032, len, 0.032);
    };
    updateCable(leftCableRef.current, rec.state.lh);
    updateCable(rightCableRef.current, rec.state.rh);
  });

  return (
    <>
      <group ref={rootRef} name={`remote-scout-${peerId}`}>
        {/* Human Scout silhouette with olive Survey Corps cloak & loadout accent */}
        <group ref={scoutBodyRef}>
          <mesh position={[0, 0.92, 0]} castShadow>
            <capsuleGeometry args={[0.24, 0.56, 5, 8]} />
            <meshStandardMaterial color="#2D3E30" roughness={0.86} />
          </mesh>
          <mesh position={[0, 1.05, 0.14]} scale={[1.15, 1.1, 0.45]}>
            <boxGeometry args={[0.42, 0.65, 0.25]} />
            <meshStandardMaterial color="#28382B" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.62, 0]}>
            <sphereGeometry args={[0.22, 8, 8]} />
            <meshStandardMaterial color="#E6C5AE" roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.69, -0.02]}>
            <sphereGeometry args={[0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#1C1815" roughness={0.95} />
          </mesh>
          {/* Loadout accent shoulder strip */}
          <mesh position={[0, 1.32, 0.2]}>
            <boxGeometry args={[0.38, 0.09, 0.08]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        </group>

        {/* Sculpted remote Attack Titan silhouette when teammate shifts [T]! */}
        <group ref={titanGroupRef} visible={false} scale={15}>
          {([-1, 1] as const).map((side) => (
            <mesh key={`rl-${side}`} position={[side * 0.095, 0.24, 0]} castShadow>
              <capsuleGeometry args={[0.048, 0.34, 5, 8]} />
              <meshStandardMaterial color="#C99B80" roughness={0.68} />
            </mesh>
          ))}
          <mesh position={[0, 0.64, 0]} scale={[1.32, 1.0, 0.72]} castShadow>
            <cylinderGeometry args={[0.14, 0.1, 0.38, 10]} />
            <meshStandardMaterial color="#C99B80" roughness={0.66} />
          </mesh>
          {([-1, 1] as const).map((side) => (
            <mesh key={`ra-${side}`} position={[side * 0.19, 0.56, 0]} castShadow>
              <capsuleGeometry args={[0.036, 0.32, 5, 8]} />
              <meshStandardMaterial color="#C99B80" roughness={0.68} />
            </mesh>
          ))}
          <group position={[0, 0.92, 0.02]}>
            <mesh scale={[0.92, 1.1, 0.98]}>
              <sphereGeometry args={[0.074, 10, 8]} />
              <meshStandardMaterial color="#C99B80" roughness={0.66} />
            </mesh>
            <mesh position={[0, 0.03, -0.015]} scale={[1.06, 0.92, 1.06]}>
              <sphereGeometry args={[0.076, 8, 7, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
              <meshStandardMaterial color="#171412" roughness={0.95} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={`re-${side}`} position={[side * 0.025, 0.008, -0.064]}>
                <sphereGeometry args={[0.0085, 6, 6]} />
                <meshBasicMaterial color="#4DFF9B" />
              </mesh>
            ))}
          </group>
        </group>

        {/* Overhead Callsign */}
        <sprite ref={labelSpriteRef} position={[0, 2.55, 0]} scale={[2.6, 0.65, 1]}>
          <spriteMaterial map={labelTex} transparent depthWrite={false} />
        </sprite>

        {/* Speaking Green Dot */}
        <mesh ref={speakDotRef} visible={false} position={[1.45, 2.55, 0]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshBasicMaterial color="#4DFF9B" />
        </mesh>

        {/* Red HELP / REVIVE alert badge */}
        <sprite ref={alertSpriteRef} visible={false} position={[0, 3.25, 0]} scale={[3.0, 0.72, 1]}>
          <spriteMaterial map={helpTex} transparent depthWrite={false} />
        </sprite>
      </group>

      {/* World-space grappling cables */}
      <mesh ref={leftCableRef} visible={false}>
        <cylinderGeometry args={[1, 1, 1, 4]} />
        <meshBasicMaterial color="#8EE6F2" />
      </mesh>
      <mesh ref={rightCableRef} visible={false}>
        <cylinderGeometry args={[1, 1, 1, 4]} />
        <meshBasicMaterial color="#FFE08A" />
      </mesh>
    </>
  );
}

/**
 * Syncs local Scout state (~15 Hz), drives spatial proximity voice audio,
 * and renders up to 4 live remote teammates with interpolated positions & cables.
 */
export function RemotePlayers() {
  const members = useNetStore((s) => s.members);
  const selfId = useNetStore((s) => s.selfId);
  const inMatch = useNetStore((s) => s.inMatch);
  const roomCode = useNetStore((s) => s.roomCode);
  const sendAccum = useRef(0);
  const [, setSyncTick] = useState(0);

  // Lightly refresh roster-to-record binding when peers connect/move
  useEffect(() => {
    if (!roomCode || !inMatch) return;
    const id = window.setInterval(() => setSyncTick((t) => t + 1), 600);
    return () => window.clearInterval(id);
  }, [roomCode, inMatch]);

  useFrame((_, delta) => {
    if (!netClient.isCoopActive()) return;
    const dt = Math.min(delta, 0.1);
    voiceChat.updateSpatialAudio(playerRuntime.position, playerRuntime.yaw);

    sendAccum.current += dt;
    if (sendAccum.current < 0.066) return; // ~15 Hz outbound state
    sendAccum.current = 0;

    const store = useGameStore.getState();
    netClient.sendState({
      x: Number(playerRuntime.position.x.toFixed(2)),
      y: Number(playerRuntime.position.y.toFixed(2)),
      z: Number(playerRuntime.position.z.toFixed(2)),
      yaw: Number(playerRuntime.characterYaw.toFixed(2)),
      vx: Number(playerRuntime.velocity.x.toFixed(1)),
      vy: Number(playerRuntime.velocity.y.toFixed(1)),
      vz: Number(playerRuntime.velocity.z.toFixed(1)),
      st: playerRuntime.traversalState,
      hp: Math.round(playerRuntime.health),
      mhp: Math.round(playerRuntime.maxHealth),
      ld: store.loadout,
      oh: playerRuntime.onHorse || undefined,
      sh: playerRuntime.shifterActive || undefined,
      sl: playerRuntime.slashTimer > 0 || undefined,
      dn: store.isDead || undefined,
      gr: playerRuntime.grabbedByTitanId,
      lh: playerRuntime.hooks.left.attached
        ? [
            Number(playerRuntime.hooks.left.anchor.x.toFixed(1)),
            Number(playerRuntime.hooks.left.anchor.y.toFixed(1)),
            Number(playerRuntime.hooks.left.anchor.z.toFixed(1)),
          ]
        : null,
      rh: playerRuntime.hooks.right.attached
        ? [
            Number(playerRuntime.hooks.right.anchor.x.toFixed(1)),
            Number(playerRuntime.hooks.right.anchor.y.toFixed(1)),
            Number(playerRuntime.hooks.right.anchor.z.toFixed(1)),
          ]
        : null,
    });
  });

  if (!roomCode || !inMatch) return null;

  const remoteList = members.filter((m) => m.id !== selfId);
  return (
    <group name="remote-players">
      {remoteList.map((m) => (
        <RemoteScoutAvatar key={m.id} peerId={m.id} name={m.name} />
      ))}
    </group>
  );
}
