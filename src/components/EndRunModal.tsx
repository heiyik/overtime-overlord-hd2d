import React from 'react';
import { Home, RotateCcw, Skull, Trophy } from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

export const EndRunModal: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const locale = useGameStore((s) => s.locale);
  const day = useGameStore((s) => s.day);
  const runTotalKills = useGameStore((s) => s.runTotalKills);
  const gold = useGameStore((s) => s.gold);
  const startNewRun = useGameStore((s) => s.startNewRun);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);

  if (phase !== 'VICTORY_RUN' && phase !== 'GAME_OVER') return null;

  const isVictory = phase === 'VICTORY_RUN';
  const t = getTranslations(locale);

  const heroImg = isVictory
    ? spriteAtlas.getThumbnailUrl('hero_sylvie', 'extra') // Sylvie trapped in mimic!
    : spriteAtlas.getThumbnailUrl('obj_overlord');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="panel-brass rounded-2xl max-w-md w-full p-6 text-center">
        <div className="flex justify-center mb-3">
          {isVictory ? (
            <div className="p-3 rounded-full bg-amber-500/20 border border-amber-400">
              <Trophy className="w-8 h-8 text-amber-300" />
            </div>
          ) : (
            <div className="p-3 rounded-full bg-rose-500/20 border border-rose-400">
              <Skull className="w-8 h-8 text-rose-300" />
            </div>
          )}
        </div>

        <img
          src={heroImg}
          alt="Outcome"
          className="w-16 h-16 pixelated mx-auto mb-3 drop-shadow-lg"
        />

        <h2 className="text-xl font-extrabold text-white mb-2">
          {isVictory ? t.endRun.victoryTitle : t.endRun.defeatTitle}
        </h2>
        <p className="text-xs sm:text-sm text-stone-300 mb-5">
          {isVictory ? t.endRun.victorySubtitle : t.endRun.defeatSubtitle}
        </p>

        <div className="grid grid-cols-3 gap-2 mb-6 text-xs">
          <div className="bg-black/40 border border-white/10 rounded-lg p-2.5">
            <div className="text-stone-400">{t.endRun.daysSurvived}</div>
            <div className="font-pixel font-bold text-base text-amber-200 mt-0.5">
              {isVictory ? 15 : day - 1} / 15
            </div>
          </div>
          <div className="bg-black/40 border border-white/10 rounded-lg p-2.5">
            <div className="text-stone-400">{t.endRun.totalKills}</div>
            <div className="font-pixel font-bold text-base text-emerald-300 mt-0.5">
              {runTotalKills}
            </div>
          </div>
          <div className="bg-black/40 border border-white/10 rounded-lg p-2.5">
            <div className="text-stone-400">{t.endRun.goldRemaining}</div>
            <div className="font-pixel font-bold text-base text-amber-300 mt-0.5">
              {gold}G
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={startNewRun}
            className="flex-1 btn-crimson py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.endRun.playAgain}</span>
          </button>
          <button
            onClick={returnToMainMenu}
            className="flex-1 panel-iron hover:border-amber-400/50 py-2.5 px-4 rounded-xl font-bold text-sm text-stone-200 flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            <span>{t.endRun.backToMenu}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
