import React from 'react';
import {
  AlertTriangle,
  Hand,
  Move,
  Play,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_DEFS, CHEST_MAP } from '../data/chests';
import { MONSTER_DEFS, MONSTER_MAP } from '../data/monsters';
import { FLOOR_BRUSHES } from '../data/rooms';
import { TRAP_DEFS, TRAP_MAP } from '../data/traps';
import { Direction } from '../data/types';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

const DIR_ARROWS: Record<Direction, string> = {
  0: '↑',
  1: '→',
  2: '↓',
  3: '←',
};

export const BuildDock: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const locale = useGameStore((s) => s.locale);
  const day = useGameStore((s) => s.day);
  const gold = useGameStore((s) => s.gold);
  const bfsConnected = useGameStore((s) => s.bfsConnected);
  const saveData = useGameStore((s) => s.saveData);
  const activeTab = useGameStore((s) => s.activeTab);
  const selection = useGameStore((s) => s.selection);
  const rotation = useGameStore((s) => s.rotation);
  const inspectedUnit = useGameStore((s) => s.inspectedUnit);
  const moveModeActive = useGameStore((s) => s.moveModeActive);
  const moveSelection = useGameStore((s) => s.moveSelection);
  const traps = useGameStore((s) => s.traps);
  const monsters = useGameStore((s) => s.monsters);
  const chests = useGameStore((s) => s.chests);

  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setSelection = useGameStore((s) => s.setSelection);
  const rotateSelection = useGameStore((s) => s.rotateSelection);
  const toggleMoveMode = useGameStore((s) => s.toggleMoveMode);
  const clearInspectedUnit = useGameStore((s) => s.clearInspectedUnit);
  const startMoveInspected = useGameStore((s) => s.startMoveInspected);
  const rotateInspected = useGameStore((s) => s.rotateInspected);
  const sellInspected = useGameStore((s) => s.sellInspected);
  const startInvasion = useGameStore((s) => s.startInvasion);
  const showToast = useGameStore((s) => s.showToast);

  if (phase !== 'BUILD_PHASE') return null;
  const t = getTranslations(locale);
  const unlockedSet = new Set(saveData.unlockedIds);

  // Completely hide locked blueprints from BuildDock (surprise discovery design!)
  const visibleFloors = FLOOR_BRUSHES.filter(
    (b) => b.initiallyUnlocked || unlockedSet.has(b.unlockKey),
  );
  const visibleTraps = TRAP_DEFS.filter(
    (tr) => tr.initiallyUnlocked || unlockedSet.has(tr.unlockKey),
  );
  const visibleMonsters = MONSTER_DEFS.filter(
    (m) => m.initiallyUnlocked || unlockedSet.has(m.unlockKey),
  );
  const visibleChests = CHEST_DEFS.filter(
    (c) => c.initiallyUnlocked || unlockedSet.has(c.unlockKey),
  );

  // Resolve inspected unit info + 80% refund + rotate capability
  let inspectedInfo: {
    name: string;
    thumb: string;
    refund: number;
    canRotate?: boolean;
    dir?: Direction;
  } | null = null;
  if (inspectedUnit) {
    if (inspectedUnit.kind === 'trap') {
      const tr = traps.find((x) => x.uid === inspectedUnit.uid);
      const def = tr ? TRAP_MAP[tr.defId] : undefined;
      if (def && tr) {
        inspectedInfo = {
          name: t.traps[tr.defId]?.name ?? tr.defId,
          thumb: spriteAtlas.getThumbnailUrl(def.spriteId),
          refund: Math.round(def.cost * 0.8),
          canRotate: def.directional,
          dir: tr.dir,
        };
      }
    } else if (inspectedUnit.kind === 'monster') {
      const m = monsters.find((x) => x.uid === inspectedUnit.uid);
      const def = m ? MONSTER_MAP[m.defId] : undefined;
      if (def && m) {
        inspectedInfo = {
          name: t.monsters[m.defId]?.name ?? m.defId,
          thumb: spriteAtlas.getThumbnailUrl(def.spriteId),
          refund: Math.round(def.cost * 0.8),
        };
      }
    } else if (inspectedUnit.kind === 'chest') {
      const c = chests.find((x) => x.uid === inspectedUnit.uid);
      const def = c ? CHEST_MAP[c.defId] : undefined;
      if (def && c) {
        inspectedInfo = {
          name: t.chests[c.defId]?.name ?? c.defId,
          thumb: spriteAtlas.getThumbnailUrl(def.spriteId),
          refund: Math.round(def.cost * 0.8),
        };
      }
    }
  }

  // Resolve lifted unit name & directional flag during moveSelection
  let liftedUnitName = '';
  let liftedDirectionalTrap = false;
  if (moveSelection) {
    if (moveSelection.kind === 'monster') {
      const m = monsters.find((x) => x.uid === moveSelection.uid);
      if (m) liftedUnitName = t.monsters[m.defId]?.name ?? m.defId;
    } else if (moveSelection.kind === 'chest') {
      const c = chests.find((x) => x.uid === moveSelection.uid);
      if (c) liftedUnitName = t.chests[c.defId]?.name ?? c.defId;
    } else {
      const tr = traps.find((x) => x.uid === moveSelection.uid);
      if (tr) {
        liftedUnitName = t.traps[tr.defId]?.name ?? tr.defId;
        liftedDirectionalTrap = Boolean(TRAP_MAP[tr.defId]?.directional);
      }
    }
  }

  // Contextual single-line tip bar (active brush, Move Mode, or lifted unit)
  const renderHintText = (): { title: string; detail: string } | null => {
    if (moveSelection) {
      return {
        title: t.dock.toolMoveShort,
        detail: t.dock.liftedTip.replace('{name}', liftedUnitName || t.dock.toolMoveShort),
      };
    }
    if (moveModeActive) {
      return {
        title: t.dock.toolMoveShort,
        detail: t.dock.moveModeTip,
      };
    }
    if (!selection) return null;
    if (selection.category === 'floor') {
      const info = t.floors[selection.id];
      return info ? { title: info.name, detail: `${info.desc} · ${t.dock.brushTipMobile}` } : null;
    }
    if (selection.category === 'trap') {
      const info = t.traps[selection.id];
      const def = TRAP_MAP[selection.id];
      const suffix = def?.continuous ? ` · ${t.dock.brushTipMobile}` : '';
      return info ? { title: info.name, detail: `${info.desc}${suffix}` } : null;
    }
    if (selection.category === 'monster') {
      const info = t.monsters[selection.id];
      return info ? { title: info.name, detail: info.desc } : null;
    }
    if (selection.category === 'chest') {
      const info = t.chests[selection.id];
      return info ? { title: info.name, detail: info.desc } : null;
    }
    return null;
  };

  const hint = renderHintText();
  const isBrowseMode = selection === null && !moveModeActive && !moveSelection;
  const showRotateObjBtn =
    (selection?.category === 'trap' && Boolean(TRAP_MAP[selection.id]?.directional)) ||
    liftedDirectionalTrap;
  const isBossDay = day === 5 || day === 10 || day === 15;
  const startLabel = t.hud.startInvasionWithDay.replace('{day}', String(day));

  const handleStartInvasionClick = () => {
    if (!bfsConnected) {
      showToast(t.hud.pathBlockedToast);
      return;
    }
    startInvasion();
  };

  type CardItem = {
    id: string;
    category: 'floor' | 'trap' | 'monster' | 'chest';
    name: string;
    cost: number;
    costLabel: string;
    thumb: string;
    selected: boolean;
    onSelect: () => void;
  };

  const buildCurrentCards = (): CardItem[] => {
    if (activeTab === 'floor') {
      return visibleFloors.map((b) => {
        const selected = selection?.category === 'floor' && selection.id === b.id;
        return {
          id: b.id,
          category: 'floor',
          name: t.floors[b.id]?.name ?? b.id,
          cost: 0,
          costLabel: t.floors[b.id]?.tag ?? t.common.free,
          thumb: spriteAtlas.getThumbnailUrl(b.spriteId),
          selected,
          onSelect: () =>
            setSelection(selected ? null : { category: 'floor', id: b.id }),
        };
      });
    }
    if (activeTab === 'trap') {
      return visibleTraps.map((tr) => {
        const selected = selection?.category === 'trap' && selection.id === tr.id;
        return {
          id: tr.id,
          category: 'trap',
          name: t.traps[tr.id]?.name ?? tr.id,
          cost: tr.cost,
          costLabel: `${tr.cost}G`,
          thumb: spriteAtlas.getThumbnailUrl(tr.spriteId),
          selected,
          onSelect: () =>
            setSelection(selected ? null : { category: 'trap', id: tr.id }),
        };
      });
    }
    if (activeTab === 'monster') {
      return visibleMonsters.map((m) => {
        const selected = selection?.category === 'monster' && selection.id === m.id;
        return {
          id: m.id,
          category: 'monster',
          name: t.monsters[m.id]?.name ?? m.id,
          cost: m.cost,
          costLabel: `${m.cost}G`,
          thumb: spriteAtlas.getThumbnailUrl(m.spriteId),
          selected,
          onSelect: () =>
            setSelection(selected ? null : { category: 'monster', id: m.id }),
        };
      });
    }
    return visibleChests.map((c) => {
      const selected = selection?.category === 'chest' && selection.id === c.id;
      return {
        id: c.id,
        category: 'chest',
        name: t.chests[c.id]?.name ?? c.id,
        cost: c.cost,
        costLabel: `${c.cost}G`,
        thumb: spriteAtlas.getThumbnailUrl(c.spriteId),
        selected,
        onSelect: () =>
          setSelection(selected ? null : { category: 'chest', id: c.id }),
      };
    });
  };

  const cards = buildCurrentCards();

  const renderTabsAndTools = (compact: boolean) => (
    <div className="flex items-center justify-between gap-1 overflow-x-auto pb-0.5">
      <div className="flex items-center gap-1 shrink-0">
        {(
          [
            ['floor', t.dock.tabFloorShort],
            ['trap', t.dock.tabTrapsShort],
            ['monster', t.dock.tabMonstersShort],
            ['chest', t.dock.tabChestsShort],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            id={`tab-${key}${compact ? '' : '-desktop'}`}
            onClick={() => setActiveTab(key)}
            className={`whitespace-nowrap shrink-0 px-2 py-1.5 rounded-lg text-[11px] font-black transition border ${
              activeTab === key
                ? 'btn-brass'
                : 'bg-[#F2E2BF] text-[#6B4E37] border-[#B68F62] hover:bg-[#FFFDF7]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {showRotateObjBtn && (
          <button
            id={`btn-rotate-obj${compact ? '' : '-desktop'}`}
            onClick={rotateSelection}
            className="btn-brass min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-1"
            title={t.dock.rotateHint}
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t.dock.rotateObjShort} {DIR_ARROWS[rotation]}
            </span>
          </button>
        )}

        <button
          id={`btn-move-mode${compact ? '' : '-desktop'}`}
          onClick={toggleMoveMode}
          className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-0.5 border transition ${
            moveModeActive
              ? 'btn-brass ring-2 ring-[#F59E0B]'
              : 'bg-[#FFFDF7] text-[#3A2518] border-[#6E4A30] hover:bg-[#FFE9A8]'
          }`}
          title={t.dock.moveHint}
        >
          <Move className="w-3 h-3 shrink-0" />
          <span>{t.dock.toolMoveShort}</span>
        </button>

        <button
          id={`btn-browse-mode${compact ? '' : '-desktop'}`}
          onClick={() => {
            setSelection(null);
            clearInspectedUnit();
          }}
          className={`min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-black whitespace-nowrap shrink-0 flex items-center gap-0.5 border transition ${
            isBrowseMode
              ? 'btn-emerald'
              : 'bg-[#FFFDF7] text-[#3A2518] border-[#6E4A30] hover:bg-[#FFE9A8]'
          }`}
          title={t.dock.browseTipMobile}
        >
          <Hand className="w-3 h-3 shrink-0" />
          <span>{t.dock.browseBtn}</span>
        </button>
      </div>
    </div>
  );

  const renderInspectorBar = () => {
    if (!inspectedInfo) return null;
    return (
      <div
        id="unit-inspector-bar"
        className="panel-brass rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1.5 shadow-xl overflow-x-auto"
      >
        <div className="flex items-center gap-1.5 min-w-0 shrink">
          <img
            src={inspectedInfo.thumb}
            alt={inspectedInfo.name}
            className="w-7 h-7 pixelated rounded bg-[#FFFDF7] border border-[#C5A173] shrink-0"
          />
          <span className="text-xs font-black text-[#3A2518] truncate">
            {inspectedInfo.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {inspectedInfo.canRotate && inspectedInfo.dir !== undefined && (
            <button
              id="btn-inspect-rotate"
              onClick={rotateInspected}
              className="btn-brass min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-black whitespace-nowrap flex items-center gap-1"
              title={t.dock.rotateHint}
            >
              <RotateCw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t.dock.rotatePlacedBtn} {DIR_ARROWS[inspectedInfo.dir]}
              </span>
            </button>
          )}
          <button
            id="btn-inspect-move"
            onClick={startMoveInspected}
            className="btn-brass min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-black whitespace-nowrap flex items-center gap-1"
          >
            <Move className="w-3 h-3 shrink-0" />
            <span>{t.dock.toolMoveShort}</span>
          </button>
          <button
            id="btn-inspect-sell"
            onClick={sellInspected}
            className="btn-crimson min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-black whitespace-nowrap flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3 shrink-0" />
            <span>
              {t.dock.toolSellShort} +{inspectedInfo.refund}G
            </span>
          </button>
          <button
            onClick={clearInspectedUnit}
            className="p-1.5 rounded-lg text-[#6B4E37] hover:bg-[#F2E2BF]"
            aria-label={t.common.close}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* ==================== MOBILE / TABLET PORTRAIT COMPACT DOCK (< lg) ==================== */}
      <div className="lg:hidden fixed bottom-1.5 left-1.5 right-1.5 z-20 pointer-events-none flex flex-col items-stretch gap-1">
        {/* Placed Unit Single-Row Inspector Bar */}
        {inspectedInfo && <div className="pointer-events-auto">{renderInspectorBar()}</div>}

        {/* Single-line Selected Hint Strip (visible for active brush, Move Mode, or lifted unit) */}
        {hint && (
          <div className="pointer-events-auto panel-iron rounded-lg px-2.5 py-1 flex items-center justify-between gap-2 text-[11px] shadow">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-black text-[#B45309] shrink-0 whitespace-nowrap">
                {hint.title}:
              </span>
              <span className="text-[#3A2518] font-medium truncate">{hint.detail}</span>
            </div>
            <button
              onClick={() => {
                setSelection(null);
                clearInspectedUnit();
              }}
              className="text-[#7C5638] hover:text-[#3A2518] shrink-0 p-0.5"
              aria-label={t.common.close}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Kairosoft Dock (<= 24% height) */}
        <div className="pointer-events-auto panel-brass rounded-2xl p-1.5 flex flex-col gap-1.5">
          {renderTabsAndTools(true)}

          {/* Horizontal Scroll Square Cards (3.5 - 4 visible at 390px) */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {cards.map((c) => {
              const costColor = c.cost > gold ? 'text-[#E11D48]' : 'text-[#B45309]';
              return (
                <button
                  key={c.id}
                  id={`card-${c.id}`}
                  onClick={c.onSelect}
                  className={`shrink-0 w-[82px] px-1.5 py-1.5 rounded-xl text-center flex flex-col items-center gap-0.5 ${
                    c.selected ? 'pixel-card-selected' : 'pixel-card'
                  }`}
                >
                  <img
                    src={c.thumb}
                    alt={c.name}
                    className="w-8 h-8 pixelated rounded bg-[#FFFDF7] border border-[#DFC394]"
                  />
                  <span className="font-black text-[11px] text-[#3A2518] leading-tight truncate w-full">
                    {c.name}
                  </span>
                  <span className={`font-pixel text-[10px] font-black leading-none ${costColor}`}>
                    {c.costLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Start Invasion Compact Action Bar */}
          <button
            id="btn-start-invasion"
            onClick={handleStartInvasionClick}
            className={`w-full py-2 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap ${
              bfsConnected
                ? 'btn-crimson'
                : 'bg-[#FFE4E6] border-2 border-[#E11D48] text-[#9F1239]'
            }`}
          >
            {bfsConnected ? (
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
            )}
            <span>{startLabel}</span>
            {isBossDay && (
              <span className="px-1.5 py-0.5 rounded bg-[#FFE27A] text-[#3A2518] border border-[#4A3222] text-[10px] font-pixel font-black">
                {t.hud.bossTag}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ==================== DESKTOP SIDEBAR (>= 1024px) ==================== */}
      <aside className="hidden lg:flex fixed top-2 right-2 bottom-2 w-[300px] z-20 pointer-events-auto panel-brass rounded-2xl p-3 flex-col gap-2.5">
        {renderTabsAndTools(false)}

        {inspectedInfo && renderInspectorBar()}

        {/* Contextual Hint Panel */}
        <div className="panel-iron rounded-xl px-2.5 py-2 text-xs min-h-[48px] flex items-center">
          {hint ? (
            <div className="flex items-start justify-between gap-2 w-full">
              <div className="min-w-0">
                <div className="font-black text-[#B45309] truncate">{hint.title}</div>
                <div className="text-[11px] text-[#6B4E37] font-medium leading-snug line-clamp-2">
                  {hint.detail}
                </div>
              </div>
              <button
                onClick={() => {
                  setSelection(null);
                  clearInspectedUnit();
                }}
                className="text-[#7C5638] hover:text-[#3A2518] shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-[#6B4E37] font-medium">
              {t.dock.browseTipMobile}
            </span>
          )}
        </div>

        {/* 2-Column Blueprint Grid */}
        <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 gap-2 content-start">
          {cards.map((c) => {
            const costColor = c.cost > gold ? 'text-[#E11D48]' : 'text-[#B45309]';
            return (
              <button
                key={c.id}
                id={`card-desktop-${c.id}`}
                onClick={c.onSelect}
                className={`p-2 rounded-xl text-left flex flex-col gap-1.5 ${
                  c.selected ? 'pixel-card-selected' : 'pixel-card'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <img
                    src={c.thumb}
                    alt={c.name}
                    className="w-9 h-9 pixelated rounded bg-[#FFFDF7] border border-[#DFC394]"
                  />
                  <span className={`font-pixel text-[11px] font-black ${costColor}`}>
                    {c.costLabel}
                  </span>
                </div>
                <span className="font-black text-xs text-[#3A2518] truncate w-full">
                  {c.name}
                </span>
              </button>
            );
          })}
        </div>

        {!bfsConnected && (
          <div className="rounded-xl bg-[#FFE4E6] border-2 border-[#FB7185] px-2.5 py-1.5 text-[11px] font-bold text-[#9F1239] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#E11D48]" />
            <span>{t.hud.pathBlockedTooltip}</span>
          </div>
        )}

        <button
          id="btn-start-invasion-desktop"
          onClick={handleStartInvasionClick}
          className={`w-full py-3 px-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 whitespace-nowrap ${
            bfsConnected
              ? 'btn-crimson'
              : 'bg-[#FFE4E6] border-2 border-[#E11D48] text-[#9F1239]'
          }`}
        >
          <Play className="w-4 h-4 fill-current shrink-0" />
          <span>{startLabel}</span>
          {isBossDay && (
            <span className="px-1.5 py-0.5 rounded bg-[#FFE27A] text-[#3A2518] border border-[#4A3222] text-[10px] font-pixel font-black">
              {t.hud.bossTag}
            </span>
          )}
        </button>
      </aside>
    </>
  );
};
