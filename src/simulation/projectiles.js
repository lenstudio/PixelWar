import {
  GAME_WIDTH,
  BOTTOM_Y,
  TEAM_SIZE,
  CASTLE_HEIGHT,
  CASTLE_HALF_WIDTH,
  GRAVITY,
  WIND_ACCELERATION,
  MAX_ARROWS,
  MAX_STUCK_ARROWS,
  FEVER_TIME,
  WALL_ARCHER_DAMAGE,
  MAGE_WARD_RANGE,
  ENHANCED_WARD_RANGE,
  Role,
  Posture,
  FlightPhase,
  ArrowKind,
  ARROW_MAGIC_ELEMENT,
  EARTH_WALL_HALF_WIDTH,
  EARTH_WALL_HEIGHT,
  WeatherKind,
  SNOW_ATTACK_RATE_MULT,
  Strategy,
} from '../constants.js';
import {
  getArrowSpeedMult,
  resolveBowShotModifiers,
  pickRobinSniperTarget,
  tryHawkeGateIntercept,
  onArrowImpactUnit,
  triggerChainLightning,
} from '../commander-runtime.js';
import {
  BASE_DAMAGE,
  clampCol,
  isOutsideField,
} from './state.js';
import { getActiveHero } from '../commanders/hero-ai.js';

export function bowShotY(_sim, a) {
  return (a.spectating && a.tornado.standThrow.standBlend === 1 ? a.tornado.standThrow.y : a.groundY) - 15.0;
}

export function computeShotFor(sim, a, aimCastle = false, sniperOverride = false, fixedTarget = null) {
  const opponents = a.leftSide ? sim.rightTeam : sim.leftTeam;
  const target = aimCastle
    ? null
    : fixedTarget ?? (sniperOverride
      ? pickRobinSniperTarget(sim, a, opponents)
      : sim._chooseTarget(a, opponents, false));
  a.aimingAir = Boolean(target && (target.role === Role.DragonRider || target.garrisonSlot >= 0 || target.tornado.lift > 0));
  const bossFocus = !aimCastle && !a.aimingAir && sim._bossFocus(a);
  const targetX = bossFocus ? sim.dragon.x : target ? target.x : sim.getCastleX(!a.leftSide);
  const targetY = bossFocus ? sim.dragon.y : target
    ? sim._hitY(target)
    : sim.terrainY[clampCol(targetX)] - 18.0;
  if (bossFocus) a.aimingAir = true;
  const delta = targetX - a.x;
  a.facing = delta >= 0 ? 1 : -1;

  const speedMult = getArrowSpeedMult(sim, a);
  const shotY = sim._bowShotY(a);
  let time = Math.max(0.31, Math.min(2.1, Math.abs(delta) / (140.0 * speedMult) + 0.42 / speedMult));
  if (a.aimingAir) {
    time = Math.max(0.3, Math.min(0.85, Math.abs(delta) / (280.0 * speedMult) + 0.28 / speedMult));
  }
  if (!a.aimingAir && Math.abs(delta) > 25.0) {
    for (let step = 1; step < 10; step++) {
      const f = step / 10.0;
      const lineY = shotY * (1.0 - f) + targetY * f;
      const required = lineY - sim.terrainY[clampCol(a.x + delta * f)] + 5.0;
      if (required > 0) {
        time = Math.max(time, Math.sqrt((2.0 * required) / (GRAVITY * f * (1.0 - f))));
      }
    }
    time = Math.min(time, 2.8);
  }

  const tx = Math.max(3.0, Math.min(396.0, targetX + (target ? target.vx * time * 0.55 : 0.0)));
  let ty = a.aimingAir
    ? targetY
    : sim.terrainY[clampCol(tx)] - (target ? 12.0 : 18.0);

  if (a.aimingAir && target && target.role === Role.DragonRider && target.tornado.lift === 0) {
    let until = time;
    let predicted = target.flightY;
    const cruise = 96.0;
    if (target.flightPhase === FlightPhase.Dive) {
      const remaining = Math.max(0.0, target.flightTimer);
      const ratio = remaining > 0.0 ? Math.min(1.0, until / remaining) : 1.0;
      predicted += (target.flightTargetY - predicted) * ratio;
      until -= remaining;
      if (until > 0.8) predicted += (cruise - predicted) * Math.min(1.0, (until - 0.8) / 0.6);
    } else if (target.flightPhase === FlightPhase.Breath) {
      until -= target.flightTimer;
      if (until > 0.0) predicted += (cruise - predicted) * Math.min(1.0, until / 0.6);
    } else if (target.flightPhase === FlightPhase.Climb) {
      const remaining = Math.max(0.01, target.flightTimer);
      predicted += (cruise - predicted) * Math.min(1.0, until / remaining);
    }
    ty = predicted;
  }

  const windComp = sniperOverride ? 0.0 : 0.5 * sim.getBattleWind() * WIND_ACCELERATION * time * time;
  const vx = (tx - a.x - (a.aimingAir || a.spectating ? 0.0 : a.facing * 5.0) - windComp) / time;
  const vy = (ty - shotY - 0.5 * GRAVITY * time * time) / time;
  a.facing = vx >= 0 ? 1 : -1;
  a.aimDeg = Math.atan2(-vy, Math.abs(vx)) * 57.29578;
  a.aimSpeed = Math.hypot(vx, vy);
  a.aimTime = time;
  return target;
}

export function fireFrom(sim, a, forceFireArrow, aimCastle = false, fixedTarget = null) {
  if (!a.alive || sim._attackRate(a) <= 0 || sim._unitPosture(a) === Posture.Retreat) return;
  let target = sim._computeShotFor(a, aimCastle, false, fixedTarget);
  if (!a.spectating && !a.aimingAir && sim._closeBowThreat(a, a.leftSide ? sim.rightTeam : sim.leftTeam)) return;
  const side = a.leftSide ? 0 : 1;
  const baseKind = sim._resolveArrowKind(a, forceFireArrow);
  const mods = resolveBowShotModifiers(sim, a, baseKind);
  if (mods.sniper) target = sim._computeShotFor(a, aimCastle, true, fixedTarget);
  const rad = a.aimDeg * 0.01745329;
  const sx = a.x + (a.aimingAir || a.spectating ? 0.0 : a.facing * 5.0);
  const sy = sim._bowShotY(a);
  const vx = a.facing * a.aimSpeed * Math.cos(rad);
  const vy = -a.aimSpeed * Math.sin(rad);
  const kind = mods.kind;
  const innateFireBonus =
    kind === ArrowKind.Fire && !sim.isStrategyActive(side, Strategy.FireArrow) ? 1.25 : 1.0;
  const damage = Math.max(
    1,
    Math.round(
      sim._unitAttackDamage(
        a,
        a.garrisonSlot >= 0 ? WALL_ARCHER_DAMAGE : BASE_DAMAGE[Role.Bow],
        false,
        target,
        { arrow: true, againstCastle: aimCastle }
      ) *
        innateFireBonus *
        mods.damageMult
    )
  );
  const ar = sim._spawnArrow(a.leftSide, kind, sx, sy, vx, vy, false, damage);
  if (ar) {
    ar.sniper = mods.sniper;
    ar.speedMult = mods.speedMult;
    ar.shooterSerial = a.spawnSerial;
    if (a.spectating) {
      ar.fromSpectator = true;
      ar.laneOffset = a.laneOffset;
      ar.laneTarget = a.effectLaneOffset;
      ar.laneSpeed = (ar.laneTarget - ar.laneOffset) / a.aimTime;
    }
  }
  if (sim.sfxReleaseCd <= 0.0) {
    sim._emit('arrow_release', { side, kind, x: sx, y: sy, laneOffset: a.spectating ? a.laneOffset : undefined });
    sim.sfxReleaseCd = 0.11;
  }
}

export function spawnArrow(sim, fromLeft, kind, x, y, vx, vy, fromDragon = false, damage = 0) {
  for (let i = 0; i < MAX_ARROWS; i++) {
    const ar = sim.arrows[i];
    if (!ar.active) {
      ar.active = true;
      ar.fromLeft = fromLeft;
      ar.fromDragon = fromDragon;
      ar.damage = damage;
      ar.deflectTtl = 0.0;
      ar.kind = kind;
      ar.x = x;
      ar.y = y;
      ar.vx = vx;
      ar.vy = vy;
      ar.sniper = false;
      ar.speedMult = 1.0;
      ar.shooterSerial = 0;
      ar.fromSpectator = false;
      ar.laneOffset = 0;
      ar.laneTarget = 0;
      ar.laneSpeed = 0;
      return ar;
    }
  }
  return null;
}

export function addStuckArrow(sim, tipX, tipY, vx, vy) {
  const spd = Math.max(1.0, Math.hypot(vx, vy));
  const dirX = vx / spd;
  const dirY = vy / spd;
  for (let i = 0; i < MAX_STUCK_ARROWS; i++) {
    const sa = sim.stuckArrows[i];
    if (!sa.active) {
      sa.active = true;
      sa.tipX = tipX;
      sa.tipY = tipY;
      sa.dirX = dirX;
      sa.dirY = dirY;
      sa.ttl = 7.0;
      return;
    }
  }
  const idx = sim._nextRand() % MAX_STUCK_ARROWS;
  const sa = sim.stuckArrows[idx];
  sa.active = true;
  sa.tipX = tipX;
  sa.tipY = tipY;
  sa.dirX = dirX;
  sa.dirY = dirY;
  sa.ttl = 7.0;
}

export function fireCatapult(sim, cat) {
  if (!cat.alive) return;
  const isLeft = cat.facing > 0;
  const opponents = isLeft ? sim.rightTeam : sim.leftTeam;
  const aliveIdx = [];
  for (let i = 0; i < TEAM_SIZE; i++) {
    if (opponents[i].alive) aliveIdx.push(i);
  }
  const sx = cat.x + cat.facing * 4.0;
  const sy = cat.groundY - 16.0;
  const siege = sim.battleTime >= FEVER_TIME + 60.0;
  const tx = siege
    ? sim.getCastleX(!isLeft)
    : aliveIdx.length > 0
      ? opponents[aliveIdx[sim._nextRand() % aliveIdx.length]].x
      : isLeft
        ? 320.0
        : 80.0;
  const ty = sim.terrainY[clampCol(tx)] - (siege ? 25.0 : 0.0);

  const deg = 54.0 + sim._randUnit() * 10.0;
  const rad = deg * 0.01745329;
  const cosA = Math.cos(rad);
  const tanA = Math.tan(rad);
  const ax = sim.getBattleWind() * WIND_ACCELERATION;
  let dx = Math.abs(tx - sx);
  const dy = ty - sy;
  let v = 300.0;
  for (let iter = 0; iter < 2; iter++) {
    const denom = dx * tanA + dy;
    if (denom > 10.0) {
      v = Math.sqrt(Math.max(12000.0, (0.5 * GRAVITY * dx * dx) / (cosA * cosA * denom)));
    }
    const estT = dx / Math.max(40.0, v * cosA);
    dx = Math.max(40.0, cat.facing * (tx - 0.5 * ax * estT * estT - sx));
  }
  v = Math.max(190.0, Math.min(410.0, v * (0.95 + sim._randUnit() * 0.1)));

  sim._spawnArrow(isLeft, ArrowKind.Boulder, sx, sy, cat.facing * v * cosA, -v * Math.sin(rad));
  cat.armAngle = 1.0;
  sim._emit('catapult_fire', { side: isLeft ? 0 : 1, x: sx, y: sy, laneOffset: cat.laneOffset });
}

export function updateCatapult(sim, cat, isLeft, dt) {
  if (!cat.alive) return;
  if (cat.hurtFlash > 0.0) cat.hurtFlash = Math.max(0.0, cat.hurtFlash - dt);
  if (cat.armAngle > 0.2) cat.armAngle = Math.max(0.2, cat.armAngle - dt * 2.2);
  cat.reloadTimer -= dt * (sim.weather === WeatherKind.Snow ? SNOW_ATTACK_RATE_MULT : 1.0);
  if (cat.reloadTimer <= 0.0) {
    sim._fireCatapult(cat);
    cat.reloadTimer = (5.4 + sim._randUnit() * 2.6) / (1 + (sim.castleLevel[isLeft ? 0 : 1] - 1) * 0.2);
  }
}

function tryMageWardBoulder(sim, ar, targetSide, sideMages) {
  if (ar.kind !== ArrowKind.Boulder || ar.vy <= 0.0 || sim.posture[targetSide] === Posture.Retreat) {
    return false;
  }
  const enhanced = sim.isStrategyActive(targetSide, Strategy.MagicShield);
  let first = null;
  for (let i = 0; i < sideMages.length; i++) {
    const mage = sideMages[i];
    if (
      !mage.alive ||
      mage.wardCooldown > 0.0 ||
      Math.abs(mage.x - ar.x) > (enhanced ? ENHANCED_WARD_RANGE : MAGE_WARD_RANGE) ||
      mage.tornado.lift > 0 ||
      Math.abs(mage.groundY - 12.0 - ar.y) > (enhanced ? 90.0 : 68.0)
    ) {
      continue;
    }
    if (!first) {
      first = mage;
      continue;
    }
    mage.wardCooldown = enhanced ? 3.5 : 5.5;
    first.wardCooldown = enhanced ? 3.5 : 5.5;
    sim._addPopup(ar.x, ar.y - 8.0, '护盾');
    sim._addParticles(ar.x, ar.y, 10);
    sim._emit('ward', { side: targetSide, x: ar.x, y: ar.y, enhanced });
    ar.active = false;
    return true;
  }
  return false;
}

function tryHitCover(sim, ar) {
  // Roofs intercept enemy fire; a solid earth wall intercepts low shots from either side.
  for (let c = 0; c < sim.covers.length; c++) {
    const cover = sim.covers[c];
    if (cover.hp <= 0 || (!cover.isEarthWall && cover.leftSide === ar.fromLeft)) continue;
    const coverCol = clampCol(cover.x);
    const groundY = sim.terrainY[coverCol];
    const roofY = groundY - 27;
    if (cover.isEarthWall) {
      if (Math.abs(ar.x - cover.x) > EARTH_WALL_HALF_WIDTH || ar.y < groundY - EARTH_WALL_HEIGHT || ar.y > groundY) continue;
    } else {
      if (ar.vy <= 0.0 || Math.abs(ar.x - cover.x) > 10.0 || ar.y < roofY || ar.y > roofY + 5.0) continue;
    }
    const damage = ar.kind === ArrowKind.Boulder ? 55 : ar.kind === ArrowKind.Fire ? 30 : 8;
    sim._damageObject(cover, damage, ar.fromDragon || cover.leftSide === ar.fromLeft ? null : ar.fromLeft ? 0 : 1, ar.x, ar.y);
    sim._addParticles(ar.x, ar.y, cover.hp ? 3 : 10);
    if (!cover.hp) {
      sim._addPopup(cover.x, roofY - 3.0, '破掩体!');
      sim._emit('cover_break', { x: cover.x, y: roofY });
    }
    if (sim.sfxHitCd <= 0.0) {
      sim._emit(ar.kind === ArrowKind.Normal ? 'hit' : 'explosion', {
        x: ar.x,
        y: ar.y,
        cover: true,
      });
      sim.sfxHitCd = 0.12;
    }
    ar.active = false;
    return true;
  }
  return false;
}

function tryHitUnit(sim, ar, targets, sideShields) {
  const targetSide = ar.fromLeft ? 1 : 0;
  const enemyHero = getActiveHero(sim, targetSide);
  if (enemyHero && enemyHero.alive && !ar.fromDragon) {
    const hdx = Math.abs(ar.x - enemyHero.x);
    const hGround = enemyHero.flightY > 40 ? enemyHero.flightY : enemyHero.groundY;
    const hdy = ar.y - (hGround - 16);
    if (hdx <= 9.0 && Math.abs(hdy) <= 18.0) {
      ar.active = false;
      const dmg = ar.damage > 0 ? ar.damage : ar.kind === ArrowKind.Boulder ? 42 : ar.kind === ArrowKind.Fire ? 18 : 6;
      const isArrow = ar.kind !== ArrowKind.Boulder;
      // Friendly shields standing ahead of the hero intercept incoming non-sniper arrows.
      let intercept = null;
      if (isArrow && !ar.sniper && enemyHero.flightY <= 40) {
        for (let j = 0; j < sideShields.length; j++) {
          const guard = sideShields[j];
          const ahead = (guard.x - enemyHero.x) * (ar.vx >= 0 ? -1.0 : 1.0);
          if (guard.alive && ahead >= 0 && ahead <= 24.0) {
            intercept = guard;
            break;
          }
        }
      }
      sim._damageUnit(intercept || enemyHero, dmg, ar.fromLeft, false, isArrow, false, true);
      return true;
    }
  }
  for (let i = 0; i < targets.length; i++) {
    const tg = targets[i];
    if (!tg.alive || tg.garrisonSlot >= 0) continue;
    const flying = tg.role === Role.DragonRider;
    const dxH = ar.x - tg.x;
    if (Math.abs(dxH) > (flying ? 13.0 : 5.0)) continue;
    if (flying && !sim._airExposed(tg)) continue;
    const impactGround = tg.groundY - tg.tornado.lift;
    const hy = flying ? sim._hitY(tg) : impactGround - 19.0;
    const dyH = ar.y - hy;
    const hitHead = dxH * dxH + dyH * dyH <= 18.0;
    const hitBody =
      !hitHead &&
      (flying
        ? Math.abs(dxH) <= 13.0 && Math.abs(dyH) <= 7.0
        : Math.abs(ar.x - tg.x) <= 5.0 && ar.y >= impactGround - 16.0 && ar.y <= impactGround);
    if (!hitHead && !hitBody) continue;

    ar.active = false;
    const arrow = ar.kind !== ArrowKind.Boulder;
    let victim = tg;
    if (arrow && !ar.sniper && !flying && tg.role !== Role.Shield) {
      for (let j = 0; j < sideShields.length; j++) {
        const guard = sideShields[j];
        const ahead = (guard.x - tg.x) * (ar.vx >= 0 ? -1.0 : 1.0);
        if (guard.alive && ahead >= 0 && ahead <= 24.0) {
          victim = guard;
          break;
        }
      }
    }
    const dmg =
      ar.damage > 0
        ? ar.damage
        : ar.kind === ArrowKind.Boulder
          ? 42
          : ar.kind === ArrowKind.Fire
            ? 18
            : 6;
    const previousHp = victim.hp;
    sim._damageUnit(
      victim,
      dmg,
      ar.fromLeft && !ar.fromDragon,
      false,
      arrow,
      hitHead && victim === tg,
      !ar.fromDragon
    );
    const attackerSide = ar.fromLeft ? 0 : 1;
    const element = ARROW_MAGIC_ELEMENT[ar.kind];
    if (element !== undefined && !ar.fromDragon && victim.hp < previousHp) {
      sim._emit('element_impact', { element, side: attackerSide, x: victim.x, y: ar.y, laneOffset: victim.laneOffset });
    }
    if (ar.kind === ArrowKind.Thunder && !ar.fromDragon) {
      triggerChainLightning(sim, attackerSide, victim, previousHp - victim.hp);
    }
    if (arrow) {
      onArrowImpactUnit(sim, ar, victim, previousHp);
    }
    const poisonArrow = ar.kind === ArrowKind.Poison && sim.getCommander(attackerSide) !== 'vick';
    const shieldTicks = victim.alive && !ar.fromDragon && victim.role === Role.Shield && (ar.kind === ArrowKind.Fire || poisonArrow)
      ? sim._shieldElementalArrowTicks(victim, poisonArrow ? 5 : 3)
      : 0;
    if (victim.alive && (victim.hp < previousHp || shieldTicks > 0) && !ar.fromDragon) {
      if (ar.kind === ArrowKind.Fire) {
        if (victim.burnTicks === 0) victim.burnTickTimer = 1.0;
        victim.burnTicks = shieldTicks ? Math.max(victim.burnTicks, shieldTicks) : 3;
      } else if (ar.kind === ArrowKind.Ice) {
        sim._applyIceHit(victim);
      } else if (ar.kind === ArrowKind.Earth) {
        victim.attackSlowTimer = Math.max(victim.attackSlowTimer, 2.5);
      } else if (ar.kind === ArrowKind.Wind) {
        if (victim.role !== Role.DragonRider && !victim.tornado.lift && !victim.thrownToCastle && victim.knockbackRecovery <= 0) {
          victim.knockbackVelocity = (ar.fromLeft ? 1 : -1) * 78 * sim._shieldRecoil(victim);
          victim.knockbackTimer = 0.24;
          victim.knockbackRecovery = 0.7;
          victim.drawing = false;
          victim.chargeDistance = 0;
        }
      } else if (poisonArrow) {
        if (victim.poisonTicks === 0) victim.poisonTickTimer = 1.0;
        victim.poisonTicks = shieldTicks ? Math.max(victim.poisonTicks, shieldTicks) : 5;
        victim.poisonDmg = Math.max(victim.poisonDmg || 0, 2);
        sim._addPopup(victim.x, sim._hitY(victim) - 16.0, '中毒');
        sim._emit('poison_apply', { x: victim.x, y: sim._hitY(victim) });
      }
    }
    if (arrow && victim.role === Role.Shield) {
      ar.active = true;
      ar.deflectTtl = 0.5;
      ar.vx = -ar.vx * 0.25;
      ar.vy = -36.0;
    }
    return true;
  }
  return false;
}

function handleTerrainImpact(sim, ar, ix, targets, oppCat) {
  ar.active = false;
  if (ar.kind === ArrowKind.Boulder || (ar.kind === ArrowKind.Fire && ar.damage === 0)) {
    const boulder = ar.kind === ArrowKind.Boulder;
    sim._carveCrater(ix, sim.terrainY[ix], boulder ? 18 : 11);
    sim._addParticles(ar.x, ar.y, boulder ? 16 : 9);
    const splashR = boulder ? 24.0 : 16.0;
    const splashDmg = boulder ? 38 : 18;
    sim._damageForestSign(splashDmg, ar.x, ar.y, splashR, ar.laneOffset);
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (
        target.alive &&
        target.role !== Role.DragonRider &&
        Math.abs(ar.x - target.x) <= splashR &&
        Math.abs(ar.y - (target.groundY - target.tornado.lift)) <= splashR
      ) {
        sim._damageUnit(
          target,
          splashDmg,
          ar.fromLeft && !ar.fromDragon,
          false,
          false,
          false,
          !ar.fromDragon
        );
      }
    }
    if (oppCat.alive && Math.abs(ar.x - oppCat.x) <= splashR) {
      sim._damageObject(oppCat, splashDmg, ar.fromDragon ? null : ar.fromLeft ? 0 : 1, oppCat.x, oppCat.groundY - 10);
      if (oppCat.hp === 0) {
        oppCat.alive = false;
        if (!ar.fromDragon) sim.roundStats[ar.fromLeft ? 0 : 1].kills++;
      }
    }
    if (sim.sfxHitCd <= 0.0) {
      sim._emit('explosion', { x: ar.x, y: ar.y, radius: splashR, boulder });
      sim.sfxHitCd = 0.12;
    }
  } else {
    sim._addStuckArrow(ar.x, ar.y, ar.vx, ar.vy);
  }
}

export function updateArrows(sim, dt) {
  const windAcceleration = sim.getBattleWind() * WIND_ACCELERATION;
  const living = [[], []];
  const shields = [[], []];
  const mages = [[], []];

  for (let side = 0; side < 2; side++) {
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const a = team[i];
      if (!a.alive) continue;
      living[side].push(a);
      if (a.role === Role.Shield) shields[side].push(a);
      if (a.role === Role.Mage) mages[side].push(a);
    }
  }

  for (let idx = 0; idx < MAX_ARROWS; idx++) {
    const ar = sim.arrows[idx];
    if (!ar.active) continue;

    if (ar.deflectTtl > 0.0) {
      ar.deflectTtl -= dt;
      ar.vy += GRAVITY * dt;
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;
      if (ar.deflectTtl <= 0.0 || ar.x < 0 || ar.x >= GAME_WIDTH) ar.active = false;
      continue;
    }

    const spd = Math.hypot(ar.vx, ar.vy);
    const steps = Math.max(2, Math.ceil((spd * dt + 1.0) / 3.2));
    const subDt = dt / steps;
    const targetSide = ar.fromLeft ? 1 : 0;
    const targets = living[targetSide];

    for (let s = 0; s < steps && ar.active && ar.deflectTtl <= 0.0; s++) {
      if (!ar.sniper) ar.vx += windAcceleration * subDt;
      ar.vy += GRAVITY * subDt;
      ar.x += ar.vx * subDt;
      ar.y += ar.vy * subDt;

      if (ar.y > BOTTOM_Y || (ar.x < 0 && (!ar.fromSpectator || ar.vx <= 0)) ||
          (ar.x >= GAME_WIDTH && (!ar.fromSpectator || ar.vx >= 0))) {
        ar.active = false;
        break;
      }
      if (ar.fromSpectator) {
        const nextLane = ar.laneOffset + ar.laneSpeed * subDt;
        ar.laneOffset = ar.laneSpeed >= 0 ? Math.min(ar.laneTarget, nextLane) : Math.max(ar.laneTarget, nextLane);
        if (ar.laneOffset === ar.laneTarget) ar.laneSpeed = 0;
        if (isOutsideField(ar)) continue;
      }

      if (
        ar.kind !== ArrowKind.Boulder &&
        !ar.sniper &&
        !ar.fromDragon &&
        tryHawkeGateIntercept(sim, ar, targetSide)
      ) {
        ar.active = true;
        ar.deflectTtl = 0.5;
        ar.vx = -ar.vx * 0.25;
        ar.vy = -36.0;
        break;
      }

      if (tryMageWardBoulder(sim, ar, targetSide, mages[targetSide])) break;

      const signDamage = ar.kind === ArrowKind.Boulder ? 24 : ar.kind === ArrowKind.Fire ? 16 : 8;
      if (sim._damageForestSign(signDamage, ar.x, ar.y, 0, ar.laneOffset)) {
        ar.active = false;
        sim._emit('hit', { x: ar.x, y: ar.y, laneOffset: ar.laneOffset });
        break;
      }

      if (tryHitCover(sim, ar)) break;

      // Check hit against Dragon Boss（受击范围已同步放大 180%）
      if (
        !ar.fromDragon &&
        sim.dragon.alive &&
        Math.abs(ar.x - sim.dragon.x) <= 32.0 &&
        Math.abs(ar.y - sim.dragon.y) <= 18.0
      ) {
        ar.active = false;
        const ddmg = ar.kind === ArrowKind.Boulder ? 65 : ar.kind === ArrowKind.Fire ? 34 : 24;
        sim._damageDragonBoss(ddmg, ar.fromLeft ? 0 : 1, ar.x, ar.y);
        sim._addParticles(ar.x, ar.y, ar.kind === ArrowKind.Boulder ? 14 : 6);
        if (ar.fromLeft) sim._addScore(25);
        if (sim.dragon.alive && sim.sfxHitCd <= 0.0) {
          sim._emit('hit', { x: ar.x, y: ar.y, dragonBoss: true });
          sim.sfxHitCd = 0.11;
        }
        break;
      }

      // Check hit against opposing catapult
      const oppCat = ar.fromLeft ? sim.rightCatapult : sim.leftCatapult;
      if (
        oppCat.alive &&
        Math.abs(ar.x - oppCat.x) <= 10.0 &&
        ar.y >= oppCat.groundY - 16.0 &&
        ar.y <= oppCat.groundY
      ) {
        ar.active = false;
        const cdmg = ar.kind === ArrowKind.Boulder ? 45 : ar.kind === ArrowKind.Fire ? 26 : 14;
        sim._damageObject(oppCat, cdmg, ar.fromDragon ? null : ar.fromLeft ? 0 : 1, ar.x, ar.y);
        oppCat.hurtFlash = 0.22;
        sim._addParticles(ar.x, ar.y, ar.kind === ArrowKind.Boulder ? 14 : 6);
        if (oppCat.hp === 0) {
          oppCat.alive = false;
          if (!ar.fromDragon) sim.roundStats[ar.fromLeft ? 0 : 1].kills++;
          if (ar.fromLeft && !ar.fromDragon) sim._addScore(180);
          sim._addPopup(oppCat.x, oppCat.groundY - 24.0, '攻城摧毁!');
          sim._emit('catapult_destroy', { x: oppCat.x, y: oppCat.groundY - 10.0 });
          sim._emit('explosion', { x: oppCat.x, y: oppCat.groundY - 10.0, catapult: true });
        } else if (sim.sfxHitCd <= 0.0) {
          sim._emit('hit', { x: ar.x, y: ar.y, catapult: true });
          sim.sfxHitCd = 0.11;
        }
        break;
      }

      // Check hit against opposing castle
      const castleSide = ar.fromLeft ? 1 : 0;
      const cityX = sim.getCastleX(castleSide === 0);
      const cityY = sim.terrainY[clampCol(cityX)];
      const distanceToCity = Math.abs(ar.x - cityX);
      const wallTop = cityY - CASTLE_HEIGHT - (distanceToCity <= 6.0 ? 10.0 : 0.0);
      if (
        sim.castleHp[castleSide] > 0 &&
        distanceToCity <= CASTLE_HALF_WIDTH &&
        ar.y >= wallTop &&
        ar.y <= cityY
      ) {
        ar.active = false;
        sim._damageCastle(
          ar.fromLeft,
          ar.damage > 0 ? ar.damage : ar.kind === ArrowKind.Boulder ? 18 : 15,
          !ar.fromDragon
        );
        break;
      }

      if (tryHitUnit(sim, ar, targets, shields[targetSide])) break;

      // Terrain hit
      const ix = clampCol(ar.x);
      if (ar.y >= sim.terrainY[ix]) {
        handleTerrainImpact(sim, ar, ix, targets, oppCat);
        break;
      }
    }
  }
}
