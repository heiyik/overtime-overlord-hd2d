import React from 'react';
import { BookOpen, Globe, Play, Save, Shield, Trophy } from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

export const MainMenu: React.FC = () => {
  const locale = useGameStore((s) => s.locale);
  const toggleLocale = useGameStore((s) => s.toggleLocale);
  const startNewRun = useGameStore((s) => s.startNewRun);
  const setCodexOpen = useGameStore((s) => s.setCodexOpen);
  const saveData = useGameStore((s) => s.saveData);
  const t = getTranslations(locale);

  const overlordIcon = spriteAtlas.getThumbnailUrl('obj_overlord');
  const coreIcon = spriteAtlas.getThumbnailUrl('obj_demon_core');
  const slimeIcon = spriteAtlas.getThumbnailUrl('mon_slime');
  const sylvieIcon = spriteAtlas.getThumbnailUrl('hero_sylvie');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-gradient-to-b from-[#0E0B18]/75 via-[#120F1E]/55 to-[#0D0A16]/85 backdrop-blur-[2px]">
      {/* Language toggle top-right */}
      <button
        id="menu-lang-toggle"
        onClick={toggleLocale}
        className="fixed top-4 right-4 panel-iron px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:border-amber-400/60 transition"
      >
        <Globe className="w-3.5 h-3.5" />
        <span>{locale === 'zh-TW' ? '繁中 / EN' : 'EN / 繁中'}</span>
      </button>

      <div className="panel-brass rounded-2xl max-w-xl w-full p-6 sm:p-8 text-center relative overflow-hidden">
        {/* Pixel Mascot Header */}
        <div className="flex items-center justify-center gap-4 mb-4">
          <img
            src={slimeIcon}
            alt="Slime"
            className="w-11 h-11 pixelated drop-shadow"
          />
          <img
            src={overlordIcon}
            alt="Overlord"
            className="w-14 h-14 pixelated drop-shadow-lg"
          />
          <img
            src={coreIcon}
            alt="Demon Core"
            className="w-14 h-14 pixelated drop-shadow-lg"
          />
          <img
            src={sylvieIcon}
            alt="Sylvie"
            className="w-11 h-11 pixelated drop-shadow"
          />
        </div>

        <p className="text-[11px] font-pixel tracking-[0.22em] text-amber-300/80 uppercase mb-1">
          {t.meta.gameSubtitle}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-amber-50 tracking-wide mb-2">
          {t.meta.gameTitle}
        </h1>
        <p className="text-sm text-stone-300 mb-6">{t.meta.tagline}</p>

        {/* Primary CTA */}
        <div className="flex flex-col gap-3 max-w-sm mx-auto mb-6">
          <button
            id="btn-start-run"
            onClick={startNewRun}
            className="btn-crimson py-3.5 px-6 rounded-xl font-bold text-base flex items-center justify-center gap-2.5 tracking-wide transition"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{t.menu.startNewRun}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              id="btn-open-codex"
              onClick={() => setCodexOpen(true, 'atlas')}
              className="panel-iron hover:border-amber-400/50 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-medium text-stone-200 flex items-center justify-center gap-1.5 transition"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span>{t.menu.codexAndAssets}</span>
            </button>
            <button
              id="btn-open-save"
              onClick={() => setCodexOpen(true, 'save')}
              className="panel-iron hover:border-amber-400/50 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-medium text-stone-200 flex items-center justify-center gap-1.5 transition"
            >
              <Save className="w-4 h-4 text-sky-300" />
              <span>{t.menu.saveSettings}</span>
            </button>
          </div>
        </div>

        {/* Lifetime Stats Strip */}
        <div className="grid grid-cols-3 gap-2 mb-5 text-xs">
          <div className="bg-black/30 border border-white/10 rounded-lg py-2 px-2">
            <div className="text-stone-400 flex items-center justify-center gap-1 mb-0.5">
              <Shield className="w-3 h-3 text-amber-400" />
              <span>{t.menu.bestDayLabel}</span>
            </div>
            <div className="font-pixel font-bold text-sm text-amber-200">
              {saveData.stats.bestDay} / 15
            </div>
          </div>
          <div className="bg-black/30 border border-white/10 rounded-lg py-2 px-2">
            <div className="text-stone-400 mb-0.5">{t.menu.totalRunsLabel}</div>
            <div className="font-pixel font-bold text-sm text-stone-100">
              {saveData.stats.totalRuns}
            </div>
          </div>
          <div className="bg-black/30 border border-white/10 rounded-lg py-2 px-2">
            <div className="text-stone-400 flex items-center justify-center gap-1 mb-0.5">
              <Trophy className="w-3 h-3 text-emerald-400" />
              <span>{t.menu.victoriesLabel}</span>
            </div>
            <div className="font-pixel font-bold text-sm text-emerald-300">
              {saveData.stats.victories}
            </div>
          </div>
        </div>

        {/* Controls Footer */}
        <div className="text-[11px] text-stone-400 bg-black/35 rounded-lg p-3 border border-white/5 text-left space-y-1">
          <div className="font-semibold text-amber-200/90">{t.menu.controlsTitle}</div>
          <div>{t.menu.controlsPc}</div>
          <div>{t.menu.controlsMobile}</div>
        </div>
      </div>
    </div>
  );
};
