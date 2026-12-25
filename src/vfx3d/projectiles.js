import * as THREE from 'three';
import {
  MAX_CROWD_STONES,
  ArrowKind,
  ARROW_MAGIC_ELEMENT,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  gameToWorldX,
  worldToGameX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  MAX_SPARKS,
  MAX_SMOKE,
  MAX_MAGE_BEAMS,
  MAX_TRAIL_CUBES,
  MAX_CROWD_TRAIL_SEGMENTS,
  CROWD_PEBBLE_RADIUS,
  CROWD_PEBBLE_COLORS,
  CROWD_TRAIL_SECONDS,
  MAGE_ARC_CUBES,
  MAGE_TRAIL_SEGMENTS,
  MAGE_VISUALS,
  MAGE_ORB_PALETTES,
  createSquareFrame,
  flushInstanced,
  spawnIconParticles,
  spawnWardRing,
  spawnSparks,
} from './primitives.js';
import { buildOrbGlowTexture } from './textures.js';
import { spawnThunderbolt } from './impacts.js';

export function sampleCrowdStone(out, start, end, peak, progress) {
  out.lerpVectors(start, end, progress);
  out.y += 4 * peak * progress * (1 - progress);
}

export function initProjectilePools(vfx) {
  // 4. Mage Attack VFX (glowing firework magic orb + smooth trajectory line + ember beads + bloom impact)
  vfx._texOrbGlow = buildOrbGlowTexture();
  vfx.mageBeamPool = [];
  for (let i = 0; i < MAX_MAGE_BEAMS; i++) {
    const g = new THREE.Group();

    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const arcCubes = [];
    for (let c = 0; c < MAGE_ARC_CUBES; c++) {
      const cube = new THREE.Mesh(vfx._unitCubeGeo, arcMat);
      g.add(cube);
      arcCubes.push(cube);
    }

    // Glowing magic orb core + outer halo + spinning energy ring + radial billboard glow
    const fireCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const fireCore = new THREE.Mesh(vfx._unitCubeGeo, fireCoreMat);
    const fireHaloMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const fireHalo = new THREE.Mesh(vfx._unitCubeGeo, fireHaloMat);
    const orbRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const orbRing = createSquareFrame(vfx._squareBarGeo, orbRingMat, 1);
    const orbGlowMat = new THREE.SpriteMaterial({
      map: vfx._texOrbGlow,
      color: 0xf97316,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const orbGlow = new THREE.Sprite(orbGlowMat);
    orbGlow.renderOrder = 6;

    // Cast flare voxel cube at staff tip
    const flareMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const castFlare = new THREE.Mesh(vfx._unitCubeGeo, flareMat);

    // Impact voxel flash cube + expanding square frame at target
    const starMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const star = new THREE.Mesh(vfx._unitCubeGeo, starMat);
    const impRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const impRing = createSquareFrame(vfx._squareBarGeo, impRingMat, 1);

    g.add(fireCore, fireHalo, orbRing, orbGlow, castFlare, star, impRing);
    g.visible = false;
    vfx.group.add(g);
    vfx.mageBeamPool.push({
      g,
      arcCubes,
      arcMat,
      fireCore,
      fireCoreMat,
      fireHalo,
      fireHaloMat,
      orbRing,
      orbRingMat,
      orbGlow,
      orbGlowMat,
      castFlare,
      flareMat,
      star,
      starMat,
      impRing,
      impRingMat,
      active: false,
      age: 0,
      flightDuration: 0.42,
      fadeDuration: 0.52,
      impacted: false,
      element: MagicElement.Fire,
      side: 0,
      attack: true,
      sx: 0,
      sy: 0,
      sz: 0,
      midX: 0,
      midY: 0,
      midZ: 0,
      ex: 0,
      ey: 0,
      ez: 0,
      sparkAccum: 0,
      smokeAccum: 0,
      seed: 0,
      swirlAmp: 0,
    });
  }

  // Batched glowing firework trajectory lines for all active mage orbs
  const mageTrailVertexCapacity = MAX_MAGE_BEAMS * MAGE_TRAIL_SEGMENTS * 2;
  const mageTrailGeo = new THREE.BufferGeometry();
  mageTrailGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(mageTrailVertexCapacity * 3), 3).setUsage(THREE.DynamicDrawUsage)
  );
  mageTrailGeo.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(mageTrailVertexCapacity * 4), 4).setUsage(THREE.DynamicDrawUsage)
  );
  mageTrailGeo.setDrawRange(0, 0);
  const mageTrailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  vfx.mageTrailLines = new THREE.LineSegments(mageTrailGeo, mageTrailMat);
  vfx.mageTrailLines.frustumCulled = false;
  vfx.group.add(vfx.mageTrailLines);
  vfx._lastTerrainSampler = null;
  vfx._lastSpectatorSampler = null;
  vfx._magePtA = new THREE.Vector3();
  vfx._magePtB = new THREE.Vector3();
  vfx._mageColorA = new THREE.Color();
  vfx._mageColorB = new THREE.Color();

  // 11. Blocky projectile trail voxel cubes (arrow pixel dots / rising flame cubes / boulder smoke cubes)
  const trailGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  vfx.trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, MAX_TRAIL_CUBES);
  vfx.trailMesh.count = 0;
  vfx.trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.trailMesh.frustumCulled = false;
  vfx.group.add(vfx.trailMesh);

  const pebbleGeo = new THREE.IcosahedronGeometry(CROWD_PEBBLE_RADIUS, 0);
  const pebbleMat = new THREE.MeshLambertMaterial();
  vfx.crowdPebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, MAX_CROWD_STONES);
  vfx.crowdPebbleMesh.count = 0;
  vfx.crowdPebbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.crowdPebbleMesh.frustumCulled = false;
  vfx.group.add(vfx.crowdPebbleMesh);

  // Keep the flying pebble visible at a distance without scaling up its 3D model.
  const markerGeo = new THREE.BufferGeometry();
  for (const attribute of ['position', 'color']) {
    markerGeo.setAttribute(attribute, new THREE.BufferAttribute(new Float32Array(MAX_CROWD_STONES * 3), 3)
      .setUsage(THREE.DynamicDrawUsage));
  }
  markerGeo.setDrawRange(0, 0);
  const markerMat = new THREE.PointsMaterial({
    size: 5,
    sizeAttenuation: false,
    vertexColors: true,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  vfx.crowdPebbleMarkers = new THREE.Points(markerGeo, markerMat);
  vfx.crowdPebbleMarkers.frustumCulled = false;
  vfx.group.add(vfx.crowdPebbleMarkers);

  const trailVertexCapacity = MAX_CROWD_STONES * MAX_CROWD_TRAIL_SEGMENTS * 2;
  const pebbleTrailGeo = new THREE.BufferGeometry();
  pebbleTrailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailVertexCapacity * 3), 3)
    .setUsage(THREE.DynamicDrawUsage));
  pebbleTrailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(trailVertexCapacity * 4), 4)
    .setUsage(THREE.DynamicDrawUsage));
  pebbleTrailGeo.setDrawRange(0, 0);
  const pebbleTrailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.56,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  vfx.crowdPebbleTrail = new THREE.LineSegments(pebbleTrailGeo, pebbleTrailMat);
  vfx.crowdPebbleTrail.frustumCulled = false;
  vfx.group.add(vfx.crowdPebbleTrail);
  vfx._crowdArcStart = new THREE.Vector3();
  vfx._crowdArcEnd = new THREE.Vector3();
  vfx._crowdArcPoint = new THREE.Vector3();
  vfx._trailSpawnAccum = 0;
  vfx._elementalAmbientTimer = 0;
}

export function resetProjectilePools(vfx) {
  vfx._elementalAmbientTimer = 0;
  for (const b of vfx.mageBeamPool) {
    b.active = false;
    b.g.visible = false;
  }
  vfx.mageTrailLines.geometry.setDrawRange(0, 0);
}

export function disposeProjectilePools(vfx) {
  vfx.trailMesh.geometry.dispose();
  vfx.trailMesh.material.dispose();
  vfx.crowdPebbleMesh.geometry.dispose();
  vfx.crowdPebbleMesh.material.dispose();
  vfx.crowdPebbleMesh.dispose();
  vfx.crowdPebbleMarkers.geometry.dispose();
  vfx.crowdPebbleMarkers.material.dispose();
  vfx.crowdPebbleTrail.geometry.dispose();
  vfx.crowdPebbleTrail.material.dispose();
  vfx._texOrbGlow?.dispose();
  vfx.mageBeamPool.forEach((b) => {
    b.arcMat.dispose();
    b.fireCoreMat.dispose();
    b.fireHaloMat.dispose();
    b.orbRingMat.dispose();
    b.orbGlowMat.dispose();
    b.flareMat.dispose();
    b.starMat.dispose();
    b.impRingMat.dispose();
  });
  vfx.mageTrailLines.geometry.dispose();
  vfx.mageTrailLines.material.dispose();
}

export function spawnMagicImpact(vfx, wx, wy, wz, element, side, terrain = false) {
  const visual = MAGE_VISUALS[element] || MAGE_VISUALS[MagicElement.Fire];
  const colors = visual.colors;
  switch (element) {
    case MagicElement.Fire:
      spawnSparks(vfx, wx, wy, wz, colors, { count: 15, speed: 6, lift: 8, stretch: 2.2, gravity: -1.2, life: 0.66, size: 1.35 });
      spawnWardRing(vfx, wx, wy, wz, colors[1], 3.4, { duration: 0.46 });
      break;
    case MagicElement.Ice:
      spawnSparks(vfx, wx, wy, wz, colors, { count: 14, speed: 5.8, lift: 6.2, stretch: 3.8, life: 0.58, size: 1.22 });
      spawnWardRing(vfx, wx, wy + 0.15, wz, colors[1], 3.2, { duration: 0.6, angle: Math.PI / 4 });
      break;
    case MagicElement.Poison:
      spawnSparks(vfx, wx, wy, wz, colors, { count: 13, speed: 2.5, lift: 2.4, gravity: -1.4, life: 1.0, size: 1.45 });
      spawnWardRing(vfx, wx, wy - 0.45, wz, colors[1], 3.0, { duration: 0.9, angle: Math.PI / 4, spin: 0.75 });
      break;
    case MagicElement.Earth:
      spawnWardRing(vfx, wx, wy - 0.35, wz, colors[0], 4.2, { duration: 0.54 });
      spawnSparks(vfx, wx, wy, wz, colors, { count: 16, speed: 6, lift: 6.5, gravity: 17, size: 1.8, life: 0.64 });
      break;
    case MagicElement.Wind:
      spawnSparks(vfx, wx, wy, wz, colors, { count: 15, direction: side === 1 ? -1 : 1, spread: 0.85, speed: 13, lift: 1.4, stretch: 5.5, gravity: 1.5, life: 0.48 });
      spawnWardRing(vfx, wx, wy + 0.15, wz, colors[1], terrain ? 5.5 : 3.7, { duration: 0.58, vertical: !terrain, spin: 3.2 });
      break;
    case MagicElement.Thunder:
      if (terrain) {
        spawnThunderbolt(vfx, wx, wy, wz, colors[1], true);
        return;
      }
      spawnSparks(vfx, wx, wy, wz, colors, { count: 10, speed: 6, lift: 5, stretch: 3.8, life: 0.32 });
      spawnWardRing(vfx, wx, wy + 0.2, wz, colors[1], 3.0, { duration: 0.4, vertical: true, angle: Math.PI / 4 });
      break;
  }
  spawnIconParticles(vfx, wx, wy + 0.3, wz, visual.icon, 4, { spread: 1.5, scale: 0.95, vyBase: 1.6, duration: 0.85 });
}

export function sampleMageOrbArc(out, slot, t) {
  const omt = 1 - t;
  const x = omt * omt * slot.sx + 2 * omt * t * slot.midX + t * t * slot.ex;
  let y = omt * omt * slot.sy + 2 * omt * t * slot.midY + t * t * slot.ey;
  let z = omt * omt * slot.sz + 2 * omt * t * slot.midZ + t * t * slot.ez;
  const env = Math.sin(t * Math.PI) * slot.swirlAmp;
  y += Math.sin(t * 14 + slot.seed) * env * 0.45;
  z += Math.cos(t * 12 + slot.seed * 1.3) * env * 0.65;
  out.set(x, y, z);
}

export function spawnMageOrb(vfx, payload, sim, getGroundY) {
  const limit = Math.max(4, Math.round(MAX_MAGE_BEAMS * vfx.qualityScale));
  let slot = null;
  for (let i = 0; i < limit; i++) {
    if (!vfx.mageBeamPool[i].active) {
      slot = vfx.mageBeamPool[i];
      break;
    }
  }
  if (!slot) {
    slot = vfx.mageBeamPool[0];
    for (let i = 1; i < limit; i++) {
      if (vfx.mageBeamPool[i].age > slot.age) slot = vfx.mageBeamPool[i];
    }
  }

  const element = payload.element ?? MagicElement.Fire;
  const appearance = MAGE_VISUALS[element] || MAGE_VISUALS[MagicElement.Fire];
  const colors = MAGE_ORB_PALETTES[element] || MAGE_ORB_PALETTES[MagicElement.Fire];
  const facing = payload.facing || (payload.side === 1 ? -1 : 1);
  const mx = gameToWorldX(payload.fromX);
  const mz = laneToWorldZ(payload.fromLaneOffset ?? 0);
  let baseY;
  if (payload.spectating && vfx._lastSpectatorSampler && sim?.fieldSpectators) {
    const spec = sim.fieldSpectators.find((u) => u?.alive && Math.abs(u.x - payload.fromX) < 1.5);
    baseY = spec ? vfx._lastSpectatorSampler(spec) : undefined;
  }
  if (baseY === undefined && vfx._lastTerrainSampler) {
    baseY = vfx._lastTerrainSampler(sim, mx, mz);
  }
  if (baseY === undefined) {
    baseY = payload.fromY !== undefined ? gameToWorldY(payload.fromY) : getGroundY(mx, mz);
  }

  const sx = mx + facing * 0.65;
  const sy = baseY + 2.75;
  const sz = mz;
  const ez = laneToWorldZ(payload.laneOffset ?? 0);
  const ex = gameToWorldX(payload.x ?? payload.fromX);
  const ey = (payload.y !== undefined ? gameToWorldY(payload.y) : getGroundY(ex, ez)) + 0.45;
  const dist = Math.hypot(ex - sx, ez - sz);
  const isAttack = payload.attack !== false;
  const arcFactor = isAttack ? Math.max(0.32, appearance.arc * 1.65) : Math.max(0.22, appearance.arc);
  const arcLift = Math.max(2.6, dist * arcFactor) + (Math.random() - 0.5) * 1.1;

  slot.active = true;
  slot.age = 0;
  slot.flightDuration = Math.max(0.46, Math.min(0.72, 0.34 + dist * 0.015));
  slot.fadeDuration = 0.52;
  slot.impacted = false;
  slot.element = element;
  slot.side = payload.side ?? 0;
  slot.attack = isAttack;
  slot.sx = sx;
  slot.sy = sy;
  slot.sz = sz;
  slot.midX = (sx + ex) * 0.5;
  slot.midY = Math.max(sy, ey) + arcLift;
  slot.midZ = (sz + ez) * 0.5 + (Math.random() - 0.5) * 1.1;
  slot.ex = ex;
  slot.ey = ey;
  slot.ez = ez;
  slot.sparkAccum = 0;
  slot.smokeAccum = 0;
  slot.seed = Math.random() * Math.PI * 2;
  slot.swirlAmp = isAttack ? 0.38 : 0.18;
  slot.g.visible = true;

  spawnSparks(vfx, sx, sy, sz, colors, {
    count: 6,
    direction: facing,
    spread: 1.1,
    speed: 6.2,
    lift: 4.5,
    stretch: 2.2,
    gravity: 7,
    life: 0.34,
    size: 0.9,
  });
  if (vfx.qualityScale >= 0.5) {
    for (let i = 0; i < 2; i++) {
      if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
      const life = 0.36 + Math.random() * 0.2;
      vfx.smokePuffs.push({
        x: sx + (Math.random() - 0.5) * 0.25,
        y: sy + (Math.random() - 0.5) * 0.25,
        z: sz + (Math.random() - 0.5) * 0.25,
        vx: facing * (1.2 + Math.random() * 1.2) + (Math.random() - 0.5) * 0.8,
        vy: 0.8 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 1.0,
        life,
        maxLife: life,
        startSize: 0.18,
        endSize: 0.58,
        colorStart: colors[1],
        colorEnd: 0x94a3b8,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 1.5,
      });
    }
  }
}

export function spawnFireworkBurst(vfx, wx, wy, wz, colors, isAttack) {
  const count = Math.max(6, Math.round((isAttack ? 20 : 10) * vfx.qualityScale));
  for (let i = 0; i < count; i++) {
    if (vfx.sparks.length >= MAX_SPARKS) vfx.sparks.shift();
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 7.5 + Math.random() * 5.0;
    const sinP = Math.sin(phi);
    const life = 0.55 + Math.random() * 0.3;
    vfx.sparks.push({
      x: wx,
      y: wy,
      z: wz,
      vx: Math.cos(theta) * sinP * speed,
      vy: Math.cos(phi) * speed + 1.4,
      vz: Math.sin(theta) * sinP * speed,
      life,
      maxLife: life,
      size: (isAttack ? 1.15 : 0.85) * (0.75 + Math.random() * 0.5),
      stretch: 2.6 + Math.random() * 1.0,
      gravity: 8.5,
      drag: 3.2 + Math.random() * 1.0,
      colorStart: colors[0],
      colorMid: colors[1],
      colorEnd: colors[2],
    });
  }
  spawnWardRing(vfx, wx, wy, wz, colors[0], isAttack ? 2.6 : 1.8, { duration: 0.38, vertical: true });
}

export function updateMageOrbs(vfx, dt, sim, getTerrainWorldY, getSpectatorY) {
  vfx._lastTerrainSampler = getTerrainWorldY;
  vfx._lastSpectatorSampler = getSpectatorY;

  const trailGeo = vfx.mageTrailLines.geometry;
  const posAttr = trailGeo.getAttribute('position');
  const colAttr = trailGeo.getAttribute('color');
  const positions = posAttr.array;
  const vColors = colAttr.array;
  const lowVfx = vfx.qualityScale < 0.3;
  const medVfx = vfx.qualityScale < 0.8;
  const segCount = lowVfx ? 8 : medVfx ? 14 : MAGE_TRAIL_SEGMENTS;
  const trailCount = Math.max(4, Math.round(MAGE_ARC_CUBES * vfx.qualityScale));
  const ptA = vfx._magePtA;
  const ptB = vfx._magePtB;
  const cStart = vfx._mageColorA;
  const cEnd = vfx._mageColorB;
  let vertIdx = 0;
  const maxVerts = MAX_MAGE_BEAMS * MAGE_TRAIL_SEGMENTS * 2;
  const sparkStep = 0.028 / Math.max(0.35, vfx.qualityScale);

  for (let i = 0; i < MAX_MAGE_BEAMS; i++) {
    const slot = vfx.mageBeamPool[i];
    if (!slot.active) {
      slot.g.visible = false;
      continue;
    }

    slot.age += dt;
    if (slot.age >= slot.flightDuration + slot.fadeDuration) {
      slot.active = false;
      slot.g.visible = false;
      continue;
    }

    const colors = MAGE_ORB_PALETTES[slot.element] || MAGE_ORB_PALETTES[MagicElement.Fire];
    const [coreColor, glowColor, tailColor] = colors;
    const inFlight = slot.age < slot.flightDuration;
    const progress = Math.min(1, slot.age / slot.flightDuration);
    const fadeP = inFlight ? 0 : Math.min(1, (slot.age - slot.flightDuration) / slot.fadeDuration);
    const earth = slot.element === MagicElement.Earth;
    const poison = slot.element === MagicElement.Poison;
    const ice = slot.element === MagicElement.Ice;
    const wind = slot.element === MagicElement.Wind;

    if (!slot.impacted && !inFlight) {
      slot.impacted = true;
      spawnMagicImpact(vfx, slot.ex, slot.ey, slot.ez, slot.element, slot.side, false);
      spawnFireworkBurst(vfx, slot.ex, slot.ey, slot.ez, colors, slot.attack);
    }

    if (inFlight) {
      const castFade = Math.max(0, 1 - progress / 0.35);
      slot.castFlare.position.set(slot.sx, slot.sy, slot.sz);
      slot.castFlare.rotation.set(vfx.time * 5.0, vfx.time * 6.5, 0);
      slot.castFlare.scale.setScalar(0.5 + castFade * 0.75);
      slot.flareMat.color.setHex(glowColor);
      slot.flareMat.opacity = castFade * 0.95;
      slot.castFlare.visible = castFade > 0.02;

      sampleMageOrbArc(ptA, slot, progress);
      const pulse = (earth ? 1.25 : poison ? 1.05 : 1.15) + Math.sin(vfx.time * 18 + i) * 0.14;
      slot.fireCore.position.copy(ptA);
      slot.fireCore.rotation.set(vfx.time * 7, vfx.time * 9, vfx.time * 5);
      slot.fireCore.scale.set(pulse * (wind || ice ? 1.5 : 1), pulse * (wind ? 0.65 : 1), pulse);
      slot.fireCoreMat.color.setHex(coreColor);
      slot.fireCoreMat.opacity = 1.0;
      slot.fireCore.visible = true;

      slot.fireHalo.position.copy(ptA);
      slot.fireHalo.rotation.set(-vfx.time * 4, vfx.time * 5, 0);
      slot.fireHalo.scale.copy(slot.fireCore.scale).multiplyScalar(1.72);
      slot.fireHaloMat.color.setHex(glowColor);
      slot.fireHaloMat.opacity = 0.72;
      slot.fireHalo.visible = true;

      slot.orbRing.position.copy(ptA);
      slot.orbRing.rotation.set(vfx.time * 6 + slot.seed, vfx.time * 8, vfx.time * 5);
      const ringSz = 1.55 + Math.sin(vfx.time * 16 + i) * 0.2;
      slot.orbRing.scale.set(ringSz, ringSz, ringSz);
      slot.orbRingMat.color.setHex(glowColor);
      slot.orbRingMat.opacity = 0.96;
      slot.orbRing.visible = true;

      const glowSz = 3.4 + Math.sin(vfx.time * 18 + i) * 0.45;
      slot.orbGlow.position.copy(ptA);
      slot.orbGlow.scale.set(glowSz, glowSz, 1);
      slot.orbGlowMat.color.setHex(glowColor);
      slot.orbGlowMat.opacity = 0.92;
      slot.orbGlow.visible = true;

      slot.arcMat.color.setHex(glowColor);
      slot.arcMat.opacity = 0.92;
      const beadStart = Math.max(0, progress - 0.32);
      for (let c = 0; c < slot.arcCubes.length; c++) {
        const cube = slot.arcCubes[c];
        cube.visible = c < trailCount;
        if (!cube.visible) continue;
        const frac = c / Math.max(1, trailCount - 1);
        sampleMageOrbArc(cube.position, slot, beadStart + (progress - beadStart) * frac);
        const sz = 0.18 + frac * 0.28;
        cube.rotation.set(vfx.time * 4 + c, vfx.time * 5 + c, c);
        cube.scale.setScalar(sz);
      }

      slot.star.visible = false;
      slot.impRing.visible = false;

      slot.sparkAccum += dt;
      while (slot.sparkAccum >= sparkStep) {
        slot.sparkAccum -= sparkStep;
        if (vfx.sparks.length >= MAX_SPARKS) vfx.sparks.shift();
        const life = 0.36 + Math.random() * 0.26;
        vfx.sparks.push({
          x: ptA.x + (Math.random() - 0.5) * 0.2,
          y: ptA.y + (Math.random() - 0.5) * 0.2,
          z: ptA.z + (Math.random() - 0.5) * 0.2,
          vx: (Math.random() - 0.5) * 2.6,
          vy: -0.6 + (Math.random() - 0.5) * 2.4,
          vz: (Math.random() - 0.5) * 2.6,
          life,
          maxLife: life,
          size: 0.72 + Math.random() * 0.45,
          stretch: 1.8 + Math.random() * 0.8,
          gravity: 6.5,
          drag: 2.2,
          colorStart: coreColor,
          colorMid: glowColor,
          colorEnd: tailColor,
        });
      }

      if (vfx.qualityScale >= 0.5) {
        slot.smokeAccum += dt;
        if (slot.smokeAccum >= 0.075) {
          slot.smokeAccum -= 0.075;
          if (vfx.smokePuffs.length >= MAX_SMOKE) vfx.smokePuffs.shift();
          const life = 0.42 + Math.random() * 0.2;
          vfx.smokePuffs.push({
            x: ptA.x,
            y: ptA.y,
            z: ptA.z,
            vx: (Math.random() - 0.5) * 0.7,
            vy: 0.5 + Math.random() * 0.8,
            vz: (Math.random() - 0.5) * 0.7,
            life,
            maxLife: life,
            startSize: 0.14,
            endSize: 0.48,
            colorStart: glowColor,
            colorEnd: 0x64748b,
            rot: Math.random() * Math.PI,
            spin: (Math.random() - 0.5) * 1.2,
          });
        }
      }
    } else {
      slot.castFlare.visible = false;
      slot.fireCore.visible = false;
      slot.fireHalo.visible = false;
      slot.orbRing.visible = false;
      for (let c = 0; c < slot.arcCubes.length; c++) slot.arcCubes[c].visible = false;

      const flashP = Math.min(1, fadeP / 0.45);
      const flashAlpha = (1 - flashP) * (1 - flashP);
      const flashSz = 2.6 + flashP * 3.4;
      slot.orbGlow.position.set(slot.ex, slot.ey, slot.ez);
      slot.orbGlow.scale.set(flashSz, flashSz, 1);
      slot.orbGlowMat.color.setHex(glowColor);
      slot.orbGlowMat.opacity = flashAlpha * 0.9;
      slot.orbGlow.visible = flashAlpha > 0.02;

      const impP = Math.min(1, fadeP / 0.55);
      const impAlpha = Math.max(0, 1 - impP);
      slot.star.position.set(slot.ex, slot.ey, slot.ez);
      slot.star.rotation.set(vfx.time * 5.2, vfx.time * 3.6, 0);
      slot.star.scale.setScalar(0.38 + impP * (earth ? 1.15 : 0.95));
      slot.starMat.color.setHex(coreColor);
      slot.starMat.opacity = impAlpha * 0.9;
      slot.star.visible = impAlpha > 0.02;

      slot.impRing.position.set(slot.ex, slot.ey - 0.15, slot.ez);
      const ringScale = 0.42 + impP * 2.1;
      slot.impRing.scale.set(ringScale, 1, ringScale);
      slot.impRingMat.color.setHex(glowColor);
      slot.impRingMat.opacity = impAlpha * 0.78;
      slot.impRing.visible = impAlpha > 0.02;
    }

    slot.g.visible = true;

    // Append glowing shooting trajectory line segments
    const tStart = inFlight ? Math.max(0, progress - 0.88) : Math.min(0.98, 0.12 + fadeP * 0.88);
    const tEnd = inFlight ? progress : 1.0;
    const lineAlpha = inFlight ? 0.95 : (1 - fadeP) * (1 - fadeP) * 0.85;
    if (tEnd > tStart + 0.005 && lineAlpha > 0.01 && vertIdx + segCount * 2 <= maxVerts) {
      cStart.setHex(tailColor);
      cEnd.setHex(glowColor);
      for (let s = 0; s < segCount; s++) {
        const f0 = s / segCount;
        const f1 = (s + 1) / segCount;
        sampleMageOrbArc(ptA, slot, tStart + (tEnd - tStart) * f0);
        sampleMageOrbArc(ptB, slot, tStart + (tEnd - tStart) * f1);
        const a0 = f0 * f0 * lineAlpha;
        const a1 = f1 * f1 * lineAlpha;

        const p0 = vertIdx * 3;
        positions[p0] = ptA.x;
        positions[p0 + 1] = ptA.y;
        positions[p0 + 2] = ptA.z;
        const p1 = (vertIdx + 1) * 3;
        positions[p1] = ptB.x;
        positions[p1 + 1] = ptB.y;
        positions[p1 + 2] = ptB.z;

        const k0 = vertIdx * 4;
        if (f0 < 0.78) {
          const m = f0 / 0.78;
          vColors[k0] = cStart.r + (cEnd.r - cStart.r) * m;
          vColors[k0 + 1] = cStart.g + (cEnd.g - cStart.g) * m;
          vColors[k0 + 2] = cStart.b + (cEnd.b - cStart.b) * m;
        } else {
          const m = (f0 - 0.78) / 0.22;
          const headCol = vfx._color.setHex(coreColor);
          vColors[k0] = cEnd.r + (headCol.r - cEnd.r) * m;
          vColors[k0 + 1] = cEnd.g + (headCol.g - cEnd.g) * m;
          vColors[k0 + 2] = cEnd.b + (headCol.b - cEnd.b) * m;
        }
        vColors[k0 + 3] = a0;

        const k1 = (vertIdx + 1) * 4;
        if (f1 < 0.78) {
          const m = f1 / 0.78;
          vColors[k1] = cStart.r + (cEnd.r - cStart.r) * m;
          vColors[k1 + 1] = cStart.g + (cEnd.g - cStart.g) * m;
          vColors[k1 + 2] = cStart.b + (cEnd.b - cStart.b) * m;
        } else {
          const m = (f1 - 0.78) / 0.22;
          const headCol = vfx._color.setHex(coreColor);
          vColors[k1] = cEnd.r + (headCol.r - cEnd.r) * m;
          vColors[k1 + 1] = cEnd.g + (headCol.g - cEnd.g) * m;
          vColors[k1 + 2] = cEnd.b + (headCol.b - cEnd.b) * m;
        }
        vColors[k1 + 3] = a1;

        vertIdx += 2;
      }
    }
  }

  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
  trailGeo.setDrawRange(0, vertIdx);
}

export function spawnElementalTerrainAmbient(vfx, sim, getTerrainWorldY) {
  const radius = gameToWorldX(ELEMENTAL_TERRAIN_RADIUS) - gameToWorldX(0);
  const ground = (x, z) => getTerrainWorldY?.(sim, x, z) ?? gameToWorldY(sim.terrainY[Math.round(worldToGameX(x))]);
  for (let side = 0; side < 2; side++) {
    const element = sim.elementalTerrain?.[side];
    const visual = MAGE_VISUALS[element];
    if (!visual || element === MagicElement.Earth) continue;
    const worldX = gameToWorldX(ELEMENTAL_TERRAIN_CENTERS[side]);
    const { colors, icon } = visual;
    if (element === MagicElement.Wind) {
      const y = ground(worldX, 0);
      spawnWardRing(vfx, worldX, y + 0.65, 0, colors[1], radius, { duration: 0.72, spin: 2.5 });
      spawnWardRing(vfx, worldX, y + 2.5, 0, colors[0], radius * 0.7, { duration: 0.68, spin: 3.2, angle: Math.PI / 4 });
      continue;
    }
    for (const offset of [-0.7, 0, 0.7]) {
      const x = worldX + radius * offset;
      const z = (Math.random() - 0.5) * 12;
      const y = ground(x, z);
      if (element === MagicElement.Ice) {
        spawnIconParticles(vfx, x, y + 3.5, z, icon, 2, { colorHex: colors[0], scale: 0.85, vyBase: -1.9, duration: 1.35, spread: 1.0 });
      } else if (element === MagicElement.Poison) {
        spawnIconParticles(vfx, x, y + 0.4, z, icon, 2, { colorHex: colors[1], scale: 1.6, vyBase: 0.55, duration: 1.25, spread: 1.3 });
      } else {
        spawnSparks(vfx, x, y + 0.2, z, colors, { count: 3, speed: 1.5, lift: 2.8, stretch: 3, life: 0.4, size: 1.1 });
      }
    }
  }
}

export function updateArrowTrailsAndPebbles(vfx, sim, getTerrainWorldY) {
  // 6b. Blocky projectile trail voxel cubes (arrow pixels / rising flame cubes / boulder smoke cubes)
  const arrows = sim.arrows || [];
  let tIdx = 0;
  const emitTrailSparks = vfx._trailSpawnAccum >= 0.06;
  if (emitTrailSparks) vfx._trailSpawnAccum = 0;

  const lowVfx = vfx.qualityScale < 0.3;
  const medVfx = vfx.qualityScale < 0.8;
  const maxTrailCubes = Math.floor(MAX_TRAIL_CUBES * vfx.qualityScale * (lowVfx ? 0.5 : 1));
  for (let i = 0; i < arrows.length && tIdx < maxTrailCubes; i++) {
    const a = arrows[i];
    if (!a || !a.active) continue;
    const wx = gameToWorldX(a.x ?? 200);
    const wy = gameToWorldY(a.y ?? 200);
    const wz = laneToWorldZ(a.laneOffset ?? 0);
    const vx = (a.vx ?? 1) * 0.011;
    const vy = -(a.vy ?? 0) * 0.011;
    const vz = a.fromSpectator ? laneToWorldZ(a.laneSpeed) * 0.044 : 0;

    const isFire = a.kind === ArrowKind.Fire;
    const isIce = a.kind === ArrowKind.Ice;
    const isPoison = a.kind === ArrowKind.Poison;
    const isThunder = a.kind === ArrowKind.Thunder;
    const isEarth = a.kind === ArrowKind.Earth;
    const isWind = a.kind === ArrowKind.Wind;
    const isBoulder = a.kind === ArrowKind.Boulder;
    const visual = MAGE_VISUALS[ARROW_MAGIC_ELEMENT[a.kind]];
    const isElemental = Boolean(visual);
    const isSpecial = isBoulder || isElemental;
    const stepCount = lowVfx ? (isSpecial ? 1 : 0) : medVfx ? (isSpecial ? 2 : 1) : (isSpecial ? 3 : 2);

    for (let s = 0; s < stepCount && tIdx < maxTrailCubes; s++) {
      const dist = (s + 1) * (isBoulder ? 1.2 : isWind ? 1.45 : isElemental ? 1.0 : 0.9);
      const sc = (isBoulder ? 1.65 : isElemental ? 1.05 : 0.65) * (1 - s * 0.24);
      vfx._dummy.position.set(wx - vx * dist, wy - vy * dist, wz - vz * dist);
      vfx._dummy.rotation.set(0, 0, 0);
      vfx._dummy.scale.set(sc, isWind ? sc * 0.4 : sc, sc);
      vfx._dummy.updateMatrix();
      vfx.trailMesh.setMatrixAt(tIdx, vfx._dummy.matrix);

      if (isFire) {
        vfx._color.setHex(s === 0 ? 0xfef08a : s === 1 ? 0xf97316 : 0xdc2626);
      } else if (isIce) {
        vfx._color.setHex(s === 0 ? 0xe0f2fe : s === 1 ? 0x38bdf8 : 0x0284c7);
      } else if (isPoison) {
        vfx._color.setHex(s === 0 ? 0xd9f99d : s === 1 ? 0x4ade80 : 0x16a34a);
      } else if (visual) {
        vfx._color.setHex(visual.colors[s]);
      } else if (isBoulder) {
        vfx._color.setHex(s === 0 ? 0x78716c : s === 1 ? 0x57534e : 0x292524);
      } else {
        vfx._color.setHex(s === 0 ? 0xf8fafc : 0xcbd5e1);
      }
      vfx.trailMesh.setColorAt(tIdx, vfx._color);
      tIdx++;
    }

    // Spawn pixelated sparks off elemental arrows
    if (visual && emitTrailSparks && vfx.sparks.length < MAX_SPARKS) {
      const { colors } = visual;
      vfx.sparks.push({
        x: wx,
        y: wy,
        z: wz,
        vx: isWind ? -vx * 2.5 : (Math.random() - 0.5) * 1.2,
        vy: isIce || isEarth ? -1.4 : 2.2 + Math.random() * 2.0,
        vz: (Math.random() - 0.5) * 0.8,
        life: 0.32,
        maxLife: 0.32,
        size: 0.95,
        stretch: isThunder || isWind ? 2.8 : 1.0,
        gravity: isEarth ? 10 : isIce ? 2.5 : -1.2,
        drag: 1.5,
        colorStart: colors[0],
        colorMid: colors[1],
        colorEnd: colors[2],
      });
    }
  }
  flushInstanced(vfx.trailMesh, tIdx, true);

  const start = vfx._crowdArcStart;
  const end = vfx._crowdArcEnd;
  const point = vfx._crowdArcPoint;
  const markers = vfx.crowdPebbleMarkers.geometry;
  const markerPositions = markers.getAttribute('position');
  const markerColors = markers.getAttribute('color');
  const pebbleTrail = vfx.crowdPebbleTrail.geometry;
  const trailPositions = pebbleTrail.getAttribute('position');
  const trailColors = pebbleTrail.getAttribute('color');
  const segmentCount = lowVfx ? 6 : medVfx ? 9 : MAX_CROWD_TRAIL_SEGMENTS;
  let pebbleCount = 0;
  let markerCount = 0;
  let trailVertexCount = 0;
  for (const s of sim.crowdStones ?? []) {
    if (!s.active && !(s.restTime > 0)) continue;
    // On low quality the spectators are hidden; keep the stand origin fixed once visible.
    s.releasePoint ??= new THREE.Vector3(gameToWorldX(s.startX), gameToWorldY(s.startY), s.startZ);
    start.copy(s.releasePoint);
    const targetX = gameToWorldX(s.targetX);
    const groundY = getTerrainWorldY?.(sim, targetX, 0) ?? gameToWorldY(s.targetY);
    end.set(targetX, groundY + CROWD_PEBBLE_RADIUS, 0);
    const peak = gameToWorldY(-s.peak) - gameToWorldY(0);
    sampleCrowdStone(point, start, end, peak, s.t);

    vfx._dummy.position.copy(point);
    vfx._dummy.rotation.set(s.t * 8, s.t * 11, 0);
    vfx._dummy.scale.set(1, 0.76, 0.88);
    vfx._dummy.updateMatrix();
    s.tint ??= CROWD_PEBBLE_COLORS[Math.floor(Math.random() * CROWD_PEBBLE_COLORS.length)];
    vfx._color.setHex(s.tint);
    vfx.crowdPebbleMesh.setColorAt(pebbleCount, vfx._color);
    vfx.crowdPebbleMesh.setMatrixAt(pebbleCount++, vfx._dummy.matrix);
    if (!s.active) continue;

    markerPositions.setXYZ(markerCount, point.x, point.y, point.z);
    markerColors.setXYZ(markerCount++, vfx._color.r, vfx._color.g, vfx._color.b);
    const segmentProgress = CROWD_TRAIL_SECONDS / (s.duration * segmentCount);
    const trailStart = Math.max(0, s.t - segmentProgress * 0.25);
    if (trailStart === 0) continue;
    sampleCrowdStone(point, start, end, peak, trailStart);
    let alpha = 1;
    for (let step = 1; step <= segmentCount; step++) {
      trailPositions.setXYZ(trailVertexCount, point.x, point.y, point.z);
      trailColors.setXYZW(trailVertexCount++, 1, 1, 1, alpha);
      const progress = Math.max(0, s.t - step * segmentProgress);
      sampleCrowdStone(point, start, end, peak, progress);
      alpha = progress === 0 ? 0 : 1 - step / segmentCount;
      trailPositions.setXYZ(trailVertexCount, point.x, point.y, point.z);
      trailColors.setXYZW(trailVertexCount++, 1, 1, 1, alpha);
      if (progress === 0) break;
    }
  }

  flushInstanced(vfx.crowdPebbleMesh, pebbleCount, true);
  markers.setDrawRange(0, markerCount);
  if (markerCount > 0) {
    for (const attribute of [markerPositions, markerColors]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, markerCount * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
  pebbleTrail.setDrawRange(0, trailVertexCount);
  if (trailVertexCount > 0) {
    for (const attribute of [trailPositions, trailColors]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, trailVertexCount * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
