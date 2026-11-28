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

  return (
    <div
      className="relative w-8 sm:w-9 h-full min-h-[280px] border-[2.5px] border-black shadow-[4px_4px_0px_0px_#000] overflow-hidden bg-[#18181B] flex flex-col justify-between select-none"
      title={`Evaluasi posisi: ${label}`}
    >
      {orientation === 'w' ? (
        <>
          <div
            className="w-full bg-[#18181B] transition-all duration-300 ease-out"
            style={{ height: `${100 - whitePercent}%` }}
          />
          <div
            className="w-full bg-white border-t-2 border-black transition-all duration-300 ease-out"
            style={{ height: `${whitePercent}%` }}
          />
        </>
      ) : (
        <>
          <div
            className="w-full bg-white border-b-2 border-black transition-all duration-300 ease-out"
            style={{ height: `${whitePercent}%` }}
          />
          <div
            className="w-full bg-[#18181B] transition-all duration-300 ease-out"
            style={{ height: `${100 - whitePercent}%` }}
          />
        </>
      )}

      <span
        className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-mono font-black px-1 py-0.5 border border-black ${
          whiteAdvantage
            ? orientation === 'w'
              ? 'bottom-1.5 bg-[#FFE500] text-black'
              : 'top-1.5 bg-[#FFE500] text-black'
            : orientation === 'w'
            ? 'top-1.5 bg-white text-black'
            : 'bottom-1.5 bg-white text-black'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
