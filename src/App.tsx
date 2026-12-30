import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Bot,
  Crown,
  FileCode2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Swords,
  X,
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
  best: 'bg-emerald-500',
  good: 'bg-sky-500',
  inaccuracy: 'bg-amber-400',
  mistake: 'bg-orange-500',
  blunder: 'bg-rose-500',
};

const NAV_ITEMS: {
  id: AppMode;
  label: string;
  mobileLabel: string;
  icon: typeof Bot;
  active: string;
}[] = [
  {
    id: 'vs-ai',
    label: 'Lawan AI',
    mobileLabel: 'Lawan AI',
    icon: Bot,
    active: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
  },
  {
    id: 'analysis',
    label: 'Analisis',
    mobileLabel: 'Analisis',
    icon: Swords,
    active: 'bg-sky-100 text-sky-800 ring-1 ring-sky-200',
  },
  {
    id: 'review',
    label: 'Cek Permainan',
    mobileLabel: 'Cek Game',
    icon: BarChart3,
    active: 'bg-violet-100 text-violet-800 ring-1 ring-violet-200',
  },
];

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

  const [showSettings, setShowSettings] = useState<boolean>(false);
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

  const handleModeChange = (nextMode: AppMode) => {
    setMode(nextMode);
    setShowSettings(false);
    setPvPreview(null);
  };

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
    <div className="flex min-h-screen flex-col text-slate-800">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-orange-400 to-rose-400 shadow-md shadow-orange-200/80">
              <Crown className="h-5 w-5 text-white" strokeWidth={2.4} />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">alkoch</h1>
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Coach
                </span>
              </div>
              <p className="hidden text-[11px] font-medium text-slate-400 lg:block">
                Catur lebih pintar, sesederhana mungkin
              </p>
            </div>
          </div>

          {/* Desktop mode tabs */}
          <nav
            aria-label="Mode permainan"
            className="hidden items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-1 md:flex"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon, active }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleModeChange(id)}
                aria-current={mode === id ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  mode === id
                    ? active
                    : 'text-slate-500 hover:bg-white hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            aria-label={showSettings ? 'Tutup pengaturan' : 'Buka pengaturan'}
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold shadow-sm transition active:scale-95 ${
              showSettings
                ? 'border-sky-200 bg-sky-50 text-sky-700'
                : 'border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700'
            }`}
          >
            {showSettings ? <X className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
            <span className="hidden sm:inline">Pengaturan</span>
          </button>
        </div>

        {showSettings && (
          <div className="border-t border-slate-200/70 bg-white/95">
            <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Kedalaman analisis
                  </span>
                  <select
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value))}
                    aria-label="Kedalaman analisis Stockfish"
                    className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-sky-300 focus:bg-white focus:ring-2 focus:ring-sky-100"
                  >
                    <option value={8}>Cepat (D8)</option>
                    <option value={12}>Standar (D12)</option>
                    <option value={15}>Mendalam (D15)</option>
                  </select>
                </label>

                {mode === 'vs-ai' && (
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Level AI
                    </span>
                    <select
                      value={aiElo ?? 'max'}
                      onChange={(e) =>
                        setAiElo(e.target.value === 'max' ? null : Number(e.target.value))
                      }
                      aria-label="Tingkat kesulitan ELO AI"
                      className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-amber-300 focus:bg-white focus:ring-2 focus:ring-amber-100"
                    >
                      <option value={800}>Pemula (~800)</option>
                      <option value={1400}>Menengah (~1400)</option>
                      <option value={1800}>Mahir (~1800)</option>
                      <option value={2200}>Master (~2200)</option>
                      <option value="max">Maksimal</option>
                    </select>
                  </label>
                )}

                {mode !== 'review' && (
                  <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Posisi kustom
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowImport((v) => !v);
                        setImportError(null);
                      }}
                      className={`nb-btn inline-flex h-11 items-center justify-center gap-2 px-3 text-sm font-bold ${
                        showImport ? 'border-sky-200 bg-sky-50 text-sky-700' : ''
                      }`}
                    >
                      <FileCode2 className="h-4 w-4" />
                      {showImport ? 'Tutup Impor' : 'Impor FEN / PGN'}
                    </button>
                  </div>
                )}
              </div>

              {showImport && mode !== 'review' && (
                <>
                  <form
                    onSubmit={handleImportPosition}
                    className="mt-3 flex flex-col gap-2 rounded-2xl border border-sky-200/70 bg-sky-50/70 p-3 sm:flex-row sm:items-center"
                  >
                    <input
                      type="text"
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder="Tempel FEN atau PGN di sini..."
                      aria-label="FEN atau PGN"
                      className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="h-11 flex-1 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 text-sm font-bold text-white shadow-md shadow-sky-200 transition hover:brightness-105 active:scale-[0.98] sm:flex-none"
                      >
                        Muat Posisi
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowImport(false);
                          setImportError(null);
                        }}
                        className="nb-btn h-11 px-4 text-sm font-bold"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                  {importError && (
                    <p className="mt-2 text-xs font-medium text-rose-600">{importError}</p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-4 px-3 pb-28 pt-3 sm:px-4 sm:pt-4 md:pb-8 lg:grid-cols-12 lg:gap-6 lg:px-6 lg:pt-6">
        {/* Board column */}
        <div className="flex min-w-0 flex-col gap-3.5 lg:col-span-7 lg:col-start-1 lg:row-start-1">
          {mode !== 'review' && (
            <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5">
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 ring-1 ring-slate-200">
                <BookOpen className="h-3.5 w-3.5 text-amber-500" />
                Skenario
              </span>
              {COACH_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => resetToFen(sc.fen)}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                    fen === sc.fen && history.length === 0
                      ? 'bg-sky-500 text-white shadow-md shadow-sky-200'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-sky-50 hover:text-sky-700'
                  }`}
                  title={sc.description}
                >
                  {sc.title}
                </button>
              ))}
            </div>
          )}

          {/* Status & board controls */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-1 ${
              mode === 'review' && !isReviewActive ? 'order-2 lg:order-none' : ''
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-slate-300 ${
                  turn === 'w' ? 'bg-white' : 'bg-slate-800'
                }`}
              />
              <span
                className={`text-xs font-semibold leading-tight sm:text-sm ${
                  chess.inCheck() ? 'text-rose-600' : 'text-slate-700'
                }`}
              >
                {gameStatusText}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {mode === 'vs-ai' && (
                <button
                  type="button"
                  onClick={handleSwitchSide}
                  className="nb-btn inline-flex h-10 items-center gap-1.5 px-2.5 text-xs font-bold"
                  title="Tukar warna bidak"
                  aria-label={`Tukar warna bidak, sekarang kamu main ${
                    playerColor === 'w' ? 'Putih' : 'Hitam'
                  }`}
                >
                  <ArrowLeftRight className="h-4 w-4 text-sky-600" />
                  {playerColor === 'w' ? 'Putih' : 'Hitam'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="nb-btn inline-flex h-10 w-10 items-center justify-center"
                title="Putar papan"
                aria-label="Putar papan"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              {mode !== 'review' && (
                <button
                  type="button"
                  onClick={() => resetToFen(COACH_SCENARIOS[0].fen)}
                  className="nb-btn inline-flex h-10 w-10 items-center justify-center text-rose-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  title="Reset ke posisi awal"
                  aria-label="Reset ke posisi awal"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Eval Bar + Chessboard */}
          <div
            className={`flex items-stretch justify-center gap-2 sm:gap-3 ${
              mode === 'review' && !isReviewActive ? 'order-3 lg:order-none' : ''
            }`}
          >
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

          {/* Review Mode Panel (first on mobile before a review is loaded) */}
          {mode === 'review' && (
            <div
              className={`space-y-3 ${
                !isReviewActive ? 'order-1 lg:order-none' : ''
              }`}
            >
              {reviewError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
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
          )}
        </div>

        {/* Coach Panel: right column on desktop, directly under board on mobile */}
        <div className="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:h-[calc(100vh-6.5rem)]">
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
            canHint={
              mode !== 'review' &&
              !isGameOver &&
              !isAnalyzing &&
              !isAiThinking &&
              (mode !== 'vs-ai' || turn === playerColor)
            }
            isHintLoading={isHintLoading}
            hintText={hintState?.text ?? null}
            onRetryMistake={handleRetryMistake}
            canRetry={mode !== 'review' && !isAnalyzing && !isAiThinking}
            activePreviewKey={pvPreview?.key ?? null}
            onPreviewLineMove={handlePreviewLineMove}
            onClearPreview={() => setPvPreview(null)}
          />
        </div>

        {/* Move history: under coach on mobile, under board on desktop */}
        {mode !== 'review' && (
          <div className="nb-card min-w-0 p-4 lg:col-span-7 lg:col-start-1 lg:row-start-2">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Riwayat Langkah <span className="text-slate-400">({history.length})</span>
              </span>
              <span className="hidden text-[11px] font-medium text-slate-400 sm:inline">
                Klik langkah untuk melihat penjelasan coach
              </span>
            </div>
            {history.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-4 text-center text-xs font-medium text-slate-400">
                Belum ada langkah dimainkan.
              </p>
            ) : (
              <div className="no-scrollbar flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                {history.map((h, idx) => {
                  const isSelected =
                    selectedHistoryIdx === idx ||
                    (selectedHistoryIdx === null && idx === history.length - 1);
                  const dotClass = h.feedback
                    ? QUALITY_DOT[h.feedback.quality]
                    : 'bg-slate-300';

                  return (
                    <button
                      key={`${h.uci}-${idx}`}
                      type="button"
                      onClick={() => h.feedback && setSelectedHistoryIdx(idx)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 font-mono text-xs font-semibold ring-1 transition active:scale-95 ${
                        isSelected
                          ? 'bg-amber-100 text-amber-900 ring-amber-300'
                          : 'bg-slate-50 text-slate-600 ring-slate-200 hover:bg-sky-50 hover:text-sky-700 hover:ring-sky-200'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                      <span className="text-slate-400">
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
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mode permainan"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-3 pt-2 shadow-[0_-10px_30px_-20px_rgba(15,23,42,0.3)] backdrop-blur-xl md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5">
          {NAV_ITEMS.map(({ id, mobileLabel, icon: Icon, active }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleModeChange(id)}
              aria-current={mode === id ? 'page' : undefined}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                mode === id
                  ? active
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={2.2} />
              <span>{mobileLabel}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default App;
