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
    ? spriteAtlas.getThumbnailUrl('hero_sylvie', 'extra')
    : spriteAtlas.getThumbnailUrl('obj_overlord');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#2E1E14]/55 backdrop-blur-[2px]">
      <div className="panel-brass rounded-2xl max-w-md w-full p-5 sm:p-6 text-center">
        <div className="flex justify-center mb-3">
          {isVictory ? (
            <div className="p-3 rounded-full bg-[#FFE27A] border-2 border-[#4A3222] shadow-sm">
              <Trophy className="w-7 h-7 text-[#B45309]" />
            </div>
          ) : (
            <div className="p-3 rounded-full bg-[#FFE4E6] border-2 border-[#4A3222] shadow-sm">
              <Skull className="w-7 h-7 text-[#BE123C]" />
            </div>
          )}
        </div>

        <img
          src={heroImg}
          alt="Outcome"
          className="w-16 h-16 pixelated mx-auto mb-3 drop-shadow"
        />

        <h2 className="text-xl font-black text-[#3A2518] mb-1.5">
          {isVictory ? t.endRun.victoryTitle : t.endRun.defeatTitle}
        </h2>
        <p className="text-xs sm:text-sm text-[#6B4E37] font-semibold mb-5">
          {isVictory ? t.endRun.victorySubtitle : t.endRun.defeatSubtitle}
        </p>

        <div className="grid grid-cols-3 gap-2 mb-5 text-xs">
          <div className="panel-iron rounded-xl p-2.5">
            <div className="text-[#6B4E37] font-bold">{t.endRun.daysSurvived}</div>
            <div className="font-pixel font-black text-base text-[#3A2518] mt-0.5">
              {isVictory ? 15 : day - 1} / 15
            </div>
          </div>
          <div className="panel-iron rounded-xl p-2.5">
            <div className="text-[#6B4E37] font-bold">{t.endRun.totalKills}</div>
            <div className="font-pixel font-black text-base text-[#15803D] mt-0.5">
              {runTotalKills}
            </div>
          </div>
          <div className="panel-iron rounded-xl p-2.5">
            <div className="text-[#6B4E37] font-bold">{t.endRun.goldRemaining}</div>
            <div className="font-pixel font-black text-base text-[#B45309] mt-0.5">
              {gold}G
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={startNewRun}
            className="flex-1 btn-crimson py-2.5 px-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.endRun.playAgain}</span>
          </button>
          <button
            onClick={returnToMainMenu}
            className="flex-1 btn-brass py-2.5 px-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>{t.endRun.backToMenu}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
