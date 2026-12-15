import React from 'react';
import { Coins, RefreshCw, Sparkles } from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { CHEST_MAP } from '../data/chests';
import { MONSTER_MAP } from '../data/monsters';
import { RELIC_DEFS } from '../data/relics';
import { ROOM_MAP } from '../data/rooms';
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
    if (opt.kind === 'room') {
      const bp = ROOM_MAP[opt.id];
      const spriteId = bp?.cells[0][0] === 'SWAMP' ? 'tile_floor_swamp' : 'tile_floor_stone';
      return {
        typeLabel: t.reward.typeRoom,
        title: t.rooms[opt.id]?.name ?? opt.id,
        desc: t.rooms[opt.id]?.desc ?? '',
        thumb: spriteAtlas.getThumbnailUrl(spriteId),
      };
    }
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="panel-brass rounded-2xl max-w-2xl w-full p-5 sm:p-6">
        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {t.common.day} {waveSummary.day} — {t.reward.waveCleared}
            </span>
          </div>

          {(day === 5 || day === 10) && (
            <p className="text-xs font-bold text-amber-300 mt-1">{t.reward.rareGuaranteed}</p>
          )}
        </div>

        {/* Gold Breakdown */}
        <div className="bg-black/40 border border-white/10 rounded-xl p-3 mb-5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <div className="text-stone-400">{t.reward.killBounty}</div>
            <div className="font-pixel font-bold text-amber-200">+{waveSummary.killBounty}G</div>
          </div>
          <div>
            <div className="text-stone-400">{t.reward.monsterBonus}</div>
            <div className="font-pixel font-bold text-emerald-300">
              +{waveSummary.survivingMonsterBonus}G
            </div>
          </div>
          <div>
            <div className="text-stone-400">{t.reward.chestDividend}</div>
            <div className="font-pixel font-bold text-sky-300">
              +{waveSummary.unopenedChestBonus}G
            </div>
          </div>
          <div>
            <div className="text-stone-400">{t.reward.totalEarned}</div>
            <div className="font-pixel font-bold text-amber-300 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />+{waveSummary.totalGoldEarned}G
            </div>
          </div>
          {waveSummary.cursedGoldBonus > 0 && (
            <div className="col-span-2 sm:col-span-4 text-amber-300 font-bold text-center pt-1 border-t border-white/10">
              {t.reward.cursedVaultBonus}: +{waveSummary.cursedGoldBonus}G
            </div>
          )}
        </div>

        {/* 3-Pick Blueprints / Relics */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm sm:text-base font-bold text-amber-100">
            {t.reward.chooseOne}
          </h2>
          <button
            onClick={rerollRewards}
            disabled={rewardRerolled || gold < 25}
            className={`px-3 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
              rewardRerolled || gold < 25
                ? 'bg-black/40 text-stone-500 border-white/10 cursor-not-allowed'
                : 'bg-sky-900/60 hover:bg-sky-800 border-sky-400/50 text-sky-100'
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
                ? 'border-amber-400 bg-amber-950/35'
                : opt.rarity === 'rare'
                  ? 'border-sky-400/70 bg-sky-950/30'
                  : 'border-white/20 bg-black/45';

            return (
              <button
                key={`${opt.kind}-${opt.id}-${idx}`}
                id={`reward-card-${idx}`}
                onClick={() => pickReward(idx)}
                className={`rounded-xl p-3.5 border text-left flex flex-col gap-2 hover:scale-[1.02] hover:border-amber-300 transition ${rarityBorder}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-black/50 text-amber-200 border border-white/10">
                    {info.typeLabel}
                  </span>
                  {opt.rarity !== 'common' && (
                    <span className="text-[10px] font-bold uppercase text-amber-300">
                      {opt.rarity}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 my-1">
                  <img
                    src={info.thumb}
                    alt={info.title}
                    className="w-11 h-11 pixelated rounded bg-black/40 p-0.5 border border-white/10 shrink-0"
                  />
                  <div className="font-bold text-sm text-white leading-tight">
                    {info.title}
                  </div>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed flex-1">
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
