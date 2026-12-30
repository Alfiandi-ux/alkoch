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
    badge: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
    icon: <Sparkles className="h-3.5 w-3.5" />,
  },
  good: {
    badge: 'bg-sky-100 text-sky-700 ring-sky-200',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  inaccuracy: {
    badge: 'bg-amber-100 text-amber-700 ring-amber-200',
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  mistake: {
    badge: 'bg-orange-100 text-orange-700 ring-orange-200',
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  blunder: {
    badge: 'bg-rose-100 text-rose-700 ring-rose-200',
    icon: <ShieldAlert className="h-3.5 w-3.5" />,
  },
};

const MOVE_CHIP_INACTIVE =
  'bg-white text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-900 active:scale-95';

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
    <div className="nb-card-lg flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-col gap-2.5 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm shadow-sky-200">
            <Sparkles className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-extrabold tracking-tight text-slate-900">Coach</h2>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 ring-1 ring-emerald-200/70">
            AI
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onHint && (
            <button
              type="button"
              onClick={onHint}
              disabled={!canHint || isHintLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-bold text-amber-950 shadow-sm shadow-amber-200 transition hover:bg-amber-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              title="Minta petunjuk langkah terbaik pada posisi saat ini"
            >
              {isHintLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <HelpCircle className="h-3.5 w-3.5" />
              )}
              Petunjuk
            </button>
          )}
          <button
            type="button"
            onClick={onToggleArrows}
            className="nb-btn inline-flex h-9 items-center gap-1.5 px-3 text-xs font-bold"
            title="Tampilkan atau sembunyikan panah analisis di papan"
          >
            {showArrows ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            Panah
          </button>
          {canUndo && (
            <button
              type="button"
              onClick={onUndoMove}
              className="nb-btn inline-flex h-9 items-center gap-1.5 px-3 text-xs font-bold"
              title="Ulangi langkah terakhir"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ulang
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
        {opening && (
          <div className="rounded-2xl border border-sky-200/70 bg-sky-50 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-sky-700">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{opening.name}</span>
              </div>
              <span className="rounded-lg bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-sky-700 ring-1 ring-sky-200">
                ECO {opening.eco}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{opening.idea}</p>
          </div>
        )}

        {(multiPvLines.length > 0 || isMultiPvLoading) && (
          <div className="space-y-2.5 rounded-2xl border border-indigo-200/70 bg-indigo-50/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600 ring-1 ring-indigo-200">
                Top Kandidat
              </span>
              {isMultiPvLoading && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
              )}
            </div>
            {multiPvLines.length > 0 && (
              <div className="space-y-1.5">
                {multiPvLines.map((line) => (
                  <div
                    key={line.multipv}
                    className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 text-xs ring-1 ring-indigo-100"
                  >
                    <span className="shrink-0 font-mono text-[11px] font-bold text-slate-400">
                      #{line.multipv}
                    </span>
                    <span className="shrink-0 rounded-lg bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-100">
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
                            className={`cursor-pointer rounded-lg px-1.5 py-1 font-mono text-[11px] font-semibold transition ${
                              isActive
                                ? 'bg-indigo-500 text-white shadow-sm shadow-indigo-200'
                                : MOVE_CHIP_INACTIVE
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
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-amber-900">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <span>{hintText}</span>
          </div>
        )}

        {activePreviewKey && onClearPreview && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800">
              Mode pratinjau variasi
            </span>
            <button
              type="button"
              onClick={onClearPreview}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100 active:scale-95"
            >
              <X className="h-3 w-3" />
              Kembali
            </button>
          </div>
        )}

        {isAnalyzing && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-xs font-semibold text-sky-700 sm:text-sm">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-500" />
            <span>Stockfish sedang mengevaluasi posisi &amp; menyusun penjelasan...</span>
          </div>
        )}

        {!feedback && !isAnalyzing && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-7 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-white shadow-md shadow-amber-200">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-800">
              Siap Melatih Permainanmu
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Jalankan satu langkah di papan, pilih skenario latihan, atau buka tab{' '}
              <strong className="font-bold text-violet-600">Cek Permainan</strong> untuk
              menganalisis seluruh game.
            </p>
          </div>
        )}

        {feedback && (
          <div className="space-y-3">
            {/* Quality & Eval Summary */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${
                      QUALITY_STYLES[feedback.quality].badge
                    }`}
                  >
                    {QUALITY_STYLES[feedback.quality].icon}
                    {feedback.qualityLabel}
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {feedback.moveNumber}.
                    {feedback.moverColor === 'b' ? '..' : ''} {feedback.playedSan}
                  </span>
                </div>

                <div className="rounded-lg bg-white px-2 py-1 font-mono text-xs text-slate-500 ring-1 ring-slate-200">
                  {feedback.evalBefore} <span className="text-slate-300">→</span>{' '}
                  <span className="font-bold text-slate-800">{feedback.evalAfter}</span>
                </div>
              </div>
              <p className="text-sm font-semibold leading-snug text-slate-800">
                {feedback.headline}
              </p>

              {feedback.tacticsFound.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {feedback.tacticsFound.map((tactic) => (
                    <span
                      key={tactic}
                      className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200"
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
                    className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-bold text-amber-950 shadow-sm shadow-amber-200 transition hover:bg-amber-300 active:scale-[0.99]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Coba Lagi Langkah Ini
                  </button>
                )}
            </div>

            {/* 1. Analisis langkah */}
            <div className="space-y-2 rounded-2xl border border-amber-200/80 bg-amber-50 p-3.5">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 ring-1 ring-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {feedback.quality === 'best' || feedback.quality === 'good'
                    ? 'Analisis Langkah'
                    : 'Mengapa Langkah Ini Buruk'}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">{feedback.whyBad}</p>
            </div>

            {/* 2. Ancaman lawan */}
            <div className="space-y-2 rounded-2xl border border-rose-200/80 bg-rose-50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-rose-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-rose-700 ring-1 ring-rose-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Apa Ancaman Lawan</span>
                </div>
                {showArrows && feedback.quality !== 'best' && feedback.quality !== 'good' && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-600 ring-1 ring-rose-200">
                    Panah Merah
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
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
                        className={`h-7 cursor-pointer rounded-lg px-2 font-mono text-[11px] font-semibold transition ${
                          isActive
                            ? 'bg-rose-500 text-white shadow-sm shadow-rose-200'
                            : MOVE_CHIP_INACTIVE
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

            {/* 3. Alternatif lebih baik */}
            <div className="space-y-2 rounded-2xl border border-emerald-200/80 bg-emerald-50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200">
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>Langkah Alternatif Lebih Baik</span>
                </div>
                {showArrows && (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
                    Panah Hijau
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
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
                        className={`h-7 cursor-pointer rounded-lg px-2 font-mono text-[11px] font-semibold transition ${
                          isActive
                            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200'
                            : MOVE_CHIP_INACTIVE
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
