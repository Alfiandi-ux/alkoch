import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import {
  ArrowLeftRight,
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
import { CoachPanel } from './components/CoachPanel';
import {
  EngineAnalysis,
  stockfishService,
} from './engine/stockfishService';
import { CoachFeedback, generateCoachFeedback } from './coach/nlCoach';
import { COACH_SCENARIOS } from './data/scenarios';
import { uciToMoveObj } from './coach/tacticalAnalyzer';

type AppMode = 'vs-ai' | 'analysis';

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
  inaccuracy: 'bg-amber-400',
  mistake: 'bg-orange-400',
  blunder: 'bg-rose-500',
};

export function App() {
  const [mode, setMode] = useState<AppMode>('vs-ai');
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [orientation, setOrientation] = useState<Color>('w');
  const [depth, setDepth] = useState<number>(12);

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

  // Cache pre-move engine analysis keyed by FEN so we don't re-analyze needlessly
  const evalCacheRef = useRef<Map<string, EngineAnalysis>>(new Map());
  const sessionTokenRef = useRef<number>(0);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const turn = chess.turn();
  const isGameOver = chess.isGameOver();

  const activeFeedback = useMemo(() => {
    if (selectedHistoryIdx !== null && history[selectedHistoryIdx]) {
      return history[selectedHistoryIdx].feedback ?? null;
    }
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].feedback) return history[i].feedback!;
    }
    return null;
  }, [history, selectedHistoryIdx]);

  const lastMove = useMemo(() => {
    if (history.length === 0) return null;
    const last = history[history.length - 1];
    return { from: last.from, to: last.to };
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

  // Pre-analyze current position when idle so beforeAnalysis is ready
  useEffect(() => {
    if (isGameOver) return;
    const token = sessionTokenRef.current;
    getCachedAnalysis(fen, depth)
      .then((res) => {
        if (sessionTokenRef.current !== token) return;
        setCurrentEval({ cp: res.cp, mate: res.mate });
      })
      .catch(() => undefined);
  }, [fen, depth, isGameOver, getCachedAnalysis]);

  const resetToFen = useCallback((newFen: string) => {
    sessionTokenRef.current += 1;
    setFen(newFen);
    setHistory([]);
    setSelectedHistoryIdx(null);
    setIsAnalyzing(false);
    setIsAiThinking(false);
    setCurrentEval({ cp: 0, mate: null });
  }, []);

  const triggerAiMove = useCallback(
    async (currentFen: string, token: number) => {
      const tempChess = new Chess(currentFen);
      if (tempChess.isGameOver()) return;

      setIsAiThinking(true);
      try {
        const analysis = await getCachedAnalysis(currentFen, Math.min(depth, 12));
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
          moveNumber: Math.ceil((tempChess.moveNumber())),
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
    [depth, getCachedAnalysis]
  );

  // If in vs-ai mode and it's AI's turn (e.g. player chose Black), let AI move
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
          mate: moverColor === 'w' ? 0 : 0,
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
    if (history.length === 0 || isAnalyzing || isAiThinking) return;
    sessionTokenRef.current += 1;

    // In vs-ai mode, undo back to before player's last move
    let stepsBack = 1;
    if (mode === 'vs-ai' && history[history.length - 1].color !== playerColor && history.length >= 2) {
      stepsBack = 2;
    }

    const targetIdx = history.length - stepsBack;
    const restoredFen = history[targetIdx].fenBefore;
    setHistory((prev) => prev.slice(0, targetIdx));
    setSelectedHistoryIdx(null);
    setFen(restoredFen);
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

    // Try FEN first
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

  const gameStatusText = useMemo(() => {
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
  }, [chess, turn, isAiThinking]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-950/50">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">alkoch</h1>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Chess AI Coach
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Penjelasan natural language: alasan blunder, ancaman lawan & langkah terbaik
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800">
              <button
                type="button"
                onClick={() => setMode('vs-ai')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  mode === 'vs-ai'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                Lawan AI
              </button>
              <button
                type="button"
                onClick={() => setMode('analysis')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  mode === 'analysis'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Analisis Bebas
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              <Cpu className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer"
                aria-label="Kedalaman analisis Stockfish"
              >
                <option value={8} className="bg-slate-900">Cepat (D8)</option>
                <option value={12} className="bg-slate-900">Standar (D12)</option>
                <option value={15} className="bg-slate-900">Mendalam (D15)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowImport((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 transition"
            >
              <FileCode2 className="w-3.5 h-3.5 text-emerald-400" />
              FEN / PGN
            </button>
          </div>
        </div>

        {/* Optional FEN / PGN Import Bar */}
        {showImport && (
          <form
            onSubmit={handleImportPosition}
            className="max-w-7xl mx-auto px-4 pb-3 pt-1 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Tempel FEN atau PGN di sini..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
              >
                Muat Posisi
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowImport(false);
                  setImportError(null);
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition"
              >
                Tutup
              </button>
            </div>
            {importError && (
              <p className="text-xs text-rose-400 sm:self-center">{importError}</p>
            )}
          </form>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Center: Scenarios + Board + Eval + Move History */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Scenario Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 shrink-0 mr-1">
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              Skenario:
            </span>
            {COACH_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => resetToFen(sc.fen)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                  fen === sc.fen && history.length === 0
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
                title={sc.description}
              >
                {sc.title}
              </button>
            ))}
          </div>

          {/* Status & Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-3 h-3 rounded-full border ${
                  turn === 'w'
                    ? 'bg-slate-100 border-slate-400'
                    : 'bg-slate-800 border-slate-500'
                }`}
              />
              <span
                className={`text-sm font-medium ${
                  chess.inCheck() ? 'text-rose-400 font-semibold' : 'text-slate-200'
                }`}
              >
                {gameStatusText}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {mode === 'vs-ai' && (
                <button
                  type="button"
                  onClick={handleSwitchSide}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                  title="Tukar warna bidak"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Main: {playerColor === 'w' ? 'Putih' : 'Hitam'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              >
                Putar Papan
              </button>
              <button
                type="button"
                onClick={() => resetToFen(COACH_SCENARIOS[0].fen)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Eval Bar + Chessboard */}
          <div className="flex items-stretch justify-center gap-3">
            <EvalBar cp={currentEval.cp} mate={currentEval.mate} orientation={orientation} />
            <ChessBoard
              fen={fen}
              orientation={orientation}
              lastMove={lastMove}
              arrows={activeFeedback?.arrows ?? []}
              showArrows={showArrows}
              disabled={isGameOver || isAiThinking || isAnalyzing}
              onMove={handlePlayerMove}
            />
          </div>

          {/* Move History Strip */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Riwayat Langkah ({history.length})
              </span>
              <span className="text-[11px] text-slate-500">
                Klik langkah untuk melihat penjelasan coach
              </span>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Belum ada langkah dimainkan.</p>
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
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-mono border transition ${
                        isSelected
                          ? 'bg-slate-800 border-emerald-500/60 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${dotClass}`} />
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
        </div>

        {/* Right: Natural Language Coach Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]">
          <CoachPanel
            feedback={activeFeedback}
            isAnalyzing={isAnalyzing}
            showArrows={showArrows}
            onToggleArrows={() => setShowArrows((v) => !v)}
            onUndoMove={handleUndo}
            canUndo={history.length > 0 && !isAnalyzing && !isAiThinking}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
