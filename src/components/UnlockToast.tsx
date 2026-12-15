import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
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
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 pointer-events-none">
      {toastMessage && (
        <div className="pointer-events-auto panel-iron border-amber-400/60 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-amber-200 shadow-2xl">
          {toastMessage}
        </div>
      )}

      {unlockToasts.map((key) => {
        const info = t.unlocks[key];
        if (!info) return null;
        return (
          <div
            key={key}
            className="pointer-events-auto panel-brass px-4 py-2.5 rounded-xl flex items-center gap-3 shadow-2xl"
          >
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="text-xs">
              <div className="font-bold text-amber-200">{t.codex.unlockToastTitle}</div>
              <div className="text-white font-semibold">{info.title}</div>
            </div>
            <button
              onClick={() => dismissUnlockToast(key)}
              className="text-stone-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
