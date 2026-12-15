import { FloorBrushDef, FloorBrushId } from './types';

export const FLOOR_BRUSHES: FloorBrushDef[] = [
  {
    id: 'floor_stone',
    spriteId: 'tile_floor_stone',
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
    continuous: true,
  },
  {
    id: 'floor_erase',
    spriteId: 'obj_grass_brush',
    initiallyUnlocked: true,
    unlockKey: 'UNLOCK_INITIAL',
    continuous: true,
  },
  {
    id: 'floor_swamp',
    spriteId: 'tile_floor_swamp',
    initiallyUnlocked: false,
    unlockKey: 'unlock_swamp',
    continuous: true,
  },
];

export const FLOOR_BRUSH_MAP: Record<FloorBrushId, FloorBrushDef> = Object.fromEntries(
  FLOOR_BRUSHES.map((b) => [b.id, b]),
) as Record<FloorBrushId, FloorBrushDef>;
