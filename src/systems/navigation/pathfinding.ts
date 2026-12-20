import { CITY_LAYOUT } from '../../data/cityLayout';
import { WORLD_CONFIG } from '../../config/gameConfig';

export interface RouteResult {
  found: boolean;
  waypoints: Array<[number, number]>; // [worldX, worldZ]
  distance: number;
  reason?: string;
}

const CELL_SIZE = 8;
const HALF_EXTENT = 216; // covers full [-216, +216] inside 205m wall radius
const GRID_DIM = Math.floor((HALF_EXTENT * 2) / CELL_SIZE) + 1; // 55x55 compact fast grid
const CLEARANCE = 2.0; // pedestrian clearance outside building walls

let _costGrid: Float32Array | null = null; // 0 = blocked, >0 = traversal cost

function worldToGrid(wx: number, wz: number): [number, number] {
  const gx = Math.max(0, Math.min(GRID_DIM - 1, Math.round((wx + HALF_EXTENT) / CELL_SIZE)));
  const gz = Math.max(0, Math.min(GRID_DIM - 1, Math.round((wz + HALF_EXTENT) / CELL_SIZE)));
  return [gx, gz];
}

function gridToWorld(gx: number, gz: number): [number, number] {
  return [gx * CELL_SIZE - HALF_EXTENT, gz * CELL_SIZE - HALF_EXTENT];
}

function isInsideOrientedBox(
  wx: number,
  wz: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  rotY: number,
  pad: number,
): boolean {
  const dx = wx - bx;
  const dz = wz - bz;
  const cos = Math.cos(-rotY);
  const sin = Math.sin(-rotY);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.abs(lx) <= bw * 0.5 + pad && Math.abs(lz) <= bd * 0.5 + pad;
}

/**
 * Lazily builds the authoritative obstacle & avenue-preference navigation grid
 * straight from CITY_LAYOUT buildings and the outer defensive perimeter wall.
 */
function getCostGrid(): Float32Array {
  if (_costGrid) return _costGrid;
  const grid = new Float32Array(GRID_DIM * GRID_DIM);
  const maxWalkR = WORLD_CONFIG.wallRadius - WORLD_CONFIG.wallThickness * 0.6;

  for (let gz = 0; gz < GRID_DIM; gz++) {
    for (let gx = 0; gx < GRID_DIM; gx++) {
      const [wx, wz] = gridToWorld(gx, gz);
      const idx = gz * GRID_DIM + gx;

      // Outer perimeter wall boundary check
      if (Math.hypot(wx, wz) > maxWalkR) {
        grid[idx] = 0;
        continue;
      }

      // Solid building footprint obstacle check
      let blocked = false;
      for (const b of CITY_LAYOUT.buildings) {
        if (isInsideOrientedBox(wx, wz, b.x, b.z, b.width, b.depth, b.rotationY, CLEARANCE)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        grid[idx] = 0;
        continue;
      }

      // Prefer broad paved avenues and Central Survey Plaza for scenic natural routes
      const onAvenue = Math.abs(wx) <= 13 || Math.abs(wz) <= 13;
      const onPlaza = Math.hypot(wx, wz) <= WORLD_CONFIG.plazaRadius + 2;
      grid[idx] = onAvenue || onPlaza ? 1.0 : 2.15;
    }
  }

  _costGrid = grid;
  return grid;
}

function findNearestWalkable(grid: Float32Array, gx: number, gz: number): [number, number] | null {
  if (grid[gz * GRID_DIM + gx] > 0) return [gx, gz];
  for (let r = 1; r <= 4; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = gx + dx;
        const nz = gz + dz;
        if (nx < 0 || nz < 0 || nx >= GRID_DIM || nz >= GRID_DIM) continue;
        if (grid[nz * GRID_DIM + nx] > 0) return [nx, nz];
      }
    }
  }
  return null;
}

const DIRS: Array<[number, number, number]> = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414],
];

/**
 * Fast obstacle-aware A* pathfinder returning smooth ground-level waypoints.
 * Runs in <0.4ms across the 55x55 grid.
 */
export function findGroundRoute(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
): RouteResult {
  const grid = getCostGrid();
  const rawStart = worldToGrid(startX, startZ);
  const rawGoal = worldToGrid(goalX, goalZ);

  const start = findNearestWalkable(grid, rawStart[0], rawStart[1]);
  const goal = findNearestWalkable(grid, rawGoal[0], rawGoal[1]);

  if (!start || !goal) {
    return {
      found: false,
      waypoints: [],
      distance: 0,
      reason: 'Destination or player lies outside walkable ground inside the walled city.',
    };
  }

  const startIdx = start[1] * GRID_DIM + start[0];
  const goalIdx = goal[1] * GRID_DIM + goal[0];

  if (startIdx === goalIdx) {
    return {
      found: true,
      waypoints: [[startX, startZ], [goalX, goalZ]],
      distance: Math.round(Math.hypot(goalX - startX, goalZ - startZ)),
    };
  }

  const totalNodes = GRID_DIM * GRID_DIM;
  const gScore = new Float32Array(totalNodes).fill(Infinity);
  const fScore = new Float32Array(totalNodes).fill(Infinity);
  const cameFrom = new Int32Array(totalNodes).fill(-1);
  const closed = new Uint8Array(totalNodes);
  const inOpen = new Uint8Array(totalNodes);

  const openList: number[] = [startIdx];
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(goal[0] - start[0], goal[1] - start[1]);
  inOpen[startIdx] = 1;

  let iterations = 0;
  const maxIter = 3000;

  while (openList.length > 0 && iterations < maxIter) {
    iterations++;

    // Select lowest fScore node from open set
    let bestPos = 0;
    let current = openList[0];
    let bestF = fScore[current];
    for (let i = 1; i < openList.length; i++) {
      const n = openList[i];
      if (fScore[n] < bestF) {
        bestF = fScore[n];
        current = n;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      const rawPath: Array<[number, number]> = [];
      let cur = current;
      while (cur !== -1) {
        const gz = Math.floor(cur / GRID_DIM);
        const gx = cur % GRID_DIM;
        rawPath.push(gridToWorld(gx, gz));
        cur = cameFrom[cur];
      }
      rawPath.reverse();

      // Anchor exact start and end coordinates
      rawPath[0] = [startX, startZ];
      rawPath[rawPath.length - 1] = [goalX, goalZ];

      // Simplify collinear waypoints for cleaner visual rendering
      const simplified: Array<[number, number]> = [rawPath[0]];
      for (let i = 1; i < rawPath.length - 1; i++) {
        const prev = simplified[simplified.length - 1];
        const curr = rawPath[i];
        const next = rawPath[i + 1];
        const dx1 = curr[0] - prev[0];
        const dz1 = curr[1] - prev[1];
        const dx2 = next[0] - curr[0];
        const dz2 = next[1] - curr[1];
        const cross = Math.abs(dx1 * dz2 - dz1 * dx2);
        if (cross > 0.5) {
          simplified.push(curr);
        }
      }
      simplified.push(rawPath[rawPath.length - 1]);

      let distance = 0;
      for (let i = 1; i < simplified.length; i++) {
        distance += Math.hypot(
          simplified[i][0] - simplified[i - 1][0],
          simplified[i][1] - simplified[i - 1][1],
        );
      }

      return { found: true, waypoints: simplified, distance: Math.round(distance) };
    }

    openList.splice(bestPos, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const cx = current % GRID_DIM;
    const cz = Math.floor(current / GRID_DIM);

    for (const [dx, dz, stepLen] of DIRS) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= GRID_DIM || nz >= GRID_DIM) continue;
      const nIdx = nz * GRID_DIM + nx;
      if (closed[nIdx]) continue;
      const cellCost = grid[nIdx];
      if (cellCost <= 0) continue;

      // Prevent diagonal corner clipping through solid buildings
      if (dx !== 0 && dz !== 0) {
        if (grid[cz * GRID_DIM + nx] <= 0 || grid[nz * GRID_DIM + cx] <= 0) continue;
      }

      const tentativeG = gScore[current] + stepLen * cellCost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(goal[0] - nx, goal[1] - nz);
        if (!inOpen[nIdx]) {
          openList.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  return {
    found: false,
    waypoints: [],
    distance: 0,
    reason: 'No unobstructed pedestrian ground route found between current location and destination.',
  };
}
