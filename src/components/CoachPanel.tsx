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
    <div className="flex flex-col h-full nb-card-lg bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b-[3px] border-black bg-[#FFE500] gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-[#00E599] border-2 border-black" />
          <h2 className="font-black text-sm uppercase tracking-wider text-black">
            alkoch AI Coach
          </h2>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onHint && (
            <button
              type="button"
              onClick={onHint}
              disabled={!canHint || isHintLoading}
              className="nb-btn inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black uppercase bg-[#00E599] text-black disabled:opacity-50"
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
        {opening && (
          <div className="nb-card p-3 bg-[#E0F2FE] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-black">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{opening.name}</span>
              </div>
              <span className="text-[10px] font-mono font-black px-1.5 py-0.5 bg-white border-2 border-black text-black">
                ECO {opening.eco}
              </span>
            </div>
            <p className="text-xs font-medium text-black/85 leading-snug">{opening.idea}</p>
          </div>
        )}

        {(multiPvLines.length > 0 || isMultiPvLoading) && (
          <div className="nb-card p-3 bg-white space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 bg-[#38BDF8] border-2 border-black text-black">
                Top Kandidat (MultiPV)
              </span>
              {isMultiPvLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
              )}
            </div>
            {multiPvLines.length > 0 && (
              <div className="space-y-1.5">
                {multiPvLines.map((line) => (
                  <div
                    key={line.multipv}
                    className="flex items-center gap-2 text-xs bg-[#FFFDF5] border-2 border-black px-2 py-1.5"
                  >
                    <span className="font-mono font-black text-black/60 shrink-0">
                      #{line.multipv}
                    </span>
                    <span className="font-mono font-black px-1.5 py-0.5 bg-[#FFE500] border border-black text-[11px] shrink-0">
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
                            className={`font-mono font-bold text-[11px] px-1 py-0.5 border border-black transition cursor-pointer ${
                              isActive
                                ? 'bg-[#00E599] text-black'
                                : 'bg-white text-black hover:bg-[#FFE500]'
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
          <div className="nb-card p-3 bg-[#ECFDF5] flex items-start gap-2 text-xs font-bold text-black">
            <HelpCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#00A86B]" />
            <span>{hintText}</span>
          </div>
        )}

        {activePreviewKey && onClearPreview && (
          <div className="nb-card p-2.5 bg-[#FFE500] flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase text-black">
              Mode Pratinjau Variasi Aktif
            </span>
            <button
              type="button"
              onClick={onClearPreview}
              className="nb-btn inline-flex items-center gap-1 px-2 py-0.5 bg-white text-[11px] font-black uppercase text-black"
            >
              <X className="w-3 h-3" />
              Kembali
            </button>
          </div>
        )}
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

              {feedback.tacticsFound.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {feedback.tacticsFound.map((tactic) => (
                    <span
                      key={tactic}
                      className="text-[10px] font-black uppercase px-2 py-0.5 bg-[#A7F3D0] text-black border-2 border-black"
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
                    className="nb-btn mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#FFE500] text-xs font-black uppercase text-black"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Coba Lagi Langkah Ini
                  </button>
                )}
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
                        className={`text-[11px] font-mono font-bold px-1.5 py-0.5 border-2 border-black transition cursor-pointer ${
                          isActive
                            ? 'bg-[#FF4D4D] text-white shadow-[2px_2px_0px_0px_#000]'
                            : 'bg-white text-black hover:bg-[#FFE500]'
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
                        className={`text-[11px] font-mono font-bold px-1.5 py-0.5 border-2 border-black transition cursor-pointer ${
                          isActive
                            ? 'bg-[#00E599] text-black shadow-[2px_2px_0px_0px_#000]'
                            : 'bg-white text-black hover:bg-[#FFE500]'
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
