import { RoomBlueprint } from './types';

export const ROOM_BLUEPRINTS: RoomBlueprint[] = [
  {
    id: 'room_cross_2x2',
    cost: 40,
    cells: [
      ['STONE', 'STONE'],
      ['STONE', 'STONE'],
    ],
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
  },
  {
    id: 'room_kill_1x4',
    cost: 45,
    cells: [['STONE', 'STONE', 'STONE', 'STONE']],
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
  },
  {
    id: 'room_l_bend_2x2',
    cost: 35,
    cells: [
      ['STONE', 'STONE'],
      ['STONE', 'STONE'],
    ],
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
  },
  {
    id: 'room_treasure_3x3',
    cost: 75,
    cells: [
      ['STONE', 'STONE', 'STONE'],
      ['STONE', 'STONE', 'STONE'],
      ['STONE', 'STONE', 'STONE'],
    ],
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
  },
  {
    id: 'room_swamp_3x2',
    cost: 65,
    cells: [
      ['SWAMP', 'SWAMP', 'SWAMP'],
      ['SWAMP', 'SWAMP', 'SWAMP'],
    ],
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
  },
];

export const ROOM_MAP = Object.fromEntries(ROOM_BLUEPRINTS.map((r) => [r.id, r]));
