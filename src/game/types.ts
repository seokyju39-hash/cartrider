export type GameState =
  | 'TITLE_MENU'
  | 'TRACK_SELECT'
  | 'FIELD_GUIDE'
  | 'PLAYING'
  | 'QUIZ_MODAL'
  | 'PAUSED'
  | 'RACE_FINISHED';

export type TrackTheme = 'valley' | 'city' | 'castle';

export type KartItemType = 'shield' | 'siren' | 'turbo' | 'banana' | 'bomb' | 'ink';

export interface QuizQuestion {
  id: string;
  trackId: number;
  category: string;
  title: string;
  scenario: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  keyTakeaway: string;
}

export interface TrackWaypoint {
  x: number;
  y: number;
}

export interface TrackSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  dist: number;
  t: number; // 0..1 normalized progress around circuit
}

export interface BoostPadDef {
  id: string;
  t: number;      // normalized track position 0..1
  offset: number; // lateral offset from center (-1..1 * halfWidth)
}

export interface ItemBoxDef {
  id: string;
  t: number;
  offset: number;
}

export interface RumorTrapDef {
  id: string;
  t: number;
  offset: number;
  label: string;
}

export interface TrackConfig {
  id: number;
  title: string;
  subtitle: string;
  difficulty: string;
  theme: TrackTheme;
  badgeTitle: string;
  badgeDesc: string;
  thumbnail: string;
  trackHalfWidth: number;
  totalLaps: number;
  quizGateT: number;
  waypoints: TrackWaypoint[];
  boostPads: BoostPadDef[];
  itemBoxes: ItemBoxDef[];
  traps: RumorTrapDef[];
  quizzes: QuizQuestion[];
}

export interface KartEntity {
  id: string;
  name: string;
  isPlayer: boolean;
  number: string;
  primaryColor: string;
  accentColor: string;
  x: number;
  y: number;
  heading: number;
  velAngle: number;
  speed: number;
  isDrifting: boolean;
  driftDir: number;
  driftTime: number;
  boostGauge: number;     // 0..100
  nitroCount: number;     // 0..2
  activeBoostTimer: number;
  shieldTimer: number;
  spinTimer: number;
  slowTimer: number;
  inkTimer: number;
  heldItem: KartItemType | null;
  aiItemTimer: number;
  lap: number;            // 1..totalLaps
  maxCheckpointIndex: number; // 0..3 within current lap
  lastSampleIdx: number;
  totalProgress: number;
  finished: boolean;
  finishTime: number;
  aiBaseSpeed: number;
  aiTargetOffset: number;
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

export interface RaceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingNotice {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  rank: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  speedKmh: number;
  boostGauge: number;
  nitroCount: number;
  heldItem: KartItemType | null;
  isShielded: boolean;
  isBoosting: boolean;
  score: number;
  raceTime: number;
  countdown: number; // 3, 2, 1, 0 (GO)
  quizzesAnswered: number;
  quizzesCorrect: number;
  totalQuizzes: number;
}

export interface TrackSaveData {
  cleared: boolean;
  bestRank: number;
  bestTime: number;
  bestScore: number;
  quizCorrect: number;
  quizTotal: number;
}

export type ProgressMap = Record<number, TrackSaveData>;
