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
  RotateCw,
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
  const squadMorale = useGameStore((s) => s.squadMorale);
  const adventurers = useGameStore((s) => s.adventurers);
  const skillCooldowns = useGameStore((s) => s.skillCooldowns);
  const selection = useGameStore((s) => s.selection);
  const tiltShiftEnabled = useGameStore((s) => s.tiltShiftEnabled);
  const sfxMuted = useGameStore((s) => s.sfxMuted);
  const bgmEnabled = useGameStore((s) => s.bgmEnabled);

  const toggleLocale = useGameStore((s) => s.toggleLocale);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const activateSkill = useGameStore((s) => s.activateSkill);
  const rotateCamera = useGameStore((s) => s.rotateCamera);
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

  const headerRightClass = phase === 'BUILD_PHASE' ? 'right-2 lg:right-[312px]' : 'right-2';

  return (
    <>
      <header
        className={`fixed top-1.5 left-1.5 ${headerRightClass} z-20 pointer-events-none flex items-center justify-between gap-1`}
      >
        {/* Kairosoft Compact Single-Line Top Bar (44px-48px) */}
        <div className="pointer-events-auto panel-brass rounded-xl w-full px-2 sm:px-3 py-1 flex items-center justify-between gap-1.5 sm:gap-2.5 min-h-[44px] max-h-[50px]">
          {/* Left Status Group */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 overflow-x-auto">
            <span
              className={`whitespace-nowrap shrink-0 text-[11px] font-black px-1.5 sm:px-2 py-0.5 rounded-lg border-2 ${
                phase === 'INVASION_PHASE'
                  ? 'bg-[#FFE4E6] text-[#BE123C] border-[#FB7185]'
                  : 'bg-[#DCFCE7] text-[#166534] border-[#4ADE80]'
              }`}
            >
              <span className="sm:hidden">{phaseShort}</span>
              <span className="hidden sm:inline">{phaseFull}</span>
            </span>

            <span className="whitespace-nowrap shrink-0 font-pixel font-black text-xs sm:text-sm text-[#3A2518]">
              <span className="sm:hidden">
                D{day}/{maxDays}
              </span>
              <span className="hidden sm:inline">
                {t.common.day} {day}/{maxDays}
              </span>
            </span>

            {/* Compact Core HP */}
            <div className="flex items-center gap-1 shrink-0">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E11D48] fill-[#FB7185] shrink-0" />
              <div className="w-12 sm:w-20">
                <div className="text-[10px] font-pixel font-black leading-none mb-0.5 text-[#9F1239] whitespace-nowrap">
                  {Math.ceil(coreHp)}/{maxCoreHp}
                </div>
                <div className="h-1.5 bg-[#EFE0C1] rounded-full overflow-hidden border border-[#4A3222]">
                  <div
                    className="h-full bg-gradient-to-r from-[#E11D48] to-[#FB7185] transition-all duration-200"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Compact Gold */}
            <div className="shrink-0 flex items-center gap-1 bg-[#FEF3C7] px-1.5 sm:px-2 py-0.5 rounded-lg border border-[#D97706]">
              <Coins className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
              <span className="font-pixel font-black text-xs sm:text-sm text-[#92400E] whitespace-nowrap">
                {gold}
              </span>
            </div>

            {/* Invasion Wave Counter + Squad Morale Pill */}
            {phase === 'INVASION_PHASE' && totalWave > 0 && (
              <>
                <div className="shrink-0 flex items-center gap-1 bg-[#FFE4E6] border border-[#FB7185] px-1.5 py-0.5 rounded-lg text-[11px] whitespace-nowrap">
                  <Flame className="w-3 h-3 text-[#EA580C] shrink-0" />
                  <span className="font-pixel font-black text-[#BE123C]">
                    {remainingWave}/{totalWave}
                  </span>
                </div>

                <div
                  id="hud-morale-pill"
                  className={`shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[10px] sm:text-[11px] whitespace-nowrap ${
                    squadMorale >= 75
                      ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D]'
                      : squadMorale <= 30
                        ? 'bg-[#FFE4E6] border-[#FB7185] text-[#BE123C]'
                        : 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]'
                  }`}
                  title={`${t.squad.morale}: ${squadMorale}/100`}
                >
                  <span className="font-black">{t.squad.morale}</span>
                  <div className="hidden sm:block w-8 h-1.5 bg-white/70 rounded-full overflow-hidden border border-[#4A3222]/40">
                    <div
                      className={`h-full transition-all duration-200 ${
                        squadMorale >= 75
                          ? 'bg-[#16A34A]'
                          : squadMorale <= 30
                            ? 'bg-[#E11D48]'
                            : 'bg-[#D97706]'
                      }`}
                      style={{ width: `${squadMorale}%` }}
                    />
                  </div>
                  <span className="font-pixel font-black">{squadMorale}</span>
                </div>
              </>
            )}
          </div>

          {/* Right Controls: Speed + 4-Way Camera Rotate + Settings */}
          <div className="flex items-center gap-1 shrink-0 relative" ref={menuRef}>
            {phase === 'INVASION_PHASE' && (
              <div className="flex items-center gap-0.5 bg-[#F2E2BF] rounded-lg border-2 border-[#6E4A30] p-0.5">
                <button
                  onClick={() => setSpeed(0)}
                  className={`p-1 rounded text-xs font-black whitespace-nowrap transition ${
                    speed === 0
                      ? 'bg-[#FFE27A] text-[#3A2518] border border-[#4A3222]'
                      : 'text-[#6B4E37] hover:bg-[#FFFDF7]'
                  }`}
                  title={t.hud.pause}
                  aria-label={t.hud.pause}
                >
                  <Pause className="w-3 h-3" />
                </button>
                <button
                  onClick={() => setSpeed(1)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-pixel font-black whitespace-nowrap transition flex items-center gap-0.5 ${
                    speed === 1
                      ? 'bg-[#74D680] text-[#14532D] border border-[#166534]'
                      : 'text-[#6B4E37] hover:bg-[#FFFDF7]'
                  }`}
                >
                  <Play className="w-2.5 h-2.5" />
                  <span>{t.hud.speed1x}</span>
                </button>
                <button
                  onClick={() => setSpeed(2)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-pixel font-black whitespace-nowrap transition flex items-center gap-0.5 ${
                    speed === 2
                      ? 'bg-[#FDBA74] text-[#7C2D12] border border-[#C2410C]'
                      : 'text-[#6B4E37] hover:bg-[#FFFDF7]'
                  }`}
                >
                  <FastForward className="w-2.5 h-2.5" />
                  <span>{t.hud.speed2x}</span>
                </button>
              </div>
            )}

            <button
              id="btn-rotate-camera"
              onClick={() => rotateCamera(1)}
              className="btn-brass px-2 py-1 rounded-lg text-xs font-black whitespace-nowrap flex items-center gap-1"
              title={t.hud.rotateCamBtn}
              aria-label={t.hud.rotateCamBtn}
            >
              <RotateCw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">{t.hud.rotateCamBtn}</span>
            </button>

            <button
              id="hud-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              className={`px-2 py-1 rounded-lg border-2 text-xs font-black whitespace-nowrap flex items-center gap-1 transition ${
                menuOpen
                  ? 'btn-crimson'
                  : 'bg-[#FFFDF7] border-[#4A3222] text-[#3A2518] hover:bg-[#FFE9A8]'
              }`}
              title={t.hud.settingsMenuTitle}
              aria-label={t.hud.settingsMenuTitle}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.hud.menuBtn}</span>
            </button>

            {/* Collapsed System Menu Dropdown */}
            {menuOpen && (
              <div className="absolute top-full right-0 mt-2 w-56 panel-brass rounded-xl p-2 flex flex-col gap-1 z-40">
                <div className="px-2 py-1 text-[11px] font-black uppercase tracking-wider text-[#B45309] border-b border-[#C5A173] mb-0.5">
                  {t.hud.settingsMenuTitle}
                </div>

                <button
                  id="hud-lang-toggle"
                  onClick={toggleLocale}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-bold text-[#3A2518] hover:bg-[#FFE9A8]/60 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-[#B45309]" />
                    <span>{locale === 'zh-TW' ? '語言 / Language' : 'Language / 語言'}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FFE27A] border border-[#4A3222] text-[10px] font-black">
                    {t.hud.langToggle}
                  </span>
                </button>

                <button
                  onClick={toggleSfxMuted}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-bold text-[#3A2518] hover:bg-[#FFE9A8]/60 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    {sfxMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#E11D48]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#16A34A]" />
                    )}
                    <span>{sfxMuted ? t.hud.soundOff : t.hud.soundOn}</span>
                  </span>
                </button>

                <button
                  onClick={toggleBgm}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-bold text-[#3A2518] hover:bg-[#FFE9A8]/60 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    <Music className={`w-3.5 h-3.5 ${bgmEnabled ? 'text-[#D97706]' : 'text-[#A18873]'}`} />
                    <span>{bgmEnabled ? t.hud.bgmOn : t.hud.bgmOff}</span>
                  </span>
                </button>

                <button
                  onClick={toggleTiltShift}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-bold text-[#3A2518] hover:bg-[#FFE9A8]/60 flex items-center justify-between whitespace-nowrap"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className={`w-3.5 h-3.5 ${tiltShiftEnabled ? 'text-[#0284C7]' : 'text-[#A18873]'}`} />
                    <span>{tiltShiftEnabled ? t.hud.tiltShiftOn : t.hud.tiltShiftOff}</span>
                  </span>
                </button>

                <button
                  id="hud-codex-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    setCodexOpen(true);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-bold text-[#3A2518] hover:bg-[#FFE9A8]/60 flex items-center gap-2 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>{t.hud.codexBtn}</span>
                </button>

                <button
                  onClick={toggleFullscreen}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-bold text-[#3A2518] hover:bg-[#FFE9A8]/60 flex items-center gap-2 whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#6B4E37]" />
                  <span>{t.hud.fullscreenBtn}</span>
                </button>

                <div className="border-t border-[#C5A173] my-0.5" />

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    returnToMainMenu();
                  }}
                  className="w-full px-2.5 py-2 rounded-lg text-xs font-black text-[#BE123C] hover:bg-[#FFE4E6] flex items-center gap-2 whitespace-nowrap"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{t.endRun.backToMenu}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Bottom Thumb-Zone Overlord Active Skills Bar during Invasion */}
      {phase === 'INVASION_PHASE' && (
        <div className="fixed bottom-2.5 left-2 right-2 z-20 pointer-events-none flex justify-center">
          <div className="pointer-events-auto panel-brass rounded-2xl px-2.5 py-1.5 flex items-center gap-1.5 sm:gap-2 overflow-x-auto max-w-full">
            <span className="text-[11px] font-black text-[#B45309] hidden sm:inline whitespace-nowrap">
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
                  className={`px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap shrink-0 transition flex items-center gap-1.5 ${
                    isTargeting
                      ? 'btn-crimson animate-pulse'
                      : cd > 0
                        ? 'bg-[#EFE0C1] text-[#A18873] border-2 border-[#C5A173] cursor-not-allowed'
                        : 'pixel-card'
                  }`}
                >
                  <span>{t.skills[sk.id].name}</span>
                  {cd > 0 && (
                    <span className="font-pixel text-[11px] text-[#B45309]">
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
