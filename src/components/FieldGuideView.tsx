import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Lock } from 'lucide-react';
import { TRACKS } from '../data/tracks';
import { ProgressMap } from '../game/types';

interface FieldGuideViewProps {
  unlockedQuizIds: string[];
  progress: ProgressMap;
  onStartTrack: (trackId: number) => void;
}

export const FieldGuideView: React.FC<FieldGuideViewProps> = ({
  unlockedQuizIds,
  progress,
  onStartTrack,
}) => {
  const [activeTrackFilter, setActiveTrackFilter] = useState<number>(0);

  const visibleTracks =
    activeTrackFilter === 0 ? TRACKS : TRACKS.filter((t) => t.id === activeTrackFilter);

  return (
    <section className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
            <BookOpen className="w-4 h-4" />
            <span>디지털 윤리 &amp; 리터러시 핵심 노트</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-50">
            윤리 도감
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            트랙의 윤리 퀴즈 게이트를 통과하며 학습한 디지털 시민 핵심 원칙을 복습할 수 있습니다.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTrackFilter(0)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTrackFilter === 0
                ? 'bg-slate-800 text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            전체 ({TRACKS.reduce((acc, t) => acc + t.quizzes.length, 0)})
          </button>
          {TRACKS.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => setActiveTrackFilter(tr.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTrackFilter === tr.id
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              트랙 {tr.id}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-10">
        {visibleTracks.map((track) => {
          const saved = progress[track.id];
          return (
            <div key={track.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-xs text-slate-400 flex items-center gap-2">
                    <span>{track.title}</span>
                    <span aria-hidden="true">·</span>
                    <span className={saved?.cleared ? 'text-emerald-400' : 'text-slate-500'}>
                      {saved?.cleared ? `최고 ${saved.bestRank}위 · ${track.badgeTitle}` : '미완주 트랙'}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-100">{track.subtitle}</h2>
                </div>

                <button
                  type="button"
                  onClick={() => onStartTrack(track.id)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-700 hover:border-amber-400 hover:text-amber-300 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  트랙 {track.id} 달리기
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {track.quizzes.map((quiz) => {
                  const isUnlocked = unlockedQuizIds.includes(quiz.id);
                  return (
                    <div
                      key={quiz.id}
                      className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-amber-400 font-medium">{quiz.category}</span>
                          {isUnlocked ? (
                            <span className="flex items-center gap-1 text-emerald-400 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>해금됨</span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-slate-500 shrink-0">
                              <Lock className="w-3.5 h-3.5" />
                              <span>미해금</span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-100">{quiz.title}</h3>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {isUnlocked
                            ? quiz.keyTakeaway
                            : '해당 트랙의 윤리 퀴즈 게이트를 통과하면 핵심 요약이 해금됩니다.'}
                        </p>
                      </div>

                      {isUnlocked && (
                        <p className="text-xs text-slate-400 pt-3 border-t border-slate-800/80 leading-relaxed">
                          {quiz.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
