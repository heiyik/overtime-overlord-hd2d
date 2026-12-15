import { TRAP_MAP } from '../data/traps';
import {
  CellKind,
  Direction,
  FloorBrushId,
  GridPos,
  PlacedChest,
  PlacedMonster,
  PlacedTrap,
} from '../data/types';

export const GRID_SIZE = 16;
export const ENTRANCE_POS: GridPos = { x: 8, z: 1 };
export const CORE_POS: GridPos = { x: 8, z: 13 };

export const DIR_VECTORS: Record<Direction, GridPos> = {
  0: { x: 0, z: -1 }, // North
  1: { x: 1, z: 0 }, // East
  2: { x: 0, z: 1 }, // South
  3: { x: -1, z: 0 }, // West
};

export function createInitialGrid(): CellKind[][] {
  const grid: CellKind[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => 'VOID' as CellKind),
  );

  // Entrance (1x2) at (8, 1) and (8, 2)
  grid[1][8] = 'ENTRANCE';
  grid[2][8] = 'ENTRANCE';

  // Connecting stone corridor (x = 8, z = 3..11) + small 3x2 starter chamber at z = 6..7
  for (let z = 3; z <= 11; z++) {
    grid[z][8] = 'STONE';
  }
  for (let z = 6; z <= 7; z++) {
    for (let x = 7; x <= 9; x++) {
      grid[z][x] = 'STONE';
    }
  }

  // Demon Core Room (3x3) centered around (8, 13)
  for (let z = 12; z <= 14; z++) {
    for (let x = 7; x <= 9; x++) {
      grid[z][x] = x === 8 && z === 13 ? 'CORE' : 'CARPET';
    }
  }

  return grid;
}

export function isWalkable(cell: CellKind): boolean {
  return cell !== 'VOID';
}

export function inBounds(x: number, z: number): boolean {
  return x >= 0 && x < GRID_SIZE && z >= 0 && z < GRID_SIZE;
}

export function cloneGrid(grid: CellKind[][]): CellKind[][] {
  return grid.map((row) => [...row]);
}

export function canPaintFloor(
  grid: CellKind[][],
  brushId: FloorBrushId,
  x: number,
  z: number,
): { ok: boolean; reason?: 'protected' | 'same' | 'invalid' } {
  // Keep 1-tile perimeter grass/wall rim (1..14)
  if (x < 1 || x > GRID_SIZE - 2 || z < 1 || z > GRID_SIZE - 2) {
    return { ok: false, reason: 'invalid' };
  }
  const existing = grid[z][x];
  if (existing === 'CORE' || existing === 'ENTRANCE' || existing === 'CARPET') {
    return { ok: false, reason: 'protected' };
  }
  if (brushId === 'floor_stone') {
    if (existing === 'STONE') return { ok: false, reason: 'same' };
    return { ok: true };
  }
  if (brushId === 'floor_swamp') {
    if (existing === 'SWAMP') return { ok: false, reason: 'same' };
    return { ok: true };
  }
  // floor_erase
  if (existing === 'VOID') return { ok: false, reason: 'same' };
  return { ok: true };
}

export function applyFloorBrush(
  grid: CellKind[][],
  brushId: FloorBrushId,
  x: number,
  z: number,
): CellKind[][] {
  const next = cloneGrid(grid);
  if (brushId === 'floor_stone') {
    next[z][x] = 'STONE';
  } else if (brushId === 'floor_swamp') {
    next[z][x] = 'SWAMP';
  } else {
    next[z][x] = 'VOID';
  }
  return next;
}

export function computeWallTiles(grid: CellKind[][]): GridPos[] {
  const walls: GridPos[] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (grid[z][x] !== 'VOID') continue;
      let adjacentWalkable = false;
      for (const dir of [0, 1, 2, 3] as Direction[]) {
        const vec = DIR_VECTORS[dir];
        const nx = x + vec.x;
        const nz = z + vec.z;
        if (inBounds(nx, nz) && isWalkable(grid[nz][nx])) {
          adjacentWalkable = true;
          break;
        }
      }
      if (adjacentWalkable) {
        walls.push({ x, z });
      }
    }
  }
  return walls;
}

export function findWallBackedDirection(
  grid: CellKind[][],
  x: number,
  z: number,
  preferred: Direction,
): Direction | null {
  const order: Direction[] = [
    preferred,
    ((preferred + 1) % 4) as Direction,
    ((preferred + 2) % 4) as Direction,
    ((preferred + 3) % 4) as Direction,
  ];
  for (const dir of order) {
    // Wall trap fires IN direction `dir`, meaning the wall behind it is in opposite direction
    const backDir = ((dir + 2) % 4) as Direction;
    const back = DIR_VECTORS[backDir];
    const bx = x + back.x;
    const bz = z + back.z;
    if (!inBounds(bx, bz) || grid[bz][bx] === 'VOID') {
      return dir;
    }
  }
  return null;
}

export function canPlaceTrap(
  grid: CellKind[][],
  traps: PlacedTrap[],
  chests: PlacedChest[],
  defId: PlacedTrap['defId'],
  x: number,
  z: number,
  dir: Direction,
): { ok: boolean; resolvedDir: Direction; reason?: 'protected' | 'occupied' | 'needWall' | 'invalid' } {
  if (!inBounds(x, z)) return { ok: false, resolvedDir: dir, reason: 'invalid' };
  const cell = grid[z][x];
  if (cell === 'VOID') return { ok: false, resolvedDir: dir, reason: 'invalid' };
  if (cell === 'CORE' || cell === 'ENTRANCE') {
    return { ok: false, resolvedDir: dir, reason: 'protected' };
  }
  if (traps.some((t) => t.x === x && t.z === z)) {
    return { ok: false, resolvedDir: dir, reason: 'occupied' };
  }
  if (chests.some((c) => c.x === x && c.z === z)) {
    return { ok: false, resolvedDir: dir, reason: 'occupied' };
  }

  const def = TRAP_MAP[defId];
  if (def.placement === 'wall') {
    const resolved = findWallBackedDirection(grid, x, z, dir);
    if (resolved === null) {
      return { ok: false, resolvedDir: dir, reason: 'needWall' };
    }
    return { ok: true, resolvedDir: resolved };
  }
  return { ok: true, resolvedDir: dir };
}

export function canPlaceMonster(
  grid: CellKind[][],
  monsters: PlacedMonster[],
  chests: PlacedChest[],
  x: number,
  z: number,
): { ok: boolean; reason?: 'protected' | 'occupied' | 'invalid' } {
  if (!inBounds(x, z)) return { ok: false, reason: 'invalid' };
  const cell = grid[z][x];
  if (cell === 'VOID') return { ok: false, reason: 'invalid' };
  if (cell === 'CORE' || cell === 'ENTRANCE') {
    return { ok: false, reason: 'protected' };
  }
  if (monsters.some((m) => m.x === x && m.z === z)) {
    return { ok: false, reason: 'occupied' };
  }
  if (chests.some((c) => c.x === x && c.z === z)) {
    return { ok: false, reason: 'occupied' };
  }
  return { ok: true };
}

export function canPlaceChest(
  grid: CellKind[][],
  traps: PlacedTrap[],
  monsters: PlacedMonster[],
  chests: PlacedChest[],
  x: number,
  z: number,
): { ok: boolean; reason?: 'protected' | 'occupied' | 'invalid' } {
  if (!inBounds(x, z)) return { ok: false, reason: 'invalid' };
  const cell = grid[z][x];
  if (cell === 'VOID') return { ok: false, reason: 'invalid' };
  if (cell === 'CORE' || cell === 'ENTRANCE') {
    return { ok: false, reason: 'protected' };
  }
  if (
    chests.some((c) => c.x === x && c.z === z) ||
    traps.some((t) => t.x === x && t.z === z) ||
    monsters.some((m) => m.x === x && m.z === z)
  ) {
    return { ok: false, reason: 'occupied' };
  }
  return { ok: true };
}
