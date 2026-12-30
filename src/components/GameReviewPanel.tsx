import React, { useState } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ExternalGameSummary,
  fetchRecentChessComGames,
  fetchRecentLichessGames,
  GameReviewResult,
  ReviewClassification,
  SAMPLE_PGNS,
} from '../review/gameReview';
import { EvalGraph } from './EvalGraph';

interface Props {
  reviewResult: GameReviewResult | null;
  activePly: number; // -1 = start, 0..N-1 = move index
  isReviewing: boolean;
  progress: { current: number; total: number; san: string } | null;
  isAutoPlaying: boolean;
  currentGamePgn: string | null;
  onStartReview: (pgn: string) => void;
  onCancelReview: () => void;
  onClearReview: () => void;
  onSelectPly: (ply: number) => void;
  onToggleAutoPlay: () => void;
}

const CLASS_META: Record<
  ReviewClassification,
  { label: string; symbol: string; bg: string; text: string }
> = {
  brilliant: {
    label: 'Brilian',
    symbol: '!!',
    bg: 'bg-emerald-100',
    text: 'text-emerald-700',
  },
  great: {
    label: 'Hebat',
    symbol: '!',
    bg: 'bg-sky-100',
    text: 'text-sky-700',
  },
  best: {
    label: 'Terbaik',
    symbol: '★',
    bg: 'bg-teal-100',
    text: 'text-teal-700',
  },
  good: {
    label: 'Bagus',
    symbol: '✓',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
  },
  inaccuracy: {
    label: 'Kurang Akurat',
    symbol: '?!',
    bg: 'bg-amber-100',
    text: 'text-amber-700',
  },
  mistake: {
    label: 'Kesalahan',
    symbol: '?',
    bg: 'bg-orange-100',
    text: 'text-orange-700',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    bg: 'bg-rose-100',
    text: 'text-rose-700',
  },
};

const INPUT_CLASS =
  'h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100';

const PLAYBACK_BTN =
  'inline-flex h-10 min-w-0 flex-1 items-center justify-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-slate-200 transition hover:bg-sky-50 hover:text-sky-700 hover:ring-sky-200 active:scale-95 disabled:opacity-35 disabled:active:scale-100 sm:w-9 sm:flex-none md:w-10';

export const GameReviewPanel: React.FC<Props> = ({
  reviewResult,
  activePly,
  isReviewing,
  progress,
  isAutoPlaying,
  currentGamePgn,
  onStartReview,
  onCancelReview,
  onClearReview,
  onSelectPly,
  onToggleAutoPlay,
}) => {
  const [pgnInput, setPgnInput] = useState<string>('');
  const [platform, setPlatform] = useState<'chess.com' | 'lichess'>('chess.com');
  const [username, setUsername] = useState<string>('');
  const [isFetchingGames, setIsFetchingGames] = useState<boolean>(false);
  const [fetchedGames, setFetchedGames] = useState<ExternalGameSummary[]>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showOnlineImport, setShowOnlineImport] = useState<boolean>(false);

  const handleFetchOnline = async (e: React.FormEvent) => {
    e.preventDefault();
    setFetchError(null);
    setIsFetchingGames(true);
    try {
      const games =
        platform === 'chess.com'
          ? await fetchRecentChessComGames(username)
          : await fetchRecentLichessGames(username);
      setFetchedGames(games);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Gagal mengambil data permainan.');
      setFetchedGames([]);
    } finally {
      setIsFetchingGames(false);
    }
  };

  if (isReviewing) {
    const pct =
      progress && progress.total > 0
        ? Math.round((progress.current / progress.total) * 100)
        : 0;

    return (
      <div className="nb-card space-y-4 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 ring-1 ring-sky-100">
              <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
            </span>
            <h3 className="text-base font-extrabold tracking-tight text-slate-900">
              Mengecek Permainan...
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancelReview}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-100 active:scale-95"
          >
            <XCircle className="h-3.5 w-3.5" />
            Batal
          </button>
        </div>

        <div className="space-y-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200/70">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-violet-500 transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-mono text-xs font-semibold text-slate-500">
            <span>{pct}%</span>
            <span>
              {progress?.current ?? 0} / {progress?.total ?? '?'}
            </span>
          </div>
        </div>

        <p className="text-xs font-medium text-slate-500">
          Stockfish sedang mengevaluasi langkah:{' '}
          <span className="rounded-lg bg-amber-100 px-1.5 py-0.5 font-mono font-bold text-amber-800 ring-1 ring-amber-200">
            {progress?.san || '...'}
          </span>
        </p>
      </div>
    );
  }

  if (!reviewResult) {
    return (
      <div className="nb-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-violet-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-violet-700 ring-1 ring-violet-200">
              Cek Permainan
            </span>
            <h3 className="text-base font-extrabold tracking-tight text-slate-900">
              Review Permainan
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowOnlineImport((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-sky-50 px-3 text-xs font-bold text-sky-700 ring-1 ring-sky-200 transition hover:bg-sky-100 active:scale-95"
          >
            <Download className="h-3.5 w-3.5" />
            Chess.com / Lichess
          </button>
        </div>

        {showOnlineImport && (
          <div className="space-y-3 rounded-2xl border border-sky-100 bg-sky-50/60 p-3">
            <form onSubmit={handleFetchOnline} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as 'chess.com' | 'lichess')}
                aria-label="Platform permainan"
                className={`${INPUT_CLASS} w-full cursor-pointer font-semibold sm:w-auto`}
              >
                <option value="chess.com">Chess.com</option>
                <option value="lichess">Lichess</option>
              </select>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username..."
                aria-label="Username"
                className={`${INPUT_CLASS} min-w-0 flex-1 font-mono`}
              />
              <button
                type="submit"
                disabled={isFetchingGames}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 text-sm font-bold text-white shadow-md shadow-sky-200 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-45 sm:w-auto"
              >
                {isFetchingGames ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Cari
              </button>
            </form>

            {fetchError && <p className="text-xs font-medium text-rose-600">{fetchError}</p>}

            {fetchedGames.length > 0 && (
              <div className="no-scrollbar max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                {fetchedGames.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setPgnInput(g.pgn);
                      onStartReview(g.pgn);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-xs transition hover:border-sky-200 hover:bg-sky-50 active:scale-[0.99]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-slate-700">{g.white}</span>{' '}
                      <span className="text-slate-400">vs</span>{' '}
                      <span className="font-bold text-slate-700">{g.black}</span>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                      {g.timeClass} · {g.date}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="pgn-input"
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Tempel PGN Permainan
          </label>
          <textarea
            id="pgn-input"
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            rows={4}
            placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-sky-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            disabled={!pgnInput.trim()}
            onClick={() => onStartReview(pgnInput)}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 text-sm font-bold text-white shadow-md shadow-sky-200 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Sparkles className="h-4 w-4" />
            Analisis Permainan
          </button>

          {currentGamePgn && (
            <button
              type="button"
              onClick={() => {
                setPgnInput(currentGamePgn);
                onStartReview(currentGamePgn);
              }}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-50 px-4 text-xs font-bold text-violet-700 ring-1 ring-violet-200 transition hover:bg-violet-100 active:scale-95"
            >
              Review Game Saat Ini
            </button>
          )}
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Coba Contoh Permainan
          </span>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PGNS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setPgnInput(sample.pgn);
                  onStartReview(sample.pgn);
                }}
                className="rounded-full bg-slate-50 px-3 py-2 text-left text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-sky-50 hover:text-sky-700 hover:ring-sky-200 active:scale-95"
                title={sample.subtitle}
              >
                {sample.title}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Review Result Dashboard
  const totalMoves = reviewResult.moves.length;

  return (
    <div className="space-y-3">
      {/* Match Header + Reset */}
      <div className="nb-card flex flex-wrap items-center justify-between gap-2 p-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
              {reviewResult.headers.result}
            </span>
            <span className="truncate text-sm font-bold text-slate-800">
              {reviewResult.headers.white} <span className="font-medium text-slate-400">vs</span>{' '}
              {reviewResult.headers.black}
            </span>
          </div>
          <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
            {reviewResult.headers.event} · {totalMoves} ply
          </p>
        </div>

        <button
          type="button"
          onClick={onClearReview}
          className="nb-btn inline-flex h-9 items-center gap-1.5 px-3 text-xs font-bold"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Review Baru
        </button>
      </div>

      {/* Accuracy & Elo Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50 to-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-700 ring-1 ring-sky-200">
              Putih
            </span>
            <span className="font-mono text-[10px] text-slate-400 sm:text-[11px]">
              Est. {reviewResult.whiteEstimatedElo}
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold leading-none text-sky-700 sm:text-3xl">
            {reviewResult.whiteAccuracy}%
          </div>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Akurasi
          </p>
        </div>

        <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50 to-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-1">
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-violet-700 ring-1 ring-violet-200">
              Hitam
            </span>
            <span className="font-mono text-[10px] text-slate-400 sm:text-[11px]">
              Est. {reviewResult.blackEstimatedElo}
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold leading-none text-violet-700 sm:text-3xl">
            {reviewResult.blackAccuracy}%
          </div>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Akurasi
          </p>
        </div>
      </div>

      {/* Eval Graph */}
      <EvalGraph
        moves={reviewResult.moves}
        activePly={activePly}
        onSelectPly={onSelectPly}
      />

      {/* Playback Controls */}
      <div className="nb-card flex items-center justify-between gap-1.5 p-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:flex-none">
          <button
            type="button"
            onClick={() => onSelectPly(-1)}
            disabled={activePly <= -1}
            className={PLAYBACK_BTN}
            title="Awal permainan"
            aria-label="Awal permainan"
          >
            <ChevronFirst className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.max(-1, activePly - 1))}
            disabled={activePly <= -1}
            className={PLAYBACK_BTN}
            title="Langkah sebelumnya"
            aria-label="Langkah sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleAutoPlay}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-white shadow-sm transition active:scale-95 sm:px-3 ${
              isAutoPlaying
                ? 'bg-rose-500 shadow-rose-200 hover:bg-rose-600'
                : 'bg-blue-600 shadow-blue-200 hover:bg-blue-700'
            }`}
          >
            {isAutoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isAutoPlaying ? 'Jeda' : 'Putar'}
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.min(totalMoves - 1, activePly + 1))}
            disabled={activePly >= totalMoves - 1}
            className={PLAYBACK_BTN}
            title="Langkah berikutnya"
            aria-label="Langkah berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(totalMoves - 1)}
            disabled={activePly >= totalMoves - 1}
            className={PLAYBACK_BTN}
            title="Akhir permainan"
            aria-label="Akhir permainan"
          >
            <ChevronLast className="h-4 w-4" />
          </button>
        </div>

        <span className="shrink-0 rounded-xl bg-slate-50 px-2 py-1.5 font-mono text-[11px] font-bold text-slate-600 ring-1 ring-slate-200 sm:px-2.5 sm:text-xs">
          {activePly + 1} / {totalMoves}
        </span>
      </div>

      {/* Classification Breakdown */}
      <div className="nb-card space-y-2.5 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <Trophy className="h-3.5 w-3.5 text-amber-500" />
          <span>Ringkasan Kualitas Langkah</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {(Object.keys(CLASS_META) as ReviewClassification[]).map((cls) => {
            const meta = CLASS_META[cls];
            const wCount = reviewResult.counts.w[cls];
            const bCount = reviewResult.counts.b[cls];
            return (
              <div
                key={cls}
                className="flex items-center justify-between gap-1 rounded-xl bg-slate-50 px-2.5 py-2 text-[11px] ring-1 ring-slate-100"
              >
                <span className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-600">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${meta.bg} ${meta.text}`}
                  >
                    {meta.symbol}
                  </span>
                  <span className="truncate">{meta.label}</span>
                </span>
                <span className="ml-1 shrink-0 font-mono font-bold text-slate-800">
                  {wCount}/{bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Key Moments */}
      {reviewResult.keyMoments.length > 0 && (
        <div className="nb-card space-y-2.5 border-amber-200/80 bg-amber-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800">
            <Flame className="h-3.5 w-3.5 text-orange-500" />
            <span>Momen Kunci</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {reviewResult.keyMoments.map((ply) => {
              const m = reviewResult.moves[ply];
              const meta = CLASS_META[m.classification];
              return (
                <button
                  key={`km-${ply}`}
                  type="button"
                  onClick={() => onSelectPly(ply)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-xs font-bold ring-1 transition active:scale-95 ${
                    activePly === ply
                      ? 'bg-amber-400 text-amber-950 ring-amber-300'
                      : 'bg-white text-slate-600 ring-amber-200/70 hover:bg-amber-100'
                  }`}
                >
                  <span
                    className={`rounded-md px-1 text-[10px] ring-1 ring-black/5 ${meta.bg} ${meta.text}`}
                  >
                    {meta.symbol}
                  </span>
                  <span>
                    {m.moveNumber}
                    {m.color === 'b' ? '..' : '.'}
                    {m.san}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Move List */}
      <div className="nb-card p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Daftar Langkah
          </span>
          <span className="hidden text-[10px] font-medium text-slate-400 sm:inline">
            Klik langkah untuk analisis detail
          </span>
        </div>
        <div className="no-scrollbar flex max-h-44 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
          {reviewResult.moves.map((m, idx) => {
            const meta = CLASS_META[m.classification];
            const isSelected = activePly === idx;
            return (
              <button
                key={`${m.uci}-${idx}`}
                type="button"
                onClick={() => onSelectPly(idx)}
                className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 font-mono text-xs font-semibold ring-1 transition active:scale-95 ${
                  isSelected
                    ? 'bg-amber-300/70 text-amber-950 ring-amber-300'
                    : 'bg-slate-50 text-slate-600 ring-slate-200 hover:bg-sky-50 hover:text-sky-700 hover:ring-sky-200'
                }`}
              >
                <span className="text-slate-400">
                  {m.moveNumber}
                  {m.color === 'b' ? '..' : '.'}
                </span>
                <span>{m.san}</span>
                <span
                  className={`rounded-md px-1 text-[10px] font-bold ring-1 ring-black/5 ${meta.bg} ${meta.text}`}
                >
                  {meta.symbol}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
