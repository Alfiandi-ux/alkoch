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
    <div className="board-shell relative aspect-square w-full max-w-[560px] touch-manipulation select-none rounded-[1.5rem] p-1.5 sm:p-2.5">
      <div className="board-grid relative grid h-full w-full grid-cols-8 grid-rows-8">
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

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                className={`relative flex touch-manipulation items-center justify-center focus:outline-none ${
                  isLight ? 'square-light' : 'square-dark'
                }`}
                aria-label={`Petak ${sq}`}
              >
                {/* chess.com-style yellow highlight */}
                {isSelected ? (
                  <div className="square-highlight" />
                ) : isLastMove ? (
                  <div className="square-highlight-soft" />
                ) : null}

                {isKingInCheck && <div className="square-check" />}

                {piece && (
                  <ChessPieceSvg
                    type={piece.type}
                    color={piece.color}
                    className="relative z-10 h-[86%] w-[86%]"
                  />
                )}

                {isLegalTarget && !isCaptureTarget && (
                  <span className="legal-dot z-10" />
                )}
                {isLegalTarget && isCaptureTarget && (
                  <span className="legal-capture-ring z-20" />
                )}

                {/* Coordinates, chess.com-style: ranks left, files bottom */}
                {fIdx === 0 && (
                  <span
                    className={`pointer-events-none absolute left-1 top-0.5 z-20 text-[9px] font-bold leading-none sm:text-[10px] ${
                      isLight ? 'coord-light' : 'coord-dark'
                    }`}
                  >
                    {rank}
                  </span>
                )}
                {rIdx === 7 && (
                  <span
                    className={`pointer-events-none absolute bottom-0.5 right-1 z-20 text-[9px] font-bold leading-none sm:text-[10px] ${
                      isLight ? 'coord-light' : 'coord-dark'
                    }`}
                  >
                    {file}
                  </span>
                )}
              </button>
            );
          })
        )}

        {/* SVG Arrows Overlay */}
        {showArrows && arrows.length > 0 && (
          <svg
            viewBox="0 0 800 800"
            className="pointer-events-none absolute inset-0 z-30 h-full w-full"
          >
            <defs>
              <marker id="arrow-emerald" markerWidth="4" markerHeight="4" refX="2.4" refY="2" orient="auto">
                <polygon points="0 0, 4 2, 0 4" fill="#059669" />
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
                  ? '#059669'
                  : arrow.color === 'red'
                  ? '#ef4444'
                  : '#f59e0b';

              return (
                <g key={`${arrow.from}-${arrow.to}-${idx}`} opacity="0.9">
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={x2}
                    y2={y2}
                    stroke="#0f172a"
                    strokeOpacity="0.22"
                    strokeWidth="14"
                    strokeLinecap="round"
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={x2}
                    y2={y2}
                    stroke={strokeColor}
                    strokeWidth="10"
                    strokeLinecap="round"
                    markerEnd={`url(#arrow-${arrow.color})`}
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Promotion Modal */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-[1.5rem] bg-slate-900/35 p-3 backdrop-blur-sm">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-2xl">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Pilih Promosi Pion
            </p>
            <div className="flex gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => handlePromotionSelect(promo)}
                  aria-label={`Promosi ${promo}`}
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-200 transition hover:bg-sky-50 hover:ring-sky-300 active:scale-95 sm:h-14 sm:w-14"
                >
                  <ChessPieceSvg
                    type={promo}
                    color={pendingPromotion.color}
                    className="h-9 w-9 sm:h-10 sm:w-10"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
