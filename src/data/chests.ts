import { ChestDef, ChestId } from './types';

export const CHEST_DEFS: ChestDef[] = [
  {
    id: 'CHEST_WOOD',
    spriteId: 'chest_wood',
    cost: 20,
    lureBonus: 0.25,
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
  },
  {
    id: 'CHEST_POISON_GAS',
    spriteId: 'chest_poison',
    cost: 45,
    lureBonus: 0.35,
    initiallyUnlocked: false,
    unlockKey: 'unlock_poison_chest',
  },
  {
    id: 'CHEST_MIMIC',
    spriteId: 'chest_mimic',
    cost: 75,
    lureBonus: 0.4,
    initiallyUnlocked: false,
    unlockKey: 'unlock_mimic',
  },
  {
    id: 'CHEST_CURSED_GOLD',
    spriteId: 'chest_cursed_gold',
    cost: 100,
    lureBonus: 0.6,
    initiallyUnlocked: false,
    unlockKey: 'unlock_cursed_gold',
  },
];

export const CHEST_MAP: Record<ChestId, ChestDef> = Object.fromEntries(
  CHEST_DEFS.map((c) => [c.id, c]),
) as Record<ChestId, ChestDef>;
