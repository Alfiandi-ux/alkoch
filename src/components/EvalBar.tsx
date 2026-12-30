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
      className="relative flex h-full w-8 shrink-0 select-none flex-col items-center sm:w-9"
      title={`Evaluasi posisi: ${label}`}
    >
      <div className="relative w-3.5 flex-1 overflow-hidden rounded-full bg-slate-800 shadow-[inset_0_1px_3px_rgba(0,0,0,0.35)] ring-2 ring-white sm:w-4">
        {orientation === 'w' ? (
          <>
            <div
              className="absolute inset-x-0 top-0 bg-slate-800 transition-all duration-300 ease-out"
              style={{ height: `${100 - whitePercent}%` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 rounded-b-full bg-gradient-to-b from-white to-slate-100 shadow-[0_0_0_1px_rgba(15,23,42,0.08)] transition-all duration-300 ease-out"
              style={{ height: `${whitePercent}%` }}
            />
          </>
        ) : (
          <>
            <div
              className="absolute inset-x-0 top-0 rounded-t-full bg-gradient-to-b from-white to-slate-100 shadow-[0_0_0_1px_rgba(15,23,42,0.08)] transition-all duration-300 ease-out"
              style={{ height: `${whitePercent}%` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 bg-slate-800 transition-all duration-300 ease-out"
              style={{ height: `${100 - whitePercent}%` }}
            />
          </>
        )}
      </div>

      <span
        className={`absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg px-1 py-0.5 font-mono text-[9px] font-bold shadow-sm ring-1 sm:text-[10px] ${labelPosition} ${
          whiteAdvantage
            ? 'bg-white text-slate-800 ring-slate-200'
            : 'bg-slate-800 text-white ring-slate-700'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
