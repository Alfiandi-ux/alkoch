import React from 'react';
import { ReviewedMove } from '../review/gameReview';

interface Props {
  moves: ReviewedMove[];
  activePly: number; // -1 = initial position, 0..N-1 = after move ply
  onSelectPly: (ply: number) => void;
}

export const EvalGraph: React.FC<Props> = ({ moves, activePly, onSelectPly }) => {
  if (moves.length === 0) return null;

  const width = 400;
  const height = 100;
  const total = moves.length;

  const points = [
    { x: 0, y: height / 2, ply: -1 },
    ...moves.map((m, idx) => {
      const x = ((idx + 1) / total) * width;
      // winPercentWhite: 100 -> y=4 (top), 0 -> y=height-4 (bottom)
      const y = height - (m.winPercentWhite / 100) * (height - 8) - 4;
      return { x, y, ply: idx, classification: m.classification };
    }),
  ];

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  const activePoint =
    activePly >= 0 && activePly < moves.length ? points[activePly + 1] : points[0];

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetPly = Math.round(relX * total) - 1;
    onSelectPly(Math.max(-1, Math.min(total - 1, targetPly)));
  };

  return (
    <div className="nb-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        <span>Grafik Evaluasi</span>
        <span>Putih (Atas) / Hitam (Bawah)</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-24 w-full cursor-pointer"
        onClick={handleClick}
        preserveAspectRatio="none"
      >
        {/* Base */}
        <rect x="0" y="0" width={width} height={height} fill="rgba(2,6,23,0.35)" />

        {/* White advantage area */}
        <path d={areaPath} fill="rgba(226,232,240,0.16)" />

        {/* 50% Centerline */}
        <line
          x1="0"
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        {/* Evaluation curve */}
        <path d={linePath} fill="none" stroke="#e2e8f0" strokeWidth="2" />

        {/* Highlight blunders & brilliant moves */}
        {points.slice(1).map((p) => {
          if (p.classification === 'blunder') {
            return (
              <circle
                key={`dot-${p.ply}`}
                cx={p.x}
                cy={p.y}
                r="3.2"
                fill="#fb7185"
                stroke="rgba(15,23,42,0.6)"
                strokeWidth="1"
              />
            );
          }
          if (p.classification === 'brilliant') {
            return (
              <circle
                key={`dot-${p.ply}`}
                cx={p.x}
                cy={p.y}
                r="3.2"
                fill="#34d399"
                stroke="rgba(15,23,42,0.6)"
                strokeWidth="1"
              />
            );
          }
          return null;
        })}

        {/* Active ply marker */}
        <line
          x1={activePoint.x}
          y1="0"
          x2={activePoint.x}
          y2={height}
          stroke="#34d399"
          strokeWidth="2"
          opacity="0.8"
        />
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="4.5"
          fill="#fbbf24"
          stroke="rgba(15,23,42,0.7)"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};
