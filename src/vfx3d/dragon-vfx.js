import * as THREE from 'three';
import {
  MAX_DRAGON_FIRES,
  FIELD_COLUMNS,
  GAME_WIDTH,
  Role,
  FlightPhase,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  MAX_SMOKE,
  MAX_SPARKS,
  MAX_SWOOP_CUBES,
  MAX_SLAYER_CUBES,
  SPARK_COLORS,
  createAlphaInstancedMesh,
  flushInstanced,
  spawnIconParticles,
  spawnWardRing,
  spawnSparks,
  spawnBurst,
} from './primitives.js';
import { spawnCrater } from './impacts.js';

export function initDragonPools(vfx) {
  // 2d. Persistent Boss Dragon ground fire decals + batched 3D voxel flame tongues
  vfx._dragonFireMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_DRAGON_FIRES * 36);
  vfx.group.add(vfx._dragonFireMesh);
  vfx._dragonFireAmbientAccum = 0;
  vfx._dragonFireDecals = [];
  for (let i = 0; i < MAX_DRAGON_FIRES; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: vfx._texScorchBurn,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const decal = new THREE.Mesh(vfx._craterPlaneGeo, mat);
    decal.rotation.x = -Math.PI * 0.5;
    decal.visible = false;
    vfx.group.add(decal);
    vfx._dragonFireDecals.push({ decal, mat });
  }

  // 2e. Boss swoop telegraph rings, ground shockwaves, and rising spiral wind ribbons
  vfx._swoopCubeMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_SWOOP_CUBES);
  vfx.group.add(vfx._swoopCubeMesh);
  vfx._swoopWaves = [];
  vfx._swoopTrailAccum = 0;
  vfx._swoopVictimCursor = 0;

  // 2f. Dragon slayer reward burst, soul orbs, and persistent golden-violet army/castle auras
  vfx._slayerAuraMesh = createAlphaInstancedMesh(vfx._unitCubeGeo, MAX_SLAYER_CUBES);
  vfx.group.add(vfx._slayerAuraMesh);
  vfx._slayerBurst = null;
  vfx._slayerOrbs = [];
  vfx._slayerAmbientAccum = 0;
  vfx._slayerUnitCursor = 0;

  vfx._lastBreathEmission = 0;
}

export function resetDragonPools(vfx) {
  vfx._lastBreathEmission = 0;
  for (const entry of vfx._dragonFireDecals) {
    entry.decal.visible = false;
  }
  vfx._dragonFireMesh.count = 0;
  vfx._dragonFireAmbientAccum = 0;
  vfx._swoopWaves.length = 0;
  vfx._swoopCubeMesh.count = 0;
  vfx._swoopTrailAccum = 0;
  vfx._swoopVictimCursor = 0;
  vfx._slayerBurst = null;
  vfx._slayerOrbs.length = 0;
  vfx._slayerAuraMesh.count = 0;
  vfx._slayerAmbientAccum = 0;
  vfx._slayerUnitCursor = 0;
}

export function disposeDragonPools(vfx) {
  vfx._dragonFireMesh.geometry.dispose();
  vfx._dragonFireMesh.material.dispose();
  vfx._dragonFireDecals.forEach((d) => {
    d.mat.dispose();
  });
  vfx._swoopCubeMesh.geometry.dispose();
  vfx._swoopCubeMesh.material.dispose();
  vfx._slayerAuraMesh.geometry.dispose();
  vfx._slayerAuraMesh.material.dispose();
}

export function triggerDragonSlayer(vfx, wx, wy, wz, payload, getGroundY) {
  // 屠龙觉醒：陨落紫金超新星 + 圣光柱 + 龙魂飞球灌注城堡与全军
  const groundY = getGroundY(wx, wz);
  spawnWardRing(vfx, wx, wy, wz, 0xfbbf24, 11.5, { duration: 0.95, angle: Math.PI / 4, spin: 1.1 });
  spawnWardRing(vfx, wx, wy + 0.3, wz, 0xe879f9, 9.5, { duration: 0.85, spin: -1.3 });
  spawnWardRing(vfx, wx, wy, wz, 0xfef08a, 7.5, { duration: 0.72, vertical: true });
  spawnSparks(vfx, wx, wy, wz, SPARK_COLORS.critical, { count: 36, speed: 12, lift: 7, life: 0.95, gravity: 2.2 });
  spawnSparks(vfx, wx, wy, wz, SPARK_COLORS.dragon, { count: 22, speed: 9.5, lift: 5.5, life: 0.88, gravity: 2.0 });
  spawnIconParticles(vfx, wx, wy + 0.6, wz, 'enchant', 8, { colorHex: 0xfef08a, spread: 4.5, scale: 0.95, vyBase: 2.6, duration: 1.1 });
  spawnIconParticles(vfx, wx, wy + 0.4, wz, 'dragon', 6, { spread: 4.0, scale: 1.0, vyBase: 2.0, duration: 1.0 });

  const lightSlot = vfx.blastLights.find((l) => !l.active) || vfx.blastLights[0];
  if (lightSlot) {
    lightSlot.active = true;
    lightSlot.age = 0;
    lightSlot.duration = 0.65;
    lightSlot.peakIntensity = 55;
    lightSlot.light.color.setHex(0xfde047);
    lightSlot.light.position.set(wx, wy + 2.0, wz);
    lightSlot.light.intensity = 55;
  }

  vfx._slayerBurst = { x: wx, y: wy, z: wz, groundY, age: 0, duration: 1.6 };

  const side = payload.side;
  const castleX = payload.castleX ?? (side === 0 ? 30 : 370);
  const castleWx = gameToWorldX(castleX);
  const castleGroundY = getGroundY(castleWx, 0);
  vfx._slayerOrbs.push({
    sx: wx, sy: wy, sz: wz,
    tx: castleWx, ty: castleGroundY + 18.5, tz: 0,
    arc: 10.5,
    age: 0,
    duration: 0.85,
    isCastle: true,
    trailAccum: 0,
  });

  const targets = Array.isArray(payload.targets) ? payload.targets : [];
  for (let i = 0; i < targets.length; i++) {
    const tgt = targets[i];
    if (!tgt || !Number.isFinite(tgt.x)) continue;
    const tx = gameToWorldX(tgt.x);
    const tz = laneToWorldZ(tgt.laneOffset ?? 0);
    const ty = Number.isFinite(tgt.y) ? gameToWorldY(tgt.y) + 1.2 : getGroundY(tx, tz) + 1.2;
    vfx._slayerOrbs.push({
      sx: wx, sy: wy, sz: wz,
      tx, ty, tz,
      arc: 6.5 + (i % 3) * 2.2,
      age: 0,
      duration: 0.52 + i * 0.038,
      isCastle: false,
      trailAccum: 0,
    });
  }
}

export function triggerDragonSwoop(vfx, wx, wz, payload, getGroundY) {
  const groundY = getGroundY(wx, wz);
  const rx = (payload.radius ?? 72) * (FIELD_COLUMNS / GAME_WIDTH);
  const rz = laneToWorldZ(payload.laneRadius ?? 24);
  if (vfx._swoopWaves.length >= 3) vfx._swoopWaves.shift();
  vfx._swoopWaves.push({ x: wx, z: wz, rx, rz, dir: payload.dir ?? 1, age: 0, duration: 1.45 });

  spawnWardRing(vfx, wx, groundY + 0.16, wz, 0xe879f9, rx * 0.78, { duration: 0.72, angle: Math.PI / 4, spin: 1.1 });
  spawnSparks(vfx, wx, groundY + 0.4, wz, SPARK_COLORS.dragon, { count: 30, speed: 10.5, lift: 6.2, life: 0.85, gravity: 2.8 });
  spawnIconParticles(vfx, wx, groundY + 0.4, wz, 'dragon', 8, { spread: rx * 0.45, scale: 1.0, vyBase: 2.1, duration: 1.05 });
  spawnCrater(vfx, wx, groundY, wz, 6.2, true);

  const lightSlot = vfx.blastLights.find((l) => !l.active) || vfx.blastLights[0];
  if (lightSlot) {
    lightSlot.active = true;
    lightSlot.age = 0;
    lightSlot.duration = 0.45;
    lightSlot.peakIntensity = 46;
    lightSlot.light.color.setHex(0xe879f9);
    lightSlot.light.position.set(wx, groundY + 3.0, wz);
    lightSlot.light.intensity = 46;
  }

  const debrisPalette = [0x6b5130, 0x57534e, 0x7e22ce, 0xa855f7];
  for (let i = 0; i < 28; i++) {
    if (vfx.localParticles.length >= 480) vfx.localParticles.shift();
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * 0.85;
    const px = wx + Math.cos(ang) * rx * dist;
    const pz = wz + Math.sin(ang) * rz * dist;
    const py = getGroundY(px, pz);
    const horiz = 3.0 + Math.random() * 6.5;
    const life = 0.65 + Math.random() * 0.65;
    vfx.localParticles.push({
      x: px, y: py + 0.2, z: pz,
      vx: Math.cos(ang) * horiz,
      vy: 7.5 + Math.random() * 10.5,
      vz: Math.sin(ang) * horiz * 0.65,
      life, maxLife: life,
      color: debrisPalette[i % debrisPalette.length],
      size: 0.65 + Math.random() * 0.65,
    });
  }

  for (let k = 0; k < 12; k++) {
    if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
    const ang = (k / 12) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 0.25 + Math.random() * 0.65;
    const px = wx + Math.cos(ang) * rx * dist;
    const pz = wz + Math.sin(ang) * rz * dist;
    const py = getGroundY(px, pz);
    const life = 0.95 + Math.random() * 0.55;
    vfx.smokePuffs.push({
      x: px, y: py + 0.35, z: pz,
      vx: Math.cos(ang) * (2.5 + Math.random() * 2.5),
      vy: 2.8 + Math.random() * 3.4,
      vz: Math.sin(ang) * (1.8 + Math.random() * 1.8),
      life, maxLife: life,
      startSize: 0.6 + Math.random() * 0.45,
      endSize: 1.45 + Math.random() * 0.85,
      colorStart: k % 3 === 0 ? 0xd8b4fe : 0xd6c7b2,
      colorEnd: k % 3 === 0 ? 0x581c87 : 0x78716c,
      rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
      spin: (Math.random() - 0.5) * 2.2,
    });
  }
}

export function triggerDragonFireEvent(vfx, wx, wy, wz, payload, getGroundY) {
  if (payload.boss) {
    // Boss breath stream is now rendered directly anchored to the dragon mouth in models3d.js.
  } else if (payload.air) {
    spawnSparks(vfx, wx, wy, wz, SPARK_COLORS.dragon, { count: 12, speed: 6.8, lift: 2.2, life: 0.56, gravity: 2.5 });
    spawnIconParticles(vfx, wx, wy, wz, 'dragon', 5, { spread: 1.8, scale: 0.78, vyBase: 0.8, duration: 0.72 });
    spawnWardRing(vfx, wx, wy, wz, 0xe879f9, 2.2, { duration: 0.42, vertical: true, angle: Math.PI / 4, spin: 1.2 });
  } else {
    const r = Math.max(3.0, (payload.radius ?? 28) * 0.2);
    // Rider impacts already emit their generic blast immediately beforehand.
    // Add the characteristic violet ground burst without duplicating a large flash.
    spawnSparks(vfx, wx, wy + 0.35, wz, SPARK_COLORS.dragon, { count: 14, speed: 7.2, lift: 4.8, life: 0.72, gravity: 3 });
    spawnIconParticles(vfx, wx, wy + 0.3, wz, 'dragon', 6, { spread: r * 0.55, scale: 0.82, vyBase: 1.5, duration: 1.0 });
    const groundY = getGroundY(wx, wz);
    spawnWardRing(vfx, wx, groundY + 0.12, wz, 0xe879f9, r * 0.72, { duration: 0.62, angle: Math.PI / 4, spin: 0.72 });
    spawnCrater(vfx, wx, groundY, wz, r * 0.75, true);
  }
}

export function triggerDragonFireImpact(vfx, wx, wz, payload, getGroundY) {
  const elem = payload.element || 'fire';
  const groundY = getGroundY(wx, wz);
  const radiusX = (payload.radius ?? 32) * (FIELD_COLUMNS / GAME_WIDTH);
  const ringCol = elem === 'ice' ? 0x38bdf8 : elem === 'poison' ? 0x4ade80 : elem === 'thunder' ? 0xa78bfa : 0xf97316;
  const sparkPalette = elem === 'ice'
    ? SPARK_COLORS.ice
    : elem === 'poison'
      ? SPARK_COLORS.poison
      : elem === 'thunder'
        ? SPARK_COLORS.thunder
        : SPARK_COLORS.flame;
  const lightCol = elem === 'ice' ? 0x38bdf8 : elem === 'poison' ? 0x4ade80 : elem === 'thunder' ? 0xc084fc : 0xff7722;
  spawnWardRing(vfx, wx, groundY + 0.16, wz, ringCol, Math.max(3.5, radiusX * 0.85), { duration: 0.55, spin: 0.85 });
  spawnSparks(vfx, wx, groundY + 0.35, wz, sparkPalette, { count: 24, speed: 9, lift: 5, life: 0.65 });
  if (elem === 'ice') {
    spawnIconParticles(vfx, wx, groundY + 0.5, wz, 'ice', 6, { spread: radiusX * 0.6, scale: 0.85, vyBase: 1.6, duration: 0.85 });
  } else if (elem === 'poison') {
    spawnIconParticles(vfx, wx, groundY + 0.5, wz, 'poison', 6, { spread: radiusX * 0.6, scale: 0.85, vyBase: 1.2, duration: 0.9 });
  } else if (elem === 'thunder') {
    spawnIconParticles(vfx, wx, groundY + 0.6, wz, 'enchant', 6, { colorHex: 0xe9d5ff, spread: radiusX * 0.6, scale: 0.85, vyBase: 2.2, duration: 0.72 });
  }
  const lightSlot = vfx.blastLights.find((l) => !l.active) || vfx.blastLights[0];
  if (lightSlot) {
    lightSlot.active = true;
    lightSlot.age = 0;
    lightSlot.duration = 0.42;
    lightSlot.peakIntensity = elem === 'thunder' ? 42 : 32;
    lightSlot.light.color.setHex(lightCol);
    lightSlot.light.position.set(wx, groundY + 2.2, wz);
    lightSlot.light.intensity = lightSlot.peakIntensity;
  }
  for (let k = 0; k < 5; k++) {
    if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
    const life = 0.85 + Math.random() * 0.55;
    const cStart = elem === 'ice'
      ? (k < 2 ? 0xe0f2fe : 0x7dd3fc)
      : elem === 'poison'
        ? (k < 2 ? 0xbef264 : 0x16a34a)
        : elem === 'thunder'
          ? (k < 2 ? 0xe9d5ff : 0x6d28d9)
          : (k < 2 ? 0xf97316 : 0x52525b);
    const cEnd = elem === 'ice' ? 0x0284c7 : elem === 'poison' ? 0x14532d : elem === 'thunder' ? 0x1e1b4b : 0x27272a;
    vfx.smokePuffs.push({
      x: wx + (Math.random() - 0.5) * radiusX * 0.9,
      y: groundY + 0.35 + Math.random() * 0.4,
      z: wz + (Math.random() - 0.5) * 3.5,
      vx: (Math.random() - 0.5) * 2.8,
      vy: 2.8 + Math.random() * 3.2,
      vz: (Math.random() - 0.5) * 2.2,
      life,
      maxLife: life,
      startSize: 0.55 + Math.random() * 0.4,
      endSize: 1.2 + Math.random() * 0.7,
      colorStart: cStart,
      colorEnd: cEnd,
      rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
      spin: (Math.random() - 0.5) * 2.0,
    });
  }
}

export function triggerDragonLandingEvent(vfx, type, wx, wy, wz, payload) {
  const landing = type !== 'dragon_grab';
  if (payload.swoop) {
    if (landing) {
      spawnBurst(vfx, wx, wy + 0.2, wz, 0xd3b092, 6, 4.5);
      spawnWardRing(vfx, wx, wy + 0.12, wz, 0xd3b092, 1.5, { duration: 0.30 });
    } else {
      spawnBurst(vfx, wx, wy + 0.2, wz, 0xd8b4fe, 3, 2.8);
    }
  } else {
    spawnBurst(vfx, wx, wy + 0.25, wz, 0xd3b092, landing ? 16 : 7, landing ? 7 : 3);
    if (landing) spawnWardRing(vfx, wx, wy + 0.14, wz, 0xd3b092, 2.1, { duration: 0.35 });
  }
}

export function emitDragonRiderBreathEmbers(vfx, sim, getTerrainWorldY) {
  // Detached ground-level embers continue after a rider's model-local breath animation.
  if (vfx.time >= vfx._lastBreathEmission + 0.12) {
    vfx._lastBreathEmission = vfx.time;
    let emitters = 0;
    for (const team of [sim.leftTeam || [], sim.rightTeam || []]) {
      for (const unit of team) {
        if (emitters >= 4) break;
        if (!unit?.alive || unit.role !== Role.DragonRider || unit.flightPhase !== FlightPhase.Breath || unit.freezeTimer > 0) continue;
        const tx = gameToWorldX(unit.effectX ?? unit.x);
        const tz = laneToWorldZ(unit.laneOffset ?? 0) * 0.5;
        const ty = getTerrainWorldY ? getTerrainWorldY(sim, tx, tz) : gameToWorldY(unit.groundY ?? 240);
        spawnSparks(vfx, tx, ty + 0.35, tz, SPARK_COLORS.dragon, { count: 2, speed: 2.2, lift: 2.6, gravity: -0.6, stretch: 1.2, life: 0.55 });
        emitters++;
      }
    }
  }
}

export function updateDragonFires(vfx, sim, dt, getTerrainWorldY, wind) {
  const fires = sim?.dragonFires;
  const mesh = vfx._dragonFireMesh;
  const decals = vfx._dragonFireDecals;
  if (!mesh || !decals) return;
  if (!Array.isArray(fires)) {
    for (const entry of decals) entry.decal.visible = false;
    mesh.count = 0;
    return;
  }

  const lowVfx = vfx.qualityScale < 0.3;
  const medVfx = vfx.qualityScale < 0.8;
  const clusterCount = lowVfx ? 8 : medVfx ? 12 : 18;
  const dummy = vfx._dummy;
  const col = vfx._color;
  let dfIdx = 0;
  const emitAmbient = (vfx._dragonFireAmbientAccum += dt) >= 0.14;
  if (emitAmbient) vfx._dragonFireAmbientAccum = 0;
  const breathingOnTarget = Boolean(
    sim.dragon?.alive && sim.dragon.firePhase === 'breath' && sim.dragon.fireIgnited
  );

  for (let i = 0; i < decals.length; i++) {
    const z = fires[i];
    const d = decals[i];
    if (!z || !z.active || z.timer <= 0) {
      d.decal.visible = false;
      continue;
    }
    const maxDur = z.maxDuration || 6.0;
    const age = Math.max(0, maxDur - z.timer);
    const fadeIn = Math.min(1, age / 0.22);
    const fadeOut = Math.min(1, z.timer / 1.2);
    const intensity = fadeIn * fadeOut;

    const wx = gameToWorldX(z.x);
    const wz = laneToWorldZ(z.laneOffset);
    const rx = z.radius * (FIELD_COLUMNS / GAME_WIDTH);
    const rz = laneToWorldZ(z.laneRadius);
    const centerGroundY = getTerrainWorldY ? getTerrainWorldY(sim, wx, wz) : 0.2;

    const elem = z.element || 'fire';
    const targetTex = elem === 'ice'
      ? vfx._texFrostGround
      : elem === 'poison'
        ? vfx._texPoisonGround
        : elem === 'thunder'
          ? vfx._texThunderGround
          : vfx._texScorchBurn;
    if (d.mat.map !== targetTex) {
      d.mat.map = targetTex;
      d.mat.needsUpdate = true;
    }

    d.decal.visible = true;
    d.decal.position.set(wx, centerGroundY + 0.10, wz);
    d.decal.scale.set(rx * 2.02, rz * 2.02, 1);
    d.mat.opacity = intensity * (0.78 + 0.14 * Math.sin(vfx.time * (elem === 'thunder' ? 18 : 7) + i * 1.7));

    const leanX = Math.max(-0.35, Math.min(0.35, wind * 0.08));
    const thunderStep = Math.floor(vfx.time * 16);
    for (let k = 0; k < clusterCount && dfIdx + 2 <= MAX_DRAGON_FIRES * 36; k++) {
      const frac = (k + 0.5) / clusterCount;
      const rNorm = Math.sqrt(frac) * 0.88;
      const ang = k * 2.39996 + i * 1.3;
      const px = wx + Math.cos(ang) * rx * rNorm;
      const pz = wz + Math.sin(ang) * rz * rNorm;
      const py = getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : centerGroundY;
      const edgeScale = 1.0 - rNorm * 0.35;

      if (elem === 'ice') {
        // Jagged 3D crystal ice spikes emerging from the frost patch
        const h = (0.75 + (k % 4) * 0.32) * edgeScale * intensity;
        const w = (0.34 + (k % 2) * 0.16) * edgeScale * (0.65 + 0.35 * intensity);
        const tilt = Math.sin(k * 2.1) * 0.22;
        dummy.position.set(px, py + h * 0.44, pz);
        dummy.rotation.set(tilt, ang, tilt * 0.7);
        dummy.scale.set(w, Math.max(0.08, h), w);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 2 === 0 ? 0x38bdf8 : 0x7dd3fc);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = Math.min(0.92, 0.82 * intensity);
        dfIdx++;

        const ih = h * 1.24;
        const iw = w * 0.52;
        dummy.position.set(px, py + ih * 0.46, pz);
        dummy.rotation.set(tilt, ang + 0.785, tilt * 0.7);
        dummy.scale.set(iw, Math.max(0.06, ih), iw);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(0xe0f2fe);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = Math.min(0.96, 0.90 * intensity);
        dfIdx++;
      } else if (elem === 'poison') {
        // Pulsating poison bubbles + rising toxic acid mist cubes
        const pulse = 0.78 + 0.32 * Math.sin(vfx.time * (5.2 + (k % 4)) + k * 1.9 + i);
        const bSize = (0.42 + (k % 3) * 0.16) * pulse * edgeScale * intensity;
        dummy.position.set(px, py + bSize * 0.35, pz);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(bSize, Math.max(0.08, bSize * 0.75), bSize);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 2 === 0 ? 0x16a34a : 0x22c55e);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = Math.min(0.92, 0.82 * intensity);
        dfIdx++;

        const rise = ((vfx.time * 0.7 + k * 0.37) % 1);
        const mSize = (0.36 + (k % 2) * 0.18) * (1 - rise * 0.35) * intensity;
        dummy.position.set(px + leanX * rise * 1.2, py + 0.35 + rise * 1.85, pz);
        dummy.rotation.set(rise * 0.8, ang + rise, 0);
        dummy.scale.set(Math.max(0.06, mSize), Math.max(0.06, mSize * 0.85), Math.max(0.06, mSize));
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 2 === 0 ? 0xbef264 : 0x4ade80);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = Math.sin(rise * Math.PI) * 0.65 * intensity;
        dfIdx++;
      } else if (elem === 'thunder') {
        // Flickering high-voltage violet-white arcs snapping across the ground
        const activeArc = ((k + thunderStep) % 3) !== 0;
        if (!activeArc) continue;
        const jx = Math.sin(k * 4.7 + thunderStep * 2.3) * 0.45;
        const jz = Math.cos(k * 3.9 + thunderStep * 1.9) * 0.45;
        const h = (0.85 + Math.abs(Math.sin(k * 2.1 + thunderStep)) * 1.35) * edgeScale * intensity;
        const tiltZ = Math.sin(k * 5.3 + thunderStep) * 0.42;
        dummy.position.set(px + jx, py + h * 0.45, pz + jz);
        dummy.rotation.set(0.18, ang + thunderStep * 0.35, tiltZ);
        dummy.scale.set(0.16, Math.max(0.1, h), 0.16);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 2 === 0 ? 0x7c3aed : 0xa78bfa);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = 0.88 * intensity;
        dfIdx++;

        dummy.position.set(px + jx * 0.6, py + h * 0.52, pz + jz * 0.6);
        dummy.rotation.set(-0.15, ang - thunderStep * 0.4, -tiltZ * 0.7);
        dummy.scale.set(0.09, Math.max(0.08, h * 0.78), 0.09);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 2 === 0 ? 0xffffff : 0xe9d5ff);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = 0.96 * intensity;
        dfIdx++;
      } else {
        // 'fire': layered flickering voxel flames
        const flicker = 0.72 + 0.45 * Math.abs(Math.sin(vfx.time * (9.5 + (k % 5) * 1.4) + k * 2.1 + i));
        const h = (0.95 + (k % 3) * 0.38) * flicker * edgeScale * intensity;
        const w = (0.48 + (k % 2) * 0.18) * edgeScale * (0.65 + 0.35 * intensity);

        dummy.position.set(px + leanX * h * 0.4, py + h * 0.45, pz);
        dummy.rotation.set(0, ang, -leanX * 0.45);
        dummy.scale.set(w, Math.max(0.08, h), w);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 3 === 0 ? 0xea580c : 0xf97316);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = Math.min(0.95, 0.85 * intensity);
        dfIdx++;

        const ih = h * 0.58;
        const iw = w * 0.55;
        dummy.position.set(px + leanX * ih * 0.25, py + ih * 0.42, pz);
        dummy.rotation.set(0, ang + 0.785, -leanX * 0.25);
        dummy.scale.set(iw, Math.max(0.06, ih), iw);
        dummy.updateMatrix();
        mesh.setMatrixAt(dfIdx, dummy.matrix);
        col.setHex(k % 2 === 0 ? 0xfef08a : 0xfde047);
        mesh.setColorAt(dfIdx, col);
        mesh._alphas[dfIdx] = Math.min(0.98, 0.92 * intensity);
        dfIdx++;
      }
    }

    if (emitAmbient && intensity > 0.25) {
      const ra = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * 0.82;
      const sx = wx + Math.cos(ra) * rx * rr;
      const sz = wz + Math.sin(ra) * rz * rr;
      const sy = getTerrainWorldY ? getTerrainWorldY(sim, sx, sz) : centerGroundY;
      const spCol = elem === 'ice'
        ? SPARK_COLORS.ice
        : elem === 'poison'
          ? SPARK_COLORS.poison
          : elem === 'thunder'
            ? SPARK_COLORS.thunder
            : SPARK_COLORS.flame;
      spawnSparks(vfx, sx, sy + 0.25, sz, spCol, {
        count: 1,
        speed: elem === 'thunder' ? 4.2 : 2.2,
        lift: elem === 'ice' ? 1.8 : 3.6,
        gravity: elem === 'thunder' ? 2.4 : 1.5,
        life: elem === 'thunder' ? 0.3 : 0.45,
      });
      if (elem !== 'thunder' && Math.random() < 0.35 && vfx.smokePuffs.length < MAX_SMOKE) {
        const life = 0.9 + Math.random() * 0.5;
        vfx.smokePuffs.push({
          x: sx,
          y: sy + 0.65,
          z: sz,
          vx: wind * 0.35 + (Math.random() - 0.5) * 0.8,
          vy: elem === 'ice' ? 1.0 + Math.random() * 0.9 : 2.0 + Math.random() * 1.6,
          vz: (Math.random() - 0.5) * 0.8,
          life,
          maxLife: life,
          startSize: 0.32,
          endSize: 0.78,
          colorStart: elem === 'ice' ? 0xe0f2fe : elem === 'poison' ? 0x22c55e : 0x3f3f46,
          colorEnd: elem === 'ice' ? 0x7dd3fc : elem === 'poison' ? 0x14532d : 0x18181b,
          rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
          spin: (Math.random() - 0.5) * 1.2,
        });
      }
    }
  }

  if (emitAmbient && breathingOnTarget && !lowVfx) {
    const tx = gameToWorldX(sim.dragon.fireX);
    const tz = laneToWorldZ(sim.dragon.fireLane);
    const ty = getTerrainWorldY ? getTerrainWorldY(sim, tx, tz) : 0.2;
    const bElem = sim.dragon.fireElement || 'fire';
    const bCol = bElem === 'ice'
      ? SPARK_COLORS.ice
      : bElem === 'poison'
        ? SPARK_COLORS.poison
        : bElem === 'thunder'
          ? SPARK_COLORS.thunder
          : SPARK_COLORS.flame;
    spawnSparks(vfx, tx, ty + 0.35, tz, bCol, {
      count: 5,
      speed: 6.5,
      lift: 4.5,
      life: 0.35,
    });
  }

  flushInstanced(mesh, dfIdx, true, true);
}

export function updateDragonSlayerVfx(vfx, sim, dt, getTerrainWorldY) {
  const mesh = vfx._slayerAuraMesh;
  if (!mesh) return;
  const dummy = vfx._dummy;
  const col = vfx._color;
  const lowVfx = vfx.qualityScale < 0.3;
  let idx = 0;

  // 1. Dragon death golden-violet pillar of light + rising square rings
  if (vfx._slayerBurst) {
    const b = vfx._slayerBurst;
    b.age += dt;
    if (b.age >= b.duration) {
      vfx._slayerBurst = null;
    } else {
      const p = b.age / b.duration;
      const fade = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.86);
      const h = 8 + Math.min(1, p * 2.4) * 32;
      const baseY = b.groundY;

      if (idx + 2 <= MAX_SLAYER_CUBES) {
        // Golden core beam
        const coreW = (1.6 + (1 - p) * 1.1) * fade;
        dummy.position.set(b.x, baseY + h * 0.5, b.z);
        dummy.rotation.set(0, vfx.time * 1.2, 0);
        dummy.scale.set(Math.max(0.08, coreW), h, Math.max(0.08, coreW));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xfef08a);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = fade * 0.62;
        idx++;

        // Outer violet halo beam
        const outerW = coreW * 1.75;
        dummy.position.set(b.x, baseY + h * 0.45, b.z);
        dummy.rotation.set(0, -vfx.time * 0.9, 0);
        dummy.scale.set(Math.max(0.1, outerW), h * 0.88, Math.max(0.1, outerW));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xe879f9);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = fade * 0.28;
        idx++;
      }

      // 3 rising expanding square golden rings around the pillar
      for (let r = 0; r < 3; r++) {
        const rp = (p + r * 0.22) % 1;
        const ry = baseY + rp * 26;
        const rad = 2.6 + rp * 6.4;
        const rAlpha = Math.sin(rp * Math.PI) * fade * 0.85;
        if (rAlpha <= 0.04) continue;
        const angle = vfx.time * (r % 2 === 0 ? 1.8 : -1.8) + r;
        for (let s = 0; s < 4 && idx < MAX_SLAYER_CUBES; s++) {
          const a = angle + s * Math.PI * 0.5;
          dummy.position.set(b.x + Math.cos(a) * rad, ry, b.z + Math.sin(a) * rad);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(0.26, 0.22, rad * 2.0);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(r === 1 ? 0xf0abfc : 0xfbbf24);
          mesh.setColorAt(idx, col);
          mesh._alphas[idx] = rAlpha;
          idx++;
        }
      }
    }
  }

  // 2. Flying dragon-blood soul orbs infusing castle & army
  for (let i = vfx._slayerOrbs.length - 1; i >= 0; i--) {
    const orb = vfx._slayerOrbs[i];
    orb.age += dt;
    const p = Math.min(1, orb.age / orb.duration);
    const x = THREE.MathUtils.lerp(orb.sx, orb.tx, p);
    const z = THREE.MathUtils.lerp(orb.sz, orb.tz, p);
    const y = THREE.MathUtils.lerp(orb.sy, orb.ty, p) + 4 * orb.arc * p * (1 - p);

    if (p >= 1) {
      if (orb.isCastle) {
        spawnWardRing(vfx, orb.tx, orb.ty, orb.tz, 0xfbbf24, 8.5, { duration: 0.9, angle: Math.PI / 4, spin: 1.0 });
        spawnSparks(vfx, orb.tx, orb.ty, orb.tz, SPARK_COLORS.critical, { count: 18, speed: 8.5, lift: 5.5, life: 0.85 });
        spawnIconParticles(vfx, orb.tx, orb.ty + 0.5, orb.tz, 'enchant', 6, { colorHex: 0xfef08a, spread: 3.0, scale: 0.9, vyBase: 2.2 });
      } else {
        spawnWardRing(vfx, orb.tx, orb.ty - 0.6, orb.tz, 0xfbbf24, 2.6, { duration: 0.55, spin: 1.2 });
        spawnSparks(vfx, orb.tx, orb.ty, orb.tz, SPARK_COLORS.critical, { count: 6, speed: 5.5, lift: 3.0, life: 0.55 });
        spawnIconParticles(vfx, orb.tx, orb.ty, orb.tz, 'enchant', 2, { colorHex: 0xfef08a, spread: 1.0, scale: 0.65, vyBase: 1.4, duration: 0.65 });
      }
      vfx._slayerOrbs.splice(i, 1);
      continue;
    }

    if (idx + 2 <= MAX_SLAYER_CUBES) {
      const coreSize = orb.isCastle ? 1.15 : 0.62;
      dummy.position.set(x, y, z);
      dummy.rotation.set(vfx.time * 6 + i, vfx.time * 5, 0);
      dummy.scale.setScalar(coreSize);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(0xfef08a);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = 0.95;
      idx++;

      dummy.position.set(x, y, z);
      dummy.rotation.set(-vfx.time * 4, vfx.time * 3.5 + i, 0.785);
      dummy.scale.setScalar(coreSize * 1.55);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(orb.isCastle ? 0xe879f9 : 0xfbbf24);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = 0.45;
      idx++;
    }

    orb.trailAccum += dt;
    if (!lowVfx && orb.trailAccum >= 0.06 && vfx.sparks.length < MAX_SPARKS - 10) {
      orb.trailAccum = 0;
      spawnSparks(vfx, x, y, z, SPARK_COLORS.critical, { count: 1, speed: 1.2, lift: 0.8, life: 0.3, gravity: 0.4 });
    }
  }

  // 3. Persistent 90s golden-violet ground auras on buffed army + castle crown
  const buff = sim?.dragonSlayerBuff;
  const side = buff?.side;
  const timer = buff?.timer ?? 0;
  if (timer > 0 && (side === 0 || side === 1)) {
    let fade = Math.min(1, timer / 1.5);
    if (timer < 8) fade *= 0.55 + 0.45 * Math.sin(vfx.time * 10);

    // Castle crown above winning side's keep
    const castleX = typeof sim.getCastleX === 'function' ? sim.getCastleX(side === 0) : (side === 0 ? 30 : 370);
    const castleWx = gameToWorldX(castleX);
    const castleTopY = (getTerrainWorldY ? getTerrainWorldY(sim, castleWx, 0) : 5.5) + 18.5;
    const crownRad = 4.6;
    const crownSpin = vfx.time * 1.3;
    for (let s = 0; s < 8 && idx < MAX_SLAYER_CUBES; s++) {
      const a = crownSpin + (s / 8) * Math.PI * 2;
      const yOff = (s % 2 === 0 ? 0.35 : -0.35) + Math.sin(vfx.time * 3.5 + s) * 0.25;
      dummy.position.set(castleWx + Math.cos(a) * crownRad, castleTopY + yOff, Math.sin(a) * crownRad);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(0.32, 0.24, 2.8);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(s % 2 === 0 ? 0xfbbf24 : 0xe879f9);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = 0.78 * fade;
      idx++;
    }
    for (let k = 0; k < 4 && idx < MAX_SLAYER_CUBES; k++) {
      const a = -vfx.time * 1.9 + k * Math.PI * 0.5;
      dummy.position.set(castleWx + Math.cos(a) * (crownRad * 0.85), castleTopY + 1.4 + Math.sin(vfx.time * 4.2 + k) * 0.45, Math.sin(a) * (crownRad * 0.85));
      dummy.rotation.set(0.785, a, 0.785);
      dummy.scale.setScalar(0.55);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(0xfef08a);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = 0.92 * fade;
      idx++;
    }

    // Ground halo beneath every alive buffed unit (including newly recruited units)
    const team = side === 0 ? (sim.leftTeam || []) : (sim.rightTeam || []);
    const segs = lowVfx ? 2 : 4;
    const emitAmbient = (vfx._slayerAmbientAccum += dt) >= 0.11 && !lowVfx && vfx.sparks.length < MAX_SPARKS - 12;
    if (emitAmbient) vfx._slayerAmbientAccum = 0;
    let ambientEmitted = 0;

    for (let i = 0; i < team.length; i++) {
      const u = team[i];
      if (!u?.alive || u.garrisonSlot >= 0 || u.spectating) continue;
      const ux = gameToWorldX(u.x);
      const uz = laneToWorldZ(u.laneOffset + (u.tornado?.drift ?? 0));
      const isRider = u.role === Role.DragonRider;
      const uy = isRider
        ? gameToWorldY(u.flightY ?? 120) - 0.6
        : (getTerrainWorldY ? getTerrainWorldY(sim, ux, uz) : 0.2) + 0.14 + (u.tornado?.lift ?? 0) * 0.2;
      const rad = u.isTroll ? 1.85 : isRider ? 1.65 : u.role === Role.Cavalry ? 1.30 : 0.95;
      const spin = vfx.time * 2.1 + (u.spawnSerial ?? i) * 0.7;

      for (let s = 0; s < segs && idx < MAX_SLAYER_CUBES; s++) {
        const a = spin + (s / segs) * Math.PI * 2;
        dummy.position.set(ux + Math.cos(a) * rad, uy, uz + Math.sin(a) * rad);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.18, 0.10, rad * 1.15);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(s === 3 ? 0xe879f9 : s % 2 === 0 ? 0xfbbf24 : 0xfef08a);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.72 * fade;
        idx++;
      }

      if (emitAmbient && ambientEmitted < 5 && ((i + vfx._slayerUnitCursor) % Math.max(1, Math.floor(team.length / 6)) === 0)) {
        spawnSparks(vfx, ux + (Math.random() - 0.5) * rad, uy + 0.2, uz + (Math.random() - 0.5) * rad * 0.7, SPARK_COLORS.critical, {
          count: 1, speed: 0.9, lift: 2.2, life: 0.42, gravity: -0.4,
        });
        ambientEmitted++;
      }
    }
    if (emitAmbient) {
      vfx._slayerUnitCursor = (vfx._slayerUnitCursor + 3) % Math.max(1, team.length);
    }
  }

  flushInstanced(mesh, idx, true, true);
}

export function updateDragonSwoopVfx(vfx, sim, dt, getTerrainWorldY) {
  const mesh = vfx._swoopCubeMesh;
  if (!mesh) return;
  const dummy = vfx._dummy;
  const col = vfx._color;
  const lowVfx = vfx.qualityScale < 0.3;
  let idx = 0;

  const dragon = sim?.dragon;
  const swoopPhase = dragon?.alive ? (dragon.swoopPhase ?? 'idle') : 'idle';
  const isTelegraph = swoopPhase === 'telegraph';
  const isDive = swoopPhase === 'dive';
  const isPullout = swoopPhase === 'pullout';

  vfx._swoopTrailAccum += dt;
  const emitTrail = vfx._swoopTrailAccum >= 0.045;
  if (emitTrail) vfx._swoopTrailAccum = 0;

  // 1. Telegraph / dive ground lock-on ellipse matching actual swoop radius
  if (isTelegraph || isDive) {
    const cx = gameToWorldX(dragon.swoopX ?? 200);
    const cz = laneToWorldZ(dragon.swoopLane ?? 0);
    const rx = (dragon.swoopRadius ?? 72) * (FIELD_COLUMNS / GAME_WIDTH);
    const rz = laneToWorldZ(dragon.swoopLaneRadius ?? 24);
    const pulse = 0.72 + 0.28 * Math.sin(vfx.time * 16);

    const outerSegs = 20;
    for (let i = 0; i < outerSegs && idx < MAX_SWOOP_CUBES; i++) {
      const a = (i / outerSegs) * Math.PI * 2 + vfx.time * 0.45;
      const px = cx + Math.cos(a) * rx;
      const pz = cz + Math.sin(a) * rz;
      const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.14;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(0.28, 0.18, Math.max(0.9, rx * 0.18));
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(i % 2 === 0 ? 0xe879f9 : 0xf0abfc);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = (isDive ? 0.85 : 0.58) * pulse;
      idx++;
    }

    const shrink = isDive
      ? 0.22 + 0.22 * (Math.sin(vfx.time * 22) * 0.5 + 0.5)
      : 0.35 + 0.65 * Math.min(1, (dragon.swoopPhaseTimer ?? 0) / 0.55);
    const innerSegs = 14;
    for (let i = 0; i < innerSegs && idx < MAX_SWOOP_CUBES; i++) {
      const a = (i / innerSegs) * Math.PI * 2 - vfx.time * 1.1;
      const px = cx + Math.cos(a) * rx * shrink;
      const pz = cz + Math.sin(a) * rz * shrink;
      const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.2;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(0.24, 0.16, Math.max(0.65, rx * shrink * 0.24));
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(0xfdf4ff);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = 0.72 * pulse;
      idx++;
    }

    // Center cross marker
    const cy = (getTerrainWorldY ? getTerrainWorldY(sim, cx, cz) : 0.2) + 0.22;
    for (let k = 0; k < 2 && idx < MAX_SWOOP_CUBES; k++) {
      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, k * Math.PI * 0.5 + vfx.time * 1.5, 0);
      dummy.scale.set(2.4 * pulse, 0.18, 0.28);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(0xf5d0fe);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = 0.85;
      idx++;
    }

    if (emitTrail && isDive && !lowVfx) {
      const dx = gameToWorldX(dragon.x);
      const dy = gameToWorldY(dragon.y);
      const dz = laneToWorldZ(dragon.laneOffset);
      const dir = dragon.swoopDir || 1;
      for (const side of [-1, 1]) {
        spawnSparks(vfx, dx, dy, dz + side * 6.5, SPARK_COLORS.dragon, {
          count: 2, direction: -dir, speed: 5.5, spread: 0.45, lift: 0.8, stretch: 3.4, life: 0.34, gravity: 0.6,
        });
      }
      const ga = Math.random() * Math.PI * 2;
      const gr = Math.sqrt(Math.random()) * 0.75;
      const gx = cx + Math.cos(ga) * rx * gr;
      const gz = cz + Math.sin(ga) * rz * gr;
      const gy = getTerrainWorldY ? getTerrainWorldY(sim, gx, gz) : 0.2;
      spawnSparks(vfx, gx, gy + 0.25, gz, SPARK_COLORS.wind, {
        count: 1, speed: 2.0, lift: 2.6, life: 0.3, gravity: 1.0,
      });
    }
  } else if (emitTrail && isPullout && !lowVfx) {
    const dx = gameToWorldX(dragon.x);
    const dy = gameToWorldY(dragon.y);
    const dz = laneToWorldZ(dragon.laneOffset);
    const dir = dragon.swoopDir || 1;
    for (const side of [-1, 1]) {
      spawnSparks(vfx, dx - dir * 1.5, dy - 1.0, dz + side * 5.0, SPARK_COLORS.dragon, {
        count: 1, direction: -dir, speed: 4.5, spread: 0.6, lift: -1.8, stretch: 2.8, life: 0.28, gravity: 0.5,
      });
    }
  }

  // 2. Ground shockwaves + rising 3D spiral wind ribbons for active swoop waves
  for (let w = vfx._swoopWaves.length - 1; w >= 0; w--) {
    const wave = vfx._swoopWaves[w];
    wave.age += dt;
    if (wave.age >= wave.duration) {
      vfx._swoopWaves.splice(w, 1);
      continue;
    }
    const p = wave.age / wave.duration;

    // Primary expanding shockwave ring
    if (p < 0.65) {
      const sp = p / 0.65;
      const exp = 0.14 + 0.92 * (1 - (1 - sp) ** 2);
      const segs = 22;
      const alpha = (1 - sp) * 0.9;
      for (let i = 0; i < segs && idx < MAX_SWOOP_CUBES; i++) {
        const a = (i / segs) * Math.PI * 2;
        const px = wave.x + Math.cos(a) * wave.rx * exp;
        const pz = wave.z + Math.sin(a) * wave.rz * exp;
        const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.35 + sp * 0.9;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.38, 0.35 * (1 - sp * 0.5), Math.max(0.9, wave.rx * exp * 0.22));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(i % 2 === 0 ? 0xf5f3ff : 0xe879f9);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = alpha;
        idx++;
      }
    }

    // Secondary delayed dust wind wave
    const dp = (wave.age - 0.08) / (wave.duration * 0.55);
    if (dp > 0 && dp < 1) {
      const exp = 0.12 + 0.85 * (1 - (1 - dp) ** 2);
      const segs = 16;
      const alpha = (1 - dp) * 0.62;
      for (let i = 0; i < segs && idx < MAX_SWOOP_CUBES; i++) {
        const a = (i / segs) * Math.PI * 2 + 0.2;
        const px = wave.x + Math.cos(a) * wave.rx * exp;
        const pz = wave.z + Math.sin(a) * wave.rz * exp;
        const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.24 + dp * 0.6;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.55, 0.42 * (1 - dp * 0.4), Math.max(1.0, wave.rx * exp * 0.26));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xd6c7b2);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = alpha;
        idx++;
      }
    }

    // 3D spiral rising wind ribbons up to ~24 world units
    const ribbons = lowVfx ? 22 : 44;
    const baseGroundY = getTerrainWorldY ? getTerrainWorldY(sim, wave.x, wave.z) : 0.2;
    for (let i = 0; i < ribbons && idx < MAX_SWOOP_CUBES; i++) {
      const phase = i / ribbons;
      const heightNorm = Math.min(1, p * 1.18 + phase * 0.32 - 0.12);
      if (heightNorm <= 0 || heightNorm >= 1) continue;
      const a = phase * Math.PI * 2 * 3 + wave.age * 5.2 * wave.dir;
      const rScale = 0.28 + 0.66 * (0.35 + 0.65 * Math.sin(heightNorm * Math.PI * 0.85));
      const px = wave.x + Math.cos(a) * wave.rx * rScale;
      const pz = wave.z + Math.sin(a) * wave.rz * rScale;
      const py = baseGroundY + 0.8 + heightNorm * 24;
      const fade = Math.sin(heightNorm * Math.PI) * (1 - p * 0.72);
      if (fade <= 0.04) continue;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0.18, -a, 0.22 * wave.dir);
      dummy.scale.set(0.28 + fade * 0.24, 0.22 + fade * 0.18, 1.55 + heightNorm * 1.8);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.setHex(i % 3 === 0 ? 0xf5f3ff : i % 3 === 1 ? 0xddd6fe : 0xe879f9);
      mesh.setColorAt(idx, col);
      mesh._alphas[idx] = Math.min(0.88, fade * 0.88);
      idx++;
    }
  }

  // 3. Throttled wind-streak trails beneath airborne swooped victims
  if (emitTrail && !lowVfx && vfx.sparks.length < MAX_SPARKS - 12) {
    const left = sim?.leftTeam || [];
    const right = sim?.rightTeam || [];
    const total = left.length + right.length;
    if (total > 0) {
      let emitted = 0;
      for (let step = 0; step < total && emitted < 6; step++) {
        const pos = (vfx._swoopVictimCursor + step) % total;
        const unit = pos < left.length ? left[pos] : right[pos - left.length];
        if (!unit?.alive || !(unit.tornado?.bossSwoop > 0) || unit.tornado.lift <= 3) continue;
        const ux = gameToWorldX(unit.x);
        const uy = gameToWorldY(unit.groundY) + unit.tornado.lift * 0.2;
        const uz = laneToWorldZ(unit.laneOffset + unit.tornado.drift);
        spawnSparks(vfx, ux, uy - 0.35, uz, pos % 2 === 0 ? SPARK_COLORS.wind : SPARK_COLORS.dragon, {
          count: 1, speed: 1.8, lift: -1.5, stretch: 2.2, life: 0.28, gravity: 0.4,
        });
        emitted++;
      }
      vfx._swoopVictimCursor = (vfx._swoopVictimCursor + 7) % total;
    }
  }

  flushInstanced(mesh, idx, true, true);
}
