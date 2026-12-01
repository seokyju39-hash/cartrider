import * as THREE from 'three';
import { getSamplePointAtT } from '../data/tracks';
import { TrackConfig, TrackSample, TrackTheme } from './types';

export const WORLD_SCALE = 0.085; // Maps 2D track coords (~2600x1700) -> ~220x145m 3D world

export function createRoadTexture(
  theme: TrackTheme,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme === 'valley' ? '#334155' : theme === 'city' ? '#1e293b' : '#27272a';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Center dashed lane line
  ctx.fillStyle = theme === 'city' ? 'rgba(56, 189, 248, 0.7)' : 'rgba(248, 250, 252, 0.55)';
  ctx.fillRect(122, 18, 12, 92);
  ctx.fillRect(122, 146, 12, 92);

  // Subtle edge shoulder lines
  ctx.fillStyle = theme === 'city' ? '#10b981' : 'rgba(248, 250, 252, 0.35)';
  ctx.fillRect(10, 0, 6, 256);
  ctx.fillRect(240, 0, 6, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCurbTexture(
  theme: TrackTheme,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const c1 = theme === 'city' ? '#0ea5e9' : theme === 'castle' ? '#f59e0b' : '#dc2626';
  const c2 = theme === 'city' ? '#10b981' : '#f8fafc';
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = c2;
  ctx.fillRect(0, 64, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCheckerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 128; x += size) {
      ctx.fillStyle = ((x + y) / size) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createQuestionTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 78px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTrapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#9333ea';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f3e8ff';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = '900 54px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!?', 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBoostPadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 128, 256);
  const colors = ['#10b981', '#34d399', '#fde047'];
  for (let i = 0; i < 3; i++) {
    const cy = 50 + i * 75;
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(22, cy + 28);
    ctx.lineTo(64, cy - 16);
    ctx.lineTo(106, cy + 28);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingWindowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 12; y < 244; y += 22) {
    for (let x = 14; x < 114; x += 24) {
      if ((x + y) % 5 !== 0) {
        ctx.fillStyle = (x * y) % 3 === 0 ? '#38bdf8' : '#fbbf24';
        ctx.fillRect(x, y, 12, 12);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildRibbonGeometry(
  samples: TrackSample[],
  innerOffset: number,
  outerOffset: number,
  y: number,
  uRepeat: number,
  vRepeatScale: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const distScaled = (i === n ? samples[n - 1].dist + 20 : s.dist) * WORLD_SCALE;
    const x1 = (s.x + s.nx * innerOffset) * WORLD_SCALE;
    const z1 = (s.y + s.ny * innerOffset) * WORLD_SCALE;
    const x2 = (s.x + s.nx * outerOffset) * WORLD_SCALE;
    const z2 = (s.y + s.ny * outerOffset) * WORLD_SCALE;

    positions.push(x1, y, z1, x2, y, z2);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, distScaled * vRepeatScale, uRepeat, distScaled * vRepeatScale);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildWallRibbonGeometry(
  samples: TrackSample[],
  offset: number,
  height: number,
  faceInwardSign: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const distScaled = (i === n ? samples[n - 1].dist + 20 : s.dist) * WORLD_SCALE;
    const x = (s.x + s.nx * offset) * WORLD_SCALE;
    const z = (s.y + s.ny * offset) * WORLD_SCALE;

    positions.push(x, 0.05, z, x, height, z);
    normals.push(s.nx * faceInwardSign, 0, s.ny * faceInwardSign, s.nx * faceInwardSign, 0, s.ny * faceInwardSign);
    uvs.push(0, distScaled * 0.18, 1, distScaled * 0.18);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    if (faceInwardSign > 0) {
      indices.push(a, b, c, b, d, c);
    } else {
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Composite 6-part procedural 3D Kart mesh (chassis, nose, cockpit rim, spoiler, 4 wheels, driver helmet, shadow disc)
 */
export function buildKartMesh(
  primaryColor: string,
  accentColor: string,
  helmetColor: string
): { group: THREE.Group; shieldMesh: THREE.Mesh; flameGroup: THREE.Group } {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: primaryColor,
    roughness: 0.25,
    metalness: 0.45,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.35,
    metalness: 0.3,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
    metalness: 0.05,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetColor,
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    roughness: 0.1,
    metalness: 0.85,
  });

  // Ground contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(1.45, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.03;
  group.add(shadow);

  // Main lower chassis (+Z forward or -Z forward: let's make +Z forward in local space)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 2.5), bodyMat);
  hull.position.set(0, 0.42, 0);
  hull.castShadow = true;
  group.add(hull);

  // Aerodynamic nose cone (+Z)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.9), accentMat);
  nose.position.set(0, 0.38, 1.4);
  nose.castShadow = true;
  group.add(nose);

  // Rear spoiler wing (-Z)
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.42), accentMat);
  wing.position.set(0, 0.95, -1.15);
  wing.castShadow = true;
  group.add(wing);

  const wingStrut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.24), tireMat);
  wingStrut.position.set(0, 0.72, -1.15);
  group.add(wingStrut);

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelOffsets: [number, number, number][] = [
    [-0.9, 0.36, 0.9],
    [0.9, 0.36, 0.9],
    [-0.95, 0.38, -0.85],
    [0.95, 0.38, -0.85],
  ];
  for (const [wx, wy, wz] of wheelOffsets) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
  }

  // Driver torso + helmet
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.5), accentMat);
  torso.position.set(0, 0.85, -0.1);
  group.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), helmetMat);
  helmet.position.set(0, 1.32, -0.05);
  helmet.castShadow = true;
  group.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.2), visorMat);
  visor.position.set(0, 1.33, 0.22);
  group.add(visor);

  // Twin N2O Exhaust Flames (-Z)
  const flameGroup = new THREE.Group();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const flameGeo = new THREE.ConeGeometry(0.18, 0.95, 10);
  flameGeo.rotateX(-Math.PI / 2);
  const leftFlame = new THREE.Mesh(flameGeo, flameMat);
  leftFlame.position.set(-0.35, 0.44, -1.65);
  const rightFlame = new THREE.Mesh(flameGeo, flameMat);
  rightFlame.position.set(0.35, 0.44, -1.65);
  flameGroup.add(leftFlame, rightFlame);
  flameGroup.visible = false;
  group.add(flameGroup);

  // Shield Sphere
  const shieldGeo = new THREE.SphereGeometry(1.9, 20, 16);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    wireframe: true,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.y = 0.85;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  return { group, shieldMesh, flameGroup };
}

/**
 * First-Person Cockpit / Hood + Steering Wheel assembly attached to player kart
 */
export function buildFirstPersonCockpit(): {
  group: THREE.Group;
  steeringWheel: THREE.Group;
  frontLeftWheel: THREE.Mesh;
  frontRightWheel: THREE.Mesh;
  cockpitShield: THREE.Mesh;
} {
  const group = new THREE.Group();

  const cowlMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.22,
    metalness: 0.45,
    clearcoat: 0.9,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.25,
  });
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.05,
  });

  // Front nose hood visible ahead of camera (-Z is forward in camera local space! We'll orient cockpit cleanly)
  // Using +Z forward to match buildKartMesh, camera looks along +Z!
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.55), cowlMat);
  hood.position.set(0, 0.56, 1.25);
  hood.rotation.x = 0.08;
  group.add(hood);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.23, 1.56), stripeMat);
  stripe.position.set(0, 0.57, 1.25);
  stripe.rotation.x = 0.08;
  group.add(stripe);

  // Dashboard cowl
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.28, 0.45), dashMat);
  dash.position.set(0, 0.68, 0.55);
  group.add(dash);

  // Front wheels visible at edges of hood
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const frontLeftWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontLeftWheel.position.set(0.92, 0.36, 1.35);
  const frontRightWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontRightWheel.position.set(-0.92, 0.36, 1.35);
  group.add(frontLeftWheel, frontRightWheel);

  // Steering wheel group
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.84, 0.42);
  steeringWheel.rotation.x = -0.35;

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.35,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 12, 28), rimMat);
  steeringWheel.add(rim);

  const topMarker = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), stripeMat);
  topMarker.position.set(0, 0.24, 0);
  steeringWheel.add(topMarker);

  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.03), rimMat);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.03), rimMat);
  spokeV.position.set(0, -0.11, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), cowlMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheel.add(spokeH, spokeV, hub);
  group.add(steeringWheel);

  // Translucent front shield rim arc when active
  const shieldGeo = new THREE.SphereGeometry(2.1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    wireframe: true,
    depthWrite: false,
  });
  const cockpitShield = new THREE.Mesh(shieldGeo, shieldMat);
  cockpitShield.position.set(0, 0.4, 0.4);
  cockpitShield.visible = false;
  group.add(cockpitShield);

  return { group, steeringWheel, frontLeftWheel, frontRightWheel, cockpitShield };
}

/**
 * Composite 4-part 3D Dropped Disruption Trap (낚시 바나나 / 루머 함정)
 */
export function buildDisruptionTrapMesh(): THREE.Group {
  const group = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.35, 16).rotateX(-Math.PI / 2), shadowMat);
  shadow.position.y = 0.05;
  group.add(shadow);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.2,
  });
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.14, 10, 24).rotateX(Math.PI / 2), ringMat);
  baseRing.position.y = 0.16;
  group.add(baseRing);

  const peelMat = new THREE.MeshPhysicalMaterial({
    color: 0xfde047,
    roughness: 0.25,
    metalness: 0.1,
    clearcoat: 0.8,
  });
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 8), peelMat);
    petal.position.set(Math.cos(angle) * 0.42, 0.35, Math.sin(angle) * 0.42);
    petal.rotation.z = -Math.cos(angle) * 0.95;
    petal.rotation.x = Math.sin(angle) * 0.95;
    group.add(petal);
  }

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xbe123c,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat);
  core.position.y = 0.95;
  group.add(core);

  return group;
}

/**
 * Composite 4-part 3D Disruption Projectile (스팸 물폭탄 / 클릭베이트 먹물)
 */
export function buildDisruptionProjectileMesh(kind: 'bomb' | 'ink'): THREE.Group {
  const group = new THREE.Group();
  const isBomb = kind === 'bomb';

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: isBomb ? 0x38bdf8 : 0xa855f7,
    emissive: isBomb ? 0x0284c7 : 0x7e22ce,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14), coreMat);
  core.position.y = 1.05;
  group.add(core);

  const bandMat = new THREE.MeshStandardMaterial({
    color: isBomb ? 0xfacc15 : 0xf43f5e,
    emissive: isBomb ? 0xca8a04 : 0xbe123c,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.4,
  });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 10, 24), bandMat);
  band.position.y = 1.05;
  group.add(band);

  const finMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.4,
    metalness: 0.3,
  });
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 8), finMat);
  fin.rotation.x = Math.PI / 2;
  fin.position.set(0, 1.05, -0.95);
  group.add(fin);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  shadow.position.y = 0.05;
  group.add(shadow);

  return group;
}

export interface Built3DTrack {
  root: THREE.Group;
  itemMeshes: { id: string; mesh: THREE.Mesh }[];
  quizGateCurtain: THREE.Mesh;
  quizGateBeacon: THREE.Mesh;
}

export function build3DTrackScene(
  track: TrackConfig,
  samples: TrackSample[],
  maxAnisotropy: number
): Built3DTrack {
  const root = new THREE.Group();
  const hw = track.trackHalfWidth;

  // Ground plane extending to horizon
  const groundColor =
    track.theme === 'valley' ? 0x15803d : track.theme === 'city' ? 0x0b1120 : 0x18181b;
  const groundGeo = new THREE.PlaneGeometry(2400, 2400);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: 0.92,
    metalness: 0.05,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(110, 0, 80);
  ground.receiveShadow = true;
  root.add(ground);

  // Road surface ribbon
  const roadTex = createRoadTexture(track.theme, maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.8,
    metalness: 0.08,
  });
  const roadGeo = buildRibbonGeometry(samples, -hw, hw, 0.04, 1, 0.08);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Left & Right Curbs
  const curbTex = createCurbTexture(track.theme, maxAnisotropy);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.65,
    metalness: 0.1,
  });
  const leftCurb = new THREE.Mesh(
    buildRibbonGeometry(samples, -hw - 16, -hw, 0.07, 1, 0.25),
    curbMat
  );
  const rightCurb = new THREE.Mesh(
    buildRibbonGeometry(samples, hw, hw + 16, 0.07, 1, 0.25),
    curbMat
  );
  root.add(leftCurb, rightCurb);

  // Sleek Outer Slide Guardrails (visually marks the wall without slowing down on contact)
  const wallMat = new THREE.MeshStandardMaterial({
    color: track.theme === 'city' ? 0x38bdf8 : track.theme === 'castle' ? 0xf59e0b : 0xe2e8f0,
    emissive: track.theme === 'city' ? 0x0369a1 : track.theme === 'castle' ? 0x92400e : 0x334155,
    emissiveIntensity: 0.25,
    roughness: 0.4,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const leftWall = new THREE.Mesh(
    buildWallRibbonGeometry(samples, -hw - 15, 0.72, 1),
    wallMat
  );
  const rightWall = new THREE.Mesh(
    buildWallRibbonGeometry(samples, hw + 15, 0.72, -1),
    wallMat
  );
  root.add(leftWall, rightWall);

  // Start / Finish Checkered Line + Arch
  const s0 = samples[0];
  const startAngle = Math.atan2(s0.ty, s0.tx);
  const checkerTex = createCheckerTexture(maxAnisotropy);
  const startStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(hw * 2 * WORLD_SCALE, 3.2),
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.6 })
  );
  startStrip.rotation.x = -Math.PI / 2;
  startStrip.rotation.z = -startAngle + Math.PI / 2;
  startStrip.position.set(s0.x * WORLD_SCALE, 0.06, s0.y * WORLD_SCALE);
  root.add(startStrip);

  const archGroup = new THREE.Group();
  archGroup.position.set(s0.x * WORLD_SCALE, 0, s0.y * WORLD_SCALE);
  archGroup.rotation.y = -startAngle + Math.PI / 2;
  const span = hw * 2 * WORLD_SCALE + 2;
  const pillarGeo = new THREE.BoxGeometry(1.1, 8.5, 1.1);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
  const pL = new THREE.Mesh(pillarGeo, pillarMat);
  pL.position.set(-span / 2, 4.25, 0);
  const pR = new THREE.Mesh(pillarGeo, pillarMat);
  pR.position.set(span / 2, 4.25, 0);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(span + 1.2, 2.0, 0.9),
    new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.45 })
  );
  banner.position.set(0, 8.2, 0);
  archGroup.add(pL, pR, banner);
  root.add(archGroup);

  // Ethics Quiz Gate Arch
  const qPt = getSamplePointAtT(samples, track.quizGateT, 0);
  const qAngle = Math.atan2(qPt.ty, qPt.tx);
  const quizGateGroup = new THREE.Group();
  quizGateGroup.position.set(qPt.x * WORLD_SCALE, 0, qPt.y * WORLD_SCALE);
  quizGateGroup.rotation.y = -qAngle + Math.PI / 2;

  const gatePillarMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });
  const qpL = new THREE.Mesh(pillarGeo, gatePillarMat);
  qpL.position.set(-span / 2, 4.25, 0);
  const qpR = new THREE.Mesh(pillarGeo, gatePillarMat);
  qpR.position.set(span / 2, 4.25, 0);
  const quizGateBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(span + 1.2, 1.4, 0.8),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.7,
      roughness: 0.25,
    })
  );
  quizGateBeacon.position.set(0, 8.2, 0);

  const quizGateCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(span - 1.2, 6.8),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  quizGateCurtain.position.set(0, 3.5, 0);
  quizGateGroup.add(qpL, qpR, quizGateBeacon, quizGateCurtain);
  root.add(quizGateGroup);

  // Boost Pads
  const boostTex = createBoostPadTexture(maxAnisotropy);
  const boostMat = new THREE.MeshBasicMaterial({ map: boostTex });
  for (const pad of track.boostPads) {
    const pt = getSamplePointAtT(samples, pad.t, pad.offset);
    const ang = Math.atan2(pt.ty, pt.tx);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.4), boostMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -ang + Math.PI / 2;
    mesh.position.set(pt.x * WORLD_SCALE, 0.08, pt.y * WORLD_SCALE);
    root.add(mesh);
  }

  // Item Cubes
  const qTex = createQuestionTexture(maxAnisotropy);
  const qMat = new THREE.MeshStandardMaterial({
    map: qTex,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    roughness: 0.3,
    metalness: 0.25,
  });
  const itemMeshes: { id: string; mesh: THREE.Mesh }[] = [];
  for (const box of track.itemBoxes) {
    const pt = getSamplePointAtT(samples, box.t, box.offset);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.75, 1.75), qMat);
    mesh.position.set(pt.x * WORLD_SCALE, 1.35, pt.y * WORLD_SCALE);
    mesh.castShadow = true;
    root.add(mesh);
    itemMeshes.push({ id: box.id, mesh });
  }

  // Rumor Traps
  const trapTex = createTrapTexture(maxAnisotropy);
  const trapMat = new THREE.MeshBasicMaterial({
    map: trapTex,
    transparent: true,
    depthWrite: false,
  });
  for (const trap of track.traps) {
    const pt = getSamplePointAtT(samples, trap.t, trap.offset);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), trapMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pt.x * WORLD_SCALE, 0.09, pt.y * WORLD_SCALE);
    root.add(mesh);
  }

  // Instanced Scenery outside the track
  const sceneryCount = 140;
  const dummy = new THREE.Object3D();
  if (track.theme === 'valley') {
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 3.2, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(2.6, 6.2, 8);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, sceneryCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, sceneryCount);
    const color = new THREE.Color();

    for (let i = 0; i < sceneryCount; i++) {
      const s = samples[(i * 2) % samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const distOut = hw + 38 + ((i * 29) % 95);
      const px = (s.x + s.nx * side * distOut) * WORLD_SCALE;
      const pz = (s.y + s.ny * side * distOut) * WORLD_SCALE;
      const sc = 0.85 + ((i * 17) % 30) * 0.01;

      dummy.position.set(px, 1.6 * sc, pz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, 5.2 * sc, pz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.36 + (i % 5) * 0.015, 0.65, 0.36 + (i % 4) * 0.04);
      crowns.setColorAt(i, color);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    root.add(trunks, crowns);
  } else if (track.theme === 'city') {
    const bTex = createBuildingWindowTexture(maxAnisotropy);
    const bGeo = new THREE.BoxGeometry(8, 28, 8);
    const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.45, metalness: 0.35 });
    const towers = new THREE.InstancedMesh(bGeo, bMat, sceneryCount);
    for (let i = 0; i < sceneryCount; i++) {
      const s = samples[(i * 2) % samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const distOut = hw + 55 + ((i * 37) % 120);
      const px = (s.x + s.nx * side * distOut) * WORLD_SCALE;
      const pz = (s.y + s.ny * side * distOut) * WORLD_SCALE;
      const hScale = 0.65 + ((i * 19) % 140) * 0.01;
      dummy.position.set(px, 14 * hScale, pz);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.computeBoundingSphere();
    root.add(towers);
  } else {
    const pillarGeo2 = new THREE.BoxGeometry(2.6, 12, 2.6);
    const pillarMat2 = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const torchGeo = new THREE.SphereGeometry(0.95, 10, 10);
    const torchMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const pillars = new THREE.InstancedMesh(pillarGeo2, pillarMat2, sceneryCount);
    const torches = new THREE.InstancedMesh(torchGeo, torchMat, sceneryCount);
    for (let i = 0; i < sceneryCount; i++) {
      const s = samples[(i * 2) % samples.length];
      const side = i % 2 === 0 ? 1 : -1;
      const distOut = hw + 36 + ((i * 23) % 75);
      const px = (s.x + s.nx * side * distOut) * WORLD_SCALE;
      const pz = (s.y + s.ny * side * distOut) * WORLD_SCALE;
      const hScale = 0.75 + ((i * 13) % 50) * 0.01;
      dummy.position.set(px, 6 * hScale, pz);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      pillars.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, 12.6 * hScale, pz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      torches.setMatrixAt(i, dummy.matrix);
    }
    pillars.computeBoundingSphere();
    torches.computeBoundingSphere();
    root.add(pillars, torches);
  }

  return { root, itemMeshes, quizGateCurtain, quizGateBeacon };
}
