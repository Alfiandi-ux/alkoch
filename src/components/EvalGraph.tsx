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
    <div className="bg-[#18181B] border-2 border-black shadow-[3px_3px_0px_0px_#000] overflow-hidden">
      <div className="flex items-center justify-between px-2.5 py-1 bg-[#FFE500] border-b-2 border-black text-[10px] font-black uppercase tracking-wider text-black">
        <span>Grafik Evaluasi</span>
        <span>Putih (Atas) / Hitam (Bawah)</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 cursor-pointer block"
        onClick={handleClick}
        preserveAspectRatio="none"
      >
        {/* Black advantage background */}
        <rect x="0" y="0" width={width} height={height} fill="#18181B" />

        {/* White advantage fill under curve from bottom? Wait: white advantage is top, so fill from y=0? No: y=0 is 100% white, y=height is 100% black.
            Area from curve down to bottom = black? No, area from curve down to bottom is white's bar height! Wait: in an eval bar, white fills from bottom up, or in a graph:
            Let's fill from curve down to height with #FFFFFF so higher curve = more white area! */}
        <path d={areaPath} fill="#FFFDF5" />

        {/* 50% Centerline */}
        <line
          x1="0"
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="#000000"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          opacity="0.45"
        />

        {/* Crisp evaluation curve */}
        <path d={linePath} fill="none" stroke="#000000" strokeWidth="2.5" />

        {/* Highlight blunders & brilliant moves */}
        {points.slice(1).map((p) => {
          if (p.classification === 'blunder') {
            return (
              <circle
                key={`dot-${p.ply}`}
                cx={p.x}
                cy={p.y}
                r="3.2"
                fill="#FF4D4D"
                stroke="#000000"
                strokeWidth="1.2"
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
                fill="#00E599"
                stroke="#000000"
                strokeWidth="1.2"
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
          stroke="#38BDF8"
          strokeWidth="2"
        />
        <circle
          cx={activePoint.x}
          cy={activePoint.y}
          r="4.5"
          fill="#FFE500"
          stroke="#000000"
          strokeWidth="2"
        />
      </svg>
    </div>
  );
};
