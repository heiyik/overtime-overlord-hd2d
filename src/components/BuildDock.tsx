import React from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Coins,
  Lock,
  RotateCw,
  Swords,
  Trash2,
} from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_DEFS } from '../data/chests';
import { MONSTER_DEFS } from '../data/monsters';
import { ROOM_BLUEPRINTS } from '../data/rooms';
import { TRAP_DEFS } from '../data/traps';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';
import { MobileConfirmBar } from './MobileConfirmBar';

export const BuildDock: React.FC = () => {
  const locale = useGameStore((s) => s.locale);
  const phase = useGameStore((s) => s.phase);
  const day = useGameStore((s) => s.day);
  const gold = useGameStore((s) => s.gold);
  const bfsConnected = useGameStore((s) => s.bfsConnected);
  const activeTab = useGameStore((s) => s.activeTab);
  const selection = useGameStore((s) => s.selection);
  const moveSelection = useGameStore((s) => s.moveSelection);
  const mobilePending = useGameStore((s) => s.mobilePending);
  const ownedRooms = useGameStore((s) => s.ownedRooms);
  const relics = useGameStore((s) => s.relics);
  const saveData = useGameStore((s) => s.saveData);

  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setSelection = useGameStore((s) => s.setSelection);
  const rotateSelection = useGameStore((s) => s.rotateSelection);
  const startInvasion = useGameStore((s) => s.startInvasion);

  if (phase !== 'BUILD_PHASE') return null;

  const t = getTranslations(locale);
  const unlockedSet = new Set(saveData.unlockedIds);
  const trapDiscount = relics.includes('relic_torch_discount') ? 0.85 : 1.0;
  const isBossDay = day === 5 || day === 10 || day === 15;
  const startLabel = t.hud.startInvasionWithDay.replace('{day}', String(day));

  const getSelectedDescription = (): string | null => {
    if (!selection) return null;
    if (selection.category === 'tool') {
      if (selection.id === 'move') {
        return moveSelection ? t.dock.selectedUnitMove : t.dock.moveHint;
      }
      return t.dock.sellHint;
    }
    if (selection.category === 'room') return t.rooms[selection.id]?.desc ?? null;
    if (selection.category === 'trap') return t.traps[selection.id]?.desc ?? null;
    if (selection.category === 'monster') return t.monsters[selection.id]?.desc ?? null;
    if (selection.category === 'chest') return t.chests[selection.id]?.desc ?? null;
    return null;
  };

  const selectedDesc = getSelectedDescription();

  const renderCards = (layout: 'horizontal' | 'grid') => {
    const cardSizeClass =
      layout === 'horizontal'
        ? 'w-[116px] shrink-0 p-2 rounded-lg flex flex-col gap-1 text-left transition'
        : 'w-full p-2 rounded-lg flex flex-col gap-1 text-left transition';

    return (
      <>
        {activeTab === 'room' &&
          ROOM_BLUEPRINTS.map((bp) => {
            const freeCount = ownedRooms[bp.id] ?? 0;
            const cost = freeCount > 0 ? 0 : bp.cost;
            const selected = selection?.category === 'room' && selection.id === bp.id;
            const canAfford = gold >= cost;
            const thumb = spriteAtlas.getThumbnailUrl(
              bp.cells[0][0] === 'SWAMP' ? 'tile_floor_swamp' : 'tile_floor_stone',
            );
            const sizeTag = `${bp.cells[0].length}×${bp.cells.length}`;
            return (
              <button
                key={bp.id}
                id={`card-${bp.id}`}
                onClick={() =>
                  setSelection(selected ? null : { category: 'room', id: bp.id })
                }
                className={`${cardSizeClass} ${
                  selected ? 'pixel-card-selected' : 'pixel-card hover:border-amber-400/50'
                } ${!canAfford ? 'opacity-55' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <img src={thumb} alt={bp.id} className="w-7 h-7 pixelated rounded shrink-0" />
                  {freeCount > 0 ? (
                    <span className="font-pixel text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 whitespace-nowrap">
                      {t.common.free}×{freeCount}
                    </span>
                  ) : (
                    <span className="font-pixel text-[11px] font-bold text-amber-300 flex items-center gap-0.5 whitespace-nowrap">
                      <Coins className="w-2.5 h-2.5" />
                      {cost}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-bold text-stone-100 truncate w-full">
                  {t.rooms[bp.id].name}
                </div>
                <div className="text-[10px] text-stone-400 truncate w-full">{sizeTag}</div>
              </button>
            );
          })}

        {activeTab === 'trap' &&
          TRAP_DEFS.map((tr) => {
            const unlocked = unlockedSet.has(tr.unlockKey);
            const cost = Math.round(tr.cost * trapDiscount);
            const selected = selection?.category === 'trap' && selection.id === tr.id;
            const thumb = spriteAtlas.getThumbnailUrl(tr.spriteId, 'idle0');
            return (
              <button
                key={tr.id}
                id={`card-${tr.id}`}
                disabled={!unlocked}
                onClick={() =>
                  setSelection(selected ? null : { category: 'trap', id: tr.id })
                }
                title={!unlocked ? t.unlocks[tr.unlockKey]?.condition : t.traps[tr.id].desc}
                className={`${cardSizeClass} ${
                  !unlocked
                    ? 'pixel-card opacity-50 cursor-not-allowed'
                    : selected
                      ? 'pixel-card-selected'
                      : 'pixel-card hover:border-amber-400/50'
                } ${unlocked && gold < cost ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <div className="relative shrink-0">
                    <img src={thumb} alt={tr.id} className="w-7 h-7 pixelated rounded" />
                    {!unlocked && (
                      <Lock className="w-3.5 h-3.5 text-amber-300 absolute inset-0 m-auto drop-shadow" />
                    )}
                  </div>
                  {unlocked ? (
                    <span className="font-pixel text-[11px] font-bold text-amber-300 whitespace-nowrap">
                      {cost}G
                    </span>
                  ) : (
                    <span className="text-[10px] text-rose-300 whitespace-nowrap">
                      {t.common.locked}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-bold text-stone-100 truncate w-full">
                  {t.traps[tr.id].name}
                </div>
                <div className="text-[10px] text-stone-400 truncate w-full">
                  {t.traps[tr.id].placementLabel}
                </div>
              </button>
            );
          })}

        {activeTab === 'monster' &&
          MONSTER_DEFS.map((m) => {
            const unlocked = unlockedSet.has(m.unlockKey);
            const selected = selection?.category === 'monster' && selection.id === m.id;
            const thumb = spriteAtlas.getThumbnailUrl(m.spriteId, 'idle0');
            return (
              <button
                key={m.id}
                id={`card-${m.id}`}
                disabled={!unlocked}
                onClick={() =>
                  setSelection(selected ? null : { category: 'monster', id: m.id })
                }
                title={!unlocked ? t.unlocks[m.unlockKey]?.condition : t.monsters[m.id].desc}
                className={`${cardSizeClass} ${
                  !unlocked
                    ? 'pixel-card opacity-50 cursor-not-allowed'
                    : selected
                      ? 'pixel-card-selected'
                      : 'pixel-card hover:border-amber-400/50'
                } ${unlocked && gold < m.cost ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <div className="relative shrink-0">
                    <img src={thumb} alt={m.id} className="w-7 h-7 pixelated rounded" />
                    {!unlocked && (
                      <Lock className="w-3.5 h-3.5 text-amber-300 absolute inset-0 m-auto" />
                    )}
                  </div>
                  {unlocked ? (
                    <span className="font-pixel text-[11px] font-bold text-amber-300 whitespace-nowrap">
                      {m.cost}G
                    </span>
                  ) : (
                    <span className="text-[10px] text-rose-300 whitespace-nowrap">
                      {t.common.locked}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-bold text-stone-100 truncate w-full">
                  {t.monsters[m.id].name}
                </div>
                <div className="text-[10px] text-stone-400 truncate w-full">
                  {t.monsters[m.id].role}
                </div>
              </button>
            );
          })}

        {activeTab === 'chest' &&
          CHEST_DEFS.map((c) => {
            const unlocked = unlockedSet.has(c.unlockKey);
            const selected = selection?.category === 'chest' && selection.id === c.id;
            const thumb = spriteAtlas.getThumbnailUrl(c.spriteId, 'idle0');
            return (
              <button
                key={c.id}
                id={`card-${c.id}`}
                disabled={!unlocked}
                onClick={() =>
                  setSelection(selected ? null : { category: 'chest', id: c.id })
                }
                title={!unlocked ? t.unlocks[c.unlockKey]?.condition : t.chests[c.id].desc}
                className={`${cardSizeClass} ${
                  !unlocked
                    ? 'pixel-card opacity-50 cursor-not-allowed'
                    : selected
                      ? 'pixel-card-selected'
                      : 'pixel-card hover:border-amber-400/50'
                } ${unlocked && gold < c.cost ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <div className="relative shrink-0">
                    <img src={thumb} alt={c.id} className="w-7 h-7 pixelated rounded" />
                    {!unlocked && (
                      <Lock className="w-3.5 h-3.5 text-amber-300 absolute inset-0 m-auto" />
                    )}
                  </div>
                  {unlocked ? (
                    <span className="font-pixel text-[11px] font-bold text-amber-300 whitespace-nowrap">
                      {c.cost}G
                    </span>
                  ) : (
                    <span className="text-[10px] text-rose-300 whitespace-nowrap">
                      {t.common.locked}
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-bold text-stone-100 truncate w-full">
                  {t.chests[c.id].name}
                </div>
                <div className="text-[10px] text-emerald-300 truncate w-full">
                  {t.chests[c.id].lureLabel}
                </div>
              </button>
            );
          })}
      </>
    );
  };

  const tabs: Array<['room' | 'trap' | 'monster' | 'chest', string, string]> = [
    ['room', t.dock.tabRoomsShort, t.dock.tabRooms],
    ['trap', t.dock.tabTrapsShort, t.dock.tabTraps],
    ['monster', t.dock.tabMonstersShort, t.dock.tabMonsters],
    ['chest', t.dock.tabChestsShort, t.dock.tabChests],
  ];

  return (
    <>
      {/* MOBILE / TABLET PORTRAIT BOTTOM DOCK (< 1024px) */}
      <footer className="lg:hidden fixed bottom-2 left-2 right-2 z-20 pointer-events-none flex flex-col gap-1.5">
        {/* Thumb-zone Mobile Confirm Bar OR Compact 1-Line Tip Strip */}
        {mobilePending ? (
          <MobileConfirmBar />
        ) : (
          (selectedDesc || relics.length > 0) && (
            <div className="flex items-center justify-between gap-1.5">
              {selectedDesc && (
                <div className="pointer-events-auto panel-iron rounded-lg px-2.5 py-1 text-[11px] text-amber-100 truncate flex-1">
                  {selectedDesc}
                </div>
              )}
              {relics.length > 0 && (
                <div className="pointer-events-auto panel-iron rounded-lg px-2 py-1 text-[10px] text-amber-300 whitespace-nowrap shrink-0">
                  ★ {relics.length}
                </div>
              )}
            </div>
          )
        )}

        {/* 3-Tier Compact Bottom Panel */}
        <div className="pointer-events-auto panel-brass rounded-xl p-2 flex flex-col gap-1.5">
          {/* Tier 1: Unified Category Tabs + Compact Move/Sell Tools */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              {tabs.map(([tabKey, shortLabel]) => (
                <button
                  key={tabKey}
                  id={`dock-tab-${tabKey}`}
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap transition ${
                    activeTab === tabKey
                      ? 'btn-brass'
                      : 'bg-black/40 border border-white/10 text-stone-300 hover:bg-white/10'
                  }`}
                >
                  {shortLabel}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                id="btn-tool-move"
                onClick={() =>
                  setSelection(
                    selection?.category === 'tool' && selection.id === 'move'
                      ? null
                      : { category: 'tool', id: 'move' },
                  )
                }
                title={t.dock.toolMove}
                className={`px-2 py-1 rounded text-[11px] border whitespace-nowrap flex items-center gap-1 ${
                  selection?.category === 'tool' && selection.id === 'move'
                    ? 'bg-emerald-500 text-black border-emerald-200 font-bold'
                    : 'bg-black/45 text-stone-200 border-white/15'
                }`}
              >
                <ArrowRightLeft className="w-3 h-3 shrink-0" />
                <span>{t.dock.toolMoveShort}</span>
              </button>
              <button
                id="btn-tool-sell"
                onClick={() =>
                  setSelection(
                    selection?.category === 'tool' && selection.id === 'sell'
                      ? null
                      : { category: 'tool', id: 'sell' },
                  )
                }
                title={t.dock.toolSell}
                className={`px-2 py-1 rounded text-[11px] border whitespace-nowrap flex items-center gap-1 ${
                  selection?.category === 'tool' && selection.id === 'sell'
                    ? 'bg-rose-500 text-white border-rose-200 font-bold'
                    : 'bg-black/45 text-stone-200 border-white/15'
                }`}
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                <span>{t.dock.toolSellShort}</span>
              </button>
            </div>
          </div>

          {/* Tier 2: Horizontal Scrollable Cards (~2.5-3 visible on 390px) */}
          <div className="dock-scroll flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
            {renderCards('horizontal')}
          </div>

          {/* Tier 3: Moderate Height Start Invasion CTA */}
          <button
            id="btn-start-invasion"
            onClick={startInvasion}
            disabled={!bfsConnected}
            title={!bfsConnected ? t.hud.pathBlockedTooltip : startLabel}
            className={`w-full rounded-lg py-2.5 px-4 font-extrabold text-sm flex items-center justify-center gap-2 whitespace-nowrap transition ${
              bfsConnected
                ? 'btn-crimson'
                : 'bg-stone-800 text-stone-400 border-2 border-stone-600 cursor-not-allowed'
            }`}
          >
            {bfsConnected ? (
              <Swords className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>{startLabel}</span>
            {isBossDay && (
              <span className="text-[10px] font-pixel px-1.5 py-0.5 rounded bg-amber-400 text-black">
                {t.hud.bossTag}
              </span>
            )}
          </button>
        </div>
      </footer>

      {/* DESKTOP WIDESCREEN SIDEBAR (>= 1024px) */}
      <aside className="hidden lg:flex fixed top-2 right-2 bottom-2 w-[320px] z-20 panel-brass rounded-xl p-3 flex-col gap-2.5">
        {/* Category Tabs */}
        <div className="grid grid-cols-4 gap-1">
          {tabs.map(([tabKey, shortLabel, fullLabel]) => (
            <button
              key={tabKey}
              onClick={() => setActiveTab(tabKey)}
              title={fullLabel}
              className={`py-1.5 px-1 rounded-lg text-xs font-bold whitespace-nowrap text-center transition ${
                activeTab === tabKey
                  ? 'btn-brass'
                  : 'bg-black/40 border border-white/10 text-stone-300 hover:bg-white/10'
              }`}
            >
              {shortLabel}
            </button>
          ))}
        </div>

        {/* Tools Strip */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            id="btn-rotate-selection"
            onClick={rotateSelection}
            className="py-1.5 px-2 rounded-lg text-xs font-bold bg-sky-900/55 hover:bg-sky-800/75 border border-sky-400/45 text-sky-100 flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span>{t.dock.rotateHint}</span>
          </button>
          <button
            onClick={() =>
              setSelection(
                selection?.category === 'tool' && selection.id === 'move'
                  ? null
                  : { category: 'tool', id: 'move' },
              )
            }
            className={`py-1.5 px-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 whitespace-nowrap ${
              selection?.category === 'tool' && selection.id === 'move'
                ? 'bg-emerald-500 text-black border-emerald-200'
                : 'bg-black/45 text-stone-200 border-white/15 hover:bg-white/10'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
            <span>{t.dock.toolMoveShort}</span>
          </button>
          <button
            onClick={() =>
              setSelection(
                selection?.category === 'tool' && selection.id === 'sell'
                  ? null
                  : { category: 'tool', id: 'sell' },
              )
            }
            className={`py-1.5 px-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 whitespace-nowrap ${
              selection?.category === 'tool' && selection.id === 'sell'
                ? 'bg-rose-500 text-white border-rose-200'
                : 'bg-black/45 text-stone-200 border-white/15 hover:bg-white/10'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t.dock.toolSellShort}</span>
          </button>
        </div>

        {/* 2-Column Scrollable Cards */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-2 gap-2">{renderCards('grid')}</div>
        </div>

        {/* Selected Card Tooltip + Active Relics */}
        {(selectedDesc || relics.length > 0) && (
          <div className="panel-iron rounded-lg p-2.5 text-xs space-y-1.5">
            {selectedDesc && (
              <p className="text-amber-100 leading-relaxed">{selectedDesc}</p>
            )}
            {relics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/10">
                <span className="text-[10px] text-stone-400">{t.dock.activeRelics}:</span>
                {relics.map((rid) => (
                  <span
                    key={rid}
                    title={t.relics[rid]?.desc}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-amber-100"
                  >
                    {t.relics[rid]?.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pinned Start Invasion CTA */}
        <button
          onClick={startInvasion}
          disabled={!bfsConnected}
          title={!bfsConnected ? t.hud.pathBlockedTooltip : startLabel}
          className={`w-full rounded-xl py-3 px-4 font-extrabold text-sm flex items-center justify-center gap-2 whitespace-nowrap transition ${
            bfsConnected
              ? 'btn-crimson'
              : 'bg-stone-800 text-stone-400 border-2 border-stone-600 cursor-not-allowed'
          }`}
        >
          {bfsConnected ? (
            <Swords className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>{startLabel}</span>
          {isBossDay && (
            <span className="text-[10px] font-pixel px-1.5 py-0.5 rounded bg-amber-400 text-black">
              {t.hud.bossTag}
            </span>
          )}
        </button>
      </aside>
    </>
  );
};
