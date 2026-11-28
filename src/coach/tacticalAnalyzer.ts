import { Chess, Color, PieceSymbol, Square } from 'chess.js';

export const PIECE_NAMES_ID: Record<PieceSymbol, string> = {
  p: 'Pion',
  n: 'Kuda',
  b: 'Gajah',
  r: 'Benteng',
  q: 'Menteri',
  k: 'Raja',
};

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export interface HangingPieceInfo {
  square: Square;
  piece: PieceSymbol;
  color: Color;
  attackers: { square: Square; piece: PieceSymbol }[];
  defenders: { square: Square; piece: PieceSymbol }[];
  reason: 'undefended' | 'cheaper_attacker';
}

export interface DecodedMove {
  uci: string;
  san: string;
  from: Square;
  to: Square;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastle: boolean;
}

export function uciToMoveObj(uci: string): {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
} | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promotion = uci.length >= 5 ? (uci[4] as PieceSymbol) : undefined;
  return { from, to, promotion };
}

export function decodeUciMove(fen: string, uci: string): DecodedMove | null {
  const moveObj = uciToMoveObj(uci);
  if (!moveObj) return null;
  try {
    const chess = new Chess(fen);
    const result = chess.move(moveObj);
    if (!result) return null;
    return {
      uci,
      san: result.san,
      from: result.from,
      to: result.to,
      piece: result.piece,
      captured: result.captured,
      promotion: result.promotion,
      isCheck: chess.inCheck(),
      isCheckmate: chess.isCheckmate(),
      isCastle: result.isKingsideCastle() || result.isQueensideCastle(),
    };
  } catch {
    return null;
  }
}

export function pvToSanList(fen: string, pvUci: string[], maxMoves = 4): string[] {
  const chess = new Chess(fen);
  const sans: string[] = [];
  for (let i = 0; i < Math.min(pvUci.length, maxMoves); i++) {
    const moveObj = uciToMoveObj(pvUci[i]);
    if (!moveObj) break;
    try {
      const m = chess.move(moveObj);
      if (!m) break;
      sans.push(m.san);
    } catch {
      break;
    }
  }
  return sans;
}

/**
 * Find pieces belonging to `color` that are currently hanging
 * (attacked by opponent & undefended, OR attacked by a lower-value piece).
 */
export function findHangingPieces(chess: Chess, color: Color): HangingPieceInfo[] {
  const enemy: Color = color === 'w' ? 'b' : 'w';
  const board = chess.board();
  const hanging: HangingPieceInfo[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell || cell.color !== color || cell.type === 'k') continue;

      const sq = cell.square;
      const attackerSquares = chess.attackers(sq, enemy);
      if (attackerSquares.length === 0) continue;

      const defenderSquares = chess.attackers(sq, color);
      const attackers = attackerSquares
        .map((s) => ({ square: s, piece: chess.get(s)?.type ?? 'p' }))
        .sort((a, b) => PIECE_VALUES[a.piece] - PIECE_VALUES[b.piece]);
      const defenders = defenderSquares.map((s) => ({
        square: s,
        piece: chess.get(s)?.type ?? 'p',
      }));

      const lowestAttackerVal = PIECE_VALUES[attackers[0].piece];
      const targetVal = PIECE_VALUES[cell.type];

      if (defenders.length === 0) {
        hanging.push({
          square: sq,
          piece: cell.type,
          color,
          attackers,
          defenders,
          reason: 'undefended',
        });
      } else if (lowestAttackerVal < targetVal) {
        hanging.push({
          square: sq,
          piece: cell.type,
          color,
          attackers,
          defenders,
          reason: 'cheaper_attacker',
        });
      }
    }
  }

  return hanging.sort((a, b) => PIECE_VALUES[b.piece] - PIECE_VALUES[a.piece]);
}

/**
 * Check if moving a piece to `targetSquare` creates a fork against 2+ valuable/undefended enemy pieces.
 */
export function detectForkAfterMove(
  fenAfterMove: string,
  movedTo: Square,
  moverColor: Color
): { targets: { square: Square; piece: PieceSymbol }[] } | null {
  const chess = new Chess(fenAfterMove);
  const enemy: Color = moverColor === 'w' ? 'b' : 'w';
  const movedPiece = chess.get(movedTo);
  if (!movedPiece) return null;

  const board = chess.board();
  const targets: { square: Square; piece: PieceSymbol }[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell || cell.color !== enemy) continue;
      if (cell.type === 'p') continue; // ignore pawns as primary fork targets

      const attackers = chess.attackers(cell.square, moverColor);
      if (attackers.includes(movedTo)) {
        const isKing = cell.type === 'k';
        const isHigherOrEqual = PIECE_VALUES[cell.type] >= PIECE_VALUES[movedPiece.type];
        const isUndefended = chess.attackers(cell.square, enemy).length === 0;
        if (isKing || isHigherOrEqual || isUndefended) {
          targets.push({ square: cell.square, piece: cell.type });
        }
      }
    }
  }

  if (targets.length >= 2) {
    return { targets };
  }
  return null;
}

/**
 * Check if a move weakened King safety (e.g., lost castling rights without castling,
 * or exposed King to checks/open files).
 */
export function checkKingSafetyChange(
  fenBefore: string,
  fenAfter: string,
  moverColor: Color
): string | null {
  const before = new Chess(fenBefore);
  const after = new Chess(fenAfter);

  const beforeRights = before.getCastlingRights(moverColor);
  const afterRights = after.getCastlingRights(moverColor);

  const hadCastling = beforeRights.k || beforeRights.q;
  const hasCastling = afterRights.k || afterRights.q;

  if (hadCastling && !hasCastling) {
    // Check if the move itself was castling
    const kingBefore = before.findPiece({ type: 'k', color: moverColor })[0];
    const kingAfter = after.findPiece({ type: 'k', color: moverColor })[0];
    if (kingBefore && kingAfter) {
      const fileDiff = Math.abs(kingBefore.charCodeAt(0) - kingAfter.charCodeAt(0));
      if (fileDiff < 2) {
        return 'Langkah ini menghilangkan hak rokade sehingga Raja tertahan di tengah papan yang rawan serangan.';
      }
    }
  }

  return null;
}
