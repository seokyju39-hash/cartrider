import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEffects';
import { buildTrackSamples, getSamplePointAtT } from '../data/tracks';
import {
  WORLD_SCALE,
  build3DTrackScene,
  buildDisruptionProjectileMesh,
  buildDisruptionTrapMesh,
  buildFirstPersonCockpit,
  buildKartMesh,
} from '../game/threeTrackBuilder';
import {
  GameState,
  HudSnapshot,
  KartEntity,
  KartItemType,
  QuizQuestion,
  TrackConfig,
  TrackSample,
} from '../game/types';

interface RaceCanvasProps {
  track: TrackConfig;
  runId: number;
  gameState: GameState;
  quizBonusTrigger: { seq: number; correct: boolean } | null;
  onHudUpdate: (hud: HudSnapshot) => void;
  onTriggerQuiz: (quiz: QuizQuestion) => void;
  onRaceFinished: (summary: {
    rank: number;
    raceTime: number;
    score: number;
    quizzesCorrect: number;
    totalQuizzes: number;
  }) => void;
}

interface DynamicTrap {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  graceTimer: number;
  life: number;
  label: string;
  mesh: THREE.Group;
}

interface DisruptionProjectile {
  id: string;
  ownerId: string;
  targetId: string;
  kind: 'bomb' | 'ink';
  x: number;
  y: number;
  heading: number;
  speed: number;
  life: number;
  mesh: THREE.Group;
}

interface RaceRuntime {
  time: number;
  raceTime: number;
  countdown: number;
  lastBeepNum: number;
  score: number;
  quizzesAnswered: number;
  quizzesCorrect: number;
  triggeredQuizLaps: Set<number>;
  karts: KartEntity[];
  itemRespawns: Record<string, number>;
  trapCooldowns: Record<string, number>;
  dynamicTraps: DynamicTrap[];
  projectiles: DisruptionProjectile[];
  nextDynamicId: number;
  finishedTriggered: boolean;
  steerSmooth: number;
  driftBankSmooth: number;
  fovSmooth: number;
}

interface BannerToast {
  id: number;
  text: string;
  tone: 'sky' | 'amber' | 'emerald' | 'rose';
}

// Reusable math vectors outside the frame loop (zero GC)
const _camWorldPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _sparkDir = new THREE.Vector3();

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function findClosestSample(
  samples: TrackSample[],
  x: number,
  y: number,
  hintIdx: number
): {
  idx: number;
  distSq: number;
  latOffset: number;
} {
  const n = samples.length;
  let bestIdx = hintIdx;
  let bestDistSq = Infinity;

  for (let delta = -24; delta <= 24; delta++) {
    const i = (hintIdx + delta + n) % n;
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }

  if (bestDistSq > 260 * 260) {
    for (let i = 0; i < n; i++) {
      const dx = x - samples[i].x;
      const dy = y - samples[i].y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const s = samples[bestIdx];
  const latOffset = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { idx: bestIdx, distSq: bestDistSq, latOffset };
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const RaceCanvas: React.FC<RaceCanvasProps> = ({
  track,
  runId,
  gameState,
  quizBonusTrigger,
  onHudUpdate,
  onTriggerQuiz,
  onRaceFinished,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<RaceRuntime | null>(null);
  const gameStateRef = useRef(gameState);
  const lastHudSyncRef = useRef(0);
  const lastBonusSeqRef = useRef(0);
  const toastIdRef = useRef(0);

  const lastHeldItemRef = useRef<KartItemType | null>(null);
  const lastInkActiveRef = useRef<boolean>(false);
  const actionsRef = useRef<{ usePlayerItem: () => void }>({ usePlayerItem: () => {} });

  const [countdownDisplay, setCountdownDisplay] = useState<number>(3);
  const [showGo, setShowGo] = useState<boolean>(false);
  const [toast, setToast] = useState<BannerToast | null>(null);
  const [webglError, setWebglError] = useState<boolean>(false);
  const [heldItemDisplay, setHeldItemDisplay] = useState<KartItemType | null>(null);
  const [inkOverlayActive, setInkOverlayActive] = useState<boolean>(false);

  const keysRef = useRef({
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
  });
  const [touchState, setTouchState] = useState({
    up: false,
    left: false,
    right: false,
    drift: false,
  });

  const { samples, totalLength } = useMemo(
    () => buildTrackSamples(track.waypoints, 280),
    [track]
  );

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const showToast = (text: string, tone: BannerToast['tone'] = 'sky') => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 1500);
  };

  const fireBooster = () => {
    const rt = runtimeRef.current;
    if (!rt || gameStateRef.current !== 'PLAYING' || rt.countdown > 0) return;
    const player = rt.karts[0];
    if (!player || player.nitroCount <= 0) return;

    player.nitroCount -= 1;
    player.activeBoostTimer = Math.max(player.activeBoostTimer, 2.0);
    rt.score += 100;
    soundEngine.playBoost();
    showToast('N2O 팩트 부스터 발동!', 'sky');
  };

  const useHeldItem = () => {
    actionsRef.current.usePlayerItem();
  };

  // Apply quiz reward upon returning from QuizModal
  useEffect(() => {
    if (!quizBonusTrigger || quizBonusTrigger.seq === lastBonusSeqRef.current) return;
    lastBonusSeqRef.current = quizBonusTrigger.seq;
    const rt = runtimeRef.current;
    if (!rt) return;

    const player = rt.karts[0];
    rt.quizzesAnswered += 1;

    if (quizBonusTrigger.correct) {
      rt.quizzesCorrect += 1;
      rt.score += 500;
      player.activeBoostTimer = 2.3;
      player.shieldTimer = Math.max(player.shieldTimer, 4.5);
      player.nitroCount = Math.min(2, player.nitroCount + 1);
      soundEngine.playBoost();
      showToast('정답! 울트라 부스터 + 방패 + N2O!', 'emerald');
    } else {
      rt.score += 100;
      player.speed *= 0.65;
      showToast('학습 완료 +100점', 'amber');
    }

    keysRef.current = { up: false, down: false, left: false, right: false, drift: false };
    setTouchState({ up: false, left: false, right: false, drift: false });
  }, [quizBonusTrigger]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current !== 'PLAYING') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        keysRef.current.up = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        keysRef.current.down = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') {
        e.preventDefault();
        keysRef.current.drift = true;
      } else if (e.code === 'ControlLeft' || e.code === 'KeyZ' || e.code === 'KeyE') {
        e.preventDefault();
        fireBooster();
      } else if (e.code === 'KeyX' || e.code === 'KeyF') {
        e.preventDefault();
        useHeldItem();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keysRef.current.up = false;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.down = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space')
        keysRef.current.drift = false;
    };

    const onBlur = () => {
      keysRef.current = { up: false, down: false, left: false, right: false, drift: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Initialize Three.js WebGL First-Person Scene & Racing Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglError(false);
    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 540);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const skyColor =
      track.theme === 'valley' ? 0x7dd3fc : track.theme === 'city' ? 0x0f172a : 0x1e293b;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.FogExp2(skyColor, track.theme === 'valley' ? 0.0052 : 0.0068);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Warm/cool studio + outdoor lighting
    const hemi = new THREE.HemisphereLight(
      track.theme === 'valley' ? 0xe0f2fe : 0x93c5fd,
      track.theme === 'valley' ? 0x15803d : 0x1e293b,
      0.75
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.45);
    sun.position.set(140, 180, 90);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 420;
      sun.shadow.camera.left = -140;
      sun.shadow.camera.right = 140;
      sun.shadow.camera.top = 140;
      sun.shadow.camera.bottom = -140;
      sun.shadow.bias = -0.0005;
    }
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || 960) / (container.clientHeight || 540),
      0.15,
      500
    );

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const builtTrack = build3DTrackScene(track, samples, maxAnisotropy);
    scene.add(builtTrack.root);

    // Initialize Race Runtime
    const s0 = samples[0];
    const startAngle = Math.atan2(s0.ty, s0.tx);
    const gridDefs = [
      {
        id: 'player',
        name: '나 (리터러시 레인저)',
        isPlayer: true,
        number: '7',
        primaryColor: '#2563eb',
        accentColor: '#facc15',
        helmetColor: '#38bdf8',
        backDist: 45,
        lat: -32,
        aiBaseSpeed: 0,
      },
      {
        id: 'rival-1',
        name: '루머 레이서',
        isPlayer: false,
        number: '1',
        primaryColor: '#9333ea',
        accentColor: '#e9d5ff',
        helmetColor: '#f3e8ff',
        backDist: 45,
        lat: 32,
        aiBaseSpeed: 405,
      },
      {
        id: 'rival-2',
        name: '클릭베이트 봇',
        isPlayer: false,
        number: '2',
        primaryColor: '#dc2626',
        accentColor: '#fde047',
        helmetColor: '#fef08a',
        backDist: 95,
        lat: -32,
        aiBaseSpeed: 392,
      },
      {
        id: 'rival-3',
        name: '딥페이크 미믹',
        isPlayer: false,
        number: '3',
        primaryColor: '#059669',
        accentColor: '#a7f3d0',
        helmetColor: '#6ee7b7',
        backDist: 95,
        lat: 32,
        aiBaseSpeed: 378,
      },
    ];

    const karts: KartEntity[] = gridDefs.map((g, idx) => ({
      id: g.id,
      name: g.name,
      isPlayer: g.isPlayer,
      number: g.number,
      primaryColor: g.primaryColor,
      accentColor: g.accentColor,
      x: s0.x - s0.tx * g.backDist + s0.nx * g.lat,
      y: s0.y - s0.ty * g.backDist + s0.ny * g.lat,
      heading: startAngle,
      velAngle: startAngle,
      speed: 0,
      isDrifting: false,
      driftDir: 0,
      driftTime: 0,
      boostGauge: 0,
      nitroCount: g.isPlayer ? 1 : 0,
      activeBoostTimer: 0,
      shieldTimer: 0,
      spinTimer: 0,
      slowTimer: 0,
      inkTimer: 0,
      heldItem: null,
      aiItemTimer: 0,
      lap: 1,
      maxCheckpointIndex: 0,
      lastSampleIdx: samples.length - 4,
      totalProgress: -g.backDist,
      finished: false,
      finishTime: 0,
      aiBaseSpeed: g.aiBaseSpeed,
      aiTargetOffset: (idx - 1.5) * 24,
    }));

    // Build 3D Rival Kart Meshes + Player First-Person Cockpit Rig
    const rivalMeshes = new Map<
      string,
      { group: THREE.Group; shieldMesh: THREE.Mesh; flameGroup: THREE.Group }
    >();
    for (let i = 1; i < karts.length; i++) {
      const g = gridDefs[i];
      const meshObj = buildKartMesh(g.primaryColor, g.accentColor, g.helmetColor);
      scene.add(meshObj.group);
      rivalMeshes.set(g.id, meshObj);
    }

    const cockpit = buildFirstPersonCockpit();
    scene.add(cockpit.group);

    // Lightweight Spark Particle Pool (3D Points)
    const sparkCount = 48;
    const sparkPositions = new Float32Array(sparkCount * 3);
    const sparkData: { vx: number; vy: number; vz: number; life: number }[] = [];
    for (let i = 0; i < sparkCount; i++) {
      sparkPositions[i * 3 + 1] = -50;
      sparkData.push({ vx: 0, vy: 0, vz: 0, life: 0 });
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.42,
      transparent: true,
      opacity: 0.9,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    scene.add(sparkPoints);
    let sparkCursor = 0;

    const spawn3DSpark = (wx: number, wy: number, wz: number, vx: number, vz: number) => {
      const idx = sparkCursor;
      sparkCursor = (sparkCursor + 1) % sparkCount;
      sparkPositions[idx * 3] = wx;
      sparkPositions[idx * 3 + 1] = wy;
      sparkPositions[idx * 3 + 2] = wz;
      sparkData[idx].vx = vx + (Math.random() - 0.5) * 8;
      sparkData[idx].vy = 2.5 + Math.random() * 4;
      sparkData[idx].vz = vz + (Math.random() - 0.5) * 8;
      sparkData[idx].life = 0.35;
    };

    runtimeRef.current = {
      time: 0,
      raceTime: 0,
      countdown: 3.1,
      lastBeepNum: 4,
      score: 0,
      quizzesAnswered: 0,
      quizzesCorrect: 0,
      triggeredQuizLaps: new Set<number>(),
      karts,
      itemRespawns: {},
      trapCooldowns: {},
      dynamicTraps: [],
      projectiles: [],
      nextDynamicId: 1,
      finishedTriggered: false,
      steerSmooth: 0,
      driftBankSmooth: 0,
      fovSmooth: 72,
    };

    const disposeObject3D = (group: THREE.Object3D) => {
      scene.remove(group);
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
    };

    const activateKartItem = (rt: RaceRuntime, user: KartEntity, item: KartItemType) => {
      if (user.isPlayer) {
        soundEngine.playItemUse();
      }

      if (item === 'shield') {
        user.shieldTimer = 7.0;
        if (user.isPlayer) showToast('팩트체크 방패 발동!', 'sky');
      } else if (item === 'turbo') {
        user.activeBoostTimer = Math.max(user.activeBoostTimer, 1.8);
        if (user.isPlayer) {
          rt.score += 120;
          soundEngine.playBoost();
          showToast('선플 터보 질주!', 'amber');
        }
      } else if (item === 'siren') {
        if (user.isPlayer) {
          rt.score += 150;
          showToast('신고 사이렌 발사! 전방 라이벌 감속', 'rose');
        }
        for (const other of rt.karts) {
          if (other.id !== user.id && other.totalProgress >= user.totalProgress - 120) {
            if (other.shieldTimer > 0) {
              other.shieldTimer = 0;
              if (other.isPlayer) {
                soundEngine.playShieldBlock();
                showToast('팩트체크 방패로 사이렌 방어!', 'sky');
              }
            } else {
              other.slowTimer = Math.max(other.slowTimer, 2.6);
              if (other.isPlayer) {
                soundEngine.playDisruptionHit();
                showToast('라이벌 신고 사이렌에 감속!', 'rose');
              }
            }
          }
        }
      } else if (item === 'banana') {
        const dropX = user.x - Math.cos(user.heading) * 26;
        const dropY = user.y - Math.sin(user.heading) * 26;
        const closestDrop = findClosestSample(samples, dropX, dropY, user.lastSampleIdx);
        const clampedLat = Math.max(
          -(track.trackHalfWidth - 10),
          Math.min(track.trackHalfWidth - 10, closestDrop.latOffset)
        );
        const s = samples[closestDrop.idx];
        const fx = s.x + s.nx * clampedLat;
        const fy = s.y + s.ny * clampedLat;
        const mesh = buildDisruptionTrapMesh();
        mesh.position.set(fx * WORLD_SCALE, 0, fy * WORLD_SCALE);
        scene.add(mesh);
        rt.dynamicTraps.push({
          id: `dtrap-${rt.nextDynamicId++}`,
          ownerId: user.id,
          x: fx,
          y: fy,
          graceTimer: 0.75,
          life: 28,
          label: '낚시 바나나',
          mesh,
        });
        if (user.isPlayer) {
          rt.score += 90;
          soundEngine.playTrapDrop();
          showToast('낚시 바나나 설치! 뒤따르는 라이벌 방해', 'amber');
        }
      } else if (item === 'bomb' || item === 'ink') {
        // Pick nearest kart ahead, or overall leader (excluding self)
        const others = rt.karts.filter((k) => k.id !== user.id);
        const ahead = others
          .filter((k) => k.totalProgress > user.totalProgress)
          .sort((a, b) => a.totalProgress - b.totalProgress);
        const sortedByLead = [...others].sort((a, b) => b.totalProgress - a.totalProgress);
        const target = ahead[0] ?? sortedByLead[0];
        if (!target) return;

        const spawnX = user.x + Math.cos(user.heading) * 18;
        const spawnY = user.y + Math.sin(user.heading) * 18;
        const mesh = buildDisruptionProjectileMesh(item);
        mesh.position.set(spawnX * WORLD_SCALE, 0, spawnY * WORLD_SCALE);
        mesh.rotation.y = Math.PI / 2 - user.heading;
        scene.add(mesh);

        rt.projectiles.push({
          id: `dproj-${rt.nextDynamicId++}`,
          ownerId: user.id,
          targetId: target.id,
          kind: item,
          x: spawnX,
          y: spawnY,
          heading: user.heading,
          speed: item === 'bomb' ? 780 : 840,
          life: 4.5,
          mesh,
        });

        if (user.isPlayer) {
          rt.score += 110;
          soundEngine.playProjectileLaunch();
          showToast(
            item === 'bomb'
              ? `스팸 물폭탄 발사! (${target.name} 추적)`
              : `클릭베이트 먹물 발사! (${target.name} 방해)`,
            item === 'bomb' ? 'sky' : 'rose'
          );
        } else if (target.isPlayer) {
          soundEngine.playProjectileLaunch();
          showToast(
            item === 'bomb'
              ? '⚠ 라이벌 스팸 물폭탄 접근!'
              : '⚠ 라이벌 클릭베이트 먹물 접근!',
            'rose'
          );
        }
      }
    };

    actionsRef.current.usePlayerItem = () => {
      const rt = runtimeRef.current;
      if (!rt || gameStateRef.current !== 'PLAYING' || rt.countdown > 0) return;
      const player = rt.karts[0];
      if (!player || !player.heldItem) return;
      const item = player.heldItem;
      player.heldItem = null;
      lastHeldItemRef.current = null;
      setHeldItemDisplay(null);
      activateKartItem(rt, player, item);
    };

    keysRef.current = { up: false, down: false, left: false, right: false, drift: false };
    setTouchState({ up: false, left: false, right: false, drift: false });
    lastHeldItemRef.current = null;
    lastInkActiveRef.current = false;
    setHeldItemDisplay(null);
    setInkOverlayActive(false);
    setCountdownDisplay(3);
    setShowGo(false);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Draw Mini-Map helper
    const drawMiniMap = (rt: RaceRuntime) => {
      const mapCanvas = miniMapRef.current;
      if (!mapCanvas) return;
      const mctx = mapCanvas.getContext('2d');
      if (!mctx) return;

      const mw = mapCanvas.width;
      const mh = mapCanvas.height;
      mctx.clearRect(0, 0, mw, mh);

      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const s of samples) {
        if (s.x < minX) minX = s.x;
        if (s.x > maxX) maxX = s.x;
        if (s.y < minY) minY = s.y;
        if (s.y > maxY) maxY = s.y;
      }
      const spanX = maxX - minX || 1;
      const spanY = maxY - minY || 1;
      const scale = Math.min((mw - 20) / spanX, (mh - 20) / spanY);
      const ox = (mw - spanX * scale) / 2;
      const oy = (mh - spanY * scale) / 2;

      mctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
      mctx.lineWidth = 4;
      mctx.beginPath();
      for (let i = 0; i < samples.length; i += 2) {
        const sx = ox + (samples[i].x - minX) * scale;
        const sy = oy + (samples[i].y - minY) * scale;
        if (i === 0) mctx.moveTo(sx, sy);
        else mctx.lineTo(sx, sy);
      }
      mctx.closePath();
      mctx.stroke();

      for (const k of rt.karts) {
        const kx = ox + (k.x - minX) * scale;
        const ky = oy + (k.y - minY) * scale;
        mctx.fillStyle = k.isPlayer ? '#facc15' : k.primaryColor;
        mctx.beginPath();
        mctx.arc(kx, ky, k.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
        mctx.fill();
        if (k.isPlayer) {
          mctx.strokeStyle = '#0f172a';
          mctx.lineWidth = 1.5;
          mctx.stroke();
        }
      }
    };

    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const rt = runtimeRef.current;
      if (rt) {
        const player = rt.karts[0];

        if (gameStateRef.current === 'PLAYING') {
          rt.time += dt;

          // Countdown
          if (rt.countdown > -0.9) {
            rt.countdown -= dt;
            const cNum = Math.ceil(rt.countdown);
            if (cNum >= 1 && cNum <= 3 && cNum < rt.lastBeepNum) {
              rt.lastBeepNum = cNum;
              setCountdownDisplay(cNum);
              soundEngine.playCountdownBeep(false);
            } else if (rt.countdown <= 0 && rt.lastBeepNum > 0) {
              rt.lastBeepNum = 0;
              setCountdownDisplay(0);
              setShowGo(true);
              soundEngine.playCountdownBeep(true);
              window.setTimeout(() => setShowGo(false), 750);
            }
          }

          const raceActive = rt.countdown <= 0;
          if (raceActive && !rt.finishedTriggered) {
            rt.raceTime += dt;
          }

          // Cooldowns
          for (const key of Object.keys(rt.itemRespawns)) {
            rt.itemRespawns[key] = Math.max(0, rt.itemRespawns[key] - dt);
          }
          for (const key of Object.keys(rt.trapCooldowns)) {
            rt.trapCooldowns[key] = Math.max(0, rt.trapCooldowns[key] - dt);
          }

          // Animate 3D Item Cubes & Quiz Gate
          for (const itemObj of builtTrack.itemMeshes) {
            const hidden = (rt.itemRespawns[itemObj.id] || 0) > 0;
            itemObj.mesh.visible = !hidden;
            if (!hidden) {
              itemObj.mesh.rotation.y = rt.time * 2.1;
              itemObj.mesh.position.y = 1.35 + Math.sin(rt.time * 3.5) * 0.22;
            }
          }
          const gateActive = !rt.triggeredQuizLaps.has(player.lap);
          builtTrack.quizGateCurtain.visible = gateActive;
          (builtTrack.quizGateBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
            gateActive ? 0.65 + 0.35 * Math.sin(rt.time * 5) : 0.1;

          // Update Karts Physics
          const steerRaw = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
          rt.steerSmooth = THREE.MathUtils.damp(rt.steerSmooth, steerRaw, 10, dt);

          for (const k of rt.karts) {
            if (k.activeBoostTimer > 0) k.activeBoostTimer = Math.max(0, k.activeBoostTimer - dt);
            if (k.shieldTimer > 0) k.shieldTimer = Math.max(0, k.shieldTimer - dt);
            if (k.spinTimer > 0) k.spinTimer = Math.max(0, k.spinTimer - dt);
            if (k.slowTimer > 0) k.slowTimer = Math.max(0, k.slowTimer - dt);
            if (k.inkTimer > 0) k.inkTimer = Math.max(0, k.inkTimer - dt);

            const closest = findClosestSample(samples, k.x, k.y, k.lastSampleIdx);
            const prevIdx = k.lastSampleIdx;
            k.lastSampleIdx = closest.idx;

            const prevSample = samples[prevIdx];
            const curSample = samples[closest.idx];

            if (raceActive) {
              if (k.isPlayer) {
                const wantDrift =
                  keysRef.current.drift && k.speed > 170 && (steerRaw !== 0 || k.isDrifting);

                if (k.spinTimer > 0) {
                  k.speed = Math.max(0, k.speed - 450 * dt);
                  k.isDrifting = false;
                } else {
                  const baseTop = 445;
                  const topSpeed =
                    k.activeBoostTimer > 0 ? 635 : k.slowTimer > 0 ? 240 : baseTop;

                  if (keysRef.current.up) {
                    const accel = k.activeBoostTimer > 0 ? 780 : 390;
                    k.speed = Math.min(topSpeed, k.speed + accel * dt);
                  } else if (keysRef.current.down) {
                    k.speed = Math.max(-140, k.speed - 460 * dt);
                  } else {
                    const drag = 190;
                    if (Math.abs(k.speed) <= drag * dt) k.speed = 0;
                    else k.speed -= Math.sign(k.speed) * drag * dt;
                  }

                  if (wantDrift) {
                    if (!k.isDrifting) {
                      k.isDrifting = true;
                      k.driftDir = steerRaw !== 0 ? steerRaw : 1;
                      k.driftTime = 0;
                    }
                    k.driftTime += dt;
                    const turnAdj = steerRaw !== 0 ? steerRaw * 2.45 : k.driftDir * 1.4;
                    k.heading = normalizeAngle(k.heading + turnAdj * dt);
                    const diff = normalizeAngle(k.heading - k.velAngle);
                    k.velAngle = normalizeAngle(k.velAngle + diff * Math.min(1, dt * 3.8));

                    k.boostGauge += dt * 44;
                    if (k.boostGauge >= 100) {
                      k.boostGauge -= 100;
                      if (k.nitroCount < 2) {
                        k.nitroCount += 1;
                        soundEngine.playNitroReady();
                        showToast('N2O 부스터 충전 완료!', 'sky');
                      }
                    }

                    // Emit 3D sparks near front/side wheels
                    if (Math.random() < 0.7) {
                      _sparkDir.set(Math.cos(k.heading), 0, Math.sin(k.heading));
                      spawn3DSpark(
                        k.x * WORLD_SCALE + _sparkDir.x * 1.2,
                        0.35,
                        k.y * WORLD_SCALE + _sparkDir.z * 1.2,
                        -_sparkDir.x * 10,
                        -_sparkDir.z * 10
                      );
                    }
                  } else {
                    if (k.isDrifting) {
                      if (k.driftTime >= 0.35) {
                        k.activeBoostTimer = Math.max(k.activeBoostTimer, 0.7);
                        rt.score += 60;
                        soundEngine.playBoost();
                      }
                      k.isDrifting = false;
                      k.driftTime = 0;
                    }
                    const speedFactor = Math.min(1, Math.abs(k.speed) / 140);
                    const reverseFlip = k.speed < -10 ? -1 : 1;
                    k.heading = normalizeAngle(
                      k.heading + steerRaw * 2.1 * speedFactor * reverseFlip * dt
                    );
                    const diff = normalizeAngle(k.heading - k.velAngle);
                    k.velAngle = normalizeAngle(k.velAngle + diff * Math.min(1, dt * 10.5));
                  }
                }
              } else {
                const lookAheadIdx = (closest.idx + 12) % samples.length;
                const targetPt = samples[lookAheadIdx];
                const tx = targetPt.x + targetPt.nx * k.aiTargetOffset;
                const ty = targetPt.y + targetPt.ny * k.aiTargetOffset;
                const desiredAngle = Math.atan2(ty - k.y, tx - k.x);
                const angleDiff = normalizeAngle(desiredAngle - k.heading);
                k.heading = normalizeAngle(
                  k.heading + Math.max(-2.6, Math.min(2.6, angleDiff * 3.5)) * dt
                );
                k.velAngle = k.heading;

                const gap = player.totalProgress - k.totalProgress;
                const rubber = Math.max(-28, Math.min(48, gap * 0.055));
                const targetSpd =
                  k.spinTimer > 0
                    ? 120
                    : k.slowTimer > 0
                      ? 220
                      : k.aiBaseSpeed + rubber;
                k.speed += (targetSpd - k.speed) * Math.min(1, dt * 3.2);
              }

              // Move kart
              const moveAngle = k.speed < 0 ? k.heading : k.velAngle;
              k.x += Math.cos(moveAngle) * k.speed * dt;
              k.y += Math.sin(moveAngle) * k.speed * dt;

              // Outer barrier clamp (Continuous wall-slide: never stop or snap backward!)
              const after = findClosestSample(samples, k.x, k.y, k.lastSampleIdx);
              const maxLat = track.trackHalfWidth + 14;
              const excess = Math.abs(after.latOffset) - maxLat;
              if (excess > 0) {
                const s = samples[after.idx];
                const sign = Math.sign(after.latOffset);
                // Subtract ONLY the outward normal excess so tangential progress is 100% preserved
                k.x -= s.nx * sign * excess;
                k.y -= s.ny * sign * excess;

                // Decompose velocity direction into track tangent & outward normal
                const vx = Math.cos(k.velAngle);
                const vy = Math.sin(k.velAngle);
                let tComp = vx * s.tx + vy * s.ty;
                const nComp = vx * (s.nx * sign) + vy * (s.ny * sign);

                if (nComp > 0) {
                  // Deflect inward off the wall and ensure strong forward slide even on head-on hits
                  const forwardDir = tComp >= -0.2 ? 1 : -1;
                  if (Math.abs(tComp) < 0.65) {
                    tComp = forwardDir * 0.85;
                  }
                  const bounceN = -Math.max(0.18, nComp * 0.35);
                  const newVx = tComp * s.tx + bounceN * (s.nx * sign);
                  const newVy = tComp * s.ty + bounceN * (s.ny * sign);
                  k.velAngle = Math.atan2(newVy, newVx);
                }

                // Also turn heading away from the wall so steering never pins the kart into it
                const hx = Math.cos(k.heading);
                const hy = Math.sin(k.heading);
                const hOutward = hx * (s.nx * sign) + hy * (s.ny * sign);
                if (hOutward > 0.05) {
                  const hTan = hx * s.tx + hy * s.ty;
                  const targetDir = hTan >= -0.2 ? 1 : -1;
                  const slideAngle = Math.atan2(
                    targetDir * s.ty - s.ny * sign * 0.2,
                    targetDir * s.tx - s.nx * sign * 0.2
                  );
                  const hDiff = normalizeAngle(slideAngle - k.heading);
                  k.heading = normalizeAngle(k.heading + hDiff * Math.min(1, dt * 14 + 0.25));
                }
              }

              // Lap & Checkpoint tracking
              const tNow = curSample.t;
              const quad = Math.min(3, Math.floor(tNow * 4));
              if (quad === k.maxCheckpointIndex + 1) {
                k.maxCheckpointIndex = quad;
              }
              if (prevSample.t > 0.85 && tNow < 0.15 && k.maxCheckpointIndex >= 2) {
                k.maxCheckpointIndex = 0;
                if (k.lap < track.totalLaps) {
                  k.lap += 1;
                  if (k.isPlayer) {
                    soundEngine.playLapComplete();
                    rt.score += 200;
                    showToast(`LAP ${k.lap} / ${track.totalLaps}`, 'amber');
                  }
                } else if (!k.finished) {
                  k.finished = true;
                  k.finishTime = rt.raceTime;
                }
              }

              k.totalProgress = (k.lap - 1) * totalLength + curSample.dist;

              // Ethics Quiz Gate check
              if (
                k.isPlayer &&
                !k.finished &&
                !rt.triggeredQuizLaps.has(k.lap) &&
                Math.abs(tNow - track.quizGateT) < 0.025
              ) {
                rt.triggeredQuizLaps.add(k.lap);
                const quiz = track.quizzes[k.lap - 1];
                if (quiz) {
                  soundEngine.playQuizOpen();
                  onTriggerQuiz(quiz);
                }
              }

              // Boost Pads (Player & Rivals)
              if (k.isPlayer) {
                for (const pad of track.boostPads) {
                  const pt = getSamplePointAtT(samples, pad.t, pad.offset);
                  if (Math.hypot(k.x - pt.x, k.y - pt.y) < 32) {
                    if (k.activeBoostTimer < 0.7) {
                      soundEngine.playBoost();
                      rt.score += 50;
                      showToast('부스터 발판 가속!', 'emerald');
                    }
                    k.activeBoostTimer = Math.max(k.activeBoostTimer, 1.15);
                  }
                }
              }

              // Item Box Pickup (Player + AI Rivals)
              for (const box of track.itemBoxes) {
                if ((rt.itemRespawns[box.id] || 0) > 0) continue;
                const pt = getSamplePointAtT(samples, box.t, box.offset);
                if (Math.hypot(k.x - pt.x, k.y - pt.y) < 30) {
                  rt.itemRespawns[box.id] = 6.0;
                  if (k.isPlayer) {
                    const pool: KartItemType[] = [
                      'banana',
                      'bomb',
                      'ink',
                      'siren',
                      'shield',
                      'turbo',
                    ];
                    k.heldItem = pool[Math.floor(Math.random() * pool.length)];
                    rt.score += 80;
                    soundEngine.playItemPickup();
                    const labels: Record<KartItemType, string> = {
                      shield: '아이템 획득: 팩트체크 방패',
                      siren: '아이템 획득: 신고 사이렌',
                      turbo: '아이템 획득: 선플 터보',
                      banana: '방해 아이템 획득: 낚시 바나나',
                      bomb: '방해 아이템 획득: 스팸 물폭탄',
                      ink: '방해 아이템 획득: 클릭베이트 먹물',
                    };
                    showToast(labels[k.heldItem], 'amber');
                  } else if (!k.heldItem) {
                    const aiPool: KartItemType[] = ['banana', 'bomb', 'ink', 'shield', 'turbo'];
                    k.heldItem = aiPool[Math.floor(Math.random() * aiPool.length)];
                    k.aiItemTimer = 1.6 + Math.random() * 1.8;
                  }
                }
              }

              // AI automatic item usage
              if (!k.isPlayer && k.heldItem) {
                k.aiItemTimer -= dt;
                if (k.aiItemTimer <= 0) {
                  const aiItem = k.heldItem;
                  k.heldItem = null;
                  activateKartItem(rt, k, aiItem);
                }
              }

              // Static Track Rumor Traps (Player)
              if (k.isPlayer) {
                for (const trap of track.traps) {
                  if ((rt.trapCooldowns[trap.id] || 0) > 0) continue;
                  const pt = getSamplePointAtT(samples, trap.t, trap.offset);
                  if (Math.hypot(k.x - pt.x, k.y - pt.y) < 28) {
                    rt.trapCooldowns[trap.id] = 3.5;
                    if (k.shieldTimer > 0) {
                      k.shieldTimer = 0;
                      soundEngine.playShieldBlock();
                      showToast('팩트체크 방패로 함정 방어!', 'sky');
                    } else {
                      k.spinTimer = 0.85;
                      k.speed *= 0.4;
                      soundEngine.playHitTrap();
                      showToast(`${trap.label} 적중!`, 'rose');
                    }
                  }
                }
              }
            }
          }

          // Update Dynamic Dropped Traps (낚시 바나나)
          for (let tIdx = rt.dynamicTraps.length - 1; tIdx >= 0; tIdx--) {
            const trap = rt.dynamicTraps[tIdx];
            trap.graceTimer = Math.max(0, trap.graceTimer - dt);
            trap.life -= dt;
            trap.mesh.rotation.y += dt * 2.8;

            let hit = false;
            if (trap.life > 0) {
              for (const k of rt.karts) {
                if (k.id === trap.ownerId && trap.graceTimer > 0) continue;
                if (Math.hypot(k.x - trap.x, k.y - trap.y) < 30) {
                  hit = true;
                  if (k.shieldTimer > 0) {
                    k.shieldTimer = 0;
                    if (k.isPlayer) {
                      soundEngine.playShieldBlock();
                      showToast('팩트체크 방패로 낚시 바나나 방어!', 'sky');
                    }
                  } else {
                    k.spinTimer = 1.05;
                    k.speed *= 0.42;
                    if (k.isPlayer) {
                      soundEngine.playDisruptionHit();
                      showToast('낚시 바나나에 미끄러졌습니다!', 'rose');
                    } else if (trap.ownerId === 'player') {
                      rt.score += 150;
                      soundEngine.playDisruptionHit();
                      showToast(`${k.name} 낚시 바나나 적중! +150점`, 'emerald');
                    }
                  }
                  break;
                }
              }
            }

            if (hit || trap.life <= 0) {
              disposeObject3D(trap.mesh);
              rt.dynamicTraps.splice(tIdx, 1);
            }
          }

          // Update Dynamic Homing Projectiles (스팸 물폭탄 / 클릭베이트 먹물)
          for (let pIdx = rt.projectiles.length - 1; pIdx >= 0; pIdx--) {
            const proj = rt.projectiles[pIdx];
            proj.life -= dt;

            const target = rt.karts.find((k) => k.id === proj.targetId);
            if (target) {
              const desired = Math.atan2(target.y - proj.y, target.x - proj.x);
              const diff = normalizeAngle(desired - proj.heading);
              proj.heading = normalizeAngle(
                proj.heading + Math.max(-4.5, Math.min(4.5, diff * 6)) * dt
              );
            }
            proj.x += Math.cos(proj.heading) * proj.speed * dt;
            proj.y += Math.sin(proj.heading) * proj.speed * dt;
            proj.mesh.position.set(proj.x * WORLD_SCALE, 0, proj.y * WORLD_SCALE);
            proj.mesh.rotation.y = Math.PI / 2 - proj.heading;
            if (proj.mesh.children[1]) {
              proj.mesh.children[1].rotation.x += dt * 7;
            }

            let hit = false;
            if (proj.life > 0) {
              for (const k of rt.karts) {
                if (k.id === proj.ownerId) continue;
                if (Math.hypot(k.x - proj.x, k.y - proj.y) < 34) {
                  hit = true;
                  if (k.shieldTimer > 0) {
                    k.shieldTimer = 0;
                    if (k.isPlayer) {
                      soundEngine.playShieldBlock();
                      showToast('팩트체크 방패로 방해 공격 차단!', 'sky');
                    }
                  } else if (proj.kind === 'bomb') {
                    k.spinTimer = 1.15;
                    k.speed *= 0.4;
                    if (k.isPlayer) {
                      soundEngine.playDisruptionHit();
                      showToast('스팸 물폭탄 명중!', 'rose');
                    } else if (proj.ownerId === 'player') {
                      rt.score += 180;
                      soundEngine.playDisruptionHit();
                      showToast(`${k.name} 스팸 물폭탄 명중! +180점`, 'emerald');
                    }
                  } else {
                    k.slowTimer = Math.max(k.slowTimer, 2.3);
                    k.inkTimer = 2.4;
                    if (k.isPlayer) {
                      soundEngine.playDisruptionHit();
                      showToast('클릭베이트 먹물 피격! 가짜 팝업 주의', 'rose');
                    } else if (proj.ownerId === 'player') {
                      k.aiTargetOffset = (Math.random() - 0.5) * 90;
                      rt.score += 160;
                      soundEngine.playDisruptionHit();
                      showToast(`${k.name} 먹물 방해 성공! +160점`, 'emerald');
                    }
                  }
                  break;
                }
              }
            }

            if (hit || proj.life <= 0) {
              disposeObject3D(proj.mesh);
              rt.projectiles.splice(pIdx, 1);
            }
          }

          // Kart-to-kart push collision
          for (let i = 0; i < rt.karts.length; i++) {
            for (let j = i + 1; j < rt.karts.length; j++) {
              const a = rt.karts[i];
              const b = rt.karts[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 0 && dist < 30) {
                const push = (30 - dist) * 0.5;
                const nx = dx / dist;
                const ny = dy / dist;
                a.x -= nx * push;
                a.y -= ny * push;
                b.x += nx * push;
                b.y += ny * push;
              }
            }
          }

          // Finish check
          if (player.finished && !rt.finishedTriggered) {
            rt.finishedTriggered = true;
            const sorted = [...rt.karts].sort((a, b) => b.totalProgress - a.totalProgress);
            const finalRank = sorted.findIndex((k) => k.isPlayer) + 1;
            const rankBonus = (5 - finalRank) * 400;
            soundEngine.playFinishVictory();
            onRaceFinished({
              rank: finalRank,
              raceTime: player.finishTime,
              score: rt.score + rankBonus,
              quizzesCorrect: rt.quizzesCorrect,
              totalQuizzes: track.quizzes.length,
            });
          }

          // Update 3D spark particles
          for (let i = 0; i < sparkCount; i++) {
            if (sparkData[i].life > 0) {
              sparkData[i].life -= dt;
              sparkPositions[i * 3] += sparkData[i].vx * dt;
              sparkPositions[i * 3 + 1] += sparkData[i].vy * dt;
              sparkPositions[i * 3 + 2] += sparkData[i].vz * dt;
              sparkData[i].vy -= 12 * dt;
              if (sparkData[i].life <= 0) {
                sparkPositions[i * 3 + 1] = -50;
              }
            }
          }
          sparkGeo.attributes.position.needsUpdate = true;

          // Update Rival 3D Kart Transforms
          for (let i = 1; i < rt.karts.length; i++) {
            const rk = rt.karts[i];
            const meshObj = rivalMeshes.get(rk.id);
            if (meshObj) {
              meshObj.group.position.set(rk.x * WORLD_SCALE, 0, rk.y * WORLD_SCALE);
              meshObj.group.rotation.y = Math.PI / 2 - rk.heading + (rk.spinTimer > 0 ? rk.spinTimer * 14 : 0);
              meshObj.flameGroup.visible = rk.activeBoostTimer > 0;
              meshObj.shieldMesh.visible = rk.shieldTimer > 0;
            }
          }

          // Update First-Person Cockpit Rig & Camera
          const spinRot = player.spinTimer > 0 ? player.spinTimer * 14 : 0;
          const cockpitYaw = Math.PI / 2 - player.heading + spinRot;
          cockpit.group.position.set(player.x * WORLD_SCALE, 0, player.y * WORLD_SCALE);
          cockpit.group.rotation.y = cockpitYaw;
          cockpit.steeringWheel.rotation.z = rt.steerSmooth * 0.65;
          cockpit.frontLeftWheel.rotation.y = -rt.steerSmooth * 0.35;
          cockpit.frontRightWheel.rotation.y = -rt.steerSmooth * 0.35;
          cockpit.cockpitShield.visible = player.shieldTimer > 0;

          // Smooth FOV rush on N2O Boost + Drift bank roll
          const targetFov = player.activeBoostTimer > 0 ? 88 : 72 + Math.min(8, (player.speed / 450) * 8);
          rt.fovSmooth = THREE.MathUtils.damp(rt.fovSmooth, targetFov, 7, dt);
          if (Math.abs(camera.fov - rt.fovSmooth) > 0.05) {
            camera.fov = rt.fovSmooth;
            camera.updateProjectionMatrix();
          }

          const targetBank = player.isDrifting
            ? -player.driftDir * 0.065
            : -rt.steerSmooth * 0.025;
          rt.driftBankSmooth = THREE.MathUtils.damp(rt.driftBankSmooth, targetBank, 8, dt);

          const viewYaw = Math.PI / 2 - (player.heading + (player.isDrifting ? 0 : 0)) + spinRot;
          const fwdX = Math.sin(viewYaw);
          const fwdZ = Math.cos(viewYaw);

          _camWorldPos.set(
            player.x * WORLD_SCALE - fwdX * 0.12,
            1.42 + (player.speed > 120 ? Math.sin(rt.time * 24) * 0.012 : 0),
            player.y * WORLD_SCALE - fwdZ * 0.12
          );
          _camTarget.set(
            _camWorldPos.x + fwdX * 24,
            1.1,
            _camWorldPos.z + fwdZ * 24
          );
          camera.position.copy(_camWorldPos);
          camera.lookAt(_camTarget);
          camera.rotateZ(rt.driftBankSmooth);

          // Sync Held Item & Ink Overlay state only on change
          if (player.heldItem !== lastHeldItemRef.current) {
            lastHeldItemRef.current = player.heldItem;
            setHeldItemDisplay(player.heldItem);
          }
          const inkNow = player.inkTimer > 0;
          if (inkNow !== lastInkActiveRef.current) {
            lastInkActiveRef.current = inkNow;
            setInkOverlayActive(inkNow);
          }

          // HUD & Mini-Map sync (~12Hz)
          if (now - lastHudSyncRef.current > 80) {
            lastHudSyncRef.current = now;
            drawMiniMap(rt);
            const sorted = [...rt.karts].sort((a, b) => b.totalProgress - a.totalProgress);
            const rank = sorted.findIndex((k) => k.isPlayer) + 1;
            onHudUpdate({
              rank,
              totalRacers: rt.karts.length,
              lap: player.lap,
              totalLaps: track.totalLaps,
              speedKmh: Math.round(Math.abs(player.speed) * 0.42),
              boostGauge: Math.round(player.boostGauge),
              nitroCount: player.nitroCount,
              heldItem: player.heldItem,
              isShielded: player.shieldTimer > 0,
              isBoosting: player.activeBoostTimer > 0,
              score: rt.score,
              raceTime: rt.raceTime,
              countdown: Math.max(0, Math.ceil(rt.countdown)),
              quizzesAnswered: rt.quizzesAnswered,
              quizzesCorrect: rt.quizzesCorrect,
              totalQuizzes: track.quizzes.length,
            });
          }
        } else {
          // Ensure initial camera view is aligned while paused/quiz
          const spinRot = player.spinTimer > 0 ? player.spinTimer * 14 : 0;
          const cockpitYaw = Math.PI / 2 - player.heading + spinRot;
          cockpit.group.position.set(player.x * WORLD_SCALE, 0, player.y * WORLD_SCALE);
          cockpit.group.rotation.y = cockpitYaw;
          for (let i = 1; i < rt.karts.length; i++) {
            const rk = rt.karts[i];
            const meshObj = rivalMeshes.get(rk.id);
            if (meshObj) {
              meshObj.group.position.set(rk.x * WORLD_SCALE, 0, rk.y * WORLD_SCALE);
              meshObj.group.rotation.y = Math.PI / 2 - rk.heading;
            }
          }
          const fwdX = Math.sin(cockpitYaw);
          const fwdZ = Math.cos(cockpitYaw);
          _camWorldPos.set(player.x * WORLD_SCALE - fwdX * 0.12, 1.42, player.y * WORLD_SCALE - fwdZ * 0.12);
          _camTarget.set(_camWorldPos.x + fwdX * 24, 1.1, _camWorldPos.z + fwdZ * 24);
          camera.position.copy(_camWorldPos);
          camera.lookAt(_camTarget);
          drawMiniMap(rt);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 0);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      sparkGeo.dispose();
      sparkMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [track, samples, totalLength, runId, onHudUpdate, onTriggerQuiz, onRaceFinished]);

  const setTouch = (key: 'up' | 'left' | 'right' | 'drift', active: boolean) => {
    keysRef.current[key] = active;
    setTouchState((prev) => ({ ...prev, [key]: active }));
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="relative w-full max-w-[960px] aspect-[16/9] rounded-xl overflow-hidden border border-slate-700/80 shadow-2xl bg-slate-900 select-none">
        {/* Isolated WebGL Mount Container */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Fallback if WebGL unavailable */}
        {webglError && (
          <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Shield className="w-10 h-10 text-amber-400" />
            <p className="text-base font-bold text-slate-100">3D 가속을 사용할 수 없습니다</p>
            <p className="text-xs text-slate-400">브라우저의 WebGL 설정을 확인한 뒤 다시 시도해 주세요.</p>
          </div>
        )}

        {/* Top-Left First-Person Perspective Label */}
        <div className="absolute top-3 left-3 pointer-events-none px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-700/80 text-xs font-semibold text-slate-200">
          1인칭 콕핏 뷰
        </div>

        {/* Top-Right Compact 2D Mini-Map */}
        <div className="absolute top-3 right-3 pointer-events-none rounded-xl bg-slate-950/80 border border-slate-700/80 p-1.5">
          <canvas ref={miniMapRef} width={144} height={94} className="block" />
        </div>

        {/* Clickbait Ink Disruption Overlay (Solid RGBA, non-blocking corners) */}
        {inkOverlayActive && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-between px-4 py-12">
            <div className="w-44 md:w-52 rounded-xl bg-purple-950/90 border-2 border-purple-400 p-3 shadow-2xl -rotate-3">
              <div className="text-[11px] font-extrabold text-amber-300">[긴급 속보 · 낚시 광고]</div>
              <div className="text-xs font-bold text-slate-100 mt-1">
                클릭베이트 먹물 방해 중!
              </div>
              <div className="text-[11px] text-purple-200 mt-0.5">
                전방 트랙을 집중해서 주시하세요
              </div>
            </div>
            <div className="w-40 md:w-48 rounded-xl bg-rose-950/90 border-2 border-rose-400 p-3 shadow-2xl rotate-3">
              <div className="text-[11px] font-extrabold text-rose-200">[스팸 팝업 차단 필요]</div>
              <div className="text-xs font-bold text-slate-100 mt-1">
                팩트체크 방패로 방어 가능!
              </div>
            </div>
          </div>
        )}

        {/* Event Banner Toast (Solid RGBA, no backdrop-blur over WebGL) */}
        {toast && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 pointer-events-none px-4 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700 text-xs md:text-sm font-bold text-amber-300 whitespace-nowrap shadow-lg">
            {toast.text}
          </div>
        )}

        {/* 3-2-1-GO Countdown */}
        {countdownDisplay > 0 && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-slate-950/35">
            <span className="font-display text-7xl md:text-8xl font-extrabold text-amber-400 drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
              {countdownDisplay}
            </span>
          </div>
        )}
        {showGo && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <span className="font-display text-7xl md:text-8xl font-extrabold text-emerald-400 drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
              GO!
            </span>
          </div>
        )}
      </div>

      {/* Racing Controls Bar */}
      <div className="w-full max-w-[960px] flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="좌회전"
            onPointerDown={() => setTouch('left', true)}
            onPointerUp={() => setTouch('left', false)}
            onPointerLeave={() => setTouch('left', false)}
            onPointerCancel={() => setTouch('left', false)}
            className={`h-12 w-13 rounded-lg border flex items-center justify-center transition-colors touch-none select-none cursor-pointer ${
              touchState.left
                ? 'bg-sky-500 border-sky-400 text-slate-950'
                : 'bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="우회전"
            onPointerDown={() => setTouch('right', true)}
            onPointerUp={() => setTouch('right', false)}
            onPointerLeave={() => setTouch('right', false)}
            onPointerCancel={() => setTouch('right', false)}
            className={`h-12 w-13 rounded-lg border flex items-center justify-center transition-colors touch-none select-none cursor-pointer ${
              touchState.right
                ? 'bg-sky-500 border-sky-400 text-slate-950'
                : 'bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        <p className="hidden lg:block text-xs text-slate-400">
          가속: ↑ / W · 드리프트: Shift / Space · N2O 부스터: Ctrl / Z · 아이템 사용: X
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={useHeldItem}
            className={`h-12 px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              heldItemDisplay === 'banana' ||
              heldItemDisplay === 'bomb' ||
              heldItemDisplay === 'ink' ||
              heldItemDisplay === 'siren'
                ? 'border-rose-500/70 bg-rose-950/80 hover:bg-rose-900 text-rose-200'
                : heldItemDisplay
                  ? 'border-emerald-500/70 bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200'
                  : 'border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200'
            }`}
          >
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>
              {heldItemDisplay === 'banana'
                ? '낚시 바나나 (X)'
                : heldItemDisplay === 'bomb'
                  ? '스팸 물폭탄 (X)'
                  : heldItemDisplay === 'ink'
                    ? '클릭베이트 먹물 (X)'
                    : heldItemDisplay === 'siren'
                      ? '신고 사이렌 (X)'
                      : heldItemDisplay === 'shield'
                        ? '팩트체크 방패 (X)'
                        : heldItemDisplay === 'turbo'
                          ? '선플 터보 (X)'
                          : '아이템 (X)'}
            </span>
          </button>

          <button
            type="button"
            onClick={fireBooster}
            className="h-12 px-3.5 rounded-lg border border-sky-500/60 bg-sky-950/70 hover:bg-sky-900 text-sky-300 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Flame className="w-4 h-4 text-sky-400" />
            <span>부스터 (Ctrl)</span>
          </button>

          <button
            type="button"
            onPointerDown={() => setTouch('drift', true)}
            onPointerUp={() => setTouch('drift', false)}
            onPointerLeave={() => setTouch('drift', false)}
            onPointerCancel={() => setTouch('drift', false)}
            className={`h-12 px-4 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors touch-none select-none whitespace-nowrap shrink-0 cursor-pointer ${
              touchState.drift
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-slate-800/90 border-slate-700 text-amber-300 hover:bg-slate-700'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>드리프트</span>
          </button>

          <button
            type="button"
            onPointerDown={() => setTouch('up', true)}
            onPointerUp={() => setTouch('up', false)}
            onPointerLeave={() => setTouch('up', false)}
            onPointerCancel={() => setTouch('up', false)}
            className={`h-12 px-5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors touch-none select-none whitespace-nowrap shrink-0 cursor-pointer ${
              touchState.up
                ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                : 'bg-slate-800/90 border-slate-700 text-emerald-300 hover:bg-slate-700'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>가속</span>
          </button>
        </div>
      </div>
    </div>
  );
};
