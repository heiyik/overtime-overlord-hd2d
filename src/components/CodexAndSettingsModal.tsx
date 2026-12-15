import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { FrameVariant, spriteAtlas } from '../assets/spriteAtlas';
import { audioEngine, SfxId } from '../audio/audioEngine';
import { COLLECTIBLE_BLUEPRINT_KEYS, encodeSaveToBase64 } from '../engine/saveSystem';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

const SPRITE_SHOWCASE: Array<{ id: string; variant?: FrameVariant; label: string }> = [
  { id: 'tile_grass', label: 'tile_grass' },
  { id: 'obj_grass_brush', label: 'obj_grass_brush' },
  { id: 'tile_floor_stone', label: 'tile_floor_stone' },
  { id: 'tile_floor_carpet', label: 'tile_floor_carpet' },
  { id: 'tile_floor_swamp', label: 'tile_floor_swamp' },
  { id: 'tile_wall_brick', label: 'tile_wall_brick' },
  { id: 'tile_wall_top', label: 'tile_wall_top' },
  { id: 'obj_demon_core', label: 'obj_demon_core' },
  { id: 'obj_overlord', label: 'obj_overlord' },
  { id: 'obj_torch_wall', label: 'obj_torch_wall' },
  { id: 'trap_spike', variant: 'active', label: 'trap_spike' },
  { id: 'trap_slime_pad', label: 'trap_slime_pad' },
  { id: 'trap_arrow_wall', label: 'trap_arrow_wall' },
  { id: 'trap_spring', label: 'trap_spring' },
  { id: 'trap_flame_vent', label: 'trap_flame_vent' },
  { id: 'trap_gravity_rune', label: 'trap_gravity_rune' },
  { id: 'chest_wood', label: 'chest_wood' },
  { id: 'chest_poison', label: 'chest_poison' },
  { id: 'chest_mimic', variant: 'active', label: 'chest_mimic' },
  { id: 'chest_cursed_gold', label: 'chest_cursed_gold' },
  { id: 'mon_slime', label: 'mon_slime' },
  { id: 'mon_goblin', label: 'mon_goblin' },
  { id: 'mon_skeleton', label: 'mon_skeleton' },
  { id: 'mon_succubus', label: 'mon_succubus' },
  { id: 'mon_gargoyle', variant: 'active', label: 'mon_gargoyle' },
  { id: 'mon_lich', label: 'mon_lich' },
  { id: 'adv_warrior', label: 'adv_warrior' },
  { id: 'adv_rogue', label: 'adv_rogue' },
  { id: 'adv_mage', label: 'adv_mage' },
  { id: 'adv_cleric', label: 'adv_cleric' },
  { id: 'adv_tank', label: 'adv_tank' },
  { id: 'adv_sapper', label: 'adv_sapper' },
  { id: 'hero_leon', label: 'hero_leon' },
  { id: 'hero_sylvie', label: 'hero_sylvie' },
  { id: 'hero_sylvie', variant: 'extra', label: 'hero_sylvie_trapped' },
  { id: 'hero_barnaby', label: 'hero_barnaby' },
  { id: 'hero_durin', label: 'hero_durin' },
];

const SFX_LIST: Array<{ key: string; sfx: SfxId; isSylvie?: boolean }> = [
  { key: 'sfx_place_tile', sfx: 'sfx_place_tile' },
  { key: 'sfx_rotate', sfx: 'sfx_rotate' },
  { key: 'sfx_trap_spike', sfx: 'sfx_trap_spike' },
  { key: 'sfx_trap_spring', sfx: 'sfx_trap_spring' },
  { key: 'sfx_chest_open', sfx: 'sfx_chest_open' },
  { key: 'sfx_mimic_bite', sfx: 'sfx_mimic_bite' },
  { key: 'sfx_mimic_bite_sylvie', sfx: 'sfx_mimic_bite', isSylvie: true },
  { key: 'sfx_coin_gain', sfx: 'sfx_coin_gain' },
  { key: 'sfx_wave_start', sfx: 'sfx_wave_start' },
  { key: 'sfx_core_hit', sfx: 'sfx_core_hit' },
  { key: 'sfx_victory', sfx: 'sfx_victory' },
];

export const CodexAndSettingsModal: React.FC = () => {
  const codexOpen = useGameStore((s) => s.codexOpen);
  const codexTab = useGameStore((s) => s.codexTab);
  const locale = useGameStore((s) => s.locale);
  const saveData = useGameStore((s) => s.saveData);
  const tiltShiftEnabled = useGameStore((s) => s.tiltShiftEnabled);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const bgmEnabled = useGameStore((s) => s.bgmEnabled);

  const setCodexOpen = useGameStore((s) => s.setCodexOpen);
  const importSaveText = useGameStore((s) => s.importSaveText);
  const resetSaveData = useGameStore((s) => s.resetSaveData);
  const toggleTiltShift = useGameStore((s) => s.toggleTiltShift);
  const toggleSfxMuted = useGameStore((s) => s.toggleSfxMuted);
  const toggleBgm = useGameStore((s) => s.toggleBgm);
  const toggleLocale = useGameStore((s) => s.toggleLocale);

  const [importInput, setImportInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!codexOpen) return null;
  const t = getTranslations(locale);
  const unlockedSet = new Set(saveData.unlockedIds);

  const totalBlueprints = COLLECTIBLE_BLUEPRINT_KEYS.length;
  const unlockedBlueprints = COLLECTIBLE_BLUEPRINT_KEYS.filter(
    (b) => !b.unlockKey || unlockedSet.has(b.unlockKey),
  ).length;
  const collectionPct = Math.round((unlockedBlueprints / Math.max(1, totalBlueprints)) * 100);

  const getBlueprintName = (
    bp: (typeof COLLECTIBLE_BLUEPRINT_KEYS)[number],
  ): string => {
    if (bp.kind === 'floor') return t.floors[bp.id]?.name ?? bp.id;
    if (bp.kind === 'trap') return t.traps[bp.id]?.name ?? bp.id;
    if (bp.kind === 'monster') return t.monsters[bp.id]?.name ?? bp.id;
    return t.chests[bp.id]?.name ?? bp.id;
  };

  const handleCopyBase64 = async () => {
    const b64 = encodeSaveToBase64(saveData);
    try {
      await navigator.clipboard?.writeText(b64);
    } catch {
      // Fallback: place in textarea
    }
    setImportInput(b64);
    setStatusMsg(t.codex.copySuccess);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(saveData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `overtime_overlord_save_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const ok = importSaveText(importInput);
    setStatusMsg(ok ? t.codex.importSuccess : t.codex.importError);
    if (ok) setImportInput('');
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importSaveText(String(reader.result ?? ''));
      setStatusMsg(ok ? t.codex.importSuccess : t.codex.importError);
    };
    reader.readAsText(file);
  };

  const handleReset = () => {
    if (window.confirm(t.codex.resetConfirm)) {
      resetSaveData();
      setStatusMsg(t.common.reset);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#2E1E14]/55 backdrop-blur-[2px]">
      <div className="panel-brass rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3 border-b-2 border-[#C5A173] flex items-center justify-between gap-2 bg-[#F7E8CC]">
          <h2 className="text-sm sm:text-base font-black text-[#3A2518]">{t.codex.title}</h2>
          <button
            id="btn-close-codex"
            onClick={() => setCodexOpen(false)}
            className="p-1.5 rounded-lg bg-[#FFFDF7] hover:bg-[#FFE9A8] border border-[#8B6342] text-[#3A2518]"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 pt-3 flex flex-wrap gap-2 border-b border-[#C5A173] pb-2.5 bg-[#FFF9EC]">
          {(
            [
              ['atlas', t.codex.tabAtlas],
              ['unlocks', t.codex.tabUnlocks],
              ['save', t.codex.tabSave],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              id={`codex-tab-${tabKey}`}
              onClick={() => setCodexOpen(true, tabKey)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition whitespace-nowrap ${
                codexTab === tabKey
                  ? 'btn-brass'
                  : 'bg-[#F2E2BF] text-[#6B4E37] border border-[#B68F62] hover:bg-[#FFFDF7]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-5 bg-[#FFF9EC]">
          {codexTab === 'atlas' && (
            <>
              <p className="text-xs text-[#6B4E37] font-semibold panel-iron rounded-xl p-3">
                {t.codex.atlasDesc}
              </p>

              {/* Web Audio Soundboard */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309] mb-2">
                  {t.codex.sfxSection}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {SFX_LIST.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => {
                        audioEngine.unlock();
                        audioEngine.play(item.sfx, { isSylvie: item.isSylvie });
                      }}
                      className="panel-iron hover:border-[#4A3222] px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition"
                    >
                      <span className="text-xs font-bold text-[#3A2518] truncate">
                        {t.sfxNames[item.key] ?? item.key}
                      </span>
                      <Volume2 className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    </button>
                  ))}
                </div>
              </section>

              {/* Procedural Sprite Atlas Grid */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309] mb-2">
                  {t.codex.spritesSection} ({SPRITE_SHOWCASE.length})
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2">
                  {SPRITE_SHOWCASE.map((sp) => (
                    <div
                      key={sp.label}
                      className="panel-iron rounded-xl p-2 flex flex-col items-center gap-1"
                    >
                      <img
                        src={spriteAtlas.getThumbnailUrl(sp.id, sp.variant ?? 'idle0')}
                        alt={sp.label}
                        className="w-10 h-10 pixelated"
                      />
                      <span className="text-[10px] font-pixel font-bold text-[#6B4E37] text-center break-all leading-tight">
                        {sp.label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {codexTab === 'unlocks' && (
            <>
              {/* Collection Rate Banner */}
              <section className="panel-iron rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="text-xs sm:text-sm font-black text-[#3A2518]">
                    {t.codex.collectionRate}:{' '}
                    <span className="font-pixel text-[#B45309]">
                      {unlockedBlueprints} / {totalBlueprints} ({collectionPct}%)
                    </span>
                  </span>
                </div>
                <div className="w-full sm:w-48 h-2.5 bg-[#EFE0C1] rounded-full overflow-hidden border border-[#4A3222]">
                  <div
                    className="h-full bg-gradient-to-r from-[#74D680] to-[#44A854]"
                    style={{ width: `${collectionPct}%` }}
                  />
                </div>
              </section>

              {/* ??? Silhouette Blueprint Gallery */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309] mb-2">
                  {t.codex.blueprintGallery}
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {COLLECTIBLE_BLUEPRINT_KEYS.map((bp) => {
                    const isUnlocked = !bp.unlockKey || unlockedSet.has(bp.unlockKey);
                    const realName = getBlueprintName(bp);
                    return (
                      <div
                        key={bp.id}
                        className={`rounded-xl p-2 border-2 flex flex-col items-center text-center gap-1 ${
                          isUnlocked
                            ? 'bg-[#FFFDF7] border-[#7C5638]'
                            : 'bg-[#E9DEC8] border-[#B68F62]'
                        }`}
                      >
                        <img
                          src={spriteAtlas.getThumbnailUrl(bp.spriteId)}
                          alt={isUnlocked ? realName : t.codex.mysteryName}
                          className={`w-9 h-9 pixelated ${
                            isUnlocked ? '' : 'brightness-0 opacity-35'
                          }`}
                        />
                        <span className="text-[11px] font-black text-[#3A2518] truncate w-full">
                          {isUnlocked ? realName : t.codex.mysteryName}
                        </span>
                        <span className="text-[9px] font-bold text-[#6B4E37] truncate w-full">
                          {isUnlocked ? t.common.unlocked : t.codex.mysteryHint}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Combat Combos */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309] mb-2">
                  {t.codex.combosSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-[#FFEDD5] border-2 border-[#EA580C] rounded-xl p-3">
                    <div className="font-black text-[#9A3412] mb-1">{t.combos.ignite}</div>
                    <p className="text-[#431407] font-medium">
                      {t.traps.TRAP_SLIME_PAD.name} + {t.traps.TRAP_FLAME_VENT.name}
                    </p>
                  </div>
                  <div className="bg-[#FEF3C7] border-2 border-[#D97706] rounded-xl p-3">
                    <div className="font-black text-[#92400E] mb-1">{t.combos.pinball}</div>
                    <p className="text-[#451A03] font-medium">
                      {t.traps.TRAP_SPRING.name} ➔ {t.traps.TRAP_SPIKE.name} / {t.traps.TRAP_SLIME_PAD.name}
                    </p>
                  </div>
                  <div className="bg-[#FFE4E6] border-2 border-[#E11D48] rounded-xl p-3">
                    <div className="font-black text-[#9F1239] mb-1">{t.combos.ambush}</div>
                    <p className="text-[#4C0519] font-medium">
                      {t.chests.CHEST_WOOD.name} / {t.chests.CHEST_MIMIC.name} + {t.monsters.MON_GOBLIN_ARCHER.name}
                    </p>
                  </div>
                </div>
              </section>

              {/* Secret Unlock Conditions Checklist */}
              <section>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309] mb-2">
                  {t.codex.unlocksSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(t.unlocks).map(([key, info]) => {
                    const isUnlocked = unlockedSet.has(key);
                    return (
                      <div
                        key={key}
                        className={`rounded-xl p-3 border-2 flex items-start gap-2.5 text-xs ${
                          isUnlocked
                            ? 'bg-[#DCFCE7] border-[#4ADE80]'
                            : 'bg-[#F2E2BF] border-[#C5A173]'
                        }`}
                      >
                        {isUnlocked ? (
                          <Unlock className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                        ) : (
                          <Lock className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-black text-[#3A2518] flex items-center gap-2">
                            <span>{isUnlocked ? info.title : t.codex.mysteryName}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-black ${
                                isUnlocked
                                  ? 'bg-[#16A34A] text-white'
                                  : 'bg-[#D6C3A0] text-[#5C412B]'
                              }`}
                            >
                              {isUnlocked ? t.common.unlocked : t.common.locked}
                            </span>
                          </div>
                          <div className="text-[#6B4E37] font-semibold mt-0.5">{info.condition}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {codexTab === 'save' && (
            <div className="space-y-4">
              {/* Preferences */}
              <section className="panel-iron rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#B45309]">
                  {t.codex.graphicsAudio}
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={toggleLocale}
                    className="btn-brass px-3 py-1.5 rounded-xl text-xs font-black"
                  >
                    {locale === 'zh-TW' ? '語言：繁體中文 (切換 EN)' : 'Language: English (Switch 繁中)'}
                  </button>
                  <button
                    onClick={toggleTiltShift}
                    className="pixel-card px-3 py-1.5 rounded-xl text-xs font-black"
                  >
                    {tiltShiftEnabled ? t.hud.tiltShiftOn : t.hud.tiltShiftOff}
                  </button>
                  <button
                    onClick={toggleSfxMuted}
                    className="pixel-card px-3 py-1.5 rounded-xl text-xs font-black"
                  >
                    {sfxMuted ? t.hud.soundOff : t.hud.soundOn}
                  </button>
                  <button
                    onClick={toggleBgm}
                    className="pixel-card px-3 py-1.5 rounded-xl text-xs font-black"
                  >
                    {bgmEnabled ? t.hud.bgmOn : t.hud.bgmOff}
                  </button>
                </div>
              </section>

              {/* Export / Import */}
              <section className="panel-iron rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyBase64}
                    className="btn-brass px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.codex.exportBase64}</span>
                  </button>
                  <button
                    onClick={handleDownloadJson}
                    className="pixel-card px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>{t.codex.downloadJson}</span>
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="pixel-card px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>{t.codex.uploadJson}</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={handleUploadFile}
                  />
                </div>

                <textarea
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder={t.codex.importPlaceholder}
                  rows={3}
                  className="w-full rounded-xl bg-[#FFFDF7] border-2 border-[#8B6342] p-2.5 text-xs font-pixel text-[#3A2518] focus:outline-none focus:border-[#D97706]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={handleImport}
                    disabled={!importInput.trim()}
                    className="btn-emerald px-3 py-1.5 rounded-xl disabled:opacity-40 text-xs font-black flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.codex.importBtn}</span>
                  </button>

                  <button
                    onClick={handleReset}
                    className="btn-crimson px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.codex.resetSave}</span>
                  </button>
                </div>

                {statusMsg && (
                  <p className="text-xs font-black text-[#B45309]">{statusMsg}</p>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
