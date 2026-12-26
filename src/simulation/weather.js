import {
  GAME_WIDTH,
  TOP_Y,
  BOTTOM_Y,
  TEAM_SIZE,
  CASTLE_HEIGHT,
  GRAVITY,
  WIND_ACCELERATION,
  MAX_STUCK_ARROWS,
  MAX_PARTICLES,
  MAX_POPUPS,
  MAX_BLASTS,
  WIND_STREAK_COUNT,
  RAIN_COUNT,
  Role,
  FlightPhase,
  RunState,
  ArrowKind,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  EARTH_WALL_HEIGHT,
  WeatherKind,
  WEATHER_KINDS,
  MAX_METEORS,
  METEOR_EXPLOSION_RADIUS,
  METEOR_DAMAGE,
  MAX_TORNADOES,
  TORNADO_RADIUS,
  TORNADO_DPS_TICK,
  TORNADO_TICK_DAMAGE,
  FRONT_STANDS,
  worldToGameX,
} from '../constants.js';
import {
  onWeatherChanged,
  applyPoisonStack,
  triggerChainLightning,
} from '../commander-runtime.js';
import {
  ACTIVE_SKILL_COOLDOWNS,
  STAND_GAME_Y,
  TORNADO_CARRY_TIME,
  clampCol,
  createDragonState,
  isOutsideField,
  migrateWeatherKind,
} from './state.js';

export function addParticles(sim, x, y, count) {
  for (let n = 0; n < count; n++) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = sim.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.x = x;
        pt.y = y;
        const ang = sim._randUnit() * 6.283185;
        const spd = 35.0 + sim._randUnit() * 90.0;
        pt.vx = Math.cos(ang) * spd;
        pt.vy = Math.sin(ang) * spd - 25.0;
        pt.ttl = 0.22 + sim._randUnit() * 0.2;
        break;
      }
    }
  }
}

export function addPopup(sim, x, y, txt) {
  for (let i = 0; i < MAX_POPUPS; i++) {
    const pp = sim.popups[i];
    if (!pp.active) {
      pp.active = true;
      pp.x = x;
      pp.y = y;
      pp.timer = 0.7;
      pp.text = txt;
      return;
    }
  }
}

export function showBanner(sim, txt, sec) {
  sim.bannerText = txt;
  sim.bannerTimer = sec;
}

export function spawnBlast(sim, x, y, radius) {
  sim._damageForestSign(24, x, y, radius);
  let slot = sim.blasts[0];
  for (let i = 0; i < MAX_BLASTS; i++) {
    if (sim.blasts[i].ttl <= 0.0) {
      slot = sim.blasts[i];
      break;
    }
    if (sim.blasts[i].ttl < slot.ttl) slot = sim.blasts[i];
  }
  slot.x = x;
  slot.y = y;
  slot.ttl = 0.45;
  slot.radius = radius;
  sim.shakeFrames = 2;
  sim._addParticles(x, y, 15);
  sim._emit('explosion', { x, y, radius });
}

export function getActionStatus(sim, action) {
  const duration = Object.hasOwn(ACTIVE_SKILL_COOLDOWNS, action) ? ACTIVE_SKILL_COOLDOWNS[action] : 0;
  const cooldown = sim.actionCooldowns[action] ?? 0;
  let reason = '';
  if (!duration) reason = '无效技能';
  else if (sim.paused || sim.state !== RunState.Fighting || sim.castleHp[0] <= 0) reason = '当前无法释放';
  else if (cooldown > 0) reason = `冷却 ${cooldown.toFixed(1)}s`;
  else if (action === 'tornado' && sim.tornadoes.every(vortex => vortex.active)) reason = '战场上的龙卷风已达上限';
  return { canCast: !reason, cooldown, duration, reason };
}

export function triggerVolleyBoost(sim) {
  if (!sim.getActionStatus('volley').canCast) return false;
  sim.actionCooldowns.volley = ACTIVE_SKILL_COOLDOWNS.volley;
  sim.volleyBuffTimer = 2.0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const a = sim.leftTeam[i];
    if (!a.alive || a.role !== Role.Bow) continue;
    const target = sim._chooseTarget(a, sim.rightTeam, false);
    if (
      !target ||
      (target.role !== Role.DragonRider && sim._closeBowThreat(a, sim.rightTeam)) ||
      Math.abs(target.x - a.x) > sim._attackRange(a, target.x >= a.x ? 1 : -1)
    ) {
      continue;
    }
    sim._fireFrom(a, true);
    a.drawing = false;
    a.reloadTimer = 1.0 + sim._randUnit() * 1.4;
  }
  if (sim.leftCatapult.alive) {
    sim._fireCatapult(sim.leftCatapult);
    sim.leftCatapult.reloadTimer = 5.5;
  }
  sim._showBanner('攻城齐射!', 1.2);
  sim._emit('volley_boost', { side: 0 });
  return true;
}

export function triggerCastleFireRain(sim) {
  if (!sim.getActionStatus('fireRain').canCast) return false;
  sim.actionCooldowns.fireRain = ACTIVE_SKILL_COOLDOWNS.fireRain;
  sim.castleFireRainTimer = 3.0;
  sim.castleFireRainTick = 0.0;
  const castleX = sim.getCastleX(true);
  const castleTopY = sim.terrainY[clampCol(castleX)] - CASTLE_HEIGHT;
  sim._showBanner('城堡火箭雨!', 1.4);
  sim._emit('castle_fire_rain', { side: 0, x: castleX, y: castleTopY });
  return true;
}

export function triggerGustShift(sim) {
  if (!sim.getActionStatus('gust').canCast) return false;
  sim.actionCooldowns.gust = ACTIVE_SKILL_COOLDOWNS.gust;
  const dir = sim.getBattleWind() >= 0.0 ? -1.0 : 1.0;
  sim.windTarget = dir * (0.7 + sim._randUnit() * 0.3);
  sim._showBanner('狂风骤起!', 1.1);
  sim._emit('gust_shift', { windTarget: sim.windTarget });
  return true;
}

export function triggerTornado(sim) {
  if (!sim.getActionStatus('tornado').canCast) return false;
  const vortex = sim.tornadoes.find(candidate => !candidate.active);
  sim.actionCooldowns.tornado = ACTIVE_SKILL_COOLDOWNS.tornado;
  const direction = sim.getBattleWind() < 0 ? -1 : 1;
  sim._spawnTornado(vortex, GAME_WIDTH / 2, direction * 24, 8, true);
  sim._showBanner('龙卷来袭！', 1.5);
  return true;
}

export function spawnTornado(sim, vortex, x, vx, life, summoned = false) {
  const lifeMult = summoned ? 1 : (sim._reworkCfg?.naturalTornadoLifeMult ?? 1);
  const scaledLife = life * lifeMult;
  Object.assign(vortex, {
    active: true, summoned, x, vx, radius: TORNADO_RADIUS,
    life: scaledLife, maxLife: scaledLife, dmgTimer: 0.2, phase: sim._randUnit() * Math.PI * 2,
  });
  sim._emit('tornado_spawn', { x, summoned });
  sim._emit('gust_shift', { windTarget: vx > 0 ? 0.9 : -0.9 });
}

export function pulseElementalTerrain(sim) {
  for (let side = 0; side < 2; side++) {
    const element = sim.elementalTerrain[side];
    if (element !== MagicElement.Poison && element !== MagicElement.Thunder && element !== MagicElement.Wind) continue;
    const center = ELEMENTAL_TERRAIN_CENTERS[side];
    const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
    if (element === MagicElement.Wind) {
      sim._emit('magic_cast', { element, side, x: center, y: sim.terrainY[center], terrain: true });
    }
    for (const unit of enemy) {
      if (!unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider || unit.tornado.lift ||
          unit.thrownToCastle || Math.abs(unit.x - center) > ELEMENTAL_TERRAIN_RADIUS) continue;
      if (element === MagicElement.Poison) {
        applyPoisonStack(unit, 1, 4.0, 2);
      } else if (element === MagicElement.Thunder) {
        sim._damageUnit(unit, 7, side === 0, true, false);
        sim._emit('magic_cast', { element, side, x: unit.x, y: sim._hitY(unit), laneOffset: unit.laneOffset, terrain: true });
      } else if (unit.knockbackRecovery <= 0.0) {
        unit.knockbackVelocity = (side === 0 ? 1 : -1) * 65 * sim._shieldRecoil(unit);
        unit.knockbackTimer = 0.24;
        unit.knockbackRecovery = 0.65;
        unit.drawing = false;
        unit.chargeDistance = 0.0;
      }
    }
  }
}

export function updateEffects(sim, dt) {
  for (const action of Object.keys(ACTIVE_SKILL_COOLDOWNS)) {
    sim.actionCooldowns[action] = Math.max(0, sim.actionCooldowns[action] - dt);
  }
  if (sim.volleyBuffTimer > 0.0) sim.volleyBuffTimer = Math.max(0.0, sim.volleyBuffTimer - dt);
  if (sim.state === RunState.Fighting && sim.castleFireRainTimer > 0.0) {
    if (sim.castleHp[0] <= 0) {
      sim.castleFireRainTimer = 0.0;
    } else {
      sim.castleFireRainTimer = Math.max(0.0, sim.castleFireRainTimer - dt);
      sim.castleFireRainTick -= dt;
      const castleX = sim.getCastleX(true);
      const castleTopY = sim.terrainY[clampCol(castleX)] - CASTLE_HEIGHT;
      const wind = sim.getBattleWind();
      while (sim.castleFireRainTick <= 0.0) {
        sim.castleFireRainTick += 0.085;
        const enemyHalfTargets = [];
        const anyTargets = [];
        for (let i = 0; i < TEAM_SIZE; i++) {
          const u = sim.rightTeam[i];
          if (!u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
          anyTargets.push(u);
          if (u.x >= 180.0) enemyHalfTargets.push(u);
        }
        const pool = enemyHalfTargets.length > 0 ? enemyHalfTargets : anyTargets;
        for (let k = 0; k < 3; k++) {
          const sx = castleX + (sim._randUnit() - 0.5) * 18.0;
          const sy = castleTopY - 4.0 - sim._randUnit() * 14.0;
          let tx;
          if (pool.length > 0 && sim._randUnit() < 0.6) {
            const target = pool[Math.floor(sim._randUnit() * pool.length)];
            tx = Math.max(195.0, Math.min(362.0, target.x + (sim._randUnit() - 0.5) * 34.0));
          } else {
            tx = 215.0 + sim._randUnit() * 147.0;
          }
          const ty = sim.terrainY[clampCol(tx)] - 10.0;
          const dx = tx - sx;
          const time = Math.max(
            0.9,
            Math.min(2.2, Math.abs(dx) / 170.0 + 0.45 + (sim._randUnit() - 0.5) * 0.28)
          );
          const vx = (dx - 0.5 * wind * WIND_ACCELERATION * time * time) / time;
          const vy = (ty - sy - 0.5 * GRAVITY * time * time) / time;
          const damage = Math.max(1, Math.round(sim._scaledDamage(7)));
          sim._spawnArrow(true, ArrowKind.Fire, sx, sy, vx, vy, false, damage);
        }
        if (sim.sfxReleaseCd <= 0.0) {
          sim._emit('arrow_release', { side: 0, kind: ArrowKind.Fire, x: castleX, y: castleTopY });
          sim.sfxReleaseCd = 0.14;
        }
      }
    }
  }
  if (sim.sfxReleaseCd > 0.0) sim.sfxReleaseCd = Math.max(0.0, sim.sfxReleaseCd - dt);
  if (sim.sfxDrawCd > 0.0) sim.sfxDrawCd = Math.max(0.0, sim.sfxDrawCd - dt);
  if (sim.sfxHitCd > 0.0) sim.sfxHitCd = Math.max(0.0, sim.sfxHitCd - dt);
  if (sim.sfxHoofCd > 0.0) sim.sfxHoofCd = Math.max(0.0, sim.sfxHoofCd - dt);
  if (sim.sfxChargeShoutCd > 0.0) sim.sfxChargeShoutCd = Math.max(0.0, sim.sfxChargeShoutCd - dt);

  for (let i = 0; i < MAX_STUCK_ARROWS; i++) {
    const sa = sim.stuckArrows[i];
    if (!sa.active) continue;
    sa.ttl -= dt;
    if (sa.ttl <= 0.0) sa.active = false;
  }
  for (let c = 0; c < sim.covers.length; c++) {
    const cov = sim.covers[c];
    if (cov.isEarthWall && cov.hp > 0) {
      if (cov.riseTimer > 0) cov.riseTimer = Math.max(0, cov.riseTimer - dt);
      if (cov.ttl >= 0) {
        cov.ttl = Math.max(0, cov.ttl - dt);
        if (cov.ttl === 0) cov.hp = 0;
      }
    }
  }
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const pt = sim.particles[i];
    if (!pt.active) continue;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 170.0 * dt;
    pt.ttl -= dt;
    if (pt.ttl <= 0.0) pt.active = false;
  }
  for (let i = 0; i < MAX_POPUPS; i++) {
    const pp = sim.popups[i];
    if (!pp.active) continue;
    pp.y -= 18.0 * dt;
    pp.timer -= dt;
    if (pp.timer <= 0.0) pp.active = false;
  }
  const bw = sim.getBattleWind();
  for (let i = 0; i < WIND_STREAK_COUNT; i++) {
    const st = sim.streaks[i];
    st.x += bw * 30.0 * dt;
    if (st.x < -20.0) st.x = GAME_WIDTH + 10.0;
    if (st.x > GAME_WIDTH + 20.0) st.x = -10.0;
  }
}

export function cycleWeather(sim, targetWeather = null) {
  const next = targetWeather === null
    ? WEATHER_KINDS[(WEATHER_KINDS.indexOf(sim.weather) + 1) % WEATHER_KINDS.length]
    : migrateWeatherKind(targetWeather);
  if (!WEATHER_KINDS.includes(next)) return;
  const prevWeather = sim.weather;
  if (prevWeather === WeatherKind.Earthquake && next !== WeatherKind.Earthquake) {
    sim._stopEarthquake();
  }
  sim.weather = next;
  sim.weatherTimer = 14.0 + sim._randUnit() * 6.0;
  if (next === WeatherKind.Earthquake) {
    sim.terrainShift = null;
  }
  if (sim.sandboxConfig && sim.sandboxConfig.weather >= 0) sim.sandboxConfig.weather = sim.weather;
  if (sim.weather === WeatherKind.Storm) {
    sim.lightningCooldown = Math.min(sim.lightningCooldown, 0.8);
  } else if (sim.weather === WeatherKind.MeteorShower) {
    sim.meteorCooldown = Math.min(sim.meteorCooldown, 0.4);
  } else if (sim.weather === WeatherKind.Tornado) {
    sim.tornadoCooldown = Math.min(sim.tornadoCooldown, 0.5);
  }
  sim._announceWeather(sim.weather);
}

export function announceWeather(sim, weather) {
  if (weather === WeatherKind.Clear) sim._showBanner('拨云见日 · 天气转晴', 1.0);
  else if (weather === WeatherKind.Rain) sim._showBanner('风雨大作', 1.0);
  else if (weather === WeatherKind.Storm) sim._showBanner('雷暴来袭！落雷会连锁触电', 1.2);
  else if (weather === WeatherKind.MeteorShower) sim._showBanner('陨石雨降临! 随机爆炸', 1.3);
  else if (weather === WeatherKind.Snow) sim._showBanner('大雪纷飞! 双方攻速降低', 1.2);
  else if (weather === WeatherKind.Tornado) sim._showBanner('龙卷风来袭！小心被卷上天空', 1.3);
  else if (weather === WeatherKind.Dragon) sim._showBanner('巨龙来袭！巨龙已加入战场', 1.6);
  else if (weather === WeatherKind.Earthquake) sim._showBanner('地动山摇！地形持续随机升降', 1.4);
  sim._emit('weather_change', { weather });
  if (weather === WeatherKind.Rain || weather === WeatherKind.Storm) {
    sim._emit('rain', {});
  }
  if (weather === WeatherKind.Dragon && !sim.dragon.alive && (sim.bossSpawnCount ?? 0) < 2) {
    const hp = 6000; // boss 血量 6000（巨龙来袭天气入场同值）
    sim.bossSpawnCount = (sim.bossSpawnCount ?? 0) + 1;
    sim.dragon = createDragonState(hp, true);
    sim._addPopup(sim.dragon.x, sim.dragon.y - 14, '巨龙降临');
    sim._emit('explosion', { x: sim.dragon.x, y: sim.dragon.y, dragonBoss: true });
  }
}

export function pickRandomWeather(sim, currentWeather = -1) {
  const candidates = WEATHER_KINDS.filter(weather =>
    weather !== WeatherKind.Clear &&
    weather !== currentWeather &&
    !(weather === WeatherKind.Dragon && (sim.dragon.alive || (sim.bossSpawnCount ?? 0) >= 2)));
  return candidates.length > 0 ? candidates[sim._nextRand() % candidates.length] : WeatherKind.Clear;
}

export function canWeatherLightningHit(sim, unit) {
  return unit.alive && unit.garrisonSlot < 0 && !isOutsideField(unit) && sim._airExposed(unit);
}

export function shockWeatherUnit(sim, unit, damage) {
  const dealt = Math.min(damage, unit.hp);
  unit.hp -= dealt;
  unit.hurtFlash = 0.25;
  sim._combatNumber(unit, dealt, 'magic');
  if (unit.hp === 0) {
    sim._loseUnit(unit, false);
  } else {
    unit.paralyzeTimer = Math.max(unit.paralyzeTimer, 0.45);
  }
}

function updateMeteorShower(sim, dt) {
  if (sim.weather === WeatherKind.MeteorShower && sim.state === RunState.Fighting) {
    sim.meteorCooldown -= dt;
    if (sim.meteorCooldown <= 0.0) {
      sim.meteorCooldown = 1.0 + sim._randUnit() * 1.0;
      for (let i = 0; i < MAX_METEORS; i++) {
        const m = sim.meteors[i];
        if (!m.active) {
          const tx = 42.0 + sim._randUnit() * 316.0;
          const vx = (sim._randUnit() - 0.5) * 68.0;
          const vy = 145.0 + sim._randUnit() * 45.0;
          m.active = true;
          m.x = Math.max(20.0, Math.min(380.0, tx - vx * 1.1));
          m.y = TOP_Y - 12.0;
          m.vx = vx;
          m.vy = vy;
          m.radius = METEOR_EXPLOSION_RADIUS;
          m.owner = -1;
          m.burn = false;
          sim._emit('meteor_fall', { x: tx });
          break;
        }
      }
    }
  }

  for (let i = 0; i < MAX_METEORS; i++) {
    const m = sim.meteors[i];
    if (!m.active) continue;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const ix = clampCol(m.x);
    const groundY = sim.terrainY[ix];
    if (m.y < groundY) continue;

    m.active = false;
    sim._carveCrater(ix, groundY, 13);
    sim._spawnBlast(m.x, groundY - 3.0, m.radius);
    sim._addParticles(m.x, groundY, 14);
    sim._emit('explosion', {
      x: m.x,
      y: groundY,
      radius: m.radius,
      boulder: true,
      meteor: true,
    });

    const blastTeam = (team, teamSide) => {
      if (m.owner === teamSide) return;
      for (let j = 0; j < TEAM_SIZE; j++) {
        const u = team[j];
        if (!u.alive || u.garrisonSlot >= 0) continue;
        const dist = Math.abs(u.x - m.x);
        if (dist <= m.radius) {
          let dmg = Math.max(8, Math.round(METEOR_DAMAGE * (1.0 - 0.45 * (dist / m.radius))));
          if (u.protectionTimer > 0 && u.protectionHp > 0) {
            const absorbed = Math.min(u.protectionHp, dmg);
            u.protectionHp -= absorbed;
            dmg -= absorbed;
            sim._combatNumber(u, absorbed, 'shield');
          }
          if (dmg > 0) {
            const damage = Math.min(dmg, u.hp);
            u.hp -= damage;
            sim._combatNumber(u, damage, 'damage');
          }
          u.hurtFlash = 0.28;
          if (m.burn && u.hp > 0) {
            if (u.burnTicks === 0) u.burnTickTimer = 1.0;
            u.burnTicks = Math.max(u.burnTicks, 5);
          }
          const push = u.x >= m.x ? 1.0 : -1.0;
          const nextX = Math.max(42.0, Math.min(358.0, u.x + push * 6.0 * (1.0 - dist / (m.radius + 4.0))));
          if (u.role === Role.DragonRider || u.tornado.lift >= EARTH_WALL_HEIGHT) u.x = nextX;
          else sim._moveGroundUnit(u, nextX);
          if (u.hp === 0) {
            sim._loseUnit(u, false);
            sim._addPopup(u.x, u.groundY - 24.0, '陨石!');
          }
        }
      }
    };
    blastTeam(sim.leftTeam, 0);
    blastTeam(sim.rightTeam, 1);

    const blastCat = (cat) => {
      if (!cat || !cat.alive || m.owner === (cat === sim.leftCatapult ? 0 : 1)) return;
      const dist = Math.abs(cat.x - m.x);
      if (dist <= m.radius) {
        const dmg = Math.max(4, Math.round(METEOR_DAMAGE * 0.5));
        sim._damageObject(cat, dmg, null, cat.x, cat.groundY - 10);
        cat.hurtFlash = 0.28;
        if (cat.hp === 0) cat.alive = false;
      }
    };
    blastCat(sim.leftCatapult);
    blastCat(sim.rightCatapult);
  }
}

function updateTornadoes(sim, dt) {
  if (sim.weather === WeatherKind.Tornado && sim.state === RunState.Fighting) {
    sim.tornadoCooldown -= dt;
    if (sim.tornadoCooldown <= 0.0) {
      sim.tornadoCooldown = 3.0 + sim._randUnit() * 2.2;
      const naturalCount = sim.tornadoes.filter(vortex => vortex.active && !vortex.summoned).length;
      const freeSlot = sim.tornadoes.find(vortex => !vortex.active);
      if (naturalCount < 2 && freeSlot) {
        const life = 6.5 + sim._randUnit() * 3.5;
        const x = 60.0 + sim._randUnit() * 280.0;
        const vx = (sim._randUnit() < 0.5 ? -1.0 : 1.0) * (18.0 + sim._randUnit() * 18.0);
        sim._spawnTornado(freeSlot, x, vx, life);
      }
    }
  }

  for (let i = 0; i < MAX_TORNADOES; i++) {
    const t = sim.tornadoes[i];
    if (!t.active) continue;
    t.life -= dt * (t.summoned || sim.weather === WeatherKind.Tornado ? 1.0 : 2.5);
    if (t.life <= 0.0) {
      t.active = false;
      continue;
    }
    const previousX = t.x;
    t.x += t.vx * dt;
    if (t.x < 42.0) {
      t.x = 42.0;
      t.vx = Math.abs(t.vx);
    } else if (t.x > 358.0) {
      t.x = 358.0;
      t.vx = -Math.abs(t.vx);
    }
    t.phase += dt * 8.0;
    t.dmgTimer -= dt;
    if (sim.state !== RunState.Fighting) continue;
    const damageTick = t.dmgTimer <= 0;
    if (damageTick) t.dmgTimer = TORNADO_DPS_TICK;
    const sweptLeft = Math.min(previousX, t.x) - t.radius;
    const sweptRight = Math.max(previousX, t.x) + t.radius;
    for (const team of [sim.leftTeam, sim.rightTeam]) {
      for (const u of team) {
        if (!u.alive || u.garrisonSlot >= 0) continue;
        const flight = u.tornado;
        if (flight.lift === 0 && u.x >= sweptLeft && u.x <= sweptRight) {
          flight.slot = i;
          flight.carry = TORNADO_CARRY_TIME;
          flight.lift = 0.01;
          u.drawing = false;
          u.chargeDistance = 0;
          u.knockbackTimer = 0;
          u.blastLiftTimer = 0;
          u.thrownToCastle = false;
          sim._emit('tornado_lift', { x: u.x, y: u.groundY });
        }
        if (!damageTick || flight.slot !== i || flight.carry > TORNADO_CARRY_TIME - 0.35) continue;
        const absorbed = u.protectionTimer > 0 ? Math.min(u.protectionHp, TORNADO_TICK_DAMAGE) : 0;
        u.protectionHp -= absorbed;
        sim._combatNumber(u, absorbed, 'shield');
        const damage = Math.min(u.hp, TORNADO_TICK_DAMAGE - absorbed);
        u.hp -= damage;
        sim._combatNumber(u, damage, 'damage');
        u.hurtFlash = 0.18;
        if (u.hp === 0) sim._loseUnit(u, false);
      }
    }
  }
}

export function updateWeather(sim, dt) {
  sim.weatherTimer -= dt;
  if (sim.weatherTimer <= 0.0 && !(sim.sandboxConfig && sim.sandboxConfig.weather >= 0)) {
    const prevWeather = sim.weather;
    if (prevWeather !== WeatherKind.Clear) {
      // Return to Clear weather for 8 seconds between every random weather event.
      sim._lastSpecialWeather = prevWeather;
      if (prevWeather === WeatherKind.Earthquake) sim._stopEarthquake();
      sim.weather = WeatherKind.Clear;
      sim.weatherTimer = 8.0;
    } else {
      sim.weather = sim._pickRandomWeather(sim._lastSpecialWeather ?? -1);
      sim.weatherTimer = 14.0 + sim._randUnit() * 6.0;
    }
    if (sim.weather !== prevWeather) {
      sim._announceWeather(sim.weather);
      onWeatherChanged(sim, sim.weather, false, -1);
    }
  }
  sim._updateTerrainShift(dt);

  if (sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm) {
    const fallSpd = sim.weather === WeatherKind.Storm ? 210.0 : 155.0;
    const bw = sim.getBattleWind();
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rd = sim.rain[i];
      rd.x += bw * 26.0 * dt;
      rd.y += fallSpd * dt;
      if (rd.y > BOTTOM_Y) {
        rd.y = TOP_Y + 2;
        rd.x = sim._randUnit() * 400.0;
      }
      if (rd.x < 0.0) rd.x += 400.0;
      if (rd.x >= 400.0) rd.x -= 400.0;
    }
  }

  if (sim.lightningTimer > 0.0) {
    sim.lightningTimer = Math.max(0.0, sim.lightningTimer - dt);
  }
  if (sim.weather === WeatherKind.Storm && sim.state === RunState.Fighting) {
    sim.lightningCooldown -= dt;
    if (sim.lightningCooldown <= 0.0) {
      sim.lightningCooldown = 2.6 + sim._randUnit() * 2.2;
      sim.lightningX = 36.0 + sim._randUnit() * 328.0;
      sim.lightningTimer = 0.25;
      const ix = clampCol(sim.lightningX);
      const iy = sim.terrainY[ix];
      sim._carveCrater(ix, iy, 10);
      sim._addParticles(sim.lightningX, iy, 10);
      sim._emit('lightning', { x: sim.lightningX, y: iy });

      const struck = new Set();
      let origin = null;
      let closest = Infinity;
      for (const team of [sim.leftTeam, sim.rightTeam]) {
        for (const unit of team) {
          const distance = Math.abs(unit.x - sim.lightningX);
          if (distance > 16.0 || !sim._canWeatherLightningHit(unit)) continue;
          struck.add(unit);
          if (distance < closest) {
            origin = unit;
            closest = distance;
          }
          sim._shockWeatherUnit(unit, 22);
        }
      }
      if (origin) triggerChainLightning(sim, null, origin, 22, struck);
    }
  }

  updateMeteorShower(sim, dt);
  updateTornadoes(sim, dt);
}

export function updateTornadoFlights(sim, dt) {
  for (const team of [sim.leftTeam, sim.rightTeam]) {
    for (const unit of team) {
      const flight = unit.tornado;
      if (!unit.alive || flight.lift <= 0) continue;
      if (flight.standThrow.active) {
        sim._updateStandThrow(unit, dt);
        continue;
      }
      if (flight.dropSpeed > 0) {
        const riderGrab = flight.dragonCarrier > 0;
        if (flight.dragonHeld && sim.state === RunState.Fighting) {
          const opponents = unit.leftSide ? sim.rightTeam : sim.leftTeam;
          const holding = riderGrab && opponents.some(rider => rider.alive && rider.spawnSerial === flight.dragonCarrier &&
            rider.flightPhase === FlightPhase.GrabCarry && rider.riderGrabSerial === unit.spawnSerial &&
            rider.freezeTimer <= 0 && rider.tornado.lift === 0);
          if (holding) continue;
        }
        flight.dragonHeld = false;
        flight.lift = Math.max(0, flight.lift - (flight.dropSpeed + 0.5 * GRAVITY * dt) * dt);
        flight.dropSpeed += GRAVITY * dt;
        if (flight.lift === 0) {
          flight.dropSpeed = 0;
          flight.dragonCarrier = 0;
          if (isOutsideField(unit)) {
            sim._leaveField(unit);
            continue;
          }
          sim._landThrownUnit(unit, riderGrab ? 16 : 22, riderGrab);
          unit.laneOffset += flight.drift;
          flight.drift = 0;
        }
        continue;
      }
      if (flight.bossSwoop > 0) {
        // boss 俯冲卷起：真实重力抛物线 + 轻度螺旋掀飞，落地触发摔落反馈
        flight.lift += (flight.swoopUpSpeed - 0.5 * GRAVITY * dt) * dt;
        flight.swoopUpSpeed -= GRAVITY * dt;
        if (flight.swoopUpSpeed > 18) {
          const rot = 1.6 * dt;
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);
          const nvx = flight.swoopVx * cosR - flight.swoopVz * sinR;
          const nvz = flight.swoopVx * sinR + flight.swoopVz * cosR;
          flight.swoopVx = nvx;
          flight.swoopVz = nvz;
        }
        const drag = Math.exp(-1.15 * dt);
        unit.x = Math.max(24, Math.min(376, unit.x + flight.swoopVx * dt));
        flight.drift = Math.max(-16 - unit.laneOffset, Math.min(16 - unit.laneOffset, flight.drift + flight.swoopVz * dt));
        flight.swoopVx *= drag;
        flight.swoopVz *= drag;
        if (flight.lift <= 0) {
          flight.lift = 0;
          flight.bossSwoop = 0;
          flight.swoopUpSpeed = 0;
          flight.swoopVx = 0;
          flight.swoopVz = 0;
          flight.swoopSpin = 0;
          sim._landThrownUnit(unit, 6, false, true);
          unit.laneOffset = Math.max(-16, Math.min(16, unit.laneOffset + flight.drift));
          flight.drift = 0;
        }
        unit.groundY = sim._unitGroundY(unit);
        unit.vx = 0;
        continue;
      }
      const vortex = sim.tornadoes[flight.slot];
      if (vortex?.active && sim.state === RunState.Fighting && flight.carry > 0) {
        flight.carry -= dt;
        const maxLift = unit.role === Role.DragonRider ? 52 : 120;
        flight.lift = Math.min(maxLift, flight.lift + 110 * dt);
        const angle = vortex.phase * 0.66 + unit.spawnSerial * 2.4;
        const radius = 9 + flight.lift * 0.09;
        const blend = Math.min(1, dt * 6);
        const orbitX = Math.max(22, Math.min(378, vortex.x + Math.cos(angle) * radius));
        unit.x += (orbitX - unit.x) * blend;
        flight.drift += (Math.sin(angle) * radius * 0.48 - flight.drift) * blend;
      } else {
        if (flight.slot >= 0 && flight.lift >= 42 && sim.state === RunState.Fighting && sim._tryThrowToStands(unit)) continue;
        if (flight.slot >= 0 && unit.role === Role.DragonRider) {
          flight.lift += Math.max(0, unit.groundY - unit.flightY);
          unit.flightY = unit.groundY;
        }
        flight.slot = -1;
        flight.lift = Math.max(0, flight.lift - (flight.fallSpeed + 0.5 * GRAVITY * dt) * dt);
        flight.fallSpeed += GRAVITY * dt;
        if (flight.lift === 0) {
          flight.fallSpeed = 0;
          if (isOutsideField(unit)) {
            sim._leaveField(unit);
            continue;
          }
          unit.laneOffset += flight.drift;
          flight.drift = 0;
          unit.deployDust = 0.2;
        }
      }
      unit.groundY = sim._unitGroundY(unit);
      unit.vx = 0;
    }
  }
}

export function setCrowdStonesEnabled(sim, enabled) {
  sim.crowdStonesEnabled = Boolean(enabled);
  if (!sim.crowdStonesEnabled) {
    for (const stone of sim.crowdStones) {
      stone.active = false;
      stone.restTime = 0.0;
      stone.releasePoint = null;
    }
    sim.crowdStoneTimer = 0.2;
  }
}

export function updateCrowdStones(sim, dt) {
  if (!sim.crowdStonesEnabled) return;
  sim.crowdStoneTimer -= dt;
  if (sim.crowdStoneTimer <= 0.0) {
    sim.crowdStoneTimer += 0.34 + sim._randUnit() * 0.12;
    const slot = sim.crowdStones.find((s) => !s.active && s.restTime <= 0.0);
    if (slot) {
      const fromLeftStand = sim._randUnit() < 0.5;
      const fromFrontStand = sim.crowdThrowsFromFront;
      sim.crowdThrowsFromFront = !fromFrontStand;
      const seat = sim._randUnit();
      const side = fromLeftStand ? -1 : 1;
      const standX = fromFrontStand ? FRONT_STANDS.x + (seat - 0.5) * 7.75 : 7.5 + seat * 27.5;
      const startX = worldToGameX(side * standX);
      const startIx = Math.round(startX);
      const centerOffset = (sim._randUnit() + sim._randUnit() - 1.0) * 22.0;
      const targetX = GAME_WIDTH * 0.5 + centerOffset;
      const targetIx = Math.round(targetX);

      slot.active = true;
      slot.startX = startX;
      slot.startY = fromFrontStand ? STAND_GAME_Y - 8.0 : (sim.terrainY[startIx] ?? 200.0) - 18.0;
      const row = sim._randUnit();
      slot.startZ = fromFrontStand ? FRONT_STANDS.z + row * 1.8 : -28.4 - row * 3.9;
      slot.targetX = targetX;
      slot.targetY = sim.terrainY[targetIx] ?? 200.0;
      slot.releasePoint = null;
      slot.tint = null;
      slot.t = 0.0;
      slot.duration = 3.2 + sim._randUnit() * 0.6;
      slot.peak = 52.0 + sim._randUnit() * 12.0;
    }
  }

  for (const stone of sim.crowdStones) {
    if (!stone.active) {
      stone.restTime = Math.max(0, stone.restTime - dt);
      continue;
    }
    stone.t = Math.min(1, stone.t + dt / stone.duration);
    if (stone.t < 1) continue;
    stone.active = false;

    // A pebble can hit one unit at its landing point, with no splash damage.
    let victim = null;
    let closest = 1;
    for (const team of [sim.leftTeam, sim.rightTeam]) {
      for (const unit of team) {
        if (!unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider || unit.tornado.lift > 4) continue;
        const dx = (unit.x - stone.targetX) / 5;
        const dz = (unit.laneOffset + unit.tornado.drift) / 4;
        const distance = dx * dx + dz * dz;
        if (distance >= closest) continue;
        closest = distance;
        victim = unit;
      }
    }
    if (victim) {
      sim._damageUnit(victim, 5, stone.startX < GAME_WIDTH * 0.5, false, false, false, false);
    } else {
      stone.restTime = 0.65;
    }
  }
}
