import * as THREE from 'three';
import {
  WeatherKind,
  RunState,
  MAX_METEORS,
  MAX_TORNADOES,
  gameToWorldX,
  gameToWorldY,
} from '../constants.js';
import {
  MAX_RAIN,
  MAX_SNOW,
  MAX_WIND,
  MAX_TORNADO_PLUMES,
  MAX_TORNADO_DEBRIS,
  flushInstanced,
  spawnIconParticles,
  spawnWardRing,
  spawnBurst,
} from './primitives.js';

export function initAtmospherePools(vfx) {
  // 7. Crisp vertical blue pixel rain streaks (InstancedMesh of thin vertical boxes)
  const rainGeo = new THREE.BoxGeometry(0.08, 1.45, 0.08);
  vfx.rainMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  vfx.rainMesh = new THREE.InstancedMesh(rainGeo, vfx.rainMat, MAX_RAIN);
  vfx.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.rainMesh.frustumCulled = false;
  vfx.rainMesh.visible = false;
  vfx.group.add(vfx.rainMesh);
  vfx.rainSeeds = [];
  for (let i = 0; i < MAX_RAIN; i++) {
    vfx.rainSeeds.push({
      x: (Math.random() - 0.5) * 96,
      y: Math.random() * 52,
      z: (Math.random() - 0.5) * 32,
      speed: 36 + Math.random() * 18,
    });
  }

  // 8. Blocky white/cyan pixel wind particles (InstancedMesh of horizontal voxel bars)
  const windGeo = new THREE.BoxGeometry(1.15, 0.14, 0.14);
  vfx.windMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  vfx.windMesh = new THREE.InstancedMesh(windGeo, vfx.windMat, MAX_WIND);
  vfx.windMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.windMesh.frustumCulled = false;
  vfx.windMesh.visible = false;
  vfx.group.add(vfx.windMesh);
  vfx.windSeeds = [];
  for (let i = 0; i < MAX_WIND; i++) {
    vfx.windSeeds.push({
      x: (Math.random() - 0.5) * 92,
      y: 3 + Math.random() * 34,
      z: (Math.random() - 0.5) * 24,
      len: 0.7 + Math.random() * 1.4,
      speed: 0.7 + Math.random() * 0.7,
      isCyan: i % 3 === 0,
    });
  }

  // 8b. Voxel Snowflakes (InstancedMesh of small white pixel cubes)
  const snowGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  vfx.snowMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  vfx.snowMesh = new THREE.InstancedMesh(snowGeo, vfx.snowMat, MAX_SNOW);
  vfx.snowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  vfx.snowMesh.frustumCulled = false;
  vfx.snowMesh.visible = false;
  vfx.group.add(vfx.snowMesh);
  vfx.snowSeeds = [];
  for (let i = 0; i < MAX_SNOW; i++) {
    vfx.snowSeeds.push({
      x: (Math.random() - 0.5) * 98,
      y: Math.random() * 52,
      z: (Math.random() - 0.5) * 34,
      speed: 5.5 + Math.random() * 4.5,
      sway: Math.random() * Math.PI * 2,
      scale: 0.7 + Math.random() * 0.9,
    });
  }

  // 8c. Falling Voxel Meteors pool
  vfx.meteorPool = [];
  const meteorCoreGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const meteorChunkGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  vfx._meteorCoreMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  vfx._meteorRockMat = new THREE.MeshBasicMaterial({ color: 0x3b2f2f });
  vfx._meteorGlowMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < MAX_METEORS; i++) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(meteorCoreGeo, vfx._meteorCoreMat);
    const glow = new THREE.Mesh(meteorCoreGeo, vfx._meteorGlowMat);
    glow.scale.setScalar(1.38);
    g.add(core, glow);
    for (let k = 0; k < 4; k++) {
      const chunk = new THREE.Mesh(meteorChunkGeo, vfx._meteorRockMat);
      chunk.position.set(
        (k % 2 === 0 ? 1 : -1) * 0.65,
        (k < 2 ? 1 : -1) * 0.55,
        ((k === 1 || k === 2) ? 1 : -1) * 0.5
      );
      g.add(chunk);
    }
    g.visible = false;
    vfx.group.add(g);
    vfx.meteorPool.push({ g, glow, spin: Math.random() * 6.28 });
  }

  // Reuse two instance batches per funnel: rising wind bands and scouring ground debris.
  vfx._tornadoGeometry = new THREE.BoxGeometry(1, 1, 1);
  vfx._tornadoWindMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false });
  vfx._tornadoDebrisMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false });
  vfx.tornadoPool = Array.from({ length: MAX_TORNADOES }, () => {
    const wind = new THREE.InstancedMesh(vfx._tornadoGeometry, vfx._tornadoWindMaterial, MAX_TORNADO_PLUMES);
    const debris = new THREE.InstancedMesh(vfx._tornadoGeometry, vfx._tornadoDebrisMaterial, MAX_TORNADO_DEBRIS);
    for (const mesh of [wind, debris]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      vfx.group.add(mesh);
    }
    const shades = [0x97aeba, 0xc6d8dd, 0x6d8796, 0xe0e8df, 0x7894a6];
    const ground = [0xae936b, 0xc9b38c, 0x7e6d51, 0x89926c, 0x6c7978];
    for (let i = 0; i < MAX_TORNADO_PLUMES; i++) wind.setColorAt(i, vfx._color.setHex(shades[i % shades.length]));
    for (let i = 0; i < MAX_TORNADO_DEBRIS; i++) debris.setColorAt(i, vfx._color.setHex(ground[i % ground.length]));
    return { wind, debris };
  });

  vfx.hurricaneTimer = 0;
}

export function resetAtmospherePools(vfx) {
  vfx.hurricaneTimer = 0;
}

export function disposeAtmospherePools(vfx) {
  vfx.rainMesh.geometry.dispose();
  vfx.rainMat.dispose();
  vfx.windMesh.geometry.dispose();
  vfx.windMat.dispose();
  vfx.snowMesh.geometry.dispose();
  vfx.snowMat.dispose();
  vfx._meteorCoreMat.dispose();
  vfx._meteorRockMat.dispose();
  vfx._meteorGlowMat.dispose();
  vfx._tornadoGeometry.dispose();
  vfx._tornadoWindMaterial.dispose();
  vfx._tornadoDebrisMaterial.dispose();
  for (const { wind, debris } of vfx.tornadoPool) {
    wind.dispose();
    debris.dispose();
  }
}

export function updateTornadoParticles(vfx, sim, getTerrainWorldY) {
  const along = (index, step) => (index * step) % 1;
  const tau = Math.PI * 2;
  const dummy = vfx._dummy;
  for (const [index, { wind, debris }] of vfx.tornadoPool.entries()) {
    const vortex = sim.tornadoes?.[index];
    if (!vortex?.active) {
      wind.count = debris.count = 0;
      continue;
    }
    const x = gameToWorldX(vortex.x);
    const groundY = getTerrainWorldY ? getTerrainWorldY(sim, x, 0) : 5.5;
    const strength = THREE.MathUtils.clamp(Math.min((vortex.maxLife - vortex.life) * 2.3, vortex.life / 0.85), 0.06, 1);
    const phase = vortex.phase;
    wind.count = Math.round(MAX_TORNADO_PLUMES * vfx.qualityScale);
    debris.count = Math.round(MAX_TORNADO_DEBRIS * vfx.qualityScale);
    for (let i = 0; i < wind.count; i++) {
      const height = (along(i, 0.61803399) + phase * (0.031 + along(i, 0.413543) * 0.017)) % 1;
      const a = phase * 0.86 - height * 12 + (i % 5) * tau / 5 + along(i, 0.75487766) * 1.25;
      const radius = (1.65 + 8.4 * height ** 1.55) * (0.72 + 0.44 * along(i, 0.56984029));
      const lean = height ** 1.3;
      const curl = Math.sin(phase * 0.26 + height * 3.4) * lean;
      const size = (0.45 + along(i, 0.381966) * 0.7) * Math.min(1, height * 15, (1 - height) * 9) * strength;
      dummy.position.set(x + Math.cos(a) * radius + vortex.vx * 0.15 * lean + curl * 2.5,
        groundY + height * 31 * (0.65 + 0.35 * strength), Math.sin(a) * radius + curl * 1.7);
      dummy.rotation.set(0.09, -a - Math.PI / 2, 0.16);
      dummy.scale.set(size * (2.1 + height * 2.8), size * (0.6 + height), size * (0.55 + height));
      dummy.updateMatrix();
      wind.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < debris.count; i++) {
      const age = (along(i, 0.61803399) + phase * (0.067 + along(i, 0.381966) * 0.037)) % 1;
      const a = along(i, 0.75487766) * tau + phase * 1.44 - age * 3;
      const sweep = i % 3 === 0;
      const radius = sweep ? 3.3 + age * 5.2 : (5.8 - age * 3.4) * (0.5 + along(i, 0.56984029) * 0.65);
      const dx = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      const y = sweep && getTerrainWorldY ? getTerrainWorldY(sim, x + dx, z) : groundY;
      const size = (0.18 + along(i, 0.46557123) * 0.58) * Math.sin(age * Math.PI) * strength;
      dummy.position.set(x + dx, y + 0.12 + (sweep ? Math.sin(age * Math.PI) * 1.1 : age * 18), z);
      dummy.rotation.set(sweep ? 0 : a * 0.64, -a - Math.PI / 2, sweep ? 0 : a * 0.38);
      dummy.scale.set(size * (sweep ? 4.9 : 1.35), size * (sweep ? 0.52 : 0.85), size);
      dummy.updateMatrix();
      debris.setMatrixAt(i, dummy.matrix);
    }
    flushInstanced(wind, wind.count);
    flushInstanced(debris, debris.count);
  }
}

export function updateAtmosphere(vfx, sim, dt, wind, getTerrainWorldY) {
  // 5. Crisp vertical blue pixel rain streaks (#60a5fa)
  const weather = sim.weather ?? WeatherKind.Clear;
  const isRaining = weather === WeatherKind.Rain || weather === WeatherKind.Storm;
  vfx.rainMesh.visible = isRaining;
  if (isRaining) {
    const activeCount = Math.max(1, Math.floor(MAX_RAIN * vfx.qualityScale * (weather === WeatherKind.Storm ? 1 : 0.58)));
    const slantX = wind * 0.4;
    const tiltZ = -Math.atan2(slantX, 42);
    for (let i = 0; i < activeCount; i++) {
      const s = vfx.rainSeeds[i];
      s.y -= s.speed * dt;
      s.x += slantX * dt;
      if (s.y < 0) {
        s.y = 50 + Math.random() * 8;
        s.x = (Math.random() - 0.5) * 96;
      }
      if (s.x > 48) s.x -= 96;
      if (s.x < -48) s.x += 96;
      vfx._dummy.position.set(s.x, s.y, s.z);
      vfx._dummy.rotation.set(0, 0, tiltZ);
      vfx._dummy.scale.set(1, weather === WeatherKind.Storm ? 1.25 : 1.0, 1);
      vfx._dummy.updateMatrix();
      vfx.rainMesh.setMatrixAt(i, vfx._dummy.matrix);
    }
    flushInstanced(vfx.rainMesh, activeCount);
    vfx.rainMat.color.setHex(weather === WeatherKind.Storm ? 0x93c5fd : 0x60a5fa);
    vfx.rainMat.opacity = weather === WeatherKind.Storm ? 0.72 : 0.56;
  }

  // 6. Blocky white/cyan pixel wind particles (intensified during Hurricane / Tornado)
  if (vfx.hurricaneTimer > 0) vfx.hurricaneTimer = Math.max(0, vfx.hurricaneTimer - dt);
  const windAbs = Math.abs(wind);
  const isTornado = weather === WeatherKind.Tornado;
  const showWind = windAbs > 0.6 || weather === WeatherKind.Storm || isTornado || vfx.hurricaneTimer > 0;
  vfx.windMesh.visible = showWind;
  if (showWind) {
    const dir = wind >= 0 ? 1 : -1;
    const boost = vfx.hurricaneTimer > 0 ? 2.4 : (isTornado ? 2.0 : 1.0);
    const speedMul = Math.max(8, windAbs * 5.5) * boost;
    const activeWind = Math.max(1, Math.floor(MAX_WIND * vfx.qualityScale * (vfx.hurricaneTimer > 0 || isTornado ? 1 : 0.65)));
    for (let i = 0; i < activeWind; i++) {
      const s = vfx.windSeeds[i];
      s.x += dir * speedMul * s.speed * dt;
      if (s.x > 48) s.x = -48;
      if (s.x < -48) s.x = 48;
      const bobY = Math.round(Math.sin(vfx.time * 2.2 + i) * 2) * 0.12;
      vfx._dummy.position.set(s.x, s.y + bobY, s.z);
      vfx._dummy.rotation.set(0, 0, 0);
      vfx._dummy.scale.set(
        s.len * ((vfx.hurricaneTimer > 0 || isTornado) ? 1.8 : 1.0),
        1,
        1
      );
      vfx._dummy.updateMatrix();
      vfx.windMesh.setMatrixAt(i, vfx._dummy.matrix);
      vfx._color.setHex(s.isCyan ? 0xbae6fd : 0xf8fafc);
      vfx.windMesh.setColorAt(i, vfx._color);
    }
    flushInstanced(vfx.windMesh, activeWind, true);
    vfx.windMat.opacity = (vfx.hurricaneTimer > 0 || isTornado) ? 0.72 : Math.min(0.5, 0.14 + windAbs * 0.055);
  }

  // 6a. Voxel Snowfall during WeatherKind.Snow
  const isSnowing = weather === WeatherKind.Snow;
  vfx.snowMesh.visible = isSnowing;
  if (isSnowing) {
    const snowCount = Math.max(1, Math.floor(MAX_SNOW * vfx.qualityScale));
    vfx.snowMesh.count = snowCount;
    for (let i = 0; i < snowCount; i++) {
      const s = vfx.snowSeeds[i];
      s.y -= s.speed * dt;
      s.x += (wind * 1.4 + Math.sin(vfx.time * 1.8 + s.sway) * 2.2) * dt;
      if (s.y < 0) {
        s.y = 50 + Math.random() * 8;
        s.x = (Math.random() - 0.5) * 98;
      }
      if (s.x > 49) s.x -= 98;
      if (s.x < -49) s.x += 98;
      vfx._dummy.position.set(s.x, s.y, s.z);
      vfx._dummy.rotation.set(0, vfx.time + s.sway, 0);
      vfx._dummy.scale.setScalar(s.scale);
      vfx._dummy.updateMatrix();
      vfx.snowMesh.setMatrixAt(i, vfx._dummy.matrix);
    }
    flushInstanced(vfx.snowMesh, snowCount);
  }

  // 6b. Ambient dust & rubble bursts during WeatherKind.Earthquake
  vfx._quakeDustTimer = (vfx._quakeDustTimer ?? 0) - dt;
  if (weather === WeatherKind.Earthquake && sim.state === RunState.Fighting && vfx._quakeDustTimer <= 0) {
    vfx._quakeDustTimer = vfx.qualityScale < 0.3 ? 0.34 : 0.16;
    for (let i = 0; i < 2; i++) {
      const ex = (Math.random() - 0.5) * 84;
      const ez = (Math.random() - 0.5) * 14;
      const gy = getTerrainWorldY ? getTerrainWorldY(sim, ex, ez) : 5.5;
      spawnBurst(vfx, ex, gy + 0.25, ez, i % 2 === 0 ? 0x785a3c : 0xa17c52, 4, 4.2);
    }
  }

  // Falling Voxel Meteors synced to sim.meteors
  const meteors = sim.meteors || [];
  for (let i = 0; i < vfx.meteorPool.length; i++) {
    const slot = vfx.meteorPool[i];
    const m = meteors[i];
    if (m && m.active) {
      const mx = gameToWorldX(m.x);
      const my = gameToWorldY(m.y);
      slot.g.visible = true;
      slot.g.position.set(mx, my, 0);
      slot.spin += dt * 7.5;
      slot.g.rotation.set(slot.spin * 0.7, slot.spin, slot.spin * 0.4);
      slot.glow.scale.setScalar(1.3 + Math.sin(vfx.time * 24 + i) * 0.16);
      if (vfx.qualityScale >= 0.3 && vfx._trailSpawnAccum >= 0.05) {
        spawnBurst(vfx, mx, my + 0.5, 0, i % 2 === 0 ? 0xf97316 : 0xfde047, 1, 2.2);
      }
    } else {
      slot.g.visible = false;
    }
  }

  updateTornadoParticles(vfx, sim, getTerrainWorldY);
}

export function updateZoneAmbients(vfx, sim, dt, getTerrainWorldY) {
  // 6a. Ambient ground & commander zone particles (throttled, defensive optional chaining)
  vfx._zoneAmbientAccum = (vfx._zoneAmbientAccum ?? 0) + dt;
  if (vfx._zoneAmbientAccum >= 0.24 && vfx.qualityScale >= 0.3) {
    vfx._zoneAmbientAccum = 0;
    const zones = sim?.groundZones;
    if (Array.isArray(zones)) {
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (!z || !z.active || (z.timer ?? z.ttl ?? 0) <= 0) continue;
        const zx = gameToWorldX(z.x ?? 200);
        const zy = getTerrainWorldY ? getTerrainWorldY(sim, zx, 0) : 0.25;
        const isPoison = z.kind === 'poison' || z.kind === 'poisonMud' || z.kind === 'poison_mud';
        spawnIconParticles(vfx, zx + (Math.random() - 0.5) * 3.2, zy + 0.25, (Math.random() - 0.5) * 3.0, isPoison ? 'poison' : 'flame', 1, {
          spread: 1.4,
          scale: 0.62,
          vyBase: 1.1,
          duration: 0.65,
        });
      }
    }
    const cStates = sim?.commanderState;
    if (Array.isArray(cStates)) {
      for (let side = 0; side < cStates.length; side++) {
        const st = cStates[side];
        if (!st) continue;
        const activeZones = [
          { active: st.sanctuaryTimer > 0, x: st.sanctuaryX ?? 200, radius: 56, kind: 'heal', color: 0x4ade80 },
          { active: st.fireWallTimer > 0, x: 200, radius: 42, kind: 'flame', color: 0xf97316 },
          { active: (sim.fireWallTimer?.[side] ?? 0) > 0, x: 200, radius: 36, kind: 'flame', color: 0xfb923c },
          { active: st.poisonCloudTimer > 0, x: st.poisonCloudX ?? 200, radius: 48, kind: 'poison', color: 0x84cc16 },
          { active: st.starZoneTimer > 0, x: st.starZoneX ?? 200, radius: 52, kind: 'enchant', color: 0xc084fc },
        ];
        for (const entry of activeZones) {
          if (!entry.active) continue;
          const zx = gameToWorldX(entry.x);
          const zy = getTerrainWorldY ? getTerrainWorldY(sim, zx, 0) : 0.35;
          const rad = Math.max(2.2, Math.min(14, entry.radius * 0.14));
          spawnWardRing(vfx, zx, zy + 0.2, 0, entry.color, rad, { duration: 0.42, spin: 0.5 });
          spawnIconParticles(vfx, zx, zy + 0.6, 0, entry.kind, 2, {
            colorHex: entry.color,
            spread: rad * 0.65,
            scale: 0.65,
            vyBase: 1.2,
            duration: 0.65,
          });
        }
      }
    }
  }
}
