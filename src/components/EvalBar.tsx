import React from 'react';
import { formatEval } from '../engine/stockfishService';

interface Props {
  cp: number | null;
  mate: number | null;
  orientation: 'w' | 'b';
}

export const EvalBar: React.FC<Props> = ({ cp, mate, orientation }) => {
  // Compute white percentage (5% to 95% for visual clarity, 100%/0% for mate)
  let whitePercent = 50;
  if (mate !== null) {
    whitePercent = mate > 0 ? 98 : 2;
  } else if (cp !== null) {
    // Logistic curve for smooth eval bar
    const clamped = Math.max(-1200, Math.min(1200, cp));
    whitePercent = 50 + 46 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
  }

  const label = formatEval(cp, mate);
  const whiteAdvantage = (mate !== null && mate > 0) || (mate === null && (cp ?? 0) >= 0);

  return (
    <div
      className="relative w-7 sm:w-8 h-full min-h-[280px] rounded-lg overflow-hidden bg-slate-800 ring-1 ring-slate-700 flex flex-col justify-between select-none"
      title={`Evaluasi posisi: ${label}`}
    >
      {orientation === 'w' ? (
        <>
          <div
            className="w-full bg-slate-900 transition-all duration-500 ease-out"
            style={{ height: `${100 - whitePercent}%` }}
          />
          <div
            className="w-full bg-slate-100 transition-all duration-500 ease-out"
            style={{ height: `${whitePercent}%` }}
          />
        </>
      ) : (
        <>
          <div
            className="w-full bg-slate-100 transition-all duration-500 ease-out"
            style={{ height: `${whitePercent}%` }}
          />
          <div
            className="w-full bg-slate-900 transition-all duration-500 ease-out"
            style={{ height: `${100 - whitePercent}%` }}
          />
        </>
      )}

      <span
        className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-bold px-1 rounded ${
          whiteAdvantage
            ? orientation === 'w'
              ? 'bottom-1.5 text-slate-900'
              : 'top-1.5 text-slate-900'
            : orientation === 'w'
            ? 'top-1.5 text-slate-100'
            : 'bottom-1.5 text-slate-100'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
