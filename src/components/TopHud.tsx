import React from 'react';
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
  };

  const phaseBadge =
    phase === 'BUILD_PHASE'
      ? t.hud.buildPhase
      : phase === 'INVASION_PHASE'
        ? t.hud.invasionPhase
        : t.hud.rewardPhase;

  return (
    <header className="fixed top-2 left-2 right-2 z-20 pointer-events-none flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Day, Core HP, Mana Gold */}
        <div className="pointer-events-auto panel-brass rounded-xl px-3 py-1.5 flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
              {phaseBadge}
            </span>
            <span className="font-pixel font-bold text-sm sm:text-base text-white">
              {t.common.day} {day} / {maxDays}
            </span>
          </div>

          {/* Core HP */}
          <div className="flex items-center gap-2 min-w-[140px]">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-500/40 shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between text-[10px] leading-none mb-1 text-stone-300">
                <span>{t.hud.coreHp}</span>
                <span className="font-pixel text-rose-200">
                  {Math.ceil(coreHp)}/{maxCoreHp}
                </span>
              </div>
              <div className="h-2 bg-black/60 rounded-full overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-200"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Mana Gold */}
          <div className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
            <Coins className="w-4 h-4 text-amber-300" />
            <span className="font-pixel font-bold text-sm text-amber-200">{gold}</span>
          </div>

          {/* Invasion Wave Progress */}
          {phase === 'INVASION_PHASE' && totalWave > 0 && (
            <div className="flex items-center gap-1.5 text-xs bg-rose-950/60 border border-rose-500/40 px-2.5 py-1 rounded-lg">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-stone-200">
                {t.hud.waveRemaining}:{' '}
                <strong className="font-pixel text-amber-200">
                  {remainingWave}/{totalWave}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Right: Speed, Audio/Tilt, Lang, Codex, Fullscreen */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {phase === 'INVASION_PHASE' && (
            <div className="panel-iron rounded-xl p-1 flex items-center gap-1">
              <button
                onClick={() => setSpeed(0)}
                className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                  speed === 0
                    ? 'bg-amber-500 text-black'
                    : 'text-stone-300 hover:bg-white/10'
                }`}
                title={t.hud.pause}
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.hud.pause}</span>
              </button>
              <button
                onClick={() => setSpeed(1)}
                className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                  speed === 1
                    ? 'bg-emerald-500 text-black'
                    : 'text-stone-300 hover:bg-white/10'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t.hud.speed1x}</span>
              </button>
              <button
                onClick={() => setSpeed(2)}
                className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                  speed === 2
                    ? 'bg-orange-400 text-black'
                    : 'text-stone-300 hover:bg-white/10'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>{t.hud.speed2x}</span>
              </button>
            </div>
          )}

          <div className="panel-iron rounded-xl p-1 flex items-center gap-1">
            <button
              id="hud-lang-toggle"
              onClick={toggleLocale}
              className="px-2 py-1 rounded-lg text-xs font-bold text-amber-200 hover:bg-white/10 flex items-center gap-1"
              title="Switch Language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.hud.langToggle}</span>
            </button>

            <button
              onClick={toggleSfxMuted}
              className="px-2 py-1 rounded-lg text-xs text-stone-200 hover:bg-white/10"
              title={sfxMuted ? t.hud.soundOff : t.hud.soundOn}
            >
              {sfxMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
              )}
            </button>

            <button
              onClick={toggleBgm}
              className={`px-2 py-1 rounded-lg text-xs flex items-center gap-1 ${
                bgmEnabled ? 'text-amber-300 bg-white/10' : 'text-stone-400 hover:bg-white/10'
              }`}
              title={bgmEnabled ? t.hud.bgmOn : t.hud.bgmOff}
            >
              <Music className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={toggleTiltShift}
              className={`px-2 py-1 rounded-lg text-xs hidden md:flex items-center gap-1 ${
                tiltShiftEnabled ? 'text-sky-300 bg-white/10' : 'text-stone-400 hover:bg-white/10'
              }`}
              title={tiltShiftEnabled ? t.hud.tiltShiftOn : t.hud.tiltShiftOff}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tiltShiftEnabled ? t.hud.tiltShiftOn : t.hud.tiltShiftOff}</span>
            </button>

            <button
              id="hud-codex-btn"
              onClick={() => setCodexOpen(true)}
              className="px-2 py-1 rounded-lg text-xs text-stone-200 hover:bg-white/10 flex items-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">{t.hud.codexBtn}</span>
            </button>

            <button
              onClick={toggleFullscreen}
              className="px-2 py-1 rounded-lg text-xs text-stone-200 hover:bg-white/10 hidden sm:flex"
              title={t.hud.fullscreenBtn}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={returnToMainMenu}
              className="px-2 py-1 rounded-lg text-xs text-stone-300 hover:bg-white/10"
              title={t.endRun.backToMenu}
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Overlord Active Skills Bar during Invasion */}
      {phase === 'INVASION_PHASE' && (
        <div className="flex justify-center">
          <div className="pointer-events-auto panel-iron rounded-xl px-2.5 py-1.5 flex items-center gap-2">
            <span className="text-[11px] font-semibold text-amber-200/90 hidden sm:inline">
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
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
                    isTargeting
                      ? 'bg-amber-400 text-black border-amber-200 animate-pulse'
                      : cd > 0
                        ? 'bg-black/40 text-stone-500 border-white/10 cursor-not-allowed'
                        : 'bg-slate-800/80 text-amber-100 border-amber-500/40 hover:border-amber-300'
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
    </header>
  );
};
