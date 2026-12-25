import * as THREE from 'three';
import {
  MagicElement,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';

export const MAX_PARTICLES = 760;
export const MAX_SPARKS = 960;
export const MAX_SMOKE = 480;
export const MAX_BLAST_LIGHTS = 3;
export const MAX_RAIN = 520;
export const MAX_SNOW = 420;
export const MAX_TORNADO_PLUMES = 420;
export const MAX_TORNADO_DEBRIS = 100;
export const MAX_WIND = 84;
export const MAX_BLASTS = 28;
export const MAX_WARD_RINGS = 28;
export const MAX_CRATERS = 24;
export const MAX_SWOOP_CUBES = 180;
export const MAX_SLAYER_CUBES = 240;
export const MAX_ICON_SPRITES = 80;
export const MAX_POPUPS = 48;
export const MAX_MAGE_BEAMS = 24;
export const MAX_SOULS = 32;
export const MAX_TRAIL_CUBES = 480;
export const MAX_CROWD_TRAIL_SEGMENTS = 12;
export const CROWD_PEBBLE_RADIUS = 0.064;
export const CROWD_PEBBLE_COLORS = [0x8c3043, 0x394f96, 0x226b51, 0x633b86, 0x855518, 0x206475];
export const CROWD_TRAIL_SECONDS = 0.85;
export const MAGE_ARC_CUBES = 10;
export const MAGE_TRAIL_SEGMENTS = 20;
export const THUNDER_SEGS = 16;

export const SPARK_COLORS = Object.freeze({
  metal: [0xffffff, 0xfde68a, 0xa16207],
  critical: [0xfffff0, 0xfbbf24, 0xdc2626],
  arcane: [0xf5f3ff, 0xc084fc, 0x6d28d9],
  shield: [0xffffff, 0xbae6fd, 0x64748b],
  flame: [0xfffbeb, 0xfb923c, 0x9a3412],
  ice: [0xf0f9ff, 0x7dd3fc, 0x0369a1],
  poison: [0xecfccb, 0x84cc16, 0x15803d],
  earth: [0xfed7aa, 0xa16207, 0x57534e],
  wind: [0xf0fdfa, 0x5eead4, 0x0f766e],
  thunder: [0xf5f3ff, 0xa78bfa, 0x6d28d9],
  dragon: [0xfdf4ff, 0xe879f9, 0x7e22ce],
});

export const MAGE_VISUALS = Object.freeze({
  [MagicElement.Fire]: { colors: SPARK_COLORS.flame, arc: 0.25, trail: 0.34, icon: 'flame' },
  [MagicElement.Poison]: { colors: SPARK_COLORS.poison, arc: 0.15, trail: 0.45, icon: 'poison' },
  [MagicElement.Ice]: { colors: SPARK_COLORS.ice, arc: 0.12, trail: 0.28, icon: 'ice' },
  [MagicElement.Earth]: { colors: SPARK_COLORS.earth, arc: 0.22, trail: 0.22, icon: 'earth' },
  [MagicElement.Wind]: { colors: SPARK_COLORS.wind, arc: 0.08, trail: 0.55, icon: 'wind' },
  [MagicElement.Thunder]: { colors: SPARK_COLORS.thunder, arc: 0.08, trail: 0.46, icon: 'enchant' },
});

export const MAGE_ORB_PALETTES = Object.freeze({
  [MagicElement.Fire]:    [0xfef08a, 0xf97316, 0xdc2626],
  [MagicElement.Poison]:  [0xd9f99d, 0x4ade80, 0x16a34a],
  [MagicElement.Ice]:     [0xe0f2fe, 0x38bdf8, 0x0284c7],
  [MagicElement.Earth]:   [0xfde68a, 0xd97706, 0x92400e],
  [MagicElement.Wind]:    [0x99f6e4, 0x14b8a6, 0x0f766e],
  [MagicElement.Thunder]: [0xddd6fe, 0xa78bfa, 0x6d28d9],
});

export function swapPop(arr, idx) {
  const last = arr.length - 1;
  if (idx !== last) {
    const tmp = arr[idx];
    arr[idx] = arr[last];
    arr[last] = tmp;
  }
  arr.length = last;
}

export function normalizeColor(c) {
  if (typeof c === 'number') return c;
  if (typeof c === 'string') return c;
  return 0xfbbf24;
}

export function normalizeColorHex(c) {
  if (typeof c === 'number') return c;
  if (typeof c === 'string') {
    try {
      return new THREE.Color(c).getHex();
    } catch {
      return 0xf97316;
    }
  }
  return 0xf97316;
}

export function cssColor(c) {
  if (typeof c === 'string' && c.length > 0) return c;
  if (typeof c === 'number') return `#${c.toString(16).padStart(6, '0')}`;
  return '#fef08a';
}

export function createAlphaInstancedMesh(baseGeo, maxCount, blending = THREE.NormalBlending) {
  const geo = baseGeo.clone();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aAlpha;\nvarying float vAlpha;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAlpha = aAlpha;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vAlpha;'
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a *= vAlpha;'
      );
  };
  const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
  const alphas = new Float32Array(maxCount);
  alphas.fill(1);
  const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAlpha', alphaAttr);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh._alphas = alphas;
  mesh._alphaAttr = alphaAttr;
  return mesh;
}

export function createSquareFrame(barGeo, mat, halfSize = 1) {
  const g = new THREE.Group();
  const len = halfSize * 2;
  const top = new THREE.Mesh(barGeo, mat);
  top.position.set(0, 0, -halfSize);
  top.scale.set(len, 1, 1);

  const bottom = new THREE.Mesh(barGeo, mat);
  bottom.position.set(0, 0, halfSize);
  bottom.scale.set(len, 1, 1);

  const left = new THREE.Mesh(barGeo, mat);
  left.position.set(-halfSize, 0, 0);
  left.rotation.y = Math.PI * 0.5;
  left.scale.set(len, 1, 1);

  const right = new THREE.Mesh(barGeo, mat);
  right.position.set(halfSize, 0, 0);
  right.rotation.y = Math.PI * 0.5;
  right.scale.set(len, 1, 1);

  g.add(top, bottom, left, right);
  return g;
}

export function flushInstanced(mesh, count, hasColor = false, hasAlpha = false) {
  mesh.count = count;
  if (count > 0) {
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
    if (hasColor && mesh.instanceColor) {
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, count * 3);
      mesh.instanceColor.needsUpdate = true;
    }
    if (hasAlpha && mesh._alphaAttr) {
      mesh._alphaAttr.clearUpdateRanges();
      mesh._alphaAttr.addUpdateRange(0, count);
      mesh._alphaAttr.needsUpdate = true;
    }
  }
}

export function allocParticleSlot(target, arr, maxLen, cursorKey) {
  if (arr.length < maxLen) {
    const slot = {};
    arr.push(slot);
    return slot;
  }
  const idx = target[cursorKey] % maxLen;
  target[cursorKey] = idx + 1;
  return arr[idx];
}

export function pushSquareBars(dummy, col, mesh, startIdx, cx, cy, cz, rx, ry, rz, sx, sy, sz, hex, alpha) {
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const lenX = sx * 2;
  const lenZ = sz * 2;
  let idx = startIdx;
  col.setHex(hex);
  // 4 bars: top(-z), bottom(+z), left(-x), right(+x) in local space, rotated by ry
  const defs = [
    [0, -sz, lenX, 0],
    [0, sz, lenX, 0],
    [-sx, 0, lenZ, Math.PI * 0.5],
    [sx, 0, lenZ, Math.PI * 0.5],
  ];
  for (let d = 0; d < 4; d++) {
    const lx = defs[d][0];
    const lz = defs[d][1];
    const barLen = defs[d][2];
    const barRotY = defs[d][3];
    if (rz === 0) {
      const wx = cx + lx * cosY + lz * sinY;
      const wz = cz - lx * sinY + lz * cosY;
      dummy.position.set(wx, cy, wz);
      dummy.rotation.set(rx, ry + barRotY, 0);
      dummy.scale.set(barLen, sy, 1);
    } else {
      dummy.position.set(cx, cy + lx, cz + lz);
      dummy.rotation.set(rx, ry + barRotY, rz);
      dummy.scale.set(barLen, sy, 1);
    }
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    mesh.setColorAt(idx, col);
    mesh._alphas[idx] = alpha;
    idx++;
  }
  return idx;
}

export function populateRightAngleBolt(segs, topX, topY, topZ, botX, botY, botZ, jitterX, jitterZ, thickness, glowSegs = null, jitterY = 0) {
  const count = segs.length;
  const steps = Math.floor(count / 2);
  let curX = topX;
  let curY = topY;
  let curZ = topZ;
  let idx = 0;

  for (let s = 0; s < steps; s++) {
    const nextT = (s + 1) / steps;
    const nextY = s === steps - 1 ? botY : topY + (botY - topY) * nextT + (Math.random() - 0.5) * jitterY;
    const targetX = s === steps - 1
      ? botX
      : topX + (botX - topX) * nextT + (Math.random() - 0.5) * jitterX;
    const targetZ = s === steps - 1
      ? botZ
      : topZ + (botZ - topZ) * nextT + (Math.random() - 0.5) * jitterZ;

    // Vertical voxel segment
    const vLen = Math.max(0.15, Math.abs(curY - nextY) + thickness * 0.5);
    const midY = (curY + nextY) * 0.5;
    const vSeg = segs[idx];
    vSeg.x = curX; vSeg.y = midY; vSeg.z = curZ;
    vSeg.sx = thickness; vSeg.sy = vLen; vSeg.sz = thickness;
    vSeg.visible = true;
    if (glowSegs) {
      const gSeg = glowSegs[idx];
      gSeg.x = curX; gSeg.y = midY; gSeg.z = curZ;
      gSeg.sx = thickness * 2.3; gSeg.sy = vLen + 0.1; gSeg.sz = thickness * 2.3;
      gSeg.visible = true;
    }
    idx++;

    // Horizontal right-angle voxel jog segment
    const dx = targetX - curX;
    const dz = targetZ - curZ;
    const hSeg = segs[idx];
    hSeg.x = curX + dx * 0.5; hSeg.y = nextY; hSeg.z = curZ + dz * 0.5;
    hSeg.sx = Math.max(thickness, Math.abs(dx) + thickness);
    hSeg.sy = thickness;
    hSeg.sz = Math.max(thickness, Math.abs(dz) + thickness);
    hSeg.visible = true;
    if (glowSegs) {
      const gSeg = glowSegs[idx];
      gSeg.x = curX + dx * 0.5; gSeg.y = nextY; gSeg.z = curZ + dz * 0.5;
      gSeg.sx = Math.max(thickness * 2.2, Math.abs(dx) + thickness * 2.2);
      gSeg.sy = thickness * 2.2;
      gSeg.sz = Math.max(thickness * 2.2, Math.abs(dz) + thickness * 2.2);
      gSeg.visible = true;
    }
    idx++;

    curX = targetX;
    curY = nextY;
    curZ = targetZ;
  }

  for (let i = idx; i < count; i++) {
    segs[i].visible = false;
    if (glowSegs) glowSegs[i].visible = false;
  }
}

export function initCorePools(vfx) {
  // Shared Minecraft voxel geometries (strictly BoxGeometry + PlaneGeometry for pixel decals)
  vfx._unitCubeGeo = new THREE.BoxGeometry(1, 1, 1);
  vfx._squareBarGeo = new THREE.BoxGeometry(1, 0.16, 0.16);
  vfx._thinBarGeo = new THREE.BoxGeometry(1, 0.08, 0.08);
  vfx._craterPlaneGeo = new THREE.PlaneGeometry(1, 1);

  // 1. Pooled instanced voxel debris & sim particles (strictly cubes)
  const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  vfx.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
  vfx.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.particleMesh.frustumCulled = false;
  vfx.group.add(vfx.particleMesh);
  vfx.localParticles = [];

  // 1b. Blocky pixel sparks, flames & End-purple breath cubes
  const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  vfx.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  vfx.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.sparkMesh.frustumCulled = false;
  vfx.group.add(vfx.sparkMesh);
  vfx.sparks = [];

  // 1c. Chunky Minecraft TNT explosion smoke & fire cubes
  const smokeGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  vfx.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
  vfx.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.smokeMesh.frustumCulled = false;
  vfx.group.add(vfx.smokeMesh);
  vfx.smokePuffs = [];

  // 3. Expanding square voxel ward / heal / buff frames (batched into 1 InstancedMesh)
  vfx._wardBarMesh = createAlphaInstancedMesh(vfx._squareBarGeo, MAX_WARD_RINGS * 4);
  vfx.group.add(vfx._wardBarMesh);
  vfx.wardRings = [];
  for (let i = 0; i < MAX_WARD_RINGS; i++) {
    vfx.wardRings.push({
      x: 0,
      y: 0,
      z: 0,
      color: 0x38bdf8,
      age: 0,
      duration: 0.72,
      maxRadius: 3.5,
      spin: 0,
      startAngle: 0,
      vertical: false,
      active: false,
    });
  }

  // 3b. Floating 16x16 pixel-art Minecraft potion / enchantment / flame / dragon breath sprites
  vfx.iconSprites = [];
  for (let i = 0; i < MAX_ICON_SPRITES; i++) {
    const mat = new THREE.SpriteMaterial({
      map: vfx._texEnchant,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    vfx.group.add(sprite);
    vfx.iconSprites.push({
      sprite,
      mat,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      duration: 1.0,
      baseScale: 0.75,
      phase: 0,
      active: false,
    });
  }

  vfx._localCursor = 0;
  vfx._sparkCursor = 0;
  vfx._smokeCursor = 0;
}

export function resetCorePools(vfx) {
  vfx.localParticles.length = 0;
  vfx.sparks.length = 0;
  vfx.smokePuffs.length = 0;
  for (const ward of vfx.wardRings) {
    ward.active = false;
  }
  vfx._wardBarMesh.count = 0;
  for (const icon of vfx.iconSprites) {
    icon.active = false;
    icon.sprite.visible = false;
  }
}

export function disposeCorePools(vfx) {
  vfx._unitCubeGeo.dispose();
  vfx._squareBarGeo.dispose();
  vfx._thinBarGeo.dispose();
  vfx._craterPlaneGeo.dispose();

  vfx.particleMesh.geometry.dispose();
  vfx.particleMesh.material.dispose();
  vfx.sparkMesh.geometry.dispose();
  vfx.sparkMesh.material.dispose();
  vfx.smokeMesh.geometry.dispose();
  vfx.smokeMesh.material.dispose();
  vfx._wardBarMesh.geometry.dispose();
  vfx._wardBarMesh.material.dispose();
  vfx.iconSprites.forEach((s) => {
    s.mat.dispose();
  });
}

export function spawnIconParticles(vfx, wx, wy, wz = 0, kind = 'enchant', count = 6, opts = {}) {
  const tex = kind === 'heal'
    ? vfx._texHeal
    : kind === 'flame'
      ? vfx._texFlame
      : kind === 'dragon'
        ? vfx._texDragonBreath
        : vfx._spellTextures[kind] || vfx._texEnchant;
  const tint = opts.colorHex ?? (kind === 'enchant' ? 0x38bdf8 : 0xffffff);
  const spread = opts.spread ?? 2.2;
  const baseScale = opts.scale ?? 0.72;

  const scaledCount = Math.max(1, Math.round(count * (vfx.qualityScale ?? 1.0)));
  for (let i = 0; i < scaledCount; i++) {
    const slot = vfx.iconSprites.find((s) => !s.active) || vfx.iconSprites[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = (opts.duration ?? 0.95) * (0.75 + Math.random() * 0.5);
    slot.x = wx + (Math.random() - 0.5) * spread;
    slot.y = wy + Math.random() * 0.8;
    slot.z = wz + (Math.random() - 0.5) * spread * 0.65;
    slot.vx = (Math.random() - 0.5) * (opts.vxSpread ?? 1.4);
    slot.vy = (opts.vyBase ?? 2.6) + Math.random() * 1.8;
    slot.vz = (Math.random() - 0.5) * (opts.vxSpread ?? 1.0);
    slot.baseScale = baseScale * (0.8 + Math.random() * 0.45);
    slot.phase = Math.random() * Math.PI * 2;
    if (slot.mat.map !== tex) {
      slot.mat.map = tex;
      slot.mat.needsUpdate = true;
    }
    slot.mat.color.setHex(tint);
    slot.mat.opacity = 1;
    slot.sprite.position.set(slot.x, slot.y, slot.z);
    slot.sprite.scale.setScalar(slot.baseScale);
    slot.sprite.visible = true;
  }
}

export function spawnWardRing(vfx, wx, wy, wz = 0, colorHex = 0x38bdf8, radius = 3.6, opts = {}) {
  const slot = vfx.wardRings.find((r) => !r.active) || vfx.wardRings[0];
  slot.active = true;
  slot.age = 0;
  slot.duration = opts.duration ?? 0.72;
  slot.maxRadius = radius;
  slot.spin = opts.spin ?? 0;
  slot.x = wx;
  slot.y = wy;
  slot.z = wz;
  slot.startAngle = opts.angle ?? 0;
  slot.vertical = !!opts.vertical;
  slot.color = colorHex;
}

export function spawnSparks(vfx, wx, wy, wz, colors, opts = {}) {
  const count = Math.max(1, Math.round((opts.count ?? 8) * vfx.qualityScale));
  const heading = opts.direction === undefined ? 0 : opts.direction >= 0 ? 0 : Math.PI;
  const spread = opts.spread ?? (opts.direction === undefined ? Math.PI * 2 : Math.PI * 0.9);
  for (let i = 0; i < count; i++) {
    if (vfx.sparks.length >= MAX_SPARKS) vfx.sparks.shift();
    const angle = heading + (Math.random() - 0.5) * spread;
    const speed = (opts.speed ?? 8) * (0.6 + Math.random() * 0.65);
    const life = (opts.life ?? 0.38) * (0.8 + Math.random() * 0.4);
    vfx.sparks.push({
      x: wx + (Math.random() - 0.5) * 0.24,
      y: wy + (Math.random() - 0.5) * 0.24,
      z: wz + (Math.random() - 0.5) * 0.24,
      vx: Math.cos(angle) * speed,
      vy: (opts.lift ?? 4.5) * (0.7 + Math.random() * 0.6),
      vz: Math.sin(angle) * speed * 0.75,
      life,
      maxLife: life,
      size: (opts.size ?? 0.8) * (0.7 + Math.random() * 0.6),
      stretch: (opts.stretch ?? 2.1) * (0.85 + Math.random() * 0.3),
      gravity: opts.gravity ?? 17,
      drag: opts.drag ?? 2.1,
      colorStart: colors[0],
      colorMid: colors[1],
      colorEnd: colors[2],
    });
  }
}

export function spawnChargeDust(vfx, wx, wy, wz, direction, charging) {
  const count = Math.max(1, Math.round((charging ? 5 : 3) * vfx.qualityScale));
  for (let i = 0; i < count; i++) {
    if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
    const life = 0.4 + Math.random() * 0.28;
    vfx.smokePuffs.push({
      x: wx - direction * (0.6 + Math.random() * 0.8),
      y: wy + 0.12,
      z: wz + (Math.random() - 0.5) * 1.1,
      vx: -direction * (charging ? 4.5 : 2) * (0.8 + Math.random() * 0.4),
      vy: 0.8 + Math.random() * 1.8,
      vz: (Math.random() - 0.5) * 2.2,
      life,
      maxLife: life,
      startSize: 0.22 + Math.random() * 0.2,
      endSize: 0.75 + Math.random() * 0.38,
      colorStart: 0xc4a484,
      colorEnd: 0x78716c,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 1.4,
    });
  }
}

export function spawnBurst(vfx, wx, wy, wz = 0, colorHex = 0xfbbf24, count = 10, speed = 8) {
  const scaledCount = Math.max(1, Math.round(count * (vfx.qualityScale ?? 1.0)));
  for (let i = 0; i < scaledCount; i++) {
    if (vfx.localParticles.length >= 480) vfx.localParticles.shift();
    const angle = Math.random() * Math.PI * 2;
    const elev = Math.random() * Math.PI * 0.75;
    const v = speed * (0.45 + Math.random() * 0.7);
    vfx.localParticles.push({
      x: wx,
      y: wy,
      z: wz,
      vx: Math.cos(angle) * Math.cos(elev) * v,
      vy: Math.sin(elev) * v + 2.5,
      vz: Math.sin(angle) * Math.cos(elev) * v * 0.6,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color: colorHex,
      size: 0.55 + Math.random() * 0.55,
    });
  }
}

export function updateCoreParticles(vfx, sim, dt, wind, getTerrainWorldY) {
  // 1. Update pooled voxel particles (sim.particles + local debris bursts)
  let pIdx = 0;
  const simParticles = sim.particles || [];
  for (let i = 0; i < simParticles.length && pIdx < MAX_PARTICLES; i++) {
    const p = simParticles[i];
    if (!p || !p.active || (p.ttl ?? 0) <= 0) continue;
    const wx = gameToWorldX(p.x ?? 200);
    const wy = gameToWorldY(p.y ?? 250);
    const wz = laneToWorldZ(p.laneOffset ?? 0);
    const ratio = Math.max(0.2, Math.min(1, p.ttl / 0.55));
    const sc = 0.85 * ratio;
    vfx._dummy.position.set(wx, wy, wz);
    vfx._dummy.rotation.set(vfx.time * 4 + i, vfx.time * 3, 0);
    vfx._dummy.scale.setScalar(sc);
    vfx._dummy.updateMatrix();
    vfx.particleMesh.setMatrixAt(pIdx, vfx._dummy.matrix);
    vfx._color.set(normalizeColor(p.color));
    vfx.particleMesh.setColorAt(pIdx, vfx._color);
    pIdx++;
  }

  for (let i = vfx.localParticles.length - 1; i >= 0; i--) {
    const lp = vfx.localParticles[i];
    lp.life -= dt;
    if (lp.life <= 0) {
      swapPop(vfx.localParticles, i);
      continue;
    }
    lp.vy -= 18 * dt;
    lp.x += lp.vx * dt;
    lp.y += lp.vy * dt;
    lp.z += lp.vz * dt;
    const groundY = getTerrainWorldY ? getTerrainWorldY(sim, lp.x, lp.z) : 0.1;
    if (lp.y < groundY) {
      lp.y = groundY;
      lp.vy *= -0.35;
      lp.vx *= 0.72;
      lp.vz *= 0.72;
    }
    if (pIdx < MAX_PARTICLES) {
      const sc = lp.size * Math.max(0.15, lp.life / lp.maxLife);
      vfx._dummy.position.set(lp.x, lp.y, lp.z);
      vfx._dummy.rotation.set(lp.life * 5, lp.life * 4, 0);
      vfx._dummy.scale.setScalar(sc);
      vfx._dummy.updateMatrix();
      vfx.particleMesh.setMatrixAt(pIdx, vfx._dummy.matrix);
      vfx._color.setHex(lp.color);
      vfx.particleMesh.setColorAt(pIdx, vfx._color);
      pIdx++;
    }
  }
  flushInstanced(vfx.particleMesh, pIdx, true);

  // 1b. Animate blocky pixel sparks, flames & End-purple breath cubes
  let sIdx = 0;
  for (let i = vfx.sparks.length - 1; i >= 0; i--) {
    const sp = vfx.sparks[i];
    sp.life -= dt;
    if (sp.life <= 0) {
      swapPop(vfx.sparks, i);
      continue;
    }
    const dragFactor = Math.max(0, 1 - sp.drag * dt);
    sp.vx *= dragFactor;
    sp.vz *= dragFactor;
    sp.vy = sp.vy * dragFactor - sp.gravity * dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.z += sp.vz * dt;
    const groundY = getTerrainWorldY ? getTerrainWorldY(sim, sp.x, sp.z) : 0.1;
    if (sp.y < groundY) {
      sp.y = groundY;
      sp.vy *= -0.35;
      sp.vx *= 0.72;
      sp.vz *= 0.72;
    }
    if (sIdx < MAX_SPARKS) {
      const p = 1 - sp.life / sp.maxLife;
      const sc = sp.size * Math.max(0.12, 1 - p * 0.8);
      vfx._dummy.position.set(sp.x, sp.y, sp.z);
      if (sp.stretch > 1.1) {
        vfx._velDir.set(sp.vx, sp.vy, sp.vz);
        if (vfx._velDir.lengthSq() > 0.0001) {
          vfx._velDir.normalize();
          vfx._quat.setFromUnitVectors(vfx._up, vfx._velDir);
          vfx._dummy.quaternion.copy(vfx._quat);
        } else {
          vfx._dummy.quaternion.identity();
        }
        vfx._dummy.scale.set(sc, sc * sp.stretch, sc);
      } else {
        vfx._dummy.rotation.set(0, sp.life * 3, 0);
        vfx._dummy.scale.setScalar(sc);
      }
      vfx._dummy.updateMatrix();
      vfx.sparkMesh.setMatrixAt(sIdx, vfx._dummy.matrix);
      if (p < 0.45) {
        vfx._color.setHex(sp.colorStart);
        vfx._tmpColor.setHex(sp.colorMid);
        vfx._color.lerp(vfx._tmpColor, p / 0.45);
      } else {
        vfx._color.setHex(sp.colorMid);
        vfx._tmpColor2.setHex(sp.colorEnd);
        vfx._color.lerp(vfx._tmpColor2, (p - 0.45) / 0.55);
      }
      vfx.sparkMesh.setColorAt(sIdx, vfx._color);
      sIdx++;
    }
  }
  flushInstanced(vfx.sparkMesh, sIdx, true);

  // 1c. Animate chunky Minecraft TNT smoke & fire cubes
  let mIdx = 0;
  for (let i = vfx.smokePuffs.length - 1; i >= 0; i--) {
    const sm = vfx.smokePuffs[i];
    sm.life -= dt;
    if (sm.life <= 0) {
      swapPop(vfx.smokePuffs, i);
      continue;
    }
    const p = 1 - sm.life / sm.maxLife;
    const damp = Math.max(0, 1 - 1.1 * dt);
    sm.vx *= damp;
    sm.vy *= Math.max(0, 1 - 0.65 * dt);
    sm.vz *= damp;
    sm.x += (sm.vx + wind * 0.65) * dt;
    sm.y += sm.vy * dt;
    sm.z += sm.vz * dt;
    sm.rot += sm.spin * dt;
    if (mIdx < MAX_SMOKE) {
      const taper = p > 0.72 ? Math.max(0.08, 1 - (p - 0.72) / 0.28) : 1;
      const sc = (sm.startSize + (sm.endSize - sm.startSize) * p) * taper;
      vfx._dummy.position.set(sm.x, sm.y, sm.z);
      vfx._dummy.rotation.set(sm.rot, sm.rot * 0.7, 0);
      vfx._dummy.scale.setScalar(sc);
      vfx._dummy.updateMatrix();
      vfx.smokeMesh.setMatrixAt(mIdx, vfx._dummy.matrix);
      vfx._color.setHex(sm.colorStart);
      vfx._tmpColor.setHex(sm.colorEnd);
      vfx._color.lerp(vfx._tmpColor, Math.min(1, p * 1.4));
      vfx.smokeMesh.setColorAt(mIdx, vfx._color);
      mIdx++;
    }
  }
  flushInstanced(vfx.smokeMesh, mIdx, true);
}

export function updateWardsAndIcons(vfx, dt) {
  // Animate expanding square voxel ward / heal frames (batched InstancedMesh)
  const wardMesh = vfx._wardBarMesh;
  let wbIdx = 0;
  for (let i = 0; i < vfx.wardRings.length; i++) {
    const w = vfx.wardRings[i];
    if (!w.active) continue;
    w.age += dt;
    if (w.age >= w.duration) {
      w.active = false;
      continue;
    }
    const p = w.age / w.duration;
    const expansion = 1 - (1 - p) ** 2;
    const sc = THREE.MathUtils.lerp(0.35, w.maxRadius, expansion);
    const ry = w.startAngle + p * w.spin;
    const rz = w.vertical ? Math.PI * 0.5 : 0;
    const alpha = (1 - p) ** 1.5 * 0.82;
    wbIdx = pushSquareBars(vfx._dummy, vfx._color, wardMesh, wbIdx, w.x, w.y, w.z, 0, ry, rz, sc, 1 - p * 0.75, sc, w.color, alpha);
  }
  flushInstanced(wardMesh, wbIdx, true, true);

  // Animate floating 16x16 pixel-art Minecraft potion / enchantment / flame / dragon breath sprites
  for (let i = 0; i < vfx.iconSprites.length; i++) {
    const sp = vfx.iconSprites[i];
    if (!sp.active) continue;
    sp.age += dt;
    if (sp.age >= sp.duration) {
      sp.active = false;
      sp.sprite.visible = false;
      continue;
    }
    const p = sp.age / sp.duration;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.z += sp.vz * dt;
    sp.sprite.position.set(
      sp.x + Math.sin(vfx.time * 6 + sp.phase) * 0.14,
      sp.y,
      sp.z
    );
    const sc = sp.baseScale * (p < 0.2 ? 0.6 + p * 2.0 : Math.max(0.2, 1.0 - (p - 0.2) * 0.7));
    sp.sprite.scale.setScalar(sc);
    sp.mat.opacity = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
  }
}
