import React from 'react';
import { Coins, RefreshCw, Sparkles } from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_MAP } from '../data/chests';
import { MONSTER_MAP } from '../data/monsters';
import { RELIC_DEFS } from '../data/relics';
import { TRAP_MAP } from '../data/traps';
import { RewardOption } from '../data/types';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

export const RewardModal: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const locale = useGameStore((s) => s.locale);
  const day = useGameStore((s) => s.day);
  const gold = useGameStore((s) => s.gold);
  const waveSummary = useGameStore((s) => s.waveSummary);
  const rewardOptions = useGameStore((s) => s.rewardOptions);
  const rewardRerolled = useGameStore((s) => s.rewardRerolled);
  const relics = useGameStore((s) => s.relics);

  const pickReward = useGameStore((s) => s.pickReward);
  const rerollRewards = useGameStore((s) => s.rerollRewards);

  if (phase !== 'REWARD_PHASE' || !waveSummary) return null;
  const t = getTranslations(locale);

  const renderCardInfo = (opt: RewardOption) => {
    if (opt.kind === 'trap') {
      const def = TRAP_MAP[opt.id];
      return {
        typeLabel: t.reward.typeTrap,
        title: t.traps[opt.id].name,
        desc: `${t.traps[opt.id].desc} (+${def.cost}G)`,
        thumb: spriteAtlas.getThumbnailUrl(def.spriteId),
      };
    }
    if (opt.kind === 'monster') {
      const def = MONSTER_MAP[opt.id];
      return {
        typeLabel: t.reward.typeMonster,
        title: t.monsters[opt.id].name,
        desc: `${t.monsters[opt.id].desc} (+${def.cost}G)`,
        thumb: spriteAtlas.getThumbnailUrl(def.spriteId),
      };
    }
    if (opt.kind === 'chest') {
      const def = CHEST_MAP[opt.id];
      return {
        typeLabel: t.reward.typeChest,
        title: t.chests[opt.id].name,
        desc: `${t.chests[opt.id].desc} (+${def.cost}G)`,
        thumb: spriteAtlas.getThumbnailUrl(def.spriteId),
      };
    }
    const rel = RELIC_DEFS.find((r) => r.id === opt.id);
    const owned = relics.includes(opt.id);
    return {
      typeLabel: t.reward.typeRelic,
      title: t.relics[opt.id]?.name ?? opt.id,
      desc: `${t.relics[opt.id]?.desc ?? ''} ${owned ? t.reward.alreadyOwnedGold : ''}`,
      thumb: spriteAtlas.getThumbnailUrl(rel?.iconId ?? 'obj_demon_core'),
    };
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#2E1E14]/55 backdrop-blur-[2px]">
      <div className="panel-brass rounded-2xl max-w-2xl w-full p-4 sm:p-6 max-h-[92vh] overflow-y-auto">
        <div className="text-center mb-3.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-[#DCFCE7] text-[#166534] border-2 border-[#4ADE80] mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {t.common.day} {waveSummary.day} — {t.reward.waveCleared}
            </span>
          </div>

          {(day === 5 || day === 10) && (
            <p className="text-xs font-extrabold text-[#B45309] mt-1">{t.reward.rareGuaranteed}</p>
          )}
        </div>

        {/* Gold Breakdown */}
        <div className="panel-iron rounded-xl p-3 mb-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <div className="text-[#6B4E37] font-bold">{t.reward.killBounty}</div>
            <div className="font-pixel font-black text-[#B45309]">+{waveSummary.killBounty}G</div>
          </div>
          <div>
            <div className="text-[#6B4E37] font-bold">{t.reward.monsterBonus}</div>
            <div className="font-pixel font-black text-[#15803D]">
              +{waveSummary.survivingMonsterBonus}G
            </div>
          </div>
          <div>
            <div className="text-[#6B4E37] font-bold">{t.reward.chestDividend}</div>
            <div className="font-pixel font-black text-[#0369A1]">
              +{waveSummary.unopenedChestBonus}G
            </div>
          </div>
          <div>
            <div className="text-[#6B4E37] font-bold">{t.reward.totalEarned}</div>
            <div className="font-pixel font-black text-[#B45309] flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />+{waveSummary.totalGoldEarned}G
            </div>
          </div>
          {waveSummary.cursedGoldBonus > 0 && (
            <div className="col-span-2 sm:col-span-4 text-[#B45309] font-extrabold text-center pt-1.5 border-t border-[#C5A173]">
              {t.reward.cursedVaultBonus}: +{waveSummary.cursedGoldBonus}G
            </div>
          )}
        </div>

        {/* 3-Pick Blueprints / Relics */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm sm:text-base font-black text-[#3A2518]">
            {t.reward.chooseOne}
          </h2>
          <button
            onClick={rerollRewards}
            disabled={rewardRerolled || gold < 25}
            className={`px-3 py-1 rounded-xl text-xs font-black border-2 flex items-center gap-1.5 whitespace-nowrap transition ${
              rewardRerolled || gold < 25
                ? 'bg-[#EFE0C1] text-[#A18873] border-[#C5A173] cursor-not-allowed'
                : 'btn-brass'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {t.reward.reroll} ({t.reward.rerollCost})
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {rewardOptions.map((opt, idx) => {
            const info = renderCardInfo(opt);
            const rarityBorder =
              opt.rarity === 'legendary'
                ? 'border-[#D97706] bg-gradient-to-b from-[#FFF7CC] to-[#FFE29A]'
                : opt.rarity === 'rare'
                  ? 'border-[#0284C7] bg-gradient-to-b from-[#F0F9FF] to-[#E0F2FE]'
                  : 'border-[#7C5638] bg-gradient-to-b from-[#FFFDF7] to-[#F7E8CC]';

            return (
              <button
                key={`${opt.kind}-${opt.id}-${idx}`}
                id={`reward-card-${idx}`}
                onClick={() => pickReward(idx)}
                className={`rounded-2xl p-3.5 border-2 text-left flex flex-col gap-2 shadow-sm hover:-translate-y-0.5 hover:border-[#4A3222] transition ${rarityBorder}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[#4A3222] text-[#FFFDF7]">
                    {info.typeLabel}
                  </span>
                  {opt.rarity !== 'common' && (
                    <span className="text-[10px] font-black uppercase text-[#B45309]">
                      {opt.rarity}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 my-0.5">
                  <img
                    src={info.thumb}
                    alt={info.title}
                    className="w-11 h-11 pixelated rounded-lg bg-[#FFFDF7] p-0.5 border-2 border-[#C5A173] shrink-0"
                  />
                  <div className="font-black text-sm text-[#3A2518] leading-tight">
                    {info.title}
                  </div>
                </div>

                <p className="text-xs text-[#6B4E37] font-medium leading-relaxed flex-1">
                  {info.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
