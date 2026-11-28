import { Chess, Color, Square } from 'chess.js';
import {
  EngineAnalysis,
  evalForColor,
  stockfishService,
} from '../engine/stockfishService';
import {
  CoachFeedback,
  generateCoachFeedback,
  MoveQuality,
} from '../coach/nlCoach';

export type ReviewClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface ReviewedMove {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  fenBefore: string;
  fenAfter: string;
  cpBefore: number | null;
  mateBefore: number | null;
  cpAfter: number | null;
  mateAfter: number | null;
  winPercentWhite: number; // 0..100 from White's perspective
  cpLoss: number;
  accuracy: number;
  classification: ReviewClassification;
  feedback: CoachFeedback;
}

export interface GameHeaders {
  white: string;
  black: string;
  result: string;
  event: string;
  date: string;
  whiteElo?: string;
  blackElo?: string;
}

export interface GameReviewResult {
  headers: GameHeaders;
  initialFen: string;
  moves: ReviewedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteEstimatedElo: number;
  blackEstimatedElo: number;
  counts: {
    w: Record<ReviewClassification, number>;
    b: Record<ReviewClassification, number>;
  };
  keyMoments: number[];
}

export interface ExternalGameSummary {
  id: string;
  source: 'chess.com' | 'lichess';
  white: string;
  black: string;
  result: string;
  timeClass: string;
  date: string;
  pgn: string;
}

export const SAMPLE_PGNS: { id: string; title: string; subtitle: string; pgn: string }[] = [
  {
    id: 'opera-game',
    title: 'Opera Game (Morphy 1858)',
    subtitle: 'Klasik taktik cepat & pengorbanan brilian',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'blunder-trap',
    title: 'Jebakan Pembukaan & Blunder',
    subtitle: 'Cocok untuk melihat deteksi blunder & ancaman lawan',
    pgn: `[Event "Latihan Taktik"]
[White "Pemain Putih"]
[Black "Pemain Hitam"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5 9. exd5 Nxd5 10. Qb3 Nce7 11. O-O O-O 12. Rfe1 c6 13. Ne4 Qb6 14. Nc5 Qxb3 15. Bxb3 b6 16. Nd3 Be6 17. Ng5 Bf5 18. Ne5 f6 19. Nxc6 Nxc6 20. Bxd5+ 1-0`,
  },
];

const PIECE_MATERIAL: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function getMaterialForColor(fen: string, color: Color): number {
  const chess = new Chess(fen);
  let total = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) {
        total += PIECE_MATERIAL[sq.type] ?? 0;
      }
    }
  }
  return total;
}

/**
 * Convert centipawns / mate (from White's perspective) to White's win percentage (0..100).
 */
export function evalToWinPercent(cp: number | null, mate: number | null): number {
  if (mate !== null) {
    return mate > 0 ? 99.5 : 0.5;
  }
  const clamped = Math.max(-1500, Math.min(1500, cp ?? 0));
  const win = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0.5, Math.min(99.5, win));
}

function computeMoveAccuracy(winLossPercent: number): number {
  const loss = Math.max(0, winLossPercent);
  const acc = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

function estimateEloFromAccuracy(avgAccuracy: number): number {
  // Heuristic mapping: 50% -> ~750, 75% -> ~1350, 88% -> ~1850, 95% -> ~2350
  const clamped = Math.max(30, Math.min(99, avgAccuracy));
  return Math.round(450 + Math.pow(clamped / 100, 2.4) * 2150);
}

function classifyForReview(params: {
  baseQuality: MoveQuality;
  playedUci: string;
  bestUci: string;
  cpLoss: number;
  fenBefore: string;
  fenAfter: string;
  moverColor: Color;
  scoreBeforeForMover: number;
  scoreAfterForMover: number;
}): ReviewClassification {
  const {
    baseQuality,
    playedUci,
    bestUci,
    cpLoss,
    fenBefore,
    fenAfter,
    moverColor,
    scoreBeforeForMover,
    scoreAfterForMover,
  } = params;

  const matDiffBefore =
    getMaterialForColor(fenBefore, moverColor) -
    getMaterialForColor(fenBefore, moverColor === 'w' ? 'b' : 'w');
  const matDiffAfter =
    getMaterialForColor(fenAfter, moverColor) -
    getMaterialForColor(fenAfter, moverColor === 'w' ? 'b' : 'w');

  // Brilliant: played top/near-top move, sacrificed material or entered sharp sacrifice, and kept strong/equal eval
  if (
    cpLoss <= 20 &&
    matDiffAfter < matDiffBefore &&
    scoreAfterForMover >= -40 &&
    scoreBeforeForMover < 800
  ) {
    return 'brilliant';
  }

  // Great: found the exact best move in a critical or sharp position
  if (
    playedUci === bestUci &&
    cpLoss === 0 &&
    Math.abs(scoreBeforeForMover) < 600 &&
    scoreAfterForMover >= scoreBeforeForMover - 5
  ) {
    // Promote ~sharp best moves (captures, checks, promotions) to 'great'
    const chessAfter = new Chess(fenAfter);
    if (chessAfter.inCheck()) {
      return 'great';
    }
  }

  return baseQuality;
}

function createEmptyCounts(): Record<ReviewClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

export async function analyzeFullGame(params: {
  pgn: string;
  depth?: number;
  signal?: AbortSignal;
  onProgress?: (currentPly: number, totalPlies: number, currentMoveSan: string) => void;
  getCachedAnalysis?: (fen: string, depth: number) => Promise<EngineAnalysis>;
}): Promise<GameReviewResult> {
  const { pgn, depth = 10, signal, onProgress } = params;
  const analyze =
    params.getCachedAnalysis ??
    ((fen: string, d: number) => stockfishService.analyzePosition(fen, d));

  const game = new Chess();
  game.loadPgn(pgn);

  const rawMoves = game.history({ verbose: true });
  if (rawMoves.length === 0) {
    throw new Error('PGN tidak memiliki langkah untuk dianalisis.');
  }

  const rawHeaders = game.getHeaders();
  const headers: GameHeaders = {
    white: rawHeaders.White || 'Putih',
    black: rawHeaders.Black || 'Hitam',
    result: rawHeaders.Result || '*',
    event: rawHeaders.Event || 'Permainan Catur',
    date: rawHeaders.Date || '-',
    whiteElo: rawHeaders.WhiteElo,
    blackElo: rawHeaders.BlackElo,
  };

  const initialFen = rawMoves[0].before;
  const totalPlies = rawMoves.length;

  // Analyze starting position first
  let prevAnalysis = await analyze(initialFen, depth);
  if (signal?.aborted) throw new Error('Analisis dibatalkan.');

  const reviewedMoves: ReviewedMove[] = [];
  const counts = {
    w: createEmptyCounts(),
    b: createEmptyCounts(),
  };
  const accuracies: { w: number[]; b: number[] } = { w: [], b: [] };

  for (let i = 0; i < totalPlies; i++) {
    if (signal?.aborted) throw new Error('Analisis dibatalkan.');

    const mv = rawMoves[i];
    onProgress?.(i + 1, totalPlies, mv.san);

    const fenBefore = mv.before;
    const fenAfter = mv.after;
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
    const moveNumber = Math.floor(i / 2) + 1;

    const afterChess = new Chess(fenAfter);
    let afterAnalysis: EngineAnalysis;

    if (afterChess.isCheckmate()) {
      afterAnalysis = {
        fen: fenAfter,
        bestMove: '',
        cp: null,
        mate: mv.color === 'w' ? 0 : 0,
        pv: [],
        depth,
      };
    } else if (afterChess.isDraw()) {
      afterAnalysis = {
        fen: fenAfter,
        bestMove: '',
        cp: 0,
        mate: null,
        pv: [],
        depth,
      };
    } else {
      afterAnalysis = await analyze(fenAfter, depth);
    }

    if (signal?.aborted) throw new Error('Analisis dibatalkan.');

    const scoreBefore = evalForColor(prevAnalysis.cp, prevAnalysis.mate, mv.color);
    const scoreAfter = evalForColor(afterAnalysis.cp, afterAnalysis.mate, mv.color);
    const cpLoss = Math.max(0, scoreBefore - scoreAfter);

    const winBeforeWhite = evalToWinPercent(prevAnalysis.cp, prevAnalysis.mate);
    const winAfterWhite = evalToWinPercent(afterAnalysis.cp, afterAnalysis.mate);

    const winBeforeMover = mv.color === 'w' ? winBeforeWhite : 100 - winBeforeWhite;
    const winAfterMover = mv.color === 'w' ? winAfterWhite : 100 - winAfterWhite;
    const moveAcc = computeMoveAccuracy(winBeforeMover - winAfterMover);

    const feedback = generateCoachFeedback({
      fenBefore,
      fenAfter,
      playedUci: uci,
      moveNumber,
      moverColor: mv.color,
      beforeAnalysis: prevAnalysis,
      afterAnalysis,
    });

    const classification = classifyForReview({
      baseQuality: feedback.quality,
      playedUci: uci,
      bestUci: prevAnalysis.bestMove || uci,
      cpLoss,
      fenBefore,
      fenAfter,
      moverColor: mv.color,
      scoreBeforeForMover: scoreBefore,
      scoreAfterForMover: scoreAfter,
    });

    counts[mv.color][classification] += 1;
    accuracies[mv.color].push(moveAcc);

    reviewedMoves.push({
      ply: i,
      moveNumber,
      color: mv.color,
      san: mv.san,
      uci,
      from: mv.from,
      to: mv.to,
      fenBefore,
      fenAfter,
      cpBefore: prevAnalysis.cp,
      mateBefore: prevAnalysis.mate,
      cpAfter: afterAnalysis.cp,
      mateAfter: afterAnalysis.mate,
      winPercentWhite: winAfterWhite,
      cpLoss,
      accuracy: Math.round(moveAcc * 10) / 10,
      classification,
      feedback,
    });

    prevAnalysis = afterAnalysis;
  }

  const avg = (arr: number[]) =>
    arr.length === 0 ? 100 : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

  const whiteAccuracy = avg(accuracies.w);
  const blackAccuracy = avg(accuracies.b);

  // Pick up to 5 key moments (blunders, mistakes, or brilliant moves sorted by cpLoss)
  const keyMoments = reviewedMoves
    .filter((m) => m.classification === 'blunder' || m.classification === 'mistake' || m.classification === 'brilliant')
    .sort((a, b) => b.cpLoss - a.cpLoss)
    .slice(0, 5)
    .map((m) => m.ply)
    .sort((a, b) => a - b);

  return {
    headers,
    initialFen,
    moves: reviewedMoves,
    whiteAccuracy,
    blackAccuracy,
    whiteEstimatedElo: estimateEloFromAccuracy(whiteAccuracy),
    blackEstimatedElo: estimateEloFromAccuracy(blackAccuracy),
    counts,
    keyMoments,
  };
}

export async function fetchRecentChessComGames(username: string): Promise<ExternalGameSummary[]> {
  const cleanUser = username.trim().toLowerCase();
  if (!cleanUser) throw new Error('Masukkan username Chess.com.');

  const archivesRes = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(cleanUser)}/games/archives`);
  if (!archivesRes.ok) {
    throw new Error(`Username "${username}" tidak ditemukan di Chess.com.`);
  }
  const archivesData = (await archivesRes.json()) as { archives?: string[] };
  const archives = archivesData.archives ?? [];
  if (archives.length === 0) {
    throw new Error('Tidak ada riwayat permainan ditemukan.');
  }

  const latestArchiveUrl = archives[archives.length - 1];
  const gamesRes = await fetch(latestArchiveUrl);
  if (!gamesRes.ok) throw new Error('Gagal mengambil daftar permainan Chess.com.');
  const gamesData = (await gamesRes.json()) as {
    games?: Array<{
      url: string;
      pgn?: string;
      time_class?: string;
      end_time?: number;
      white?: { username: string; result: string };
      black?: { username: string; result: string };
    }>;
  };

  const games = (gamesData.games ?? []).filter((g) => Boolean(g.pgn)).reverse().slice(0, 8);
  return games.map((g, idx) => ({
    id: g.url || `cc-${idx}`,
    source: 'chess.com',
    white: g.white?.username ?? 'Putih',
    black: g.black?.username ?? 'Hitam',
    result: `${g.white?.result ?? '?'} vs ${g.black?.result ?? '?'}`,
    timeClass: g.time_class ?? 'chess',
    date: g.end_time ? new Date(g.end_time * 1000).toLocaleDateString('id-ID') : '-',
    pgn: g.pgn!,
  }));
}

export async function fetchRecentLichessGames(username: string): Promise<ExternalGameSummary[]> {
  const cleanUser = username.trim();
  if (!cleanUser) throw new Error('Masukkan username Lichess.');

  const res = await fetch(
    `https://lichess.org/api/games/user/${encodeURIComponent(cleanUser)}?max=8&pgnInJson=true`,
    { headers: { Accept: 'application/x-ndjson' } }
  );
  if (!res.ok) {
    throw new Error(`Username "${username}" tidak ditemukan di Lichess.`);
  }
  const text = await res.text();
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('Tidak ada riwayat permainan ditemukan.');
  }

  return lines.map((line, idx) => {
    const obj = JSON.parse(line) as {
      id?: string;
      speed?: string;
      createdAt?: number;
      winner?: 'white' | 'black';
      status?: string;
      pgn?: string;
      players?: {
        white?: { user?: { name?: string } };
        black?: { user?: { name?: string } };
      };
    };
    const result =
      obj.winner === 'white' ? '1-0' : obj.winner === 'black' ? '0-1' : obj.status ?? '½-½';
    return {
      id: obj.id || `li-${idx}`,
      source: 'lichess',
      white: obj.players?.white?.user?.name ?? 'Putih',
      black: obj.players?.black?.user?.name ?? 'Hitam',
      result,
      timeClass: obj.speed ?? 'chess',
      date: obj.createdAt ? new Date(obj.createdAt).toLocaleDateString('id-ID') : '-',
      pgn: obj.pgn ?? '',
    };
  }).filter((g) => Boolean(g.pgn));
}
