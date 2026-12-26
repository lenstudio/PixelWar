import {
  GAME_WIDTH,
  TERRAIN_PROFILES,
  AIRDROP_RADIUS,
  AIRDROP_DESCENT,
  FOREST_SIGN_FLIGHT_TIME,
  ROAD_STRETCH,
  TEAM_SIZE,
  CASTLE_HEIGHT,
  CASTLE_HALF_WIDTH,
  POOL_CAP,
  Role,
  FlightPhase,
  RunState,
  MagicElement,
  EARTH_WALL_HALF_WIDTH,
  WeatherKind,
  getUnitBlastLift,
} from '../constants.js';
import {
  AIRDROP_REWARDS,
  ATTACK_INTERVAL,
  BASE_DAMAGE,
  MOVE_SPEED,
  clampCol,
  createAirdrop,
} from './state.js';

export function getAirdropRewardName(sim) {
  return AIRDROP_REWARDS[sim.airdrop.reward].name;
}

export function updateAirdrop(sim, dt) {
  const drop = sim.airdrop;
  drop.timer -= dt;
  if (drop.phase === 'waiting') {
    if (drop.timer > 0) return;
    drop.phase = 'falling';
    drop.x = GAME_WIDTH * 0.5 + Math.round((sim._randUnit() - 0.5) * 32);
    drop.reward = sim._nextRand() % AIRDROP_REWARDS.length;
    drop.timer = AIRDROP_DESCENT;
    sim._showBanner(`空投来袭 · ${sim.getAirdropRewardName()}`, 2);
    sim._emit('airdrop_incoming', { x: drop.x });
    return;
  }
  if (drop.phase === 'falling') {
    if (drop.timer > 0) return;
    drop.phase = 'landed';
    drop.timer = 22;
    sim._addParticles(drop.x, sim.terrainY[clampCol(drop.x)] - 3, 8);
    sim._emit('airdrop_land', { x: drop.x });
  }
  if (drop.timer <= 0) {
    sim.airdrop = { ...createAirdrop(), timer: 28 };
    sim._showBanner('空投补给已过期', 1.4);
    return;
  }

  const inRange = (unit) => unit.alive && unit.garrisonSlot < 0 && unit.role !== Role.DragonRider &&
    !unit.thrownToCastle && unit.tornado.lift === 0 && Math.abs(unit.x - drop.x) <= AIRDROP_RADIUS;
  const blue = sim.leftTeam.some(inRange);
  const red = sim.rightTeam.some(inRange);
  drop.contested = blue && red;
  if (drop.contested) return;
  const side = blue ? 0 : red ? 1 : -1;
  if (drop.owner !== side) {
    drop.owner = side;
    drop.progress = 0;
  }
  if (side < 0) return;
  drop.progress += dt / 1.6;
  if (drop.progress < 1) return;

  const reward = AIRDROP_REWARDS[drop.reward];
  sim._addStrategyPoints(side, reward.points);
  sim.reservePopulation[side] = Math.min(POOL_CAP, sim.reservePopulation[side] + reward.reserve);
  sim._showBanner(`${sim.getCommanderName(side)}夺取空投 · ${reward.name}`, 2.4);
  sim._addParticles(drop.x, sim.terrainY[clampCol(drop.x)] - 12, 12);
  sim._emit('airdrop_captured', { side, x: drop.x });
  sim.airdrop = { ...createAirdrop(), timer: 28 };
}

export function updateForestSign(sim) {
  const sign = sim.forestSign;
  if (sign.phase === 'forest' && sign.dropAt >= 0 && sim.battleTime >= sign.dropAt) {
    sign.phase = 'flying';
    sim._emit('forest_sign_fly', { x: sign.x });
  }
  if (sign.phase === 'flying' && sim.battleTime >= sign.dropAt + FOREST_SIGN_FLIGHT_TIME) {
    sign.phase = 'landed';
    sim._emit('hit', { x: sign.x, y: sim.terrainY[clampCol(sign.x)] });
  }
}

export function damageForestSign(sim, damage, x, y, radius, laneOffset = 0) {
  const sign = sim.forestSign;
  if (sign.phase !== 'landed') return false;
  const ground = sim.terrainY[clampCol(sign.x)];
  if (Math.abs(sign.x - x) > 14 + radius || Math.abs(ground - 15 - y) > 11 + radius ||
      Math.abs(laneOffset) > 5 + radius) return false;
  sign.hp = Math.max(0, sign.hp - damage);
  if (sign.hp === 0) {
    sign.phase = 'broken';
    sign.brokenAt = sim.battleTime;
    sim._emit('forest_sign_break', { x: sign.x, y: ground });
  }
  return true;
}

export function generateTerrain(sim, _roundNum) {
  const sandboxTerrain = sim.sandboxConfig?.terrain;
  const selected = TERRAIN_PROFILES.findIndex(([id]) => id === sandboxTerrain);
  const kind = selected >= 0 ? selected : sim._nextRand() % TERRAIN_PROFILES.length;
  sim.terrainProfile = sandboxTerrain === 'flat' ? 'flat' : TERRAIN_PROFILES[kind][0];
  sim.terrainShift = null;
  const phase = sim._randUnit() * 1.5;

  for (let x = 0; x < GAME_WIDTH; x++) {
    let h = 242.0;
    const nx = x / GAME_WIDTH;
    const center = Math.abs(2 * x / (GAME_WIDTH - 1) - 1);
    switch (kind) {
      case 0:
        h = 236.0 - 26.0 * Math.sin(nx * 3.14159) - 10.0 * Math.sin(nx * 10.0 + phase);
        break;
      case 1:
        if (x < 136) h = 208.0 + 10.0 * Math.sin(nx * 12.0);
        else if (x > 264) h = 206.0 + 10.0 * Math.cos(nx * 12.0);
        else h = 258.0 - 8.0 * Math.cos((nx - 0.5) * 14.0);
        break;
      case 2:
        h = 246.0 - 76.0 * Math.exp(-((nx - 0.5) * (nx - 0.5)) / 0.022);
        break;
      case 3:
        if (x > 176 && x < 224) {
          h = (Math.floor(x / 12) & 1) ? 186.0 : 202.0;
        } else {
          h = 238.0 - 18.0 * Math.sin(nx * 6.28 + phase);
        }
        break;
      case 4:
        h = 220.0 + 22.0 * Math.sin(nx * 4.2 + phase) - 14.0 * Math.cos(nx * 2.2);
        break;
      case 5: // Broad shelves joined by short ramps.
        h = center < 0.21 ? 181 : center < 0.44 ? 202 : center < 0.65 ? 224 : 245;
        break;
      case 6: // Low bowls on either side of a raised crossing.
        h = 218 + 46 * Math.exp(-Math.pow((center - 0.35) / 0.16, 2)) - 21 * Math.exp(-Math.pow(center / 0.16, 2));
        break;
      case 7: // Two wave crests per side; shift their spacing by seed.
        h = 229 + 26 * Math.cos(center * Math.PI * (4.5 + phase * 0.6));
        break;
      case 8: // High flanks with a shallow saddle through the middle.
        h = 242 - 60 * Math.exp(-Math.pow((center - 0.52) / 0.2, 2)) - 9 * Math.exp(-Math.pow(center / 0.28, 2));
        break;
      case 9: // Canyon: steep central gorge with high cliffs.
        h = 204 + 58 * Math.exp(-Math.pow(center / 0.16, 2));
        break;
      case 10: // Twin peaks: two prominent peaks flanking a central pass.
        h = 242 - 64 * Math.exp(-Math.pow((center - 0.42) / 0.15, 2));
        break;
      case 11: // Plateau: broad flat high ground in the middle.
        h = center < 0.34 ? 190 : 190 + Math.min(54, (center - 0.34) * 145);
        break;
      case 12: // Moat: twin trenches in front of each castle.
        h = 216 + 44 * Math.exp(-Math.pow((center - 0.62) / 0.11, 2));
        break;
      case 13: // Sawtooth: repeated asymmetric ridges across the field.
        h = 224 + 24 * ((((nx * 5.0 + phase * 0.2) % 1) + 1) % 1 - 0.5);
        break;
      case 14: // Arch: wide smooth parabolic arch across the battlefield.
        h = 186 + 62 * (center * center);
        break;
      case 15: // Crater: wide central bowl with raised rim.
        h = 226 + 38 * Math.exp(-Math.pow(center / 0.24, 2)) - 22 * Math.exp(-Math.pow((center - 0.36) / 0.12, 2));
        break;
      case 16: // Stairway: ascending steps from one side to the other.
        h = 248 - Math.floor(nx * 6) * 10;
        break;
      case 17: // Island: low flats on both sides, steep central mesa.
        h = 248 - 62 * Math.exp(-Math.pow(center / 0.22, 6));
        break;
    }
    // Smaller ridges break up the long climbs. Fade them out on the approaches.
    const edge = Math.min(x, GAME_WIDTH - 1 - x);
    const fade = Math.min(1, Math.max(0, (edge - 44) / 38));
    const hills = Math.sin(nx * Math.PI * (8 + 2 * (kind % 3)) + phase * 3) * 7.5
      + Math.sin(nx * Math.PI * 17 - phase * 2) * 3.2;
    if (kind < 5) h += fade * fade * (3 - 2 * fade) * hills;
    // Increase the relief of generated profiles while keeping the flat sandbox level.
    let iy = Math.round(sandboxTerrain === 'flat' ? 242 : 218 + (h - 218) * 1.28);
    if (iy < 140) iy = 140;
    if (iy > 272) iy = 272;
    sim.terrainY[x] = iy;
  }

  if (sim._nextRand() & 1) {
    for (let x = 0; x < GAME_WIDTH / 2; x++) {
      const old = sim.terrainY[x];
      sim.terrainY[x] = sim.terrainY[GAME_WIDTH - 1 - x];
      sim.terrainY[GAME_WIDTH - 1 - x] = old;
    }
  }
  const pad = CASTLE_HALF_WIDTH * 2 + 2;
  sim.terrainY.fill(sim.terrainY[pad], 0, pad);
  sim.terrainY.fill(sim.terrainY[GAME_WIDTH - 1 - pad], GAME_WIDTH - pad);
  sim._smoothTerrain();
  sim.terrainBaseline.set(sim.terrainY);
  sim.terrainVersion++;
}

export function smoothTerrain(sim, arr = sim.terrainY) {
  const maxSlope = 2;
  for (let x = 1; x < GAME_WIDTH; x++) {
    arr[x] = Math.max(arr[x], arr[x - 1] - maxSlope);
  }
  for (let x = GAME_WIDTH - 2; x >= 0; x--) {
    arr[x] = Math.max(arr[x], arr[x + 1] - maxSlope);
  }
}

export function syncGroundHeights(sim) {
  for (let i = 0; i < TEAM_SIZE; i++) {
    sim.leftTeam[i].groundY = sim._unitGroundY(sim.leftTeam[i]);
    sim.rightTeam[i].groundY = sim._unitGroundY(sim.rightTeam[i]);
  }
  if (sim.leftCatapult) sim.leftCatapult.groundY = sim.terrainY[clampCol(sim.leftCatapult.x)];
  if (sim.rightCatapult) sim.rightCatapult.groundY = sim.terrainY[clampCol(sim.rightCatapult.x)];
}

export function buildEarthquakeTarget(sim, fromY) {
  const out = new Int16Array(GAME_WIDTH);
  const numBumps = 4 + (sim._nextRand() % 3);
  const bumps = [];
  let hasRise = false;
  let hasDip = false;
  for (let b = 0; b < numBumps; b++) {
    const cx = (b + 0.15 + sim._randUnit() * 0.7) / numBumps;
    const sigma = 0.08 + sim._randUnit() * 0.10;
    const curH = fromY[clampCol(cx * (GAME_WIDTH - 1))];
    let sign;
    if (curH < 185) sign = 1;
    else if (curH > 238) sign = -1;
    else sign = (sim._nextRand() & 1) ? 1 : -1;
    if (sign < 0) hasRise = true;
    else hasDip = true;
    const amp = 32 + sim._randUnit() * 34;
    bumps.push({ cx, sigma, sign, amp });
  }
  if (!hasRise) bumps[sim._nextRand() % numBumps].sign = -1;
  else if (!hasDip) bumps[sim._nextRand() % numBumps].sign = 1;

  const baseLevel = 208 + (sim._randUnit() - 0.5) * 28;
  const waveFreq = 2.5 + sim._randUnit() * 3.5;
  const wavePhase = sim._randUnit() * Math.PI * 2;
  const waveAmp = 10 + sim._randUnit() * 14;

  const sampleRaw = (x) => {
    const nx = x / (GAME_WIDTH - 1);
    let h = baseLevel + Math.sin(nx * Math.PI * waveFreq + wavePhase) * waveAmp;
    for (let b = 0; b < bumps.length; b++) {
      const bp = bumps[b];
      const d = (nx - bp.cx) / bp.sigma;
      h += bp.sign * bp.amp * Math.exp(-d * d);
    }
    return Math.max(150, Math.min(262, h));
  };

  const pad = CASTLE_HALF_WIDTH * 2 + 2;
  const clampPad = (h) => Math.max(186, Math.min(250, Math.round(h)));
  let leftPadY = clampPad(sampleRaw(pad));
  let rightPadY = clampPad(sampleRaw(GAME_WIDTH - 1 - pad));
  const nudgePad = (targetY, curY) => {
    if (Math.abs(targetY - curY) >= 10) return targetY;
    const dir = curY < 218 ? 1 : -1;
    return clampPad(curY + dir * (10 + Math.round(sim._randUnit() * 8)));
  };
  leftPadY = nudgePad(leftPadY, fromY[pad]);
  rightPadY = nudgePad(rightPadY, fromY[GAME_WIDTH - 1 - pad]);

  for (let x = 0; x < GAME_WIDTH; x++) {
    if (x < pad) {
      out[x] = leftPadY;
    } else if (x >= GAME_WIDTH - pad) {
      out[x] = rightPadY;
    } else {
      const rawH = sampleRaw(x);
      const edgeY = x < GAME_WIDTH / 2 ? leftPadY : rightPadY;
      const t = Math.min(1, Math.min(x - pad, GAME_WIDTH - 1 - pad - x) / 24);
      const s = t * t * (3 - 2 * t);
      out[x] = Math.max(150, Math.min(262, Math.round(edgeY + (rawH - edgeY) * s)));
    }
  }
  sim._smoothTerrain(out);
  out.fill(out[pad], 0, pad);
  out.fill(out[GAME_WIDTH - 1 - pad], GAME_WIDTH - pad);
  return out;
}

export function startEarthquakeWave(sim, isStart = false) {
  const from = Int16Array.from(sim.terrainY);
  const to = sim._buildEarthquakeTarget(from);
  sim.terrainShift = {
    from,
    to,
    t: 0.0,
    dur: 1.6 + sim._randUnit() * 0.9,
  };
  sim.shakeFrames = Math.max(sim.shakeFrames, isStart ? 7 : 4);
  sim._emit('earthquake', { phase: isStart ? 'start' : 'wave' });
}

export function stopEarthquake(sim) {
  if (!sim.terrainShift) return;
  sim.terrainShift = null;
  sim.terrainBaseline.set(sim.terrainY);
  sim._syncGroundHeights();
  sim.terrainVersion++;
  sim._emit('earthquake', { phase: 'end' });
}

export function updateTerrainShift(sim, dt) {
  if (sim.weather !== WeatherKind.Earthquake) {
    if (sim.terrainShift) sim._stopEarthquake();
    return;
  }
  if (sim.state !== RunState.Fighting) return;
  if (!sim.terrainShift) sim._startEarthquakeWave(true);
  const q = sim.terrainShift;
  q.t = Math.min(q.dur, q.t + dt);
  const u = q.t / q.dur;
  const k = u * u * (3 - 2 * u);
  const from = q.from;
  const to = q.to;
  let changed = false;
  for (let x = 0; x < GAME_WIDTH; x++) {
    const nextY = Math.round(from[x] + (to[x] - from[x]) * k);
    if (nextY !== sim.terrainY[x]) {
      sim.terrainY[x] = nextY;
      sim.terrainBaseline[x] = nextY;
      changed = true;
    } else if (sim.terrainBaseline[x] !== nextY) {
      sim.terrainBaseline[x] = nextY;
    }
  }
  if (changed) {
    sim._syncGroundHeights();
    sim.terrainVersion++;
  }
  if ((sim.animTick % 12) === 0) {
    sim.shakeFrames = Math.max(sim.shakeFrames, 2);
  }
  if (q.t >= q.dur) {
    sim.terrainY.set(to);
    sim.terrainBaseline.set(to);
    sim._syncGroundHeights();
    sim.terrainVersion++;
    sim._startEarthquakeWave(false);
  }
}

export function carveCrater(sim, cx, cy, radius) {
  const startX = Math.max(6, cx - radius);
  const endX = Math.min(GAME_WIDTH - 7, cx + radius);
  for (let x = startX; x <= endX; x++) {
    const dx = x - cx;
    const depth = Math.trunc(Math.sqrt(Math.max(0.0, radius * radius - dx * dx)));
    const newY = cy + Math.trunc(depth / 2);
    if (newY > sim.terrainY[x]) {
      sim.terrainY[x] = Math.min(272, newY);
    }
  }
  sim._smoothTerrain();
  sim.terrainVersion++;
  for (let i = 0; i < TEAM_SIZE; i++) {
    sim.leftTeam[i].groundY = sim._unitGroundY(sim.leftTeam[i]);
    sim.rightTeam[i].groundY = sim._unitGroundY(sim.rightTeam[i]);
  }
  sim.leftCatapult.groundY = sim.terrainY[clampCol(sim.leftCatapult.x)];
  sim.rightCatapult.groundY = sim.terrainY[clampCol(sim.rightCatapult.x)];
  sim._emit('crater', { x: cx, y: cy, radius });
}

export function airExposed(_sim, unit) {
  return unit.role !== Role.DragonRider || unit.flightPhase !== FlightPhase.Cruise || unit.tornado.lift > 0;
}

export function hitY(_sim, unit) {
  return (unit.role === Role.DragonRider ? unit.flightY : unit.groundY - 12.0) - unit.tornado.lift;
}

export function getVisualY(_sim, unit) {
  if (unit.role === Role.DragonRider) return unit.flightY - unit.tornado.lift;
  return unit.groundY + unit.laneOffset + unit.tornado.drift - getUnitBlastLift(unit) - unit.tornado.lift;
}

export function unitGroundY(sim, unit) {
  if (unit.garrisonSlot >= 0) {
    return sim.terrainY[clampCol(sim.getCastleX(unit.leftSide))] - CASTLE_HEIGHT;
  }
  return sim.terrainY[clampCol(unit.x)];
}

export function terrainMoveSpeed(sim, a, direction) {
  const x = clampCol(a.x);
  const ahead = clampCol(x + direction * 2);
  const span = Math.abs(ahead - x);
  // In simulation coordinates, smaller terrainY is higher elevation.
  const slope = span > 0 ? (sim.terrainY[ahead] - sim.terrainY[x]) / span : 0;
  // Continuous slope factor: uphill slows down proportionally (floored at 0.5x so steep slopes never trap units),
  // downhill speeds up smoothly (capped at 1.25x).
  const slopeFactor = slope < 0
    ? Math.max(0.5, 1.0 + slope * 0.25)
    : slope > 0
      ? Math.min(1.25, 1.0 + slope * 0.125)
      : 1.0;
  const speed = (a.isTroll ? 26.0 : MOVE_SPEED[a.role]) * sim._moveMultiplier(a);
  let base = speed * slopeFactor / ROAD_STRETCH;
  if (sim._reworkCfg && (a._bMoveBuffTimer || 0) > 0) {
    base *= sim._reworkCfg.priest.moveSpdMult;
  }
  return Math.max(0.5, base);
}

export function earthWallBetween(sim, fromX, toX, clearance = 0, unit = null) {
  const distance = Math.abs(toX - fromX);
  if (distance === 0) return null;
  const direction = Math.sign(toX - fromX);
  let nearest = null;
  let nearestDistance = distance + EARTH_WALL_HALF_WIDTH + clearance;
  for (const wall of sim.covers) {
    if (!wall.isEarthWall || wall.hp <= 0) continue;
    const offset = (wall.x - fromX) * direction;
    // A wall that rose around a unit lets it step out on its own side,
    // while preventing units on or before the wall center from clipping through.
    const sameCenterBlocked = offset === 0 && (!unit || direction === (unit.leftSide ? 1 : -1));
    if ((offset > 0 || sameCenterBlocked) && offset <= nearestDistance) {
      nearest = wall;
      nearestDistance = offset;
    }
  }
  return nearest;
}

export function moveGroundUnit(sim, unit, toX) {
  const clearance = unit.isTroll ? 6 : unit.role === Role.Cavalry ? 4 : 3;
  const wall = sim._earthWallBetween(unit.x, toX, clearance, unit);
  if (!wall) {
    unit.x = toX;
    return null;
  }
  const direction = Math.sign(toX - unit.x);
  const stopX = wall.x - direction * (EARTH_WALL_HALF_WIDTH + clearance);
  unit.x = direction > 0 ? Math.max(unit.x, stopX) : Math.min(unit.x, stopX);
  if (unit.chargeDistance >= 32) sim._addPopup(unit.x, sim._hitY(unit) - 14, '冲锋受阻');
  unit.chargeDistance = 0;
  return wall;
}

export function attackEarthWall(sim, unit, wall) {
  if (unit.reloadTimer > 0) return;
  const damage = sim._unitAttackDamage(unit, unit.isTroll ? 18 : BASE_DAMAGE[unit.role]);
  const y = sim.terrainY[clampCol(wall.x)] - 12;
  sim._damageObject(wall, damage, wall.leftSide === unit.leftSide ? null : unit.leftSide ? 0 : 1, wall.x, y);
  unit.effectX = wall.x;
  unit.effectY = y;
  unit.attackFlash = 0.24;
  unit.reloadTimer = ATTACK_INTERVAL[unit.role];
  sim._emit('element_impact', { element: MagicElement.Earth, x: wall.x, y, laneOffset: unit.laneOffset });
  if (wall.hp === 0) {
    sim._addPopup(wall.x, y - 15, '土墙崩塌！');
    sim._emit('cover_break', { x: wall.x, y });
  }
}
