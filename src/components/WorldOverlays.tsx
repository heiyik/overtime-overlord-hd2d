import React from 'react';
import { Shield } from 'lucide-react';
import { ProjectedOverlay } from '../render/HD2DScene';

interface Props {
  overlay: ProjectedOverlay;
}

export const WorldOverlays: React.FC<Props> = ({ overlay }) => {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Entity HP Bars & Chest Opening Progress */}
      {overlay.entities.map((ent) => (
        <div
          key={ent.uid}
          className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5"
          style={{ left: `${ent.x}px`, top: `${ent.y}px` }}
        >
          {ent.openingProgress !== undefined ? (
            <div className="w-11 h-2 bg-[#3A2518]/90 border border-[#F5B82E] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FFE27A]"
                style={{ width: `${Math.min(100, ent.openingProgress * 100)}%` }}
              />
            </div>
          ) : (
            <div className="flex items-center gap-0.5">
              {ent.shielded && <Shield className="w-3 h-3 text-sky-400 fill-sky-300/60" />}
              <div className="w-9 h-1.5 bg-[#3A2518]/85 border border-[#FFFDF7] rounded-sm overflow-hidden shadow">
                <div
                  className={ent.isAlly ? 'h-full bg-emerald-400' : 'h-full bg-rose-500'}
                  style={{
                    width: `${Math.max(0, Math.min(100, (ent.hp / Math.max(1, ent.maxHp)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      ))}

      {/* Kairosoft Mini Pixel Speech Bubbles */}
      {overlay.bubbles.map((b) => (
        <div
          key={b.uid}
          className={`speech-bubble-anim absolute px-2 py-0.5 rounded-lg text-[10px] font-extrabold shadow-md border-2 whitespace-nowrap max-w-[200px] truncate ${
            b.tone === 'panic'
              ? 'bg-[#FFE4E6] text-[#9F1239] border-[#E11D48]'
              : b.tone === 'greedy'
                ? 'bg-[#FEF3C7] text-[#92400E] border-[#D97706]'
                : b.tone === 'boss'
                  ? 'bg-[#EDE9FE] text-[#4C1D95] border-[#7C3AED]'
                  : 'bg-[#FFFDF7] text-[#3A2518] border-[#4A3222]'
          }`}
          style={{ left: `${b.x}px`, top: `${b.y}px` }}
        >
          {b.text}
        </div>
      ))}

      {/* Floating Combat / Combo / Gold Texts */}
      {overlay.floats.map((f) => (
        <div
          key={f.uid}
          className="combat-float-anim absolute font-pixel font-extrabold text-xs sm:text-sm whitespace-nowrap"
          style={{
            left: `${f.x}px`,
            top: `${f.y}px`,
            color: f.color,
            textShadow: '0 1px 0 #3A2518, 0 -1px 0 #3A2518, 1px 0 0 #3A2518, -1px 0 0 #3A2518',
          }}
        >
          {f.text}
        </div>
      ))}
    </div>
  );
};
