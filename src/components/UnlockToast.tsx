import React, { useEffect } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { spriteAtlas } from '../assets/spriteAtlas';
import { COLLECTIBLE_BLUEPRINT_KEYS } from '../engine/saveSystem';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

export const UnlockToast: React.FC = () => {
  const locale = useGameStore((s) => s.locale);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const unlockToasts = useGameStore((s) => s.unlockToasts);
  const dismissUnlockToast = useGameStore((s) => s.dismissUnlockToast);
  const t = getTranslations(locale);

  useEffect(() => {
    if (unlockToasts.length === 0) return;
    const key = unlockToasts[0];
    const timer = window.setTimeout(() => dismissUnlockToast(key), 4200);
    return () => window.clearTimeout(timer);
  }, [unlockToasts, dismissUnlockToast]);

  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 pointer-events-none px-3 w-full max-w-sm">
      {toastMessage && (
        <div className="pointer-events-auto panel-iron border-[#D97706] px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-[#78350F] shadow-lg whitespace-nowrap">
          {toastMessage}
        </div>
      )}

      {unlockToasts.map((key) => {
        const info = t.unlocks[key];
        if (!info) return null;
        const entry = COLLECTIBLE_BLUEPRINT_KEYS.find((item) => item.unlockKey === key);
        const iconUrl = entry ? spriteAtlas.getThumbnailUrl(entry.spriteId) : null;
        return (
          <div
            key={key}
            className="pointer-events-auto panel-brass px-3.5 py-2.5 rounded-2xl flex items-center gap-3 w-full shadow-2xl"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FFE9A8] border-2 border-[#4A3222] flex items-center justify-center shrink-0">
              {iconUrl ? (
                <img src={iconUrl} alt={info.title} className="w-8 h-8 pixelated" />
              ) : (
                <Lightbulb className="w-5 h-5 text-[#D97706]" />
              )}
            </div>
            <div className="text-xs flex-1 min-w-0">
              <div className="font-extrabold text-[#B45309] flex items-center gap-1">
                <span>{t.codex.eurekaTitle}</span>
              </div>
              <div className="text-[#3A2518] font-black text-sm truncate">{info.title}</div>
            </div>
            <button
              onClick={() => dismissUnlockToast(key)}
              className="text-[#7C5638] hover:text-[#3A2518] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
