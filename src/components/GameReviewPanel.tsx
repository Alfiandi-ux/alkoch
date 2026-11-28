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
    bg: 'bg-[#00E599]',
    text: 'text-black',
  },
  great: {
    label: 'Hebat',
    symbol: '!',
    bg: 'bg-[#38BDF8]',
    text: 'text-black',
  },
  best: {
    label: 'Terbaik',
    symbol: '★',
    bg: 'bg-[#86EFAC]',
    text: 'text-black',
  },
  good: {
    label: 'Bagus',
    symbol: '✓',
    bg: 'bg-white',
    text: 'text-black',
  },
  inaccuracy: {
    label: 'Kurang Akurat',
    symbol: '?!',
    bg: 'bg-[#FFE500]',
    text: 'text-black',
  },
  mistake: {
    label: 'Kesalahan',
    symbol: '?',
    bg: 'bg-[#FB923C]',
    text: 'text-black',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    bg: 'bg-[#FF4D4D]',
    text: 'text-white',
  },
};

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
      <div className="nb-card p-5 space-y-4 bg-[#FFFDF5]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-black" />
            <h3 className="font-black text-base uppercase tracking-tight">
              Mengecek Permainan...
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancelReview}
            className="nb-btn px-3 py-1 bg-[#FF4D4D] text-white text-xs font-black uppercase flex items-center gap-1"
          >
            <XCircle className="w-3.5 h-3.5" />
            Batal
          </button>
        </div>

        <div className="w-full h-6 bg-white border-2 border-black overflow-hidden relative">
          <div
            className="h-full bg-[#00E599] border-r-2 border-black transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-mono font-black text-black">
            {pct}% ({progress?.current ?? 0} / {progress?.total ?? '?'})
          </span>
        </div>

        <p className="text-xs font-mono font-bold text-black/80">
          Stockfish sedang mengevaluasi langkah:{' '}
          <span className="px-1.5 py-0.5 bg-[#FFE500] border border-black">
            {progress?.san || '...'}
          </span>
        </p>
      </div>
    );
  }

  if (!reviewResult) {
    return (
      <div className="nb-card p-4 space-y-4 bg-white">
        <div className="flex items-center justify-between border-b-2 border-black pb-2.5">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-[#FFE500] border-2 border-black text-xs font-black uppercase">
              Chessis Mode
            </span>
            <h3 className="font-black text-sm uppercase tracking-tight">
              Cek &amp; Review Permainan
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowOnlineImport((v) => !v)}
            className="nb-btn px-2.5 py-1 bg-[#38BDF8] text-black text-[11px] font-black uppercase flex items-center gap-1"
          >
            <Download className="w-3 h-3" />
            Chess.com / Lichess
          </button>
        </div>

        {showOnlineImport && (
          <div className="p-3 bg-[#FFFDF5] border-2 border-black space-y-2.5">
            <form onSubmit={handleFetchOnline} className="flex flex-wrap gap-2">
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as 'chess.com' | 'lichess')}
                className="px-2.5 py-1.5 bg-white border-2 border-black text-xs font-bold focus:outline-none"
              >
                <option value="chess.com">Chess.com</option>
                <option value="lichess">Lichess</option>
              </select>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username..."
                className="flex-1 min-w-[130px] px-2.5 py-1.5 bg-white border-2 border-black text-xs font-mono focus:outline-none focus:bg-[#FFE500]/20"
              />
              <button
                type="submit"
                disabled={isFetchingGames}
                className="nb-btn px-3 py-1.5 bg-[#00E599] text-black text-xs font-black uppercase flex items-center gap-1"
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
              <p className="text-xs font-bold text-[#FF4D4D]">{fetchError}</p>
            )}

            {fetchedGames.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {fetchedGames.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setPgnInput(g.pgn);
                      onStartReview(g.pgn);
                    }}
                    className="w-full text-left p-2 bg-white hover:bg-[#FFE500] border-2 border-black flex items-center justify-between gap-2 text-xs transition-colors"
                  >
                    <div className="truncate">
                      <span className="font-black">{g.white}</span> vs{' '}
                      <span className="font-black">{g.black}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-bold px-1.5 py-0.5 bg-black text-white">
                      {g.timeClass} · {g.date}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-black uppercase tracking-wider">
            Tempel PGN Permainan
          </label>
          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            rows={4}
            placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..."
            className="w-full p-2.5 bg-[#FFFDF5] border-2 border-black text-xs font-mono focus:outline-none focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!pgnInput.trim()}
            onClick={() => onStartReview(pgnInput)}
            className="nb-btn px-4 py-2 bg-[#FFE500] text-black text-xs font-black uppercase flex items-center gap-1.5"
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
              className="nb-btn px-3 py-2 bg-[#00E599] text-black text-xs font-black uppercase"
            >
              Review Game Saat Ini
            </button>
          )}
        </div>

        <div className="pt-2 border-t-2 border-black/20 space-y-1.5">
          <span className="text-[11px] font-black uppercase text-black/70">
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
                className="nb-btn px-2.5 py-1.5 bg-[#FFFDF5] hover:bg-[#FFE500] text-left text-xs font-bold"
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
      <div className="nb-card p-3 bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 bg-black text-[#FFE500] text-[10px] font-black uppercase">
              {reviewResult.headers.result}
            </span>
            <span className="text-xs font-black truncate">
              {reviewResult.headers.white} vs {reviewResult.headers.black}
            </span>
          </div>
          <p className="text-[11px] font-mono text-black/70 truncate mt-0.5">
            {reviewResult.headers.event} · {totalMoves} ply
          </p>
        </div>

        <button
          type="button"
          onClick={onClearReview}
          className="nb-btn px-2.5 py-1 bg-[#FFFDF5] hover:bg-[#FFE500] text-xs font-black uppercase flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Review Baru
        </button>
      </div>

      {/* Accuracy & Elo Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="nb-card p-3 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase px-1.5 py-0.5 bg-[#FFFDF5] border border-black">
              Putih
            </span>
            <span className="text-[11px] font-mono font-bold text-black/70">
              Est. {reviewResult.whiteEstimatedElo}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-2xl font-black font-mono">
              {reviewResult.whiteAccuracy}%
            </span>
            <span className="text-[10px] font-bold uppercase text-black/60">Akurasi</span>
          </div>
        </div>

        <div className="nb-card p-3 bg-[#18181B] text-white">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase px-1.5 py-0.5 bg-black border border-white/40 text-white">
              Hitam
            </span>
            <span className="text-[11px] font-mono font-bold text-white/75">
              Est. {reviewResult.blackEstimatedElo}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-2xl font-black font-mono text-[#FFE500]">
              {reviewResult.blackAccuracy}%
            </span>
            <span className="text-[10px] font-bold uppercase text-white/70">Akurasi</span>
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
      <div className="nb-card p-2 bg-[#FFFDF5] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectPly(-1)}
            disabled={activePly <= -1}
            className="nb-btn p-1.5 bg-white"
            title="Awal permainan"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.max(-1, activePly - 1))}
            disabled={activePly <= -1}
            className="nb-btn p-1.5 bg-white"
            title="Langkah sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleAutoPlay}
            className={`nb-btn px-3 py-1.5 text-xs font-black uppercase flex items-center gap-1 ${
              isAutoPlaying ? 'bg-[#FF4D4D] text-white' : 'bg-[#00E599] text-black'
            }`}
          >
            {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isAutoPlaying ? 'Jeda' : 'Putar'}
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(Math.min(totalMoves - 1, activePly + 1))}
            disabled={activePly >= totalMoves - 1}
            className="nb-btn p-1.5 bg-white"
            title="Langkah berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPly(totalMoves - 1)}
            disabled={activePly >= totalMoves - 1}
            className="nb-btn p-1.5 bg-white"
            title="Akhir permainan"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        <span className="text-xs font-mono font-black px-2 py-1 bg-white border-2 border-black">
          {activePly + 1} / {totalMoves}
        </span>
      </div>

      {/* Classification Breakdown */}
      <div className="nb-card p-3 bg-white space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-black uppercase">
          <Trophy className="w-3.5 h-3.5" />
          <span>Ringkasan Kualitas Langkah</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(Object.keys(CLASS_META) as ReviewClassification[]).map((cls) => {
            const meta = CLASS_META[cls];
            const wCount = reviewResult.counts.w[cls];
            const bCount = reviewResult.counts.b[cls];
            return (
              <div
                key={cls}
                className="flex items-center justify-between px-2 py-1 border-2 border-black bg-[#FFFDF5] text-[11px]"
              >
                <span className="flex items-center gap-1 font-bold truncate">
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 text-[10px] font-black border border-black ${meta.bg} ${meta.text}`}
                  >
                    {meta.symbol}
                  </span>
                  <span className="truncate">{meta.label}</span>
                </span>
                <span className="font-mono font-black ml-1">
                  {wCount}/{bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Key Moments */}
      {reviewResult.keyMoments.length > 0 && (
        <div className="nb-card p-3 bg-[#FFE500]/35 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-black uppercase">
            <Flame className="w-3.5 h-3.5 text-[#FF4D4D]" />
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
                  className={`nb-btn px-2 py-1 text-xs font-mono font-black flex items-center gap-1 ${
                    activePly === ply ? 'bg-[#FFE500]' : 'bg-white'
                  }`}
                >
                  <span className={`px-1 border border-black text-[10px] ${meta.bg} ${meta.text}`}>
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
      <div className="nb-card p-3 bg-white">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black uppercase">Daftar Langkah</span>
          <span className="text-[10px] font-bold text-black/60">
            Klik langkah untuk analisis detail
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
          {reviewResult.moves.map((m, idx) => {
            const meta = CLASS_META[m.classification];
            const isSelected = activePly === idx;
            return (
              <button
                key={`${m.uci}-${idx}`}
                type="button"
                onClick={() => onSelectPly(idx)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-mono font-bold border-2 border-black transition ${
                  isSelected
                    ? 'bg-[#FFE500] shadow-[2px_2px_0px_0px_#000]'
                    : 'bg-[#FFFDF5] hover:bg-white'
                }`}
              >
                <span className="text-black/60">
                  {m.moveNumber}
                  {m.color === 'b' ? '..' : '.'}
                </span>
                <span>{m.san}</span>
                <span
                  className={`px-1 text-[10px] font-black border border-black ${meta.bg} ${meta.text}`}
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
