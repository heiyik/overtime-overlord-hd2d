import { CHEST_DEFS } from '../data/chests';
import { MONSTER_DEFS } from '../data/monsters';
import { FLOOR_BRUSHES } from '../data/rooms';
import { TRAP_DEFS } from '../data/traps';
import { MetaStats, SaveData } from '../data/types';

export const SAVE_STORAGE_KEY = 'demon_lord_hd2d_save_v1';

export const COLLECTIBLE_BLUEPRINT_KEYS = [
  ...FLOOR_BRUSHES.filter((f) => f.id !== 'floor_erase').map((f) => ({
    kind: 'floor' as const,
    id: f.id,
    spriteId: f.spriteId,
    unlockKey: f.unlockKey,
  })),
  ...TRAP_DEFS.map((t) => ({
    kind: 'trap' as const,
    id: t.id,
    spriteId: t.spriteId,
    unlockKey: t.unlockKey,
  })),
  ...MONSTER_DEFS.map((m) => ({
    kind: 'monster' as const,
    id: m.id,
    spriteId: m.spriteId,
    unlockKey: m.unlockKey,
  })),
  ...CHEST_DEFS.map((c) => ({
    kind: 'chest' as const,
    id: c.id,
    spriteId: c.spriteId,
    unlockKey: c.unlockKey,
  })),
];

export function getInitialUnlockedIds(): string[] {
  const ids = new Set<string>(['UNLOCK_INITIAL']);
  for (const f of FLOOR_BRUSHES) {
    if (f.initiallyUnlocked) ids.add(f.unlockKey);
  }
  for (const t of TRAP_DEFS) {
    if (t.initiallyUnlocked) ids.add(t.unlockKey);
  }
  for (const m of MONSTER_DEFS) {
    if (m.initiallyUnlocked) ids.add(m.unlockKey);
  }
  for (const c of CHEST_DEFS) {
    if (c.initiallyUnlocked) ids.add(c.unlockKey);
  }
  return Array.from(ids);
}

export function createDefaultSaveData(): SaveData {
  return {
    version: 1,
    unlockedIds: getInitialUnlockedIds(),
    stats: {
      totalRuns: 0,
      victories: 0,
      bestDay: 0,
      totalKills: 0,
      springTrapComboKills: 0,
      rotationsCount: 0,
      chestLureCount: 0,
      monsterBlockSeconds: 0,
      floorsModified: 0,
    },
  };
}

function sanitizeSave(raw: unknown): SaveData {
  const base = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveData>;

  const unlocked = new Set<string>(base.unlockedIds);
  if (Array.isArray(obj.unlockedIds)) {
    for (const id of obj.unlockedIds) {
      if (typeof id === 'string') unlocked.add(id);
    }
  }

  const stats: MetaStats = {
    totalRuns: Math.max(0, Number(obj.stats?.totalRuns) || 0),
    victories: Math.max(0, Number(obj.stats?.victories) || 0),
    bestDay: Math.max(0, Number(obj.stats?.bestDay) || 0),
    totalKills: Math.max(0, Number(obj.stats?.totalKills) || 0),
    springTrapComboKills: Math.max(0, Number(obj.stats?.springTrapComboKills) || 0),
    rotationsCount: Math.max(0, Number(obj.stats?.rotationsCount) || 0),
    chestLureCount: Math.max(0, Number(obj.stats?.chestLureCount) || 0),
    monsterBlockSeconds: Math.max(0, Number(obj.stats?.monsterBlockSeconds) || 0),
    floorsModified: Math.max(0, Number(obj.stats?.floorsModified) || 0),
  };

  return {
    version: 1,
    unlockedIds: Array.from(unlocked),
    stats,
  };
}

export function loadSaveData(): SaveData {
  if (typeof localStorage === 'undefined') return createDefaultSaveData();
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function encodeSaveToBase64(data: SaveData): string {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeSavePayload(payload: string): SaveData | null {
  const trimmed = payload.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && 'stats' in parsed) {
        return sanitizeSave(parsed);
      }
      return null;
    } catch {
      return null;
    }
  }

  try {
    const binary = atob(trimmed);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === 'object' && 'stats' in parsed) {
      return sanitizeSave(parsed);
    }
    return null;
  } catch {
    return null;
  }
}

export function evaluateNewUnlocks(
  save: SaveData,
  ctx: {
    dayCleared?: number;
    goldAtWaveEnd?: number;
    noCoreDamage?: boolean;
    runKills?: number;
    runFlees?: number;
    hasChestsPlaced?: boolean;
    comboCount?: number;
  },
): string[] {
  const owned = new Set(save.unlockedIds);
  const newlyUnlocked: string[] = [];

  const grant = (key: string, cond: boolean) => {
    if (cond && !owned.has(key)) {
      owned.add(key);
      newlyUnlocked.push(key);
    }
  };

  grant(
    'unlock_swamp',
    save.stats.floorsModified >= 12 || (ctx.dayCleared ?? 0) >= 2,
  );
  grant('unlock_spring', save.stats.springTrapComboKills >= 10);
  grant(
    'unlock_flame',
    (ctx.runKills ?? 0) >= 15 || (ctx.comboCount ?? 0) >= 5 || save.stats.totalKills >= 15,
  );
  grant('unlock_gravity', (ctx.dayCleared ?? 0) >= 6);
  grant('unlock_skeleton', save.stats.monsterBlockSeconds >= 60);
  grant('unlock_succubus', (ctx.runFlees ?? 0) >= 5 || save.stats.totalKills >= 25);
  grant('unlock_gargoyle', save.stats.rotationsCount >= 12);
  grant('unlock_lich', (ctx.goldAtWaveEnd ?? 0) >= 350);
  grant('unlock_poison_chest', save.stats.chestLureCount >= 8);
  grant(
    'unlock_mimic',
    Boolean(ctx.hasChestsPlaced) && ((ctx.runKills ?? 0) >= 6 || save.stats.totalKills >= 12),
  );
  grant(
    'unlock_cursed_gold',
    Boolean(ctx.noCoreDamage) &&
      ((ctx.dayCleared ?? 0) === 5 || (ctx.dayCleared ?? 0) === 10),
  );

  if (newlyUnlocked.length > 0) {
    save.unlockedIds = Array.from(owned);
  }
  return newlyUnlocked;
}
