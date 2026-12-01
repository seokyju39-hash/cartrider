import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Flame,
  Home,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from './audio/soundEffects';
import { FieldGuideView } from './components/FieldGuideView';
import { QuizModal } from './components/QuizModal';
import { RaceCanvas } from './components/RaceCanvas';
import { StageSummaryModal } from './components/StageSummaryModal';
import { KART_THUMBNAILS, TRACKS } from './data/tracks';
import {
  GameState,
  HudSnapshot,
  KartItemType,
  ProgressMap,
  QuizQuestion,
} from './game/types';

const STORAGE_PROGRESS_KEY = 'netiquette_kart_progress_v1';
const STORAGE_QUIZ_KEY = 'netiquette_kart_quizzes_v1';

function loadProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as ProgressMap) : {};
  } catch {
    return {};
  }
}

function loadUnlockedQuizzes(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_QUIZ_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

const ITEM_LABELS: Record<KartItemType, string> = {
  shield: '팩트체크 방패',
  siren: '신고 사이렌 (방해)',
  turbo: '선플 터보',
  banana: '낚시 바나나 (방해)',
  bomb: '스팸 물폭탄 (방해)',
  ink: '클릭베이트 먹물 (방해)',
};

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
}

const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-slate-300 p-4 text-center ${className}`}
      >
        <Shield className="w-8 h-8 text-amber-400 mb-2" />
        <span className="text-xs font-semibold">{fallbackLabel}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [currentTrackId, setCurrentTrackId] = useState<number>(1);
  const [runId, setRunId] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress());
  const [unlockedQuizIds, setUnlockedQuizIds] = useState<string[]>(() => loadUnlockedQuizzes());
  const [activeQuiz, setActiveQuiz] = useState<QuizQuestion | null>(null);
  const [quizBonusTrigger, setQuizBonusTrigger] = useState<{
    seq: number;
    correct: boolean;
  } | null>(null);
  const bonusSeqRef = useRef(0);
  const controlsSectionRef = useRef<HTMLElement | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    rank: 1,
    totalRacers: 4,
    lap: 1,
    totalLaps: 3,
    speedKmh: 0,
    boostGauge: 0,
    nitroCount: 1,
    heldItem: null,
    isShielded: false,
    isBoosting: false,
    score: 0,
    raceTime: 0,
    countdown: 3,
    quizzesAnswered: 0,
    quizzesCorrect: 0,
    totalQuizzes: 3,
  });

  const [raceSummary, setRaceSummary] = useState<{
    rank: number;
    raceTime: number;
    score: number;
    quizzesCorrect: number;
    totalQuizzes: number;
  }>({
    rank: 1,
    raceTime: 0,
    score: 0,
    quizzesCorrect: 0,
    totalQuizzes: 3,
  });

  const currentTrack = TRACKS.find((t) => t.id === currentTrackId) ?? TRACKS[0];
  const isInRaceScreen =
    gameState === 'PLAYING' ||
    gameState === 'QUIZ_MODAL' ||
    gameState === 'PAUSED' ||
    gameState === 'RACE_FINISHED';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_QUIZ_KEY, JSON.stringify(unlockedQuizIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [unlockedQuizIds]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const startTrack = useCallback((trackId: number) => {
    setCurrentTrackId(trackId);
    setRunId((r) => r + 1);
    setActiveQuiz(null);
    setQuizBonusTrigger(null);
    setGameState('PLAYING');
  }, []);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
  }, []);

  const handleTriggerQuiz = useCallback((quiz: QuizQuestion) => {
    setActiveQuiz(quiz);
    setGameState('QUIZ_MODAL');
  }, []);

  const handleQuizComplete = useCallback(
    (correct: boolean) => {
      if (activeQuiz) {
        setUnlockedQuizIds((prev) =>
          prev.includes(activeQuiz.id) ? prev : [...prev, activeQuiz.id]
        );
      }
      setActiveQuiz(null);
      bonusSeqRef.current += 1;
      setQuizBonusTrigger({ seq: bonusSeqRef.current, correct });
      setGameState('PLAYING');
    },
    [activeQuiz]
  );

  const handleRaceFinished = useCallback(
    (summary: {
      rank: number;
      raceTime: number;
      score: number;
      quizzesCorrect: number;
      totalQuizzes: number;
    }) => {
      setRaceSummary(summary);
      setProgress((prev) => {
        const existing = prev[currentTrackId];
        return {
          ...prev,
          [currentTrackId]: {
            cleared: true,
            bestRank: existing ? Math.min(existing.bestRank, summary.rank) : summary.rank,
            bestTime: existing ? Math.min(existing.bestTime, summary.raceTime) : summary.raceTime,
            bestScore: Math.max(existing?.bestScore ?? 0, summary.score),
            quizCorrect: Math.max(existing?.quizCorrect ?? 0, summary.quizzesCorrect),
            quizTotal: summary.totalQuizzes,
          },
        };
      });
      setGameState('RACE_FINISHED');
    },
    [currentTrackId]
  );

  // Pause toggle (P / Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState]);

  const clearedCount = Object.values(progress).filter((p) => p.cleared).length;
  const totalBestScore = Object.values(progress).reduce((sum, p) => sum + p.bestScore, 0);

  const scrollToControls = () => {
    if (gameState !== 'TITLE_MENU') {
      setGameState('TITLE_MENU');
      setTimeout(() => {
        controlsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      controlsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setGameState('TITLE_MENU')}
            className="text-lg font-extrabold tracking-tight text-slate-50 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            네티켓 카트
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              type="button"
              onClick={() => setGameState('TITLE_MENU')}
              className={`hover:text-slate-50 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameState === 'TITLE_MENU' ? 'text-amber-400 underline' : ''
              }`}
            >
              홈
            </button>
            <button
              type="button"
              onClick={() => setGameState('TRACK_SELECT')}
              className={`hover:text-slate-50 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameState === 'TRACK_SELECT' ? 'text-amber-400 underline' : ''
              }`}
            >
              트랙 선택
            </button>
            <button
              type="button"
              onClick={() => setGameState('FIELD_GUIDE')}
              className={`hover:text-slate-50 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameState === 'FIELD_GUIDE' ? 'text-amber-400 underline' : ''
              }`}
            >
              윤리 도감
            </button>
            <button
              type="button"
              onClick={scrollToControls}
              className="hover:text-slate-50 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              주행 조작법
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (isInRaceScreen) {
                  setGameState('TRACK_SELECT');
                } else {
                  const nextTrack = TRACKS.find((t) => !progress[t.id]?.cleared)?.id ?? 1;
                  startTrack(nextTrack);
                }
              }}
              className="px-4 py-2 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isInRaceScreen ? '트랙 목록' : '레이스 시작'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {gameState === 'TITLE_MENU' && (
          <div className="max-w-6xl mx-auto px-6 py-10 space-y-14">
            {/* Hero Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between space-y-6 py-2">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
                    <span>1인칭 3D 드리프트 레이싱</span>
                    <span aria-hidden="true">·</span>
                    <span>디지털 윤리 &amp; 리터러시</span>
                  </div>
                  <h1 className="text-3xl md:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-50 leading-[1.18] [text-wrap:balance]">
                    1인칭 콕핏에서 드리프트하며 디지털 윤리 트랙을 질주하세요
                  </h1>
                  <p className="text-sm md:text-base text-slate-300 leading-relaxed">
                    카트 운전석 시점에서 커브마다 드리프트로 N2O 부스터를 충전하고, 앞을 가로막는 루머 함정은 팩트체크 방패로 돌파하세요. 매 랩마다 열리는 윤리 피트스톱 퀴즈를 맞히면 폭발적인 울트라 부스터가 발동합니다.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => startTrack(1)}
                      className="px-6 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>트랙 1 바로 출발</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGameState('TRACK_SELECT')}
                      className="px-5 py-3 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      트랙 선택
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
                    <span>
                      완주 배지{' '}
                      <strong className="font-mono-tabular text-slate-200">
                        {clearedCount} / {TRACKS.length}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      해금한 윤리 노트{' '}
                      <strong className="font-mono-tabular text-slate-200">
                        {unlockedQuizIds.length} / 9
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      누적 최고 점수{' '}
                      <strong className="font-mono-tabular text-amber-400">
                        {totalBestScore.toLocaleString()}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
                  <ResilientImage
                    src={KART_THUMBNAILS.hero}
                    alt="네티켓 카트 드라이버가 드리프트하며 N2O 부스터 불꽃을 뿜는 일러스트"
                    className="w-full h-full object-cover"
                    fallbackLabel="네티켓 카트: 팩트 & 매너 그랑프리"
                  />
                </div>
              </div>
            </section>

            {/* 3 Track Preview Cards */}
            <section className="space-y-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-slate-50">
                    3대 그랑프리 서킷
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    트랙마다 총 3바퀴 레이스를 펼치며 매 랩 1개씩 실전 디지털 윤리 퀴즈를 돌파합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGameState('FIELD_GUIDE')}
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  윤리 도감 보기
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {TRACKS.map((track) => {
                  const saved = progress[track.id];
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => startTrack(track.id)}
                      className="text-left group rounded-xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-amber-400/70 transition-colors flex flex-col cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-slate-950">
                        <ResilientImage
                          src={track.thumbnail}
                          alt={track.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          fallbackLabel={track.title}
                        />
                      </div>
                      <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                            <span>{track.difficulty}</span>
                            <span
                              className={
                                saved?.cleared
                                  ? 'text-emerald-400 font-semibold'
                                  : 'text-slate-500'
                              }
                            >
                              {saved?.cleared
                                ? `최고 ${saved.bestRank}위 · ${saved.bestScore.toLocaleString()}점`
                                : '도전 가능'}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-100 group-hover:text-amber-300 transition-colors">
                            {track.title}
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {track.subtitle}
                          </p>
                        </div>
                        <div className="pt-3 text-xs text-slate-400 flex items-center gap-2 border-t border-slate-800/80">
                          <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>보상 배지: {track.badgeTitle}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Controls & Mechanics */}
            <section
              ref={controlsSectionRef}
              className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-800/80"
            >
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-100">01. 카트 주행 &amp; 월 슬라이드</h3>
                <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                  방향키(↑/↓/←/→) 또는 WASD로 조종합니다. 코너에서 Shift 또는 스페이스바로 드리프트해 부스터 게이지를 모으세요. 트랙 벽면에 닿아도 감속 없이 부드럽게 슬라이드합니다.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-100">02. N2O 부스터 &amp; 방해·방어 아이템</h3>
                <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                  게이지 100% 달성 시 N2O 부스터(Ctrl/Z)를 쓸 수 있습니다. 물음표 큐브에서 낚시 바나나·스팸 물폭탄·클릭베이트 먹물·신고 사이렌(방해)과 팩트체크 방패·선플 터보를 얻어 X키로 사용하세요.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-100">03. 랩별 윤리 피트스톱 퀴즈</h3>
                <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                  1·2·3랩마다 초록 윤리 게이트를 통과하면 디지털 윤리 퀴즈가 출제됩니다. 정답을 맞히면 500점, N2O 충전, 울트라 부스터, 팩트체크 방패가 즉시 지급됩니다.
                </p>
              </div>
            </section>
          </div>
        )}

        {gameState === 'TRACK_SELECT' && (
          <section className="max-w-6xl mx-auto px-6 py-10 space-y-8">
            <div className="space-y-2 border-b border-slate-800 pb-6">
              <div className="text-xs text-sky-400 font-medium">트랙 선택</div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-50">
                어느 서킷에서 레이스를 펼칠까요?
              </h1>
              <p className="text-sm text-slate-400">
                라이벌 봇 3대(루머 레이서, 클릭베이트 봇, 딥페이크 미믹)를 제치고 1위로 결승선을 통과하세요.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {TRACKS.map((track) => {
                const saved = progress[track.id];
                return (
                  <div
                    key={track.id}
                    className="rounded-xl overflow-hidden bg-slate-900 border border-slate-800 flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[4/3] w-full overflow-hidden bg-slate-950">
                        <ResilientImage
                          src={track.thumbnail}
                          alt={track.title}
                          className="w-full h-full object-cover"
                          fallbackLabel={track.title}
                        />
                      </div>
                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>{track.difficulty}</span>
                          <span className="font-mono-tabular">
                            퀴즈 {saved?.quizCorrect ?? 0} / {track.quizzes.length}
                          </span>
                        </div>
                        <h2 className="text-lg font-bold text-slate-100">{track.title}</h2>
                        <p className="text-xs text-slate-400 leading-relaxed">{track.subtitle}</p>
                        <div className="pt-2 text-xs text-slate-300 flex items-center justify-between">
                          <span>
                            최고 순위: {saved?.bestRank ? `${saved.bestRank}위` : '기록 없음'}
                          </span>
                          <span className="font-mono-tabular text-amber-400">
                            {saved?.bestScore ? `${saved.bestScore.toLocaleString()}점` : '-'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <button
                        type="button"
                        onClick={() => startTrack(track.id)}
                        className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
                      >
                        {saved?.cleared ? '기록 경신 도전' : '그랑프리 출발'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {gameState === 'FIELD_GUIDE' && (
          <FieldGuideView
            unlockedQuizIds={unlockedQuizIds}
            progress={progress}
            onStartTrack={startTrack}
          />
        )}

        {isInRaceScreen && (
          <section className="max-w-5xl mx-auto px-4 py-4 space-y-2.5">
            {/* Clean KartRider Racing HUD */}
            <div className="w-full max-w-[960px] mx-auto bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 text-xs md:text-sm">
                <div className="font-mono-tabular font-extrabold text-amber-400 text-base">
                  {hud.rank}위
                  <span className="text-xs text-slate-400 font-normal">
                    {' '}
                    / {hud.totalRacers}
                  </span>
                </div>
                <span aria-hidden="true" className="text-slate-700">|</span>
                <div className="font-mono-tabular font-bold text-slate-100">
                  LAP {hud.lap}/{hud.totalLaps}
                </div>
                <span aria-hidden="true" className="text-slate-700">|</span>
                <div className="font-mono-tabular font-bold text-sky-400">
                  {hud.speedKmh} km/h
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">부스터</span>
                  <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-75"
                      style={{ width: `${hud.boostGauge}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-sky-300 flex items-center gap-0.5">
                    <Flame className="w-3.5 h-3.5 text-sky-400" />×{hud.nitroCount}
                  </span>
                </div>
                <div
                  className={`text-xs font-semibold ${
                    hud.heldItem === 'banana' ||
                    hud.heldItem === 'bomb' ||
                    hud.heldItem === 'ink' ||
                    hud.heldItem === 'siren'
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }`}
                >
                  아이템: {hud.heldItem ? ITEM_LABELS[hud.heldItem] : '없음'}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-xs text-slate-300 font-mono-tabular flex items-center gap-2">
                  <span>{formatTimer(hud.raceTime)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    퀴즈 {hud.quizzesAnswered}/{hud.totalQuizzes}
                  </span>
                </div>

                <button
                  type="button"
                  aria-label={muted ? '소리 켜기' : '음소거'}
                  onClick={toggleMute}
                  className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  aria-label={gameState === 'PAUSED' ? '레이스 재개' : '일시정지'}
                  onClick={() =>
                    setGameState((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'))
                  }
                  className="p-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
                >
                  {gameState === 'PAUSED' ? (
                    <Play className="w-4 h-4" />
                  ) : (
                    <Pause className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <RaceCanvas
              track={currentTrack}
              runId={runId}
              gameState={gameState}
              quizBonusTrigger={quizBonusTrigger}
              onHudUpdate={handleHudUpdate}
              onTriggerQuiz={handleTriggerQuiz}
              onRaceFinished={handleRaceFinished}
            />
          </section>
        )}
      </main>

      {/* Modals */}
      {gameState === 'QUIZ_MODAL' && activeQuiz && (
        <QuizModal quiz={activeQuiz} onComplete={handleQuizComplete} />
      )}

      {gameState === 'PAUSED' && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-5 text-center">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-50">레이스 일시정지</h2>
              <p className="text-xs text-slate-400">{currentTrack.title}</p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>계속 달리기</span>
              </button>
              <button
                type="button"
                onClick={() => startTrack(currentTrackId)}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>트랙 다시 출발</span>
              </button>
              <button
                type="button"
                onClick={() => setGameState('TRACK_SELECT')}
                className="w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>트랙 목록으로</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {gameState === 'RACE_FINISHED' && (
        <StageSummaryModal
          track={currentTrack}
          hasNextTrack={currentTrackId < TRACKS.length}
          summary={raceSummary}
          onRetry={() => startTrack(currentTrackId)}
          onNextTrack={() => startTrack(Math.min(TRACKS.length, currentTrackId + 1))}
          onBackToMenu={() => setGameState('TRACK_SELECT')}
        />
      )}
    </div>
  );
}
