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

export const BuildDock: React.FC = () => {
  const locale = useGameStore((s) => s.locale);
  const phase = useGameStore((s) => s.phase);
  const gold = useGameStore((s) => s.gold);
  const bfsConnected = useGameStore((s) => s.bfsConnected);
  const activeTab = useGameStore((s) => s.activeTab);
  const selection = useGameStore((s) => s.selection);
  const moveSelection = useGameStore((s) => s.moveSelection);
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

  return (
    <footer className="fixed bottom-2 left-2 right-2 z-20 pointer-events-none flex flex-col gap-1.5">
      {/* Context tooltip strip + Active Relics */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        {selectedDesc ? (
          <div className="pointer-events-auto panel-iron rounded-lg px-3 py-1 text-xs text-amber-100 max-w-xl">
            {selectedDesc}
          </div>
        ) : (
          <div />
        )}

        {relics.length > 0 && (
          <div className="pointer-events-auto panel-iron rounded-lg px-2.5 py-1 flex items-center gap-1.5 text-[11px] text-amber-200">
            <span className="text-stone-400">{t.dock.activeRelics}:</span>
            {relics.map((rid) => (
              <span
                key={rid}
                title={t.relics[rid]?.desc}
                className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/30 text-amber-100"
              >
                {t.relics[rid]?.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Dock Bar */}
      <div className="pointer-events-auto panel-brass rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        {/* Left: Category Tabs + Tools + Cards */}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          {/* Tabs + Rotate / Move / Sell */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {(
                [
                  ['room', t.dock.tabRooms],
                  ['trap', t.dock.tabTraps],
                  ['monster', t.dock.tabMonsters],
                  ['chest', t.dock.tabChests],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  id={`dock-tab-${tabKey}`}
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    activeTab === tabKey
                      ? 'btn-brass'
                      : 'bg-black/35 text-stone-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                id="btn-rotate-selection"
                onClick={rotateSelection}
                className="px-2 py-1 rounded-lg text-xs bg-sky-900/50 hover:bg-sky-800/70 border border-sky-400/40 text-sky-100 flex items-center gap-1"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{t.dock.rotateHint}</span>
              </button>
              <button
                id="btn-tool-move"
                onClick={() =>
                  setSelection(
                    selection?.category === 'tool' && selection.id === 'move'
                      ? null
                      : { category: 'tool', id: 'move' },
                  )
                }
                className={`px-2 py-1 rounded-lg text-xs border flex items-center gap-1 ${
                  selection?.category === 'tool' && selection.id === 'move'
                    ? 'bg-emerald-500 text-black border-emerald-200 font-bold'
                    : 'bg-black/40 text-stone-200 border-white/15 hover:bg-white/10'
                }`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>{t.dock.toolMove}</span>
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
                className={`px-2 py-1 rounded-lg text-xs border flex items-center gap-1 ${
                  selection?.category === 'tool' && selection.id === 'sell'
                    ? 'bg-rose-500 text-white border-rose-200 font-bold'
                    : 'bg-black/40 text-stone-200 border-white/15 hover:bg-white/10'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.dock.toolSell}</span>
              </button>
            </div>
          </div>

          {/* Horizontal Scrollable Cards */}
          <div className="dock-scroll flex items-center gap-2 overflow-x-auto pb-0.5">
            {activeTab === 'room' &&
              ROOM_BLUEPRINTS.map((bp) => {
                const freeCount = ownedRooms[bp.id] ?? 0;
                const cost = freeCount > 0 ? 0 : bp.cost;
                const selected =
                  selection?.category === 'room' && selection.id === bp.id;
                const canAfford = gold >= cost;
                const thumb = spriteAtlas.getThumbnailUrl(
                  bp.cells[0][0] === 'SWAMP' ? 'tile_floor_swamp' : 'tile_floor_stone',
                );
                return (
                  <button
                    key={bp.id}
                    id={`card-${bp.id}`}
                    onClick={() =>
                      setSelection(selected ? null : { category: 'room', id: bp.id })
                    }
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 flex items-center gap-2 border text-left transition ${
                      selected
                        ? 'bg-amber-500/25 border-amber-300 ring-1 ring-amber-300'
                        : 'bg-black/45 border-white/15 hover:border-amber-400/50'
                    } ${!canAfford ? 'opacity-55' : ''}`}
                  >
                    <img src={thumb} alt={bp.id} className="w-8 h-8 pixelated rounded" />
                    <div>
                      <div className="text-xs font-bold text-stone-100 whitespace-nowrap">
                        {t.rooms[bp.id].name}
                      </div>
                      <div className="text-[11px] font-pixel flex items-center gap-1">
                        {freeCount > 0 ? (
                          <span className="text-emerald-300">
                            {t.common.free} ×{freeCount}
                          </span>
                        ) : (
                          <span className="text-amber-300 flex items-center gap-0.5">
                            <Coins className="w-3 h-3" />
                            {cost}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

            {activeTab === 'trap' &&
              TRAP_DEFS.map((tr) => {
                const unlocked = unlockedSet.has(tr.unlockKey);
                const cost = Math.round(tr.cost * trapDiscount);
                const selected =
                  selection?.category === 'trap' && selection.id === tr.id;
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
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 flex items-center gap-2 border text-left transition ${
                      !unlocked
                        ? 'bg-black/60 border-white/10 opacity-50 cursor-not-allowed'
                        : selected
                          ? 'bg-amber-500/25 border-amber-300 ring-1 ring-amber-300'
                          : 'bg-black/45 border-white/15 hover:border-amber-400/50'
                    } ${unlocked && gold < cost ? 'opacity-60' : ''}`}
                  >
                    <div className="relative">
                      <img src={thumb} alt={tr.id} className="w-8 h-8 pixelated rounded" />
                      {!unlocked && (
                        <Lock className="w-4 h-4 text-amber-300 absolute inset-0 m-auto drop-shadow" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-100 whitespace-nowrap">
                        {t.traps[tr.id].name}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5">
                        {unlocked ? (
                          <>
                            <span className="font-pixel text-amber-300">{cost}G</span>
                            <span className="text-stone-400 text-[10px]">
                              {t.traps[tr.id].placementLabel}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-rose-300">
                            {t.common.locked}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

            {activeTab === 'monster' &&
              MONSTER_DEFS.map((m) => {
                const unlocked = unlockedSet.has(m.unlockKey);
                const selected =
                  selection?.category === 'monster' && selection.id === m.id;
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
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 flex items-center gap-2 border text-left transition ${
                      !unlocked
                        ? 'bg-black/60 border-white/10 opacity-50 cursor-not-allowed'
                        : selected
                          ? 'bg-amber-500/25 border-amber-300 ring-1 ring-amber-300'
                          : 'bg-black/45 border-white/15 hover:border-amber-400/50'
                    } ${unlocked && gold < m.cost ? 'opacity-60' : ''}`}
                  >
                    <div className="relative">
                      <img src={thumb} alt={m.id} className="w-8 h-8 pixelated rounded" />
                      {!unlocked && (
                        <Lock className="w-4 h-4 text-amber-300 absolute inset-0 m-auto" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-100 whitespace-nowrap">
                        {t.monsters[m.id].name}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5">
                        {unlocked ? (
                          <>
                            <span className="font-pixel text-amber-300">{m.cost}G</span>
                            <span className="text-stone-400 text-[10px]">
                              {t.monsters[m.id].role}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-rose-300">
                            {t.common.locked}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

            {activeTab === 'chest' &&
              CHEST_DEFS.map((c) => {
                const unlocked = unlockedSet.has(c.unlockKey);
                const selected =
                  selection?.category === 'chest' && selection.id === c.id;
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
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 flex items-center gap-2 border text-left transition ${
                      !unlocked
                        ? 'bg-black/60 border-white/10 opacity-50 cursor-not-allowed'
                        : selected
                          ? 'bg-amber-500/25 border-amber-300 ring-1 ring-amber-300'
                          : 'bg-black/45 border-white/15 hover:border-amber-400/50'
                    } ${unlocked && gold < c.cost ? 'opacity-60' : ''}`}
                  >
                    <div className="relative">
                      <img src={thumb} alt={c.id} className="w-8 h-8 pixelated rounded" />
                      {!unlocked && (
                        <Lock className="w-4 h-4 text-amber-300 absolute inset-0 m-auto" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-100 whitespace-nowrap">
                        {t.chests[c.id].name}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5">
                        {unlocked ? (
                          <>
                            <span className="font-pixel text-amber-300">{c.cost}G</span>
                            <span className="text-emerald-300 text-[10px]">
                              {t.chests[c.id].lureLabel}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-rose-300">
                            {t.common.locked}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Right: Start Invasion CTA */}
        <button
          id="btn-start-invasion"
          onClick={startInvasion}
          disabled={!bfsConnected}
          title={!bfsConnected ? t.hud.pathBlockedTooltip : t.hud.startInvasion}
          className={`shrink-0 rounded-xl px-5 py-3 sm:py-4 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition ${
            bfsConnected
              ? 'btn-crimson animate-pulse'
              : 'bg-stone-800 text-stone-400 border border-stone-600 cursor-not-allowed'
          }`}
        >
          {bfsConnected ? (
            <Swords className="w-5 h-5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          )}
          <span>{t.hud.startInvasion}</span>
        </button>
      </div>
    </footer>
  );
};
