import {
  GAME_WIDTH,
  TEAM_SIZE,
  GRAVITY,
  Role,
  Posture,
  RunState,
  FRONT_STANDS,
  worldToGameX,
} from '../constants.js';
import {
  ATTACK_INTERVAL,
  BASE_RANGE,
  STAND_GAME_Y,
  STAND_LANE,
  clampCol,
  createUnit,
  resetUnit,
} from './state.js';

// 屠龙增益：击杀 boss 的一方全军 90s 攻击+15% 攻速+10%
export function dragonSlayerActive(sim, side) {
  return sim.dragonSlayerBuff.side === side && sim.dragonSlayerBuff.timer > 0;
}

export function damageDragonBoss(sim, damage, attackerSide, x, y) {
  const dragon = sim.dragon;
  if (!dragon.alive) return;
  sim._damageObject(dragon, damage, attackerSide, x, y);
  dragon.hurtFlash = 0.22;
  if (dragon.hp === 0) {
    dragon.alive = false;
    dragon.swoopPhase = 'idle';
    dragon.swoopPhaseTimer = 0;
    dragon.firePhase = 'idle';
    dragon.firePhaseTimer = 0;
    dragon.fireFlash = 0;
    dragon.fireIgnited = false;
    sim.roundStats[attackerSide === 0 || attackerSide === 1 ? attackerSide : 0].kills++;
    if (attackerSide === 0 || attackerSide === 1) {
      sim._addScore(500);
      sim.shakeFrames = Math.max(sim.shakeFrames, 12);
      sim.dragonSlayerBuff = { side: attackerSide, timer: 90 };
      sim._showBanner(`巨龙已斩！${attackerSide === 0 ? '蓝方' : '红方'}龙血觉醒：全军 攻击+15% 攻速+10%`, 3.2);
      const winnerTeam = attackerSide === 0 ? sim.leftTeam : sim.rightTeam;
      const aliveUnits = [];
      for (let i = 0; i < winnerTeam.length; i++) {
        const u = winnerTeam[i];
        if (!u.alive || u.garrisonSlot >= 0 || u.tornado.lift > 0) continue;
        aliveUnits.push(u);
      }
      const targets = [];
      const maxTargets = 12;
      if (aliveUnits.length <= maxTargets) {
        for (const u of aliveUnits) {
          targets.push({
            x: u.x,
            y: u.role === Role.DragonRider ? u.flightY : u.groundY,
            laneOffset: u.laneOffset,
          });
        }
      } else {
        for (let k = 0; k < maxTargets; k++) {
          const u = aliveUnits[Math.floor((k * aliveUnits.length) / maxTargets)];
          targets.push({
            x: u.x,
            y: u.role === Role.DragonRider ? u.flightY : u.groundY,
            laneOffset: u.laneOffset,
          });
        }
      }
      sim._emit('dragon_slayer', {
        side: attackerSide,
        x: dragon.x,
        y: dragon.y,
        laneOffset: dragon.laneOffset,
        castleX: sim.getCastleX(attackerSide === 0),
        duration: 90,
        targets,
      });
    } else {
      sim._showBanner('巨龙已斩!', 1.3);
    }
    sim._addParticles(dragon.x, dragon.y, 18);
    sim._addPopup(dragon.x, dragon.y - 12.0, '巨龙击杀!');
    sim._emit('boss_death_roar', { x: dragon.x, y: dragon.y });
    sim._emit('explosion', { x: dragon.x, y: dragon.y, dragonBoss: true });
  }
}

export function updateDragon(sim, dt) {
  sim._updateDragonFires(dt);
  const dragon = sim.dragon;
  if (!dragon.alive) return;
  dragon.hurtFlash = Math.max(0, dragon.hurtFlash - dt);
  dragon.fireFlash = Math.max(0, dragon.fireFlash - dt);
  dragon.bobPhase += dt * 3.4;
  if (dragon.firePhase && dragon.firePhase !== 'idle') {
    sim._updateDragonFire(dt);
    return;
  }
  if (dragon.grabPhase !== 'idle') {
    dragon.grabPhase = 'idle';
    dragon.grabSerial = -1;
  }
  if (sim._updateDragonSwoop(dt)) return;

  dragon.x = Math.max(55, Math.min(345, dragon.x + dragon.vx * dt));
  if (dragon.x === 55) dragon.vx = Math.abs(dragon.vx);
  if (dragon.x === 345) dragon.vx = -Math.abs(dragon.vx);
  dragon.y += (82 + Math.sin(dragon.bobPhase) * 14 - dragon.y) * Math.min(1, dt * 4);
  dragon.y = Math.max(dragon.y, sim._dragonMinY(dragon.x));
  dragon.laneOffset *= Math.max(0, 1 - dt * 2);
  dragon.fireTimer -= dt;
  if (dragon.fireTimer > 0) return;

  const cluster = sim._findDensestDragonCluster(32, 14, 1);
  if (!cluster) {
    dragon.fireTimer = 0.6;
    return;
  }
  if (Math.abs(cluster.x - dragon.x) > 165) {
    dragon.vx = (cluster.x >= dragon.x ? 1 : -1) * Math.max(Math.abs(dragon.vx || 44), 60);
    dragon.fireTimer = 0.25;
    return;
  }
  const fireX = Math.max(40, Math.min(360, cluster.x));
  const fireLane = cluster.laneOffset;
  const elements = ['fire', 'ice', 'poison', 'thunder'];
  dragon.fireElement = elements[sim._nextRand() % elements.length];
  dragon.fireDir = fireX < dragon.x ? -1 : 1;
  dragon.vx = dragon.fireDir * 44;
  dragon.fireX = fireX;
  dragon.fireLane = fireLane;
  dragon.fireY = sim.terrainY[clampCol(fireX)];
  dragon.fireRadius = 32;
  dragon.fireLaneRadius = 14;
  dragon.firePhase = 'windup';
  dragon.firePhaseTimer = 0.42;
  dragon.fireDuration = 0.95;
  dragon.fireTickTimer = 0;
  dragon.fireIgnited = false;
  sim._emit('boss_breath_windup', { x: dragon.x, y: dragon.y, element: dragon.fireElement });
}

export function updateDragonFire(sim, dt) {
  const dragon = sim.dragon;
  dragon.firePhaseTimer = Math.max(0, dragon.firePhaseTimer - dt);
  const dir = dragon.fireDir || (dragon.vx < 0 ? -1 : 1);
  dragon.vx = dir * Math.abs(dragon.vx || 44);

  if (dragon.firePhase === 'windup') {
    const forwardDist = (dragon.fireX - dragon.x) * dir;
    if (forwardDist < 68) {
      dragon.x = Math.max(55, Math.min(345, dragon.x - dir * Math.min(80 * dt, 68 - forwardDist)));
    } else if (forwardDist > 125) {
      dragon.x = Math.max(55, Math.min(345, dragon.x + dir * Math.min(80 * dt, forwardDist - 125)));
    }
    const hoverY = 84 + Math.sin(dragon.bobPhase) * 6;
    dragon.y += (hoverY - dragon.y) * Math.min(1, dt * 4);
    dragon.y = Math.max(dragon.y, sim._dragonMinY(dragon.x));
    dragon.laneOffset += (dragon.fireLane * 0.55 - dragon.laneOffset) * Math.min(1, dt * 3.5);
    dragon.fireY = sim.terrainY[clampCol(dragon.fireX)];

    if (dragon.firePhaseTimer <= 0) {
      dragon.firePhase = 'breath';
      dragon.fireDuration = 0.95;
      dragon.firePhaseTimer = 0.95;
      dragon.fireFlash = 0.95;
      dragon.fireTickTimer = 0.14;
      dragon.fireIgnited = false;
      sim._emit('dragon_fire', {
        side: -1, boss: true,
        element: dragon.fireElement || 'fire',
        x: dragon.fireX, y: dragon.fireY, laneOffset: dragon.fireLane,
        radius: dragon.fireRadius, laneRadius: dragon.fireLaneRadius,
        sourceX: Math.max(0, Math.min(GAME_WIDTH, dragon.x + dir * 52)),
        sourceY: dragon.y - 7,
        sourceLane: dragon.laneOffset,
      });
    }
    return;
  }

  // 'breath' phase
  const forwardDist = (dragon.fireX - dragon.x) * dir;
  if (forwardDist < 56) {
    dragon.x = Math.max(55, Math.min(345, dragon.x - dir * 32 * dt));
  }
  dragon.y += (82 + Math.sin(dragon.bobPhase * 1.4) * 4 - dragon.y) * Math.min(1, dt * 4);
  dragon.y = Math.max(dragon.y, sim._dragonMinY(dragon.x));
  dragon.fireY = sim.terrainY[clampCol(dragon.fireX)];

  dragon.fireTickTimer -= dt;
  if (!dragon.fireIgnited && dragon.fireTickTimer <= 0) {
    dragon.fireIgnited = true;
    const elem = dragon.fireElement || 'fire';
    const radius = dragon.fireRadius;
    const laneRadius = dragon.fireLaneRadius;
    const troops = [...sim.leftTeam, ...sim.rightTeam];
    const thunderHits = [];

    if (elem === 'thunder') {
      sim.shakeFrames = Math.max(sim.shakeFrames, 6);
      sim._emit('thunder', { side: -1, x: dragon.fireX, y: dragon.fireY, laneOffset: dragon.fireLane, color: 0xa78bfa });
    }

    let hitCount = 0;
    for (const unit of troops) {
      if (!sim._dragonCanGrab(unit)) continue;
      const distance = Math.hypot((unit.x - dragon.fireX) / radius, (unit.laneOffset - dragon.fireLane) / laneRadius);
      if (distance > 1) continue;
      hitCount++;
      if (elem === 'ice') {
        sim._damageUnit(unit, Math.round(16 - 6 * distance), false, false, false, false, false);
        if (unit.alive) sim._applyIceHit(unit);
      } else if (elem === 'poison') {
        sim._damageUnit(unit, Math.round(14 - 5 * distance), false, false, false, false, false);
        if (unit.alive) {
          if (unit.poisonTicks === 0) unit.poisonTickTimer = 1.0;
          unit.poisonTicks = Math.max(unit.poisonTicks, 5);
          unit.poisonDmg = Math.max(unit.poisonDmg || 0, 4);
        }
      } else if (elem === 'thunder') {
        sim._damageUnit(unit, Math.round(22 - 8 * distance), false, false, false, false, false);
        if (unit.alive) {
          unit.paralyzeTimer = Math.max(unit.paralyzeTimer, 0.9);
        }
        if (thunderHits.length < 4) thunderHits.push(unit);
      } else {
        sim._damageUnit(unit, Math.round(20 - 8 * distance), false, false, false, false, false);
        if (unit.alive) {
          if (unit.burnTicks === 0) unit.burnTickTimer = 1.0;
          unit.burnTicks = Math.max(unit.burnTicks, 3);
        }
      }
    }

    if (elem === 'thunder' && thunderHits.length >= 2) {
      for (let k = 0; k < thunderHits.length - 1; k++) {
        const a = thunderHits[k];
        const b = thunderHits[k + 1];
        sim._emit('chain_lightning', {
          x1: a.x, y1: a.groundY - 12, lane1: a.laneOffset,
          x2: b.x, y2: b.groundY - 12, lane2: b.laneOffset,
          color: 0xa78bfa,
        });
      }
    }

    if (hitCount > 0) {
      if (elem === 'ice') sim._addPopup(dragon.fireX, dragon.fireY - 22, '寒冰吐息');
      else if (elem === 'poison') sim._addPopup(dragon.fireX, dragon.fireY - 22, '剧毒吐息');
      else if (elem === 'thunder') sim._addPopup(dragon.fireX, dragon.fireY - 22, '雷霆吐息');
    }

    const zoneDuration = elem === 'poison' ? 6.5 : elem === 'thunder' ? 5.0 : 6.0;
    sim._spawnDragonFire(dragon.fireX, dragon.fireLane, radius, laneRadius, zoneDuration, elem);
    sim._emit('dragon_fire_impact', {
      side: -1, boss: true,
      element: elem,
      x: dragon.fireX, y: dragon.fireY, laneOffset: dragon.fireLane,
      radius, laneRadius,
    });
  }

  if (dragon.firePhaseTimer <= 0) {
    dragon.firePhase = 'idle';
    dragon.fireTimer = 2.8 + sim._randUnit() * 1.4;
  }
}

export function spawnDragonFire(sim, x, laneOffset, radius, laneRadius, duration = 6.0, element = 'fire') {
  let slot = null;
  let oldest = sim.dragonFires[0];
  for (const z of sim.dragonFires) {
    if (z.active && (z.element || 'fire') === element &&
        Math.abs(z.x - x) < 12 && Math.abs(z.laneOffset - laneOffset) < 6) {
      z.x = (z.x + x) * 0.5;
      z.laneOffset = (z.laneOffset + laneOffset) * 0.5;
      z.radius = Math.max(z.radius, radius);
      z.laneRadius = Math.max(z.laneRadius, laneRadius);
      z.timer = duration;
      z.maxDuration = duration;
      return;
    }
    if (!z.active && !slot) slot = z;
    if (z.timer < oldest.timer) oldest = z;
  }
  const target = slot || oldest;
  target.active = true;
  target.element = element;
  target.strikeCount = 0;
  target.x = x;
  target.laneOffset = laneOffset;
  target.radius = radius;
  target.laneRadius = laneRadius;
  target.timer = duration;
  target.maxDuration = duration;
  target.tickTimer = 0.5;
}

export function updateDragonFires(sim, dt) {
  if (!sim.dragonFires) return;
  for (const z of sim.dragonFires) {
    if (!z.active) continue;
    z.timer -= dt;
    if (z.timer <= 0) {
      z.active = false;
      z.timer = 0;
      continue;
    }
    z.tickTimer -= dt;
    if (z.tickTimer > 0) continue;
    z.tickTimer += 0.5;
    const elem = z.element || 'fire';
    let strikeTarget = null;
    if (elem === 'thunder') z.strikeCount = (z.strikeCount || 0) + 1;
    for (const team of [sim.leftTeam, sim.rightTeam]) {
      for (let i = 0; i < TEAM_SIZE; i++) {
        const unit = team[i];
        if (!sim._dragonCanGrab(unit)) continue;
        const dist = Math.hypot((unit.x - z.x) / z.radius, (unit.laneOffset - z.laneOffset) / z.laneRadius);
        if (dist > 1) continue;
        if ((unit._dragonFireTickedAt ?? -10) >= sim.battleTime - 0.42) continue;
        unit._dragonFireTickedAt = sim.battleTime;
        if (elem === 'ice') {
          const dmg = Math.max(2, Math.round(4 - 2 * dist));
          sim._damageUnit(unit, dmg, false, false, false, false, false);
          if (unit.alive) {
            unit.iceSlowTimer = Math.max(unit.iceSlowTimer, 2.0);
            unit.attackSlowTimer = Math.max(unit.attackSlowTimer, 1.5);
            if (dist <= 0.55 && unit.freezeTimer <= 0 && unit.freezeImmuneTimer <= 0) {
              unit.freezeTimer = 1.6;
            }
          }
        } else if (elem === 'poison') {
          const dmg = Math.max(2, Math.round(5 - 2 * dist));
          sim._damageUnit(unit, dmg, false, false, false, false, false);
          if (unit.alive) {
            if (unit.poisonTicks === 0) unit.poisonTickTimer = 1.0;
            unit.poisonTicks = Math.max(unit.poisonTicks, 4);
            unit.poisonDmg = Math.min(7, Math.max(unit.poisonDmg || 0, 4) + (dist <= 0.55 ? 1 : 0));
          }
        } else if (elem === 'thunder') {
          const dmg = Math.max(3, Math.round(6 - 2 * dist));
          sim._damageUnit(unit, dmg, false, false, false, false, false);
          if (unit.alive) {
            unit.paralyzeTimer = Math.max(unit.paralyzeTimer, 0.35);
            if (!strikeTarget) strikeTarget = unit;
          }
        } else {
          const dmg = Math.max(3, Math.round(7 - 3 * dist));
          sim._damageUnit(unit, dmg, false, false, false, false, false);
          if (unit.alive) {
            if (unit.burnTicks === 0) unit.burnTickTimer = 1.0;
            unit.burnTicks = Math.max(unit.burnTicks, 2);
          }
        }
      }
    }
    if (elem === 'thunder' && z.strikeCount % 3 === 0 && strikeTarget && strikeTarget.alive) {
      sim._emit('thunder', {
        side: -1, x: strikeTarget.x, y: strikeTarget.groundY,
        laneOffset: strikeTarget.laneOffset, color: 0xc084fc,
      });
      sim._damageUnit(strikeTarget, 6, false, false, false, false, false);
    }
  }
}

export function dragonCanGrab(_sim, unit) {
  return unit.alive && unit.garrisonSlot < 0 && unit.role !== Role.DragonRider &&
    !unit.thrownToCastle && unit.tornado.lift === 0;
}

// boss 飞行高度上限：不得超过弓箭射程（y 最小值 = 地面 - 弓射程）
export function dragonMinY(sim, x) {
  return sim.terrainY[clampCol(Math.floor(x))] - BASE_RANGE[Role.Bow];
}

// 弓兵/术士集火 boss：boss 存活且在本方射程内
export function bossFocus(sim, a) {
  return sim.dragon.alive && (a.role === Role.Bow || a.role === Role.Mage) &&
    a.garrisonSlot < 0 && Math.abs(sim.dragon.x - a.x) <= BASE_RANGE[a.role] * 1.05;
}

export function grabWithDragon(sim, target, carrierSerial) {
  target.tornado.lift = 0.01;
  target.tornado.dragonHeld = true;
  target.tornado.dragonCarrier = carrierSerial;
  target.tornado.dropSpeed = 28;
  target.drawing = false;
  target.chargeDistance = 0;
  target.knockbackTimer = 0;
  target.blastLiftTimer = 0;
  sim._emit('dragon_grab', { x: target.x, y: target.groundY - 12, laneOffset: target.laneOffset, rider: carrierSerial > 0 });
}

export function carryDragonVictim(sim, target, x, y, laneOffset, feetOffset) {
  target.x = x;
  target.groundY = sim._unitGroundY(target);
  target.tornado.lift = Math.max(0.01, target.groundY - y - feetOffset);
  target.tornado.drift = laneOffset - target.laneOffset;
  target.vx = 0;
}

export function releaseDragonVictim(sim, target, canThrowToStands) {
  const flight = target.tornado;
  flight.dragonHeld = false;
  if (canThrowToStands && flight.lift >= 65) {
    sim._tryThrowToStands(target);
  }
}

export function tryThrowToStands(sim, unit, fromTroll = false) {
  if (sim._randUnit() >= 0.22) return false;
  const flight = unit.tornado;
  const side = sim._randUnit() < 0.5 ? -1 : 1;
  const y = (unit.role === Role.DragonRider ? unit.flightY : unit.groundY) - flight.lift;
  Object.assign(flight.standThrow, {
    active: true, time: 0, startX: unit.x, startY: y, startLane: unit.laneOffset + flight.drift,
    standX: worldToGameX(side * FRONT_STANDS.x + (unit.spawnSerial % 2 ? -4.55 : 4.55)), y, standBlend: 0,
    arc: Math.max(22, 108 - flight.lift * 0.7), fromTroll,
  });
  flight.slot = -1;
  flight.lift = Math.max(0.01, flight.lift);
  flight.dropSpeed = 0;
  flight.dragonCarrier = 0;
  unit.drawing = false;
  unit.chargeDistance = 0;
  unit.knockbackTimer = 0;
  unit.blastLiftTimer = 0;
  unit.vx = 0;
  sim._emit('stand_throw', { x: unit.x, y });
  return true;
}

export function updateStandThrow(sim, unit, dt) {
  const flight = unit.tornado;
  const toss = flight.standThrow;
  const apex = Math.min(toss.startY, STAND_GAME_Y) - toss.arc * 0.35;
  const riseTime = Math.sqrt(2 * (toss.startY - apex) / GRAVITY);
  const travelTime = riseTime + Math.sqrt(2 * (STAND_GAME_Y - apex) / GRAVITY);
  toss.time = Math.min(travelTime, toss.time + dt);
  const progress = toss.time / travelTime;
  toss.standBlend = progress;
  unit.x = toss.startX + (toss.standX - toss.startX) * progress;
  flight.drift = toss.startLane + (STAND_LANE - toss.startLane) * progress - unit.laneOffset;
  unit.groundY = sim._unitGroundY(unit);
  toss.y = apex + 0.5 * GRAVITY * (toss.time - riseTime) ** 2;
  flight.lift = Math.max(0.01, unit.groundY - toss.y);
  if (progress === 1) {
    sim._emit('stand_land', { x: unit.x, y: STAND_GAME_Y, laneOffset: STAND_LANE, stands: true });
    sim._leaveField(unit);
  }
}

export function leaveField(sim, unit) {
  const team = unit.leftSide ? sim.leftTeam : sim.rightTeam;
  const index = team.indexOf(unit);
  if (index < 0) return;

  const {
    x, groundY, laneOffset, role, leftSide, isTroll, hp, maxHp,
    spawnSerial, level, arrowElement, magicElement, shotCount, reloadTimer, drawDuration,
  } = unit;
  const { drift, standThrow } = unit.tornado;
  resetUnit(unit);
  Object.assign(unit, { x, groundY, laneOffset: laneOffset + drift, role, leftSide, isTroll, hp, maxHp, spawnSerial, spectating: true });
  if (role === Role.Bow || role === Role.Mage) {
    Object.assign(unit, { level, arrowElement, magicElement, shotCount, reloadTimer, drawDuration });
  }
  unit.tornado.standThrow = { ...standThrow, active: false };
  sim.fieldSpectators.push(unit);
  team[index] = createUnit();
}

export function updateFieldSpectators(sim, dt) {
  for (const unit of sim.fieldSpectators) {
    if (!unit.alive || (unit.role !== Role.Bow && unit.role !== Role.Mage)) continue;
    unit.attackFlash = Math.max(0, unit.attackFlash - dt);
    const attackStep = dt * sim._attackRate(unit);
    unit.reloadTimer = Math.max(0, unit.reloadTimer - attackStep);
    const opponents = unit.leftSide ? sim.rightTeam : sim.leftTeam;
    const target = sim._unitPosture(unit) === Posture.Retreat ? null : sim._chooseTarget(unit, opponents, false);
    if (!target) {
      unit.drawing = false;
      continue;
    }
    unit.effectX = target.x;
    unit.effectLaneOffset = target.laneOffset + target.tornado.drift;
    unit.facing = target.x >= unit.x ? 1 : -1;
    if (unit.role === Role.Mage) {
      if (unit.reloadTimer === 0) sim._castMageAttack(unit, target, opponents);
      continue;
    }
    if (unit.drawing) {
      unit.drawTimer += attackStep;
      if (unit.drawTimer >= unit.drawDuration) {
        sim._fireFrom(unit, false, false, target);
        unit.drawing = false;
        unit.attackFlash = 0.24;
        unit.reloadTimer = Math.max(0.1, ATTACK_INTERVAL[Role.Bow] - unit.drawDuration);
      }
    } else if (unit.reloadTimer === 0) {
      unit.drawing = true;
      unit.drawTimer = 0;
      sim._computeShotFor(unit, false, false, target);
    }
  }
}

export function landThrownUnit(sim, unit, damage, creditEnemy, swoop = false) {
  const flight = unit.tornado;
  unit.deployDust = 0.35;
  sim._emit('dragon_land', { x: unit.x, y: unit.groundY, laneOffset: unit.laneOffset + flight.drift, swoop });
  if (sim.state === RunState.Fighting) {
    sim._damageUnit(unit, damage, creditEnemy && !unit.leftSide, false, false, false, creditEnemy);
  }
}

export function findDensestDragonCluster(sim, radius, laneRadius, minCount = 1) {
  const troops = [...sim.leftTeam, ...sim.rightTeam];
  const crowd = troops.filter(unit => sim._dragonCanGrab(unit));
  if (crowd.length < minCount) return null;
  let best = null;
  for (const unit of crowd) {
    let count = 0;
    let sumX = 0;
    let sumLane = 0;
    for (const other of crowd) {
      if (Math.hypot((other.x - unit.x) / radius, (other.laneOffset - unit.laneOffset) / laneRadius) <= 1) {
        count++;
        sumX += other.x;
        sumLane += other.laneOffset;
      }
    }
    if (count < minCount) continue;
    let finalX = unit.x;
    let finalLane = unit.laneOffset;
    let finalCount = count;
    const cx = sumX / count;
    const cLane = sumLane / count;
    let centroidCount = 0;
    for (const other of crowd) {
      if (Math.hypot((other.x - cx) / radius, (other.laneOffset - cLane) / laneRadius) <= 1) centroidCount++;
    }
    if (centroidCount >= count) {
      finalX = cx;
      finalLane = cLane;
      finalCount = centroidCount;
    }
    const distToDragon = Math.abs(finalX - sim.dragon.x);
    if (!best || finalCount > best.score || (finalCount === best.score && distToDragon < best.distToDragon)) {
      best = {
        score: finalCount,
        x: finalX,
        laneOffset: finalLane,
        groundY: sim.terrainY[clampCol(finalX)],
        unit,
        distToDragon,
      };
    }
  }
  return best;
}

export function findDragonSwoopCluster(sim) {
  return sim._findDensestDragonCluster(72, 24, 4);
}

export function updateDragonSwoop(sim, dt) {
  const dragon = sim.dragon;
  dragon.swoopTimer -= dt;
  if (dragon.swoopPhase === 'idle') {
    if (dragon.swoopTimer > 0) return false;
    const cluster = sim._findDragonSwoopCluster();
    if (!cluster) {
      dragon.swoopTimer = 2.0;
      return false;
    }
    const swoopX = Math.max(48, Math.min(352, cluster.x));
    const swoopDir = Math.abs(swoopX - dragon.x) >= 24
      ? (swoopX >= dragon.x ? 1 : -1)
      : (dragon.x <= GAME_WIDTH / 2 ? 1 : -1);
    Object.assign(dragon, {
      swoopPhase: 'telegraph',
      swoopPhaseTimer: 0.55,
      swoopDir,
      swoopX,
      swoopLane: cluster.laneOffset,
      swoopRadius: 72,
      swoopLaneRadius: 24,
    });
    dragon.vx = swoopDir * Math.abs(dragon.vx || 44);
    sim._emit('boss_swoop_telegraph', { x: dragon.x, y: dragon.y });
    return true;
  }

  if (dragon.swoopPhase === 'telegraph') {
    dragon.swoopPhaseTimer = Math.max(0, (dragon.swoopPhaseTimer ?? 0) - dt);
    const dir = dragon.swoopDir || (dragon.vx < 0 ? -1 : 1);
    dragon.vx = dir * Math.abs(dragon.vx || 44);
    const distAhead = (dragon.swoopX - dragon.x) * dir;
    if (distAhead < 65) {
      dragon.x = Math.max(50, Math.min(350, dragon.x - dir * Math.min(95 * dt, 65 - distAhead)));
    }
    const ascendY = Math.max(sim._dragonMinY(dragon.x), 56);
    dragon.y += (ascendY - dragon.y) * Math.min(1, dt * 4.2);
    dragon.laneOffset += (dragon.swoopLane * 0.6 - dragon.laneOffset) * Math.min(1, dt * 3.5);
    if (dragon.swoopPhaseTimer <= 0) {
      dragon.swoopPhase = 'dive';
      dragon.swoopPhaseTimer = 1.6;
      sim._emit('boss_swoop_dive', { x: dragon.x, y: dragon.y });
      sim._emit('gust_shift', { windTarget: dir * 0.9 });
    }
    return true;
  }

  if (dragon.swoopPhase === 'pullout') {
    dragon.swoopPhaseTimer = Math.max(0, (dragon.swoopPhaseTimer ?? 0) - dt);
    const dir = dragon.swoopDir || (dragon.vx < 0 ? -1 : 1);
    dragon.x = Math.max(50, Math.min(350, dragon.x + dir * 115 * dt));
    if (dragon.x === 50) dragon.swoopDir = 1;
    if (dragon.x === 350) dragon.swoopDir = -1;
    dragon.vx = (dragon.swoopDir || dir) * Math.abs(dragon.vx || 44);
    const pullTargetY = Math.max(sim._dragonMinY(dragon.x), 74);
    dragon.y = Math.max(pullTargetY, dragon.y - 145 * dt);
    if (dragon.swoopPhaseTimer <= 0) {
      dragon.swoopPhase = 'idle';
    }
    return true;
  }

  // 'dive' phase: high-speed angled swoop into the target cluster
  dragon.swoopPhaseTimer = Math.max(0, (dragon.swoopPhaseTimer ?? 1.6) - dt);
  const targetY = sim.terrainY[clampCol(dragon.swoopX)] - 24;
  const dx = dragon.swoopX - dragon.x;
  const dy = targetY - dragon.y;
  dragon.x += Math.max(-210 * dt, Math.min(210 * dt, dx));
  dragon.y += Math.max(-210 * dt, Math.min(210 * dt, dy));
  dragon.laneOffset += (dragon.swoopLane - dragon.laneOffset) * Math.min(1, dt * 7);
  if (dragon.swoopPhaseTimer > 0 && (Math.abs(dx) > 7 || Math.abs(dy) > 6)) return true;

  // 触发贴地暴风冲击：真实抛物线 + 螺旋掀飞范围内单位，随后振翅拉升
  const dir = dragon.swoopDir || (dragon.vx < 0 ? -1 : 1);
  const radius = dragon.swoopRadius || 72;
  const laneRadius = dragon.swoopLaneRadius || 24;
  dragon.swoopPhase = 'pullout';
  dragon.swoopPhaseTimer = 0.70;
  dragon.swoopTimer = 10 + sim._randUnit() * 5;
  dragon.fireFlash = 0.55;
  sim.shakeFrames = Math.max(sim.shakeFrames, 10);

  const troops = [...sim.leftTeam, ...sim.rightTeam];
  let launched = 0;
  for (const victim of troops) {
    if (!sim._dragonCanGrab(victim)) continue;
    const ox = (victim.x - dragon.swoopX) / radius;
    const oz = (victim.laneOffset - dragon.swoopLane) / laneRadius;
    const distance = Math.hypot(ox, oz);
    if (distance > 1) continue;
    sim._damageUnit(victim, Math.round(18 - 8 * distance), false, false, false, false, false);
    if (!victim.alive || victim.garrisonSlot >= 0 || victim.tornado.lift > 0) continue;

    let nx = ox;
    let nz = oz;
    const normLen = Math.hypot(nx, nz);
    if (normLen < 0.08) {
      const ang = victim.spawnSerial * 2.39996;
      nx = Math.cos(ang);
      nz = Math.sin(ang);
    } else {
      nx /= normLen;
      nz /= normLen;
    }
    const liftFactor = 1.0 - 0.35 * distance;
    const outward = 16 + 24 * distance;
    const swirl = 18;

    const flight = victim.tornado;
    flight.slot = -1;
    flight.carry = 0;
    flight.bossSwoop = 1;
    flight.swoopUpSpeed = (168 + (victim.spawnSerial % 5) * 9) * liftFactor;
    flight.swoopVx = nx * outward - nz * swirl + dir * 10;
    flight.swoopVz = (nz * outward + nx * swirl) * 0.42;
    flight.swoopSpin = (victim.spawnSerial % 2 ? 1 : -1) * (6.2 + (victim.spawnSerial % 4) * 1.5);
    flight.lift = 0.01;
    flight.fallSpeed = 0;
    flight.dropSpeed = 0;
    flight.dragonHeld = false;
    flight.dragonCarrier = 0;
    victim.knockbackTimer = 0;
    victim.blastLiftTimer = 0;
    victim.drawing = false;
    victim.chargeDistance = 0;
    victim.thrownToCastle = false;
    sim._emit('dragon_grab', { x: victim.x, y: victim.groundY - 12, laneOffset: victim.laneOffset, rider: false, swoop: true });
    launched++;
  }
  if (launched > 0) {
    sim._addPopup(dragon.swoopX, sim.terrainY[clampCol(dragon.swoopX)] - 46, `俯冲卷起 ×${launched}`);
    sim._emit('boss_swoop_lift', { x: dragon.swoopX, y: sim.terrainY[clampCol(dragon.swoopX)], launched });
  }
  sim._emit('dragon_swoop', {
    side: -1, boss: true, x: dragon.swoopX, y: sim.terrainY[clampCol(dragon.swoopX)],
    laneOffset: dragon.swoopLane, radius, laneRadius, dir,
    sourceX: dragon.x, sourceY: dragon.y, sourceLane: dragon.laneOffset,
    launched, tornado: false,
  });
  return true;
}
