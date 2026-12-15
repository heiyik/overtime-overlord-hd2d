import { ADVENTURER_CLASSES } from './adventurers';
import { ActiveAdventurer, AdventurerClassId, TraitId } from './types';

export function getThreatBudget(day: number): number {
  return Math.floor(10 + 4.5 * day + 0.45 * day * day);
}

const STARTER_TRAITS: TraitId[] = ['GREEDY', 'CLUMSY', 'CAUTIOUS', 'RECKLESS', 'COWARD'];

function pickTraits(
  day: number,
  classId: AdventurerClassId,
  rng: () => number,
): TraitId[] {
  if (classId === 'hero_sylvie') return ['MIMIC_HUNTER'];
  if (classId === 'hero_leon') return ['RECKLESS'];
  if (classId === 'hero_barnaby') return ['CAUTIOUS'];
  if (classId === 'hero_durin') return ['RECKLESS'];

  const count = day >= 11 ? 2 : day >= 6 && rng() < 0.45 ? 2 : 1;
  const pool: TraitId[] =
    day <= 3
      ? ['GREEDY', 'CLUMSY', 'GREEDY', 'COWARD', 'CAUTIOUS', 'RECKLESS']
      : STARTER_TRAITS;

  const picked: TraitId[] = [];
  for (let i = 0; i < count; i++) {
    const candidate = pool[Math.floor(rng() * pool.length)];
    if (!picked.includes(candidate)) {
      picked.push(candidate);
    }
  }
  if (picked.length === 0) picked.push('GREEDY');
  return picked;
}

function createUnit(
  day: number,
  index: number,
  classId: AdventurerClassId,
  traits: TraitId[],
  spawnDelay: number,
  opts?: {
    hpMult?: number;
    shielded?: boolean;
    immuneToFear?: boolean;
    trapResist?: number;
    bossNameOverride?: 'royal_captain' | 'inquisitor';
  },
): ActiveAdventurer {
  const def = ADVENTURER_CLASSES[classId];
  const dayScale = day === 15 ? 1 : 1 + Math.max(0, day - 1) * 0.065;
  const maxHp = Math.round(def.maxHp * dayScale * (opts?.hpMult ?? 1));
  const hasReckless = traits.includes('RECKLESS');
  const hasCautious = traits.includes('CAUTIOUS');
  const hasGreedy = traits.includes('GREEDY');

  const speedMult = (hasReckless ? 1.2 : 1) * (hasCautious ? 0.85 : 1);
  const cautionFactor = hasReckless ? 0.2 : hasCautious ? 2.5 : def.cautionFactor;
  const baseGreed =
    classId === 'hero_sylvie'
      ? 0.99
      : Math.min(0.95, def.baseGreed + (hasGreedy ? 0.45 : 0));

  return {
    uid: `adv_d${day}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    classId,
    spriteId: def.spriteId,
    traits,
    worldX: 8,
    worldZ: 1,
    hp: maxHp,
    maxHp,
    speed: def.speed * speedMult,
    atk: Math.round(def.atk * (day === 15 ? 1 : 1 + Math.max(0, day - 1) * 0.04)),
    attackInterval: def.attackInterval,
    range: def.range,
    bounty: def.bounty + Math.floor(day * 1.5),
    attackTimer: 0,
    cautionFactor,
    baseGreed,
    slowTimer: 0,
    flammableTimer: 0,
    poisonTimer: 0,
    poisonDps: 0,
    confusedTimer: 0,
    rootTimer: 0,
    pauseTimer: 0,
    sylvieTrappedTimer: 0,
    hitFlashTimer: 0,
    shielded: opts?.shielded ?? false,
    trapResist: opts?.trapResist ?? (day >= 11 && day < 15 ? 0.2 : 0),
    immuneToFear: opts?.immuneToFear ?? false,
    isFleeing: false,
    fled: false,
    targetChestUid: null,
    openingChestUid: null,
    ignoredChestUids: [],
    path: [],
    pathIndex: 0,
    intersectionsPassed: 0,
    lastTileKey: '8,1',
    spawnDelay,
    spawned: false,
    abilityTimer: classId === 'hero_barnaby' ? 10.0 : 3.5,
    admiredStatueIds: [],
    sapperDisarmedCount: 0,
    bossNameOverride: opts?.bossNameOverride,
  };
}

export function generateWaveForDay(day: number, rng: () => number = Math.random): ActiveAdventurer[] {
  if (day === 15) {
    // Legendary End-Game Hero Party (Spec 02 & Spec 04)
    return [
      createUnit(15, 0, 'hero_durin', ['RECKLESS'], 0.2, { immuneToFear: true }),
      createUnit(15, 1, 'hero_leon', ['RECKLESS'], 1.4, { immuneToFear: true }),
      createUnit(15, 2, 'hero_sylvie', ['MIMIC_HUNTER'], 2.5, { immuneToFear: true }),
      createUnit(15, 3, 'hero_barnaby', ['CAUTIOUS'], 3.6, { immuneToFear: true, shielded: true }),
    ];
  }

  if (day === 5) {
    // Mini-boss Royal Vanguard
    return [
      createUnit(5, 0, 'adv_tank', ['RECKLESS'], 0.2, {
        hpMult: 1.35,
        shielded: true,
        immuneToFear: true,
        bossNameOverride: 'royal_captain',
      }),
      createUnit(5, 1, 'adv_warrior', ['GREEDY'], 1.6),
      createUnit(5, 2, 'adv_cleric', ['CAUTIOUS'], 2.8),
      createUnit(5, 3, 'adv_rogue', ['GREEDY'], 4.0),
    ];
  }

  if (day === 10) {
    // Mid-boss Inquisition (double clerics + paladin, fear-immune)
    return [
      createUnit(10, 0, 'adv_tank', ['RECKLESS'], 0.2, {
        hpMult: 1.5,
        shielded: true,
        immuneToFear: true,
        bossNameOverride: 'inquisitor',
      }),
      createUnit(10, 1, 'adv_warrior', ['RECKLESS'], 1.4, { immuneToFear: true }),
      createUnit(10, 2, 'adv_cleric', ['CAUTIOUS'], 2.5, { immuneToFear: true }),
      createUnit(10, 3, 'adv_cleric', ['CAUTIOUS'], 3.7, { immuneToFear: true }),
      createUnit(10, 4, 'adv_mage', ['CAUTIOUS'], 4.8, { immuneToFear: true }),
    ];
  }

  const budget = getThreatBudget(day);
  let targetSize = 2;
  if (day <= 3) targetSize = day === 1 ? 2 : 3;
  else if (day === 4) targetSize = 3 + (rng() < 0.5 ? 1 : 0);
  else if (day <= 9) targetSize = 4 + (rng() < 0.5 ? 1 : 0);
  else targetSize = 5 + (rng() < 0.5 ? 1 : 0);

  let pool: AdventurerClassId[] = ['adv_warrior', 'adv_rogue', 'adv_mage'];
  if (day === 4) {
    pool = ['adv_warrior', 'adv_rogue', 'adv_mage', 'adv_cleric'];
  } else if (day >= 6) {
    pool = ['adv_warrior', 'adv_rogue', 'adv_mage', 'adv_cleric', 'adv_tank', 'adv_sapper'];
  }

  const units: ActiveAdventurer[] = [];
  let spent = 0;

  // Guarantee cleric on Day 4
  if (day === 4) {
    units.push(createUnit(day, 0, 'adv_cleric', pickTraits(day, 'adv_cleric', rng), 2.5));
    spent += ADVENTURER_CLASSES.adv_cleric.threatCost;
  }

  let safety = 0;
  while (units.length < targetSize && safety < 24) {
    safety++;
    const classId = pool[Math.floor(rng() * pool.length)];
    const cost = ADVENTURER_CLASSES[classId].threatCost;
    if (units.length > 1 && spent + cost > budget + 8) {
      continue;
    }
    const idx = units.length;
    units.push(createUnit(day, idx, classId, pickTraits(day, classId, rng), idx * 1.45));
    spent += cost;
  }

  if (units.length === 0) {
    units.push(createUnit(day, 0, 'adv_warrior', ['GREEDY'], 0.2));
  }

  // Re-order spawn delays sequentially
  return units.map((u, idx) => ({ ...u, spawnDelay: 0.25 + idx * 1.35 }));
}
