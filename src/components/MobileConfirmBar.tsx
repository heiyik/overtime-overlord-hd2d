import React from 'react';
import { Check, RotateCw, X } from 'lucide-react';
import { getTranslations } from '../i18n';
import { useGameStore } from '../store/gameStore';

interface Props {
  anchor: { x: number; y: number } | null;
}

export const MobileConfirmBar: React.FC<Props> = ({ anchor }) => {
  const mobilePending = useGameStore((s) => s.mobilePending);
  const locale = useGameStore((s) => s.locale);
  const confirmMobilePending = useGameStore((s) => s.confirmMobilePending);
  const rotateSelection = useGameStore((s) => s.rotateSelection);
  const setMobilePending = useGameStore((s) => s.setMobilePending);

  if (!mobilePending || !anchor) return null;
  const t = getTranslations(locale);

  return (
    <div
      className="fixed z-30 -translate-x-1/2 -translate-y-full flex items-center gap-1.5 panel-iron rounded-full px-2 py-1 shadow-xl"
      style={{
        left: `${Math.max(95, Math.min(window.innerWidth - 95, anchor.x))}px`,
        top: `${Math.max(70, anchor.y - 16)}px`,
      }}
    >
      <button
        onClick={confirmMobilePending}
        className="px-3 py-1 rounded-full bg-emerald-500 text-black font-bold text-xs flex items-center gap-1 shadow"
      >
        <Check className="w-3.5 h-3.5" />
        <span>{t.common.confirm}</span>
      </button>
      <button
        onClick={rotateSelection}
        className="px-2.5 py-1 rounded-full bg-sky-500 text-black font-bold text-xs flex items-center gap-1 shadow"
      >
        <RotateCw className="w-3.5 h-3.5" />
        <span>{t.common.rotate}</span>
      </button>
      <button
        onClick={() => setMobilePending(null)}
        className="p-1 rounded-full bg-rose-600/80 text-white"
        aria-label={t.common.cancel}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
