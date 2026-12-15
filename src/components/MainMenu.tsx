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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-gradient-to-b from-[#9BD4E8]/45 via-[#FFF9EC]/20 to-[#73B662]/45 backdrop-blur-[1px]">
      {/* Language toggle top-right */}
      <button
        id="menu-lang-toggle"
        onClick={toggleLocale}
        className="fixed top-4 right-4 btn-brass px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-black whitespace-nowrap"
      >
        <Globe className="w-3.5 h-3.5" />
        <span>{locale === 'zh-TW' ? '繁中 / EN' : 'EN / 繁中'}</span>
      </button>

      <div className="panel-brass rounded-2xl max-w-xl w-full p-5 sm:p-8 text-center relative overflow-hidden">
        {/* Cute Kairosoft Pixel Mascot Row */}
        <div className="flex items-center justify-center gap-4 mb-3">
          <img
            src={slimeIcon}
            alt="Slime"
            className="w-11 h-11 pixelated drop-shadow"
          />
          <img
            src={overlordIcon}
            alt="Overlord"
            className="w-14 h-14 pixelated drop-shadow"
          />
          <img
            src={coreIcon}
            alt="Demon Core"
            className="w-14 h-14 pixelated drop-shadow"
          />
          <img
            src={sylvieIcon}
            alt="Sylvie"
            className="w-11 h-11 pixelated drop-shadow"
          />
        </div>

        <p className="text-[11px] font-pixel font-extrabold tracking-[0.2em] text-[#B45309] uppercase mb-1">
          {t.meta.gameSubtitle}
        </p>
        <h1 className="text-2xl sm:text-3xl font-black text-[#3A2518] tracking-wide mb-1.5">
          {t.meta.gameTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[#6B4E37] font-semibold mb-5">{t.meta.tagline}</p>

        {/* Primary CTA */}
        <div className="flex flex-col gap-2.5 max-w-sm mx-auto mb-5">
          <button
            id="btn-start-run"
            onClick={startNewRun}
            className="btn-crimson py-3 px-6 rounded-xl font-black text-base flex items-center justify-center gap-2.5 tracking-wide whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{t.menu.startNewRun}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              id="btn-open-codex"
              onClick={() => setCodexOpen(true, 'unlocks')}
              className="btn-brass py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#78350F]" />
              <span>{t.menu.codexAndAssets}</span>
            </button>
            <button
              id="btn-open-save"
              onClick={() => setCodexOpen(true, 'save')}
              className="panel-iron hover:border-[#4A3222] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black text-[#3A2518] flex items-center justify-center gap-1.5 whitespace-nowrap transition"
            >
              <Save className="w-4 h-4 text-[#0369A1]" />
              <span>{t.menu.saveSettings}</span>
            </button>
          </div>
        </div>

        {/* Lifetime Stats Strip */}
        <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
          <div className="panel-iron rounded-xl py-2 px-2">
            <div className="text-[#6B4E37] font-bold flex items-center justify-center gap-1 mb-0.5">
              <Shield className="w-3 h-3 text-[#D97706]" />
              <span>{t.menu.bestDayLabel}</span>
            </div>
            <div className="font-pixel font-black text-sm text-[#3A2518]">
              {saveData.stats.bestDay} / 15
            </div>
          </div>
          <div className="panel-iron rounded-xl py-2 px-2">
            <div className="text-[#6B4E37] font-bold mb-0.5">{t.menu.totalRunsLabel}</div>
            <div className="font-pixel font-black text-sm text-[#3A2518]">
              {saveData.stats.totalRuns}
            </div>
          </div>
          <div className="panel-iron rounded-xl py-2 px-2">
            <div className="text-[#6B4E37] font-bold flex items-center justify-center gap-1 mb-0.5">
              <Trophy className="w-3 h-3 text-[#16A34A]" />
              <span>{t.menu.victoriesLabel}</span>
            </div>
            <div className="font-pixel font-black text-sm text-[#15803D]">
              {saveData.stats.victories}
            </div>
          </div>
        </div>

        {/* Controls Footer */}
        <div className="panel-iron text-[11px] text-[#6B4E37] rounded-xl p-3 text-left space-y-1">
          <div className="font-black text-[#3A2518]">{t.menu.controlsTitle}</div>
          <div>{t.menu.controlsPc}</div>
          <div>{t.menu.controlsMobile}</div>
        </div>
      </div>
    </div>
  );
};
