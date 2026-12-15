import { describe, expect, it } from 'vitest';
import { FLOOR_BRUSH_MAP } from '../src/data/rooms';
import { ActiveAdventurer } from '../src/data/types';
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
import { SimulationState, stepInvasionSimulation } from '../src/engine/simulation';
import { getTranslations } from '../src/i18n';

function makeSimUnit(
  uid: string,
  classId: ActiveAdventurer['classId'],
  x: number,
  z: number,
  overrides?: Partial<ActiveAdventurer>,
): ActiveAdventurer {
  return {
    uid,
    classId,
    spriteId: classId,
    traits: ['CAUTIOUS'],
    worldX: x,
    worldZ: z,
    hp: 120,
    maxHp: 120,
    speed: 1.5,
    atk: 20,
    attackInterval: 1.0,
    attackTimer: 0,
    range: 1.2,
    bounty: 20,
    cautionFactor: 1.0,
    baseGreed: 0.2,
    slowTimer: 0,
    flammableTimer: 0,
    poisonTimer: 0,
    poisonDps: 0,
    confusedTimer: 0,
    rootTimer: 0,
    pauseTimer: 0,
    sylvieTrappedTimer: 0,
    hitFlashTimer: 0,
    shielded: false,
    trapResist: 0,
    immuneToFear: false,
    isFleeing: false,
    fled: false,
    targetChestUid: null,
    openingChestUid: null,
    ignoredChestUids: [],
    path: [],
    pathIndex: 0,
    intersectionsPassed: 0,
    lastTileKey: `${Math.round(x)},${Math.round(z)}`,
    spawnDelay: 0,
    spawned: true,
    abilityTimer: 5,
    bubbleCooldown: 0,
    admiredStatueIds: [],
    sapperDisarmedCount: 0,
    ...overrides,
  };
}

function makeBaseSimState(adventurers: ActiveAdventurer[]): SimulationState {
  return {
    day: 3,
    waveElapsed: 1,
    coreHp: 500,
    maxCoreHp: 500,
    gold: 150,
    grid: createInitialGrid(),
    traps: [],
    monsters: [],
    chests: [],
    adventurers,
    projectiles: [],
    dangerMap: new Map(),
    bubbles: [],
    floatingTexts: [],
    relics: [],
    sealedTiles: new Map(),
    darknessTimer: 0,
    overtimeTimer: 0,
    enemyFrenzyTimer: 0,
    squadMorale: 60,
    waveKills: 0,
    waveFled: 0,
    waveKillBounty: 0,
    waveDamageTaken: 0,
    springCombosDelta: 0,
    lureEventsDelta: 0,
    monsterBlockDelta: 0,
    combosTriggeredRun: 0,
    overlordPanicCooldown: 0,
  };
}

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

    const cautiousPath = findDynamicPathAStar(grid, { x: 8, z: 5 }, { x: 8, z: 8 }, danger, 2.5);
    const cautiousHits8_6 = cautiousPath.some((p) => p.x === 8 && p.z === 6);
    expect(cautiousHits8_6).toBe(false);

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

describe('Wave Generator & Difficulty Curve', () => {
  it('uses accelerated ThreatBudget(D), guarantees Day 3 cleric, and orders frontliners first', () => {
    expect(getThreatBudget(1)).toBe(21);
    expect(getThreatBudget(10)).toBe(144);
    expect(getThreatBudget(15)).toBe(257);

    const day3 = generateWaveForDay(3, () => 0.1);
    expect(day3.some((u) => u.classId === 'adv_cleric')).toBe(true);
    expect(['adv_warrior', 'adv_tank']).toContain(day3[0].classId);

    const day15 = generateWaveForDay(15);
    expect(day15.length).toBe(4);
    expect(day15[0].classId).toBe('hero_durin');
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

describe('Simulation Teamwork & Morale', () => {
  it('cleric heals lowest critical ally, grants shield, and emits support bubble', () => {
    const t = getTranslations('zh-TW');
    const warrior = makeSimUnit('w1', 'adv_warrior', 8, 6, {
      hp: 25,
      maxHp: 135,
      pauseTimer: 1,
    });
    const cleric = makeSimUnit('c1', 'adv_cleric', 8, 5, {
      abilityTimer: 0.05,
      pauseTimer: 1,
    });
    const sim = makeBaseSimState([warrior, cleric]);

    stepInvasionSimulation(sim, 0.1, t);

    expect(warrior.hp).toBe(70);
    expect(warrior.shielded).toBe(true);
    expect(sim.bubbles.some((b) => b.text === t.squad.supportBubble)).toBe(true);
  });

  it('sapper disarms revealed trap and boosts squad morale', () => {
    const t = getTranslations('zh-TW');
    const sapper = makeSimUnit('s1', 'adv_sapper', 8, 4.92, {
      path: [
        { x: 8, z: 4 },
        { x: 8, z: 5 },
      ],
      pathIndex: 1,
    });
    const sim = makeBaseSimState([sapper]);
    sim.traps.push({
      uid: 'tr1',
      defId: 'TRAP_SPIKE',
      x: 8,
      z: 5,
      dir: 0,
      cooldownTimer: 0,
      activeAnimTimer: 0,
      revealed: true,
      disarmed: false,
    });

    stepInvasionSimulation(sim, 0.1, t);

    expect(sim.traps[0].disarmed).toBe(true);
    expect(sapper.sapperDisarmedCount).toBe(1);
    expect(sim.squadMorale).toBe(64);
  });

  it('applies 1.35x Core damage pressure and adjusts morale on combat outcomes', () => {
    const t = getTranslations('zh-TW');
    const warrior = makeSimUnit('w_core', 'adv_warrior', CORE_POS.x, CORE_POS.z, {
      atk: 20,
      attackTimer: 0,
    });
    const sim = makeBaseSimState([warrior]);
    sim.monsters.push({
      uid: 'm1',
      defId: 'MON_SLIME',
      x: 8,
      z: 6,
      homeX: 8,
      homeZ: 6,
      worldX: 8,
      worldZ: 6,
      hp: 10,
      maxHp: 80,
      atk: 5,
      attackInterval: 1,
      attackTimer: 1,
      hitFlashTimer: 0,
      shieldCharges: 0,
      disguised: false,
      alive: true,
    });

    // Warrior hits Core for round(20 * 1.35) = 27
    stepInvasionSimulation(sim, 0.1, t);
    expect(500 - sim.coreHp).toBe(27);

    // Slayer at (8,6) defeats slime -> +8 morale
    const slayer = makeSimUnit('w_slay', 'adv_warrior', 8, 6, {
      atk: 30,
      attackTimer: 0,
    });
    sim.adventurers.push(slayer);
    stepInvasionSimulation(sim, 0.1, t);
    expect(sim.monsters[0].alive).toBe(false);
    expect(sim.squadMorale).toBe(68);
  });
});
