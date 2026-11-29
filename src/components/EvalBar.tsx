import React from 'react';
import { formatEval } from '../engine/stockfishService';

interface Props {
  cp: number | null;
  mate: number | null;
  orientation: 'w' | 'b';
}

export const EvalBar: React.FC<Props> = ({ cp, mate, orientation }) => {
  let whitePercent = 50;
  if (mate !== null) {
    whitePercent = mate > 0 ? 98 : 2;
  } else if (cp !== null) {
    const clamped = Math.max(-1200, Math.min(1200, cp));
    whitePercent = 50 + 46 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
  }

  const label = formatEval(cp, mate);
  const whiteAdvantage = (mate !== null && mate > 0) || (mate === null && (cp ?? 0) >= 0);

  const labelPosition = whiteAdvantage
    ? orientation === 'w'
      ? 'bottom-1'
      : 'top-1'
    : orientation === 'w'
    ? 'top-1'
    : 'bottom-1';

  return (
    <div
      className="relative flex h-full min-h-[280px] w-9 shrink-0 select-none flex-col items-center"
      title={`Evaluasi posisi: ${label}`}
    >
      <div className="relative w-4 flex-1 overflow-hidden rounded-full bg-slate-950/80 ring-1 ring-white/15 shadow-[inset_0_2px_10px_rgba(0,0,0,0.65)] sm:w-[18px]">
        {orientation === 'w' ? (
          <>
            <div
              className="absolute inset-x-0 top-0 bg-slate-950 transition-all duration-300 ease-out"
              style={{ height: `${100 - whitePercent}%` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 rounded-b-full bg-gradient-to-b from-white to-slate-200 transition-all duration-300 ease-out"
              style={{ height: `${whitePercent}%` }}
            />
          </>
        ) : (
          <>
            <div
              className="absolute inset-x-0 top-0 rounded-t-full bg-gradient-to-b from-white to-slate-200 transition-all duration-300 ease-out"
              style={{ height: `${whitePercent}%` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 bg-slate-950 transition-all duration-300 ease-out"
              style={{ height: `${100 - whitePercent}%` }}
            />
          </>
        )}
      </div>

      <span
        className={`absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold ring-1 backdrop-blur-md ${labelPosition} ${
          whiteAdvantage
            ? 'bg-white/90 text-slate-900 ring-white/50'
            : 'bg-slate-900/90 text-slate-100 ring-white/20'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
