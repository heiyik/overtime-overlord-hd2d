import { create } from 'zustand';
import { audioEngine } from '../audio/audioEngine';
import { CHEST_DEFS, CHEST_MAP } from '../data/chests';
import { MONSTER_DEFS, MONSTER_MAP } from '../data/monsters';
import { OVERLORD_SKILLS, RELIC_DEFS } from '../data/relics';
import { TRAP_DEFS, TRAP_MAP } from '../data/traps';
import {
  ActiveAdventurer,
  ActiveProjectile,
  BuildSelection,
  CellKind,
  ChestId,
  Direction,
  FloatingText,
  GamePhase,
  GridPos,
  InspectedUnit,
  Locale,
  MonsterId,
  OverlordSkillId,
  PlacedChest,
  PlacedMonster,
  PlacedTrap,
  RewardOption,
  SaveData,
  SpeechBubble,
  TrapId,
  WaveSummary,
} from '../data/types';
import { generateWaveForDay } from '../data/waves';
import {
  applyFloorBrush,
  canPaintFloor,
  canPlaceChest,
  canPlaceMonster,
  canPlaceTrap,
  CORE_POS,
  createInitialGrid,
  ENTRANCE_POS,
  isWalkable,
} from '../engine/grid';
import { findShortestPathBFS, keyOf } from '../engine/pathfinding';
import {
  createDefaultSaveData,
  decodeSavePayload,
  evaluateNewUnlocks,
  loadSaveData,
  persistSaveData,
} from '../engine/saveSystem';
import { SimulationState, stepInvasionSimulation } from '../engine/simulation';
import { getTranslations } from '../i18n';

const LANG_STORAGE_KEY = 'demon_lord_lang';

function getInitialLocale(): Locale {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'zh-TW') return saved;
  }
  return 'zh-TW';
}

export interface MoveSelection {
  kind: 'trap' | 'monster' | 'chest';
  uid: string;
}

export interface GameStoreState {
  locale: Locale;
  phase: GamePhase;
  day: number;
  maxDays: number;
  gold: number;
  coreHp: number;
  maxCoreHp: number;
  grid: CellKind[][];
  bfsConnected: boolean;
  bfsPath: GridPos[];
  traps: PlacedTrap[];
  monsters: PlacedMonster[];
  chests: PlacedChest[];
  relics: string[];
  // Build controls (Kairosoft brush & inspector)
  activeTab: 'floor' | 'trap' | 'monster' | 'chest';
  selection: BuildSelection | null;
  rotation: Direction;
  cameraAngleIndex: Direction;
  inspectedUnit: InspectedUnit | null;
  moveSelection: MoveSelection | null;
  lastPlacedTile: { x: number; z: number; seq: number } | null;
  // Invasion runtime
  speed: 0 | 1 | 2;
  waveElapsed: number;
  adventurers: ActiveAdventurer[];
  projectiles: ActiveProjectile[];
  dangerMap: Map<string, number>;
  bubbles: SpeechBubble[];
  floatingTexts: FloatingText[];
  sealedTiles: Map<string, number>;
  darknessTimer: number;
  overtimeTimer: number;
  enemyFrenzyTimer: number;
  skillCooldowns: Record<OverlordSkillId, number>;
  waveKills: number;
  waveFled: number;
  waveKillBounty: number;
  waveDamageTaken: number;
  runTotalKills: number;
  runTotalFled: number;
  combosTriggeredRun: number;
  overlordPanicCooldown: number;
  // Reward
  waveSummary: WaveSummary | null;
  rewardOptions: RewardOption[];
  rewardRerolled: boolean;
  // UI & Preferences
  toastMessage: string | null;
  unlockToasts: string[];
  codexOpen: boolean;
  codexTab: 'atlas' | 'unlocks' | 'save';
  tiltShiftEnabled: boolean;
  sfxMuted: boolean;
  bgmEnabled: boolean;
  saveData: SaveData;

  // Actions
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  setCodexOpen: (open: boolean, tab?: 'atlas' | 'unlocks' | 'save') => void;
  toggleTiltShift: () => void;
  toggleSfxMuted: () => void;
  toggleBgm: () => void;
  showToast: (msg: string) => void;
  dismissUnlockToast: (key: string) => void;

  startNewRun: () => void;
  returnToMainMenu: () => void;
  setActiveTab: (tab: 'floor' | 'trap' | 'monster' | 'chest') => void;
  setSelection: (sel: BuildSelection | null) => void;
  rotateSelection: () => void;
  rotateCamera: (delta?: 1 | -1) => void;
  clearInspectedUnit: () => void;
  startMoveInspected: () => void;
  sellInspected: () => void;
  setSpeed: (speed: 0 | 1 | 2) => void;
  togglePause: () => void;

  handleTileClick: (x: number, z: number, opts?: { isDragPaint?: boolean }) => void;
  startInvasion: () => void;
  tickSimulation: (rawDt: number) => void;
  activateSkill: (skillId: OverlordSkillId) => void;
  pickReward: (index: number) => void;
  rerollRewards: () => void;

  importSaveText: (payload: string) => boolean;
  resetSaveData: () => void;
}

function makeStarterEntities(): {
  traps: PlacedTrap[];
  monsters: PlacedMonster[];
  chests: PlacedChest[];
} {
  return {
    traps: [
      {
        uid: 'starter_spike',
        defId: 'TRAP_SPIKE',
        x: 8,
        z: 5,
        dir: 0,
        cooldownTimer: 0,
        activeAnimTimer: 0,
        revealed: false,
        disarmed: false,
      },
    ],
    monsters: [
      {
        uid: 'starter_slime',
        defId: 'MON_SLIME',
        x: 8,
        z: 9,
        homeX: 8,
        homeZ: 9,
        worldX: 8,
        worldZ: 9,
        hp: 140,
        maxHp: 140,
        atk: 12,
        attackInterval: 1.0,
        attackTimer: 0,
        hitFlashTimer: 0,
        shieldCharges: 0,
        disguised: false,
        alive: true,
      },
    ],
    chests: [],
  };
}

function generateRewards(
  day: number,
  saveData: SaveData,
  currentRelics: string[],
): RewardOption[] {
  const isBoss = day === 5 || day === 10;
  const unlockedSet = new Set(saveData.unlockedIds);

  const pool: RewardOption[] = [];

  for (const t of TRAP_DEFS) {
    if (unlockedSet.has(t.unlockKey)) {
      pool.push({
        kind: 'trap',
        id: t.id,
        rarity: t.cost >= 65 ? 'rare' : 'common',
      });
    }
  }
  for (const m of MONSTER_DEFS) {
    if (unlockedSet.has(m.unlockKey)) {
      pool.push({
        kind: 'monster',
        id: m.id,
        rarity: m.cost >= 75 ? 'rare' : 'common',
      });
    }
  }
  for (const c of CHEST_DEFS) {
    if (unlockedSet.has(c.unlockKey)) {
      pool.push({
        kind: 'chest',
        id: c.id,
        rarity: c.cost >= 75 ? 'rare' : 'common',
      });
    }
  }
  for (const rel of RELIC_DEFS) {
    if (!currentRelics.includes(rel.id)) {
      pool.push({ kind: 'relic', id: rel.id, rarity: rel.rarity });
    }
  }

  const picked: RewardOption[] = [];
  const usedKeys = new Set<string>();

  if (isBoss) {
    const rarePool = pool.filter(
      (p) => p.rarity === 'rare' || p.rarity === 'legendary',
    );
    if (rarePool.length > 0) {
      const chosen = rarePool[Math.floor(Math.random() * rarePool.length)];
      picked.push(chosen);
      usedKeys.add(`${chosen.kind}:${chosen.id}`);
    }
  }

  let tries = 0;
  while (picked.length < 3 && tries < 60 && pool.length > 0) {
    tries++;
    const candidate = pool[Math.floor(Math.random() * pool.length)];
    const k = `${candidate.kind}:${candidate.id}`;
    if (!usedKeys.has(k)) {
      usedKeys.add(k);
      picked.push(candidate);
    }
  }
  return picked;
}

const initialGrid = createInitialGrid();
const initialBfs = findShortestPathBFS(initialGrid, ENTRANCE_POS, CORE_POS);
const initialEntities = makeStarterEntities();

let toastTimer: number | null = null;
let popCounter = 1;

export const useGameStore = create<GameStoreState>((set, get) => ({
  locale: getInitialLocale(),
  phase: 'MAIN_MENU',
  day: 1,
  maxDays: 15,
  gold: 185,
  coreHp: 500,
  maxCoreHp: 500,
  grid: initialGrid,
  bfsConnected: initialBfs.connected,
  bfsPath: initialBfs.path,
  traps: initialEntities.traps,
  monsters: initialEntities.monsters,
  chests: initialEntities.chests,
  relics: [],
  activeTab: 'floor',
  selection: null,
  rotation: 0,
  cameraAngleIndex: 0,
  inspectedUnit: null,
  moveSelection: null,
  lastPlacedTile: null,
  speed: 1,
  waveElapsed: 0,
  adventurers: [],
  projectiles: [],
  dangerMap: new Map(),
  bubbles: [],
  floatingTexts: [],
  sealedTiles: new Map(),
  darknessTimer: 0,
  overtimeTimer: 0,
  enemyFrenzyTimer: 0,
  skillCooldowns: {
    skill_seal: 0,
    skill_darkness: 0,
    skill_overtime: 0,
  },
  waveKills: 0,
  waveFled: 0,
  waveKillBounty: 0,
  waveDamageTaken: 0,
  runTotalKills: 0,
  runTotalFled: 0,
  combosTriggeredRun: 0,
  overlordPanicCooldown: 0,
  waveSummary: null,
  rewardOptions: [],
  rewardRerolled: false,
  toastMessage: null,
  unlockToasts: [],
  codexOpen: false,
  codexTab: 'atlas',
  tiltShiftEnabled: false,
  sfxMuted: false,
  bgmEnabled: false,
  saveData: loadSaveData(),

  setLocale: (locale) => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANG_STORAGE_KEY, locale);
    }
    set({ locale });
  },

  toggleLocale: () => {
    const next: Locale = get().locale === 'zh-TW' ? 'en' : 'zh-TW';
    get().setLocale(next);
  },

  setCodexOpen: (open, tab) =>
    set((s) => ({
      codexOpen: open,
      codexTab: tab ?? s.codexTab,
    })),

  toggleTiltShift: () =>
    set((s) => ({ tiltShiftEnabled: !s.tiltShiftEnabled })),

  toggleSfxMuted: () => {
    const next = !get().sfxMuted;
    audioEngine.setSfxMuted(next);
    set({ sfxMuted: next });
  },

  toggleBgm: () => {
    audioEngine.unlock();
    const next = !get().bgmEnabled;
    audioEngine.setBgmEnabled(next);
    set({ bgmEnabled: next });
  },

  showToast: (msg) => {
    set({ toastMessage: msg });
    if (typeof window !== 'undefined') {
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        set({ toastMessage: null });
      }, 2400);
    }
  },

  dismissUnlockToast: (key) =>
    set((s) => ({
      unlockToasts: s.unlockToasts.filter((u) => u !== key),
    })),

  startNewRun: () => {
    audioEngine.unlock();
    const grid = createInitialGrid();
    const bfs = findShortestPathBFS(grid, ENTRANCE_POS, CORE_POS);
    const starter = makeStarterEntities();

    const save = { ...get().saveData, stats: { ...get().saveData.stats } };
    save.stats.totalRuns += 1;
    persistSaveData(save);

    set({
      phase: 'BUILD_PHASE',
      day: 1,
      gold: 185,
      coreHp: 500,
      maxCoreHp: 500,
      grid,
      bfsConnected: bfs.connected,
      bfsPath: bfs.path,
      traps: starter.traps,
      monsters: starter.monsters,
      chests: starter.chests,
      relics: [],
      activeTab: 'floor',
      selection: null,
      rotation: 0,
      inspectedUnit: null,
      moveSelection: null,
      lastPlacedTile: null,
      speed: 1,
      waveElapsed: 0,
      adventurers: [],
      projectiles: [],
      dangerMap: new Map(),
      bubbles: [],
      floatingTexts: [],
      sealedTiles: new Map(),
      darknessTimer: 0,
      overtimeTimer: 0,
      enemyFrenzyTimer: 0,
      skillCooldowns: {
        skill_seal: 0,
        skill_darkness: 0,
        skill_overtime: 0,
      },
      waveKills: 0,
      waveFled: 0,
      waveKillBounty: 0,
      waveDamageTaken: 0,
      runTotalKills: 0,
      runTotalFled: 0,
      combosTriggeredRun: 0,
      waveSummary: null,
      rewardOptions: [],
      rewardRerolled: false,
      saveData: save,
    });
  },

  returnToMainMenu: () => {
    const grid = createInitialGrid();
    const bfs = findShortestPathBFS(grid, ENTRANCE_POS, CORE_POS);
    const starter = makeStarterEntities();
    set({
      phase: 'MAIN_MENU',
      grid,
      bfsConnected: bfs.connected,
      bfsPath: bfs.path,
      traps: starter.traps,
      monsters: starter.monsters,
      chests: starter.chests,
      adventurers: [],
      projectiles: [],
      bubbles: [],
      floatingTexts: [],
      selection: null,
      inspectedUnit: null,
      moveSelection: null,
      lastPlacedTile: null,
    });
  },

  setActiveTab: (tab) =>
    set({
      activeTab: tab,
      inspectedUnit: null,
      moveSelection: null,
    }),

  setSelection: (sel) =>
    set({
      selection: sel,
      inspectedUnit: null,
      moveSelection: null,
    }),

  rotateSelection: () => {
    audioEngine.unlock();
    audioEngine.play('sfx_rotate');
    const s = get();
    const nextRot = ((s.rotation + 1) % 4) as Direction;
    const save = { ...s.saveData, stats: { ...s.saveData.stats } };
    save.stats.rotationsCount += 1;
    const unlocked = evaluateNewUnlocks(save, {});
    persistSaveData(save);

    set((prev) => ({
      rotation: nextRot,
      saveData: save,
      unlockToasts:
        unlocked.length > 0
          ? [...prev.unlockToasts, ...unlocked]
          : prev.unlockToasts,
    }));
  },

  rotateCamera: (delta = 1) => {
    audioEngine.unlock();
    audioEngine.play('sfx_rotate');
    set((s) => ({
      cameraAngleIndex: (((s.cameraAngleIndex + delta) % 4 + 4) % 4) as Direction,
    }));
  },

  clearInspectedUnit: () =>
    set({ inspectedUnit: null, moveSelection: null }),

  startMoveInspected: () => {
    const unit = get().inspectedUnit;
    if (!unit) return;
    set({
      moveSelection: { kind: unit.kind, uid: unit.uid },
    });
  },

  sellInspected: () => {
    const state = get();
    const unit = state.inspectedUnit;
    if (!unit || state.phase !== 'BUILD_PHASE') return;

    if (unit.kind === 'monster') {
      const m = state.monsters.find((item) => item.uid === unit.uid);
      if (!m) return;
      const refund = Math.round(MONSTER_MAP[m.defId].cost * 0.8);
      audioEngine.play('sfx_coin_gain');
      set((s) => ({
        monsters: s.monsters.filter((item) => item.uid !== unit.uid),
        gold: s.gold + refund,
        inspectedUnit: null,
        moveSelection: null,
      }));
      return;
    }

    if (unit.kind === 'chest') {
      const c = state.chests.find((item) => item.uid === unit.uid);
      if (!c) return;
      const refund = Math.round(CHEST_MAP[c.defId].cost * 0.8);
      audioEngine.play('sfx_coin_gain');
      set((s) => ({
        chests: s.chests.filter((item) => item.uid !== unit.uid),
        gold: s.gold + refund,
        inspectedUnit: null,
        moveSelection: null,
      }));
      return;
    }

    const tr = state.traps.find((item) => item.uid === unit.uid);
    if (!tr) return;
    const refund = Math.round(TRAP_MAP[tr.defId].cost * 0.8);
    audioEngine.play('sfx_coin_gain');
    set((s) => ({
      traps: s.traps.filter((item) => item.uid !== unit.uid),
      gold: s.gold + refund,
      inspectedUnit: null,
      moveSelection: null,
    }));
  },

  setSpeed: (speed) => set({ speed }),

  togglePause: () =>
    set((s) => ({
      speed: s.speed === 0 ? 1 : 0,
    })),

  handleTileClick: (x, z, opts) => {
    audioEngine.unlock();
    const state = get();
    const t = getTranslations(state.locale);
    const sel = state.selection;
    const isDragPaint = Boolean(opts?.isDragPaint);

    // During Invasion, only allow targeting Emergency Seal skill
    if (state.phase === 'INVASION_PHASE') {
      if (sel?.category === 'skill' && sel.id === 'skill_seal') {
        if (state.skillCooldowns.skill_seal > 0) {
          state.showToast(t.errors.skillOnCooldown);
          return;
        }
        if (!isWalkable(state.grid[z]?.[x] ?? 'VOID')) {
          state.showToast(t.errors.invalidEntityPos);
          return;
        }
        const nextSealed = new Map(state.sealedTiles);
        nextSealed.set(keyOf(x, z), 4.5);
        audioEngine.play('sfx_place_tile');
        set((s) => ({
          sealedTiles: nextSealed,
          selection: null,
          skillCooldowns: { ...s.skillCooldowns, skill_seal: 14 },
        }));
      }
      return;
    }

    if (state.phase !== 'BUILD_PHASE') return;

    // 1. Active unit move destination
    if (state.moveSelection) {
      const mv = state.moveSelection;
      if (mv.kind === 'monster') {
        const check = canPlaceMonster(
          state.grid,
          state.monsters.filter((m) => m.uid !== mv.uid),
          state.chests,
          x,
          z,
        );
        if (!check.ok) {
          state.showToast(t.errors.invalidEntityPos);
          set({ moveSelection: null });
          return;
        }
        audioEngine.play('sfx_place_tile');
        set((s) => ({
          monsters: s.monsters.map((m) =>
            m.uid === mv.uid
              ? { ...m, x, z, homeX: x, homeZ: z, worldX: x, worldZ: z }
              : m,
          ),
          moveSelection: null,
          inspectedUnit: null,
          lastPlacedTile: { x, z, seq: popCounter++ },
        }));
        return;
      }

      if (mv.kind === 'chest') {
        const check = canPlaceChest(
          state.grid,
          state.traps,
          state.monsters,
          state.chests.filter((c) => c.uid !== mv.uid),
          x,
          z,
        );
        if (!check.ok) {
          state.showToast(t.errors.invalidEntityPos);
          set({ moveSelection: null });
          return;
        }
        audioEngine.play('sfx_place_tile');
        set((s) => ({
          chests: s.chests.map((c) => (c.uid === mv.uid ? { ...c, x, z } : c)),
          moveSelection: null,
          inspectedUnit: null,
          lastPlacedTile: { x, z, seq: popCounter++ },
        }));
        return;
      }

      const trap = state.traps.find((tr2) => tr2.uid === mv.uid);
      if (!trap) {
        set({ moveSelection: null, inspectedUnit: null });
        return;
      }
      const check = canPlaceTrap(
        state.grid,
        state.traps.filter((tr2) => tr2.uid !== mv.uid),
        state.chests,
        trap.defId,
        x,
        z,
        state.rotation,
      );
      if (!check.ok) {
        state.showToast(
          check.reason === 'needWall'
            ? t.errors.needWallAdjacent
            : t.errors.invalidEntityPos,
        );
        set({ moveSelection: null });
        return;
      }
      audioEngine.play('sfx_place_tile');
      set((s) => ({
        traps: s.traps.map((tr2) =>
          tr2.uid === mv.uid ? { ...tr2, x, z, dir: check.resolvedDir } : tr2,
        ),
        moveSelection: null,
        inspectedUnit: null,
        lastPlacedTile: { x, z, seq: popCounter++ },
      }));
      return;
    }

    // 2. Browse Mode (no brush selected) -> inspect existing placed unit on click/tap
    if (!sel) {
      const mon = state.monsters.find((m) => m.x === x && m.z === z);
      if (mon) {
        set({ inspectedUnit: { kind: 'monster', uid: mon.uid, x, z } });
        return;
      }
      const ch = state.chests.find((c) => c.x === x && c.z === z);
      if (ch) {
        set({ inspectedUnit: { kind: 'chest', uid: ch.uid, x, z } });
        return;
      }
      const tr = state.traps.find((tr2) => tr2.x === x && tr2.z === z);
      if (tr) {
        set({ inspectedUnit: { kind: 'trap', uid: tr.uid, x, z } });
        return;
      }
      if (state.inspectedUnit) {
        set({ inspectedUnit: null });
      }
      return;
    }

    // 3. Free 1x1 Floor Brush (Stone / Swamp / Grass Erase)
    if (sel.category === 'floor') {
      const check = canPaintFloor(state.grid, sel.id, x, z);
      if (!check.ok) {
        if (!isDragPaint && check.reason === 'protected') {
          state.showToast(t.errors.coreOrEntranceProtected);
        }
        return;
      }

      const nextGrid = applyFloorBrush(state.grid, sel.id, x, z);
      const bfs = findShortestPathBFS(nextGrid, ENTRANCE_POS, CORE_POS);

      // If turning floor back into grass wall, refund 80% of any unit on that tile
      let nextTraps = state.traps;
      let nextMonsters = state.monsters;
      let nextChests = state.chests;
      let refundGold = 0;

      if (sel.id === 'floor_erase') {
        const remTraps = state.traps.filter((tr) => tr.x === x && tr.z === z);
        const remMons = state.monsters.filter((m) => m.x === x && m.z === z);
        const remChests = state.chests.filter((c) => c.x === x && c.z === z);

        for (const tr of remTraps) refundGold += Math.round(TRAP_MAP[tr.defId].cost * 0.8);
        for (const m of remMons) refundGold += Math.round(MONSTER_MAP[m.defId].cost * 0.8);
        for (const c of remChests) refundGold += Math.round(CHEST_MAP[c.defId].cost * 0.8);

        if (remTraps.length > 0) {
          nextTraps = state.traps.filter((tr) => !(tr.x === x && tr.z === z));
        }
        if (remMons.length > 0) {
          nextMonsters = state.monsters.filter((m) => !(m.x === x && m.z === z));
        }
        if (remChests.length > 0) {
          nextChests = state.chests.filter((c) => !(c.x === x && c.z === z));
        }
      }

      const save = { ...state.saveData, stats: { ...state.saveData.stats } };
      save.stats.floorsModified += 1;
      const newUnlocks = evaluateNewUnlocks(save, {});
      persistSaveData(save);

      audioEngine.play('sfx_place_tile');
      set((s) => ({
        grid: nextGrid,
        bfsConnected: bfs.connected,
        bfsPath: bfs.path,
        traps: nextTraps,
        monsters: nextMonsters,
        chests: nextChests,
        gold: s.gold + refundGold,
        inspectedUnit: null,
        lastPlacedTile: { x, z, seq: popCounter++ },
        saveData: save,
        unlockToasts:
          newUnlocks.length > 0
            ? [...s.unlockToasts, ...newUnlocks]
            : s.unlockToasts,
      }));
      return;
    }

    // 4. Direct Place Trap
    if (sel.category === 'trap') {
      const def = TRAP_MAP[sel.id as TrapId];
      if (!def) return;
      if (isDragPaint && !def.continuous) return;

      const discount = state.relics.includes('relic_torch_discount') ? 0.85 : 1.0;
      const cost = Math.round(def.cost * discount);
      if (state.gold < cost) {
        if (!isDragPaint) state.showToast(t.errors.notEnoughGold);
        return;
      }
      const check = canPlaceTrap(
        state.grid,
        state.traps,
        state.chests,
        def.id,
        x,
        z,
        state.rotation,
      );
      if (!check.ok) {
        if (!isDragPaint) {
          if (check.reason === 'protected') state.showToast(t.errors.coreOrEntranceProtected);
          else if (check.reason === 'needWall') state.showToast(t.errors.needWallAdjacent);
          else if (check.reason === 'occupied') state.showToast(t.errors.cellOccupied);
          else state.showToast(t.errors.invalidEntityPos);
        }
        return;
      }
      audioEngine.play('sfx_place_tile');
      set((s) => ({
        gold: s.gold - cost,
        inspectedUnit: null,
        lastPlacedTile: { x, z, seq: popCounter++ },
        traps: [
          ...s.traps,
          {
            uid: `trap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            defId: def.id,
            x,
            z,
            dir: check.resolvedDir,
            cooldownTimer: 0,
            activeAnimTimer: 0,
            revealed: false,
            disarmed: false,
          },
        ],
      }));
      return;
    }

    // 5. Direct Place Monster
    if (sel.category === 'monster') {
      if (isDragPaint) return;
      const def = MONSTER_MAP[sel.id as MonsterId];
      if (!def) return;
      if (state.gold < def.cost) {
        state.showToast(t.errors.notEnoughGold);
        return;
      }
      const check = canPlaceMonster(state.grid, state.monsters, state.chests, x, z);
      if (!check.ok) {
        state.showToast(
          check.reason === 'protected'
            ? t.errors.coreOrEntranceProtected
            : check.reason === 'occupied'
              ? t.errors.cellOccupied
              : t.errors.invalidEntityPos,
        );
        return;
      }
      audioEngine.play('sfx_place_tile');
      set((s) => ({
        gold: s.gold - def.cost,
        inspectedUnit: null,
        lastPlacedTile: { x, z, seq: popCounter++ },
        monsters: [
          ...s.monsters,
          {
            uid: `mon_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            defId: def.id,
            x,
            z,
            homeX: x,
            homeZ: z,
            worldX: x,
            worldZ: z,
            hp: def.hp,
            maxHp: def.hp,
            atk: def.atk,
            attackInterval: def.attackInterval,
            attackTimer: 0.2,
            hitFlashTimer: 0,
            shieldCharges: def.id === 'MON_SKELETON_GUARD' ? 2 : 0,
            disguised: def.id === 'MON_GARGOYLE',
            alive: true,
          },
        ],
      }));
      return;
    }

    // 6. Direct Place Chest
    if (sel.category === 'chest') {
      if (isDragPaint) return;
      const def = CHEST_MAP[sel.id as ChestId];
      if (!def) return;
      if (state.gold < def.cost) {
        state.showToast(t.errors.notEnoughGold);
        return;
      }
      const check = canPlaceChest(
        state.grid,
        state.traps,
        state.monsters,
        state.chests,
        x,
        z,
      );
      if (!check.ok) {
        state.showToast(
          check.reason === 'protected'
            ? t.errors.coreOrEntranceProtected
            : check.reason === 'occupied'
              ? t.errors.cellOccupied
              : t.errors.invalidEntityPos,
        );
        return;
      }
      audioEngine.play('sfx_place_tile');
      set((s) => ({
        gold: s.gold - def.cost,
        inspectedUnit: null,
        lastPlacedTile: { x, z, seq: popCounter++ },
        chests: [
          ...s.chests,
          {
            uid: `chest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            defId: def.id,
            x,
            z,
            opened: false,
            triggered: false,
            openingProgress: 0,
            poisonTimer: 0,
          },
        ],
      }));
    }
  },

  startInvasion: () => {
    audioEngine.unlock();
    const s = get();
    const t = getTranslations(s.locale);
    const bfs = findShortestPathBFS(s.grid, ENTRANCE_POS, CORE_POS);
    if (!bfs.connected) {
      s.showToast(t.hud.pathBlockedToast);
      return;
    }

    const wave = generateWaveForDay(s.day);
    audioEngine.play('sfx_wave_start');

    const freshMonsters: PlacedMonster[] = s.monsters
      .filter((m) => !m.isMiniSlime && !m.isConvertedMimic)
      .map((m) => {
        const def = MONSTER_MAP[m.defId];
        return {
          ...m,
          worldX: m.x,
          worldZ: m.z,
          hp: def.hp,
          maxHp: def.hp,
          alive: true,
          hitFlashTimer: 0,
          attackTimer: 0.25,
          shieldCharges: m.defId === 'MON_SKELETON_GUARD' ? 2 : 0,
          disguised: m.defId === 'MON_GARGOYLE',
        };
      });

    const freshTraps = s.traps.map((tr) => ({
      ...tr,
      cooldownTimer: 0,
      activeAnimTimer: 0,
      revealed: false,
      disarmed: false,
    }));

    const freshChests = s.chests.map((c) => ({
      ...c,
      opened: false,
      triggered: false,
      openingProgress: 0,
      poisonTimer: 0,
    }));

    set({
      phase: 'INVASION_PHASE',
      bfsConnected: bfs.connected,
      bfsPath: bfs.path,
      selection: null,
      inspectedUnit: null,
      moveSelection: null,
      speed: s.speed === 0 ? 1 : s.speed,
      waveElapsed: 0,
      adventurers: wave,
      monsters: freshMonsters,
      traps: freshTraps,
      chests: freshChests,
      projectiles: [],
      dangerMap: new Map(),
      bubbles: [],
      floatingTexts: [],
      sealedTiles: new Map(),
      darknessTimer: 0,
      overtimeTimer: 0,
      enemyFrenzyTimer: 0,
      skillCooldowns: {
        skill_seal: 0,
        skill_darkness: 0,
        skill_overtime: 0,
      },
      waveKills: 0,
      waveFled: 0,
      waveKillBounty: 0,
      waveDamageTaken: 0,
      overlordPanicCooldown: 0,
    });
  },

  tickSimulation: (rawDt) => {
    const s = get();
    if (s.phase !== 'INVASION_PHASE' || s.speed === 0) return;

    const dt = Math.min(0.05, rawDt) * s.speed;
    const t = getTranslations(s.locale);

    const nextCd = {
      skill_seal: Math.max(0, s.skillCooldowns.skill_seal - dt),
      skill_darkness: Math.max(0, s.skillCooldowns.skill_darkness - dt),
      skill_overtime: Math.max(0, s.skillCooldowns.skill_overtime - dt),
    };

    const simState: SimulationState = {
      day: s.day,
      waveElapsed: s.waveElapsed,
      coreHp: s.coreHp,
      maxCoreHp: s.maxCoreHp,
      gold: s.gold,
      grid: s.grid,
      traps: s.traps.map((tr) => ({ ...tr })),
      monsters: s.monsters.map((m) => ({ ...m })),
      chests: s.chests.map((c) => ({ ...c })),
      adventurers: s.adventurers.map((a) => ({ ...a })),
      projectiles: [...s.projectiles],
      dangerMap: new Map(s.dangerMap),
      bubbles: [...s.bubbles],
      floatingTexts: [...s.floatingTexts],
      relics: s.relics,
      sealedTiles: new Map(s.sealedTiles),
      darknessTimer: s.darknessTimer,
      overtimeTimer: s.overtimeTimer,
      enemyFrenzyTimer: s.enemyFrenzyTimer,
      waveKills: s.waveKills,
      waveFled: s.waveFled,
      waveKillBounty: s.waveKillBounty,
      waveDamageTaken: s.waveDamageTaken,
      springCombosDelta: 0,
      lureEventsDelta: 0,
      monsterBlockDelta: 0,
      combosTriggeredRun: s.combosTriggeredRun,
      overlordPanicCooldown: s.overlordPanicCooldown,
    };

    const outcome = stepInvasionSimulation(simState, dt, t);

    if (outcome === 'defeat') {
      const save = { ...s.saveData, stats: { ...s.saveData.stats } };
      save.stats.bestDay = Math.max(save.stats.bestDay, s.day - 1);
      save.stats.totalKills += s.waveKills;
      persistSaveData(save);
      set({
        phase: 'GAME_OVER',
        coreHp: 0,
        gold: simState.gold,
        adventurers: simState.adventurers,
        monsters: simState.monsters,
        traps: simState.traps,
        chests: simState.chests,
        bubbles: simState.bubbles,
        floatingTexts: simState.floatingTexts,
        runTotalKills: s.runTotalKills + simState.waveKills,
        saveData: save,
      });
      return;
    }

    if (outcome === 'victory') {
      audioEngine.play('sfx_victory');
      const survivingMonsters = simState.monsters.filter(
        (m) => m.alive && !m.isMiniSlime && !m.isConvertedMimic,
      ).length;
      const unopenedChests = simState.chests.filter((c) => !c.opened).length;
      const cursedVaultBonus =
        simState.chests.filter(
          (c) => c.defId === 'CHEST_CURSED_GOLD' && !c.opened,
        ).length * 120;

      const monsterBonus = survivingMonsters * 10;
      const chestDividend = unopenedChests * 15;
      const clearFlat = 35 + s.day * 5;
      const extraGold = monsterBonus + chestDividend + cursedVaultBonus + clearFlat;
      const finalGold = simState.gold + extraGold;

      const summary: WaveSummary = {
        day: s.day,
        kills: simState.waveKills,
        fled: simState.waveFled,
        killBounty: simState.waveKillBounty,
        survivingMonsterBonus: monsterBonus,
        unopenedChestBonus: chestDividend,
        cursedGoldBonus: cursedVaultBonus,
        totalGoldEarned: simState.waveKillBounty + extraGold,
        noCoreDamage: simState.waveDamageTaken === 0,
      };

      const save = { ...s.saveData, stats: { ...s.saveData.stats } };
      save.stats.bestDay = Math.max(save.stats.bestDay, s.day);
      save.stats.totalKills += simState.waveKills;
      save.stats.springTrapComboKills += simState.springCombosDelta;
      save.stats.chestLureCount += simState.lureEventsDelta;
      save.stats.monsterBlockSeconds += simState.monsterBlockDelta;
      if (s.day === s.maxDays) {
        save.stats.victories += 1;
      }

      const runKillsAfter = s.runTotalKills + simState.waveKills;
      const runFledAfter = s.runTotalFled + simState.waveFled;

      const newUnlocks = evaluateNewUnlocks(save, {
        dayCleared: s.day,
        goldAtWaveEnd: finalGold,
        noCoreDamage: summary.noCoreDamage,
        runKills: runKillsAfter,
        runFlees: runFledAfter,
        hasChestsPlaced: simState.chests.length > 0,
        comboCount: simState.combosTriggeredRun,
      });
      persistSaveData(save);

      const revivedMonsters = simState.monsters
        .filter((m) => !m.isMiniSlime && !m.isConvertedMimic)
        .map((m) => {
          const def = MONSTER_MAP[m.defId];
          return {
            ...m,
            worldX: m.x,
            worldZ: m.z,
            hp: def.hp,
            maxHp: def.hp,
            alive: true,
            disguised: m.defId === 'MON_GARGOYLE',
          };
        });

      if (s.day >= s.maxDays) {
        set({
          phase: 'VICTORY_RUN',
          gold: finalGold,
          monsters: revivedMonsters,
          traps: simState.traps,
          chests: simState.chests.map((c) => ({
            ...c,
            opened: false,
            triggered: false,
            openingProgress: 0,
          })),
          adventurers: [],
          projectiles: [],
          waveSummary: summary,
          runTotalKills: runKillsAfter,
          runTotalFled: runFledAfter,
          saveData: save,
          unlockToasts:
            newUnlocks.length > 0
              ? [...s.unlockToasts, ...newUnlocks]
              : s.unlockToasts,
        });
        return;
      }

      const rewards = generateRewards(s.day, save, s.relics);
      set({
        phase: 'REWARD_PHASE',
        gold: finalGold,
        monsters: revivedMonsters,
        traps: simState.traps.map((tr) => ({
          ...tr,
          cooldownTimer: 0,
          activeAnimTimer: 0,
          disarmed: false,
        })),
        chests: simState.chests.map((c) => ({
          ...c,
          opened: false,
          triggered: false,
          openingProgress: 0,
          poisonTimer: 0,
        })),
        adventurers: [],
        projectiles: [],
        bubbles: [],
        floatingTexts: [],
        waveSummary: summary,
        rewardOptions: rewards,
        rewardRerolled: false,
        runTotalKills: runKillsAfter,
        runTotalFled: runFledAfter,
        combosTriggeredRun: simState.combosTriggeredRun,
        saveData: save,
        unlockToasts:
          newUnlocks.length > 0
            ? [...s.unlockToasts, ...newUnlocks]
            : s.unlockToasts,
      });
      return;
    }

    let saveChanged = false;
    const save = { ...s.saveData, stats: { ...s.saveData.stats } };
    if (simState.springCombosDelta > 0) {
      save.stats.springTrapComboKills += simState.springCombosDelta;
      saveChanged = true;
    }
    if (simState.lureEventsDelta > 0) {
      save.stats.chestLureCount += simState.lureEventsDelta;
      saveChanged = true;
    }
    if (simState.monsterBlockDelta > 0) {
      save.stats.monsterBlockSeconds += simState.monsterBlockDelta;
    }
    if (saveChanged) persistSaveData(save);

    set({
      waveElapsed: simState.waveElapsed,
      coreHp: simState.coreHp,
      gold: simState.gold,
      traps: simState.traps,
      monsters: simState.monsters,
      chests: simState.chests,
      adventurers: simState.adventurers,
      projectiles: simState.projectiles,
      dangerMap: simState.dangerMap,
      bubbles: simState.bubbles,
      floatingTexts: simState.floatingTexts,
      sealedTiles: simState.sealedTiles,
      darknessTimer: simState.darknessTimer,
      overtimeTimer: simState.overtimeTimer,
      enemyFrenzyTimer: simState.enemyFrenzyTimer,
      skillCooldowns: nextCd,
      waveKills: simState.waveKills,
      waveFled: simState.waveFled,
      waveKillBounty: simState.waveKillBounty,
      waveDamageTaken: simState.waveDamageTaken,
      combosTriggeredRun: simState.combosTriggeredRun,
      overlordPanicCooldown: simState.overlordPanicCooldown,
      saveData: save,
    });
  },

  activateSkill: (skillId) => {
    const s = get();
    const t = getTranslations(s.locale);
    if (s.phase !== 'INVASION_PHASE') return;
    if (s.skillCooldowns[skillId] > 0) {
      s.showToast(t.errors.skillOnCooldown);
      return;
    }

    const def = OVERLORD_SKILLS.find((sk) => sk.id === skillId)!;
    if (skillId === 'skill_seal') {
      set({ selection: { category: 'skill', id: 'skill_seal' } });
      s.showToast(t.hud.selectTileForSeal);
      return;
    }

    audioEngine.play('sfx_wave_start');
    if (skillId === 'skill_darkness') {
      set((prev) => ({
        darknessTimer: def.duration,
        skillCooldowns: { ...prev.skillCooldowns, skill_darkness: def.cooldown },
      }));
    } else if (skillId === 'skill_overtime') {
      set((prev) => ({
        overtimeTimer: def.duration,
        skillCooldowns: { ...prev.skillCooldowns, skill_overtime: def.cooldown },
      }));
    }
  },

  pickReward: (index) => {
    const s = get();
    const opt = s.rewardOptions[index];
    if (!opt) return;

    audioEngine.play('sfx_coin_gain');
    let nextGold = s.gold;
    let nextCoreHp = s.coreHp;
    let nextMaxCoreHp = s.maxCoreHp;
    const nextRelics = [...s.relics];
    let nextSel: BuildSelection | null = s.selection;
    let nextTab = s.activeTab;

    if (opt.kind === 'trap') {
      nextGold += TRAP_MAP[opt.id].cost;
      nextTab = 'trap';
      nextSel = { category: 'trap', id: opt.id };
    } else if (opt.kind === 'monster') {
      nextGold += MONSTER_MAP[opt.id].cost;
      nextTab = 'monster';
      nextSel = { category: 'monster', id: opt.id };
    } else if (opt.kind === 'chest') {
      nextGold += CHEST_MAP[opt.id].cost;
      nextTab = 'chest';
      nextSel = { category: 'chest', id: opt.id };
    } else if (opt.kind === 'relic') {
      if (nextRelics.includes(opt.id)) {
        nextGold += 60;
      } else {
        nextRelics.push(opt.id);
        if (opt.id === 'relic_core_armor') {
          nextMaxCoreHp += 150;
          nextCoreHp += 150;
        }
      }
    }

    set({
      phase: 'BUILD_PHASE',
      day: s.day + 1,
      gold: nextGold,
      coreHp: nextCoreHp,
      maxCoreHp: nextMaxCoreHp,
      relics: nextRelics,
      activeTab: nextTab,
      selection: nextSel,
      inspectedUnit: null,
      moveSelection: null,
      waveSummary: null,
      rewardOptions: [],
    });
  },

  rerollRewards: () => {
    const s = get();
    const t = getTranslations(s.locale);
    if (s.rewardRerolled) return;
    if (s.gold < 25) {
      s.showToast(t.errors.notEnoughGold);
      return;
    }
    audioEngine.play('sfx_rotate');
    set({
      gold: s.gold - 25,
      rewardRerolled: true,
      rewardOptions: generateRewards(s.day, s.saveData, s.relics),
    });
  },

  importSaveText: (payload) => {
    const decoded = decodeSavePayload(payload);
    if (!decoded) return false;
    persistSaveData(decoded);
    set({ saveData: decoded });
    return true;
  },

  resetSaveData: () => {
    const fresh = createDefaultSaveData();
    persistSaveData(fresh);
    set({ saveData: fresh });
  },
}));
