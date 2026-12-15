import React from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_MAP } from '../data/chests';
import { MONSTER_MAP } from '../data/monsters';
import { ROOM_MAP } from '../data/rooms';
import { TRAP_MAP } from '../data/traps';
import {
  canPlaceChest,
  canPlaceMonster,
  canPlaceRoom,
  canPlaceTrap,
} from '../engine/grid';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

export const MobileConfirmBar: React.FC = () => {
  const mobilePending = useGameStore((s) => s.mobilePending);
  const locale = useGameStore((s) => s.locale);
  const grid = useGameStore((s) => s.grid);
  const traps = useGameStore((s) => s.traps);
  const monsters = useGameStore((s) => s.monsters);
  const chests = useGameStore((s) => s.chests);

  const confirmMobilePending = useGameStore((s) => s.confirmMobilePending);
  const rotateSelection = useGameStore((s) => s.rotateSelection);
  const setMobilePending = useGameStore((s) => s.setMobilePending);

  if (!mobilePending) return null;

  const t = getTranslations(locale);
  const { selection, x, z, rotation } = mobilePending;

  let isValid = false;
  let itemName = '';
  let thumbId = 'tile_floor_stone';
  let canRotate = true;

  if (selection.category === 'room') {
    const bp = ROOM_MAP[selection.id];
    isValid = bp ? canPlaceRoom(grid, bp, x, z, rotation) : false;
    itemName = t.rooms[selection.id]?.name ?? selection.id;
    thumbId = bp?.cells[0][0] === 'SWAMP' ? 'tile_floor_swamp' : 'tile_floor_stone';
  } else if (selection.category === 'trap') {
    const def = TRAP_MAP[selection.id];
    isValid = canPlaceTrap(grid, traps, chests, selection.id, x, z, rotation).ok;
    itemName = t.traps[selection.id].name;
    thumbId = def.spriteId;
    canRotate = def.directional;
  } else if (selection.category === 'monster') {
    const def = MONSTER_MAP[selection.id];
    isValid = canPlaceMonster(grid, monsters, chests, x, z).ok;
    itemName = t.monsters[selection.id].name;
    thumbId = def.spriteId;
    canRotate = false;
  } else if (selection.category === 'chest') {
    const def = CHEST_MAP[selection.id];
    isValid = canPlaceChest(grid, traps, monsters, chests, x, z).ok;
    itemName = t.chests[selection.id].name;
    thumbId = def.spriteId;
    canRotate = false;
  }

  return (
    <div className="pointer-events-auto panel-brass rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 shadow-2xl">
      {/* Left: Item preview + validity badge */}
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={spriteAtlas.getThumbnailUrl(thumbId)}
          alt={itemName}
          className="w-7 h-7 pixelated rounded bg-black/50 border border-white/15 shrink-0"
        />
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-amber-50 truncate">{itemName}</div>
          <div
            className={`text-[10px] font-bold whitespace-nowrap ${
              isValid ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            ({x},{z}) · {isValid ? t.dock.validPlacement : t.dock.invalidPlacement}
          </div>
        </div>
      </div>

      {/* Right: Non-wrapping single-line thumb buttons */}
      <div className="flex items-center gap-1.5 shrink-0">
        {canRotate && (
          <button
            id="btn-mobile-rotate"
            onClick={rotateSelection}
            className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 border border-sky-300/70 text-white font-bold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 shadow"
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span>{t.common.rotate}</span>
          </button>
        )}
        <button
          id="btn-mobile-confirm"
          onClick={confirmMobilePending}
          className={`px-3.5 py-2 rounded-lg font-bold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 shadow border ${
            isValid
              ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-black'
              : 'bg-emerald-900/60 border-emerald-500/40 text-emerald-200/80'
          }`}
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{t.common.confirm}</span>
        </button>
        <button
          id="btn-mobile-cancel"
          onClick={() => setMobilePending(null)}
          className="px-2.5 py-2 rounded-lg bg-rose-700/90 hover:bg-rose-600 border border-rose-400/50 text-white font-bold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 shadow"
          aria-label={t.common.cancel}
        >
          <X className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden min-[380px]:inline">{t.common.cancel}</span>
        </button>
      </div>
    </div>
  );
};
