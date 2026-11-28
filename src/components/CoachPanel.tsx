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
  { badge: string; icon: React.ReactNode }
> = {
  best: {
    badge: 'bg-[#00E599] text-black',
    icon: <Sparkles className="w-4 h-4 text-black" />,
  },
  good: {
    badge: 'bg-[#38BDF8] text-black',
    icon: <CheckCircle2 className="w-4 h-4 text-black" />,
  },
  inaccuracy: {
    badge: 'bg-[#FFE500] text-black',
    icon: <AlertTriangle className="w-4 h-4 text-black" />,
  },
  mistake: {
    badge: 'bg-[#FB923C] text-black',
    icon: <AlertTriangle className="w-4 h-4 text-black" />,
  },
  blunder: {
    badge: 'bg-[#FF4D4D] text-white',
    icon: <ShieldAlert className="w-4 h-4 text-white" />,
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
    <div className="flex flex-col h-full nb-card-lg bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b-[3px] border-black bg-[#FFE500]">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-[#00E599] border-2 border-black" />
          <h2 className="font-black text-sm uppercase tracking-wider text-black">
            alkoch AI Coach
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleArrows}
            className="nb-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-black uppercase bg-white text-black"
            title="Tampilkan atau sembunyikan panah analisis di papan"
          >
            {showArrows ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Panah
          </button>
          {canUndo && (
            <button
              type="button"
              onClick={onUndoMove}
              className="nb-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-black uppercase bg-white text-black"
              title="Ulangi langkah terakhir"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulang
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FFFDF5]">
        {isAnalyzing && (
          <div className="nb-card p-3.5 bg-[#FFE500] flex items-center gap-3 text-black text-sm font-bold">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Stockfish sedang mengevaluasi posisi &amp; menyusun penjelasan...</span>
          </div>
        )}

        {!feedback && !isAnalyzing && (
          <div className="nb-card p-5 bg-white text-center space-y-2.5">
            <div className="w-11 h-11 mx-auto bg-[#00E599] border-2 border-black shadow-[3px_3px_0px_0px_#000] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-black" />
            </div>
            <p className="text-sm font-black uppercase text-black">
              Siap Melatih Permainanmu
            </p>
            <p className="text-xs font-medium text-black/80 leading-relaxed">
              Jalankan satu langkah di papan catur, pilih skenario latihan, atau buka tab{' '}
              <strong className="px-1 bg-[#FFE500] border border-black">Cek Permainan</strong>{' '}
              untuk menganalisis seluruh game seperti Chessis!
            </p>
          </div>
        )}

        {feedback && (
          <div className="space-y-4">
            {/* Quality & Eval Summary */}
            <div className="nb-card p-3.5 bg-white">
              <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-black uppercase border-2 border-black shadow-[2px_2px_0px_0px_#000] ${
                      QUALITY_STYLES[feedback.quality].badge
                    }`}
                  >
                    {QUALITY_STYLES[feedback.quality].icon}
                    {feedback.qualityLabel}
                  </span>
                  <span className="text-sm font-mono font-black text-black">
                    {feedback.moveNumber}.
                    {feedback.moverColor === 'b' ? '..' : ''} {feedback.playedSan}
                  </span>
                </div>

                <div className="text-xs font-mono font-bold text-black bg-[#FFFDF5] px-2 py-0.5 border-2 border-black">
                  {feedback.evalBefore} →{' '}
                  <span className="font-black">{feedback.evalAfter}</span>
                </div>
              </div>
              <p className="text-sm text-black font-bold leading-snug">
                {feedback.headline}
              </p>
            </div>

            {/* 1. Mengapa Langkah Buruk / Evaluasi Langkah */}
            <div className="nb-card p-3.5 bg-[#FFFBEB] space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#FFE500] border-2 border-black text-black text-[11px] font-black uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {feedback.quality === 'best' || feedback.quality === 'good'
                    ? 'Analisis Langkah'
                    : 'Mengapa Langkah Ini Buruk'}
                </span>
              </div>
              <p className="text-sm font-medium text-black leading-relaxed">
                {feedback.whyBad}
              </p>
            </div>

            {/* 2. Apa Ancaman Lawan */}
            <div className="nb-card p-3.5 bg-[#FFF1F2] space-y-2">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#FF4D4D] border-2 border-black text-white text-[11px] font-black uppercase tracking-wider">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Apa Ancaman Lawan</span>
                </div>
                {showArrows && feedback.quality !== 'best' && feedback.quality !== 'good' && (
                  <span className="text-[10px] font-black uppercase px-1.5 py-0.5 bg-white border border-black text-[#FF4D4D]">
                    Panah Merah
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-black leading-relaxed">
                {feedback.opponentThreat}
              </p>
              {feedback.threatLineSan.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {feedback.threatLineSan.map((san, idx) => (
                    <span
                      key={`${san}-${idx}`}
                      className="text-[11px] font-mono font-bold px-1.5 py-0.5 bg-white text-black border-2 border-black"
                    >
                      {san}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Langkah Alternatif Lebih Baik */}
            <div className="nb-card p-3.5 bg-[#ECFDF5] space-y-2">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#00E599] border-2 border-black text-black text-[11px] font-black uppercase tracking-wider">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Langkah Alternatif Lebih Baik</span>
                </div>
                {showArrows && (
                  <span className="text-[10px] font-black uppercase px-1.5 py-0.5 bg-white border border-black text-[#00A86B]">
                    Panah Hijau
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-black leading-relaxed">
                {feedback.betterAlternative}
              </p>
              {feedback.bestLineSan.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {feedback.bestLineSan.map((san, idx) => (
                    <span
                      key={`${san}-${idx}`}
                      className="text-[11px] font-mono font-bold px-1.5 py-0.5 bg-white text-black border-2 border-black"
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
