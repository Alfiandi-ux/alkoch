import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Bot,
  Cpu,
  Crown,
  FileCode2,
  RotateCcw,
  Swords,
} from 'lucide-react';
import { ChessBoard } from './components/ChessBoard';
import { EvalBar } from './components/EvalBar';
import { CoachPanel, MultiPvLineDisplay } from './components/CoachPanel';
import { GameReviewPanel } from './components/GameReviewPanel';
import {
  EngineAnalysis,
  formatEval,
  stockfishService,
} from './engine/stockfishService';
import { BoardArrow, CoachFeedback, generateCoachFeedback } from './coach/nlCoach';
import { detectOpening } from './coach/openingBook';
import { COACH_SCENARIOS } from './data/scenarios';
import {
  decodeUciMove,
  PIECE_NAMES_ID,
  pvToSanList,
  uciToMoveObj,
} from './coach/tacticalAnalyzer';
import { analyzeFullGame, GameReviewResult } from './review/gameReview';

type AppMode = 'vs-ai' | 'analysis' | 'review';

interface HistoryEntry {
  fenBefore: string;
  fenAfter: string;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: Color;
  moveNumber: number;
  feedback?: CoachFeedback;
}

const QUALITY_DOT: Record<string, string> = {
  best: 'bg-emerald-400',
  good: 'bg-sky-400',
  inaccuracy: 'bg-amber-300',
  mistake: 'bg-orange-400',
  blunder: 'bg-rose-500',
};

export function App() {
  const [mode, setMode] = useState<AppMode>('vs-ai');
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [orientation, setOrientation] = useState<Color>('w');
  const [depth, setDepth] = useState<number>(12);
  const [aiElo, setAiElo] = useState<number | null>(1400);

  const [fen, setFen] = useState<string>(COACH_SCENARIOS[0].fen);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState<number | null>(null);

  const [currentEval, setCurrentEval] = useState<{ cp: number | null; mate: number | null }>({
    cp: 20,
    mate: null,
  });
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [showArrows, setShowArrows] = useState<boolean>(true);

  const [showImport, setShowImport] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);

  // Chessis-style Game Review state
  const [reviewResult, setReviewResult] = useState<GameReviewResult | null>(null);
  const [activeReviewPly, setActiveReviewPly] = useState<number>(-1);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [reviewProgress, setReviewProgress] = useState<{
    current: number;
    total: number;
    san: string;
  } | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const reviewAbortRef = useRef<AbortController | null>(null);

  // PV Preview & Hint state
  const [pvPreview, setPvPreview] = useState<{
    key: string;
    fen: string;
    lastMove: { from: Square; to: Square };
  } | null>(null);
  const [hintState, setHintState] = useState<{
    text: string;
    arrow?: BoardArrow;
  } | null>(null);
  const [isHintLoading, setIsHintLoading] = useState<boolean>(false);
  const [multiPvLines, setMultiPvLines] = useState<MultiPvLineDisplay[]>([]);
  const [isMultiPvLoading, setIsMultiPvLoading] = useState<boolean>(false);

  // Cache pre-move engine analysis keyed by FEN so we don't re-analyze needlessly
  const evalCacheRef = useRef<Map<string, EngineAnalysis>>(new Map());
  const sessionTokenRef = useRef<number>(0);

  // Derived board state depending on whether we're in Review Mode with a loaded result
  const isReviewActive = mode === 'review' && reviewResult !== null;

  const displayedFen = useMemo(() => {
    if (pvPreview) return pvPreview.fen;
    if (isReviewActive && reviewResult) {
      if (activeReviewPly >= 0 && reviewResult.moves[activeReviewPly]) {
        return reviewResult.moves[activeReviewPly].fenAfter;
      }
      return reviewResult.initialFen;
    }
    return fen;
  }, [pvPreview, isReviewActive, reviewResult, activeReviewPly, fen]);

  const chess = useMemo(() => new Chess(displayedFen), [displayedFen]);
  const turn = chess.turn();
  const isGameOver = chess.isGameOver();

  const activeFeedback = useMemo(() => {
    if (isReviewActive && reviewResult) {
      if (activeReviewPly >= 0 && reviewResult.moves[activeReviewPly]) {
        return reviewResult.moves[activeReviewPly].feedback;
      }
      return null;
    }
    if (selectedHistoryIdx !== null && history[selectedHistoryIdx]) {
      return history[selectedHistoryIdx].feedback ?? null;
    }
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].feedback) return history[i].feedback!;
    }
    return null;
  }, [isReviewActive, reviewResult, activeReviewPly, history, selectedHistoryIdx]);

  const lastMove = useMemo(() => {
    if (pvPreview) return pvPreview.lastMove;
    if (isReviewActive && reviewResult) {
      if (activeReviewPly >= 0 && reviewResult.moves[activeReviewPly]) {
        const mv = reviewResult.moves[activeReviewPly];
        return { from: mv.from, to: mv.to };
      }
      return null;
    }
    if (history.length === 0) return null;
    const last = history[history.length - 1];
    return { from: last.from, to: last.to };
  }, [pvPreview, isReviewActive, reviewResult, activeReviewPly, history]);

  const detectedOpening = useMemo(() => {
    const startStandard = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    if (isReviewActive && reviewResult) {
      if (reviewResult.initialFen !== startStandard) return null;
      const limit = activeReviewPly >= 0 ? activeReviewPly + 1 : 0;
      const sans = reviewResult.moves.slice(0, limit).map((m) => m.san);
      return detectOpening(sans);
    }
    if (history.length === 0 || history[0].fenBefore !== startStandard) return null;
    return detectOpening(history.map((h) => h.san));
  }, [isReviewActive, reviewResult, activeReviewPly, history]);

  const displayedEval = useMemo(() => {
    if (isReviewActive && reviewResult) {
      if (activeReviewPly >= 0 && reviewResult.moves[activeReviewPly]) {
        const mv = reviewResult.moves[activeReviewPly];
        return { cp: mv.cpAfter, mate: mv.mateAfter };
      }
      if (reviewResult.moves[0]) {
        return { cp: reviewResult.moves[0].cpBefore, mate: reviewResult.moves[0].mateBefore };
      }
    }
    return currentEval;
  }, [isReviewActive, reviewResult, activeReviewPly, currentEval]);

  const currentGamePgn = useMemo(() => {
    if (history.length === 0) return null;
    const g = new Chess();
    try {
      // Only build PGN cleanly if starting from standard position or using headers
      const firstFen = history[0].fenBefore;
      const startStandard = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      if (firstFen !== startStandard) {
        g.load(firstFen);
      }
      for (const h of history) {
        g.move({ from: h.from, to: h.to });
      }
      return g.pgn();
    } catch {
      return null;
    }
  }, [history]);

  const getCachedAnalysis = useCallback(
    async (targetFen: string, targetDepth: number): Promise<EngineAnalysis> => {
      const key = `${targetFen}|${targetDepth}`;
      const cached = evalCacheRef.current.get(key);
      if (cached) return cached;
      const res = await stockfishService.analyzePosition(targetFen, targetDepth);
      evalCacheRef.current.set(key, res);
      return res;
    },
    []
  );

  // Pre-analyze current position when idle in play/analysis mode (with MultiPV in analysis mode & AbortSignal)
  useEffect(() => {
    if (mode === 'review' || isGameOver) {
      setMultiPvLines([]);
      setIsMultiPvLoading(false);
      return;
    }

    const token = sessionTokenRef.current;
    const controller = new AbortController();

    if (mode === 'analysis') {
      setIsMultiPvLoading(true);
      stockfishService.stopCurrentSearch();
      stockfishService
        .analyzePosition(fen, {
          depth,
          multiPv: 3,
          signal: controller.signal,
        })
        .then((res) => {
          if (sessionTokenRef.current !== token || controller.signal.aborted) return;
          setCurrentEval({ cp: res.cp, mate: res.mate });
          const formatted: MultiPvLineDisplay[] = res.lines.map((line) => ({
            multipv: line.multipv,
            evalText: formatEval(line.cp, line.mate),
            sanMoves: pvToSanList(fen, line.pv, 5),
            uciMoves: line.pv.slice(0, 5),
            baseFen: fen,
          }));
          setMultiPvLines(formatted);
        })
        .catch(() => undefined)
        .finally(() => {
          if (sessionTokenRef.current === token && !controller.signal.aborted) {
            setIsMultiPvLoading(false);
          }
        });
    } else {
      setMultiPvLines([]);
      setIsMultiPvLoading(false);
      getCachedAnalysis(fen, depth)
        .then((res) => {
          if (sessionTokenRef.current !== token || controller.signal.aborted) return;
          setCurrentEval({ cp: res.cp, mate: res.mate });
        })
        .catch(() => undefined);
    }

    return () => {
      controller.abort();
    };
  }, [mode, fen, depth, isGameOver, getCachedAnalysis]);

  // Auto-play timer for Game Review
  useEffect(() => {
    if (!isAutoPlaying || !isReviewActive || !reviewResult) return;
    const timer = setInterval(() => {
      setActiveReviewPly((prev) => {
        if (prev >= reviewResult.moves.length - 1) {
          setIsAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1100);
    return () => clearInterval(timer);
  }, [isAutoPlaying, isReviewActive, reviewResult]);

  // Keyboard navigation in Game Review mode
  useEffect(() => {
    if (!isReviewActive || !reviewResult) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsAutoPlaying(false);
        setActiveReviewPly((p) => Math.max(-1, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsAutoPlaying(false);
        setActiveReviewPly((p) => Math.min(reviewResult.moves.length - 1, p + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIsAutoPlaying(false);
        setActiveReviewPly(-1);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIsAutoPlaying(false);
        setActiveReviewPly(reviewResult.moves.length - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReviewActive, reviewResult]);

  const resetToFen = useCallback((newFen: string) => {
    sessionTokenRef.current += 1;
    stockfishService.stopCurrentSearch();
    setFen(newFen);
    setHistory([]);
    setSelectedHistoryIdx(null);
    setIsAnalyzing(false);
    setIsAiThinking(false);
    setPvPreview(null);
    setHintState(null);
    setCurrentEval({ cp: 0, mate: null });
  }, []);

  const triggerAiMove = useCallback(
    async (currentFen: string, token: number) => {
      const tempChess = new Chess(currentFen);
      if (tempChess.isGameOver()) return;

      setIsAiThinking(true);
      try {
        const aiDepth = aiElo !== null && aiElo <= 1000 ? Math.min(depth, 6) : Math.min(depth, 12);
        const analysis = await stockfishService.analyzePosition(currentFen, {
          depth: aiDepth,
          elo: aiElo,
        });
        if (sessionTokenRef.current !== token || !analysis.bestMove) return;

        const moveObj = uciToMoveObj(analysis.bestMove);
        if (!moveObj) return;

        const nextChess = new Chess(currentFen);
        const moveResult = nextChess.move(moveObj);
        if (!moveResult) return;

        const fenAfterAi = nextChess.fen();
        const entry: HistoryEntry = {
          fenBefore: currentFen,
          fenAfter: fenAfterAi,
          san: moveResult.san,
          uci: analysis.bestMove,
          from: moveResult.from,
          to: moveResult.to,
          color: moveResult.color,
          moveNumber: Math.ceil(tempChess.moveNumber()),
        };

        setHistory((prev) => [...prev, entry]);
        setFen(fenAfterAi);
        setCurrentEval({ cp: analysis.cp, mate: analysis.mate });
      } finally {
        if (sessionTokenRef.current === token) {
          setIsAiThinking(false);
        }
      }
    },
    [depth, aiElo]
  );

  useEffect(() => {
    if (
      mode === 'vs-ai' &&
      !isGameOver &&
      turn !== playerColor &&
      !isAnalyzing &&
      !isAiThinking
    ) {
      const token = sessionTokenRef.current;
      const timer = setTimeout(() => {
        triggerAiMove(fen, token);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [mode, isGameOver, turn, playerColor, isAnalyzing, isAiThinking, fen, triggerAiMove]);

  const handlePlayerMove = async (
    from: Square,
    to: Square,
    promotion?: PieceSymbol
  ) => {
    if (mode === 'review') return;
    if (isAiThinking || isAnalyzing) return;
    if (mode === 'vs-ai' && turn !== playerColor) return;

    const fenBefore = fen;
    const nextChess = new Chess(fenBefore);
    const moveResult = nextChess.move({ from, to, promotion });
    if (!moveResult) return;

    const fenAfter = nextChess.fen();
    const uci = `${moveResult.from}${moveResult.to}${moveResult.promotion ?? ''}`;
    const moveNum = chess.moveNumber();
    const moverColor = moveResult.color;
    const token = sessionTokenRef.current;

    const newEntry: HistoryEntry = {
      fenBefore,
      fenAfter,
      san: moveResult.san,
      uci,
      from: moveResult.from,
      to: moveResult.to,
      color: moverColor,
      moveNumber: moveNum,
    };

    const newIdx = history.length;
    setPvPreview(null);
    setHintState(null);
    setHistory((prev) => [...prev, newEntry]);
    setSelectedHistoryIdx(newIdx);
    setFen(fenAfter);
    setIsAnalyzing(true);

    try {
      const beforeAnalysis = await getCachedAnalysis(fenBefore, depth);
      if (sessionTokenRef.current !== token) return;

      let afterAnalysis: EngineAnalysis;
      if (nextChess.isCheckmate()) {
        afterAnalysis = {
          fen: fenAfter,
          bestMove: '',
          cp: null,
          mate: 0,
          pv: [],
          depth,
        };
      } else {
        afterAnalysis = await getCachedAnalysis(fenAfter, depth);
      }

      if (sessionTokenRef.current !== token) return;

      setCurrentEval({ cp: afterAnalysis.cp, mate: afterAnalysis.mate });

      const feedback = generateCoachFeedback({
        fenBefore,
        fenAfter,
        playedUci: uci,
        moveNumber: moveNum,
        moverColor,
        beforeAnalysis,
        afterAnalysis,
      });

      setHistory((prev) =>
        prev.map((item, idx) => (idx === newIdx ? { ...item, feedback } : item))
      );
    } finally {
      if (sessionTokenRef.current === token) {
        setIsAnalyzing(false);
      }
    }
  };

  const handleUndo = () => {
    if (mode === 'review' || history.length === 0 || isAnalyzing || isAiThinking) return;
    sessionTokenRef.current += 1;
    stockfishService.stopCurrentSearch();

    let stepsBack = 1;
    if (mode === 'vs-ai' && history[history.length - 1].color !== playerColor && history.length >= 2) {
      stepsBack = 2;
    }

    const targetIdx = history.length - stepsBack;
    const restoredFen = history[targetIdx].fenBefore;
    setPvPreview(null);
    setHintState(null);
    setHistory((prev) => prev.slice(0, targetIdx));
    setSelectedHistoryIdx(null);
    setFen(restoredFen);
  };

  const handleHint = async () => {
    if (mode === 'review' || isGameOver || isAnalyzing || isAiThinking || isHintLoading) return;
    setIsHintLoading(true);
    try {
      const analysis = await getCachedAnalysis(fen, depth);
      if (!analysis.bestMove) return;
      const decoded = decodeUciMove(fen, analysis.bestMove);
      if (!decoded) return;
      setHintState({
        text: `Petunjuk: Pertimbangkan langkah ${decoded.san} (${PIECE_NAMES_ID[decoded.piece]} ke ${decoded.to}).`,
        arrow: {
          from: decoded.from,
          to: decoded.to,
          color: 'emerald',
          label: decoded.san,
        },
      });
    } finally {
      setIsHintLoading(false);
    }
  };

  const handleRetryMistake = (targetFeedback: CoachFeedback) => {
    if (mode === 'review' || isAnalyzing || isAiThinking) return;
    sessionTokenRef.current += 1;
    const idx = history.findIndex((h) => h.feedback === targetFeedback);
    if (idx === -1) {
      handleUndo();
      return;
    }
    const restoredFen = history[idx].fenBefore;
    setPvPreview(null);
    setHistory((prev) => prev.slice(0, idx));
    setSelectedHistoryIdx(null);
    setFen(restoredFen);
    setHintState({
      text: 'Coba lagi! Cari langkah yang lebih baik dari posisi ini (tekan Petunjuk jika butuh bantuan).',
    });
  };

  const handlePreviewLineMove = (
    lineType: string,
    baseFen: string,
    uciMoves: string[],
    stepIdx: number
  ) => {
    const key = `${lineType}-${stepIdx}`;
    if (pvPreview?.key === key) {
      setPvPreview(null);
      return;
    }
    try {
      const sim = new Chess(baseFen);
      let lastMv: { from: Square; to: Square } | null = null;
      for (let i = 0; i <= stepIdx && i < uciMoves.length; i++) {
        const mvObj = uciToMoveObj(uciMoves[i]);
        if (!mvObj) break;
        const res = sim.move(mvObj);
        if (!res) break;
        lastMv = { from: res.from, to: res.to };
      }
      if (lastMv) {
        setPvPreview({ key, fen: sim.fen(), lastMove: lastMv });
      }
    } catch {
      setPvPreview(null);
    }
  };

  const handleSwitchSide = () => {
    const nextColor: Color = playerColor === 'w' ? 'b' : 'w';
    setPlayerColor(nextColor);
    setOrientation(nextColor);
  };

  const handleImportPosition = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = importText.trim();
    if (!raw) return;

    try {
      const test = new Chess(raw);
      resetToFen(test.fen());
      setMode('analysis');
      setShowImport(false);
      setImportError(null);
      return;
    } catch {
      // Try PGN
    }

    try {
      const test = new Chess();
      test.loadPgn(raw);
      resetToFen(test.fen());
      setMode('analysis');
      setShowImport(false);
      setImportError(null);
    } catch {
      setImportError('Format FEN atau PGN tidak valid. Periksa kembali teks yang dimasukkan.');
    }
  };

  const handleStartReview = async (pgnText: string) => {
    reviewAbortRef.current?.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;

    setReviewError(null);
    setIsReviewing(true);
    setIsAutoPlaying(false);
    setReviewProgress({ current: 0, total: 0, san: '' });

    try {
      const result = await analyzeFullGame({
        pgn: pgnText,
        depth: Math.min(depth, 10),
        signal: controller.signal,
        onProgress: (current, total, san) => {
          setReviewProgress({ current, total, san });
        },
        getCachedAnalysis,
      });
      setReviewResult(result);
      setActiveReviewPly(0);
    } catch (err) {
      if ((err as Error).message !== 'Analisis dibatalkan.') {
        setReviewError(
          err instanceof Error ? err.message : 'Gagal menganalisis PGN permainan.'
        );
      }
    } finally {
      setIsReviewing(false);
      setReviewProgress(null);
    }
  };

  const handleCancelReview = () => {
    reviewAbortRef.current?.abort();
    setIsReviewing(false);
    setReviewProgress(null);
  };

  const gameStatusText = useMemo(() => {
    if (isReviewActive && reviewResult) {
      if (activeReviewPly === -1) return 'Posisi Awal Permainan';
      const mv = reviewResult.moves[activeReviewPly];
      if (mv) {
        return `Langkah ${mv.moveNumber}${mv.color === 'b' ? '..' : '.'} ${mv.san} (${
          mv.color === 'w' ? 'Putih' : 'Hitam'
        })`;
      }
    }
    if (chess.isCheckmate()) {
      return `Skakmat! ${turn === 'w' ? 'Hitam' : 'Putih'} menang.`;
    }
    if (chess.isDraw()) {
      return 'Permainan berakhir Remis (Draw).';
    }
    if (isAiThinking) {
      return 'AI sedang berpikir...';
    }
    if (chess.inCheck()) {
      return `SKAK! Giliran ${turn === 'w' ? 'Putih' : 'Hitam'} melangkah.`;
    }
    return `Giliran ${turn === 'w' ? 'Putih' : 'Hitam'} melangkah`;
  }, [isReviewActive, reviewResult, activeReviewPly, chess, turn, isAiThinking]);

  return (
    <div className="relative isolate min-h-screen flex flex-col text-slate-100">
      {/* Ambient glassmorphism background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 -top-40 h-[26rem] w-[26rem] rounded-full bg-emerald-500/20 blur-[110px]" />
        <div className="absolute -right-32 top-1/4 h-[30rem] w-[30rem] rounded-full bg-violet-600/25 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 h-[24rem] w-[24rem] rounded-full bg-sky-500/15 blur-[110px]" />
      </div>

      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/35 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 ring-1 ring-white/25 shadow-lg shadow-emerald-500/25 flex items-center justify-center">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">alkoch</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-200 ring-1 ring-white/15">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                  Glass
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Chess AI Coach &amp; Game Review ala Chessis
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-2xl bg-white/[0.06] p-1 ring-1 ring-white/10 backdrop-blur-xl">
              <button
                type="button"
                onClick={() => setMode('vs-ai')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'vs-ai'
                    ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/30'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                Lawan AI
              </button>
              <button
                type="button"
                onClick={() => setMode('analysis')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'analysis'
                    ? 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-300/30'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Analisis
              </button>
              <button
                type="button"
                onClick={() => setMode('review')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'review'
                    ? 'bg-violet-400/20 text-violet-100 ring-1 ring-violet-300/30'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Cek Permainan
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-2.5 py-1.5 ring-1 ring-white/10 backdrop-blur-xl text-xs">
              <Cpu className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                className="cursor-pointer bg-transparent font-semibold text-slate-200 focus:outline-none [&>option]:bg-slate-900 [&>option]:text-slate-100"
                aria-label="Kedalaman analisis Stockfish"
              >
                <option value={8}>Cepat (D8)</option>
                <option value={12}>Standar (D12)</option>
                <option value={15}>Mendalam (D15)</option>
              </select>
            </div>

            {mode === 'vs-ai' && (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/10 px-2.5 py-1.5 ring-1 ring-emerald-300/20 backdrop-blur-xl text-xs">
                <Bot className="w-3.5 h-3.5 text-emerald-300" />
                <select
                  value={aiElo ?? 'max'}
                  onChange={(e) =>
                    setAiElo(e.target.value === 'max' ? null : Number(e.target.value))
                  }
                  className="cursor-pointer bg-transparent font-semibold text-emerald-100 focus:outline-none [&>option]:bg-slate-900 [&>option]:text-slate-100"
                  aria-label="Tingkat kesulitan ELO AI"
                >
                  <option value={800}>Pemula (~800)</option>
                  <option value={1400}>Menengah (~1400)</option>
                  <option value={1800}>Mahir (~1800)</option>
                  <option value={2200}>Master (~2200)</option>
                  <option value="max">Maksimal</option>
                </select>
              </div>
            )}

            {mode !== 'review' && (
              <button
                type="button"
                onClick={() => setShowImport((v) => !v)}
                className="nb-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                FEN / PGN
              </button>
            )}
          </div>
        </div>

        {/* Optional FEN / PGN Import Bar */}
        {showImport && mode !== 'review' && (
          <form
            onSubmit={handleImportPosition}
            className="max-w-7xl mx-auto px-4 pb-4 pt-1 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Tempel FEN atau PGN di sini..."
              className="flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 backdrop-blur-xl focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110"
              >
                Muat Posisi
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowImport(false);
                  setImportError(null);
                }}
                className="nb-btn rounded-xl px-3 py-2 text-xs font-semibold text-slate-300"
              >
                Tutup
              </button>
            </div>
            {importError && (
              <p className="text-xs font-medium text-rose-300 sm:self-center">{importError}</p>
            )}
          </form>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center: Scenarios/Review + Board + Eval + History */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {mode !== 'review' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-300 ring-1 ring-white/10 backdrop-blur-xl mr-1">
                <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
                Skenario
              </span>
              {COACH_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => resetToFen(sc.fen)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 backdrop-blur-xl transition ${
                    fen === sc.fen && history.length === 0
                      ? 'bg-emerald-400/20 text-emerald-100 ring-emerald-300/30'
                      : 'bg-white/[0.05] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                  title={sc.description}
                >
                  {sc.title}
                </button>
              ))}
            </div>
          )}

          {/* Status & Action Toolbar */}
          <div className="nb-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span
                className={`h-3.5 w-3.5 rounded-full ring-2 ring-white/30 ${
                  turn === 'w' ? 'bg-white' : 'bg-slate-900 ring-white/40'
                }`}
              />
              <span
                className={`text-sm font-semibold ${
                  chess.inCheck() ? 'text-rose-300' : 'text-slate-200'
                }`}
              >
                {gameStatusText}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {mode === 'vs-ai' && (
                <button
                  type="button"
                  onClick={handleSwitchSide}
                  className="nb-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-200"
                  title="Tukar warna bidak"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Main: {playerColor === 'w' ? 'Putih' : 'Hitam'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="nb-btn px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-200"
              >
                Putar Papan
              </button>
              {mode !== 'review' && (
                <button
                  type="button"
                  onClick={() => resetToFen(COACH_SCENARIOS[0].fen)}
                  className="nb-btn inline-flex items-center gap-1.5 rounded-xl bg-amber-300/10 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200 ring-amber-300/25"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Eval Bar + Chessboard */}
          <div className="flex items-stretch justify-center gap-3">
            <EvalBar
              cp={displayedEval.cp}
              mate={displayedEval.mate}
              orientation={orientation}
            />
            <ChessBoard
              fen={displayedFen}
              orientation={orientation}
              lastMove={lastMove}
              arrows={
                pvPreview
                  ? []
                  : hintState?.arrow
                  ? [hintState.arrow]
                  : activeFeedback?.arrows ?? []
              }
              showArrows={showArrows}
              disabled={
                pvPreview !== null ||
                mode === 'review' ||
                isGameOver ||
                isAiThinking ||
                isAnalyzing
              }
              onMove={handlePlayerMove}
            />
          </div>

          {/* Review Mode Panel OR Move History Strip */}
          {mode === 'review' ? (
            <div className="space-y-2">
              {reviewError && (
                <div className="nb-card border-rose-400/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-200">
                  {reviewError}
                </div>
              )}
              <GameReviewPanel
                reviewResult={reviewResult}
                activePly={activeReviewPly}
                isReviewing={isReviewing}
                progress={reviewProgress}
                isAutoPlaying={isAutoPlaying}
                currentGamePgn={currentGamePgn}
                onStartReview={handleStartReview}
                onCancelReview={handleCancelReview}
                onClearReview={() => {
                  setReviewResult(null);
                  setActiveReviewPly(-1);
                  setIsAutoPlaying(false);
                }}
                onSelectPly={(ply) => {
                  setIsAutoPlaying(false);
                  setPvPreview(null);
                  setActiveReviewPly(ply);
                }}
                onToggleAutoPlay={() => setIsAutoPlaying((v) => !v)}
              />
            </div>
          ) : (
            <div className="nb-card p-3.5">
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                  Riwayat Langkah ({history.length})
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  Klik langkah untuk melihat penjelasan coach
                </span>
              </div>
              {history.length === 0 ? (
                <p className="text-xs font-medium italic text-slate-500">
                  Belum ada langkah dimainkan.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {history.map((h, idx) => {
                    const isSelected =
                      selectedHistoryIdx === idx ||
                      (selectedHistoryIdx === null && idx === history.length - 1);
                    const dotClass = h.feedback
                      ? QUALITY_DOT[h.feedback.quality]
                      : 'bg-slate-600';

                    return (
                      <button
                        key={`${h.uci}-${idx}`}
                        type="button"
                        onClick={() => h.feedback && setSelectedHistoryIdx(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-mono font-semibold ring-1 backdrop-blur-sm transition ${
                          isSelected
                            ? 'bg-amber-300/20 text-amber-100 ring-amber-300/30'
                            : 'bg-white/[0.04] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                        <span className="text-slate-500">
                          {h.moveNumber}
                          {h.color === 'b' ? '..' : '.'}
                        </span>
                        <span>{h.san}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Natural Language Coach Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 lg:h-[calc(100vh-7.5rem)]">
          <CoachPanel
            feedback={activeFeedback}
            opening={detectedOpening}
            multiPvLines={mode === 'analysis' ? multiPvLines : []}
            isMultiPvLoading={mode === 'analysis' && isMultiPvLoading}
            isAnalyzing={isAnalyzing}
            showArrows={showArrows}
            onToggleArrows={() => setShowArrows((v) => !v)}
            onUndoMove={handleUndo}
            canUndo={mode !== 'review' && history.length > 0 && !isAnalyzing && !isAiThinking}
            onHint={mode !== 'review' ? handleHint : undefined}
            canHint={mode !== 'review' && !isGameOver && !isAnalyzing && !isAiThinking && (mode !== 'vs-ai' || turn === playerColor)}
            isHintLoading={isHintLoading}
            hintText={hintState?.text ?? null}
            onRetryMistake={handleRetryMistake}
            canRetry={mode !== 'review' && !isAnalyzing && !isAiThinking}
            activePreviewKey={pvPreview?.key ?? null}
            onPreviewLineMove={handlePreviewLineMove}
            onClearPreview={() => setPvPreview(null)}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
