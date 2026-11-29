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
    bg: 'bg-emerald-400/20',
    text: 'text-emerald-300',
  },
  great: {
    label: 'Hebat',
    symbol: '!',
    bg: 'bg-sky-400/20',
    text: 'text-sky-300',
  },
  best: {
    label: 'Terbaik',
    symbol: '★',
    bg: 'bg-teal-300/20',
    text: 'text-teal-200',
  },
  good: {
    label: 'Bagus',
    symbol: '✓',
    bg: 'bg-white/10',
    text: 'text-slate-200',
  },
  inaccuracy: {
    label: 'Kurang Akurat',
    symbol: '?!',
    bg: 'bg-amber-300/20',
    text: 'text-amber-300',
  },
  mistake: {
    label: 'Kesalahan',
    symbol: '?',
    bg: 'bg-orange-400/20',
    text: 'text-orange-300',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    bg: 'bg-rose-500/20',
    text: 'text-rose-300',
  },
};

const INPUT_CLASS =
  'rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 backdrop-blur-xl focus:outline-none focus:ring-2 focus:ring-emerald-400/40';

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
      <div className="nb-card space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-300" />
            <h3 className="text-base font-semibold tracking-tight text-white">
              Mengecek Permainan...
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancelReview}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-rose-200 ring-1 ring-rose-400/25 transition hover:bg-rose-500/25"
          >
            <XCircle className="w-3.5 h-3.5" />
            Batal
          </button>
        </div>

        <div className="space-y-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-mono text-xs text-slate-400">
            <span>{pct}%</span>
            <span>
              {progress?.current ?? 0} / {progress?.total ?? '?'}
            </span>
          </div>
        </div>

        <p className="text-xs font-medium text-slate-400">
          Stockfish sedang mengevaluasi langkah:{' '}
          <span className="rounded bg-amber-300/15 px-1.5 py-0.5 font-mono text-amber-200 ring-1 ring-amber-300/20">
            {progress?.san || '...'}
          </span>
        </p>
      </div>
    );
  }

  if (!reviewResult) {
    return (
      <div className="nb-card space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-amber-300/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200 ring-1 ring-amber-300/25">
              Chessis Mode
            </span>
            <h3 className="text-sm font-semibold tracking-tight text-white">
              Cek &amp; Review Permainan
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowOnlineImport((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg bg-sky-400/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-sky-200 ring-1 ring-sky-300/25 transition hover:bg-sky-400/25"
          >
            <Download className="w-3 h-3" />
            Chess.com / Lichess
          </button>
        </div>

        {showOnlineImport && (
          <div className="space-y-2.5 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/10">
            <form onSubmit={handleFetchOnline} className="flex flex-wrap gap-2">
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as 'chess.com' | 'lichess')}
                className={`${INPUT_CLASS} font-medium [&>option]:bg-slate-900 [&>option]:text-slate-100`}
              >
                <option value="chess.com">Chess.com</option>
                <option value="lichess">Lichess</option>
              </select>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username..."
                className={`${INPUT_CLASS} min-w-[130px] flex-1 font-mono`}
              />
              <button
                type="submit"
                disabled={isFetchingGames}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-200 ring-1 ring-emerald-300/25 transition hover:bg-emerald-400/30 disabled:opacity-40"
              >
                {isFetchingGames ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                Cari
              </button>
            </form>

            {fetchError && (
              <p className="text-xs font-medium text-rose-300">{fetchError}</p>
            )}

            {fetchedGames.length > 0 && (
              <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {fetchedGames.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setPgnInput(g.pgn);
                      onStartReview(g.pgn);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-2 py-1.5 text-left text-xs ring-1 ring-white/10 transition hover:bg-white/10"
                  >
                    <div className="truncate">
                      <span className="font-semibold text-slate-200">{g.white}</span>{' '}
                      <span className="text-slate-500">vs</span>{' '}
                      <span className="font-semibold text-slate-200">{g.black}</span>
                    </div>
                    <span className="shrink-0 rounded bg-slate-950/60 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-400 ring-1 ring-white/10">
                      {g.timeClass} · {g.date}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Tempel PGN Permainan
          </label>
          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            rows={4}
            placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..."
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] p-2.5 font-mono text-xs text-slate-200 placeholder:text-slate-500 backdrop-blur-xl focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!pgnInput.trim()}
            onClick={() => onStartReview(pgnInput)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            Analisis Permainan
          </button>

          {currentGamePgn && (
            <button
              type="button"
              onClick={() => {
                setPgnInput(currentGamePgn);
                onStartReview(currentGamePgn);
              }}
              className="rounded-xl bg-sky-400/15 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-sky-200 ring-1 ring-sky-300/25 transition hover:bg-sky-400/25"
            >
              Review Game Saat Ini
            </button>
          )}
        </div>

        <div className="space-y-1.5 border-t border-white/10 pt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Coba Contoh Permainan:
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
                className="rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-left text-xs font-medium text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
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
      <div className="nb-card flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200 ring-1 ring-emerald-300/25">
              {reviewResult.headers.result}
            </span>
            <span className="truncate text-xs font-semibold text-slate-200">
              {reviewResult.headers.white} <span className="text-slate-500">vs</span>{' '}
              {reviewResult.headers.black}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
            {reviewResult.headers.event} · {totalMoves} ply
          </p>
        </div>

        <button
          type="button"
          onClick={onClearReview}
          className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Review Baru
        </button>
      </div>

      {/* Accuracy & Elo Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="nb-card bg-white/[0.06] p-3">
          <div className="flex items-center justify-between">
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200 ring-1 ring-white/15">
              Putih
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              Est. {reviewResult.whiteEstimatedElo}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-bold text-white">
              {reviewResult.whiteAccuracy}%
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Akurasi
            </span>
          </div>
        </div>

        <div className="nb-card bg-slate-950/45 p-3">
          <div className="flex items-center justify-between">
            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300 ring-1 ring-white/10">
              Hitam
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Est. {reviewResult.blackEstimatedElo}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono text-2xl font-bold text-amber-300">
              {reviewResult.blackAccuracy}%
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Akurasi
            </span>
          </div>
        </div>
      </div>

      {/* Eval Graph */}
      <EvalGraph
        moves={reviewResult.moves}
        activePly={activePly}
        onSelectPly={onSelectPly}
      />

      {/* Playback Controls */}
      <div className="nb-card flex items-center justify-between gap-2 p-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectPly(-1)}
            disabled={activePly <= -1}
            className="rounded-lg bg-white/[0.06] p-1.5 text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            title="Awal permainan"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.max(-1, activePly - 1))}
            disabled={activePly <= -1}
            className="rounded-lg bg-white/[0.06] p-1.5 text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            title="Langkah sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleAutoPlay}
            className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ring-1 transition ${
              isAutoPlaying
                ? 'bg-rose-500/20 text-rose-200 ring-rose-400/30 hover:bg-rose-500/30'
                : 'bg-emerald-400/20 text-emerald-200 ring-emerald-300/30 hover:bg-emerald-400/30'
            }`}
          >
            {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isAutoPlaying ? 'Jeda' : 'Putar'}
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.min(totalMoves - 1, activePly + 1))}
            disabled={activePly >= totalMoves - 1}
            className="rounded-lg bg-white/[0.06] p-1.5 text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            title="Langkah berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(totalMoves - 1)}
            disabled={activePly >= totalMoves - 1}
            className="rounded-lg bg-white/[0.06] p-1.5 text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            title="Akhir permainan"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        <span className="rounded-lg bg-slate-950/50 px-2 py-1 font-mono text-xs font-semibold text-slate-300 ring-1 ring-white/10">
          {activePly + 1} / {totalMoves}
        </span>
      </div>

      {/* Classification Breakdown */}
      <div className="nb-card space-y-2 p-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-300">
          <Trophy className="w-3.5 h-3.5 text-amber-300" />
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
                className="flex items-center justify-between rounded-lg bg-white/[0.04] px-2 py-1 text-[11px] ring-1 ring-white/10"
              >
                <span className="flex items-center gap-1 truncate font-medium text-slate-300">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ring-1 ring-white/15 ${meta.bg} ${meta.text}`}
                  >
                    {meta.symbol}
                  </span>
                  <span className="truncate">{meta.label}</span>
                </span>
                <span className="ml-1 font-mono font-semibold text-slate-200">
                  {wCount}/{bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Key Moments */}
      {reviewResult.keyMoments.length > 0 && (
        <div className="nb-card space-y-2 border-amber-300/20 bg-amber-300/[0.06] p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-200">
            <Flame className="w-3.5 h-3.5 text-rose-300" />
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
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-xs font-semibold ring-1 transition ${
                    activePly === ply
                      ? 'bg-amber-300/20 text-amber-100 ring-amber-300/30'
                      : 'bg-white/[0.04] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span
                    className={`rounded px-1 text-[10px] ring-1 ring-white/15 ${meta.bg} ${meta.text}`}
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
      <div className="nb-card p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">
            Daftar Langkah
          </span>
          <span className="text-[10px] font-medium text-slate-500">
            Klik langkah untuk analisis detail
          </span>
        </div>
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
          {reviewResult.moves.map((m, idx) => {
            const meta = CLASS_META[m.classification];
            const isSelected = activePly === idx;
            return (
              <button
                key={`${m.uci}-${idx}`}
                type="button"
                onClick={() => onSelectPly(idx)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-xs font-medium ring-1 transition ${
                  isSelected
                    ? 'bg-amber-300/20 text-amber-100 ring-amber-300/30'
                    : 'bg-white/[0.04] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="text-slate-500">
                  {m.moveNumber}
                  {m.color === 'b' ? '..' : '.'}
                </span>
                <span>{m.san}</span>
                <span
                  className={`rounded px-1 text-[10px] font-bold ring-1 ring-white/15 ${meta.bg} ${meta.text}`}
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
