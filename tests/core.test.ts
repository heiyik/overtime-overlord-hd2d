import { describe, expect, it } from 'vitest';
import { ROOM_MAP } from '../src/data/rooms';
import { generateWaveForDay, getThreatBudget } from '../src/data/waves';
import {
  applyRoomToGrid,
  canPlaceRoom,
  CORE_POS,
  createInitialGrid,
  ENTRANCE_POS,
  rotateMatrix90,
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

describe('Grid & Room Stitching', () => {
  it('initializes 16x16 grid with BFS path from Entrance to Core', () => {
    const grid = createInitialGrid();
    expect(grid.length).toBe(16);
    expect(grid[0].length).toBe(16);

    const bfs = findShortestPathBFS(grid, ENTRANCE_POS, CORE_POS);
    expect(bfs.connected).toBe(true);
    expect(bfs.path[0]).toEqual(ENTRANCE_POS);
    expect(bfs.path[bfs.path.length - 1]).toEqual(CORE_POS);
  });

  it('rotates rectangular room matrix cleanly through 4 steps', () => {
    const bp = ROOM_MAP.room_kill_1x4; // 1x4
    const r1 = rotateMatrix90(bp.cells, 1); // 4x1
    expect(r1.length).toBe(4);
    expect(r1[0].length).toBe(1);
    const r4 = rotateMatrix90(bp.cells, 4);
    expect(r4).toEqual(bp.cells);
  });

  it('validates room adjacency and rejects overlapping or out-of-bounds rooms', () => {
    const grid = createInitialGrid();
    const bp = ROOM_MAP.room_cross_2x2;
    // Adjacent to corridor at (8, 4) -> origin (9, 4)
    expect(canPlaceRoom(grid, bp, 9, 4, 0)).toBe(true);
    // Overlaps existing corridor at (8, 4)
    expect(canPlaceRoom(grid, bp, 8, 4, 0)).toBe(false);
    // Floating disconnected room at (2, 2)
    expect(canPlaceRoom(grid, bp, 2, 2, 0)).toBe(false);
    // Out of bounds margin
    expect(canPlaceRoom(grid, bp, 0, 4, 0)).toBe(false);

    const nextGrid = applyRoomToGrid(grid, bp, 9, 4, 0);
    expect(nextGrid[4][9]).toBe('STONE');
    expect(nextGrid[5][10]).toBe('STONE');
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
    const baseGrid = createInitialGrid();
    // Attach vertical 1x4 corridor at x=9, z=5..8 creating an alternate loop around (8,6)
    const grid = applyRoomToGrid(baseGrid, ROOM_MAP.room_kill_1x4, 9, 5, 1);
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

  it('round-trips SaveData via Base64 and evaluates unlocks', () => {
    const save = createDefaultSaveData();
    save.stats.rotationsCount = 15;
    const unlocked = evaluateNewUnlocks(save, { dayCleared: 6, noCoreDamage: true });
    expect(unlocked).toContain('unlock_gargoyle');
    expect(unlocked).toContain('unlock_gravity');

    const b64 = encodeSaveToBase64(save);
    const decoded = decodeSavePayload(b64);
    expect(decoded).not.toBeNull();
    expect(decoded!.stats.rotationsCount).toBe(15);
    expect(decoded!.unlockedIds).toContain('unlock_gargoyle');
  });
});
