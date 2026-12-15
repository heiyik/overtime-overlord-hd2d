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
            <div className="w-11 h-2 bg-black/80 border border-amber-300/70 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.min(100, ent.openingProgress * 100)}%` }}
              />
            </div>
          ) : (
            <div className="flex items-center gap-0.5">
              {ent.shielded && <Shield className="w-3 h-3 text-sky-300 fill-sky-400/50" />}
              <div className="w-10 h-1.5 bg-black/75 border border-black rounded-sm overflow-hidden">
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

      {/* Overhead Speech Bubbles */}
      {overlay.bubbles.map((b) => (
        <div
          key={b.uid}
          className={`speech-bubble-anim absolute px-2.5 py-1 rounded-lg text-[11px] font-bold shadow-lg border whitespace-nowrap max-w-[230px] truncate ${
            b.tone === 'panic'
              ? 'bg-rose-950/95 text-rose-100 border-rose-400'
              : b.tone === 'greedy'
                ? 'bg-amber-950/95 text-amber-100 border-amber-400'
                : b.tone === 'boss'
                  ? 'bg-indigo-950/95 text-sky-100 border-sky-400'
                  : 'bg-slate-900/92 text-stone-100 border-stone-500'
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
          className="combat-float-anim absolute font-pixel font-extrabold text-xs sm:text-sm drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] whitespace-nowrap"
          style={{
            left: `${f.x}px`,
            top: `${f.y}px`,
            color: f.color,
          }}
        >
          {f.text}
        </div>
      ))}
    </div>
  );
};
