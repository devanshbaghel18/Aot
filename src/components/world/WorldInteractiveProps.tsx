import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  playerRuntime,
  triggerDebrisBurst,
  triggerSparkBurst,
  triggerSteamBurst,
  useGameStore,
} from '../../state/gameStore';
import { liveTitans } from '../../systems/titans/titanTypes';
import { soundEngine } from '../../systems/audio/soundEngine';

const CRANE_POSITIONS: Array<[number, number]> = [
  [-26, 250],
  [26, 250],
];

const STALL_POSITIONS: Array<[number, number]> = [
  [-22, 195],
  [22, 195],
  [-30, 120],
  [30, 120],
  [-26, 40],
  [26, 40],
];

const DECK_MIN_Y = 1.6;
const DECK_MAX_Y = 50.6;
const GANTRY_TOP_Y = 56.2;

const BRACE_LEVELS = [10, 20, 30, 40, 50];

/**
 * - 2 Timber Pulley-Gantry Wall Lift Cranes with kinematic Rapier deck colliders,
 *   animated counterweight blocks, revolving iron sheaves, and taut moving hemp ropes.
 * - 6 Destructible wooden market stalls/barricades that shatter into pooled timber debris!
 */
export function WorldInteractiveProps() {
  const deckBodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const counterweightRefs = useRef<Array<THREE.Mesh | null>>([]);
  const ropeFrontLRefs = useRef<Array<THREE.Mesh | null>>([]);
  const ropeFrontRRefs = useRef<Array<THREE.Mesh | null>>([]);
  const ropeCWRefs = useRef<Array<THREE.Mesh | null>>([]);
  const wheelLRefs = useRef<Array<THREE.Mesh | null>>([]);
  const wheelRRefs = useRef<Array<THREE.Mesh | null>>([]);
  const stallRefs = useRef<Array<THREE.Group | null>>([]);

  const craneHeights = useRef<number[]>([DECK_MIN_Y, DECK_MIN_Y]);
  const wheelAngles = useRef<number[]>([0, 0]);
  const stallBroken = useRef<boolean[]>(STALL_POSITIONS.map(() => false));

  useFrame((_, delta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing' || store.photoMode || store.paused) return;
    const dt = Math.min(delta, 0.05);

    // 1. Update Wall Lift Cranes via kinematic Rapier bodies (no pendingKnockback hack!)
    CRANE_POSITIONS.forEach(([cx, cz], i) => {
      const rb = deckBodyRefs.current[i];
      const curY = craneHeights.current[i];

      const onPad =
        Math.hypot(playerRuntime.position.x - cx, playerRuntime.position.z - cz) < 4.2 &&
        playerRuntime.position.y >= curY - 1.0 &&
        playerRuntime.position.y <= curY + 3.6;

      let nextY = curY;
      if (onPad && curY < DECK_MAX_Y) {
        nextY = Math.min(DECK_MAX_Y, curY + 14.5 * dt);
      } else if (!onPad && curY > DECK_MIN_Y) {
        nextY = Math.max(DECK_MIN_Y, curY - 8.2 * dt);
      }
      const dy = nextY - curY;
      craneHeights.current[i] = nextY;

      if (rb) {
        rb.setNextKinematicTranslation({ x: cx, y: nextY, z: cz });
      }

      // Spin pulley sheaves proportional to cable travel
      wheelAngles.current[i] += dy * 0.95;
      if (wheelLRefs.current[i]) wheelLRefs.current[i]!.rotation.x = wheelAngles.current[i];
      if (wheelRRefs.current[i]) wheelRRefs.current[i]!.rotation.x = wheelAngles.current[i];

      // Inverse counterweight stone/iron block descending along rear guide track
      const cwY = DECK_MAX_Y - (nextY - DECK_MIN_Y) * 0.88;
      if (counterweightRefs.current[i]) {
        counterweightRefs.current[i]!.position.y = Math.max(3.2, cwY);
      }

      // Resize taut hemp hoist ropes between platform deck & overhead pulley sheaves
      const ropeLen = Math.max(0.5, GANTRY_TOP_Y - (nextY + 0.5));
      const ropeMidY = nextY + 0.5 + ropeLen * 0.5;
      const rFL = ropeFrontLRefs.current[i];
      const rFR = ropeFrontRRefs.current[i];
      if (rFL) {
        rFL.position.y = ropeMidY;
        rFL.scale.y = ropeLen;
      }
      if (rFR) {
        rFR.position.y = ropeMidY;
        rFR.scale.y = ropeLen;
      }

      const cwTopY = Math.max(3.2, cwY) + 1.05;
      const cwRopeLen = Math.max(0.5, GANTRY_TOP_Y - cwTopY);
      const rCW = ropeCWRefs.current[i];
      if (rCW) {
        rCW.position.y = cwTopY + cwRopeLen * 0.5;
        rCW.scale.y = cwRopeLen;
      }
    });

    // 2. Check destructible wooden market stalls against rushing Titans
    STALL_POSITIONS.forEach(([sx, sz], i) => {
      if (stallBroken.current[i]) return;
      const grp = stallRefs.current[i];
      if (!grp) return;
      for (const t of liveTitans) {
        if (t.state === 'dead' || t.state === 'dying') continue;
        if (Math.hypot(t.position.x - sx, t.position.z - sz) < t.radius + 3.8) {
          stallBroken.current[i] = true;
          grp.visible = false;
          const pos = new THREE.Vector3(sx, 1.8, sz);
          triggerSparkBurst(pos, new THREE.Vector3(0, 1, 0), '#B88B5A');
          triggerSteamBurst(pos, 2.2, 6);
          triggerDebrisBurst(
            pos,
            16,
            13.5,
            0.55,
            i % 2 === 0 ? ['#6A4D33', '#7A3E36', '#4E3724', '#B88B5A'] : ['#6A4D33', '#3C5442', '#4E3724', '#B88B5A'],
          );
          soundEngine.playTimberCollapse({ x: sx, y: 1.8, z: sz });
          break;
        }
      }
    });
  });

  return (
    <group name="world-interactive-props">
      {/* 2 Timber Pulley-Gantry Wall Lift Cranes */}
      {CRANE_POSITIONS.map(([cx, cz], i) => (
        <group key={`crane-${i}`}>
          {/* 4 Heavy Corner Timber Gantry Posts */}
          {[
            [-3.55, -2.9],
            [3.55, -2.9],
            [-3.55, 2.9],
            [3.55, 2.9],
          ].map(([ox, oz], pIdx) => (
            <mesh key={`post-${pIdx}`} position={[cx + ox, GANTRY_TOP_Y * 0.5, cz + oz]} castShadow receiveShadow>
              <boxGeometry args={[0.56, GANTRY_TOP_Y, 0.56]} />
              <meshStandardMaterial color="#4A3828" roughness={0.92} />
            </mesh>
          ))}

          {/* Cross-bracing horizontal timber ties every 10m on back & sides */}
          {BRACE_LEVELS.map((by) => (
            <group key={`brace-${by}`} position={[cx, by, cz]}>
              <mesh position={[0, 0, 2.9]}>
                <boxGeometry args={[7.4, 0.34, 0.34]} />
                <meshStandardMaterial color="#3E2F21" roughness={0.92} />
              </mesh>
              <mesh position={[-3.55, 0, 0]}>
                <boxGeometry args={[0.32, 0.32, 6.0]} />
                <meshStandardMaterial color="#3E2F21" roughness={0.92} />
              </mesh>
              <mesh position={[3.55, 0, 0]}>
                <boxGeometry args={[0.32, 0.32, 6.0]} />
                <meshStandardMaterial color="#3E2F21" roughness={0.92} />
              </mesh>
            </group>
          ))}

          {/* Overhead Pulley Gantry Headframe Beam */}
          <group position={[cx, GANTRY_TOP_Y, cz]}>
            <mesh position={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[8.4, 0.9, 6.8]} />
              <meshStandardMaterial color="#3A2B1F" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.95, 0]}>
              <boxGeometry args={[8.8, 0.35, 7.2]} />
              <meshStandardMaterial color="#353F48" roughness={0.8} />
            </mesh>
            {/* Left & Right Revolving Iron Pulley Sheaves */}
            <mesh
              ref={(el) => { wheelLRefs.current[i] = el; }}
              position={[-2.9, -0.35, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.92, 0.92, 0.34, 14]} />
              <meshStandardMaterial color="#272C31" metalness={0.82} roughness={0.38} />
            </mesh>
            <mesh
              ref={(el) => { wheelRRefs.current[i] = el; }}
              position={[2.9, -0.35, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.92, 0.92, 0.34, 14]} />
              <meshStandardMaterial color="#272C31" metalness={0.82} roughness={0.38} />
            </mesh>
          </group>

          {/* Animated Taut Hemp Hoist Ropes (unit height=1 scaled dynamically in useFrame) */}
          <mesh ref={(el) => { ropeFrontLRefs.current[i] = el; }} position={[cx - 2.9, 28, cz]}>
            <cylinderGeometry args={[0.075, 0.075, 1, 6]} />
            <meshStandardMaterial color="#B99F72" roughness={0.96} />
          </mesh>
          <mesh ref={(el) => { ropeFrontRRefs.current[i] = el; }} position={[cx + 2.9, 28, cz]}>
            <cylinderGeometry args={[0.075, 0.075, 1, 6]} />
            <meshStandardMaterial color="#B99F72" roughness={0.96} />
          </mesh>
          <mesh ref={(el) => { ropeCWRefs.current[i] = el; }} position={[cx, 28, cz + 3.25]}>
            <cylinderGeometry args={[0.085, 0.085, 1, 6]} />
            <meshStandardMaterial color="#A88E62" roughness={0.96} />
          </mesh>

          {/* Stone/Iron Counterweight Block (moves inversely to lift deck) */}
          <mesh
            ref={(el) => { counterweightRefs.current[i] = el; }}
            position={[cx, DECK_MAX_Y, cz + 3.25]}
            castShadow
          >
            <boxGeometry args={[2.2, 2.0, 0.9]} />
            <meshStandardMaterial color="#585652" metalness={0.25} roughness={0.88} />
          </mesh>

          {/* Kinematic Rapier Lift Platform Deck — Scout stands solidly with zero velocity hacks! */}
          <RigidBody
            ref={(el) => { deckBodyRefs.current[i] = el; }}
            type="kinematicPosition"
            colliders={false}
            position={[cx, DECK_MIN_Y, cz]}
            userData={{ kind: 'wall', grappleable: true }}
          >
            <CuboidCollider args={[3.2, 0.28, 2.7]} />
            <mesh castShadow receiveShadow>
              <boxGeometry args={[6.4, 0.56, 5.4]} />
              <meshStandardMaterial color="#5F452E" roughness={0.86} />
            </mesh>
            {/* Iron hoist corner brackets */}
            {[-2.9, 2.9].map((bx) => (
              <mesh key={`br-${bx}`} position={[bx, 0.52, 0]}>
                <boxGeometry args={[0.42, 0.72, 0.42]} />
                <meshStandardMaterial color="#2C3136" metalness={0.82} roughness={0.42} />
              </mesh>
            ))}
            {/* Side wooden safety railings (front -Z left open for boarding) */}
            <mesh position={[-3.08, 0.75, 0]}>
              <boxGeometry args={[0.16, 0.14, 5.1]} />
              <meshStandardMaterial color="#4A3625" roughness={0.9} />
            </mesh>
            <mesh position={[3.08, 0.75, 0]}>
              <boxGeometry args={[0.16, 0.14, 5.1]} />
              <meshStandardMaterial color="#4A3625" roughness={0.9} />
            </mesh>
            {/* Golden Scout landing ring */}
            <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[2.0, 2.45, 24]} />
              <meshBasicMaterial color="#DFB86B" transparent opacity={0.82} />
            </mesh>
          </RigidBody>
        </group>
      ))}

      {/* 6 Destructible Wooden Market Stalls / Barricades */}
      {STALL_POSITIONS.map(([sx, sz], i) => (
        <group key={`stall-${i}`} ref={(el) => { stallRefs.current[i] = el; }} position={[sx, 0, sz]}>
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.4, 2.0, 2.2]} />
            <meshStandardMaterial color="#6A4D33" roughness={0.88} />
          </mesh>
          {/* 4 vertical corner timber support posts anchoring the awning roof */}
          {[
            [-2.08, -1.0],
            [2.08, -1.0],
            [-2.08, 1.0],
            [2.08, 1.0],
          ].map(([px, pz], pi) => (
            <mesh key={`sp-${pi}`} position={[px, 1.9, pz]} castShadow>
              <boxGeometry args={[0.18, 2.0, 0.18]} />
              <meshStandardMaterial color="#4A3524" roughness={0.92} />
            </mesh>
          ))}
          <mesh position={[0, 2.8, 0]} rotation={[0.15, 0, 0]} castShadow>
            <boxGeometry args={[4.9, 0.22, 3.0]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#7A3E36' : '#3C5442'} roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
