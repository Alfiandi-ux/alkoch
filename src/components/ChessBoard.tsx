import React, { useMemo, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import { BoardArrow } from '../coach/nlCoach';
import { ChessPieceSvg } from './ChessPieceSvg';

interface Props {
  fen: string;
  orientation: Color;
  lastMove?: { from: Square; to: Square } | null;
  arrows?: BoardArrow[];
  showArrows?: boolean;
  disabled?: boolean;
  onMove: (from: Square, to: Square, promotion?: PieceSymbol) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToCoords(sq: Square, orientation: Color): { x: number; y: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

export const ChessBoard: React.FC<Props> = ({
  fen,
  orientation,
  lastMove,
  arrows = [],
  showArrows = true,
  disabled = false,
  onMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = chess.turn();
  const inCheck = chess.inCheck();

  const legalTargets = useMemo(() => {
    if (!selectedSquare) return new Map<Square, boolean>();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map<Square, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [chess, selectedSquare]);

  const orderedRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const orderedFiles = orientation === 'w' ? FILES : [...FILES].reverse();

  const handleSquareClick = (sq: Square) => {
    if (disabled || pendingPromotion) return;

    if (selectedSquare && legalTargets.has(sq)) {
      const piece = chess.get(selectedSquare);
      const isPawnPromotion =
        piece?.type === 'p' &&
        ((piece.color === 'w' && sq[1] === '8') || (piece.color === 'b' && sq[1] === '1'));

      if (isPawnPromotion && piece) {
        setPendingPromotion({ from: selectedSquare, to: sq, color: piece.color });
        setSelectedSquare(null);
        return;
      }

      onMove(selectedSquare, sq);
      setSelectedSquare(null);
      return;
    }

    const clickedPiece = chess.get(sq);
    if (clickedPiece && clickedPiece.color === turn) {
      setSelectedSquare(selectedSquare === sq ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePromotionSelect = (promo: PieceSymbol) => {
    if (!pendingPromotion) return;
    onMove(pendingPromotion.from, pendingPromotion.to, promo);
    setPendingPromotion(null);
  };

  return (
    <div className="relative aspect-square w-full max-w-[540px] select-none rounded-xl overflow-hidden shadow-2xl ring-1 ring-slate-700/80 bg-slate-900">
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, fIdx) => {
            const sq = `${file}${rank}` as Square;
            const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
            const piece = chess.get(sq);
            const isSelected = selectedSquare === sq;
            const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
            const isLegalTarget = legalTargets.has(sq);
            const isCaptureTarget = legalTargets.get(sq) === true;
            const isKingInCheck =
              inCheck && piece?.type === 'k' && piece.color === turn;

            let bgClass = isLight ? 'bg-[#e8dec8]' : 'bg-[#7c9468]';
            if (isSelected) {
              bgClass = 'bg-amber-400/75';
            } else if (isLastMove) {
              bgClass = isLight ? 'bg-amber-200/85' : 'bg-amber-500/55';
            }

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                className={`relative flex items-center justify-center transition-colors duration-75 focus:outline-none ${bgClass}`}
                aria-label={`Petak ${sq}`}
              >
                {isKingInCheck && (
                  <div className="absolute inset-0 bg-radial from-red-500/80 via-red-600/40 to-transparent pointer-events-none" />
                )}

                {piece && <ChessPieceSvg type={piece.type} color={piece.color} />}

                {isLegalTarget && !isCaptureTarget && (
                  <span className="absolute w-3.5 h-3.5 rounded-full bg-slate-900/30 pointer-events-none" />
                )}
                {isLegalTarget && isCaptureTarget && (
                  <span className="absolute inset-1 rounded-full border-[4px] border-slate-900/35 pointer-events-none" />
                )}

                {/* Coordinates */}
                {fIdx === 0 && (
                  <span
                    className={`absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none ${
                      isLight ? 'text-[#5b7048]' : 'text-[#e8dec8]'
                    }`}
                  >
                    {rank}
                  </span>
                )}
                {rIdx === 7 && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none ${
                      isLight ? 'text-[#5b7048]' : 'text-[#e8dec8]'
                    }`}
                  >
                    {file}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* SVG Arrows Overlay */}
      {showArrows && arrows.length > 0 && (
        <svg
          viewBox="0 0 800 800"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <marker id="arrow-emerald" markerWidth="4" markerHeight="4" refX="2.4" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#10b981" />
            </marker>
            <marker id="arrow-red" markerWidth="4" markerHeight="4" refX="2.4" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#ef4444" />
            </marker>
            <marker id="arrow-amber" markerWidth="4" markerHeight="4" refX="2.4" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#f59e0b" />
            </marker>
          </defs>
          {arrows.map((arrow, idx) => {
            const p1 = squareToCoords(arrow.from, orientation);
            const p2 = squareToCoords(arrow.to, orientation);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const shorten = 18;
            const x2 = p2.x - (dx / len) * shorten;
            const y2 = p2.y - (dy / len) * shorten;
            const strokeColor =
              arrow.color === 'emerald'
                ? '#10b981'
                : arrow.color === 'red'
                ? '#ef4444'
                : '#f59e0b';

            return (
              <line
                key={`${arrow.from}-${arrow.to}-${idx}`}
                x1={p1.x}
                y1={p1.y}
                x2={x2}
                y2={y2}
                stroke={strokeColor}
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.82"
                markerEnd={`url(#arrow-${arrow.color})`}
              />
            );
          })}
        </svg>
      )}

      {/* Promotion Modal */}
      {pendingPromotion && (
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center z-20">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 shadow-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              Pilih Promosi Pion
            </p>
            <div className="flex gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => handlePromotionSelect(promo)}
                  className="w-14 h-14 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center transition"
                >
                  <ChessPieceSvg type={promo} color={pendingPromotion.color} className="w-10 h-10" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
