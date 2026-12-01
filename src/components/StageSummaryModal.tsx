import React from 'react';
import { Award, ArrowRight, Home, RotateCcw, Trophy } from 'lucide-react';
import { TrackConfig } from '../game/types';

interface StageSummaryModalProps {
  track: TrackConfig;
  hasNextTrack: boolean;
  summary: {
    rank: number;
    raceTime: number;
    score: number;
    quizzesCorrect: number;
    totalQuizzes: number;
  };
  onRetry: () => void;
  onNextTrack: () => void;
  onBackToMenu: () => void;
}

function formatRaceTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export const StageSummaryModal: React.FC<StageSummaryModalProps> = ({
  track,
  hasNextTrack,
  summary,
  onRetry,
  onNextTrack,
  onBackToMenu,
}) => {
  const isPodium = summary.rank <= 3;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-6 md:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{track.title}</span>
            <span aria-hidden="true">·</span>
            <span className={summary.rank === 1 ? 'text-amber-400 font-semibold' : 'text-emerald-400 font-semibold'}>
              체커기 통과 ({summary.rank}위 완주)
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-50 flex items-center gap-2.5">
            <Trophy className={`w-7 h-7 ${summary.rank === 1 ? 'text-amber-400' : 'text-sky-400'}`} />
            <span>
              {summary.rank === 1
                ? '1위 우승! 팩트 & 매너 챔피언'
                : `${summary.rank}위로 결승선 통과`}
            </span>
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {track.badgeDesc}
          </p>
        </div>

        {/* Clean Tabular Breakdown */}
        <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-800">
          <div>
            <div className="text-xs text-slate-400">최종 순위</div>
            <div className="text-2xl font-bold font-mono-tabular text-amber-400">
              {summary.rank}위 / 4대
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">완주 기록</div>
            <div className="text-2xl font-bold font-mono-tabular text-slate-100">
              {formatRaceTime(summary.raceTime)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">레이스 종합 점수</div>
            <div className="text-xl font-bold font-mono-tabular text-sky-400">
              {summary.score.toLocaleString()}점
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">윤리 퀴즈 정답</div>
            <div className="text-xl font-bold font-mono-tabular text-emerald-400">
              {summary.quizzesCorrect} / {summary.totalQuizzes}
            </div>
          </div>
        </div>

        {isPodium && (
          <div className="flex items-center gap-3 p-3.5 rounded-lg bg-slate-800/60 border border-slate-700/70">
            <Award className="w-7 h-7 text-amber-400 shrink-0" />
            <div>
              <div className="text-sm font-bold text-slate-100">{track.badgeTitle} 배지 획득</div>
              <div className="text-xs text-slate-400">{track.subtitle}</div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onBackToMenu}
            className="px-4 py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>트랙 목록</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>다시 달리기</span>
            </button>

            {hasNextTrack && (
              <button
                type="button"
                onClick={onNextTrack}
                className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>다음 트랙</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
