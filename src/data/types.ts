export type Locale = 'zh-TW' | 'en';

export type GamePhase =
  | 'MAIN_MENU'
  | 'BUILD_PHASE'
  | 'INVASION_PHASE'
  | 'REWARD_PHASE'
  | 'VICTORY_RUN'
  | 'GAME_OVER';

export type CellKind = 'VOID' | 'STONE' | 'SWAMP' | 'CARPET' | 'ENTRANCE' | 'CORE';

export type Direction = 0 | 1 | 2 | 3; // 0: North (-Z), 1: East (+X), 2: South (+Z), 3: West (-X)

export interface GridPos {
  x: number;
  z: number;
}

export type FloorBrushId = 'floor_stone' | 'floor_erase' | 'floor_swamp';

export interface FloorBrushDef {
  id: FloorBrushId;
  spriteId: string;
  initiallyUnlocked: boolean;
  unlockKey: string;
  continuous: boolean;
}

export type TrapPlacement = 'floor' | 'wall';

export type TrapId =
  | 'TRAP_SPIKE'
  | 'TRAP_SLIME_PAD'
  | 'TRAP_ARROW_WALL'
  | 'TRAP_SPRING'
  | 'TRAP_FLAME_VENT'
  | 'TRAP_GRAVITY_RUNE';

export interface TrapDef {
  id: TrapId;
  spriteId: string;
  placement: TrapPlacement;
  cost: number;
  damage: number;
  cooldown: number;
  directional: boolean;
  continuous: boolean;
  initiallyUnlocked: boolean;
  unlockKey: string;
}

export type MonsterId =
  | 'MON_SLIME'
  | 'MON_GOBLIN_ARCHER'
  | 'MON_SKELETON_GUARD'
  | 'MON_SUCCUBUS_HR'
  | 'MON_GARGOYLE'
  | 'MON_LICH_ACCOUNTANT';

export interface MonsterDef {
  id: MonsterId;
  spriteId: string;
  cost: number;
  hp: number;
  atk: number;
  attackInterval: number;
  range: number;
  aggroRange: number;
  initiallyUnlocked: boolean;
  unlockKey: string;
}

export type ChestId =
  | 'CHEST_WOOD'
  | 'CHEST_POISON_GAS'
  | 'CHEST_MIMIC'
  | 'CHEST_CURSED_GOLD';

export interface ChestDef {
  id: ChestId;
  spriteId: string;
  cost: number;
  lureBonus: number;
  initiallyUnlocked: boolean;
  unlockKey: string;
}

export type TraitId =
  | 'GREEDY'
  | 'CAUTIOUS'
  | 'RECKLESS'
  | 'COWARD'
  | 'CLUMSY'
  | 'MIMIC_HUNTER';

export type AdventurerClassId =
  | 'adv_warrior'
  | 'adv_rogue'
  | 'adv_mage'
  | 'adv_cleric'
  | 'adv_tank'
  | 'adv_sapper'
  | 'hero_leon'
  | 'hero_sylvie'
  | 'hero_barnaby'
  | 'hero_durin';

export interface AdventurerClassDef {
  id: AdventurerClassId;
  spriteId: string;
  maxHp: number;
  speed: number;
  atk: number;
  attackInterval: number;
  range: number;
  bounty: number;
  baseGreed: number;
  cautionFactor: number;
  isHero?: boolean;
  isBoss?: boolean;
  threatCost: number;
}

export interface PlacedTrap {
  uid: string;
  defId: TrapId;
  x: number;
  z: number;
  dir: Direction;
  cooldownTimer: number;
  activeAnimTimer: number;
  revealed: boolean;
  disarmed: boolean;
}

export interface PlacedMonster {
  uid: string;
  defId: MonsterId;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  worldX: number;
  worldZ: number;
  hp: number;
  maxHp: number;
  atk: number;
  attackInterval: number;
  attackTimer: number;
  hitFlashTimer: number;
  shieldCharges: number;
  disguised: boolean; // Gargoyle statue state
  isMiniSlime?: boolean;
  isConvertedMimic?: boolean;
  alive: boolean;
}

export interface PlacedChest {
  uid: string;
  defId: ChestId;
  x: number;
  z: number;
  opened: boolean;
  triggered: boolean;
  openingProgress: number;
  poisonTimer: number;
}

export interface ActiveAdventurer {
  uid: string;
  classId: AdventurerClassId;
  spriteId: string;
  traits: TraitId[];
  worldX: number;
  worldZ: number;
  hp: number;
  maxHp: number;
  speed: number;
  atk: number;
  attackInterval: number;
  attackTimer: number;
  range: number;
  bounty: number;
  cautionFactor: number;
  baseGreed: number;
  // Status effects
  slowTimer: number;
  flammableTimer: number;
  poisonTimer: number;
  poisonDps: number;
  confusedTimer: number;
  rootTimer: number;
  pauseTimer: number;
  sylvieTrappedTimer: number;
  hitFlashTimer: number;
  // Special combat flags
  shielded: boolean; // Barnaby goddess shield or Day 5 Knight shield
  trapResist: number;
  immuneToFear: boolean;
  isFleeing: boolean;
  fled: boolean;
  // Pathing & Chest AI
  targetChestUid: string | null;
  openingChestUid: string | null;
  ignoredChestUids: string[];
  path: GridPos[];
  pathIndex: number;
  intersectionsPassed: number;
  lastTileKey: string;
  spawnDelay: number;
  spawned: boolean;
  // Hero / Class timers
  abilityTimer: number;
  bubbleCooldown: number;
  admiredStatueIds: string[];
  sapperDisarmedCount: number;
  bossNameOverride?: 'royal_captain' | 'inquisitor';
}

export interface ActiveProjectile {
  uid: string;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  vx: number;
  vz: number;
  life: number;
  color: string;
  kind: 'arrow' | 'fire' | 'magic' | 'lich_arc' | 'sylvie_beam';
}

export interface SpeechBubble {
  uid: string;
  worldX: number;
  worldZ: number;
  text: string;
  tone: 'normal' | 'panic' | 'greedy' | 'boss';
  ttl: number;
}

export interface FloatingText {
  uid: string;
  worldX: number;
  worldZ: number;
  text: string;
  color: string;
  ttl: number;
}

export interface ScreenAnchor {
  uid: string;
  x: number;
  y: number;
  visible: boolean;
}

export type RelicRarity = 'common' | 'rare' | 'legendary';

export interface RelicDef {
  id: string;
  rarity: RelicRarity;
  iconId: string;
}

export type RewardOption =
  | { kind: 'trap'; id: TrapId; rarity: RelicRarity }
  | { kind: 'monster'; id: MonsterId; rarity: RelicRarity }
  | { kind: 'chest'; id: ChestId; rarity: RelicRarity }
  | { kind: 'relic'; id: string; rarity: RelicRarity };

export type OverlordSkillId = 'skill_seal' | 'skill_darkness' | 'skill_overtime';

export interface OverlordSkillDef {
  id: OverlordSkillId;
  cooldown: number;
  duration: number;
}

export type BuildSelection =
  | { category: 'floor'; id: FloorBrushId }
  | { category: 'trap'; id: TrapId }
  | { category: 'monster'; id: MonsterId }
  | { category: 'chest'; id: ChestId }
  | { category: 'skill'; id: OverlordSkillId };

export interface InspectedUnit {
  kind: 'trap' | 'monster' | 'chest';
  uid: string;
  x: number;
  z: number;
}

export interface MetaStats {
  totalRuns: number;
  victories: number;
  bestDay: number;
  totalKills: number;
  springTrapComboKills: number; // Push adventurers into other traps
  rotationsCount: number;
  chestLureCount: number;
  monsterBlockSeconds: number;
  floorsModified: number;
}

export interface SaveData {
  version: number;
  unlockedIds: string[];
  stats: MetaStats;
}

export interface WaveSummary {
  day: number;
  kills: number;
  fled: number;
  killBounty: number;
  survivingMonsterBonus: number;
  unopenedChestBonus: number;
  cursedGoldBonus: number;
  totalGoldEarned: number;
  noCoreDamage: boolean;
}
