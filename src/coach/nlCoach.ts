import { Chess, Color, Square } from 'chess.js';
import {
  EngineAnalysis,
  evalForColor,
  formatEval,
} from '../engine/stockfishService';
import {
  checkKingSafetyChange,
  decodeUciMove,
  detectForkAfterMove,
  findHangingPieces,
  PIECE_NAMES_ID,
  PIECE_VALUES,
  pvToSanList,
} from './tacticalAnalyzer';

export type MoveQuality = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface BoardArrow {
  from: Square;
  to: Square;
  color: 'emerald' | 'red' | 'amber';
  label?: string;
}

export interface CoachFeedback {
  moveNumber: number;
  moverColor: Color;
  playedSan: string;
  playedUci: string;
  quality: MoveQuality;
  qualityLabel: string;
  cpLoss: number;
  evalBefore: string;
  evalAfter: string;
  headline: string;
  whyBad: string;
  opponentThreat: string;
  threatLineSan: string[];
  betterAlternative: string;
  bestMoveSan: string;
  bestLineSan: string[];
  arrows: BoardArrow[];
}

const QUALITY_META: Record<MoveQuality, { label: string }> = {
  best: { label: 'Langkah Terbaik' },
  good: { label: 'Langkah Bagus' },
  inaccuracy: { label: 'Kurang Akurat' },
  mistake: { label: 'Kesalahan' },
  blunder: { label: 'Blunder!' },
};

export function classifyMove(
  cpLoss: number,
  playedUci: string,
  bestUci: string,
  evalBeforeForMover: number,
  evalAfterForMover: number
): MoveQuality {
  if (playedUci === bestUci || cpLoss <= 15) return 'best';
  if (cpLoss <= 45) return 'good';
  // If missed mate or walked into mate
  if (evalBeforeForMover > 5000 && evalAfterForMover < 2000) return 'blunder';
  if (evalAfterForMover < -5000 && evalBeforeForMover > -2000) return 'blunder';
  if (cpLoss <= 110) return 'inaccuracy';
  if (cpLoss <= 250) return 'mistake';
  return 'blunder';
}

export function generateCoachFeedback(params: {
  fenBefore: string;
  fenAfter: string;
  playedUci: string;
  moveNumber: number;
  moverColor: Color;
  beforeAnalysis: EngineAnalysis;
  afterAnalysis: EngineAnalysis;
}): CoachFeedback {
  const {
    fenBefore,
    fenAfter,
    playedUci,
    moveNumber,
    moverColor,
    beforeAnalysis,
    afterAnalysis,
  } = params;

  const playedMove = decodeUciMove(fenBefore, playedUci);
  const playedSan = playedMove?.san ?? playedUci;
  const bestMoveUci = beforeAnalysis.bestMove || playedUci;
  const bestMove = decodeUciMove(fenBefore, bestMoveUci);
  const bestMoveSan = bestMove?.san ?? bestMoveUci;

  const scoreBefore = evalForColor(beforeAnalysis.cp, beforeAnalysis.mate, moverColor);
  const scoreAfter = evalForColor(afterAnalysis.cp, afterAnalysis.mate, moverColor);
  const cpLoss = Math.max(0, scoreBefore - scoreAfter);

  const quality = classifyMove(
    cpLoss,
    playedUci,
    bestMoveUci,
    scoreBefore,
    scoreAfter
  );

  const evalBeforeStr = formatEval(beforeAnalysis.cp, beforeAnalysis.mate);
  const evalAfterStr = formatEval(afterAnalysis.cp, afterAnalysis.mate);

  const chessBefore = new Chess(fenBefore);
  const chessAfter = new Chess(fenAfter);

  const threatUci = afterAnalysis.bestMove;
  const threatMove = threatUci ? decodeUciMove(fenAfter, threatUci) : null;
  const threatLineSan = pvToSanList(fenAfter, afterAnalysis.pv, 4);
  const bestLineSan = pvToSanList(fenBefore, beforeAnalysis.pv, 4);

  // Build arrows
  const arrows: BoardArrow[] = [];
  if (quality !== 'best' && quality !== 'good') {
    if (playedMove) {
      arrows.push({ from: playedMove.from, to: playedMove.to, color: 'amber', label: playedSan });
    }
    if (threatMove) {
      arrows.push({ from: threatMove.from, to: threatMove.to, color: 'red', label: threatMove.san });
    }
    if (bestMove && bestMoveUci !== playedUci) {
      arrows.push({ from: bestMove.from, to: bestMove.to, color: 'emerald', label: bestMoveSan });
    }
  } else if (bestMove) {
    arrows.push({ from: bestMove.from, to: bestMove.to, color: 'emerald', label: bestMoveSan });
  }

  // 1. Build "Mengapa langkah ini buruk" (whyBad)
  const whyBad = buildWhyBadExplanation({
    quality,
    cpLoss,
    playedSan,
    playedMove,
    bestMove,
    bestMoveSan,
    chessBefore,
    chessAfter,
    fenBefore,
    fenAfter,
    moverColor,
    scoreBefore,
    scoreAfter,
    beforeAnalysis,
    afterAnalysis,
  });

  // 2. Build "Apa ancaman lawan" (opponentThreat)
  const opponentThreat = buildOpponentThreatExplanation({
    quality,
    fenAfter,
    threatMove,
    threatLineSan,
    moverColor,
    afterAnalysis,
  });

  // 3. Build "Langkah alternatif yang lebih baik" (betterAlternative)
  const betterAlternative = buildBetterAlternativeExplanation({
    quality,
    fenBefore,
    bestMove,
    bestMoveSan,
    bestLineSan,
    playedSan,
    moverColor,
    beforeAnalysis,
  });

  const headline = buildHeadline(quality, playedSan, bestMoveSan, cpLoss);

  return {
    moveNumber,
    moverColor,
    playedSan,
    playedUci,
    quality,
    qualityLabel: QUALITY_META[quality].label,
    cpLoss,
    evalBefore: evalBeforeStr,
    evalAfter: evalAfterStr,
    headline,
    whyBad,
    opponentThreat,
    threatLineSan,
    betterAlternative,
    bestMoveSan,
    bestLineSan,
    arrows,
  };
}

function buildHeadline(
  quality: MoveQuality,
  playedSan: string,
  bestMoveSan: string,
  cpLoss: number
): string {
  const pawnLoss = (cpLoss / 100).toFixed(1);
  switch (quality) {
    case 'best':
      return `${playedSan} adalah langkah terbaik di posisi ini!`;
    case 'good':
      return `${playedSan} adalah langkah yang solid dan menjaga keseimbangan posisi.`;
    case 'inaccuracy':
      return `${playedSan} kurang akurat (kehilangan ~${pawnLoss} pion). ${bestMoveSan} lebih presisi.`;
    case 'mistake':
      return `${playedSan} adalah kesalahan yang merugikan (~${pawnLoss} pion). Seharusnya ${bestMoveSan}.`;
    case 'blunder':
      return `${playedSan} adalah blunder berat! Posisi berbalik menguntungkan lawan.`;
  }
}

function buildWhyBadExplanation(ctx: {
  quality: MoveQuality;
  cpLoss: number;
  playedSan: string;
  playedMove: ReturnType<typeof decodeUciMove>;
  bestMove: ReturnType<typeof decodeUciMove>;
  bestMoveSan: string;
  chessBefore: Chess;
  chessAfter: Chess;
  fenBefore: string;
  fenAfter: string;
  moverColor: Color;
  scoreBefore: number;
  scoreAfter: number;
  beforeAnalysis: EngineAnalysis;
  afterAnalysis: EngineAnalysis;
}): string {
  const {
    quality,
    cpLoss,
    playedSan,
    playedMove,
    bestMove,
    bestMoveSan,
    chessAfter,
    fenBefore,
    fenAfter,
    moverColor,
    scoreBefore,
    scoreAfter,
    beforeAnalysis,
    afterAnalysis,
  } = ctx;

  if (quality === 'best') {
    return `Langkah ${playedSan} mempertahankan evaluasi optimal (${formatEval(afterAnalysis.cp, afterAnalysis.mate)}) tanpa memberikan celah taktis kepada lawan.`;
  }
  if (quality === 'good') {
    return `Langkah ${playedSan} masih cukup baik (hanya selisih ${(cpLoss / 100).toFixed(1)} pion dari pilihan utama ${bestMoveSan}) dan tidak menciptakan kelemahan fatal.`;
  }

  const reasons: string[] = [];

  // Check if player walked into forced mate
  if (afterAnalysis.mate !== null) {
    const enemyMates =
      (moverColor === 'w' && afterAnalysis.mate < 0) ||
      (moverColor === 'b' && afterAnalysis.mate > 0);
    if (enemyMates) {
      reasons.push(
        `Langkah ${playedSan} membuka jalur skakmat paksa bagi lawan dalam ${Math.abs(afterAnalysis.mate)} langkah.`
      );
    }
  }

  // Check if player missed forced mate
  if (beforeAnalysis.mate !== null) {
    const playerHadMate =
      (moverColor === 'w' && beforeAnalysis.mate > 0) ||
      (moverColor === 'b' && beforeAnalysis.mate < 0);
    if (playerHadMate && afterAnalysis.mate === null) {
      reasons.push(
        `Kamu melewatkan skakmat dalam ${Math.abs(beforeAnalysis.mate)} langkah yang tersedia lewat ${bestMoveSan}.`
      );
    }
  }

  // Check if moved piece or another piece became hanging
  const hangingPieces = findHangingPieces(chessAfter, moverColor);
  if (hangingPieces.length > 0) {
    const topHanging = hangingPieces[0];
    const pieceName = PIECE_NAMES_ID[topHanging.piece];
    const attackerName = PIECE_NAMES_ID[topHanging.attackers[0].piece];
    if (playedMove && topHanging.square === playedMove.to) {
      if (topHanging.reason === 'undefended') {
        reasons.push(
          `Kamu menempatkan ${pieceName} di petak ${topHanging.square} tanpa penjagaan, padahal petak itu diserang oleh ${attackerName} lawan di ${topHanging.attackers[0].square}.`
        );
      } else {
        reasons.push(
          `${pieceName} di ${topHanging.square} menjadi sasaran empuk karena diserang oleh ${attackerName} lawan (bernilai lebih rendah) di ${topHanging.attackers[0].square}.`
        );
      }
    } else {
      reasons.push(
        `Langkah ${playedSan} meninggalkan ${pieceName} kamu di ${topHanging.square} dalam kondisi ${
          topHanging.reason === 'undefended' ? 'tidak terjaga (hanging)' : 'kalah nilai tukar'
        } dari serangan ${attackerName} di ${topHanging.attackers[0].square}.`
      );
    }
  }

  // Check king safety / castling rights lost
  const kingSafetyMsg = checkKingSafetyChange(fenBefore, fenAfter, moverColor);
  if (kingSafetyMsg) {
    reasons.push(kingSafetyMsg);
  }

  // Check if missed winning capture
  if (bestMove?.captured && (!playedMove?.captured || PIECE_VALUES[bestMove.captured] > PIECE_VALUES[playedMove.captured])) {
    reasons.push(
      `Kamu melewatkan kesempatan memenangkan ${PIECE_NAMES_ID[bestMove.captured]} lawan di ${bestMove.to} dengan ${bestMoveSan}.`
    );
  }

  // Fallback positional/tactical explanation if none of the specific patterns triggered
  if (reasons.length === 0) {
    const pawnLoss = (cpLoss / 100).toFixed(1);
    if (scoreBefore > 100 && scoreAfter < 20) {
      reasons.push(
        `Langkah ${playedSan} menyia-nyiakan keunggulan posisional/taktis yang sudah kamu bangun (turun ${pawnLoss} pion) dan memberi lawan tempo untuk mengambil alih inisiatif.`
      );
    } else {
      reasons.push(
        `Langkah ${playedSan} mengurangi koordinasi perwira dan melemahkan kontrol petak penting, sehingga evaluasi posisi turun sekitar ${pawnLoss} pion.`
      );
    }
  }

  return reasons.join(' ');
}

function buildOpponentThreatExplanation(ctx: {
  quality: MoveQuality;
  fenAfter: string;
  threatMove: ReturnType<typeof decodeUciMove>;
  threatLineSan: string[];
  moverColor: Color;
  afterAnalysis: EngineAnalysis;
}): string {
  const { quality, fenAfter, threatMove, threatLineSan, moverColor, afterAnalysis } = ctx;
  const enemyColor: Color = moverColor === 'w' ? 'b' : 'w';

  if (!threatMove) {
    return 'Tidak ada ancaman taktis langsung dari lawan pada posisi ini.';
  }

  const pieceName = PIECE_NAMES_ID[threatMove.piece];

  // Check if opponent's reply delivers checkmate or forced mate
  if (threatMove.isCheckmate) {
    return `BAHAYA SKAKMAT: Lawan bisa langsung membalas dengan ${threatMove.san} (${pieceName} ke ${threatMove.to}) dan langsung skakmat!`;
  }

  const parts: string[] = [];

  if (afterAnalysis.mate !== null) {
    const enemyMates =
      (moverColor === 'w' && afterAnalysis.mate < 0) ||
      (moverColor === 'b' && afterAnalysis.mate > 0);
    if (enemyMates) {
      parts.push(
        `Lawan memiliki ancaman skakmat dalam ${Math.abs(afterAnalysis.mate)} langkah dimulai dengan ${threatMove.san}.`
      );
    }
  }

  // Simulate opponent's threat move
  const afterThreatChess = new Chess(fenAfter);
  const sim = afterThreatChess.move({
    from: threatMove.from,
    to: threatMove.to,
    promotion: threatMove.promotion,
  });

  if (sim) {
    const fenAfterThreat = afterThreatChess.fen();
    const fork = detectForkAfterMove(fenAfterThreat, threatMove.to, enemyColor);

    if (threatMove.captured) {
      const capturedName = PIECE_NAMES_ID[threatMove.captured];
      parts.push(
        `Lawan mengancam langsung memakan ${capturedName} kamu di ${threatMove.to} dengan ${threatMove.san}${
          threatMove.isCheck ? ' disertai skak!' : '.'
        }`
      );
    } else if (fork) {
      const targetNames = fork.targets
        .map((t) => `${PIECE_NAMES_ID[t.piece]} (${t.square})`)
        .join(' dan ');
      parts.push(
        `Lawan mengancam ${threatMove.san} (${pieceName} ke ${threatMove.to}) yang melakukan garpuan (fork) sekaligus ke ${targetNames}!`
      );
    } else if (threatMove.isCheck) {
      parts.push(
        `Lawan dapat melancarkan skak berbahaya melalui ${threatMove.san} (${pieceName} ke ${threatMove.to}) untuk memaksa Raja bergerak dan mengacaukan pertahanan.`
      );
    } else if (quality === 'best' || quality === 'good') {
      parts.push(
        `Balasan terbaik lawan adalah ${threatMove.san} (${pieceName} ke ${threatMove.to}) untuk menjaga keseimbangan permainan.`
      );
    } else {
      parts.push(
        `Lawan dapat memanfaatkan celah ini dengan ${threatMove.san} (${pieceName} ke ${threatMove.to}) yang menekan posisi kamu dan merebut inisiatif.`
      );
    }
  }

  if (threatLineSan.length > 1) {
    parts.push(`Kelanjutan ancaman utama: ${threatLineSan.join(' ')}.`);
  }

  return parts.join(' ');
}

function buildBetterAlternativeExplanation(ctx: {
  quality: MoveQuality;
  fenBefore: string;
  bestMove: ReturnType<typeof decodeUciMove>;
  bestMoveSan: string;
  bestLineSan: string[];
  playedSan: string;
  moverColor: Color;
  beforeAnalysis: EngineAnalysis;
}): string {
  const {
    quality,
    fenBefore,
    bestMove,
    bestMoveSan,
    bestLineSan,
    playedSan,
    moverColor,
    beforeAnalysis,
  } = ctx;

  if (!bestMove) {
    return `Teruskan pengembangan perwira dan jaga keamanan Raja.`;
  }

  if (quality === 'best') {
    return `Kamu sudah memainkan langkah paling akurat (${playedSan}).${
      bestLineSan.length > 1 ? ` Rencana lanjutan yang disarankan: ${bestLineSan.join(' ')}.` : ''
    }`;
  }

  const pieceName = PIECE_NAMES_ID[bestMove.piece];
  const reasons: string[] = [];

  if (bestMove.isCheckmate) {
    return `Mainkan ${bestMoveSan}! Langkah ini langsung menghasilkan skakmat dan memenangkan permainan seketika.`;
  }

  if (bestMove.isCastle) {
    reasons.push(
      `Sebaiknya lakukan rokade (${bestMoveSan}) untuk segera mengamankan Raja ke sisi papan dan mengaktifkan Benteng.`
    );
  } else if (bestMove.captured) {
    const capName = PIECE_NAMES_ID[bestMove.captured];
    reasons.push(
      `Sebaiknya mainkan ${bestMoveSan} untuk langsung merebut ${capName} lawan di ${bestMove.to}${
        bestMove.isCheck ? ' sekaligus memberi skak' : ''
      }.`
    );
  } else {
    // Check if best move creates a fork
    const simChess = new Chess(fenBefore);
    const sim = simChess.move({
      from: bestMove.from,
      to: bestMove.to,
      promotion: bestMove.promotion,
    });
    const fork = sim ? detectForkAfterMove(simChess.fen(), bestMove.to, moverColor) : null;

    if (fork) {
      const targetNames = fork.targets
        .map((t) => `${PIECE_NAMES_ID[t.piece]} (${t.square})`)
        .join(' & ');
      reasons.push(
        `Sebaiknya mainkan ${bestMoveSan}! Langkah ini menggerakkan ${pieceName} ke ${bestMove.to} dan menciptakan garpuan berbahaya ke ${targetNames}.`
      );
    } else if (bestMove.isCheck) {
      reasons.push(
        `Sebaiknya mainkan ${bestMoveSan} untuk memberi skak dengan ${pieceName} di ${bestMove.to}, memaksa lawan bertahan dan merebut tempo.`
      );
    } else {
      reasons.push(
        `Sebaiknya mainkan ${bestMoveSan} (${pieceName} ke ${bestMove.to}). Langkah ini menjaga koordinasi perwira, mengontrol petak kunci, dan mempertahankan evaluasi (${formatEval(
          beforeAnalysis.cp,
          beforeAnalysis.mate
        )}).`
      );
    }
  }

  if (bestLineSan.length > 1) {
    reasons.push(`Variasi lanjutan terbaik: ${bestLineSan.join(' ')}.`);
  }

  return reasons.join(' ');
}
