import {
  TEAM_SIZE,
  GRAVITY,
  WIND_ACCELERATION,
  FEVER_TIME,
  BOW_MIN_RANGE,
  BOW_STANDOFF_RANGE,
  WALL_ARCHER_INTERVAL,
  DRAGON_AIR_DAMAGE,
  DRAGON_AIR_RANGE,
  DRAGON_AIR_STANDOFF,
  DRAGON_WIND_SPEED_FACTOR,
  DRAGON_RAIN_DAMAGE_PERCENT,
  DRAGON_STORM_DAMAGE_PERCENT,
  MAGE_SUPPORT_RANGE,
  Role,
  Doctrine,
  Posture,
  FlightPhase,
  ArrowKind,
  MagicElement,
  EARTH_WALL_HALF_WIDTH,
  EARTH_WALL_HEIGHT,
  WeatherKind,
  Strategy,
  getUnitBlastLift,
  getRoleMasteryBonus,
} from '../constants.js';
import { getUnitTacticalMoveDecision } from '../commander-ai.js';
import { getActiveHero } from '../commanders/hero-ai.js';
import {
  SHIELD_SOURCE,
  getMageBehavior,
  isCavalryIgnoringShields,
  getShieldValueMult,
  getTrollGrabCooldownMult,
  getTrollThrowDistanceMult,
  pickUgFrenzyGrabTarget,
  onBasicAttackHit,
  onDragonDiveHit,
  onDragonAirKill,
  onTrollThrowHitCastle,
} from '../commander-runtime.js';
import {
  ATTACK_INTERVAL,
  BASE_DAMAGE,
  BASE_RANGE,
  MOVE_SPEED,
  clampCol,
  isOutsideField,
  getUnitRoleLevel,
} from './state.js';

export function updateCraftsman(sim, a, isLeft, dt) {
  a.drawing = false;
  a.chargeDistance = 0.0;
  const side = isLeft ? 0 : 1;
  const standX = sim.getCastleX(isLeft) + (isLeft ? 10.0 : -10.0);
  a.facing = isLeft ? 1 : -1;
  a.repairPopupCd = Math.max(0.0, a.repairPopupCd - dt);
  if (a.repairInterrupt > 0.0) {
    a.repairInterrupt = Math.max(0.0, a.repairInterrupt - dt);
    return;
  }
  if (Math.abs(a.x - standX) > 2.0) {
    const dir = Math.sign(standX - a.x) || 1.0;
    sim._moveGroundUnit(a, a.x + dir * 22.0 * dt);
    a.groundY = sim._unitGroundY(a);
    return;
  }
  if (sim.castleHp[side] >= sim.castleMaxHp[side] || a.repairDone >= 80.0) {
    sim._loseUnit(a, false);
    sim._addPopup(a.x, sim._hitY(a) - 14.0, '完工');
    return;
  }
  const heal = Math.min(
    4.0 * dt,
    sim.castleMaxHp[side] - sim.castleHp[side],
    80.0 - a.repairDone
  );
  if (heal <= 0.0) return;
  sim.castleHp[side] = Math.min(sim.castleMaxHp[side], sim.castleHp[side] + heal);
  a.repairDone += heal;
  a.attackFlash = 0.22;
  if (a.repairPopupCd <= 0.0) {
    a.repairPopupCd = 1.0;
    sim._addPopup(a.x, sim._hitY(a) - 16.0, '+4');
    sim._addParticles(a.x + (isLeft ? 6 : -6), a.groundY - 14.0, 3);
    sim._emit('craftsman_repair', { side, x: a.x });
  }
}

export function launchUnitToCastle(sim, victim, fromLeft, highArc = false) {
  if (victim.thrownToCastle || victim.garrisonSlot >= 0 || victim.tornado.lift > 0) return;
  if (sim._tryThrowToStands(victim, true)) return;
  const castleX = fromLeft ? 355.0 : 45.0;
  const dist = Math.abs(castleX - victim.x);
  const distMult = getTrollThrowDistanceMult(sim, fromLeft);
  const flightTime = Math.max(0.75, dist / ((highArc ? 100 : 115) * distMult) + 0.35);
  victim.knockbackVelocity = (castleX - victim.x) / flightTime;
  victim.knockbackTimer = flightTime;
  victim.knockbackRecovery = flightTime + 0.45;
  victim.blastLiftDuration = flightTime;
  victim.blastLiftTimer = flightTime;
  victim.blastLiftHeight = Math.min(
    highArc ? 86.0 : 72.0,
    ((highArc ? 32.0 : 24.0) + dist * (highArc ? 0.28 : 0.24)) * Math.min(1.2, distMult)
  );
  victim.thrownToCastle = true;
  victim.thrownFromLeft = fromLeft;
  victim.drawing = false;
  victim.chargeDistance = 0.0;
}

export function updateRiderGrab(sim, rider, opponents, cancel, dt) {
  const target = opponents.find(unit => unit.alive && unit.spawnSerial === rider.riderGrabSerial);
  const diving = rider.flightPhase === FlightPhase.GrabDive;
  const holding = target?.tornado.dragonHeld && target.tornado.dragonCarrier === rider.spawnSerial;
  rider.flightTimer -= dt;
  if (cancel || rider.flightTimer <= 0 || !target || (diving ? !sim._dragonCanGrab(target) : !holding)) {
    if (holding) sim._releaseDragonVictim(target, !cancel && rider.flightTimer <= 0);
    rider.riderGrabSerial = -1;
    rider.flightPhase = FlightPhase.Climb;
    rider.flightTimer = 0.6;
    rider.flightStartY = rider.flightY;
    rider.vx = 0;
    return;
  }

  const oldX = rider.x;
  if (diving) {
    const dx = target.x - rider.x;
    if (Math.abs(dx) > 1) rider.facing = Math.sign(dx);
    rider.x += Math.max(-115 * dt, Math.min(115 * dt, dx));
    const dy = target.groundY - 18 - rider.flightY;
    rider.flightY += Math.max(-130 * dt, Math.min(130 * dt, dy));
    rider.laneOffset += (target.laneOffset - rider.laneOffset) * Math.min(1, dt * 6);
    rider.vx = (rider.x - oldX) / dt;
    rider.groundY = sim._unitGroundY(rider);
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5 || Math.abs(target.laneOffset - rider.laneOffset) > 1.5) return;
    rider.flightPhase = FlightPhase.GrabCarry;
    rider.flightTimer = 1.5;
    sim._grabWithDragon(target, rider.spawnSerial);
  }

  rider.x = Math.max(42, Math.min(358, rider.x + rider.facing * 30 * dt));
  rider.vx = (rider.x - oldX) / dt;
  rider.groundY = sim._unitGroundY(rider);
  rider.flightY = Math.max(85, rider.flightY - 100 * dt);
  sim._carryDragonVictim(target, rider.x - rider.facing * 3, rider.flightY, rider.laneOffset, 15);
}

export function updateDragonRider(sim, a, opponents, isLeft, regroup, dt, order) {
  a.riderGrabCooldown = Math.max(0, a.riderGrabCooldown - dt);
  const side = isLeft ? 0 : 1;
  const guarding = order === Posture.Guard;
  const retreating = order === Posture.Retreat;
  if (a.flightPhase === FlightPhase.GrabDive || a.flightPhase === FlightPhase.GrabCarry) {
    sim._updateRiderGrab(a, opponents, guarding || retreating, dt);
    return;
  }
  let target = sim._chooseTarget(a, opponents, regroup, a.forcedDive);
  const airTarget = Boolean(target && target.role === Role.DragonRider);
  // 有 boss 时优先集火 boss（仅非空战目标时接管，避免与敌方龙骑士空战冲突）
  const bossPriority = !airTarget && sim.dragon.alive;
  if (airTarget && sim.isStrategyActive(side, Strategy.AirControl)) {
    a.reloadTimer -= dt * 0.3;
  }
  const cityX = sim.getCastleX(!isLeft);
  const siegeCity =
    !airTarget &&
    !bossPriority &&
    sim.battleTime >= FEVER_TIME + 30.0 &&
    (Math.abs(cityX - a.x) <= BASE_RANGE[4] ||
      (sim.battleTime >= FEVER_TIME + 60.0 && (!target || Math.abs(target.x - a.x) > 45.0)));
  if (siegeCity) target = null;

  const targetX = bossPriority ? sim.dragon.x : target ? target.x : cityX;
  const dx = targetX - a.x;
  const distance = Math.abs(dx);
  a.facing = dx >= 0.0 ? 1 : -1;
  const cruiseY = 96.0 + Math.sin(a.walkPhase * 0.5) * 9.0;
  a.walkPhase += dt * 9.0;
  const dragonSpeed = MOVE_SPEED[4] * sim._moveMultiplier(a);
  const windVelocity = sim.getBattleWind() * MOVE_SPEED[4] * DRAGON_WIND_SPEED_FACTOR;
  const damagePercent =
    sim.weather === WeatherKind.Storm
      ? DRAGON_STORM_DAMAGE_PERCENT
      : sim.weather === WeatherKind.Rain
        ? DRAGON_RAIN_DAMAGE_PERCENT
        : 100;

  if (a.flightPhase === FlightPhase.Cruise) {
    const oldX = a.x;
    const range = airTarget || bossPriority ? DRAGON_AIR_RANGE : BASE_RANGE[Role.DragonRider];
    if (retreating || (guarding && sim._isRallyingUnit(a, side) && !airTarget && !bossPriority)) {
      const destination = retreating ? (isLeft ? 74.0 : 326.0) : a.targetX;
      const direction = destination >= a.x ? 1.0 : -1.0;
      const speed = dragonSpeed * (retreating ? 1.15 : 1.0) + direction * windVelocity;
      a.x += direction * Math.min(Math.abs(destination - a.x), speed * dt);
      a.facing = direction >= 0.0 ? 1 : -1;
    } else if (!guarding && distance > range) {
      const velocity = a.facing * dragonSpeed + windVelocity;
      a.x = Math.max(42.0, Math.min(358.0, a.x + velocity * dt));
    } else if (!guarding && (airTarget || bossPriority) && distance < DRAGON_AIR_STANDOFF) {
      const away = dx > 0.0 ? -1.0 : dx < 0.0 ? 1.0 : (isLeft ? -1.0 : 1.0);
      const velocity = away * dragonSpeed * 0.7 + windVelocity;
      a.x = Math.max(42.0, Math.min(358.0, a.x + velocity * dt));
    }
    a.vx = (a.x - oldX) / Math.max(0.001, dt);
    a.groundY = sim._unitGroundY(a);
    a.flightY += Math.max(-65.0 * dt, Math.min(65.0 * dt, cruiseY - a.flightY));
    if (!retreating && !bossPriority && (!guarding || target) && Math.abs(targetX - a.x) <= range && a.reloadTimer <= 0.0 && !airTarget) {
      if (!guarding && a.riderGrabCooldown === 0 && target && sim._dragonCanGrab(target) && Math.abs(target.x - a.x) <= 60) {
        a.flightPhase = FlightPhase.GrabDive;
        a.flightTimer = 2;
        a.riderGrabSerial = target.spawnSerial;
        a.riderGrabCooldown = 10;
        sim._emit('dragon_rider_dive', { side, x: a.x, y: a.flightY });
        return;
      }
      a.flightPhase = FlightPhase.Dive;
      a.flightTimer = 0.6;
      a.flightStartY = a.flightY;
      a.flightTargetY = Math.max(cruiseY + 12.0, a.groundY - 76.0);
      sim._emit('dragon_rider_dive', { side, x: a.x, y: a.flightY });
    }
  } else {
    a.vx = 0.0;
    if (!a.forcedDive && (airTarget || retreating) && a.flightPhase === FlightPhase.Dive) {
      a.flightPhase = FlightPhase.Climb;
      a.flightTimer = 0.6;
      a.flightStartY = a.flightY;
    }
    a.flightTimer -= dt;
    if (a.flightPhase === FlightPhase.Dive) {
      const fraction = Math.max(0.0, Math.min(1.0, 1.0 - a.flightTimer / (a.forcedDive ? 0.45 : 0.6)));
      a.flightY = a.flightStartY + (a.flightTargetY - a.flightStartY) * fraction;
      if (a.flightTimer <= 0.0) {
        a.flightPhase = FlightPhase.Breath;
        a.flightTimer = 0.8;
        const impactX = Math.max(
          3.0,
          Math.min(396.0, a.x + Math.max(-BASE_RANGE[4], Math.min(BASE_RANGE[4], targetX - a.x)))
        );
        const impactY =
          target && Math.abs(impactX - targetX) < 1.0
            ? sim._hitY(target)
            : sim.terrainY[clampCol(impactX)] - 20.0;
        a.effectX = impactX;
        a.effectY = impactY;
        a.effectLaneOffset = target && Math.abs(impactX - targetX) < 1.0 ? target.laneOffset + target.tornado.drift : 0;
        a.attackFlash = 0.8;
        sim._unitAttackDamage(a, BASE_DAMAGE[4]);
        const radius = sim._breathRadius(a);
        a.effectRadius = radius;
        for (let j = 0; j < TEAM_SIZE; j++) {
          const victim = opponents[j];
          if (!victim.alive || victim.role === Role.DragonRider || Math.abs(victim.x - impactX) > radius) {
            continue;
          }
          const victimDmg = Math.floor(
            (sim._unitAttackDamage(a, BASE_DAMAGE[4], false, victim) * damagePercent + 50) / 100
          );
          sim._damageUnit(victim, victimDmg, isLeft, false, false, false, true, a);
          onDragonDiveHit(sim, a, victim, impactX);
          if (victim.alive && victim.garrisonSlot < 0 && !victim.thrownToCastle) {
            const offset = victim.x - impactX;
            const direction =
              Math.abs(offset) < 1.0 ? (j & 1 ? 1.0 : -1.0) : offset > 0.0 ? 1.0 : -1.0;
            const strength = 1.0 - Math.min(1.0, Math.abs(offset) / radius);
            victim.knockbackVelocity =
              direction * (70.0 + 55.0 * strength) * sim._shieldRecoil(victim);
            victim.knockbackTimer = 0.36;
            victim.knockbackRecovery = 0.65;
            victim.blastLiftDuration = 0.42;
            victim.blastLiftTimer = 0.42;
            victim.blastLiftHeight = 8.0 + 8.0 * strength;
            victim.trollRamLift = false;
            victim.drawing = false;
            victim.chargeDistance = 0.0;
          }
        }
        onDragonDiveHit(sim, a, null, impactX);
        a.forcedDive = false;
        a.forcedDiveMark = false;
        if (Math.abs(impactX - sim.getCastleX(!isLeft)) <= radius) {
          const castleDmg = Math.floor(
            (sim._unitAttackDamage(a, BASE_DAMAGE[4], false, null, { againstCastle: true }) * damagePercent + 50) / 100
          );
          sim._damageCastle(isLeft, castleDmg);
        }
        sim._spawnBlast(impactX, sim.terrainY[clampCol(impactX)] - 3.0, radius);
        sim._emit('dragon_fire', { side, rider: true, x: impactX, y: impactY, laneOffset: a.effectLaneOffset, radius });
      }
    } else if (a.flightPhase === FlightPhase.Breath) {
      if (a.flightTimer <= 0.0) {
        a.flightPhase = FlightPhase.Climb;
        a.flightTimer = 0.6;
        a.flightStartY = a.flightY;
      }
    } else if (a.flightPhase === FlightPhase.Climb) {
      const fraction = Math.max(0.0, Math.min(1.0, 1.0 - a.flightTimer / 0.6));
      a.flightY = a.flightStartY + (cruiseY - a.flightStartY) * fraction;
      if (a.flightTimer <= 0.0) {
        a.flightPhase = FlightPhase.Cruise;
        if (!airTarget) a.reloadTimer = 4.0;
      }
    }
  }

  if (!retreating && airTarget && Math.abs(target.x - a.x) <= DRAGON_AIR_RANGE && a.reloadTimer <= 0.0) {
    a.effectX = target.x;
    a.effectY = sim._hitY(target);
    a.effectLaneOffset = target.laneOffset + target.tornado.drift;
    a.attackFlash = 0.55;
    const airDamage = Math.floor(
      (sim._unitAttackDamage(a, DRAGON_AIR_DAMAGE, false, target) * damagePercent + 50) / 100
    );
    const previousHp = target.hp;
    sim._damageUnit(target, airDamage, isLeft, false, false, false, true, a);
    onBasicAttackHit(sim, a, target, Math.max(0, previousHp - target.hp));
    sim._emit('dragon_fire', {
      side,
      rider: true,
      air: true,
      x: target.x,
      y: a.effectY,
      laneOffset: a.effectLaneOffset,
      radius: 14,
    });
    a.reloadTimer = ATTACK_INTERVAL[4];
    if (!target.alive) {
      onDragonAirKill(sim, a);
    }
  } else if (!retreating && bossPriority && a.reloadTimer <= 0.0 && Math.abs(sim.dragon.x - a.x) <= DRAGON_AIR_RANGE) {
    // 集火 boss：直接喷射伤害 boss 本体
    a.facing = sim.dragon.x >= a.x ? 1 : -1;
    a.effectX = sim.dragon.x;
    a.effectY = sim.dragon.y;
    a.effectLaneOffset = sim.dragon.laneOffset;
    a.attackFlash = 0.55;
    const bossDamage = Math.floor(
      (sim._unitAttackDamage(a, DRAGON_AIR_DAMAGE) * damagePercent + 50) / 100
    );
    sim._damageDragonBoss(bossDamage, side, sim.dragon.x, sim.dragon.y);
    sim._emit('dragon_fire', {
      side,
      rider: true,
      air: true,
      x: sim.dragon.x,
      y: sim.dragon.y,
      laneOffset: sim.dragon.laneOffset,
      radius: 14,
    });
    a.reloadTimer = ATTACK_INTERVAL[4];
  }
}

function updateMageSupport(sim, a, team, side, isLeft, skillStep) {
  const holyHeal = sim.isStrategyActive(side, Strategy.HolyHeal);
  const mageElem = sim._resolveMagicElement(a);
  const mageBehavior = getMageBehavior(sim, a);
  const supportRange = MAGE_SUPPORT_RANGE * (getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).supportRangeMult ?? 1);
  const healStepMult = (holyHeal ? 1.0 / 0.7 : 1.0) * (mageBehavior === 'heal' ? 1.15 : 1.0);
  const protStepMult = mageBehavior === 'defense' ? 1.15 : 1.0;
  a.healCooldown -= skillStep * healStepMult;
  a.protectionCooldown -= skillStep * protStepMult;
  a.cleanseCooldown -= skillStep * (holyHeal ? 1.0 / 0.7 : 1.0);
  a.wallCooldown = Math.max(0.0, a.wallCooldown - skillStep);

  // Earth Magic support cast: summon / repair / relocate Cover Wall (掩体墙)
  if (mageElem === MagicElement.Earth && a.reloadTimer <= 0.0 && a.wallCooldown <= 0.0) {
    const wallX = Math.max(52, Math.min(348, Math.round(a.x + (isLeft ? 18 : -18))));
    const activeWalls = [];
    let deadSlot = null;
    for (let c = 0; c < sim.covers.length; c++) {
      const cov = sim.covers[c];
      if (!cov.isEarthWall) continue;
      if (cov.hp <= 0) {
        if (!deadSlot) deadSlot = cov;
      } else if (cov.leftSide === isLeft) {
        activeWalls.push(cov);
      }
    }
    const EARTH_WALL_RISE_DURATION = 0.48;
    let targetWall = null;
    const canPlace = !sim.covers.some(wall => wall.isEarthWall && wall.hp > 0 &&
      Math.abs(wall.x - wallX) < EARTH_WALL_HALF_WIDTH * 2 + 12);
    if (activeWalls.length < 2 && canPlace) {
      if (deadSlot) {
        deadSlot.x = wallX;
        deadSlot.hp = 100;
        deadSlot.maxHp = 100;
        deadSlot.leftSide = isLeft;
        deadSlot.ttl = 15.0;
        deadSlot.riseTimer = EARTH_WALL_RISE_DURATION;
        targetWall = deadSlot;
      } else {
        targetWall = { x: wallX, hp: 100, maxHp: 100, leftSide: isLeft, isEarthWall: true, ttl: 15.0, riseTimer: EARTH_WALL_RISE_DURATION };
        sim.covers.push(targetWall);
      }
    } else {
      let lowest = null;
      for (const wall of activeWalls) {
        if (wall.ttl >= 0 && (!lowest || wall.hp < lowest.hp)) lowest = wall;
      }
      if (lowest && lowest.hp < lowest.maxHp) {
        lowest.hp = lowest.maxHp;
        lowest.ttl = 15.0;
        targetWall = lowest;
      } else if (lowest && canPlace && Math.abs(lowest.x - wallX) > 35) {
        lowest.x = wallX;
        lowest.ttl = 15.0;
        lowest.riseTimer = EARTH_WALL_RISE_DURATION;
        targetWall = lowest;
      }
    }
    if (targetWall) {
      const wy = sim.terrainY[clampCol(targetWall.x)] - 12.0;
      a.wallCooldown = 7.5;
      a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
      a.attackFlash = 0.28;
      a.effectX = targetWall.x;
      a.effectY = wy;
      sim._addPopup(targetWall.x, wy - 14.0, '掩体墙');
      sim._emit('earth_wall_rise', { side, x: targetWall.x, y: wy });
      sim._emit('magic_cast', {
        element: MagicElement.Earth,
        side,
        x: targetWall.x,
        y: wy,
        fromX: a.x,
        fromY: a.groundY,
        fromLaneOffset: a.laneOffset ?? 0,
        facing: a.facing || (a.leftSide ? 1 : -1),
        spectating: Boolean(a.spectating),
        attack: false,
      });
    }
  }

  // Cleanse abnormal status effects on allies
  if (a.reloadTimer <= 0.0 && a.cleanseCooldown <= 0.0) {
    const candidates = [];
    for (let j = 0; j < TEAM_SIZE; j++) {
      const ally = team[j];
      if (!ally.alive || ally.garrisonSlot >= 0 || Math.abs(ally.x - a.x) > supportRange) {
        continue;
      }
      if (!sim._hasDebuff(ally)) continue;
      const prio =
        ally.freezeTimer > 0 ? 4 : ally.poisonTicks > 0 ? 3 : ally.burnTicks > 0 ? 2 : 1;
      candidates.push({ ally, prio });
    }
    if (candidates.length > 0) {
      candidates.sort((x, y) => y.prio - x.prio);
      const cleansedCount = Math.min(3, candidates.length);
      for (let k = 0; k < cleansedCount; k++) {
        sim._cleanseUnit(candidates[k].ally);
      }
      const primary = candidates[0].ally;
      a.cleanseCooldown = 4.5;
      a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
      sim._addPopup(primary.x, sim._hitY(primary) - 16.0, '净化');
      sim._emit('cleanse', {
        side,
        x: primary.x,
        y: sim._hitY(primary),
        count: cleansedCount,
      });
    }
  }

  // Fire Magic support cast: +攻击 buff to nearby allies
  if (mageElem === MagicElement.Fire && a.reloadTimer <= 0.0 && a.atkBuffCooldown <= 0.0) {
    const buffed = [];
    for (let j = 0; j < TEAM_SIZE && buffed.length < 4; j++) {
      const ally = team[j];
      if (
        !ally.alive ||
        ally.garrisonSlot >= 0 ||
        ally.atkBuffTimer > 1.0 ||
        Math.abs(ally.x - a.x) > supportRange
      ) {
        continue;
      }
      buffed.push(ally);
    }
    if (buffed.length > 0) {
      for (let k = 0; k < buffed.length; k++) {
        buffed[k].atkBuffTimer = 5.0;
        buffed[k].atkBuffFlash = 0.55;
      }
      const firstAlly = buffed[0];
      a.atkBuffCooldown = 4.8;
      a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
      a.attackFlash = 0.28;
      a.effectX = firstAlly.x;
      a.effectY = sim._hitY(firstAlly);
      sim._addPopup(firstAlly.x, sim._hitY(firstAlly) - 18.0, '+攻击');
      sim._emit('priest_buff', { side, x: firstAlly.x, y: sim._hitY(firstAlly) });
      sim._emit('magic_cast', {
        element: MagicElement.Fire,
        side,
        x: firstAlly.x,
        y: sim._hitY(firstAlly),
        fromX: a.x,
        fromY: a.groundY,
        fromLaneOffset: a.laneOffset ?? 0,
        facing: a.facing || (a.leftSide ? 1 : -1),
        spectating: Boolean(a.spectating),
        attack: false,
      });
    }
  }

  if (a.reloadTimer <= 0.0 && a.healCooldown <= 0.0 && (sim.battleTime < 150.0 || holyHeal)) {
    const healThreshold = mageBehavior === 'heal' ? 8.5 : mageBehavior === 'attack' ? 5.0 : 7.0;
    let wounded = null;
    for (let j = 0; j < TEAM_SIZE; j++) {
      const ally = team[j];
      if (
        ally === a ||
        !ally.alive ||
        ally.garrisonSlot >= 0 ||
        ally.healLockout > 0.0 ||
        Math.abs(ally.x - a.x) > supportRange ||
        ally.hp * 10 >= ally.maxHp * healThreshold
      ) {
        continue;
      }
      if (!wounded || ally.hp * wounded.maxHp < wounded.hp * ally.maxHp) {
        wounded = ally;
      }
    }
    if (wounded) {
      const amount = holyHeal ? 27 : 18;
      sim._healUnit(wounded, amount, a);
      wounded.healLockout = 1.5;
      wounded.healFlash = 0.45;
      const claraHolyHeal = holyHeal && sim.getCommander(side) === 'clara';
      if (sim._hasDebuff(wounded) && (!claraHolyHeal || !wounded.holyHealCleansed)) {
        sim._cleanseUnit(wounded);
        if (claraHolyHeal) wounded.holyHealCleansed = true;
        sim._addPopup(wounded.x, sim._hitY(wounded) - 16.0, '净化');
        sim._emit('cleanse', { side, x: wounded.x, y: sim._hitY(wounded), count: 1 });
      }
      a.healCooldown = 4.0;
      a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
      sim._emit('heal', { side, x: wounded.x, y: sim._hitY(wounded), amount });
      // Priest Lv.3 elite skill: 净愈圣光波 — splash heal 45% + cleanse up to 2 nearby allies
      if (getUnitRoleLevel(a) >= 3 && !sim._inEliteProc) {
        const waveHeal = Math.max(1, Math.round(amount * 0.45));
        let splashed = 0;
        sim._inEliteProc = true;
        try {
          for (let j = 0; j < TEAM_SIZE && splashed < 2; j++) {
            const ally = team[j];
            if (!ally.alive || ally === wounded || ally === a || ally.garrisonSlot >= 0) continue;
            if (Math.abs(ally.x - wounded.x) > 52) continue;
            const needsCleanse = sim._hasDebuff(ally);
            if (ally.hp >= ally.maxHp && !needsCleanse) continue;
            sim._healUnit(ally, waveHeal, a);
            ally.healFlash = 0.4;
            if (needsCleanse) sim._cleanseUnit(ally);
            splashed++;
          }
        } finally {
          sim._inEliteProc = false;
        }
        if (splashed > 0) sim._addPopup(wounded.x, sim._hitY(wounded) - 22.0, '圣光波!');
      }
    }
  }
  if (a.reloadTimer <= 0.0 && a.protectionCooldown <= 0.0) {
    let protectedUnit = null;
    for (let j = 0; j < TEAM_SIZE; j++) {
      const ally = team[j];
      if (
        ally === a ||
        !ally.alive ||
        ally.garrisonSlot >= 0 ||
        Math.abs(ally.x - a.x) > supportRange ||
        (ally.hp === ally.maxHp && ally.hurtFlash <= 0.0)
      ) {
        continue;
      }
      if (!protectedUnit || (isLeft ? ally.x > protectedUnit.x : ally.x < protectedUnit.x)) {
        protectedUnit = ally;
      }
    }
    if (protectedUnit) {
      if (protectedUnit.protectionTimer <= 0.0 || protectedUnit.protectionHp <= 0) {
        const baseShield = sim.isStrategyActive(side, Strategy.MagicShield) ? 50 : 25;
        protectedUnit.protectionHp = Math.round(baseShield * getShieldValueMult(sim, protectedUnit));
        protectedUnit.shieldSource = SHIELD_SOURCE.Mage;
      }
      protectedUnit.protectionTimer = 2.5;
      a.protectionCooldown = 6.0;
      a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
      sim._emit('mage_shield_cast', { side, x: protectedUnit.x, y: sim._hitY(protectedUnit) });
    }
  }
}

function handleUnitKnockback(sim, a, isLeft, wasLaunched, dt) {
  const oldX = a.x;
  const step = Math.min(dt, a.knockbackTimer);
  const landingX = a.x + a.knockbackVelocity * step;
  const nextX = wasLaunched ? landingX : Math.max(42, Math.min(358, landingX));
  if (getUnitBlastLift(a) >= EARTH_WALL_HEIGHT) a.x = nextX;
  else if (sim._moveGroundUnit(a, nextX)) {
    a.knockbackTimer = 0;
    a.blastLiftTimer = 0;
    a.thrownToCastle = false;
  }
  a.vx = (a.x - oldX) / Math.max(0.001, dt);
  a.groundY = sim._unitGroundY(a);
  a.knockbackTimer = Math.max(0.0, a.knockbackTimer - dt);
  if (wasLaunched && a.knockbackTimer === 0 && a.blastLiftTimer === 0 && isOutsideField(a)) {
    sim._leaveField(a);
    return;
  }
  if (a.knockbackTimer <= 0.0 && a.thrownToCastle) {
    a.thrownToCastle = false;
    if (Math.abs(a.x - sim.getCastleX(isLeft)) <= 24.0) {
      sim._damageCastle(a.thrownFromLeft, 6);
      sim._damageUnit(a, 8, a.thrownFromLeft, false, false);
      onTrollThrowHitCastle(sim, a.thrownFromLeft, a.x);
      sim._addPopup(a.x, a.groundY - 28.0, '撞城!');
      sim._addParticles(a.x, a.groundY - 12.0, 10);
      sim._emit('explosion', { x: a.x, y: a.groundY - 12.0, radius: 14 });
    }
  }
  a.drawing = false;
  a.chargeDistance = 0.0;
}

function computeDesiredMoveSpeed(sim, a, index, team, target, side, isLeft, melee, wallInWay, speed, range, distance, regroup, guarding, ironCavalry, dt) {
  let desired = 0.0;
  if (distance > range) desired = a.facing * speed;
  else if (a.role === Role.Bow) {
    if (target.role !== Role.DragonRider && distance < BOW_STANDOFF_RANGE) {
      desired = -a.facing * speed;
    }
  } else if (!melee && distance < 32.0) desired = -a.facing * speed;

  if (!melee && regroup && distance > 40.0) {
    for (let j = 0; j < TEAM_SIZE; j++) {
      if (!team[j].alive || team[j].role !== Role.Shield) continue;
      const shelter = team[j].x - a.facing * (a.role === Role.Mage ? 27.0 : 18.0);
      if (
        Math.abs(shelter - a.x) > 8.0 &&
        !(a.role === Role.Bow && distance <= range && (shelter - a.x) * a.facing > 0.0)
      ) {
        desired = (shelter > a.x ? 1 : -1) * speed;
      }
      break;
    }
  }

  if (!melee && !a.drawing) {
    for (let j = 0; j < TEAM_SIZE; j++) {
      if (index === j || !team[j].alive || team[j].role !== a.role) continue;
      const separation = a.x - team[j].x;
      if (Math.abs(separation) < 6.0) {
        desired += (separation > 0 || (separation === 0 && index > j) ? 1.0 : -1.0) * 2.0;
      }
    }
    desired = Math.max(-speed, Math.min(speed, desired));
  }

  if (a.role === Role.Cavalry && !ironCavalry && sim.formation[side] === Doctrine.Rush) {
    let mageSupport = false;
    let rearShield = false;
    for (let j = 0; j < TEAM_SIZE; j++) {
      if (!team[j].alive) continue;
      const behind = (a.x - team[j].x) * a.facing;
      if (team[j].role === Role.Shield && behind > 36.0 && behind < 105.0) rearShield = true;
      if (team[j].role === Role.Mage && Math.abs(team[j].x - a.x) < 145.0) mageSupport = true;
    }
    if (distance > 100.0 && rearShield) desired = a.facing * 45.0;
    if (
      target.role === Role.Shield &&
      target.hp > Math.floor(target.maxHp / 2) &&
      distance > range &&
      distance < 66.0 &&
      mageSupport &&
      a.tacticalWait < 2.8
    ) {
      a.tacticalWait += dt;
      desired = distance < 38.0 ? -a.facing * 30.0 : 0.0;
    } else if (target.role !== Role.Shield) {
      a.tacticalWait = 0.0;
    }
  }

  if (melee && distance <= range) desired = 0.0;
  if (wallInWay) desired = a.facing * speed;
  if (a.drawing && distance >= 20.0 && distance <= range) desired = 0.0;
  if (guarding && a.garrisonSlot < 0) {
    desired = 0.0;
    const rallyTargetX = sim._unitRallyTargetX(a, side);
    if (sim._isRallyingUnit(a, side) && distance > range && Math.abs(rallyTargetX - a.x) > 1.0) {
      desired = (rallyTargetX >= a.x ? 1.0 : -1.0) * speed;
    }
  }
  if (a.garrisonSlot >= 0) desired = 0.0;
  if (a.role === Role.Bow && distance <= range && desired * a.facing > 0.0) {
    desired = 0.0;
  }
  if (
    sim.manualOrder[side] === 'auto' &&
    sim.manualRoleOrders[side][a.role] < 0 &&
    sim.commanders[side] &&
    a.garrisonSlot < 0
  ) {
    const moveDecision = getUnitTacticalMoveDecision(sim, a);
    if (moveDecision.targetLaneOffset != null && distance >= 14.0) {
      a.laneOffset = Math.max(
        -14.0,
        Math.min(14.0, a.laneOffset + (moveDecision.targetLaneOffset - a.laneOffset) * Math.min(1.0, dt * 3.0))
      );
    }
    if (!guarding) {
      const dir = isLeft ? 1 : -1;
      if (desired * dir > 0.1) {
        if (moveDecision.hold) {
          desired = 0.0;
        } else if (typeof moveDecision.speedMult === 'number' && moveDecision.speedMult !== 1.0) {
          desired *= Math.max(0.0, Math.min(1.25, moveDecision.speedMult));
        }
      }
    }
  }

  // Highest priority: protect the active commander, overriding conflicting formation/doctrine orders.
  const myHero = a.garrisonSlot < 0 && !a.isAmbush && !a.isTroll ? getActiveHero(sim, side) : null;
  if (myHero && myHero.alive) {
    const dir = isLeft ? 1 : -1;
    const relX = (a.x - myHero.x) * dir;
    if (a.role === Role.Priest) {
      const escortX = Math.max(42.0, Math.min(358.0, myHero.x - dir * 20.0));
      if (relX > -6.0 || Math.abs(escortX - a.x) > 12.0) {
        desired = (escortX >= a.x ? 1.0 : -1.0) * speed;
      } else {
        desired = 0.0;
      }
    } else if (a.role === Role.Bow || a.role === Role.Mage) {
      const backOffset = a.role === Role.Bow ? 32.0 : 26.0;
      const escortX = Math.max(42.0, Math.min(358.0, myHero.x - dir * backOffset));
      if (relX > -6.0) {
        desired = -dir * speed;
      } else if (Math.abs(escortX - a.x) > 22.0 && (!a.drawing || distance > range)) {
        desired = (escortX >= a.x ? 1.0 : -1.0) * speed;
      }
    } else if (a.role === Role.Shield || a.role === Role.Infantry) {
      const frontOffset = a.role === Role.Shield ? 22.0 : 16.0;
      const escortX = Math.max(42.0, Math.min(358.0, myHero.x + dir * frontOffset));
      if (relX < 4.0) {
        desired = dir * speed;
      } else if (relX > frontOffset + 32.0 && Math.abs(target.x - myHero.x) > 48.0) {
        desired = -dir * speed;
      } else if (distance > range) {
        desired = a.facing * speed;
      }
      if (wallInWay) desired = a.facing * speed;
    } else if (a.role === Role.Cavalry) {
      if (Math.abs(target.x - myHero.x) > 56.0 && Math.abs(a.x - myHero.x) > 36.0) {
        const escortX = Math.max(42.0, Math.min(358.0, myHero.x + dir * 24.0));
        desired = (escortX >= a.x ? 1.0 : -1.0) * speed;
      }
      if (wallInWay) desired = a.facing * speed;
    }
  }
  return desired;
}

function handleTrollRam(sim, a, opponents, isLeft) {
  const ramDir = a.vx >= 0.0 ? 1 : -1;
  let rammed = false;
  for (let j = 0; j < TEAM_SIZE; j++) {
    const v = opponents[j];
    if (!v.alive || v.garrisonSlot >= 0 || v.role === Role.DragonRider || v.isTroll) continue;
    if (Math.abs(v.x - a.x) <= 20.0 && v.knockbackRecovery <= 0.0 && !sim._earthWallBetween(a.x, v.x)) {
      v.knockbackVelocity = ramDir * 120.0 * sim._shieldRecoil(v);
      v.knockbackTimer = 0.45;
      v.knockbackRecovery = 0.9;
      v.blastLiftDuration = 0.45;
      v.blastLiftTimer = 0.45;
      v.blastLiftHeight = 15.0;
      v.trollRamLift = true;
      v.drawing = false;
      v.chargeDistance = 0.0;
      sim._damageUnit(v, sim._unitAttackDamage(a, 11), isLeft, false, false);
      sim._addPopup(v.x, v.groundY - 26.0, '撞飞!');
      sim._addParticles(v.x, v.groundY - 12.0, 6);
      rammed = true;
    }
  }
  if (rammed) {
    sim._emit('troll_ram', { x: a.x + ramDir * 10.0, y: a.groundY - 12.0 });
    sim._emit('explosion', { x: a.x + ramDir * 10.0, y: a.groundY - 12.0, radius: 12 });
  }
}

function updateCavalryCharge(sim, a, oldX, side, ironCavalry, dt) {
  const prevChargeDist = a.chargeDistance;
  if (Math.abs(a.vx) > 5.0 && a.chargeCooldown <= 0.0) {
    const direction = a.vx > 0.0 ? 1 : -1;
    if (a.chargeDirection !== direction) a.chargeDistance = 0.0;
    a.chargeDirection = direction;
    const maxChargeDist = getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).chargeMaxDist ?? 48.0;
    a.chargeDistance = Math.min(maxChargeDist, a.chargeDistance + Math.abs(a.x - oldX));
    a.chargeIdleTime = 0.0;
  } else {
    a.chargeIdleTime += dt;
    if (a.chargeIdleTime > 0.45) a.chargeDistance = 0.0;
  }
  if (Math.abs(a.vx) > 8.0 && sim.sfxHoofCd <= 0.0) {
    const galloping = a.chargeDistance >= 16.0 || ironCavalry;
    sim._emit('hoofbeat', { x: a.x, y: a.groundY, side, laneOffset: a.laneOffset, facing: a.facing, charging: galloping });
    sim.sfxHoofCd = galloping ? 0.34 : 0.48;
  }
  if (prevChargeDist < 24.0 && a.chargeDistance >= 24.0 && sim.sfxChargeShoutCd <= 0.0) {
    sim._emit('charge_shout', { x: a.x, y: a.groundY - 18.0, side, mass: false });
    sim.sfxChargeShoutCd = 2.6;
  }
}

function executeMeleeOrRangedAttack(sim, a, target, opponents, side, isLeft, role, distance, range, ironCavalry, dt) {
  const chargeReady =
    a.role === Role.Cavalry && a.chargeDistance >= 32.0 && a.chargeCooldown <= 0.0;
  const chargeBraced = chargeReady && target.role === Role.Shield &&
    (!ironCavalry || a.reloadTimer <= 0.0) && sim._bracesCharge(target, a);
  // 拒马：敌方骑兵冲锋被架住，伤害减半且不击退
  const stakesHold = chargeReady && sim.isStrategyActive(target.leftSide ? 0 : 1, Strategy.Stakes);
  const chargeStopped = chargeBraced || stakesHold;

  if (chargeReady && target.role === Role.Shield && !ironCavalry) {
    a.chargeDistance = 0.0;
    a.chargeCooldown = 2.5;
    a.reloadTimer = Math.max(a.reloadTimer, 1.65);
    a.knockbackVelocity = isLeft ? -130.0 : 130.0;
    a.knockbackTimer = 0.4;
    a.knockbackRecovery = 0.85;
    a.effectX = target.x;
    a.effectY = target.groundY - 12.0;
    a.attackFlash = 0.18;
    target.attackFlash = 0.18;
    target.blockFlash = 0.2;
    target.effectX = a.x;
    target.effectY = a.groundY - 12.0;
    sim._addPopup(target.x, target.groundY - 29.0, '格挡');
    sim._addPopup(a.x, a.groundY - 38.0, '击退');
    sim._addParticles(target.x, target.groundY - 12.0, 8);
    sim._emit('shield_block', { x: target.x, y: target.groundY - 12.0, laneOffset: target.laneOffset, facing: target.facing, brace: true });
    sim.sfxHitCd = 0.12;
    sim._damageUnit(target, sim._unitAttackDamage(a, 6), isLeft, false, false, false, true, a);
    if (!chargeStopped && target.alive && target.knockbackRecovery <= 0.0) {
      const kbMult = getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).chargeKnockbackMult ?? 1;
      target.knockbackVelocity = a.facing * 80.0 * kbMult * sim._shieldRecoil(target);
      target.knockbackTimer = 0.3;
      target.knockbackRecovery = 0.85;
      target.drawing = false;
    }
    return;
  }

  if (a.role === Role.Bow) {
    if (distance < BOW_MIN_RANGE && a.garrisonSlot < 0 && target.role !== Role.DragonRider) {
      a.drawing = false;
    } else if (!a.drawing && a.reloadTimer <= 0.0) {
      a.drawing = true;
      a.drawTimer = 0.0;
      sim._computeShotFor(a, false);
      if (sim.sfxDrawCd <= 0.0) {
        sim._emit('arrow_draw', { side, x: a.x, y: a.groundY - 15.0 });
        sim.sfxDrawCd = 0.7;
      }
    } else if (a.drawing) {
      a.drawTimer += dt * sim._attackRate(a);
      if (a.drawTimer >= a.drawDuration) {
        if (target.role === Role.DragonRider && !sim._airExposed(target)) {
          a.drawing = false;
          return;
        }
        sim._fireFrom(a, false);
        a.drawing = false;
        a.reloadTimer = Math.max(
          0.1,
          (a.garrisonSlot >= 0 ? WALL_ARCHER_INTERVAL : ATTACK_INTERVAL[role]) - a.drawDuration
        );
      }
    }
    return;
  }

  if (a.reloadTimer > 0.0) return;
  if (a.role === Role.Mage || a.role === Role.Priest) {
    sim._castMageAttack(a, target, opponents);
    return;
  }

  const charge = chargeReady;
  const effectiveCharge = charge && !chargeStopped;
  const baseDmg = a.isTroll ? 18 : effectiveCharge ? BASE_DAMAGE[role] * 2 : BASE_DAMAGE[role];
  const damage = sim._unitAttackDamage(a, baseDmg, effectiveCharge, target);
  a.effectX = target.x;
  a.effectY = sim._hitY(target);
  a.attackFlash = 0.24;
  if (charge) {
    a.chargeCooldown = 2.0;
    sim._addPopup(a.x, a.groundY - 32.0, '冲锋');
  }
  a.chargeDistance = 0.0;
  const prevTargetHp = target.hp;
  sim._damageUnit(target, damage, isLeft, false, false, false, true, a);
  const dealtDamage = Math.max(0, prevTargetHp - target.hp);
  onBasicAttackHit(sim, a, target, dealtDamage, { charge: effectiveCharge });

  if (a.isTroll) {
    const grabCandidate = a.trollGrabCooldown <= 0.0
      ? (pickUgFrenzyGrabTarget(sim, a, opponents, range + 12.0) || target)
      : target;
    const tx = grabCandidate.x;
    const ty = sim._hitY(grabCandidate);
    if (!grabCandidate.isTroll && grabCandidate.role !== Role.DragonRider && a.trollGrabCooldown <= 0.0) {
      sim._damageUnit(grabCandidate, sim._unitAttackDamage(a, 12, false, grabCandidate), isLeft, false, false, false, true, a);
      if (grabCandidate.alive) {
        sim._launchUnitToCastle(grabCandidate, isLeft, true);
      }
      a.attackFlash = 0.55;
      a.trollGrabCooldown = 3.8 * getTrollGrabCooldownMult(sim, a);
      a.reloadTimer = 1.0;
      sim._addPopup(tx, ty - 28.0, '抓起扔回城堡!');
      sim._addParticles(tx, ty, 12);
      sim._emit('troll_grab_throw', { x: a.x, y: a.groundY - 30.0, side });
      return;
    }
    sim._damageUnit(target, sim._unitAttackDamage(a, 19, false, target), isLeft, false, false, false, true, a);
    if (target.alive && !target.isTroll && target.role !== Role.DragonRider) {
      sim._launchUnitToCastle(target, isLeft, false);
    }
    let cleaved = 0;
    for (let j = 0; j < TEAM_SIZE && cleaved < 12; j++) {
      const v = opponents[j];
      if (!v.alive || v === target || v.garrisonSlot >= 0 || v.role === Role.DragonRider || v.isTroll) {
        continue;
      }
      if (Math.abs(v.x - tx) > 38.0) continue;
      sim._damageUnit(v, sim._unitAttackDamage(a, 12, false, v), isLeft, false, false, false, true, a);
      if (v.alive) {
        sim._launchUnitToCastle(v, isLeft, false);
      }
      cleaved++;
    }
    sim._addPopup(tx, ty - 24.0, '重击打飞!');
    sim._addParticles(tx, ty, 14);
    sim._emit('troll_slam', { x: tx, y: ty, radius: 20 });
    a.attackFlash = 0.48;
    a.reloadTimer = 1.25;
    return;
  }

  if (effectiveCharge && target.alive && target.knockbackRecovery <= 0.0) {
    const kbMult = getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).chargeKnockbackMult ?? 1;
    target.knockbackVelocity = a.facing * 150.0 * kbMult * sim._shieldRecoil(target);
    target.knockbackTimer = 0.4;
    target.knockbackRecovery = 0.85;
    target.chargeDistance = 0.0;
    target.drawing = false;
    sim._addPopup(target.x, target.groundY - 31.0, '震退');
    sim._emit('cavalry_impact', { side, x: target.x, y: target.groundY - 12.0 });
  }
  // Cavalry Lv.3 elite skill: 破阵穿凿 — splash trample damage (50%) & knockback nearby foes
  if (effectiveCharge && a.role === Role.Cavalry && getUnitRoleLevel(a) >= 3 && !sim._inEliteProc) {
    const kbMult = getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).chargeKnockbackMult ?? 1;
    const splashDmg = Math.max(1, Math.round(damage * 0.5));
    let trampled = 0;
    sim._inEliteProc = true;
    try {
      for (let j = 0; j < opponents.length && trampled < 4; j++) {
        const v = opponents[j];
        if (!v.alive || v === target || v.garrisonSlot >= 0 || v.role === Role.DragonRider) continue;
        if (Math.abs(v.x - target.x) > 24.0) continue;
        sim._damageUnit(v, splashDmg, isLeft, false, false, false, true, a);
        if (v.alive && !v.isTroll && v.knockbackRecovery <= 0.0) {
          v.knockbackVelocity = a.facing * 120.0 * kbMult * sim._shieldRecoil(v);
          v.knockbackTimer = 0.32;
          v.knockbackRecovery = 0.75;
          v.drawing = false;
          v.chargeDistance = 0.0;
        }
        trampled++;
      }
    } finally {
      sim._inEliteProc = false;
    }
    if (trampled > 0) {
      sim._addPopup(target.x, target.groundY - 40.0, '破阵!');
      sim._addParticles(target.x, sim._hitY(target), 10);
    }
  }
  // Infantry Lv.3 elite skill: 浴血连斩 — 25% double cleave (55%) & 12% max HP lifesteal on kill
  if (a.role === Role.Infantry && !a.isTroll && getUnitRoleLevel(a) >= 3 && !sim._inEliteProc) {
    if (target.alive && sim._randUnit() < 0.25) {
      const cleaveDmg = Math.max(1, Math.round(damage * 0.55));
      sim._inEliteProc = true;
      try {
        sim._damageUnit(target, cleaveDmg, isLeft, false, false, false, true, a);
      } finally {
        sim._inEliteProc = false;
      }
      sim._addPopup(a.x, sim._hitY(a) - 20.0, '连斩!');
      sim._addParticles(target.x, sim._hitY(target), 6);
    }
    if (prevTargetHp > 0 && !target.alive && a.alive) {
      const healAmt = Math.max(1, Math.round(a.maxHp * 0.12));
      sim._healUnit(a, healAmt, a);
      a.healFlash = 0.4;
      sim._addPopup(a.x, sim._hitY(a) - 28.0, '浴血!');
    }
  }
  a.reloadTimer = charge ? 0.95 : ATTACK_INTERVAL[role];
}

export function updateTeam(sim, team, isLeft, dt) {
  const opponents = isLeft ? sim.rightTeam : sim.leftTeam;
  const side = isLeft ? 0 : 1;
  const regroup = sim.getAliveCount(side) <= 3;

  for (let i = 0; i < TEAM_SIZE; i++) {
    const a = team[i];
    if (!a.alive) continue;

    if (a.burnTicks > 0) {
      a.burnTickTimer -= dt;
      while (a.burnTicks > 0 && a.burnTickTimer <= 0.0 && a.alive) {
        a.burnTicks--;
        a.burnTickTimer += 1.0;
        sim._damageUnit(a, 1, !isLeft, false, false);
      }
      if (!a.alive) continue;
    }

    if (a.poisonTicks > 0) {
      a.poisonTickTimer -= dt;
      while (a.poisonTicks > 0 && a.poisonTickTimer <= 0.0 && a.alive) {
        a.poisonTicks--;
        a.poisonTickTimer += 1.0;
        sim._damageUnit(a, a.poisonDmg || 2, !isLeft, false, false);
      }
      if (a.poisonTicks === 0) {
        a.poisonStacks = 0;
        a.poisonDmg = 0;
      }
      if (!a.alive) continue;
    }

    a.hurtFlash = Math.max(0.0, a.hurtFlash - dt);
    a.healFlash = Math.max(0.0, a.healFlash - dt);
    a.blockFlash = Math.max(0.0, a.blockFlash - dt);
    a.deployDust = Math.max(0.0, a.deployDust - dt);
    const wasLaunched = a.blastLiftTimer > 0 || isOutsideField(a);
    a.blastLiftTimer = Math.max(0.0, a.blastLiftTimer - dt);
    if (a.blastLiftTimer === 0) a.trollRamLift = false;
    a.protectionTimer = Math.max(0.0, a.protectionTimer - dt);
    if (a.protectionTimer <= 0.0) a.protectionHp = 0;
    a.attackFlash = Math.max(0.0, a.attackFlash - dt);
    a.reloadTimer -= dt * sim._attackRate(a);
    a.chargeCooldown = Math.max(0.0, a.chargeCooldown - dt);
    a.knockbackRecovery = Math.max(0.0, a.knockbackRecovery - dt);
    a.healLockout = Math.max(0.0, a.healLockout - dt);
    a.freezeImmuneTimer = Math.max(0.0, a.freezeImmuneTimer - dt);
    a.slowTimer = Math.max(0.0, a.slowTimer - dt);
    if (a.freezeTimer <= 0.0) a.iceSlowTimer = Math.max(0.0, a.iceSlowTimer - dt);
    a.attackSlowTimer = Math.max(0.0, a.attackSlowTimer - dt);
    a.atkBuffTimer = Math.max(0.0, a.atkBuffTimer - dt);
    a.atkBuffFlash = Math.max(0.0, a.atkBuffFlash - dt);
    a.atkBuffCooldown = Math.max(0.0, a.atkBuffCooldown - dt);
    if (a.tornado.lift > 0) continue;
    if (wasLaunched && a.blastLiftTimer <= 0 && a.knockbackTimer <= 0 && isOutsideField(a)) {
      sim._leaveField(a);
      continue;
    }

    if (a.freezeTimer > 0.0) {
      a.freezeTimer = Math.max(0.0, a.freezeTimer - dt);
      if (a.freezeTimer <= 0.0) {
        a.freezeImmuneTimer = 1.5;
        a.absoluteZeroFreeze = false;
        if (a.iceSlowTimer > 0) sim._emit('ice_thaw', { x: a.x, y: sim._hitY(a), laneOffset: a.laneOffset });
      }
      a.vx = 0.0;
      a.drawing = false;
      a.chargeDistance = 0.0;
      if (!a.thrownToCastle && !(wasLaunched && a.knockbackTimer > 0)) continue;
    }

    if (a.paralyzeTimer > 0.0) {
      a.vx = 0.0;
      a.drawing = false;
      a.chargeDistance = 0.0;
      if (!a.thrownToCastle && !(wasLaunched && a.knockbackTimer > 0)) continue;
    }

    const order = sim._unitPosture(a);
    const guarding = order === Posture.Guard;
    const retreating = order === Posture.Retreat;
    if (a.isTroll) {
      a.trollRockCooldown = Math.max(0.0, a.trollRockCooldown - dt);
      a.trollGrabCooldown = Math.max(0.0, a.trollGrabCooldown - dt);
      a.trollRegenTimer -= dt;
      if (a.trollRegenTimer <= 0.0) {
        a.trollRegenTimer = 1.0;
        if (a.hp < a.maxHp) {
          sim._healUnit(a, sim._trollRegenAmount(a));
          a.healFlash = 0.22;
        }
      }
    }
    const skillStep = dt * (guarding ? 1.25 : 1.0);
    a.wardCooldown = Math.max(0.0, a.wardCooldown - skillStep);

    if (a.role === Role.DragonRider) {
      sim._updateDragonRider(a, opponents, isLeft, regroup, dt, order);
      continue;
    }

    if (a.isCraftsman) {
      sim._updateCraftsman(a, isLeft, dt);
      continue;
    }

    if (a.isAmbush) {
      a.ambushTimer -= dt;
      if (a.ambushTimer <= 0.0) {
        sim._loseUnit(a, false);
        sim._addPopup(a.x, sim._hitY(a) - 14.0, '撤离');
        continue;
      }
    }

    if (a.knockbackTimer > 0.0) {
      handleUnitKnockback(sim, a, isLeft, wasLaunched, dt);
      continue;
    }

    if (retreating) {
      sim._updateRallyPosition(a, isLeft, dt, true);
      continue;
    }

    if (a.role === Role.Priest) {
      const holyHeal = sim.isStrategyActive(side, Strategy.HolyHeal);
      a.healCooldown = Math.max(0.0, a.healCooldown - skillStep * (holyHeal ? 1.0 / 0.7 : 1.0));
      a.cleanseCooldown = Math.max(0.0, a.cleanseCooldown - skillStep * (holyHeal ? 1.0 / 0.7 : 1.0));
    } else if (a.role === Role.Mage) {
      updateMageSupport(sim, a, team, side, isLeft, skillStep);
    }

    const target = sim._chooseTarget(a, opponents, regroup);
    const antiAir = Boolean(
      target &&
      target.role === Role.DragonRider &&
      Math.abs(target.x - a.x) <= sim._attackRange(a, target.x >= a.x ? 1 : -1)
    );

    if (a.role === Role.Bow && !antiAir) {
      const threat = sim._closeBowThreat(a, opponents);
      if (threat) {
        a.drawing = false;
        if (guarding) {
          a.vx = 0.0;
          continue;
        }
        const away = threat.x >= a.x ? -1 : 1;
        const oldX = a.x;
        sim._moveGroundUnit(a, Math.max(42.0, Math.min(358.0, a.x + away * sim._terrainMoveSpeed(a, away) * dt)));
        a.vx = (a.x - oldX) / Math.max(0.001, dt);
        a.groundY = sim._unitGroundY(a);
        a.walkPhase += Math.abs(a.vx) * dt * 0.42;
        continue;
      }
    }

    const cityFront = isLeft ? 358.0 : 42.0;
    const cityDistance = Math.abs(cityFront - a.x);
    const cityDirection = cityFront >= a.x ? 1 : -1;
    const siegeRange = sim._attackRange(a, cityDirection);
    const enemyDistance = target ? Math.abs(target.x - a.x) : 1000.0;
    const nearbyShield = Boolean(target && target.role === Role.Shield && enemyDistance <= 32.0);
    const siegeTarget =
      a.garrisonSlot < 0 &&
      !antiAir &&
      !nearbyShield &&
      ((a.role === Role.Bow && cityDistance <= siegeRange && enemyDistance > siegeRange) ||
        (sim.battleTime >= FEVER_TIME + 30.0 &&
          ((cityDistance <= siegeRange && enemyDistance > (a.role === Role.Bow ? 20.0 : 16.0)) ||
            (sim.battleTime >= FEVER_TIME + 60.0 && enemyDistance > 36.0))));

    if (
      !target ||
      siegeTarget ||
      (Math.abs(a.x - sim.getCastleX(!isLeft)) < 30.0 && Math.abs(a.x - target.x) > 42.0)
    ) {
      if (guarding && a.garrisonSlot < 0) {
        if (
          sim.manualOrder[side] === 'auto' &&
          sim.manualRoleOrders[side][a.role] < 0 &&
          sim.commanders[side]
        ) {
          const moveDecision = getUnitTacticalMoveDecision(sim, a);
          if (moveDecision.targetLaneOffset != null && enemyDistance >= 14.0) {
            a.laneOffset = Math.max(
              -14.0,
              Math.min(14.0, a.laneOffset + (moveDecision.targetLaneOffset - a.laneOffset) * Math.min(1.0, dt * 3.0))
            );
          }
        }
        if (sim._isRallyingUnit(a, side)) sim._updateRallyPosition(a, isLeft, dt, false);
        else {
          a.vx = 0.0;
          a.drawing = false;
        }
      } else {
        sim._attackCastle(a, isLeft, dt);
      }
      continue;
    }

    const dx = target.x - a.x;
    const distance = Math.abs(dx);
    a.facing = dx >= 0 ? 1 : -1;
    const melee = a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry;
    const wallInWay = melee && target.role !== Role.DragonRider ? sim._earthWallBetween(a.x, target.x) : null;
    const role = a.role;
    const speed = a.isTroll ? 26.0 : MOVE_SPEED[role];
    const range = sim._attackRange(a, a.facing);
    const ironCavalry = a.role === Role.Cavalry && isCavalryIgnoringShields(sim, a);

    let desired = computeDesiredMoveSpeed(
      sim, a, i, team, target, side, isLeft, melee, wallInWay, speed, range, distance, regroup, guarding, ironCavalry, dt
    );

    const oldX = a.x;
    if (Math.abs(desired) > 0.1) {
      desired *= sim._terrainMoveSpeed(a, desired >= 0.0 ? 1 : -1) / speed;
    }
    const contactedWall = a.garrisonSlot < 0
      ? sim._moveGroundUnit(a, Math.max(42.0, Math.min(358.0, a.x + desired * dt))) : null;
    a.vx = (a.x - oldX) / Math.max(0.001, dt);
    a.groundY = sim._unitGroundY(a);
    a.walkPhase += Math.abs(a.vx) * dt * 0.42;
    if (melee && contactedWall) {
      if (!guarding) sim._attackEarthWall(a, contactedWall);
      continue;
    }

    if (a.isTroll && Math.abs(a.vx) > 2.0) {
      handleTrollRam(sim, a, opponents, isLeft);
    }

    if (a.role === Role.Cavalry) {
      updateCavalryCharge(sim, a, oldX, side, ironCavalry, dt);
    }

    if (
      a.isTroll &&
      target.role !== Role.DragonRider &&
      distance > range &&
      distance <= 125.0 &&
      a.trollRockCooldown <= 0.0
    ) {
      const sx = a.x + a.facing * 8.0;
      const sy = a.groundY - 26.0;
      const tx = target.x;
      const ty = target.groundY - 8.0;
      const tFlight = Math.max(0.55, Math.min(1.25, distance / 130.0 + 0.3));
      const vx =
        (tx - sx - 0.5 * sim.getBattleWind() * WIND_ACCELERATION * tFlight * tFlight) / tFlight;
      const vy = (ty - sy - 0.5 * GRAVITY * tFlight * tFlight) / tFlight;
      sim._spawnArrow(
        isLeft,
        ArrowKind.Boulder,
        sx,
        sy,
        vx,
        vy,
        false,
        sim._unitAttackDamage(a, 18)
      );
      a.attackFlash = 0.45;
      a.trollRockCooldown = 2.8;
      sim._addPopup(a.x, a.groundY - 48.0, '巨石投掷');
      sim._emit('troll_attack', { side, x: sx, y: sy });
    }

    if (
      wallInWay || Math.abs(target.x - a.x) > range ||
      (target.role === Role.DragonRider && !sim._airExposed(target))
    ) {
      a.drawing = false;
      continue;
    }

    executeMeleeOrRangedAttack(sim, a, target, opponents, side, isLeft, role, distance, range, ironCavalry, dt);
  }
}
