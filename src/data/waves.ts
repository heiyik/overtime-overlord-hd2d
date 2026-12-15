import { ADVENTURER_CLASSES } from './adventurers';
import { ActiveAdventurer, AdventurerClassId, TraitId } from './types';

export function getThreatBudget(day: number): number {
  return Math.floor(14 + 6.5 * day + 0.65 * day * day);
}

const STARTER_TRAITS: TraitId[] = ['GREEDY', 'CLUMSY', 'CAUTIOUS', 'RECKLESS', 'COWARD'];

function roleOrder(classId: AdventurerClassId): number {
  switch (classId) {
    case 'hero_durin':
    case 'adv_tank':
      return 0;
    case 'hero_leon':
    case 'adv_warrior':
      return 1;
    case 'adv_rogue':
    case 'adv_sapper':
      return 2;
    case 'hero_sylvie':
    case 'adv_mage':
      return 3;
    case 'hero_barnaby':
    case 'adv_cleric':
      return 4;
  }
}

function pickTraits(
  day: number,
  classId: AdventurerClassId,
  rng: () => number,
): TraitId[] {
  if (classId === 'hero_sylvie') return ['MIMIC_HUNTER'];
  if (classId === 'hero_leon') return ['RECKLESS'];
  if (classId === 'hero_barnaby') return ['CAUTIOUS'];
  if (classId === 'hero_durin') return ['RECKLESS'];

  const count = day >= 9 ? 2 : day >= 4 && rng() < 0.5 ? 2 : 1;
  const pool: TraitId[] =
    day <= 2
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
  const dayScale = day === 15 ? 1 : 1 + Math.max(0, day - 1) * 0.085;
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
    atk: Math.round(def.atk * (day === 15 ? 1 : 1 + Math.max(0, day - 1) * 0.055)),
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
    trapResist: opts?.trapResist ?? (day >= 11 && day < 15 ? 0.25 : 0),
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
    bubbleCooldown: 0,
    admiredStatueIds: [],
    sapperDisarmedCount: 0,
    bossNameOverride: opts?.bossNameOverride,
  };
}

export function generateWaveForDay(day: number, rng: () => number = Math.random): ActiveAdventurer[] {
  if (day === 15) {
    // Legendary End-Game Hero Party ordered front-to-back: Durin -> Leon -> Sylvie -> Barnaby
    return [
      createUnit(15, 0, 'hero_durin', ['RECKLESS'], 0.2, { immuneToFear: true }),
      createUnit(15, 1, 'hero_leon', ['RECKLESS'], 1.25, { immuneToFear: true }),
      createUnit(15, 2, 'hero_sylvie', ['MIMIC_HUNTER'], 2.3, { immuneToFear: true }),
      createUnit(15, 3, 'hero_barnaby', ['CAUTIOUS'], 3.35, { immuneToFear: true, shielded: true }),
    ];
  }

  if (day === 5) {
    // Mini-boss Royal Vanguard (5 units, frontline -> backline)
    return [
      createUnit(5, 0, 'adv_tank', ['RECKLESS'], 0.2, {
        hpMult: 1.4,
        shielded: true,
        immuneToFear: true,
        bossNameOverride: 'royal_captain',
      }),
      createUnit(5, 1, 'adv_warrior', ['GREEDY'], 1.35),
      createUnit(5, 2, 'adv_rogue', ['GREEDY'], 2.5),
      createUnit(5, 3, 'adv_mage', ['CAUTIOUS'], 3.65),
      createUnit(5, 4, 'adv_cleric', ['CAUTIOUS'], 4.8),
    ];
  }

  if (day === 10) {
    // Mid-boss Inquisition (6 units, fear-immune, frontline -> backline)
    return [
      createUnit(10, 0, 'adv_tank', ['RECKLESS'], 0.2, {
        hpMult: 1.55,
        shielded: true,
        immuneToFear: true,
        bossNameOverride: 'inquisitor',
      }),
      createUnit(10, 1, 'adv_warrior', ['RECKLESS'], 1.3, { immuneToFear: true }),
      createUnit(10, 2, 'adv_sapper', ['CAUTIOUS'], 2.4, { immuneToFear: true }),
      createUnit(10, 3, 'adv_mage', ['CAUTIOUS'], 3.5, { immuneToFear: true }),
      createUnit(10, 4, 'adv_cleric', ['CAUTIOUS'], 4.6, { immuneToFear: true }),
      createUnit(10, 5, 'adv_cleric', ['CAUTIOUS'], 5.7, { immuneToFear: true }),
    ];
  }

  const budget = getThreatBudget(day);
  let targetSize = 3;
  if (day === 1) targetSize = 3;
  else if (day === 2) targetSize = 3 + (rng() < 0.5 ? 1 : 0);
  else if (day === 3) targetSize = 4;
  else if (day === 4) targetSize = 4 + (rng() < 0.5 ? 1 : 0);
  else if (day <= 9) targetSize = 5 + (rng() < 0.5 ? 1 : 0);
  else targetSize = 6 + (rng() < 0.5 ? 1 : 0);

  let pool: AdventurerClassId[] = ['adv_warrior', 'adv_rogue', 'adv_mage'];
  if (day === 3) {
    pool = ['adv_warrior', 'adv_rogue', 'adv_mage', 'adv_cleric', 'adv_tank'];
  } else if (day >= 4) {
    pool = ['adv_warrior', 'adv_rogue', 'adv_mage', 'adv_cleric', 'adv_tank', 'adv_sapper'];
  }

  const units: ActiveAdventurer[] = [];
  let spent = 0;

  const pushRole = (classId: AdventurerClassId) => {
    const idx = units.length;
    units.push(createUnit(day, idx, classId, pickTraits(day, classId, rng), 0));
    spent += ADVENTURER_CLASSES[classId].threatCost;
  };

  // Guaranteed frontline/support synergy anchors per tier
  if (day <= 2) {
    pushRole('adv_warrior');
  } else if (day === 3) {
    pushRole('adv_warrior');
    pushRole('adv_cleric');
  } else if (day === 4) {
    pushRole('adv_tank');
    pushRole('adv_cleric');
  } else if (day <= 9) {
    pushRole(rng() < 0.65 ? 'adv_tank' : 'adv_warrior');
    pushRole(rng() < 0.65 ? 'adv_cleric' : 'adv_sapper');
  } else {
    pushRole('adv_tank');
    pushRole('adv_cleric');
    pushRole('adv_sapper');
  }

  let safety = 0;
  while (units.length < targetSize && safety < 28) {
    safety++;
    const classId = pool[Math.floor(rng() * pool.length)];
    const cost = ADVENTURER_CLASSES[classId].threatCost;
    if (units.length > 1 && spent + cost > budget + 10) {
      continue;
    }
    pushRole(classId);
  }

  if (units.length === 0) {
    pushRole('adv_warrior');
  }

  // Frontline tanks/warriors enter first, ranged & clerics trail safely behind
  units.sort((a, b) => roleOrder(a.classId) - roleOrder(b.classId));

  return units.map((u, idx) => ({ ...u, spawnDelay: 0.2 + idx * 1.15 }));
}
