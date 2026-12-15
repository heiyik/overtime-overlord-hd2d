import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  FastForward,
  Flame,
  Globe,
  Heart,
  Home,
  Maximize2,
  Music,
  Pause,
  Play,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { OVERLORD_SKILLS } from '../data/relics';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

export const TopHud: React.FC = () => {
  const locale = useGameStore((s) => s.locale);
  const phase = useGameStore((s) => s.phase);
  const day = useGameStore((s) => s.day);
  const maxDays = useGameStore((s) => s.maxDays);
  const gold = useGameStore((s) => s.gold);
  const coreHp = useGameStore((s) => s.coreHp);
  const maxCoreHp = useGameStore((s) => s.maxCoreHp);
  const speed = useGameStore((s) => s.speed);
  const adventurers = useGameStore((s) => s.adventurers);
  const skillCooldowns = useGameStore((s) => s.skillCooldowns);
  const selection = useGameStore((s) => s.selection);
  const tiltShiftEnabled = useGameStore((s) => s.tiltShiftEnabled);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const bgmEnabled = useGameStore((s) => s.bgmEnabled);

  const toggleLocale = useGameStore((s) => s.toggleLocale);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const activateSkill = useGameStore((s) => s.activateSkill);
  const setCodexOpen = useGameStore((s) => s.setCodexOpen);
  const toggleTiltShift = useGameStore((s) => s.toggleTiltShift);
  const toggleSfxMuted = useGameStore((s) => s.toggleSfxMuted);
  const toggleBgm = useGameStore((s) => s.toggleBgm);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('touchstart', handleOutside);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('touchstart', handleOutside);
    };
  }, [menuOpen]);

  const t = getTranslations(locale);
  const hpPct = Math.max(0, Math.min(100, (coreHp / Math.max(1, maxCoreHp)) * 100));
  const totalWave = adventurers.length;
  const remainingWave = adventurers.filter((a) => a.hp > 0 && !a.fled).length;

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
    setMenuOpen(false);
  };

  const phaseShort =
    phase === 'BUILD_PHASE'
      ? t.hud.phaseBuildShort
      : phase === 'INVASION_PHASE'
        ? t.hud.phaseInvasionShort
        : t.hud.phaseRewardShort;

  const phaseFull =
    phase === 'BUILD_PHASE'
      ? t.hud.buildPhase
      : phase === 'INVASION_PHASE'
        ? t.hud.invasionPhase
        : t.hud.rewardPhase;

  const headerRightClass = phase === 'BUILD_PHASE' ? 'right-2 lg:right-[334px]' : 'right-2';

  return (
    <>
      <header
        className={`fixed top-2 left-2 ${headerRightClass} z-20 pointer-events-none flex items-center justify-between gap-1.5`}
      >
        {/* Single Compact Top Bar (~52px) */}
        <div className="pointer-events-auto panel-brass rounded-lg w-full px-2 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 sm:gap-3 min-h-[48px]">
          {/* Left Status Group */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <span
              className={`whitespace-nowrap shrink-0 text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded border ${
                phase === 'INVASION_PHASE'
                  ? 'bg-rose-600/30 text-rose-200 border-rose-400/50'
                  : 'bg-amber-500/20 text-amber-200 border-amber-400/45'
              }`}
            >
              <span className="sm:hidden">{phaseShort}</span>
              <span className="hidden sm:inline">{phaseFull}</span>
            </span>

            <span className="whitespace-nowrap shrink-0 font-pixel font-bold text-xs sm:text-sm text-white">
              <span className="sm:hidden">
                D{day}/{maxDays}
              </span>
              <span className="hidden sm:inline">
                {t.common.day} {day}/{maxDays}
              </span>
            </span>

            {/* Compact Core HP */}
            <div className="flex items-center gap-1.5 shrink-0">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400 fill-rose-500/45 shrink-0" />
              <div className="w-14 sm:w-24">
                <div className="flex items-center justify-between text-[10px] font-pixel leading-none mb-0.5 text-rose-200">
                  <span className="whitespace-nowrap">
                    {Math.ceil(coreHp)}/{maxCoreHp}
                  </span>
                </div>
                <div className="h-1.5 bg-black/70 rounded-sm overflow-hidden border border-white/15">
                  <div
                    className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-200"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Compact Gold */}
            <div className="shrink-0 flex items-center gap-1 bg-black/45 px-2 py-0.5 rounded border border-amber-500/40">
              <Coins className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-pixel font-bold text-xs sm:text-sm text-amber-200 whitespace-nowrap">
                {gold}
              </span>
            </div>

            {/* Invasion Wave Counter */}
            {phase === 'INVASION_PHASE' && totalWave > 0 && (
              <div className="shrink-0 flex items-center gap-1 bg-rose-950/70 border border-rose-400/45 px-1.5 sm:px-2 py-0.5 rounded text-[11px] whitespace-nowrap">
                <Flame className="w-3 h-3 text-orange-400 shrink-0" />
                <span className="font-pixel font-bold text-amber-200">
                  {remainingWave}/{totalWave}
                </span>
              </div>
            )}
          </div>

          {/* Right Controls: Speed (during Invasion) + Single Settings Menu Button */}
          <div className="flex items-center gap-1 shrink-0 relative" ref={menuRef}>
            {phase === 'INVASION_PHASE' && (
              <div className="flex items-center gap-0.5 bg-black/45 rounded border border-white/15 p-0.5">
                <button
                  onClick={() => setSpeed(0)}
                  className={`p-1 sm:px-1.5 rounded text-xs font-bold whitespace-nowrap transition ${
                    speed === 0
                      ? 'bg-amber-400 text-black'
                      : 'text-stone-300 hover:bg-white/10'
                  }`}
                  title={t.hud.pause}
                  aria-label={t.hud.pause}
                >
                  <Pause className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setSpeed(1)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-pixel font-bold whitespace-nowrap transition flex items-center gap-0.5 ${
                    speed === 1
                      ? 'bg-emerald-400 text-black'
                      : 'text-stone-300 hover:bg-white/10'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>{t.hud.speed1x}</span>
                </button>
                <button
                  onClick={() => setSpeed(2)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-pixel font-bold whitespace-nowrap transition flex items-center gap-0.5 ${
                    speed === 2
                      ? 'bg-orange-400 text-black'
                      : 'text-stone-300 hover:bg-white/10'
                  }`}
                >
                  <FastForward className="w-3 h-3" />
                  <span>{t.hud.speed2x}</span>
                </button>
              </div>
            )}

            <button
              id="hud-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              className={`px-2 py-1 rounded border text-xs font-bold whitespace-nowrap flex items-center gap-1 transition ${
                menuOpen
                  ? 'btn-brass'
                  : 'bg-black/45 border-amber-500/35 text-amber-100 hover:border-amber-400/70'
              }`}
              title={t.hud.settingsMenuTitle}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.hud.menuBtn}</span>
            </button>

            {/* Collapsed System Menu Dropdown */}
            {menuOpen && (
              <div className="absolute top-full right-0 mt-2 w-56 panel-brass rounded-xl p-2 flex flex-col gap-1 z-40">
                <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300/80 border-b border-white/10 mb-0.5">
                  {t.hud.settingsMenuTitle}
                </div>

                <button
                  id="hud-lang-toggle"
                  onClick={toggleLocale}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-amber-200 hover:bg-white/10 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{locale === 'zh-TW' ? '語言 / Language' : 'Language / 語言'}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px]">
                    {t.hud.langToggle}
                  </span>
                </button>

                <button
                  onClick={toggleSfxMuted}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-stone-100 hover:bg-white/10 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    {sfxMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                    )}
                    <span>{sfxMuted ? t.hud.soundOff : t.hud.soundOn}</span>
                  </span>
                </button>

                <button
                  onClick={toggleBgm}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-stone-100 hover:bg-white/10 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    <Music className={`w-3.5 h-3.5 ${bgmEnabled ? 'text-amber-300' : 'text-stone-400'}`} />
                    <span>{bgmEnabled ? t.hud.bgmOn : t.hud.bgmOff}</span>
                  </span>
                </button>

                <button
                  onClick={toggleTiltShift}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-stone-100 hover:bg-white/10 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className={`w-3.5 h-3.5 ${tiltShiftEnabled ? 'text-sky-300' : 'text-stone-400'}`} />
                    <span>{tiltShiftEnabled ? t.hud.tiltShiftOn : t.hud.tiltShiftOff}</span>
                  </span>
                </button>

                <button
                  id="hud-codex-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setCodexOpen(true);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-amber-100 hover:bg-white/10 flex items-center gap-2 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                  <span>{t.hud.codexBtn}</span>
                </button>

                <button
                  onClick={toggleFullscreen}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-stone-100 hover:bg-white/10 flex items-center gap-2 whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-stone-300" />
                  <span>{t.hud.fullscreenBtn}</span>
                </button>

                <div className="border-t border-white/10 my-0.5" />

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    returnToMainMenu();
                  }}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-rose-200 hover:bg-rose-500/15 flex items-center gap-2 whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5 text-rose-300" />
                  <span>{t.endRun.backToMenu}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Bottom Thumb-Zone Overlord Active Skills Bar during Invasion */}
      {phase === 'INVASION_PHASE' && (
        <div className="fixed bottom-3 left-2 right-2 z-20 pointer-events-none flex justify-center">
          <div className="pointer-events-auto panel-brass rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 sm:gap-2 overflow-x-auto max-w-full">
            <span className="text-[11px] font-bold text-amber-200/90 hidden sm:inline whitespace-nowrap">
              {t.hud.overlordSkills}:
            </span>
            {OVERLORD_SKILLS.map((sk) => {
              const cd = skillCooldowns[sk.id];
              const isTargeting =
                selection?.category === 'skill' && selection.id === sk.id;
              return (
                <button
                  key={sk.id}
                  onClick={() => activateSkill(sk.id)}
                  disabled={cd > 0}
                  title={t.skills[sk.id].desc}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 transition flex items-center gap-1.5 ${
                    isTargeting
                      ? 'bg-amber-400 text-black border-amber-200 animate-pulse'
                      : cd > 0
                        ? 'bg-black/50 text-stone-500 border-white/10 cursor-not-allowed'
                        : 'pixel-card text-amber-100 hover:border-amber-300'
                  }`}
                >
                  <span>{t.skills[sk.id].name}</span>
                  {cd > 0 && (
                    <span className="font-pixel text-[11px] text-amber-400">
                      {Math.ceil(cd)}s
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
