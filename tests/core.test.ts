import { describe, expect, it } from 'vitest';
import { FLOOR_BRUSH_MAP } from '../src/data/rooms';
import { generateWaveForDay, getThreatBudget } from '../src/data/waves';
import {
  applyFloorBrush,
  canPaintFloor,
  CORE_POS,
  createInitialGrid,
  ENTRANCE_POS,
} from '../src/engine/grid';
import {
  computeChestAttractionChance,
  findDynamicPathAStar,
  findShortestPathBFS,
  keyOf,
} from '../src/engine/pathfinding';
import {
  createDefaultSaveData,
  decodeSavePayload,
  encodeSaveToBase64,
  evaluateNewUnlocks,
} from '../src/engine/saveSystem';

describe('Grid & Free 1x1 Floor Painting', () => {
  it('initializes 16x16 grid with BFS path from Entrance to Core', () => {
    const grid = createInitialGrid();
    expect(grid.length).toBe(16);
    expect(grid[0].length).toBe(16);

    const bfs = findShortestPathBFS(grid, ENTRANCE_POS, CORE_POS);
    expect(bfs.connected).toBe(true);
    expect(bfs.path[0]).toEqual(ENTRANCE_POS);
    expect(bfs.path[bfs.path.length - 1]).toEqual(CORE_POS);
  });

  it('paints and erases 1x1 tiles while protecting Entrance, Core, Carpet, and perimeter rim', () => {
    const grid = createInitialGrid();

    expect(FLOOR_BRUSH_MAP.floor_stone.initiallyUnlocked).toBe(true);
    expect(FLOOR_BRUSH_MAP.floor_swamp.initiallyUnlocked).toBe(false);

    // Paint VOID interior tile to STONE -> SWAMP -> erase back to VOID
    expect(canPaintFloor(grid, 'floor_stone', 9, 4).ok).toBe(true);
    const withStone = applyFloorBrush(grid, 'floor_stone', 9, 4);
    expect(withStone[4][9]).toBe('STONE');
    expect(canPaintFloor(withStone, 'floor_stone', 9, 4).reason).toBe('same');

    const withSwamp = applyFloorBrush(withStone, 'floor_swamp', 9, 4);
    expect(withSwamp[4][9]).toBe('SWAMP');

    const erased = applyFloorBrush(withSwamp, 'floor_erase', 9, 4);
    expect(erased[4][9]).toBe('VOID');

    // Perimeter rim & special tiles remain protected
    expect(canPaintFloor(grid, 'floor_stone', 0, 4).ok).toBe(false);
    expect(canPaintFloor(grid, 'floor_erase', ENTRANCE_POS.x, ENTRANCE_POS.z).ok).toBe(false);
    expect(canPaintFloor(grid, 'floor_erase', CORE_POS.x, CORE_POS.z).ok).toBe(false);
    expect(canPaintFloor(grid, 'floor_erase', 7, 12).reason).toBe('protected');
  });

  it('detects blocked BFS path when sealed off', () => {
    const grid = createInitialGrid();
    const blocked = new Set([keyOf(8, 3)]);
    const bfs = findShortestPathBFS(grid, ENTRANCE_POS, CORE_POS, blocked);
    expect(bfs.connected).toBe(false);
  });
});

describe('Dynamic A* & Bait Attraction', () => {
  it('routes CAUTIOUS adventurers around high-danger tiles while RECKLESS ignores danger', () => {
    let grid = createInitialGrid();
    // Paint (9,5) and (9,8) adjacent to starter chamber (x=9,z=6..7) to form a 5-step detour
    grid = applyFloorBrush(grid, 'floor_stone', 9, 5);
    grid = applyFloorBrush(grid, 'floor_stone', 9, 8);
    const danger = new Map<string, number>([[keyOf(8, 6), 40]]);

    // Direct: (8,5)->(8,6)->(8,7)->(8,8) = base 30; Detour via x=9 = base 50
    // CAUTIOUS (2.5): 30 + 40*2.5 = 130 > 50 -> detours around (8,6)
    const cautiousPath = findDynamicPathAStar(grid, { x: 8, z: 5 }, { x: 8, z: 8 }, danger, 2.5);
    const cautiousHits8_6 = cautiousPath.some((p) => p.x === 8 && p.z === 6);
    expect(cautiousHits8_6).toBe(false);

    // RECKLESS (0.2): 30 + 40*0.2 = 38 < 50 -> charges straight through (8,6)
    const recklessPath = findDynamicPathAStar(grid, { x: 8, z: 5 }, { x: 8, z: 8 }, danger, 0.2);
    const recklessHits8_6 = recklessPath.some((p) => p.x === 8 && p.z === 6);
    expect(recklessHits8_6).toBe(true);
  });

  it('clamps chest attraction chance and enforces 0.99 for MIMIC_HUNTER', () => {
    expect(computeChestAttractionChance(0.1, 0.25, 0.9, false)).toBeCloseTo(0.05);
    expect(computeChestAttractionChance(0.85, 0.6, 0, false)).toBeCloseTo(0.99);
    expect(computeChestAttractionChance(0.0, 0.0, 0.9, true)).toBeCloseTo(0.99);
  });
});

describe('Wave Generator & Save System', () => {
  it('computes ThreatBudget(D) per Spec 02 and spawns Day 15 Hero Party', () => {
    expect(getThreatBudget(1)).toBe(14);
    expect(getThreatBudget(10)).toBe(100);
    expect(getThreatBudget(15)).toBe(178);

    const day15 = generateWaveForDay(15);
    expect(day15.length).toBe(4);
    expect(day15.map((u) => u.classId).sort()).toEqual([
      'hero_barnaby',
      'hero_durin',
      'hero_leon',
      'hero_sylvie',
    ]);
    const sylvie = day15.find((u) => u.classId === 'hero_sylvie')!;
    expect(sylvie.traits).toContain('MIMIC_HUNTER');
  });

  it('round-trips SaveData via Base64 and evaluates unlocks including hidden Swamp brush', () => {
    const save = createDefaultSaveData();
    save.stats.rotationsCount = 15;
    save.stats.floorsModified = 12;
    const unlocked = evaluateNewUnlocks(save, { dayCleared: 6, noCoreDamage: true });
    expect(unlocked).toContain('unlock_swamp');
    expect(unlocked).toContain('unlock_gargoyle');
    expect(unlocked).toContain('unlock_gravity');

    const b64 = encodeSaveToBase64(save);
    const decoded = decodeSavePayload(b64);
    expect(decoded).not.toBeNull();
    expect(decoded!.stats.rotationsCount).toBe(15);
    expect(decoded!.stats.floorsModified).toBe(12);
    expect(decoded!.unlockedIds).toContain('unlock_swamp');
  });
});
