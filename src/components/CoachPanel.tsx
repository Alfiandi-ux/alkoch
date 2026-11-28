import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { CoachFeedback, MoveQuality } from '../coach/nlCoach';

interface Props {
  feedback: CoachFeedback | null;
  isAnalyzing: boolean;
  showArrows: boolean;
  onToggleArrows: () => void;
  onUndoMove: () => void;
  canUndo: boolean;
}

const QUALITY_STYLES: Record<
  MoveQuality,
  { badge: string; border: string; icon: React.ReactNode }
> = {
  best: {
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    border: 'border-emerald-500/30',
    icon: <Sparkles className="w-4 h-4 text-emerald-400" />,
  },
  good: {
    badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    border: 'border-sky-500/30',
    icon: <CheckCircle2 className="w-4 h-4 text-sky-400" />,
  },
  inaccuracy: {
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    border: 'border-amber-500/30',
    icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
  },
  mistake: {
    badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    border: 'border-orange-500/30',
    icon: <AlertTriangle className="w-4 h-4 text-orange-400" />,
  },
  blunder: {
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    border: 'border-rose-500/40',
    icon: <ShieldAlert className="w-4 h-4 text-rose-400" />,
  },
};

export const CoachPanel: React.FC<Props> = ({
  feedback,
  isAnalyzing,
  showArrows,
  onToggleArrows,
  onUndoMove,
  canUndo,
}) => {
  return (
    <div className="flex flex-col h-full bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <h2 className="font-semibold text-sm tracking-wide text-slate-100">
            alkoch AI Coach
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleArrows}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            title="Tampilkan atau sembunyikan panah analisis di papan"
          >
            {showArrows ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Panah
          </button>
          {canUndo && (
            <button
              type="button"
              onClick={onUndoMove}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
              title="Ulangi langkah terakhir"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulang
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {isAnalyzing && (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/70 text-slate-300 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
            <span>Stockfish sedang mengevaluasi posisi & menyusun penjelasan...</span>
          </div>
        )}

        {!feedback && !isAnalyzing && (
          <div className="p-5 rounded-xl bg-slate-800/40 border border-dashed border-slate-700 text-center space-y-2">
            <Sparkles className="w-7 h-7 text-emerald-400 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              Siap Melatih Permainanmu
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Jalankan satu langkah di papan catur atau pilih skenario latihan.{' '}
              <strong className="text-slate-200">alkoch</strong> akan menjelaskan
              mengapa sebuah langkah buruk, apa ancaman lawan, dan langkah alternatif
              terbaik dalam bahasa natural.
            </p>
          </div>
        )}

        {feedback && (
          <div className="space-y-3.5">
            {/* Quality & Eval Summary */}
            <div
              className={`p-3.5 rounded-xl bg-slate-800/60 border ${
                QUALITY_STYLES[feedback.quality].border
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      QUALITY_STYLES[feedback.quality].badge
                    }`}
                  >
                    {QUALITY_STYLES[feedback.quality].icon}
                    {feedback.qualityLabel}
                  </span>
                  <span className="text-sm font-mono font-bold text-slate-100">
                    {feedback.moveNumber}.
                    {feedback.moverColor === 'b' ? '..' : ''} {feedback.playedSan}
                  </span>
                </div>

                <div className="text-xs font-mono text-slate-400 bg-slate-900/80 px-2 py-0.5 rounded-md border border-slate-700/70">
                  {feedback.evalBefore} →{' '}
                  <span className="text-slate-200 font-semibold">
                    {feedback.evalAfter}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-200 font-medium leading-snug">
                {feedback.headline}
              </p>
            </div>

            {/* 1. Mengapa Langkah Buruk / Evaluasi Langkah */}
            <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/25 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {feedback.quality === 'best' || feedback.quality === 'good'
                    ? 'Analisis Langkah'
                    : 'Mengapa Langkah Ini Buruk'}
                </span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {feedback.whyBad}
              </p>
            </div>

            {/* 2. Apa Ancaman Lawan */}
            <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/25 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-300 text-xs font-bold uppercase tracking-wider">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Apa Ancaman Lawan</span>
                </div>
                {showArrows && feedback.quality !== 'best' && feedback.quality !== 'good' && (
                  <span className="text-[10px] font-medium text-rose-300/80">
                    Panah Merah
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {feedback.opponentThreat}
              </p>
              {feedback.threatLineSan.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {feedback.threatLineSan.map((san, idx) => (
                    <span
                      key={`${san}-${idx}`}
                      className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-200 border border-rose-500/30"
                    >
                      {san}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Langkah Alternatif Lebih Baik */}
            <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/25 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Langkah Alternatif Lebih Baik</span>
                </div>
                {showArrows && (
                  <span className="text-[10px] font-medium text-emerald-300/80">
                    Panah Hijau
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {feedback.betterAlternative}
              </p>
              {feedback.bestLineSan.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {feedback.bestLineSan.map((san, idx) => (
                    <span
                      key={`${san}-${idx}`}
                      className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/60 text-emerald-200 border border-emerald-500/30"
                    >
                      {san}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
