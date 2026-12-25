import * as THREE from 'three';
import {
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  FEVER_TIME,
  GAME_WIDTH,
  MagicElement,
  WeatherKind,
  gameToWorldX,
  laneToWorldZ,
} from '../constants.js';
import {
  TERRAIN_HALF_Z,
  makePrng,
  getOutsideGroundY,
  standGroundOffset,
} from './constants.js';

export function updateWeather(s, sim, dt) {
  const weather = sim.weather ?? WeatherKind.Clear;
  const wind = typeof sim.getBattleWind === 'function' ? sim.getBattleWind() : (sim.wind ?? 0);
  const isWindy = Math.abs(wind) > 2.2;
  const isFever = (sim.battleTime ?? 0) >= (sim.feverTime ?? FEVER_TIME);

  let targetSunIntensity = 1.92;
  let targetHemiIntensity = 0.92;
  let showSun = true;
  let moonTargetOpacity = 0.0;
  s._fogDensityTarget = 0.0046;

  if (weather === WeatherKind.Storm) {
    if (isFever) {
      s._skyTopTarget.setHex(0x36192a);
      s._skyHorizonTarget.setHex(0x5a2838);
      s._fogTarget.setHex(0x3f2030);
    } else {
      s._skyTopTarget.setHex(0x272f42);
      s._skyHorizonTarget.setHex(0x3e4960);
      s._fogTarget.setHex(0x2d364a);
    }
    targetSunIntensity = 0.52;
    targetHemiIntensity = 0.48;
    showSun = false;
    moonTargetOpacity = 0.55;
    s._cloudColorTarget.setHex(0x4b5563);
    s._sunColorTarget.setHex(0xcbd5e1);
    s._fogDensityTarget = 0.0082;
  } else if (weather === WeatherKind.MeteorShower) {
    s._skyTopTarget.setHex(0x3b1219);
    s._skyHorizonTarget.setHex(0x9a3412);
    s._fogTarget.setHex(0x5c2018);
    targetSunIntensity = 0.95;
    targetHemiIntensity = 0.58;
    showSun = false;
    moonTargetOpacity = 0.4;
    s._cloudColorTarget.setHex(0x7c2d12);
    s._sunColorTarget.setHex(0xfb923c);
    s._fogDensityTarget = 0.0072;
  } else if (weather === WeatherKind.Snow) {
    s._skyTopTarget.setHex(0x8ea8c3);
    s._skyHorizonTarget.setHex(0xdbeafe);
    s._fogTarget.setHex(0xcbd5e1);
    targetSunIntensity = 1.05;
    targetHemiIntensity = 0.85;
    showSun = false;
    moonTargetOpacity = 0.0;
    s._cloudColorTarget.setHex(0xf1f5f9);
    s._sunColorTarget.setHex(0xe0f2fe);
    s._fogDensityTarget = 0.0115;
  } else if (weather === WeatherKind.Tornado) {
    s._skyTopTarget.setHex(0x26383a);
    s._skyHorizonTarget.setHex(0x58716c);
    s._fogTarget.setHex(0x475c58);
    targetSunIntensity = 0.70;
    targetHemiIntensity = 0.56;
    showSun = false;
    moonTargetOpacity = 0.25;
    s._cloudColorTarget.setHex(0x64748b);
    s._sunColorTarget.setHex(0x99f6e4);
    s._fogDensityTarget = 0.0105;
  } else if (weather === WeatherKind.Rain) {
    s._skyTopTarget.setHex(0x5c708a);
    s._skyHorizonTarget.setHex(0x8295ad);
    s._fogTarget.setHex(0x70849c);
    targetSunIntensity = 0.92;
    targetHemiIntensity = 0.68;
    showSun = false;
    moonTargetOpacity = 0.0;
    s._cloudColorTarget.setHex(0x9ca3af);
    s._sunColorTarget.setHex(0xe2e8f0);
    s._fogDensityTarget = 0.0068;
  } else if (weather === WeatherKind.Earthquake) {
    // 地动山摇：尘土飞扬的昏黄天空
    s._skyTopTarget.setHex(0x4a3218);
    s._skyHorizonTarget.setHex(0x8a5a24);
    s._fogTarget.setHex(0x6b4a22);
    targetSunIntensity = 0.85;
    targetHemiIntensity = 0.62;
    showSun = false;
    moonTargetOpacity = 0.2;
    s._cloudColorTarget.setHex(0x92703c);
    s._sunColorTarget.setHex(0xfbbf24);
    s._fogDensityTarget = 0.0105;
  } else if (weather === WeatherKind.Dragon) {
    // 巨龙来袭：压抑紫黑天空
    s._skyTopTarget.setHex(0x2a1533);
    s._skyHorizonTarget.setHex(0x6b2f6e);
    s._fogTarget.setHex(0x3a1d42);
    targetSunIntensity = 0.72;
    targetHemiIntensity = 0.55;
    showSun = false;
    moonTargetOpacity = 0.45;
    s._cloudColorTarget.setHex(0x7e3f8f);
    s._sunColorTarget.setHex(0xe879f9);
    s._fogDensityTarget = 0.0085;
  } else if (isFever) {
    // Dramatic Minecraft sunset / golden-crimson Fever atmosphere
    s._skyTopTarget.setHex(0x9a3412);
    s._skyHorizonTarget.setHex(0xf59e0b);
    s._fogTarget.setHex(0xc96b38);
    targetSunIntensity = 1.65;
    targetHemiIntensity = 0.76;
    showSun = true;
    moonTargetOpacity = 0.85;
    s._cloudColorTarget.setHex(0xfed7aa);
    s._sunColorTarget.setHex(0xfdba74);
  } else {
    // Classic Overworld clear sky (slightly cooler/hazier tint in strong wind)
    s._skyTopTarget.setHex(isWindy ? 0x568ccd : 0x4389d6);
    s._skyHorizonTarget.setHex(isWindy ? 0xd5e7f4 : 0xfff2d8);
    s._fogTarget.setHex(isWindy ? 0xc2d6e6 : 0xcadfe9);
    targetSunIntensity = isWindy ? 2.04 : 2.22;
    targetHemiIntensity = 1.32;
    showSun = true;
    moonTargetOpacity = 0.0;
    s._cloudColorTarget.setHex(0xffffff);
    s._sunColorTarget.setHex(0xffebcc);
  }

  const t = Math.min(1, dt * 2.2);
  s._skyTopCurrent.lerp(s._skyTopTarget, t);
  s._skyHorizonCurrent.lerp(s._skyHorizonTarget, t);
  s._fogCurrent.lerp(s._fogTarget, t);
  s._sunColorCurrent.lerp(s._sunColorTarget, t);
  s._cloudColorCurrent.lerp(s._cloudColorTarget, t);
  s._fogDensityCurrent += (s._fogDensityTarget - s._fogDensityCurrent) * t;
  const fogMult = s.viewDistance === 'low' ? 1.28 : s.viewDistance === 'medium' ? 1.08 : 1.0;
  s.scene.fog.density = s._fogDensityCurrent * fogMult;
  if (s._lowBackdropMat && s.lowBackdropGroup?.visible) {
    s._lowBackdropMat.color.copy(s._fogCurrent).lerp(s._skyHorizonCurrent, 0.25);
  }

  if (s.quality === 'low') targetHemiIntensity += 0.24;
  s.sunLight.intensity += (targetSunIntensity - s.sunLight.intensity) * Math.min(1, dt * 3);
  s.hemiLight.intensity += (targetHemiIntensity - s.hemiLight.intensity) * Math.min(1, dt * 3);
  s.sunLight.color.copy(s._sunColorCurrent);
  s.cloudMat.color.copy(s._cloudColorCurrent);
  s.sunGroup.visible = showSun;
  s.skyUniforms.sunshine.value += (Number(showSun) - s.skyUniforms.sunshine.value) * t;

  // Smoothly fade square Minecraft Moon
  const curMoonOp = s.moonDisc.material.opacity;
  const nextMoonOp = curMoonOp + (moonTargetOpacity - curMoonOp) * Math.min(1, dt * 2.5);
  s.moonDisc.material.opacity = nextMoonOp;
  s.moonDisc.visible = nextMoonOp > 0.03;

  // Thunder flash illumination (thunderFlash is [leftFlash, rightFlash] + lightningTimer)
  const tf0 = Array.isArray(sim.thunderFlash) ? (sim.thunderFlash[0] ?? 0) : (sim.thunderFlash ?? 0);
  const tf1 = Array.isArray(sim.thunderFlash) ? (sim.thunderFlash[1] ?? 0) : 0;
  const lTimerFlash = (sim.lightningTimer ?? 0) > 0 ? Math.min(1, sim.lightningTimer * 3) : 0;
  const flash = Math.min(1, Math.max(tf0, tf1, lTimerFlash));
  if (flash > 0.05) {
    s.skyUniforms.topColor.value.copy(s._skyTopCurrent).lerp(s._lightningSkyColor, flash * 0.7);
    s.skyUniforms.bottomColor.value.copy(s._skyHorizonCurrent).lerp(s._lightningHorizonColor, flash * 0.75);
    s.scene.fog.color.copy(s._fogCurrent).lerp(s._lightningFogColor, flash * 0.65);
    s.lightningLight.intensity = s.quality === 'low' ? 0 : flash * 140;
    const activeTx = tf1 > tf0
      ? (sim.thunderX?.[1] ?? 200)
      : tf0 > 0.05
        ? (sim.thunderX?.[0] ?? 200)
        : (sim.lightningX ?? 200);
    s.lightningLight.position.x = gameToWorldX(activeTx);
  } else {
    s.skyUniforms.topColor.value.copy(s._skyTopCurrent);
    s.skyUniforms.bottomColor.value.copy(s._skyHorizonCurrent);
    s.scene.fog.color.copy(s._fogCurrent);
    s.lightningLight.intensity = 0;
  }
  s.scene.background.copy(s.skyUniforms.bottomColor.value).lerp(s.skyUniforms.topColor.value, 0.55);

  // Wind carries the cloud banks at slightly different speeds.
  for (let i = 0; i < s.clouds.length; i++) {
    const c = s.clouds[i];
    if (!c.group.visible) continue;
    c.group.position.x += (wind * 0.5 + 0.65) * c.speed * dt;
    if (c.group.position.x > 110) c.group.position.x = -110;
    if (c.group.position.x < -110) c.group.position.x = 110;
  }

  // Gentle pixel water scroll along the river
  if (s.mcTex?.water) {
    s.mcTex.water.offset.x = (s.time * 0.14) % 1;
  }

  // Subtle Minecraft torch flame pixel flicker
  if (s.torchFlames && s.quality !== 'low' && s.viewDistance !== 'low') {
    for (let i = 0; i < s.torchFlames.length; i++) {
      const tf = s.torchFlames[i];
      const pulse = 0.88 + Math.sin(s.time * 11 + tf.phase) * 0.16;
      tf.flame.scale.set(pulse, 0.9 + Math.cos(s.time * 14 + tf.phase) * 0.2, pulse);
    }
  }

  // Gentle wind-driven waving on fortified wall & citadel pennants
  if (s.sceneryFlags && s.quality !== 'low' && s.viewDistance !== 'low') {
    const windAmp = 0.06 + Math.min(0.22, Math.abs(wind) * 0.04);
    const windSpeed = 3.2 + Math.min(5.0, Math.abs(wind) * 0.8);
    for (let i = 0; i < s.sceneryFlags.length; i++) {
      const sf = s.sceneryFlags[i];
      sf.mesh.rotation.y = Math.sin(s.time * windSpeed + sf.phase) * windAmp + (wind < -0.5 ? Math.PI * 0.04 : 0);
    }
  }
}

export function maybeSpawnSnowman(s, x, laneOffset) {
  const sim = s._lastSim;
  if (!sim) return;
  const side = x < GAME_WIDTH / 2 ? 0 : 1;
  const center = ELEMENTAL_TERRAIN_CENTERS[side];
  if (sim.elementalTerrain?.[side] !== MagicElement.Ice ||
      Math.abs(x - center) > ELEMENTAL_TERRAIN_RADIUS || Math.abs(laneToWorldZ(laneOffset)) >= TERRAIN_HALF_Z) return;

  const snowmen = s.snowmen ??= [null, null];
  const previous = snowmen[side];
  if ((previous?.generation === sim.roundGeneration && previous?.until > s.time) || Math.random() >= 0.18) return;

  const group = previous?.group ?? new THREE.Group();
  if (!previous) {
    const { snow, snowmanCoal, snowmanCarrot, darkOakLog } = s.mcMats;
    const block = (material, w, h, d, x, y, z) => {
      const mesh = new THREE.Mesh(s._voxelBoxGeo, material);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    block(snow, 1.35, 0.90, 1.20, 0, 0.45, 0);
    block(snow, 1.10, 0.86, 0.98, 0, 1.29, 0);
    block(snow, 0.90, 0.84, 0.83, 0, 2.12, 0);
    block(snowmanCarrot, 0.18, 0.18, 0.46, 0, 2.10, 0.56);
    for (const sign of [-1, 1]) {
      block(snowmanCoal, 0.14, 0.15, 0.07, sign * 0.23, 2.30, 0.42);
      block(darkOakLog, 0.72, 0.13, 0.14, sign * 0.78, 1.61, 0).rotation.z = sign * 0.52;
    }
    block(snowmanCoal, 0.14, 0.14, 0.08, 0, 1.36, 0.49);
    block(snowmanCoal, 0.14, 0.14, 0.08, 0, 0.96, 0.49);
    s.scene.add(group);
  }
  const margin = ELEMENTAL_TERRAIN_RADIUS - 6;
  group.position.x = gameToWorldX(THREE.MathUtils.clamp(x, center - margin, center + margin));
  group.position.z = 5.5;
  group.rotation.y = side === 0 ? 0.23 : -0.23;
  snowmen[side] = { group, generation: sim.roundGeneration, until: s.time + 9 };
}

export function updateSnowmen(s, sim, visible) {
  for (const snowman of s.snowmen ?? []) {
    if (!snowman) continue;
    const { group, generation, until } = snowman;
    const remaining = until - s.time;
    group.visible = visible && generation === sim.roundGeneration && remaining > 0;
    if (!group.visible) continue;
    group.position.y = s.getTerrainWorldY(sim, group.position.x, group.position.z);
    const pop = THREE.MathUtils.smoothstep(9 - remaining, 0, 0.28);
    const melt = THREE.MathUtils.smoothstep(remaining, 0, 0.55);
    group.scale.set(0.8 + pop * 0.2, Math.max(0.01, pop * melt), 0.8 + pop * 0.2);
  }
}

export function emitFireworkParticle(s, x, y, z, vx, vy, vz, colorHex, maxLife = 1.2, size = 1.0, twinkle = false, drag = 0.955, gravity = 4.5) {
  const pool = s._fwParticles;
  if (!pool || !pool.length) return;
  const len = pool.length;
  for (let tries = 0; tries < len; tries++) {
    const idx = (s._fwCursor + tries) % len;
    const p = pool[idx];
    if (!p.active || tries === len - 1) {
      p.active = true;
      p.x = x; p.y = y; p.z = z;
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.age = 0;
      p.maxLife = maxLife;
      p.size = size;
      p.colorHex = colorHex;
      p.twinkle = twinkle;
      p.drag = drag;
      p.gravity = gravity;
      s._fwCursor = (idx + 1) % len;
      return;
    }
  }
}

export function spawnFireworkRocket(s) {
  const palette = [0xff3b5c, 0xfacc15, 0x38bdf8, 0x4ade80, 0xe879f9, 0xfb923c, 0x60a5fa, 0xffffff];
  const patterns = ['sphere', 'ring', 'willow'];
  const c1 = palette[Math.floor(Math.random() * palette.length)];
  let c2 = palette[Math.floor(Math.random() * palette.length)];
  if (c2 === c1) c2 = 0xfef08a;
  s._fwRockets.push({
    x: (Math.random() * 2 - 1) * 54,
    y: 12,
    z: -48 - Math.random() * 20,
    vy: 20 + Math.random() * 8,
    burstY: 26 + Math.random() * 18,
    color1: c1,
    color2: c2,
    pattern: patterns[Math.floor(Math.random() * patterns.length)],
    trailTimer: 0,
  });
}

export function burstFirework(s, r) {
  // Bright white flash core
  s._emitFireworkParticle(r.x, r.y, r.z, 0, 0, 0, 0xffffff, 0.24, 3.6, false, 1.0, 0.0);

  const count = Math.round((34 + Math.floor(Math.random() * 13)) * (s.quality === 'medium' ? 0.55 : 1));
  if (r.pattern === 'ring') {
    const tilt = (Math.random() - 0.5) * 0.65;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const spd = 11.5 + Math.random() * 2.5;
      const vx = Math.cos(a) * spd;
      const vy = Math.sin(a) * spd * Math.sin(tilt);
      const vz = Math.sin(a) * spd * Math.cos(tilt);
      const col = i % 2 === 0 ? r.color1 : r.color2;
      s._emitFireworkParticle(r.x, r.y, r.z, vx, vy, vz, col, 1.15 + Math.random() * 0.45, 1.25, true, 0.94, 4.2);
    }
  } else if (r.pattern === 'willow') {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(1 - Math.random() * 1.4);
      const spd = 6.5 + Math.random() * 7.5;
      const vx = Math.sin(phi) * Math.cos(theta) * spd;
      const vy = Math.cos(phi) * spd + 2.5;
      const vz = Math.sin(phi) * Math.sin(theta) * spd;
      const col = i % 3 === 0 ? 0xfef08a : 0xfacc15;
      s._emitFireworkParticle(r.x, r.y, r.z, vx, vy, vz, col, 1.65 + Math.random() * 0.6, 1.1, true, 0.93, 7.2);
    }
  } else {
    // Classic glowing voxel sphere burst
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 9.0 + Math.random() * 5.0;
      const vx = Math.sin(phi) * Math.cos(theta) * spd;
      const vy = Math.cos(phi) * spd;
      const vz = Math.sin(phi) * Math.sin(theta) * spd;
      const col = i % 2 === 0 ? r.color1 : r.color2;
      s._emitFireworkParticle(r.x, r.y, r.z, vx, vy, vz, col, 1.15 + Math.random() * 0.5, 1.2, Math.random() < 0.6, 0.945, 5.2);
    }
  }
}

export function updateFireworks(s, sim, dt) {
  if (!s.fireworkInst || !s._fwParticles) return;
  const isFever = (sim?.battleTime ?? 0) >= (sim?.feverTime ?? FEVER_TIME);
  const isRoundWin = sim?.state === 1;

  s._fwTimer -= dt;
  if (s._fwTimer <= 0) {
    s._spawnFireworkRocket();
    const fwScale = s.quality === 'medium' ? 1.5 : 1;
    s._fwTimer = ((isFever || isRoundWin)
      ? 0.55 + Math.random() * 0.9
      : 1.0 + Math.random() * 1.9) * fwScale;
  }

  // Update rising rockets
  for (let i = s._fwRockets.length - 1; i >= 0; i--) {
    const r = s._fwRockets[i];
    r.y += r.vy * dt;
    r.trailTimer -= dt;
    if (r.trailTimer <= 0) {
      r.trailTimer = 0.045;
      s._emitFireworkParticle(
        r.x + (Math.random() - 0.5) * 0.2,
        r.y - 0.2,
        r.z + (Math.random() - 0.5) * 0.2,
        (Math.random() - 0.5) * 0.8,
        -2.5,
        (Math.random() - 0.5) * 0.8,
        0xfef08a,
        0.35,
        0.7,
        false,
        0.95,
        2.0
      );
    }
    if (r.y >= r.burstY) {
      s._burstFirework(r);
      s._fwRockets.splice(i, 1);
    }
  }

  // Update particles & write into InstancedMesh
  const dummy = s._dummyObj;
  let visible = 0;
  const pool = s._fwParticles;
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.maxLife) {
      p.active = false;
      continue;
    }
    const dragPow = Math.pow(p.drag, dt * 60);
    p.vx *= dragPow;
    p.vy = p.vy * dragPow - p.gravity * dt;
    p.vz *= dragPow;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;

    const lifeT = p.age / p.maxLife;
    let scale = p.size * (1 - lifeT * 0.85);
    if (p.twinkle && lifeT > 0.45) {
      scale *= 0.65 + 0.5 * Math.sin(s.time * 28 + i * 1.9);
    }
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(Math.max(0.05, scale));
    dummy.updateMatrix();
    s.fireworkInst.setMatrixAt(visible, dummy.matrix);
    s._fwColor.setHex(p.colorHex);
    s.fireworkInst.setColorAt(visible, s._fwColor);
    visible++;
  }

  s.fireworkInst.count = visible;
  if (visible > 0) {
    s.fireworkInst.instanceMatrix.clearUpdateRanges();
    s.fireworkInst.instanceMatrix.addUpdateRange(0, visible * 16);
    s.fireworkInst.instanceMatrix.needsUpdate = true;
    s.fireworkInst.instanceColor.clearUpdateRanges();
    s.fireworkInst.instanceColor.addUpdateRange(0, visible * 3);
    s.fireworkInst.instanceColor.needsUpdate = true;
  }
}

export function updateAtmosphere(s, sim, dt, matchup) {
  const t = s.time;
  s._updateScoreboard(sim, matchup);
  s._updateScoreboardSpectators(sim);
  if (s.viewDistance !== 'high') return;
  if (s.whale.visible) {
    const phase = t * 0.054 - 0.28;
    s.whale.position.set(65*Math.sin(phase),33+1.2*Math.sin(t*0.68),-49+8*Math.cos(phase));
    s.whale.rotation.y = Math.atan2(8*Math.sin(phase),65*Math.cos(phase));
    s.whale.rotation.z = 0.08*Math.cos(t*0.68);
    s.flukes.rotation.z = 0.34*Math.sin(t*2.4);
    // Delay each chick's path so they follow their mother around the turn.
    for (let i=0; i<s.flock.length; i++) {
      const hen = s.flock[i];
      if (!hen.visible) continue;
      const a = t*0.44-i*0.34;
      const x = -5+3.5*Math.sin(a), z = 7.88+0.71*Math.cos(a);
      const step = Math.abs(Math.sin(12*t-i));
      hen.position.set(x,s.getTerrainWorldY(sim,x,z)+0.16*step,z);
      hen.rotation.y = Math.atan2(0.71*Math.sin(a),3.5*Math.cos(a));
      hen.rotation.z = 0.08*step-0.6*Math.max(0,Math.sin(3*a))**8;
    }
  }
  const wind = typeof sim?.getBattleWind === 'function' ? sim.getBattleWind() : (sim?.wind ?? 0);
  const dummy = s._dummyObj;

  // 1. Rotating medieval windmill blades
  if (s.windmillBlades) {
    s.windmillBlades.rotation.z -= (0.55 + Math.abs(wind) * 0.28) * dt;
  }

  // 2. Gentle lighthouse beacon pulse
  if (s.lighthouseBeacon) {
    s.lighthouseBeacon.emissiveIntensity = 1.0 + Math.sin(t * 2.8) * 0.55;
  }

  // 3. Cruising & bobbing sailing ships
  if (s.seaShips && s.quality !== 'low') {
    for (const ship of s.seaShips) {
      ship.group.position.x += ship.dir * ship.speed * dt;
      if (ship.group.position.x > 145) ship.group.position.x = -145;
      if (ship.group.position.x < -145) ship.group.position.x = 145;
      ship.group.position.y = ship.baseY + Math.sin(t * 1.4 + ship.phase) * 0.16;
      ship.group.rotation.z = Math.sin(t * 1.1 + ship.phase) * 0.035;
    }
  }

  // 4. Gently bobbing festival hot-air balloons
  if (s.skyBalloons && s.quality !== 'low') {
    for (const b of s.skyBalloons) {
      b.group.position.y = b.baseY + Math.sin(t * 0.65 + b.phase) * 1.4;
      b.group.position.x = b.baseX + Math.sin(t * 0.22 + b.phase) * 3.5;
    }
  }

  // 5. Lazy cottage chimney smoke drifting with live wind
  if (s.chimneySmokeInst?.visible && s._smokePuffs) {
    for (let i = 0; i < s._smokePuffs.length; i++) {
      const sp = s._smokePuffs[i];
      sp.age = (sp.age + dt) % sp.maxLife;
      const lifeT = sp.age / sp.maxLife;
      const x = sp.sx + (wind * 0.55 + 0.35) * sp.age + Math.sin(t * 1.5 + sp.wobble) * 0.25;
      const y = sp.sy + lifeT * 5.2;
      const z = sp.sz + Math.cos(t * 1.2 + sp.wobble) * 0.2;
      const sc = 0.55 + lifeT * 1.15;
      dummy.position.set(x, y, z);
      dummy.rotation.set(lifeT * 0.8, lifeT * 0.6, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      s.chimneySmokeInst.setMatrixAt(i, dummy.matrix);
    }
    s.chimneySmokeInst.instanceMatrix.needsUpdate = true;
  }

  // 6. Circling voxel seabirds / doves with wing-flapping
  if (s.birdLeftWingInst?.visible && s._birds) {
    for (let i = 0; i < s._birds.length; i++) {
      const bd = s._birds[i];
      const a = t * bd.speed + bd.phase;
      const bx = bd.cx + Math.cos(a) * bd.rx;
      const bz = bd.cz + Math.sin(a) * bd.rz;
      const by = bd.baseY + Math.sin(a * 2.0) * 0.9;
      const yaw = -a;
      const flap = Math.sin(t * 9.0 + bd.phase) * 0.58;

      dummy.position.set(bx - 0.3, by, bz);
      dummy.rotation.set(0, yaw, flap);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      s.birdLeftWingInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx + 0.3, by, bz);
      dummy.rotation.set(0, yaw, -flap);
      dummy.updateMatrix();
      s.birdRightWingInst.setMatrixAt(i, dummy.matrix);
    }
    s.birdLeftWingInst.instanceMatrix.needsUpdate = true;
    s.birdRightWingInst.instanceMatrix.needsUpdate = true;
  }

  // 7. Floating golden sky lanterns / firefly motes
  if (s.ambientGlowInst?.visible && s._glowMotes) {
    for (let i = 0; i < s._glowMotes.length; i++) {
      const gm = s._glowMotes[i];
      const gx = gm.x + Math.sin(t * 0.4 + gm.phase) * 1.4;
      const gy = gm.y + Math.sin(t * gm.speed + gm.phase) * 0.9;
      const gz = gm.z + Math.cos(t * 0.35 + gm.phase) * 1.2;
      const sc = 0.72 + Math.sin(t * 3.5 + gm.phase) * 0.28;
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, t * 0.6 + gm.phase, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      s.ambientGlowInst.setMatrixAt(i, dummy.matrix);
    }
    s.ambientGlowInst.instanceMatrix.needsUpdate = true;
  }
}

