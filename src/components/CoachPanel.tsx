import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { CoachFeedback, MoveQuality } from '../coach/nlCoach';
import { OpeningInfo } from '../coach/openingBook';

export interface MultiPvLineDisplay {
  multipv: number;
  evalText: string;
  sanMoves: string[];
  uciMoves: string[];
  baseFen: string;
}

interface Props {
  feedback: CoachFeedback | null;
  opening: OpeningInfo | null;
  multiPvLines?: MultiPvLineDisplay[];
  isMultiPvLoading?: boolean;
  isAnalyzing: boolean;
  showArrows: boolean;
  onToggleArrows: () => void;
  onUndoMove: () => void;
  canUndo: boolean;
  onHint?: () => void;
  canHint?: boolean;
  isHintLoading?: boolean;
  hintText?: string | null;
  onRetryMistake?: (feedback: CoachFeedback) => void;
  canRetry?: boolean;
  activePreviewKey?: string | null;
  onPreviewLineMove?: (
    lineType: string,
    baseFen: string,
    uciMoves: string[],
    stepIdx: number
  ) => void;
  onClearPreview?: () => void;
}

const QUALITY_STYLES: Record<
  MoveQuality,
  { badge: string; icon: React.ReactNode }
> = {
  best: {
    badge: 'bg-emerald-400/15 text-emerald-300 ring-emerald-300/30',
    icon: <Sparkles className="w-3.5 h-3.5" />,
  },
  good: {
    badge: 'bg-sky-400/15 text-sky-300 ring-sky-300/30',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  inaccuracy: {
    badge: 'bg-amber-300/15 text-amber-300 ring-amber-300/30',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
  mistake: {
    badge: 'bg-orange-400/15 text-orange-300 ring-orange-300/30',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
  blunder: {
    badge: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
  },
};

export const CoachPanel: React.FC<Props> = ({
  feedback,
  opening,
  multiPvLines = [],
  isMultiPvLoading = false,
  isAnalyzing,
  showArrows,
  onToggleArrows,
  onUndoMove,
  canUndo,
  onHint,
  canHint = false,
  isHintLoading = false,
  hintText = null,
  onRetryMistake,
  canRetry = false,
  activePreviewKey = null,
  onPreviewLineMove,
  onClearPreview,
}) => {
  return (
    <div className="flex h-full flex-col overflow-hidden nb-card-lg">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]" />
          <h2 className="text-sm font-semibold tracking-wide text-white">
            alkoch AI Coach
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onHint && (
            <button
              type="button"
              onClick={onHint}
              disabled={!canHint || isHintLoading}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-200 ring-1 ring-emerald-300/25 transition hover:bg-emerald-400/25 disabled:opacity-40"
              title="Minta petunjuk langkah terbaik pada posisi saat ini"
            >
              {isHintLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <HelpCircle className="w-3.5 h-3.5" />
              )}
              Petunjuk
            </button>
          )}
          <button
            type="button"
            onClick={onToggleArrows}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
            title="Tampilkan atau sembunyikan panah analisis di papan"
          >
            {showArrows ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Panah
          </button>
          {canUndo && (
            <button
              type="button"
              onClick={onUndoMove}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
              title="Ulangi langkah terakhir"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulang
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4">
        {opening && (
          <div className="nb-card space-y-1 border-sky-300/20 bg-sky-400/[0.07] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-100">
                <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                <span>{opening.name}</span>
              </div>
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-100 ring-1 ring-white/15">
                ECO {opening.eco}
              </span>
            </div>
            <p className="text-xs leading-snug text-slate-300">{opening.idea}</p>
          </div>
        )}

        {(multiPvLines.length > 0 || isMultiPvLoading) && (
          <div className="nb-card space-y-2 p-3">
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-sky-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200 ring-1 ring-sky-300/25">
                Top Kandidat (MultiPV)
              </span>
              {isMultiPvLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" />
              )}
            </div>
            {multiPvLines.length > 0 && (
              <div className="space-y-1.5">
                {multiPvLines.map((line) => (
                  <div
                    key={line.multipv}
                    className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-2 py-1.5 text-xs ring-1 ring-white/10"
                  >
                    <span className="shrink-0 font-mono font-semibold text-slate-500">
                      #{line.multipv}
                    </span>
                    <span className="shrink-0 rounded-md bg-slate-950/60 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-200 ring-1 ring-white/10">
                      {line.evalText}
                    </span>
                    <div className="flex flex-wrap gap-1 overflow-hidden">
                      {line.sanMoves.map((san, idx) => {
                        const key = `multipv-${line.multipv}-${idx}`;
                        const isActive = activePreviewKey === key;
                        return (
                          <button
                            key={`${san}-${idx}`}
                            type="button"
                            onClick={() =>
                              onPreviewLineMove?.(
                                `multipv-${line.multipv}`,
                                line.baseFen,
                                line.uciMoves,
                                idx
                              )
                            }
                            className={`cursor-pointer rounded px-1 py-0.5 font-mono text-[11px] font-medium ring-1 transition ${
                              isActive
                                ? 'bg-emerald-400/25 text-emerald-100 ring-emerald-300/30'
                                : 'bg-white/[0.05] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                            }`}
                            title="Klik untuk pratinjau langkah ini"
                          >
                            {san}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {hintText && (
          <div className="nb-card flex items-start gap-2 border-emerald-300/20 bg-emerald-400/[0.07] p-3 text-xs font-medium text-emerald-100/90">
            <HelpCircle className="mt-0.5 w-4 h-4 shrink-0 text-emerald-300" />
            <span>{hintText}</span>
          </div>
        )}

        {activePreviewKey && onClearPreview && (
          <div className="nb-card flex items-center justify-between gap-2 border-amber-300/25 bg-amber-300/[0.10] p-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-100">
              Mode Pratinjau Variasi Aktif
            </span>
            <button
              type="button"
              onClick={onClearPreview}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold uppercase text-amber-100 ring-1 ring-white/15 transition hover:bg-white/15"
            >
              <X className="w-3 h-3" />
              Kembali
            </button>
          </div>
        )}
        {isAnalyzing && (
          <div className="nb-card flex items-center gap-3 border-amber-300/25 bg-amber-300/[0.10] p-3.5 text-sm font-medium text-amber-100">
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
            <span>Stockfish sedang mengevaluasi posisi &amp; menyusun penjelasan...</span>
          </div>
        )}

        {!feedback && !isAnalyzing && (
          <div className="nb-card space-y-2.5 p-5 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/30 to-teal-500/20 ring-1 ring-emerald-300/30 shadow-lg shadow-emerald-500/10">
              <Sparkles className="w-5 h-5 text-emerald-200" />
            </div>
            <p className="text-sm font-semibold uppercase tracking-wide text-white">
              Siap Melatih Permainanmu
            </p>
            <p className="text-xs leading-relaxed text-slate-400">
              Jalankan satu langkah di papan catur, pilih skenario latihan, atau buka tab{' '}
              <strong className="rounded bg-amber-300/15 px-1 font-semibold text-amber-200">
                Cek Permainan
              </strong>{' '}
              untuk menganalisis seluruh game seperti Chessis!
            </p>
          </div>
        )}

        {feedback && (
          <div className="space-y-3.5">
            {/* Quality & Eval Summary */}
            <div className="nb-card p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${
                      QUALITY_STYLES[feedback.quality].badge
                    }`}
                  >
                    {QUALITY_STYLES[feedback.quality].icon}
                    {feedback.qualityLabel}
                  </span>
                  <span className="text-sm font-mono font-semibold text-white">
                    {feedback.moveNumber}.
                    {feedback.moverColor === 'b' ? '..' : ''} {feedback.playedSan}
                  </span>
                </div>

                <div className="rounded-lg bg-slate-950/50 px-2 py-1 font-mono text-xs text-slate-400 ring-1 ring-white/10">
                  {feedback.evalBefore} →{' '}
                  <span className="font-semibold text-slate-100">{feedback.evalAfter}</span>
                </div>
              </div>
              <p className="text-sm font-medium leading-snug text-slate-100">
                {feedback.headline}
              </p>

              {feedback.tacticsFound.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {feedback.tacticsFound.map((tactic) => (
                    <span
                      key={tactic}
                      className="rounded-md bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200 ring-1 ring-emerald-300/20"
                    >
                      ⚡ {tactic}
                    </span>
                  ))}
                </div>
              )}

              {canRetry &&
                onRetryMistake &&
                (feedback.quality === 'inaccuracy' ||
                  feedback.quality === 'mistake' ||
                  feedback.quality === 'blunder') && (
                  <button
                    type="button"
                    onClick={() => onRetryMistake(feedback)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-300/15 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-amber-100 ring-1 ring-amber-300/30 transition hover:bg-amber-300/25"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Coba Lagi Langkah Ini
                  </button>
                )}
            </div>

            {/* 1. Mengapa Langkah Buruk / Evaluasi Langkah */}
            <div className="nb-card space-y-2 border-amber-300/15 bg-amber-300/[0.06] p-3.5">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-300/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200 ring-1 ring-amber-300/25">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {feedback.quality === 'best' || feedback.quality === 'good'
                    ? 'Analisis Langkah'
                    : 'Mengapa Langkah Ini Buruk'}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                {feedback.whyBad}
              </p>
            </div>

            {/* 2. Apa Ancaman Lawan */}
            <div className="nb-card space-y-2 border-rose-400/20 bg-rose-500/[0.07] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-rose-200 ring-1 ring-rose-400/30">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Apa Ancaman Lawan</span>
                </div>
                {showArrows && feedback.quality !== 'best' && feedback.quality !== 'good' && (
                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-200 ring-1 ring-rose-400/25">
                    Panah Merah
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                {feedback.opponentThreat}
              </p>
              {feedback.threatLineSan.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {feedback.threatLineSan.map((san, idx) => {
                    const key = `threat-${idx}`;
                    const isActive = activePreviewKey === key;
                    return (
                      <button
                        key={`${san}-${idx}`}
                        type="button"
                        onClick={() =>
                          onPreviewLineMove?.(
                            'threat',
                            feedback.fenAfter,
                            feedback.threatLineUci,
                            idx
                          )
                        }
                        className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ring-1 transition ${
                          isActive
                            ? 'bg-rose-500/30 text-rose-100 ring-rose-400/40'
                            : 'bg-white/[0.05] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                        }`}
                        title="Klik untuk pratinjau posisi pada langkah ini"
                      >
                        {san}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Langkah Alternatif Lebih Baik */}
            <div className="nb-card space-y-2 border-emerald-300/20 bg-emerald-400/[0.07] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-300/25">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Langkah Alternatif Lebih Baik</span>
                </div>
                {showArrows && (
                  <span className="rounded bg-emerald-400/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-200 ring-1 ring-emerald-300/20">
                    Panah Hijau
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-200">
                {feedback.betterAlternative}
              </p>
              {feedback.bestLineSan.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {feedback.bestLineSan.map((san, idx) => {
                    const key = `best-${idx}`;
                    const isActive = activePreviewKey === key;
                    return (
                      <button
                        key={`${san}-${idx}`}
                        type="button"
                        onClick={() =>
                          onPreviewLineMove?.(
                            'best',
                            feedback.fenBefore,
                            feedback.bestLineUci,
                            idx
                          )
                        }
                        className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ring-1 transition ${
                          isActive
                            ? 'bg-emerald-400/25 text-emerald-100 ring-emerald-300/40'
                            : 'bg-white/[0.05] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                        }`}
                        title="Klik untuk pratinjau posisi pada langkah ini"
                      >
                        {san}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
