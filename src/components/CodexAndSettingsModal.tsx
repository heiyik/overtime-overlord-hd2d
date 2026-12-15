import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { FrameVariant, spriteAtlas } from '../assets/spriteAtlas';
import { audioEngine, SfxId } from '../audio/audioEngine';
import { encodeSaveToBase64 } from '../engine/saveSystem';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

const SPRITE_SHOWCASE: Array<{ id: string; variant?: FrameVariant; label: string }> = [
  { id: 'tile_floor_stone', label: 'tile_floor_stone' },
  { id: 'tile_floor_carpet', label: 'tile_floor_carpet' },
  { id: 'tile_floor_swamp', label: 'tile_floor_swamp' },
  { id: 'tile_wall_brick', label: 'tile_wall_brick' },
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm">
      <div className="panel-brass rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between gap-2 bg-black/30">
          <h2 className="text-sm sm:text-base font-bold text-amber-100">{t.codex.title}</h2>
          <button
            id="btn-close-codex"
            onClick={() => setCodexOpen(false)}
            className="p-1.5 rounded-lg bg-black/40 hover:bg-white/10 text-stone-300"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-4 pt-3 flex flex-wrap gap-2 border-b border-white/10 pb-2.5">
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
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                codexTab === tabKey
                  ? 'btn-brass'
                  : 'bg-black/40 text-stone-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-5">
          {codexTab === 'atlas' && (
            <>
              <p className="text-xs text-stone-300 bg-black/30 border border-white/10 rounded-lg p-3">
                {t.codex.atlasDesc}
              </p>

              {/* Web Audio Soundboard */}
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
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
                      className="panel-iron hover:border-amber-400/60 px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition"
                    >
                      <span className="text-xs text-stone-200 truncate">
                        {t.sfxNames[item.key] ?? item.key}
                      </span>
                      <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    </button>
                  ))}
                </div>
              </section>

              {/* Procedural Sprite Atlas Grid */}
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                  {t.codex.spritesSection} ({SPRITE_SHOWCASE.length})
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2">
                  {SPRITE_SHOWCASE.map((sp) => (
                    <div
                      key={sp.label}
                      className="bg-black/45 border border-white/10 rounded-lg p-2 flex flex-col items-center gap-1"
                    >
                      <img
                        src={spriteAtlas.getThumbnailUrl(sp.id, sp.variant ?? 'idle0')}
                        alt={sp.label}
                        className="w-10 h-10 pixelated"
                      />
                      <span className="text-[10px] font-pixel text-stone-300 text-center break-all leading-tight">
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
              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                  {t.codex.combosSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-orange-950/35 border border-orange-500/40 rounded-lg p-3">
                    <div className="font-bold text-orange-300 mb-1">{t.combos.ignite}</div>
                    <p className="text-stone-300">
                      {t.traps.TRAP_SLIME_PAD.name} + {t.traps.TRAP_FLAME_VENT.name}
                    </p>
                  </div>
                  <div className="bg-amber-950/35 border border-amber-500/40 rounded-lg p-3">
                    <div className="font-bold text-amber-300 mb-1">{t.combos.pinball}</div>
                    <p className="text-stone-300">
                      {t.traps.TRAP_SPRING.name} ➔ {t.traps.TRAP_SPIKE.name} / {t.traps.TRAP_SLIME_PAD.name}
                    </p>
                  </div>
                  <div className="bg-rose-950/35 border border-rose-500/40 rounded-lg p-3">
                    <div className="font-bold text-rose-300 mb-1">{t.combos.ambush}</div>
                    <p className="text-stone-300">
                      {t.chests.CHEST_WOOD.name} / {t.chests.CHEST_MIMIC.name} + {t.monsters.MON_GOBLIN_ARCHER.name}
                    </p>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
                  {t.codex.unlocksSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(t.unlocks).map(([key, info]) => {
                    const isUnlocked = unlockedSet.has(key);
                    return (
                      <div
                        key={key}
                        className={`rounded-lg p-3 border flex items-start gap-2.5 text-xs ${
                          isUnlocked
                            ? 'bg-emerald-950/30 border-emerald-500/40'
                            : 'bg-black/45 border-white/10 opacity-80'
                        }`}
                      >
                        {isUnlocked ? (
                          <Unlock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-bold text-white flex items-center gap-2">
                            <span>{info.title}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded ${
                                isUnlocked
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-white/10 text-stone-400'
                              }`}
                            >
                              {isUnlocked ? t.common.unlocked : t.common.locked}
                            </span>
                          </div>
                          <div className="text-stone-300 mt-0.5">{info.condition}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {codexTab === 'save' && (
            <div className="space-y-5">
              {/* Preferences */}
              <section className="bg-black/35 border border-white/10 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  {t.codex.graphicsAudio}
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={toggleLocale}
                    className="panel-iron px-3 py-1.5 rounded-lg text-xs font-bold text-amber-200"
                  >
                    {locale === 'zh-TW' ? '語言：繁體中文 (切換 EN)' : 'Language: English (Switch 繁中)'}
                  </button>
                  <button
                    onClick={toggleTiltShift}
                    className="panel-iron px-3 py-1.5 rounded-lg text-xs font-bold text-sky-200"
                  >
                    {tiltShiftEnabled ? t.hud.tiltShiftOn : t.hud.tiltShiftOff}
                  </button>
                  <button
                    onClick={toggleSfxMuted}
                    className="panel-iron px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-200"
                  >
                    {sfxMuted ? t.hud.soundOff : t.hud.soundOn}
                  </button>
                  <button
                    onClick={toggleBgm}
                    className="panel-iron px-3 py-1.5 rounded-lg text-xs font-bold text-amber-200"
                  >
                    {bgmEnabled ? t.hud.bgmOn : t.hud.bgmOff}
                  </button>
                </div>
              </section>

              {/* Export / Import */}
              <section className="bg-black/35 border border-white/10 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleCopyBase64}
                    className="btn-brass px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.codex.exportBase64}</span>
                  </button>
                  <button
                    onClick={handleDownloadJson}
                    className="panel-iron hover:border-amber-400/50 px-3 py-2 rounded-lg text-xs font-bold text-stone-100 flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-300" />
                    <span>{t.codex.downloadJson}</span>
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="panel-iron hover:border-amber-400/50 px-3 py-2 rounded-lg text-xs font-bold text-stone-100 flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-300" />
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
                  className="w-full rounded-lg bg-black/60 border border-white/15 p-2.5 text-xs font-pixel text-stone-200 focus:outline-none focus:border-amber-400"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={handleImport}
                    disabled={!importInput.trim()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.codex.importBtn}</span>
                  </button>

                  <button
                    onClick={handleReset}
                    className="px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 border border-rose-500/40 text-rose-100 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.codex.resetSave}</span>
                  </button>
                </div>

                {statusMsg && (
                  <p className="text-xs font-semibold text-amber-300">{statusMsg}</p>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
