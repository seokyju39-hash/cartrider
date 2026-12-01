import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { soundEngine } from '../audio/soundEffects';
import { QuizQuestion } from '../game/types';

interface QuizModalProps {
  quiz: QuizQuestion;
  onComplete: (correct: boolean) => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({ quiz, onComplete }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === quiz.correctIndex;

  const handleSelect = (idx: number) => {
    if (answered) return;
    setSelected(idx);
    if (idx === quiz.correctIndex) {
      soundEngine.playQuizCorrect();
    } else {
      soundEngine.playQuizWrong();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!answered) {
        if (e.key === '1') handleSelect(0);
        if (e.key === '2') handleSelect(1);
        if (e.key === '3') handleSelect(2);
        if (e.key === '4') handleSelect(3);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onComplete(selected === quiz.correctIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
    >
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-6 md:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>윤리 피트스톱 퀴즈</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">{quiz.category}</span>
          </div>
          <h2 id="quiz-modal-title" className="text-xl md:text-2xl font-bold text-slate-50">
            {quiz.title}
          </h2>
          <p className="text-sm md:text-base text-slate-300 leading-relaxed pt-1">
            {quiz.scenario}
          </p>
        </div>

        <div className="space-y-2.5">
          {quiz.options.map((opt, idx) => {
            const isChoice = selected === idx;
            const isRightOption = idx === quiz.correctIndex;

            let styleClass =
              'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-slate-500';
            if (answered) {
              if (isRightOption) {
                styleClass = 'bg-emerald-950/70 border-emerald-500 text-emerald-100';
              } else if (isChoice) {
                styleClass = 'bg-rose-950/70 border-rose-500 text-rose-100';
              } else {
                styleClass = 'bg-slate-900 border-slate-800 text-slate-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={answered}
                onClick={() => handleSelect(idx)}
                className={`w-full min-h-[48px] text-left px-4 py-3 rounded-lg border transition-colors flex items-start gap-3 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer ${styleClass}`}
              >
                <span className="font-mono-tabular text-xs font-bold mt-0.5 text-slate-400 shrink-0">
                  {idx + 1}.
                </span>
                <span className="text-sm md:text-base leading-snug flex-1">{opt}</span>
                {answered && isRightOption && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                )}
                {answered && isChoice && !isRightOption && (
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="pt-2 border-t border-slate-800 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold">
                {isCorrect ? (
                  <span className="text-emerald-400">
                    정답입니다 · 울트라 부스터 + 방패 + N2O 충전!
                  </span>
                ) : (
                  <span className="text-amber-400">
                    아쉽네요 · 올바른 기준을 확인하고 다시 출발하세요
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{quiz.explanation}</p>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => onComplete(isCorrect)}
                className="px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                레이스 재개하기
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
