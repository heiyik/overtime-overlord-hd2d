import { CHEST_MAP } from '../data/chests';
import { ActiveAdventurer, CellKind, GridPos, PlacedChest } from '../data/types';
import { DIR_VECTORS, GRID_SIZE, inBounds, isWalkable } from './grid';

export function keyOf(x: number, z: number): string {
  return `${x},${z}`;
}

export function findShortestPathBFS(
  grid: CellKind[][],
  start: GridPos,
  goal: GridPos,
  blockedKeys?: Set<string>,
): { connected: boolean; path: GridPos[] } {
  if (!inBounds(start.x, start.z) || !inBounds(goal.x, goal.z)) {
    return { connected: false, path: [] };
  }
  if (!isWalkable(grid[start.z][start.x]) || !isWalkable(grid[goal.z][goal.x])) {
    return { connected: false, path: [] };
  }

  const queue: GridPos[] = [start];
  const visited = new Set<string>([keyOf(start.x, start.z)]);
  const parent = new Map<string, GridPos>();

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.x === goal.x && cur.z === goal.z) {
      const path: GridPos[] = [];
      let trace: GridPos | undefined = cur;
      while (trace) {
        path.push(trace);
        const pKey = keyOf(trace.x, trace.z);
        trace = parent.get(pKey);
      }
      path.reverse();
      return { connected: true, path };
    }

    for (const dir of [0, 1, 2, 3] as const) {
      const vec = DIR_VECTORS[dir];
      const nx = cur.x + vec.x;
      const nz = cur.z + vec.z;
      if (!inBounds(nx, nz)) continue;
      if (!isWalkable(grid[nz][nx])) continue;
      const nKey = keyOf(nx, nz);
      if (blockedKeys?.has(nKey) && !(nx === goal.x && nz === goal.z)) continue;
      if (visited.has(nKey)) continue;
      visited.add(nKey);
      parent.set(nKey, cur);
      queue.push({ x: nx, z: nz });
    }
  }

  return { connected: false, path: [] };
}

export function findDynamicPathAStar(
  grid: CellKind[][],
  start: GridPos,
  goal: GridPos,
  dangerMap: Map<string, number>,
  cautionFactor: number,
  blockedKeys?: Set<string>,
): GridPos[] {
  if (!inBounds(start.x, start.z) || !inBounds(goal.x, goal.z)) return [];
  if (!isWalkable(grid[start.z][start.x]) || !isWalkable(grid[goal.z][goal.x])) return [];

  const startKey = keyOf(start.x, start.z);
  const goalKey = keyOf(goal.x, goal.z);

  const open: Array<{ pos: GridPos; f: number }> = [
    { pos: start, f: Math.abs(goal.x - start.x) + Math.abs(goal.z - start.z) },
  ];
  const gScore = new Map<string, number>([[startKey, 0]]);
  const parent = new Map<string, GridPos>();
  const closed = new Set<string>();

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0].pos;
    const cKey = keyOf(current.x, current.z);

    if (cKey === goalKey) {
      const path: GridPos[] = [];
      let trace: GridPos | undefined = current;
      while (trace) {
        path.push(trace);
        trace = parent.get(keyOf(trace.x, trace.z));
      }
      path.reverse();
      return path;
    }

    if (closed.has(cKey)) continue;
    closed.add(cKey);

    const curG = gScore.get(cKey) ?? Infinity;

    for (const dir of [0, 1, 2, 3] as const) {
      const vec = DIR_VECTORS[dir];
      const nx = current.x + vec.x;
      const nz = current.z + vec.z;
      if (!inBounds(nx, nz)) continue;
      const cell = grid[nz][nx];
      if (!isWalkable(cell)) continue;
      const nKey = keyOf(nx, nz);
      if (blockedKeys?.has(nKey) && nKey !== goalKey) continue;
      if (closed.has(nKey)) continue;

      const baseCost = cell === 'SWAMP' ? 18 : 10;
      const perceivedDanger = dangerMap.get(nKey) ?? 0;
      const stepCost = baseCost + perceivedDanger * cautionFactor;
      const tentativeG = curG + stepCost;

      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        parent.set(nKey, current);
        gScore.set(nKey, tentativeG);
        const h = (Math.abs(goal.x - nx) + Math.abs(goal.z - nz)) * 10;
        open.push({ pos: { x: nx, z: nz }, f: tentativeG + h });
      }
    }
  }

  return [];
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeChestAttractionChance(
  baseGreed: number,
  chestLureBonus: number,
  dangerPenalty: number,
  isMimicHunter: boolean,
  relicBonus = 0,
): number {
  if (isMimicHunter) return 0.99;
  return clamp(baseGreed + chestLureBonus + relicBonus - dangerPenalty, 0.05, 0.99);
}

export function evaluateBaitAttraction(
  adventurer: ActiveAdventurer,
  chests: PlacedChest[],
  dangerMap: Map<string, number>,
  relicLureBonus = 0,
  rng: () => number = Math.random,
): PlacedChest | null {
  if (adventurer.isFleeing || adventurer.targetChestUid || adventurer.openingChestUid) {
    return null;
  }

  const isMimicHunter =
    adventurer.classId === 'hero_sylvie' ||
    adventurer.traits.includes('MIMIC_HUNTER');

  let closestChest: PlacedChest | null = null;
  let closestDist = Infinity;

  for (const chest of chests) {
    if (chest.opened || chest.triggered) continue;
    if (adventurer.ignoredChestUids.includes(chest.uid)) continue;
    const dist = Math.hypot(chest.x - adventurer.worldX, chest.z - adventurer.worldZ);
    if (dist <= 5.2 && dist < closestDist) {
      closestDist = dist;
      closestChest = chest;
    }
  }

  if (!closestChest) return null;

  const def = CHEST_MAP[closestChest.defId];
  const localDanger = dangerMap.get(keyOf(closestChest.x, closestChest.z)) ?? 0;
  const dangerPenalty = isMimicHunter ? 0 : Math.min(0.45, (localDanger / 100) * 0.25);

  const chance = computeChestAttractionChance(
    adventurer.baseGreed,
    def.lureBonus,
    dangerPenalty,
    isMimicHunter,
    relicLureBonus,
  );

  if (rng() <= chance) {
    return closestChest;
  }
  // Remember rejected chest so unit doesn't re-roll every frame
  adventurer.ignoredChestUids.push(closestChest.uid);
  return null;
}

export function countWalkableNeighbors(grid: CellKind[][], x: number, z: number): GridPos[] {
  const out: GridPos[] = [];
  for (const dir of [0, 1, 2, 3] as const) {
    const v = DIR_VECTORS[dir];
    const nx = x + v.x;
    const nz = z + v.z;
    if (nx >= 0 && nx < GRID_SIZE && nz >= 0 && nz < GRID_SIZE && isWalkable(grid[nz][nx])) {
      out.push({ x: nx, z: nz });
    }
  }
  return out;
}
