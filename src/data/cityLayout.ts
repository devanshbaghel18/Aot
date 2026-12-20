import { WORLD_CONFIG } from '../config/gameConfig';

export type BuildingStyle = 'terracotta' | 'slate' | 'citadel';
export type BuildingKind = 'house' | 'guild' | 'tower' | 'hqDepot' | 'barracks' | 'market';
export type DistrictName = 'plaza' | 'residential' | 'military' | 'commercial' | 'outer';

export interface BuildingDef {
  id: string;
  kind: BuildingKind;
  district: DistrictName;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  roofHeight: number;
  rotationY: number;
  style: BuildingStyle;
  plasterIndex: number;
  hasChimney: boolean;
  chimneyOffset: number;
  hasBalcony: boolean;
  hasDormers: boolean;
  platformTop?: boolean;
}

export interface BridgeDef {
  id: string;
  x: number;
  y: number;
  z: number;
  length: number;
  width: number;
  rotationY: number;
}

export interface WallSegmentDef {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  height: number;
  depth: number;
  isGate: boolean;
  /** Open passable breach/arch tunnel (North Inner Gate & South Breached Outer Gate). */
  openArch?: boolean;
  /** Visually weathered/cracked rubble around the South Outer Gate breach. */
  breached?: boolean;
  /** Sluice arch opening where the central N-S canal passes under the wall. */
  hasSluice?: boolean;
}

export interface BastionTowerDef {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  radius: number;
  height: number;
}

export interface CannonDef {
  id: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
}

export interface SupplyStationDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface GiantTreeDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  canopyRadius: number;
}

export interface TreeDef {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: 'broad' | 'pine';
}

export interface FlagDef {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  height: number;
  color: string;
  phase: number;
}

export interface LampDef {
  x: number;
  y: number;
  z: number;
}

export interface ObstacleBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface StableBarnDef {
  x: number;
  z: number;
  rotationY: number;
}

export interface CityLayout {
  buildings: BuildingDef[];
  bridges: BridgeDef[];
  wallSegments: WallSegmentDef[];
  bastions: BastionTowerDef[];
  cannons: CannonDef[];
  supplyStations: SupplyStationDef[];
  stableBarn: StableBarnDef;
  giantTrees: GiantTreeDef[];
  trees: TreeDef[];
  flags: FlagDef[];
  lamps: LampDef[];
  /** Lightweight AABB obstacle list for fast Titan steering/slide without Rapier overhead. */
  titanObstacles: ObstacleBox[];
}

function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function boxesOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  padding = 9.0,
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) * 0.5 + padding &&
    Math.abs(az - bz) < (ad + bd) * 0.5 + padding
  );
}

export function generateCityLayout(): CityLayout {
  const rng = createRng(20261221);
  const buildings: BuildingDef[] = [];
  const bridges: BridgeDef[] = [];
  const wallSegments: WallSegmentDef[] = [];
  const bastions: BastionTowerDef[] = [];
  const cannons: CannonDef[] = [];
  const supplyStations: SupplyStationDef[] = [];
  const giantTrees: GiantTreeDef[] = [];
  const trees: TreeDef[] = [];
  const flags: FlagDef[] = [];
  const lamps: LampDef[] = [];
  const titanObstacles: ObstacleBox[] = [];

  // ── 50m Defensive Outer Wall (540m diameter, 36 segments) ──
  const segCount = WORLD_CONFIG.wallSegments;
  const wallR = WORLD_CONFIG.wallRadius;
  const segWidth = (2 * Math.PI * wallR) / segCount + 4.0;

  for (let i = 0; i < segCount; i++) {
    const angle = (i / segCount) * Math.PI * 2;
    const x = Math.sin(angle) * wallR;
    const z = Math.cos(angle) * wallR;
    const isSouthGate = i === 0; // Facing +Z (breached outer gate leading to Titan Plain & Giant Forest)
    const isNorthGate = i === segCount / 2; // Facing -Z (inner gate)
    const isEastGate = i === segCount / 4;
    const isWestGate = i === (segCount * 3) / 4;
    const isGate = isSouthGate || isNorthGate || isEastGate || isWestGate;
    const openArch = isSouthGate || isNorthGate;

    wallSegments.push({
      id: `wall-${i}`,
      x,
      z,
      rotationY: angle,
      width: segWidth,
      height: isGate ? WORLD_CONFIG.wallHeight + 8 : WORLD_CONFIG.wallHeight,
      depth: WORLD_CONFIG.wallThickness,
      isGate,
      openArch,
      breached: isSouthGate,
      hasSluice: openArch,
    });

    // Wall-top rail-mounted cannons along the 50m crest (concentrated near South Gate)
    if (!isGate && (i % 3 === 0 || i <= 3 || i >= segCount - 3)) {
      const cannonR = wallR + (i <= 4 || i >= segCount - 4 ? 2.8 : 2.2);
      cannons.push({
        id: `cannon-${i}`,
        x: Math.sin(angle) * cannonR,
        y: WORLD_CONFIG.wallHeight + 0.65,
        z: Math.cos(angle) * cannonR,
        rotationY: angle,
      });
    }

    if (!isGate && i % 4 === 2) {
      const innerR = wallR - WORLD_CONFIG.wallThickness * 0.55 - 0.8;
      flags.push({
        x: Math.sin(angle) * innerR,
        y: WORLD_CONFIG.wallHeight - 8,
        z: Math.cos(angle) * innerR,
        rotationY: angle + Math.PI,
        height: 14,
        color: i % 8 === 2 ? '#2E3D31' : '#6A322B',
        phase: i * 0.65,
      });
    }
  }

  // 8 monumental bastion watchtowers framing the outer ring
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const r = wallR - 2.0;
    bastions.push({
      id: `bastion-${i}`,
      x: Math.sin(angle) * r,
      z: Math.cos(angle) * r,
      rotationY: angle,
      radius: 11.5,
      height: WORLD_CONFIG.wallHeight + 16 + (i % 2) * 5,
    });
  }

  // ── Central North-South Canal Bridges (4 wide stone bridges crossing the 18m river) ──
  for (const bz of [-165, -55, 55, 165]) {
    bridges.push({
      id: `bridge-${bz}`,
      x: 0,
      y: 0.45,
      z: bz,
      length: WORLD_CONFIG.canalWidth + 14,
      width: 14,
      rotationY: 0,
    });
  }

  const add = (b: BuildingDef) => {
    buildings.push(b);
    const cos = Math.abs(Math.cos(b.rotationY));
    const sin = Math.abs(Math.sin(b.rotationY));
    titanObstacles.push({
      x: b.x,
      z: b.z,
      halfW: (b.width * cos + b.depth * sin) * 0.5,
      halfD: (b.width * sin + b.depth * cos) * 0.5,
      height: b.height,
    });
  };

  // ── Garrison Supply Depot HQ (North-West of central canal near spawn) ──
  add({
    id: 'garrison-hq-depot',
    kind: 'hqDepot',
    district: 'military',
    x: -44,
    z: -116,
    width: 28,
    depth: 22,
    height: 36,
    roofHeight: 11,
    rotationY: 0,
    style: 'citadel',
    plasterIndex: 3,
    hasChimney: true,
    chimneyOffset: 8,
    hasBalcony: true,
    hasDormers: true,
    platformTop: true,
  });

  // Primary & Forward Supply Stations (HP / Gas / Blade refill pads)
  supplyStations.push(
    {
      id: 'depot-hq-yard',
      name: 'HQ SUPPLY DEPOT',
      x: -36,
      y: 0,
      z: -94,
      radius: 9.5,
    },
    {
      id: 'depot-east-market',
      name: 'EAST RESUPPLY',
      x: 74,
      y: 0,
      z: 10,
      radius: 9.0,
    },
    {
      id: 'depot-south-gate',
      name: 'GATE OUTPOST',
      x: 34,
      y: 0,
      z: 205,
      radius: 9.0,
    },
  );

  // ── Landmark Watchtowers & Flanking Canal Guildhalls ──
  const anchors: BuildingDef[] = [
    // Flanking the North canal plaza (wide swing canyon!)
    {
      id: 'canal-guild-w1', kind: 'guild', district: 'plaza',
      x: -38, z: -20, width: 15, depth: 22, height: 30, roofHeight: 9.5,
      rotationY: 0, style: 'slate', plasterIndex: 3, hasChimney: true, chimneyOffset: 2, hasBalcony: true, hasDormers: true,
    },
    {
      id: 'canal-guild-e1', kind: 'guild', district: 'plaza',
      x: 38, z: -20, width: 15, depth: 22, height: 32, roofHeight: 9.5,
      rotationY: 0, style: 'terracotta', plasterIndex: 0, hasChimney: true, chimneyOffset: -2, hasBalcony: true, hasDormers: true,
    },
    {
      id: 'canal-guild-w2', kind: 'guild', district: 'plaza',
      x: -38, z: 34, width: 14, depth: 20, height: 29, roofHeight: 9,
      rotationY: 0, style: 'terracotta', plasterIndex: 1, hasChimney: true, chimneyOffset: 1.5, hasBalcony: true, hasDormers: false,
    },
    {
      id: 'canal-guild-e2', kind: 'guild', district: 'plaza',
      x: 38, z: 34, width: 14, depth: 20, height: 31, roofHeight: 9,
      rotationY: 0, style: 'slate', plasterIndex: 2, hasChimney: true, chimneyOffset: -1.5, hasBalcony: true, hasDormers: true,
    },
    // Tall lookout towers anchoring each quadrant for high-altitude ODM slingshots
    {
      id: 'tower-nw', kind: 'tower', district: 'military',
      x: -112, z: -138, width: 15, depth: 15, height: 46, roofHeight: 13,
      rotationY: 0, style: 'citadel', plasterIndex: 3, hasChimney: false, chimneyOffset: 0, hasBalcony: true, hasDormers: false, platformTop: true,
    },
    {
      id: 'tower-ne', kind: 'tower', district: 'commercial',
      x: 112, z: -120, width: 15, depth: 15, height: 48, roofHeight: 13,
      rotationY: 0, style: 'citadel', plasterIndex: 3, hasChimney: false, chimneyOffset: 0, hasBalcony: true, hasDormers: false, platformTop: true,
    },
    {
      id: 'tower-sw', kind: 'tower', district: 'residential',
      x: -114, z: 126, width: 14, depth: 14, height: 44, roofHeight: 12,
      rotationY: 0, style: 'slate', plasterIndex: 3, hasChimney: false, chimneyOffset: 0, hasBalcony: true, hasDormers: false, platformTop: true,
    },
    {
      id: 'tower-se', kind: 'tower', district: 'commercial',
      x: 116, z: 132, width: 14.5, depth: 14.5, height: 46, roofHeight: 12,
      rotationY: 0, style: 'citadel', plasterIndex: 3, hasChimney: false, chimneyOffset: 0, hasBalcony: true, hasDormers: false, platformTop: true,
    },
    // Flanking inner gate barracks & granaries
    {
      id: 'gate-barracks-nw', kind: 'barracks', district: 'military',
      x: -44, z: -202, width: 30, depth: 14, height: 24, roofHeight: 7,
      rotationY: 0, style: 'slate', plasterIndex: 3, hasChimney: true, chimneyOffset: 6, hasBalcony: false, hasDormers: true,
    },
    {
      id: 'gate-barracks-ne', kind: 'barracks', district: 'military',
      x: 44, z: -202, width: 30, depth: 14, height: 24, roofHeight: 7,
      rotationY: 0, style: 'slate', plasterIndex: 3, hasChimney: true, chimneyOffset: -6, hasBalcony: false, hasDormers: true,
    },
    // South breached gate guardhouses
    {
      id: 'south-guard-w', kind: 'barracks', district: 'outer',
      x: -40, z: 212, width: 22, depth: 15, height: 28, roofHeight: 8,
      rotationY: 0, style: 'slate', plasterIndex: 3, hasChimney: true, chimneyOffset: -3, hasBalcony: true, hasDormers: true,
    },
    {
      id: 'south-guard-e', kind: 'barracks', district: 'outer',
      x: 40, z: 218, width: 22, depth: 15, height: 22, roofHeight: 7,
      rotationY: 0, style: 'citadel', plasterIndex: 3, hasChimney: true, chimneyOffset: 3, hasBalcony: false, hasDormers: false, platformTop: true,
    },
    // Market Exchange near East Resupply
    {
      id: 'east-exchange', kind: 'market', district: 'commercial',
      x: 118, z: 10, width: 28, depth: 16, height: 27, roofHeight: 9,
      rotationY: Math.PI / 2, style: 'terracotta', plasterIndex: 0, hasChimney: true, chimneyOffset: 5, hasBalcony: true, hasDormers: true,
    },
    {
      id: 'west-drill-hall', kind: 'barracks', district: 'military',
      x: -148, z: -56, width: 15, depth: 36, height: 24, roofHeight: 7.5,
      rotationY: -0.08, style: 'slate', plasterIndex: 3, hasChimney: true, chimneyOffset: -6, hasBalcony: false, hasDormers: true,
    },
  ];
  anchors.forEach(add);

  // ── Dense Shiganshina-Style Procedural Building Rings (with wide ODM & Titan chase corridors) ──
  const ringSpecs = [
    { radius: 86, count: 20, minPad: 15 },
    { radius: 132, count: 28, minPad: 15 },
    { radius: 178, count: 34, minPad: 16 },
    { radius: 222, count: 34, minPad: 18 },
  ];
  let bIdx = 0;

  for (const ring of ringSpecs) {
    for (let i = 0; i < ring.count; i++) {
      const angle = (i / ring.count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const r = ring.radius + (rng() - 0.5) * 10;
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;

      // Clear central N-S canal corridor + bridges + banks (Titans march cleanly down main avenue!)
      if (Math.abs(x) < 28) continue;
      // Clear broad E-W cross avenue
      if (Math.abs(z) < 16) continue;
      // Clear HQ Supply Depot courtyard & spawn area
      if (x < -18 && x > -62 && z < -68 && z > -130) continue;
      // Clear Survey Corps Stable Barn & Horse Paddock across the canal plaza
      if (x > 16 && x < 68 && z < -46 && z > -98) continue;
      // Clear East Market Resupply courtyard
      if (x > 56 && x < 96 && z > -16 && z < 36) continue;
      // Clear South Gate staging zone so breached Titans fan out cleanly
      if (Math.abs(x) < 42 && z > 192) continue;

      const district: DistrictName =
        x < 0 && z > 0 ? 'residential'
        : x < 0 && z < 0 ? 'military'
        : x > 0 ? 'commercial' : 'outer';

      const isTall = rng() < (district === 'commercial' ? 0.34 : 0.22);
      const width = isTall ? 12 + rng() * 6 : 11 + rng() * 7;
      const depth = isTall ? 12 + rng() * 6 : 12 + rng() * 7;
      const height =
        district === 'residential'
          ? 12 + rng() * 14
          : isTall
            ? 28 + rng() * 18
            : 15 + rng() * 12;
      const roofHeight = 5.5 + rng() * 4.5;

      let overlaps = false;
      for (const other of buildings) {
        if (boxesOverlap(x, z, width, depth, other.x, other.z, other.width, other.depth, ring.minPad)) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const styleRoll = rng();
      const style: BuildingStyle =
        district === 'military'
          ? styleRoll < 0.72 ? 'slate' : 'citadel'
          : district === 'residential'
            ? styleRoll < 0.65 ? 'terracotta' : 'slate'
            : styleRoll < 0.45 ? 'terracotta' : styleRoll < 0.8 ? 'slate' : 'citadel';

      const snapAngle = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2) + (rng() - 0.5) * 0.2;

      add({
        id: `bldg-${bIdx++}`,
        kind: isTall ? 'guild' : 'house',
        district,
        x,
        z,
        width,
        depth,
        height,
        roofHeight,
        rotationY: snapAngle,
        style,
        plasterIndex: Math.floor(rng() * 4),
        hasChimney: rng() > 0.3,
        chimneyOffset: (rng() - 0.5) * (width * 0.42),
        hasBalcony: rng() > 0.5,
        hasDormers: rng() > 0.4,
        platformTop: isTall && rng() > 0.72,
      });

      if (rng() > 0.84) {
        flags.push({
          x: x - Math.sin(angle) * (Math.max(width, depth) * 0.5 + 0.9),
          y: height * 0.68,
          z: z - Math.cos(angle) * (Math.max(width, depth) * 0.5 + 0.9),
          rotationY: angle + Math.PI,
          height: 6.8,
          color: rng() > 0.5 ? '#2E3D31' : '#6A322B',
          phase: rng() * Math.PI * 2,
        });
      }
    }
  }

  // Street lamps along the canal banks & E-W avenue
  for (const side of [-1, 1]) {
    for (let z = -230; z <= 230; z += 36) {
      if (Math.abs(z - -165) < 10 || Math.abs(z - -55) < 10 || Math.abs(z - 55) < 10 || Math.abs(z - 165) < 10) continue;
      lamps.push({ x: side * (WORLD_CONFIG.canalWidth * 0.5 + 3.2), y: 0, z });
    }
    for (const d of [48, 96, 144, 192, 236]) {
      lamps.push({ x: d, y: 0, z: side * 12.5 });
      lamps.push({ x: -d, y: 0, z: side * 12.5 });
    }
  }

  // ── Forest of Giant Trees (75-92m tall grappleable trunks south of the breached Outer Gate!) ──
  let tIdx = 0;
  for (let row = 0; row < 8; row++) {
    const zBase = 445 + row * 48;
    for (let col = -4; col <= 4; col++) {
      // Keep a dramatic central clearing/path right down the middle (x near 0)
      if (Math.abs(col) === 0 && row < 4) continue;
      const gx = col * 52 + (rng() - 0.5) * 18;
      const gz = zBase + (rng() - 0.5) * 18;
      const radius = 2.6 + rng() * 1.1;
      const height = 74 + rng() * 18;
      const canopyRadius = 15 + rng() * 6;
      giantTrees.push({
        id: `gtree-${tIdx++}`,
        x: gx,
        z: gz,
        radius,
        height,
        canopyRadius,
      });
      titanObstacles.push({
        x: gx,
        z: gz,
        halfW: radius,
        halfD: radius,
        height,
      });
    }
  }

  // Inner park trees (clear of spawn sightline & main canal avenue!)
  const innerParks = [
    [-68, -42], [68, -42], [-58, 72], [58, 72],
    [-86, 48], [-96, 58], [86, -42], [96, -34],
    [-162, 134], [164, -140], [-158, -162], [166, 152],
  ];
  for (const [tx, tz] of innerParks) {
    trees.push({
      x: tx + (rng() - 0.5) * 3,
      y: 0,
      z: tz + (rng() - 0.5) * 3,
      scale: 1.05 + rng() * 0.55,
      kind: rng() > 0.35 ? 'broad' : 'pine',
    });
  }

  // Outer rolling woodlands framing the horizon (avoiding South Titan Plain & Giant Forest center)
  for (let i = 0; i < 320; i++) {
    const a = rng() * Math.PI * 2;
    const r = WORLD_CONFIG.wallRadius + 46 + rng() * 480;
    const tx = Math.sin(a) * r;
    const tz = Math.cos(a) * r;
    // Keep Titan plain right outside the breached South gate open & legible!
    if (tz > 265 && tz < 445 && Math.abs(tx) < 160) continue;
    // Avoid overlapping inside the Giant Tree Forest clearing
    if (tz >= 435 && tz <= 835 && Math.abs(tx) < 230) continue;
    // Avoid clipping through sweeping East–West Main Wall horizon wings
    if (Math.abs(tx) > 235 && tz > 90 && tz < 200) continue;
    trees.push({
      x: tx,
      y: 0,
      z: tz,
      scale: 1.6 + rng() * 2.1,
      kind: rng() > 0.38 ? 'pine' : 'broad',
    });
  }

  const stableBarn: StableBarnDef = { x: 40, z: -72, rotationY: -Math.PI / 2 };

  return {
    buildings,
    bridges,
    wallSegments,
    bastions,
    cannons,
    supplyStations,
    stableBarn,
    giantTrees,
    trees,
    flags,
    lamps,
    titanObstacles,
  };
}

export const CITY_LAYOUT = generateCityLayout();
