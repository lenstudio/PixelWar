import * as THREE from 'three';
import {
  CASTLE_MAX_HP,
  Role,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  MAX_SMOKE,
  MAX_SPARKS,
  MAX_BLAST_LIGHTS,
  MAX_BLASTS,
  MAX_CRATERS,
  MAX_POPUPS,
  MAX_SOULS,
  THUNDER_SEGS,
  createAlphaInstancedMesh,
  flushInstanced,
  pushSquareBars,
  populateRightAngleBolt,
  cssColor,
  spawnIconParticles,
  spawnWardRing,
  spawnBurst,
} from './primitives.js';
import { getPopupTexture } from './textures.js';

export function initImpactPools(vfx) {
  // Track per-slot blast TTLs so pooled sim.blasts always trigger cleanly
  vfx._prevBlastTtls = new Float32Array(16);
  vfx._lastThunderFlash = [0, 0];
  vfx._lastLightningTimer = 0;

  // 2. Layered expanding Minecraft TNT / Blast voxel cube pool (batched into 2 InstancedMeshes)
  vfx._blastCubeMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_BLASTS * 4);
  vfx._blastBarMesh = createAlphaInstancedMesh(vfx._squareBarGeo, MAX_BLASTS * 8);
  vfx.group.add(vfx._blastCubeMesh, vfx._blastBarMesh);
  vfx.blasts = [];
  for (let i = 0; i < MAX_BLASTS; i++) {
    vfx.blasts.push({
      x: 0,
      y: 0,
      z: 0,
      colFlash: 0xffffff,
      colCore: 0xfde047,
      colOuter: 0xf97316,
      colPlume: 0x52525b,
      colRing: 0xfef08a,
      colRing2: 0xf97316,
      age: 0,
      duration: 0.72,
      maxRadius: 4,
      baseColor: 0xf97316,
      isElectric: false,
      isDragon: false,
      active: false,
    });
  }

  // 2b. Pooled dynamic point lights for bright explosion flashes (dynamically toggled by qualityScale)
  vfx.blastLights = [];
  vfx._activeLightCap = MAX_BLAST_LIGHTS;
  for (let i = 0; i < MAX_BLAST_LIGHTS; i++) {
    const light = new THREE.PointLight(0xffaa33, 0, 32, 1.5);
    vfx.group.add(light);
    vfx.blastLights.push({ light, age: 0, duration: 0.38, peakIntensity: 50, active: false });
  }

  // 2c. Blocky pixelated crater decals + batched voxel rubble overlays on terrain
  vfx._craterRubbleMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_CRATERS * 4);
  vfx.group.add(vfx._craterRubbleMesh);
  vfx.craters = [];
  for (let i = 0; i < MAX_CRATERS; i++) {
    const decalMat = new THREE.MeshBasicMaterial({
      map: vfx._texCrater,
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const decal = new THREE.Mesh(vfx._craterPlaneGeo, decalMat);
    decal.rotation.x = -Math.PI * 0.5;
    decal.visible = false;
    vfx.group.add(decal);

    const rubble = [];
    for (let r = 0; r < 4; r++) {
      rubble.push({ dx: 0, dy: 0, dz: 0, sx: 0.3, sy: 0.2, sz: 0.3, ry: 0, color: 0x57534e });
    }
    vfx.craters.push({
      x: 0,
      y: 0,
      z: 0,
      decal,
      decalMat,
      rubble,
      age: 0,
      duration: 14.0,
      active: false,
    });
  }

  // 6. Sky-to-ground right-angle voxel thunderbolts (pool of 4, batched into 1 InstancedMesh)
  vfx._thunderCubeMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, 4 * (THUNDER_SEGS * 2 + 1));
  vfx.group.add(vfx._thunderCubeMesh);
  vfx.thunderPool = [];
  for (let i = 0; i < 4; i++) {
    const coreSegs = [];
    const glowSegs = [];
    for (let s = 0; s < THUNDER_SEGS; s++) {
      coreSegs.push({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1, visible: false });
      glowSegs.push({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1, visible: false });
    }
    vfx.thunderPool.push({
      x: 0,
      z: 0,
      coreSegs,
      glowSegs,
      coreColor: 0xe0f2fe,
      glowColor: 0x38bdf8,
      flashColor: 0xe0f2fe,
      strikeY: 0,
      life: 0,
      maxLife: 0.38,
    });
  }

  // 9. Floating pixel-style damage / headshot popup billboard sprites with shared CanvasTexture cache
  vfx.popupPool = [];
  vfx._popupTexCache = new Map();
  vfx.combatNumbers = [];
  for (let i = 0; i < MAX_POPUPS; i++) {
    const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    sprite.renderOrder = 20;
    vfx.group.add(sprite);
    vfx.popupPool.push({ sprite, mat, lastKey: '' });
  }
  document.fonts?.ready.then(() => {
    for (const tex of vfx._popupTexCache.values()) tex.dispose();
    vfx._popupTexCache.clear();
    for (const slot of vfx.popupPool) slot.lastKey = '';
  }).catch(() => {});

  // 10. Rising blocky Minecraft voxel ghost/angel souls (batched into 3 InstancedMeshes)
  vfx._soulCubeMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_SOULS * 13);
  vfx._soulBarMesh = createAlphaInstancedMesh(vfx._thinBarGeo, MAX_SOULS * 4);
  vfx._soulBeamMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_SOULS, THREE.AdditiveBlending);
  vfx.group.add(vfx._soulCubeMesh, vfx._soulBarMesh, vfx._soulBeamMesh);
  vfx.souls = [];
  for (let i = 0; i < MAX_SOULS; i++) {
    vfx.souls.push({
      bodyColor: 0xe0f7ff,
      innerColor: 0x7dd3fc,
      age: 0,
      duration: 2.25,
      active: false,
      baseX: 0,
      baseY: 0,
      baseZ: 0,
      baseScale: 1.0,
      phase: 0,
    });
  }

  vfx._crumbleSmokeAccum = 0;
  vfx._collapseWaves = [];
}

export function resetImpactPools(vfx) {
  vfx.combatNumbers.length = 0;
  vfx._collapseWaves.length = 0;
  vfx._prevBlastTtls.fill(0);
  vfx._lastThunderFlash.fill(0);
  vfx._lastLightningTimer = 0;
  for (const blast of vfx.blasts) {
    blast.active = false;
  }
  vfx._blastCubeMesh.count = 0;
  vfx._blastBarMesh.count = 0;
  for (const light of vfx.blastLights) {
    light.active = false;
    light.light.intensity = 0;
  }
  for (const crater of vfx.craters) {
    crater.active = false;
    crater.decal.visible = false;
  }
  vfx._craterRubbleMesh.count = 0;
  for (const soul of vfx.souls) {
    soul.active = false;
  }
  vfx._soulCubeMesh.count = 0;
  vfx._soulBarMesh.count = 0;
  vfx._soulBeamMesh.count = 0;
  for (const thunder of vfx.thunderPool) {
    thunder.life = 0;
  }
  vfx._thunderCubeMesh.count = 0;
}

export function disposeImpactPools(vfx) {
  vfx._blastCubeMesh.geometry.dispose();
  vfx._blastCubeMesh.material.dispose();
  vfx._blastBarMesh.geometry.dispose();
  vfx._blastBarMesh.material.dispose();
  vfx._craterRubbleMesh.geometry.dispose();
  vfx._craterRubbleMesh.material.dispose();
  vfx.craters.forEach((c) => {
    c.decalMat.dispose();
  });
  vfx._soulCubeMesh.geometry.dispose();
  vfx._soulCubeMesh.material.dispose();
  vfx._soulBarMesh.geometry.dispose();
  vfx._soulBarMesh.material.dispose();
  vfx._soulBeamMesh.geometry.dispose();
  vfx._soulBeamMesh.material.dispose();
  vfx._thunderCubeMesh.geometry.dispose();
  vfx._thunderCubeMesh.material.dispose();
  for (const tex of vfx._popupTexCache.values()) tex.dispose();
  vfx._popupTexCache.clear();
  vfx.popupPool.forEach((p) => {
    p.mat.dispose();
  });
}

export function syncBlastLightCap(vfx) {
  const cap = vfx.qualityScale < 0.5 ? 0 : vfx.qualityScale < 0.85 ? 1 : MAX_BLAST_LIGHTS;
  if (cap === vfx._activeLightCap) return cap;
  vfx._activeLightCap = cap;
  for (let i = 0; i < vfx.blastLights.length; i++) {
    const entry = vfx.blastLights[i];
    if (i < cap) {
      if (!entry.light.parent) vfx.group.add(entry.light);
    } else {
      entry.active = false;
      entry.light.intensity = 0;
      if (entry.light.parent) vfx.group.remove(entry.light);
    }
  }
  return cap;
}

export function spawnCrater(vfx, wx, wy, wz = 0, radius = 3.2, isDragon = false) {
  const slot = vfx.craters.find((c) => !c.active) || vfx.craters[0];
  slot.active = true;
  slot.age = 0;
  slot.duration = 14.0;
  slot.x = wx;
  slot.y = wy;
  slot.z = wz;

  const size = Math.max(2.2, Math.min(7.5, radius * 1.35));
  slot.decal.position.set(wx, wy + 0.08, wz);
  slot.decal.scale.set(size, size * 0.72, 1);
  slot.decal.visible = true;
  slot.decalMat.color.setHex(isDragon ? 0x581c87 : 0xffffff);
  slot.decalMat.opacity = 0.9;

  const rubblePalette = isDragon
    ? [0x2e1065, 0x581c87, 0x1e1b4b, 0x3b0764]
    : [0x57534e, 0x44403c, 0x292524, 0x6b6b6b];
  for (let r = 0; r < slot.rubble.length; r++) {
    const ang = (r / slot.rubble.length) * Math.PI * 2 + Math.random() * 0.7;
    const dist = size * (0.28 + Math.random() * 0.22);
    const sx = 0.28 + Math.random() * 0.28;
    const sy = 0.18 + Math.random() * 0.22;
    const sz = 0.28 + Math.random() * 0.28;
    const rb = slot.rubble[r];
    rb.dx = Math.cos(ang) * dist;
    rb.dy = sy * 0.5;
    rb.dz = Math.sin(ang) * dist * 0.7;
    rb.sx = sx;
    rb.sy = sy;
    rb.sz = sz;
    rb.ry = Math.floor(Math.random() * 4) * (Math.PI * 0.5);
    rb.color = rubblePalette[r % rubblePalette.length];
  }
}

export function spawnSoulWisp(vfx, wx, wy, wz = 0, side = 0, opts = {}) {
  let slot = vfx.souls.find((s) => !s.active);
  if (!slot) {
    slot = vfx.souls[0];
    let oldestRatio = -1;
    for (let i = 0; i < vfx.souls.length; i++) {
      const s = vfx.souls[i];
      const ratio = s.duration > 0 ? s.age / s.duration : 1;
      if (ratio > oldestRatio) {
        oldestRatio = ratio;
        slot = s;
      }
    }
  }
  slot.active = true;
  slot.age = 0;
  slot.duration = 2.25;
  slot.baseX = wx;
  slot.baseY = wy;
  slot.baseZ = wz;
  slot.baseScale = opts.isTroll
    ? 1.65
    : opts.role === Role.Cavalry || opts.role === Role.DragonRider
      ? 1.15
      : 1.0;
  slot.phase = Math.random() * Math.PI * 2;
  slot.bodyColor = side === 0 ? 0xe0f7ff : 0xffe8ee;
  slot.innerColor = side === 0 ? 0x38bdf8 : 0xfb7185;
  spawnBurst(vfx, wx, Math.max(0.5, wy - 0.3), wz, side === 0 ? 0xbae6fd : 0xfecdd3, 6, 4.2);
}

export function spawnExplosionParticles(vfx, wx, wy, wz = 0, radius = 3.8, colorHex = 0xf97316, opts = {}) {
  const scale = Math.max(0.75, Math.min(2.2, radius / 3.2));
  const density = vfx.qualityScale;
  const isElectric = !!opts.isElectric;
  const isBoulder = !!opts.isBoulder;
  const isDragon = !!opts.isDragon;

  // Pixel spark / flame / End-breath cubes
  const sparkCount = Math.round(22 * scale * density);
  for (let i = 0; i < sparkCount; i++) {
    if (vfx.sparks.length >= MAX_SPARKS) vfx.sparks.shift();
    const angle = Math.random() * Math.PI * 2;
    const elev = Math.random() * Math.PI * 0.65;
    const speed = (9 + Math.random() * 14) * Math.sqrt(scale);
    const life = 0.35 + Math.random() * 0.5;
    vfx.sparks.push({
      x: wx,
      y: wy + 0.25,
      z: wz,
      vx: Math.cos(angle) * Math.cos(elev) * speed,
      vy: Math.sin(elev) * speed + 3.5,
      vz: Math.sin(angle) * Math.cos(elev) * speed * 0.65,
      life,
      maxLife: life,
      size: 0.75 + Math.random() * 0.75,
      stretch: 1.35 + Math.random() * 0.85,
      gravity: isDragon ? 7 : 22,
      drag: 1.8,
      colorStart: isDragon ? 0xf5d0fe : isElectric ? 0xe0f2fe : 0xfffbeb,
      colorMid: isDragon ? 0xd946ef : isElectric ? 0x38bdf8 : 0xfde047,
      colorEnd: isDragon ? 0x7e22ce : isElectric ? colorHex : 0xdc2626,
    });
  }

  // Rising pixelated flame / End-purple Dragon's Breath voxel cubes
  const emberCount = Math.round((isDragon ? 20 : 12) * scale * density);
  for (let i = 0; i < emberCount; i++) {
    if (vfx.sparks.length >= MAX_SPARKS) vfx.sparks.shift();
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.5 + Math.random() * 4.8;
    const life = 0.75 + Math.random() * 0.7;
    vfx.sparks.push({
      x: wx + (Math.random() - 0.5) * radius * 0.45,
      y: wy + 0.35 + Math.random() * 0.4,
      z: wz + (Math.random() - 0.5) * radius * 0.3,
      vx: Math.cos(angle) * speed,
      vy: 2.8 + Math.random() * 5.2,
      vz: Math.sin(angle) * speed * 0.6,
      life,
      maxLife: life,
      size: 0.65 + Math.random() * 0.55,
      stretch: 1.0,
      gravity: isDragon ? 1.5 : 3.2,
      drag: 1.2,
      colorStart: isDragon ? 0xf0abfc : isElectric ? 0xe0f2fe : 0xfef08a,
      colorMid: isDragon ? 0xd946ef : colorHex,
      colorEnd: isDragon ? 0x581c87 : isElectric ? 0x38bdf8 : 0x991b1b,
    });
  }

  // Layered Minecraft TNT explosion smoke & fire cubes (white -> light gray -> dark gray)
  const smokeCount = Math.round(12 * scale * density);
  for (let i = 0; i < smokeCount; i++) {
    if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
    const life = 0.8 + Math.random() * 0.75;
    const isFireCube = !isElectric && !isDragon && i % 3 === 0;
    vfx.smokePuffs.push({
      x: wx + (Math.random() - 0.5) * radius * 0.6,
      y: wy + 0.35 + Math.random() * 0.6,
      z: wz + (Math.random() - 0.5) * radius * 0.45,
      vx: (Math.random() - 0.5) * 4.5 * scale,
      vy: 2.6 + Math.random() * 5.2 * scale,
      vz: (Math.random() - 0.5) * 3.2 * scale,
      life,
      maxLife: life,
      startSize: (0.6 + Math.random() * 0.55) * scale,
      endSize: (1.25 + Math.random() * 0.95) * scale,
      colorStart: isDragon
        ? 0xd946ef
        : isElectric
          ? 0xe0f2fe
          : isFireCube
            ? 0xfde047
            : 0xf8fafc,
      colorEnd: isDragon
        ? 0x4c1d95
        : isElectric
          ? 0x38bdf8
          : isFireCube
            ? 0xf97316
            : 0x3f3f46,
      rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
      spin: (Math.random() - 0.5) * 2.2,
    });
  }

  // Flying Minecraft debris voxel blocks (dirt, cobblestone, oak wood, stone)
  const debrisPalette = isDragon
    ? [0x2e1065, 0x581c87, 0x3f3f46, 0xa855f7]
    : [0x866043, 0x6b6b6b, 0x7d7d7d, 0x6b5130];
  const debrisCount = Math.round((isBoulder ? 20 : 12) * scale * density);
  for (let i = 0; i < debrisCount; i++) {
    if (vfx.localParticles.length >= 480) vfx.localParticles.shift();
    const angle = Math.random() * Math.PI * 2;
    const horiz = (2.8 + Math.random() * 7.8) * Math.sqrt(scale);
    const life = 0.55 + Math.random() * 0.6;
    vfx.localParticles.push({
      x: wx + (Math.random() - 0.5) * 0.65,
      y: wy + 0.3,
      z: wz + (Math.random() - 0.5) * 0.65,
      vx: Math.cos(angle) * horiz,
      vy: 6.5 + Math.random() * 11 * Math.sqrt(scale),
      vz: Math.sin(angle) * horiz * 0.7,
      life,
      maxLife: life,
      color: debrisPalette[i % debrisPalette.length],
      size: 0.7 + Math.random() * 0.75,
    });
  }

  if (isDragon) {
    spawnIconParticles(vfx, wx, wy + 0.6, wz, 'dragon', Math.round(6 * scale), {
      spread: radius * 0.9,
      scale: 0.85,
      vyBase: 2.2,
    });
  } else if (!isElectric) {
    spawnIconParticles(vfx, wx, wy + 0.5, wz, 'flame', Math.round(4 * scale), {
      spread: radius * 0.7,
      scale: 0.75,
      vyBase: 2.6,
    });
  }
}

export function spawnExplosion(vfx, wx, wy, wz = 0, radius = 3.8, colorHex = 0xf97316, opts = {}) {
  const slot = vfx.blasts.find((b) => !b.active) || vfx.blasts[0];
  const isElectric = !!opts.isElectric;
  const isDragon = !!opts.isDragon;
  const mainColor = isDragon ? 0xd946ef : colorHex;

  slot.active = true;
  slot.age = 0;
  slot.duration = 0.68 + Math.min(0.28, radius * 0.04);
  slot.maxRadius = radius;
  slot.baseColor = mainColor;
  slot.isElectric = isElectric;
  slot.isDragon = isDragon;
  slot.x = wx;
  slot.y = wy;
  slot.z = wz;

  slot.colFlash = isDragon ? 0xf5d0fe : isElectric ? 0xe0f2fe : 0xffffff;
  slot.colCore = isDragon ? 0xd946ef : isElectric ? 0x7dd3fc : 0xfde047;
  slot.colOuter = isDragon ? 0xa855f7 : isElectric ? 0x38bdf8 : mainColor;
  slot.colPlume = isDragon ? 0x581c87 : isElectric ? 0x94a3b8 : 0x52525b;
  slot.colRing = isDragon ? 0xf0abfc : isElectric ? 0xe0f2fe : 0xfef08a;
  slot.colRing2 = isDragon ? 0xa855f7 : mainColor;

  const lightCap = syncBlastLightCap(vfx);
  if (lightCap > 0) {
    let lSlot = vfx.blastLights[0];
    for (let i = 0; i < lightCap; i++) {
      if (!vfx.blastLights[i].active) {
        lSlot = vfx.blastLights[i];
        break;
      }
    }
    lSlot.active = true;
    lSlot.age = 0;
    lSlot.duration = 0.32;
    lSlot.peakIntensity = Math.min(55, 20 + radius * 6);
    lSlot.light.color.setHex(mainColor);
    lSlot.light.position.set(wx, wy + 1.5, wz);
    lSlot.light.intensity = lSlot.peakIntensity;
  }

  spawnExplosionParticles(vfx, wx, wy, wz, radius, mainColor, opts);
}

export function spawnThunderbolt(vfx, wx, wy = 0, wz = 0, colorHex = 0x38bdf8, compact = false) {
  const slot = vfx.thunderPool.find((t) => t.life <= 0) || vfx.thunderPool[0];
  slot.x = wx;
  slot.z = wz;
  slot.life = slot.maxLife;
  slot.strikeY = wy;
  slot.coreColor = 0xe0f2fe;
  slot.glowColor = colorHex;
  slot.flashColor = 0xe0f2fe;

  populateRightAngleBolt(
    slot.coreSegs,
    0,
    compact ? wy + 13 : 58,
    0,
    0,
    wy,
    0,
    compact ? 2.8 : 5.0,
    compact ? 1.6 : 2.4,
    0.34,
    slot.glowSegs
  );

  if (!compact) spawnExplosion(vfx, wx, wy + 0.6, wz, 5.2, colorHex, { isElectric: true });
  spawnWardRing(vfx, wx, wy + 0.35, wz, colorHex, compact ? 3.2 : 6.2);
  spawnIconParticles(vfx, wx, wy + 1.2, wz, 'enchant', 6, {
    colorHex: 0xe0f2fe,
    spread: 3.2,
    scale: 0.85,
  });
}

export function spawnCastleCollapseWave(vfx, wx, groundY, wz, side = 0, scale = 1.0) {
  const teamWool = side === 0 ? 0x2b6cb0 : 0xc53030;
  const masonryPalette = [0x7a7a7a, 0x5c5c5c, 0x3f3f3f, 0xa88450, 0x6b6b6b, teamWool];
  const debrisCount = Math.round(22 * scale);

  for (let i = 0; i < debrisCount; i++) {
    if (vfx.localParticles.length >= 480) vfx.localParticles.shift();
    const angle = Math.random() * Math.PI * 2;
    const horiz = (2.2 + Math.random() * 8.5) * Math.sqrt(scale);
    const life = 0.85 + Math.random() * 0.75;
    vfx.localParticles.push({
      x: wx + (Math.random() - 0.5) * 6.0,
      y: groundY + 1.0 + Math.random() * 5.2,
      z: wz + (Math.random() - 0.5) * 4.8,
      vx: Math.cos(angle) * horiz,
      vy: (6.5 + Math.random() * 11.5) * Math.sqrt(scale),
      vz: Math.sin(angle) * horiz * 0.85,
      life,
      maxLife: life,
      color: masonryPalette[i % masonryPalette.length],
      size: 0.85 + Math.random() * 0.95,
    });
  }

  // Thick rising Minecraft voxel dust & smoke clouds
  const smokeCount = Math.round(12 * scale);
  for (let i = 0; i < smokeCount; i++) {
    if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
    const life = 1.05 + Math.random() * 0.85;
    const isDust = i % 3 !== 0;
    vfx.smokePuffs.push({
      x: wx + (Math.random() - 0.5) * 6.2,
      y: groundY + 0.8 + Math.random() * 3.8,
      z: wz + (Math.random() - 0.5) * 4.4,
      vx: (Math.random() - 0.5) * 3.6 * scale,
      vy: 2.4 + Math.random() * 4.8 * scale,
      vz: (Math.random() - 0.5) * 2.8 * scale,
      life,
      maxLife: life,
      startSize: (0.85 + Math.random() * 0.65) * scale,
      endSize: (2.1 + Math.random() * 1.4) * scale,
      colorStart: isDust ? 0xe5e7eb : 0x71717a,
      colorEnd: isDust ? 0x52525b : 0x27272a,
      rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
      spin: (Math.random() - 0.5) * 1.8,
    });
  }

  // Expanding square voxel shockwave frames
  spawnWardRing(vfx, wx, groundY + 0.35, wz, 0xd4d4d8, 6.8 * scale);
  if (scale >= 0.9) {
    spawnWardRing(vfx, wx, groundY + 0.65, wz, 0xf97316, 5.2 * scale);
  }
}

export function spawnCastleHit(vfx, wx, wy, wz = 0, payload = {}, groundY = null) {
  const side = payload.side ?? 0;
  const damage = Math.max(4, payload.damage ?? 12);
  const hp = payload.hp ?? 100;
  const destroyed = !!payload.destroyed || hp <= 0;
  const gY = groundY ?? Math.max(0.2, wy - 2.2);

  // Spray fragments outward from the front wall face toward the battlefield
  const outDir = side === 0 ? 1 : -1;
  const hitX = wx + outDir * 1.6;
  const hitY = Math.max(gY + 1.2, wy);
  const intensity = Math.max(0.75, Math.min(2.6, damage / 14));
  const teamWool = side === 0 ? 0x2b6cb0 : 0xc53030;
  const masonryPalette = [0x7a7a7a, 0x5c5c5c, 0x3f3f3f, 0xa88450, 0x7a7a7a, 0x5c5c5c, teamWool];

  // 1. Tumbling voxel masonry fragments bursting off the wall
  const fragCount = Math.round(12 * intensity);
  for (let i = 0; i < fragCount; i++) {
    if (vfx.localParticles.length >= 480) vfx.localParticles.shift();
    const life = 0.6 + Math.random() * 0.65;
    const spreadX = (Math.random() - 0.25) * 8.5 * Math.sqrt(intensity);
    const speedOut = (3.2 + Math.random() * 7.8) * Math.sqrt(intensity);
    vfx.localParticles.push({
      x: hitX + (Math.random() - 0.5) * 2.2,
      y: hitY + (Math.random() - 0.5) * 2.6,
      z: wz + (Math.random() - 0.5) * 3.4,
      vx: outDir * speedOut + spreadX * 0.45,
      vy: (4.8 + Math.random() * 8.8) * Math.sqrt(intensity),
      vz: (Math.random() - 0.5) * 9.5 * Math.sqrt(intensity),
      life,
      maxLife: life,
      color: masonryPalette[i % masonryPalette.length],
      size: 0.72 + Math.random() * 0.8,
    });
  }

  // 2. Crisp blocky gray/white masonry dust & smoke cubes
  const dustCount = Math.round(5 * intensity);
  for (let i = 0; i < dustCount; i++) {
    if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
    const life = 0.65 + Math.random() * 0.6;
    vfx.smokePuffs.push({
      x: hitX + (Math.random() - 0.5) * 2.6,
      y: hitY + (Math.random() - 0.4) * 2.2,
      z: wz + (Math.random() - 0.5) * 3.2,
      vx: outDir * (1.2 + Math.random() * 2.6),
      vy: 1.8 + Math.random() * 3.4,
      vz: (Math.random() - 0.5) * 2.4,
      life,
      maxLife: life,
      startSize: (0.48 + Math.random() * 0.4) * Math.sqrt(intensity),
      endSize: (1.25 + Math.random() * 0.85) * Math.sqrt(intensity),
      colorStart: i % 2 === 0 ? 0xf3f4f6 : 0xd4d4d8,
      colorEnd: 0x52525b,
      rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
      spin: (Math.random() - 0.5) * 2.0,
    });
  }

  // 3. Fast stone-chip impact sparks
  const chipCount = Math.round(6 * intensity);
  for (let i = 0; i < chipCount; i++) {
    if (vfx.sparks.length >= MAX_SPARKS) vfx.sparks.shift();
    const life = 0.25 + Math.random() * 0.3;
    vfx.sparks.push({
      x: hitX + (Math.random() - 0.5) * 1.4,
      y: hitY + (Math.random() - 0.5) * 1.8,
      z: wz + (Math.random() - 0.5) * 2.2,
      vx: outDir * (6 + Math.random() * 10) + (Math.random() - 0.5) * 4,
      vy: 3.5 + Math.random() * 7.5,
      vz: (Math.random() - 0.5) * 8,
      life,
      maxLife: life,
      size: 0.65 + Math.random() * 0.45,
      stretch: 1.25,
      gravity: 22,
      drag: 1.6,
      colorStart: 0xfef08a,
      colorMid: 0xd4d4d8,
      colorEnd: 0x52525b,
    });
  }

  if (damage >= 20 && !destroyed) {
    spawnWardRing(vfx, hitX, gY + 0.4, wz, 0xd4d4d8, 3.6 + intensity * 0.9);
  }

  // 4. Dramatic staggered structural collapse wave on castle destruction
  if (destroyed) {
    spawnCastleCollapseWave(vfx, wx, gY, wz, side, 1.35);
    spawnCrater(vfx, wx, gY, wz, 5.2, false);
    const delays = [0.18, 0.42, 0.72, 1.05];
    const scales = [1.15, 0.95, 0.8, 0.65];
    for (let w = 0; w < delays.length; w++) {
      vfx._collapseWaves.push({
        delay: delays[w],
        wx: wx + (Math.random() - 0.5) * 2.4,
        groundY: gY,
        wz: wz + (Math.random() - 0.5) * 1.8,
        side,
        scale: scales[w],
      });
    }
  }
}

export function updateBlastsAndCraters(vfx, sim, dt, getTerrainWorldY) {
  // 2. Track sim.blasts TTLs (events already emitted by _spawnBlast in simulation.js)
  if (Array.isArray(sim.blasts)) {
    for (let i = 0; i < sim.blasts.length && i < vfx._prevBlastTtls.length; i++) {
      vfx._prevBlastTtls[i] = sim.blasts[i]?.ttl ?? 0;
    }
  }

  const dummy = vfx._dummy;
  const col = vfx._color;
  const blastCubes = vfx._blastCubeMesh;
  const blastBars = vfx._blastBarMesh;
  let bcIdx = 0;
  let bbIdx = 0;
  const pushBlastCube = (x, y, z, ry, sx, sy, sz, hex, alpha) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    blastCubes.setMatrixAt(bcIdx, dummy.matrix);
    col.setHex(hex);
    blastCubes.setColorAt(bcIdx, col);
    blastCubes._alphas[bcIdx] = alpha;
    bcIdx++;
  };

  for (let i = 0; i < vfx.blasts.length; i++) {
    const b = vfx.blasts[i];
    if (!b.active) continue;
    b.age += dt;
    if (b.age >= b.duration) {
      b.active = false;
      continue;
    }
    const p = b.age / b.duration;
    const ease = 1 - Math.pow(1 - p, 3);
    if (p < 0.32) {
      const fp = p / 0.32;
      const fs = Math.max(0.2, b.maxRadius * 1.15 * Math.min(1, fp * 2.4));
      pushBlastCube(b.x, b.y, b.z, 0, fs, fs, fs, b.colFlash, Math.pow(1 - fp, 2));
    }

    const cs = Math.max(0.2, b.maxRadius * 1.05 * ease);
    pushBlastCube(b.x, b.y + b.maxRadius * 0.25 * p, b.z, Math.PI * 0.25, cs, cs, cs, b.colCore, Math.pow(1 - p, 1.45) * 0.92);

    const os = Math.max(0.2, b.maxRadius * 1.42 * ease);
    pushBlastCube(b.x, b.y + b.maxRadius * 0.32 * p, b.z, 0, os, os, os, b.colOuter, Math.pow(1 - p, 1.15) * 0.75);

    const pw = Math.max(0.2, b.maxRadius * 0.68 * ease);
    const ph = Math.max(0.2, b.maxRadius * 1.35 * ease);
    pushBlastCube(b.x, b.y + b.maxRadius * 0.65 * ease, b.z, 0, pw, ph, pw, b.colPlume, Math.pow(1 - p, 1.3) * 0.72);

    const r1 = Math.max(0.2, b.maxRadius * 1.45 * ease);
    bbIdx = pushSquareBars(dummy, col, blastBars, bbIdx, b.x, b.y, b.z, 0, 0, 0, r1, 1, r1, b.colRing, (1 - p) * 0.9);

    const r2 = Math.max(0.2, b.maxRadius * 1.18 * ease);
    bbIdx = pushSquareBars(dummy, col, blastBars, bbIdx, b.x, b.y, b.z, 0, Math.PI * 0.25, 0, r2, 1, r2, b.colRing2, Math.pow(1 - p, 1.2) * 0.75);
  }
  flushInstanced(blastCubes, bcIdx, true, true);
  flushInstanced(blastBars, bbIdx, true, true);

  // Animate dynamic explosion point lights
  const lightCap = syncBlastLightCap(vfx);
  for (let i = 0; i < lightCap; i++) {
    const l = vfx.blastLights[i];
    if (!l.active) continue;
    l.age += dt;
    if (l.age >= l.duration) {
      l.active = false;
      l.light.intensity = 0;
      continue;
    }
    const p = l.age / l.duration;
    l.light.intensity = l.peakIntensity * Math.pow(1 - p, 2);
  }

  // Animate blocky craters + batched rubble cubes
  const rubbleMesh = vfx._craterRubbleMesh;
  let crIdx = 0;
  for (let i = 0; i < vfx.craters.length; i++) {
    const c = vfx.craters[i];
    if (!c.active) continue;
    c.age += dt;
    if (c.age >= c.duration) {
      c.active = false;
      c.decal.visible = false;
      continue;
    }
    const remain = c.duration - c.age;
    const fade = remain < 2.5 ? Math.max(0, remain / 2.5) : 1;
    if (remain < 2.5) {
      c.decalMat.opacity = 0.9 * fade;
    }
    if (getTerrainWorldY) {
      const gy = getTerrainWorldY(sim, c.x, c.z);
      c.y = gy;
      c.decal.position.y = gy + 0.08;
    }
    const rAlpha = 0.95 * fade;
    for (let r = 0; r < c.rubble.length; r++) {
      const rb = c.rubble[r];
      dummy.position.set(c.x + rb.dx, c.y + rb.dy, c.z + rb.dz);
      dummy.rotation.set(0, rb.ry, 0);
      dummy.scale.set(rb.sx, rb.sy, rb.sz);
      dummy.updateMatrix();
      rubbleMesh.setMatrixAt(crIdx, dummy.matrix);
      col.setHex(rb.color);
      rubbleMesh.setColorAt(crIdx, col);
      rubbleMesh._alphas[crIdx] = rAlpha;
      crIdx++;
    }
  }
  flushInstanced(rubbleMesh, crIdx, true, true);
}

export function updateCastleCollapse(vfx, sim, dt, getTerrainWorldY) {
  // Process staggered castle collapse aftershock waves
  for (let i = vfx._collapseWaves.length - 1; i >= 0; i--) {
    const wave = vfx._collapseWaves[i];
    // Cancel pending collapse waves if a new round restored castle HP
    if (sim.castleHp && (sim.castleHp[wave.side] ?? 0) > 0) {
      vfx._collapseWaves.splice(i, 1);
      continue;
    }
    wave.delay -= dt;
    if (wave.delay <= 0) {
      spawnCastleCollapseWave(vfx, wave.wx, wave.groundY, wave.wz, wave.side, wave.scale);
      vfx._collapseWaves.splice(i, 1);
    }
  }

  // Lightweight ongoing crumble dust & smoke cubes rising from damaged/collapsed castles
  vfx._crumbleSmokeAccum += dt;
  if (vfx._crumbleSmokeAccum >= 0.28) {
    vfx._crumbleSmokeAccum = 0;
    if (Array.isArray(sim.castleHp)) {
      for (let side = 0; side < 2; side++) {
        const hp = sim.castleHp[side];
        const maxHp = sim.castleMaxHp?.[side] ?? CASTLE_MAX_HP;
        if (hp === undefined || hp >= maxHp * 0.5) continue;
        const cx = typeof sim.getCastleX === 'function'
          ? gameToWorldX(sim.getCastleX(side === 0))
          : gameToWorldX(side === 0 ? 30 : 370);
        const cy = getTerrainWorldY ? getTerrainWorldY(sim, cx, 0) : 5.5;
        const isRuined = hp <= 0;
        const count = isRuined ? 2 : 1;
        for (let k = 0; k < count; k++) {
          if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
          const life = 1.1 + Math.random() * 0.7;
          vfx.smokePuffs.push({
            x: cx + (Math.random() - 0.5) * 5.0,
            y: cy + (isRuined ? 0.8 + Math.random() * 1.4 : 2.8 + Math.random() * 3.0),
            z: (Math.random() - 0.5) * 3.8,
            vx: (Math.random() - 0.5) * 1.1,
            vy: 1.8 + Math.random() * 2.2,
            vz: (Math.random() - 0.5) * 0.9,
            life,
            maxLife: life,
            startSize: isRuined ? 0.65 + Math.random() * 0.35 : 0.45 + Math.random() * 0.3,
            endSize: isRuined ? 1.55 + Math.random() * 0.65 : 1.1 + Math.random() * 0.5,
            colorStart: isRuined ? 0x52525b : 0xa1a1aa,
            colorEnd: 0x27272a,
            rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
            spin: (Math.random() - 0.5) * 1.2,
          });
        }
        // Occasional tiny falling rubble pebble from heavily cracked walls
        if (!isRuined && hp < maxHp * 0.35 && Math.random() < 0.45 && vfx.localParticles.length < 480) {
          const outDir = side === 0 ? 1 : -1;
          vfx.localParticles.push({
            x: cx + outDir * (1.4 + Math.random() * 0.8),
            y: cy + 3.2 + Math.random() * 2.8,
            z: (Math.random() - 0.5) * 3.2,
            vx: outDir * (1.2 + Math.random() * 2.2),
            vy: 0.8 + Math.random() * 1.8,
            vz: (Math.random() - 0.5) * 1.8,
            life: 0.75,
            maxLife: 0.75,
            color: Math.random() < 0.5 ? 0x7a7a7a : 0x5c5c5c,
            size: 0.55 + Math.random() * 0.35,
          });
        }
      }
    }
  }
}

export function updateThunderbolts(vfx, sim, dt, getTerrainWorldY) {
  const dummy = vfx._dummy;
  const col = vfx._color;

  if (Array.isArray(sim.thunderFlash)) {
    for (let side = 0; side < 2; side++) {
      const tf = sim.thunderFlash[side] ?? 0;
      if (tf > vfx._lastThunderFlash[side] + 0.05) {
        const tx = gameToWorldX(sim.thunderX?.[side] ?? (side === 0 ? 290 : 110));
        const ty = getTerrainWorldY ? getTerrainWorldY(sim, tx, 0) : 5.5;
        spawnThunderbolt(vfx, tx, ty, 0, side === 0 ? 0x38bdf8 : 0xfb7185);
      }
      vfx._lastThunderFlash[side] = tf;
    }
  }
  const lt = sim.lightningTimer ?? 0;
  if (lt > vfx._lastLightningTimer + 0.05) {
    const lx = gameToWorldX(sim.lightningX ?? 200);
    const ly = getTerrainWorldY ? getTerrainWorldY(sim, lx, 0) : 5.5;
    spawnThunderbolt(vfx, lx, ly, 0, 0x38bdf8);
  }
  vfx._lastLightningTimer = lt;

  const thunderMesh = vfx._thunderCubeMesh;
  let thIdx = 0;
  for (let i = 0; i < vfx.thunderPool.length; i++) {
    const slot = vfx.thunderPool[i];
    if (slot.life > 0) {
      slot.life -= dt;
      const alpha = Math.max(0, slot.life / slot.maxLife);
      if (alpha > 0.01) {
        for (let s = 0; s < slot.coreSegs.length; s++) {
          const cs = slot.coreSegs[s];
          if (!cs.visible) continue;
          dummy.position.set(slot.x + cs.x, cs.y, slot.z + cs.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(cs.sx, cs.sy, cs.sz);
          dummy.updateMatrix();
          thunderMesh.setMatrixAt(thIdx, dummy.matrix);
          col.setHex(slot.coreColor);
          thunderMesh.setColorAt(thIdx, col);
          thunderMesh._alphas[thIdx] = alpha;
          thIdx++;

          const gs = slot.glowSegs[s];
          if (!gs.visible) continue;
          dummy.position.set(slot.x + gs.x, gs.y, slot.z + gs.z);
          dummy.scale.set(gs.sx, gs.sy, gs.sz);
          dummy.updateMatrix();
          thunderMesh.setMatrixAt(thIdx, dummy.matrix);
          col.setHex(slot.glowColor);
          thunderMesh.setColorAt(thIdx, col);
          thunderMesh._alphas[thIdx] = alpha * 0.48;
          thIdx++;
        }
        const fs = 1.2 + (1 - alpha) * 2.8;
        dummy.position.set(slot.x, slot.strikeY + 1.1, slot.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(fs, fs, fs);
        dummy.updateMatrix();
        thunderMesh.setMatrixAt(thIdx, dummy.matrix);
        col.setHex(slot.flashColor);
        thunderMesh.setColorAt(thIdx, col);
        thunderMesh._alphas[thIdx] = alpha * alpha;
        thIdx++;
      }
    }
  }
  flushInstanced(thunderMesh, thIdx, true, true);
}

export function updateSoulsAndPopups(vfx, sim, dt) {
  const dummy = vfx._dummy;
  const col = vfx._color;

  // 6c. Animate rising blocky Minecraft voxel ghost/angel souls (batched InstancedMeshes)
  const soulCubes = vfx._soulCubeMesh;
  const soulBars = vfx._soulBarMesh;
  const soulBeams = vfx._soulBeamMesh;
  let scIdx = 0;
  let sbIdx = 0;
  let smIdx = 0;
  const pushSoulCube = (x, y, z, rx, ry, rz, sx, sy, sz, hex, alpha) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    soulCubes.setMatrixAt(scIdx, dummy.matrix);
    col.setHex(hex);
    soulCubes.setColorAt(scIdx, col);
    soulCubes._alphas[scIdx] = alpha;
    scIdx++;
  };
  for (let i = 0; i < vfx.souls.length; i++) {
    const s = vfx.souls[i];
    if (!s.active) continue;
    s.age += dt;
    if (s.age >= s.duration) {
      s.active = false;
      continue;
    }
    const p = s.age / s.duration;
    const climb = (p * 0.42 + p * p * 0.58) * 11.5 * s.baseScale;
    const swayX = Math.sin(s.age * 3.8 + s.phase) * 0.72 * (0.25 + p * 0.75) * s.baseScale;
    const swayZ = Math.cos(s.age * 3.1 + s.phase) * 0.25 * s.baseScale;
    const popScale = Math.min(1, p / 0.16);
    const pop = 0.35 + 0.65 * (1 - (1 - popScale) * (1 - popScale));
    const fadeT = Math.max(0, (p - 0.72) / 0.28);
    const alpha = (1 - fadeT) * (1 - fadeT);
    const bsx = s.baseScale * pop * (1 - fadeT * 0.22);
    const bsy = s.baseScale * pop * (1 + fadeT * 0.2);
    const bsz = s.baseScale * pop * (1 - fadeT * 0.22);
    const bx = s.baseX + swayX;
    const by = s.baseY + climb;
    const bz = s.baseZ + swayZ;
    const bodyRotY = Math.sin(s.age * 2.6 + s.phase) * 0.24;
    const bodyRotZ = -Math.cos(s.age * 3.8 + s.phase) * 0.14;
    const bodyA = alpha * 0.85;
    const innerA = alpha * 0.55;
    const eyeA = alpha * 0.92;
    const wingA = alpha * 0.88;
    const haloA = alpha * 0.95;

    pushSoulCube(bx, by + 0.62 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.74 * bsx, 0.74 * bsy, 0.74 * bsz, s.bodyColor, bodyA);
    pushSoulCube(bx - 0.17 * bsx, by + 0.64 * bsy, bz + 0.37 * bsz, 0, bodyRotY, bodyRotZ, 0.13 * bsx, 0.16 * bsy, 0.06 * bsz, 0x1e293b, eyeA);
    pushSoulCube(bx + 0.17 * bsx, by + 0.64 * bsy, bz + 0.37 * bsz, 0, bodyRotY, bodyRotZ, 0.13 * bsx, 0.16 * bsy, 0.06 * bsz, 0x1e293b, eyeA);
    pushSoulCube(bx, by - 0.1 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.66 * bsx, 0.78 * bsy, 0.46 * bsz, s.bodyColor, bodyA);
    pushSoulCube(bx, by - 0.04 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.44 * bsx, 0.52 * bsy, 0.3 * bsz, s.innerColor, innerA);
    const t1x = Math.sin(s.age * 5.5 + s.phase - 0.6) * 0.09 * bsx;
    const t2x = Math.sin(s.age * 5.5 + s.phase - 1.3) * 0.17 * bsx;
    pushSoulCube(bx + t1x, by - 0.6 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.42 * bsx, 0.3 * bsy, 0.3 * bsz, s.bodyColor, bodyA);
    pushSoulCube(bx + t2x, by - 0.92 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.24 * bsx, 0.24 * bsy, 0.22 * bsz, s.innerColor, innerA);

    // Flapping angel wings (2 stepped cubes per wing)
    const flapSin = Math.sin(s.age * 16 + s.phase);
    const flap = flapSin * 0.55 + 0.15;
    pushSoulCube(bx - 0.56 * bsx, by + (0.12 + flapSin * 0.12) * bsy, bz - 0.06 * bsz, 0, bodyRotY, flap, 0.42 * bsx, 0.28 * bsy, 0.08 * bsz, 0xffffff, wingA);
    pushSoulCube(bx - 0.86 * bsx, by + (0.22 + flapSin * 0.28) * bsy, bz - 0.06 * bsz, 0, bodyRotY, flap, 0.36 * bsx, 0.2 * bsy, 0.08 * bsz, 0xffffff, wingA);
    pushSoulCube(bx + 0.56 * bsx, by + (0.12 + flapSin * 0.12) * bsy, bz - 0.06 * bsz, 0, bodyRotY, -flap, 0.42 * bsx, 0.28 * bsy, 0.08 * bsz, 0xffffff, wingA);
    pushSoulCube(bx + 0.86 * bsx, by + (0.22 + flapSin * 0.28) * bsy, bz - 0.06 * bsz, 0, bodyRotY, -flap, 0.36 * bsx, 0.2 * bsy, 0.08 * bsz, 0xffffff, wingA);

    // Orbiting golden motes
    const mAng1 = s.age * 4.2 + s.phase;
    const mAng2 = mAng1 + Math.PI;
    pushSoulCube(bx + Math.cos(mAng1) * 0.78 * bsx, by + (0.15 + Math.sin(s.age * 5.0 + s.phase) * 0.32) * bsy, bz + Math.sin(mAng1) * 0.78 * bsz, 0, 0, 0, 0.14 * bsx, 0.14 * bsy, 0.14 * bsz, 0xfde047, haloA);
    pushSoulCube(bx + Math.cos(mAng2) * 0.78 * bsx, by + (0.15 + Math.sin(s.age * 5.0 + s.phase + Math.PI) * 0.32) * bsy, bz + Math.sin(mAng2) * 0.78 * bsz, 0, 0, 0, 0.14 * bsx, 0.14 * bsy, 0.14 * bsz, 0xfde047, haloA);

    // Square halo (4 thin bars)
    const haloY = by + (1.26 + Math.sin(s.age * 6.0 + s.phase) * 0.06) * bsy;
    const haloRotY = s.age * 3.2 + s.phase;
    sbIdx = pushSquareBars(dummy, col, soulBars, sbIdx, bx, haloY, bz, 0, haloRotY, 0, 0.46 * bsx, bsy, 0.46 * bsz, 0xfde047, haloA);

    // Separation light beam at death spot
    if (p < 0.45) {
      const beamP = p / 0.45;
      const beamAlpha = Math.sin(beamP * Math.PI) * 0.34;
      const bw = 0.52 * s.baseScale * (1 - beamP * 0.4);
      const bh = (2.4 + beamP * 3.8) * s.baseScale;
      dummy.position.set(s.baseX, s.baseY + bh * 0.5, s.baseZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw, bh, bw);
      dummy.updateMatrix();
      soulBeams.setMatrixAt(smIdx, dummy.matrix);
      col.setHex(0xfef9c3);
      soulBeams.setColorAt(smIdx, col);
      soulBeams._alphas[smIdx] = beamAlpha;
      smIdx++;
    }
  }
  flushInstanced(soulCubes, scIdx, true, true);
  flushInstanced(soulBars, sbIdx, true, true);
  flushInstanced(soulBeams, smIdx, true, true);

  // 7. Crisp pixel-style floating damage / headshot popups (hard drop shadow, no soft blur)
  const popups = sim.popups || [];
  let uCount = 0;
  // Preserve the existing status banners and use the remaining billboard slots for combat numbers.
  for (let i = 0; i < popups.length + vfx.combatNumbers.length && uCount < MAX_POPUPS; i++) {
    const pop = i < popups.length ? popups[i] : vfx.combatNumbers[i - popups.length];
    if (!pop || !pop.active || (pop.timer ?? 0) <= 0) continue;
    const slot = vfx.popupPool[uCount++];
    const text = String(pop.text ?? '');
    const color = cssColor(pop.color);
    const key = `${text}|${color}`;
    if (slot.lastKey !== key) {
      slot.lastKey = key;
      const { tex } = getPopupTexture(vfx._popupTexCache, text, color);
      if (slot.mat.map !== tex) {
        slot.mat.map = tex;
        slot.mat.needsUpdate = true;
      }
    }
    const wx = gameToWorldX(pop.x ?? 200);
    const rise = pop.combat ? (0.85 - pop.timer) * 2.8 : 0;
    const wy = gameToWorldY(pop.y ?? 220) + 2.2 + rise;
    const wz = laneToWorldZ(pop.laneOffset ?? 0);
    slot.sprite.position.set(wx, wy, wz);
    const alpha = Math.max(0, Math.min(1, pop.timer / 0.8));
    slot.mat.opacity = alpha;
    if (pop.combat) slot.sprite.scale.set(pop.kind === 'critical' ? 5.2 : 4.1, pop.kind === 'critical' ? 1.3 : 1.03, 1);
    else slot.sprite.scale.set(5.2, 1.3, 1);
    slot.sprite.visible = true;
  }
  for (let i = uCount; i < MAX_POPUPS; i++) {
    vfx.popupPool[i].sprite.visible = false;
  }
}
