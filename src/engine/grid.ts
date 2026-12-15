import { TRAP_MAP } from '../data/traps';
import {
  CellKind,
  Direction,
  GridPos,
  PlacedChest,
  PlacedMonster,
  PlacedTrap,
  RoomBlueprint,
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

export function rotateMatrix90<T>(
  matrix: T[][],
  times: number,
): T[][] {
  const steps = ((times % 4) + 4) % 4;
  let current = matrix.map((r) => [...r]);
  for (let s = 0; s < steps; s++) {
    const h = current.length;
    const w = current[0].length;
    const next: T[][] = Array.from({ length: w }, () => new Array<T>(h));
    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        next[x][h - 1 - z] = current[z][x];
      }
    }
    current = next;
  }
  return current;
}

export function getRoomWorldCells(
  blueprint: RoomBlueprint,
  originX: number,
  originZ: number,
  rotation: Direction,
): Array<{ x: number; z: number; kind: 'STONE' | 'SWAMP' }> {
  const rotated = rotateMatrix90(blueprint.cells, rotation);
  const out: Array<{ x: number; z: number; kind: 'STONE' | 'SWAMP' }> = [];
  for (let dz = 0; dz < rotated.length; dz++) {
    for (let dx = 0; dx < rotated[dz].length; dx++) {
      out.push({
        x: originX + dx,
        z: originZ + dz,
        kind: rotated[dz][dx],
      });
    }
  }
  return out;
}

export function canPlaceRoom(
  grid: CellKind[][],
  blueprint: RoomBlueprint,
  originX: number,
  originZ: number,
  rotation: Direction,
): boolean {
  const cells = getRoomWorldCells(blueprint, originX, originZ, rotation);
  let touchesExisting = false;
  let carvesNewVoid = false;

  for (const c of cells) {
    // Keep 1-tile outer margin (1..14) so perimeter walls always surround rooms
    if (c.x < 1 || c.x > GRID_SIZE - 2 || c.z < 1 || c.z > GRID_SIZE - 2) {
      return false;
    }
    const existing = grid[c.z][c.x];
    if (existing === 'CORE' || existing === 'ENTRANCE' || existing === 'CARPET') {
      return false;
    }
    if (existing !== 'VOID') {
      // Do not allow full overlap or overwriting occupied rooms
      return false;
    }
    carvesNewVoid = true;

    for (const dir of [0, 1, 2, 3] as Direction[]) {
      const vec = DIR_VECTORS[dir];
      const nx = c.x + vec.x;
      const nz = c.z + vec.z;
      if (inBounds(nx, nz) && isWalkable(grid[nz][nx])) {
        touchesExisting = true;
      }
    }
  }

  return touchesExisting && carvesNewVoid;
}

export function applyRoomToGrid(
  grid: CellKind[][],
  blueprint: RoomBlueprint,
  originX: number,
  originZ: number,
  rotation: Direction,
): CellKind[][] {
  const next = cloneGrid(grid);
  const cells = getRoomWorldCells(blueprint, originX, originZ, rotation);
  for (const c of cells) {
    next[c.z][c.x] = c.kind;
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

export function hasAdjacentWall(grid: CellKind[][], x: number, z: number): boolean {
  for (const dir of [0, 1, 2, 3] as Direction[]) {
    const v = DIR_VECTORS[dir];
    const nx = x + v.x;
    const nz = z + v.z;
    if (!inBounds(nx, nz) || grid[nz][nx] === 'VOID') {
      return true;
    }
  }
  return false;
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

export function isWallTileWithOpenBack(
  grid: CellKind[][],
  x: number,
  z: number,
  dir: Direction,
): boolean {
  const backDir = ((dir + 2) % 4) as Direction;
  const back = DIR_VECTORS[backDir];
  const bx = x + back.x;
  const bz = z + back.z;
  return !inBounds(bx, bz) || grid[bz][bx] === 'VOID';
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
