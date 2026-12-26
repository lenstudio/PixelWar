import {
  GAME_WIDTH,
  TOP_Y,
  TEAM_SIZE,
  MAX_METEORS,
  METEOR_EXPLOSION_RADIUS,
  CASTLE_GUARD_COUNT,
  WALL_ARCHER_DAMAGE,
  THUNDER_RANGE,
  THUNDER_RADIUS,
  THUNDER_DAMAGE,
  THUNDER_MAX_TARGETS,
  Role,
  ROLE_COUNT,
  Posture,
  RunState,
  ArrowKind,
  WeatherKind,
  Strategy,
  STRATEGY_COUNT,
  STRATEGY_META,
} from '../constants.js';
import {
  SHIELD_SOURCE,
  onStrategyCast,
  getPreferredStrategies,
  getShieldValueMult,
  onThunderBoltHits,
} from '../commander-runtime.js';
import {
  BASE_DAMAGE,
  DOCTRINE_PREFERENCE,
  FIRE_WALL_RADIUS,
  FIRE_WALL_TICK_DAMAGE,
  PREFERRED_STRATEGIES,
  STRATEGY_COST,
  STRATEGY_DURATION,
  clampCol,
} from './state.js';

export function getStrategyStatus(sim, side, strategyId) {
  if ((side !== 0 && side !== 1) || !Number.isInteger(strategyId) || strategyId < 0 || strategyId >= STRATEGY_COUNT) {
    return { canCast: false, cooldown: 0, active: false, reason: '无效战术' };
  }
  const cooldown = sim.strategyCooldown[side];
  const active = sim.isStrategyActive(side, strategyId);
  const activeCount = sim.strategyTimer[side].filter((time) => time > 0).length;
  let reason = '';
  if (sim.paused || sim.state !== RunState.Fighting || sim.castleHp[side] <= 0) reason = '当前无法释放';
  else if (active) reason = '生效中';
  else if (cooldown > 0) reason = `冷却 ${cooldown.toFixed(1)}s`;
  else if (activeCount >= 2) reason = '战术已满';
  else if (strategyId === Strategy.SummonTroll && sim.battleTime < 180.0) reason = '开局 3 分钟后才能召唤巨魔';
  else if (strategyId === Strategy.SummonTroll && !sim._trollSlot(side)) reason = '没有空余出战位置';
  else if (strategyId === Strategy.Repair && sim.castleHp[side] >= sim.castleMaxHp[side]) reason = '城堡完好无损';
  else if (strategyId === Strategy.Repair && (side === 0 ? sim.leftTeam : sim.rightTeam).some((u) => u.alive && u.isCraftsman)) reason = '工匠已在场';
  else if (strategyId === Strategy.Repair && !sim._trollSlot(side)) reason = '没有空余出战位置';
  else if (strategyId === Strategy.RainDance && sim.weather === WeatherKind.Rain) reason = '已经在下雨了';
  else if (strategyId === Strategy.EarthShift && sim.terrainTween) reason = '大地正在变动';
  else if (strategyId === Strategy.SkyPunish && sim.skyStrikes[side].length > 0) reason = '陨石尚在降落';
  else if (strategyId === Strategy.Ambush && !sim._ambushSlots(side)) reason = '出战位置不足（需3个）';
  else if (sim.strategyPoints[side] < STRATEGY_COST[strategyId]) reason = `需要 ${STRATEGY_COST[strategyId]} 战术点`;
  return { canCast: !reason, cooldown, active, reason };
}

export function addStrategyPoints(sim, side, points) {
  sim.strategyPoints[side] = Math.min(100.0, sim.strategyPoints[side] + points);
}

export function activateStrategy(sim, side, strategy, isCopied = false) {
  const index = strategy;
  if (!sim.getStrategyStatus(side, index).canCast) return false;
  if (strategy === Strategy.SummonTroll && !sim._summonTroll(side)) return false;
  if (strategy === Strategy.Repair && !sim._summonCraftsman(side)) return false;
  if (strategy === Strategy.Ambush && !sim._summonAmbush(side)) return false;

  if (strategy === Strategy.RainDance) sim._castRainDance(side);
  if (strategy === Strategy.FireWall) {
    sim.fireWallTimer[side] = STRATEGY_DURATION[index];
    sim.fireWallTick[side] = 0.0;
  }

  if (strategy === Strategy.EarthShift) castEarthShift(sim, side);
  if (strategy === Strategy.SkyPunish) castSkyPunish(sim, side);

  sim.strategyPoints[side] -= STRATEGY_COST[index];
  sim.strategyTimer[side][index] = STRATEGY_DURATION[index];
  sim.strategyLastUsed[side][index] = sim.battleTime;
  sim.strategyCooldown[side] = 5.0;
  sim.roundStats[side].strategies++;
  if (strategy === Strategy.Recover) sim.recoveryTick[side] = 1.0;
  if (strategy === Strategy.ArrowRain) {
    sim.arrowRainPulse[side].delay = 0.0;
    sim.arrowRainPulse[side].remaining = 3;
  }
  if (strategy === Strategy.Thunder) {
    sim.thunderPulse[side].delay = 0.0;
    sim.thunderPulse[side].remaining = 3;
  }
  if (strategy === Strategy.MagicShield) {
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && team[i].protectionTimer > 0.0 && team[i].protectionHp > 0) {
        const cap = Math.round(50 * getShieldValueMult(sim, team[i]));
        team[i].protectionHp = Math.min(cap, Math.round(team[i].protectionHp * 2));
        if (!team[i].shieldSource) team[i].shieldSource = SHIELD_SOURCE.Mage;
      }
    }
  }
  if (strategy === Strategy.SummonTroll) {
    const sx = side === 0 ? 74.0 : GAME_WIDTH - 74.0;
    const sy = sim.terrainY[clampCol(sx)] - 10.0;
    sim._emit('charge_shout', { side, mass: true, x: sx, y: sy });
    sim._emit('explosion', { x: sx, y: sy, radius: 18 });
    sim.sfxChargeShoutCd = Math.max(sim.sfxChargeShoutCd, 2.2);
  }
  const meta = STRATEGY_META[index];
  sim._emit('strategy', {
    side,
    strategyId: index,
    key: meta.key,
    nameZh: meta.nameZh,
    nameEn: meta.nameEn,
  });
  if (strategy === Strategy.AllAttack || strategy === Strategy.IronCavalry) {
    sim._emit('charge_shout', { side, mass: true });
    sim.sfxChargeShoutCd = Math.max(sim.sfxChargeShoutCd, 2.2);
  }
  onStrategyCast(sim, side, strategy, isCopied);
  return true;
}

export function trollSlot(sim, side) {
  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE; i++) {
    if (!team[i].alive) return team[i];
  }
  return null;
}

export function summonTroll(sim, side) {
  const isLeft = side === 0;
  const slot = sim._trollSlot(side);
  if (!slot) return false;
  const spawnX = isLeft ? 74.0 : GAME_WIDTH - 74.0;
  sim._initializeUnit(slot, Role.Shield, isLeft, spawnX, { applyRoleMastery: false });
  slot.isTroll = true;
  const trollHp = sim._unitMaxHp(450, side);
  slot.hp = trollHp;
  slot.maxHp = trollHp;
  slot.laneOffset = 0;
  slot.deployDust = 0.85;
  slot.reloadTimer = 0.4;
  slot.trollRockCooldown = 0.8;
  slot.trollGrabCooldown = 1.2;
  slot.trollRegenTimer = 1.0;
  sim._applyTrollReworkHp(slot);
  sim._addPopup(slot.x, slot.groundY - 40.0, '巨魔降临');
  return true;
}

export function summonCraftsman(sim, side) {
  const isLeft = side === 0;
  const slot = sim._trollSlot(side);
  if (!slot) return false;
  const spawnX = sim.getCastleX(isLeft) + (isLeft ? 14.0 : -14.0);
  sim._initializeUnit(slot, Role.Infantry, isLeft, spawnX, { applyRoleMastery: false });
  slot.isCraftsman = true;
  const hp = 220;
  slot.hp = hp;
  slot.maxHp = hp;
  slot.laneOffset = 0;
  slot.repairDone = 0.0;
  slot.repairInterrupt = 0.0;
  slot.repairPopupCd = 0.0;
  slot.deployDust = 0.6;
  slot.reloadTimer = 1e9;
  sim._addPopup(slot.x, slot.groundY - 34.0, '工匠出动');
  sim._addParticles(slot.x, slot.groundY - 8.0, 6);
  return true;
}

// 祈雨：切换为雨天并浇灭全场灼烧
export function castRainDance(sim, side) {
  sim.cycleWeather(WeatherKind.Rain);
  for (const team of [sim.leftTeam, sim.rightTeam]) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      team[i].burnTicks = 0;
      team[i].burnTickTimer = 0.0;
    }
  }
  for (const z of sim.dragonFires) {
    if (z.active && (z.element || 'fire') === 'fire') z.timer = Math.min(z.timer, 0.35);
  }
  const cx = sim.getCastleX(side === 0);
  sim._addPopup(cx, sim.terrainY[clampCol(cx)] - 60.0, '祈雨');
  sim._emit('rain', {});
}

// 火墙：中场区域，每 0.5s 对敌地面单位造成伤害并灼烧
export function updateFireWall(sim, side, dt) {
  if (sim.fireWallTimer[side] <= 0.0) return;
  sim.fireWallTimer[side] = Math.max(0.0, sim.fireWallTimer[side] - dt);
  sim.fireWallTick[side] -= dt;
  if (sim.fireWallTick[side] > 0.0) return;
  sim.fireWallTick[side] = 0.5;
  const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
  const cx = GAME_WIDTH / 2;
  let hit = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider || Math.abs(e.x - cx) > FIRE_WALL_RADIUS) continue;
    sim._damageUnit(e, FIRE_WALL_TICK_DAMAGE, side === 0, true, false, false, true, null);
    if (e.alive) {
      if (e.burnTicks === 0) e.burnTickTimer = 1.0;
      e.burnTicks = Math.max(e.burnTicks, 2);
    }
    hit++;
  }
  const y = sim.terrainY[clampCol(cx)] - 4.0;
  sim._emit('commander_skill', { side, commanderId: 'strategy', skillName: '火墙', x: cx, y, radius: FIRE_WALL_RADIUS, kind: 'fire_wall' });
  if (hit > 0) sim._addPopup(cx, y - 18.0, '灼烧');
}

// 地动：己方阵地抬升，中场塌陷成深谷，敌方阵地下沉
export function castEarthShift(sim, side) {
  const smooth = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const to = new Int16Array(GAME_WIDTH);
  for (let x = 0; x < GAME_WIDTH; x++) {
    const d = (side === 0 ? x : GAME_WIDTH - 1 - x) / (GAME_WIDTH - 1);
    const y = 158 + 100 * smooth(0.34, 0.60, d) + 34 * Math.exp(-(((d - 0.55) / 0.07) ** 2));
    to[x] = Math.max(150, Math.min(272, Math.round(y)));
  }
  sim._smoothTerrain(to);
  const pad = 44;
  to.fill(to[pad], 0, pad);
  to.fill(to[GAME_WIDTH - 1 - pad], GAME_WIDTH - pad);
  sim.terrainTween = { from: Int16Array.from(sim.terrainY), to, t: 0, dur: 1.6 };
  sim.shakeFrames = Math.max(sim.shakeFrames, 8);
  sim._showBanner('地动！己方占据高地，中场塌陷', 1.6);
  sim._emit('earthquake', { phase: 'start' });
}

export function updateEarthShift(sim, dt) {
  const q = sim.terrainTween;
  if (!q) return;
  q.t = Math.min(q.dur, q.t + dt);
  const u = q.t / q.dur;
  const k = u * u * (3 - 2 * u);
  for (let x = 0; x < GAME_WIDTH; x++) {
    const y = Math.round(q.from[x] + (q.to[x] - q.from[x]) * k);
    sim.terrainY[x] = y;
    sim.terrainBaseline[x] = y;
  }
  sim._syncGroundHeights();
  sim.terrainVersion++;
  if ((sim.animTick % 10) === 0) sim.shakeFrames = Math.max(sim.shakeFrames, 2);
  if (q.t >= q.dur) {
    sim.terrainTween = null;
    sim._emit('earthquake', { phase: 'end' });
  }
}

// 天罚：6 颗陨石陆续砸向敌阵，附带 5 秒燃烧
export function castSkyPunish(sim, side) {
  for (let k = 0; k < 6; k++) sim.skyStrikes[side].push({ delay: 0.3 + k * 0.45 });
  sim._showBanner('天罚降临！', 1.4);
}

export function updateSkyStrikes(sim, side, dt) {
  const queue = sim.skyStrikes[side];
  if (!queue.length) return;
  const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
  for (let i = 0; i < queue.length; i++) queue[i].delay -= dt;
  while (queue.length && queue[0].delay <= 0) {
    const m = sim.meteors.find((c) => !c.active);
    if (!m) break;
    queue.shift();
    const foes = enemy.filter((e) => e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider);
    let tx;
    if (foes.length && sim._randUnit() < 0.75) tx = foes[sim._nextRand() % foes.length].x + (sim._randUnit() - 0.5) * 20;
    else tx = side === 0 ? 200 + sim._randUnit() * 160 : 40 + sim._randUnit() * 160;
    tx = Math.max(30, Math.min(370, tx));
    const vx = (sim._randUnit() - 0.5) * 30;
    const vy = 170 + sim._randUnit() * 30;
    const y0 = TOP_Y - 12.0;
    const t = (sim.terrainY[clampCol(tx)] - y0) / vy;
    Object.assign(m, {
      active: true, x: tx - vx * t, y: y0, vx, vy,
      radius: METEOR_EXPLOSION_RADIUS, owner: side, burn: true,
    });
    sim._emit('meteor_fall', { x: tx, side });
  }
}

export function ambushSlots(sim, side) {
  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  const slots = [];
  for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE && slots.length < 3; i++) {
    if (!team[i].alive) slots.push(team[i]);
  }
  return slots.length === 3 ? slots : null;
}

// 伏兵：敌方阵后杀出 3 名不占人口的轻骑，15 秒后撤离
export function summonAmbush(sim, side) {
  const isLeft = side === 0;
  const slots = sim._ambushSlots(side);
  if (!slots) return false;
  const spawnX = isLeft ? 262.0 : GAME_WIDTH - 262.0;
  const lanes = [-14.0, 0.0, 14.0];
  for (let k = 0; k < 3; k++) {
    const slot = slots[k];
    sim._initializeUnit(slot, Role.Cavalry, isLeft, spawnX, { applyRoleMastery: false });
    slot.isAmbush = true;
    slot.ambushTimer = 15.0;
    slot.laneOffset = lanes[k];
    slot.deployDust = 0.7;
    slot.reloadTimer = 0.3 + 0.1 * k;
    slot.chargeCooldown = 0.0;
  }
  sim._addPopup(spawnX, sim.terrainY[clampCol(spawnX)] - 14.0, '伏兵杀出！');
  sim._emit('charge_shout', { side, mass: true, x: spawnX });
  return true;
}

export function releaseArrowRain(sim, side) {
  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
  let shooters = 0;
  for (let i = 0; i < TEAM_SIZE && shooters < 4; i++) {
    const a = team[i];
    if (!a.alive || a.role !== Role.Bow || sim._unitPosture(a) === Posture.Retreat) {
      continue;
    }
    const target = sim._chooseTarget(a, enemy, false);
    if (
      !target ||
      Math.abs(target.x - a.x) > sim._attackRange(a, target.x >= a.x ? 1 : -1) ||
      (target.role !== Role.DragonRider && sim._closeBowThreat(a, enemy))
    ) {
      continue;
    }
    sim._computeShotFor(a, false);
    const angle = a.aimDeg * 0.01745329;
    const vx = a.facing * a.aimSpeed * Math.cos(angle);
    const vy = -a.aimSpeed * Math.sin(angle);
    const x = a.x + (a.aimingAir ? 0.0 : a.facing * 5.0);
    const y = a.groundY - 15.0;
    const base = a.garrisonSlot >= 0 ? WALL_ARCHER_DAMAGE : BASE_DAMAGE[Role.Bow];
    const kind = sim._resolveArrowKind(a, false);
    const innateFireBonus =
      kind === ArrowKind.Fire && !sim.isStrategyActive(side, Strategy.FireArrow) ? 1.25 : 1.0;
    const damage = Math.max(1, Math.round(sim._unitAttackDamage(a, base, false, target, { arrow: true }) * innateFireBonus));
    const ar1 = sim._spawnArrow(side === 0, kind, x, y, vx - 5.0, vy - 3.0, false, damage);
    if (ar1) ar1.shooterSerial = a.spawnSerial;
    const ar2 = sim._spawnArrow(side === 0, kind, x, y, vx + 5.0, vy + 3.0, false, damage);
    if (ar2) ar2.shooterSerial = a.spawnSerial;
    shooters++;
  }
  if (shooters > 0) {
    sim._emit('arrow_release', { side, volley: true, count: shooters * 2 });
  }
}

export function thunderTarget(sim, side) {
  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
  let best = null;
  let clusterSize = 0;
  let bestScore = 0;

  for (let i = 0; i < TEAM_SIZE; i++) {
    const target = enemy[i];
    if (!target.alive || target.garrisonSlot >= 0 || target.role === Role.DragonRider) continue;
    let inRange = false;
    for (let j = 0; j < TEAM_SIZE; j++) {
      if (team[j].alive && team[j].role === Role.Mage && sim._unitPosture(team[j]) !== Posture.Retreat &&
          Math.abs(team[j].x - target.x) <= THUNDER_RANGE) {
        inRange = true;
        break;
      }
    }
    if (!inRange) continue;
    let count = 0;
    let score = 0;
    for (let j = 0; j < TEAM_SIZE; j++) {
      if (
        !enemy[j].alive ||
        enemy[j].garrisonSlot >= 0 ||
        enemy[j].role === Role.DragonRider ||
        Math.abs(enemy[j].x - target.x) > THUNDER_RADIUS
      ) {
        continue;
      }
      count++;
      score += enemy[j].role === Role.Shield ? 1.6 : enemy[j].role === Role.Cavalry ? 0.4 : 1.0;
    }
    if (score > bestScore) {
      bestScore = score;
      best = target;
      clusterSize = count;
    }
  }
  return { target: best, clusterSize };
}

export function releaseThunder(sim, side) {
  const { target } = sim._thunderTarget(side);
  if (!target) return;
  const x = target.x;
  sim.thunderX[side] = x;
  sim.thunderFlash[side] = 0.35;
  const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
  const struck = new Uint8Array(TEAM_SIZE);
  const struckUnits = [];

  for (let hit = 0; hit < THUNDER_MAX_TARGETS; hit++) {
    let nearest = -1;
    let bestDistance = THUNDER_RADIUS + 0.01;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const a = enemy[i];
      if (struck[i] || !a.alive || a.garrisonSlot >= 0 || a.role === Role.DragonRider) continue;
      const distance = Math.abs(a.x - x);
      if (distance <= THUNDER_RADIUS && distance < bestDistance) {
        nearest = i;
        bestDistance = distance;
      }
    }
    if (nearest < 0) break;
    struck[nearest] = 1;
    const a = enemy[nearest];
    sim._damageUnit(a, THUNDER_DAMAGE, side === 0, true, false);
    if (a.alive) a.reloadTimer = Math.max(a.reloadTimer, 0.6);
    struckUnits.push(a);
  }
  onThunderBoltHits(sim, side, struckUnits, THUNDER_DAMAGE);
  const y = sim.terrainY[clampCol(x)] - 3.0;
  sim._spawnBlast(x, y, THUNDER_RADIUS);
  sim._emit('thunder', { side, x, y, radius: THUNDER_RADIUS });
}

export function updateStrategyPulses(sim, side, dt) {
  sim.thunderFlash[side] = Math.max(0.0, sim.thunderFlash[side] - dt);
  const strategies = [Strategy.ArrowRain, Strategy.Thunder];
  const pulses = [sim.arrowRainPulse[side], sim.thunderPulse[side]];
  for (let i = 0; i < 2; i++) {
    const pulse = pulses[i];
    if (!sim.isStrategyActive(side, strategies[i])) continue;
    pulse.delay -= Math.min(dt, sim.strategyTimer[side][strategies[i]]);
    while (pulse.remaining > 0 && pulse.delay <= 0.0) {
      pulse.remaining--;
      pulse.delay += 2.0;
      if (i === 0) sim._releaseArrowRain(side);
      else sim._releaseThunder(side);
    }
  }
}

export function updateStrategies(sim, dt) {
  updateEarthShift(sim, dt);
  for (let step = 0; step < 2; step++) {
    const side = (step + (sim.animTick & 1)) & 1;
    const enemySide = 1 - side;
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
    sim._addStrategyPoints(side, dt);
    sim._updateStrategyPulses(side, dt);
    sim._updateFireWall(side, dt);
    updateSkyStrikes(sim, side, dt);

    if (sim.isStrategyActive(side, Strategy.Recover)) {
      sim.recoveryTick[side] -= Math.min(dt, sim.strategyTimer[side][Strategy.Recover]);
      while (sim.recoveryTick[side] <= 0.0) {
        sim.recoveryTick[side] += 1.0;
        let healedAny = false;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const a = team[i];
          if (a.alive && a.garrisonSlot < 0 && a.hp < a.maxHp) {
            sim._healUnit(a, 2);
            a.healFlash = 0.45;
            healedAny = true;
          }
        }
        if (healedAny) {
          sim._emit('heal', { side, recover: true });
        }
      }
    }

    for (let i = 0; i < STRATEGY_COUNT; i++) {
      sim.strategyTimer[side][i] = Math.max(0.0, sim.strategyTimer[side][i] - dt);
    }
    sim.strategyCooldown[side] = Math.max(0.0, sim.strategyCooldown[side] - dt);
    sim.strategyThinkTimer[side] -= dt;

    if (!sim.autoStrategy[side]) continue;
    if (
      sim.strategyThinkTimer[side] > 0.0 ||
      sim.strategyCooldown[side] > 0.0 ||
      sim.strategyPoints[side] < 20.0
    ) {
      continue;
    }
    sim.strategyThinkTimer[side] = 0.75;

    const ally = Array(ROLE_COUNT).fill(0);
    const foe = Array(ROLE_COUNT).fill(0);
    let injured = 0;
    let nearby = 0;
    let mobile = 0;
    let active = 0;
    const home = sim.getCastleX(side === 0);
    let front = home;
    let distance = 400.0;

    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && team[i].garrisonSlot < 0) {
        ally[team[i].role]++;
        mobile++;
        if (team[i].hp * 4 < team[i].maxHp * 3) injured++;
        if (side === 0) front = Math.max(front, team[i].x);
        else front = Math.min(front, team[i].x);
      }
      if (enemy[i].alive && enemy[i].garrisonSlot < 0) {
        foe[enemy[i].role]++;
        if (Math.abs(enemy[i].x - home) <= 135.0) nearby++;
      }
    }
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (enemy[i].alive && enemy[i].garrisonSlot < 0) {
        distance = Math.min(distance, Math.abs(enemy[i].x - front));
      }
    }
    for (let i = 0; i < STRATEGY_COUNT; i++) {
      if (sim.strategyTimer[side][i] > 0.0) active++;
    }
    if (active >= 2) continue;

    const contact = distance < 120.0 || nearby > 0;
    const attack = sim.posture[side] === Posture.Attack;
    const shield = ally[0];
    const cav = ally[1];
    const bow = ally[2];
    const mage = ally[3];
    const dragonCount = ally[4];

    const score = new Float32Array(STRATEGY_COUNT);
    score[0] = contact && bow >= 2 ? 16 + 4 * bow + 7 * foe[4] : 0;
    score[1] = contact && bow >= 2 ? 15 + 4 * bow + 2 * foe[3] : 0;
    score[2] =
      contact && shield >= 2 && (foe[2] >= 2 || foe[1] >= 2)
        ? 24 + 2 * shield + 2 * foe[2] + foe[1]
        : 0;
    score[3] =
      attack && contact && cav >= 1 && (cav >= 2 || foe[0] >= 1)
        ? 25 + 7 * cav + 4 * foe[0]
        : 0;
    score[4] = mage >= 1 && injured >= 2 ? 17 + 4 * mage + 3 * injured : 0;
    score[5] =
      contact && mage >= 1
        ? 36 + 5 * mage + 4 * foe[4] + ((side === 0 ? sim.rightCatapult : sim.leftCatapult).alive ? 8 : 0)
        : 0;
    score[6] =
      attack && contact && dragonCount >= 1
        ? 44 + 11 * dragonCount + 2 * (foe[1] + foe[3])
        : 0;
    if (sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm) {
      score[6] *= sim.weather === WeatherKind.Storm ? 0.65 : 0.8;
    }
    score[7] =
      dragonCount >= 1 && (foe[4] >= 1 || contact) ? 44 + 8 * dragonCount + 8 * foe[4] : 0;
    score[8] =
      sim._trainingCount(side) >= 2 && mobile <= 10 && sim.reservePopulation[side] >= 8.0
        ? 30 + 2 * (10 - mobile)
        : 0;
    score[9] = nearby >= 2 ? 42 + 5 * nearby + (sim.castleMaxHp[side] - sim.castleHp[side]) * 0.08 : 0;
    score[10] = injured >= 3 ? 11 + 4 * injured : 0;
    score[11] = attack && contact && mobile >= 8 ? 24 + 2 * mobile : 0;

    const headwind = sim.wind * (side === 0 ? 1.0 : -1.0) < -0.1;
    score[12] =
      contact && (dragonCount >= 1 || foe[4] >= 1 || bow >= 3)
        ? 30 + 4 * dragonCount + 4 * foe[4] + 2 * bow + (headwind ? 8 : 0)
        : 0;

    let readyBows = 0;
    if (contact) {
      const targets = side === 0 ? sim.rightTeam : sim.leftTeam;
      for (let i = 0; i < TEAM_SIZE && readyBows < 4; i++) {
        const a = team[i];
        if (!a.alive || a.role !== Role.Bow || sim._unitPosture(a) === Posture.Retreat) {
          continue;
        }
        const target = sim._chooseTarget(a, targets, false);
        if (
          target &&
          Math.abs(target.x - a.x) <= sim._attackRange(a, target.x >= a.x ? 1 : -1) &&
          (target.role === Role.DragonRider || !sim._closeBowThreat(a, targets))
        ) {
          readyBows++;
        }
      }
    }
    score[13] = readyBows >= 2 ? 28 + 6 * readyBows + 2 * (foe[3] + foe[4]) : 0;

    let thunderGroup = 0;
    if (mage >= 1) {
      thunderGroup = sim._thunderTarget(side).clusterSize;
    }
    score[14] =
      thunderGroup >= 2 ? 33 + 5 * Math.min(thunderGroup, THUNDER_MAX_TARGETS) + 2 * foe[0] : 0;
    score[15] = contact && bow >= 2 ? 15 + 4 * bow + 2 * foe[1] : 0;
    score[16] = contact && bow >= 2 ? 15 + 4 * bow + 2 * foe[0] : 0;

    // Reserve points when the ground battle needs a front line. Both teams
    // use the same criteria and can still choose a higher scoring defence.
    const troll = Strategy.SummonTroll;
    const groundFoes = foe[0] + foe[1] + foe[2] + foe[3];
    const needsFrontline = shield <= 1 || nearby >= 2 || foe[0] + foe[1] >= 3 || enemy.some(u => u.alive && u.isTroll);
    const canSummon = groundFoes > 0 && !team.some(u => u.alive && u.isTroll) && sim._trollSlot(side);
    const saveForTroll = canSummon && sim.battleTime >= 15 && needsFrontline
      && sim.battleTime - sim.strategyLastUsed[side][troll] >= 28;
    if (canSummon) score[troll] = (saveForTroll ? 79 : 43) + Math.min(12, groundFoes * 2);

    // 祈雨：敌方火矢生效或己方多人灼烧时价值最高
    const burning = team.filter(u => u.alive && u.burnTicks > 0).length;
    score[Strategy.RainDance] = sim.weather === WeatherKind.Rain ? 0
      : sim.isStrategyActive(enemySide, Strategy.FireArrow) ? 88 + 3 * burning
      : burning >= 2 ? 38 + 4 * burning : 0;

    // 伏兵：敌方后排（弓/法）越多越值，需 3 个空位
    const ambushSlots = sim._ambushSlots(side);
    if (ambushSlots && contact) score[Strategy.Ambush] = foe[2] + foe[3] >= 3 ? 27 + 3 * (foe[2] + foe[3]) : 0;

    // 拒马：敌方骑兵多或敌方铁骑生效时
    score[Strategy.Stakes] = contact && foe[1] >= 2 ? 40 + 6 * foe[1] : 0;
    // 龙枪：敌方龙骑在场
    score[Strategy.DragonHarpoon] = (bow >= 2 || mage >= 1) && foe[4] >= 1 ? 46 + 10 * foe[4] : 0;
    // 修城：城堡受损且无工匠在场
    const castleMissing = sim.castleMaxHp[side] - sim.castleHp[side];
    score[Strategy.Repair] = castleMissing >= sim.castleMaxHp[side] * 0.15 && !team.some(u => u.alive && u.isCraftsman) && sim._trollSlot(side)
      ? 50 + Math.min(20, castleMissing * 0.1) : 0;
    // 火墙：中场附近敌方地面部队密集
    let midFoes = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const e = enemy[i];
      if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - GAME_WIDTH / 2) <= FIRE_WALL_RADIUS + 24) midFoes++;
    }
    score[Strategy.FireWall] = midFoes >= 3 ? 30 + 4 * midFoes : 0;

    // 天罚：敌方地面部队密集
    score[Strategy.SkyPunish] = groundFoes >= 3 ? 36 + 4 * Math.min(groundFoes, 8) : 0;
    // 地动：接战且敌方地面兵多，地形尚未被己方改造
    score[Strategy.EarthShift] = contact && groundFoes >= 4 && !sim.terrainTween &&
      sim.battleTime - sim.strategyLastUsed[side][Strategy.EarthShift] > 45 ? 34 + 3 * Math.min(groundFoes, 8) : 0;

    const style = sim.formation[side];
    const cmdPreferred = getPreferredStrategies(sim, side);
    const preferredList = cmdPreferred && cmdPreferred.length > 0 ? cmdPreferred : PREFERRED_STRATEGIES[style];
    for (const s of preferredList) {
      if (score[s] > 0) score[s] += DOCTRINE_PREFERENCE[style];
    }

    const counter = (threat, answer) => {
      if (score[answer] > 0 && sim.isStrategyActive(enemySide, threat)) {
        score[answer] += 14;
      }
    };
    counter(Strategy.StrongBow, Strategy.IronWall);
    counter(Strategy.StrongBow, Strategy.IronCavalry);
    counter(Strategy.FireArrow, Strategy.IronWall);
    counter(Strategy.FireArrow, Strategy.IronCavalry);
    counter(Strategy.IronWall, Strategy.IronCavalry);
    counter(Strategy.IronWall, Strategy.DragonRage);
    counter(Strategy.IronCavalry, Strategy.DragonRage);
    counter(Strategy.IronCavalry, Strategy.Recruit);
    counter(Strategy.DragonRage, Strategy.StrongBow);
    counter(Strategy.DragonRage, Strategy.FireArrow);
    counter(Strategy.DragonRage, Strategy.AirControl);
    counter(Strategy.MagicShield, Strategy.IronCavalry);
    counter(Strategy.HolyHeal, Strategy.IronCavalry);
    counter(Strategy.AllAttack, Strategy.IronWall);
    counter(Strategy.AllAttack, Strategy.Fortify);
    counter(Strategy.Hurricane, Strategy.Hurricane);
    counter(Strategy.Hurricane, Strategy.AirControl);
    counter(Strategy.ArrowRain, Strategy.IronWall);
    counter(Strategy.ArrowRain, Strategy.MagicShield);
    counter(Strategy.Thunder, Strategy.MagicShield);
    counter(Strategy.Thunder, Strategy.IronCavalry);
    counter(Strategy.IronCavalry, Strategy.Stakes);
    counter(Strategy.DragonRage, Strategy.DragonHarpoon);
    counter(Strategy.FireArrow, Strategy.FireWall);

    const combination = (first, second) => {
      if (sim.isStrategyActive(side, first) && score[second] > 0) score[second] += 8;
      if (sim.isStrategyActive(side, second) && score[first] > 0) score[first] += 8;
    };
    combination(Strategy.StrongBow, Strategy.FireArrow);
    combination(Strategy.IronWall, Strategy.HolyHeal);
    combination(Strategy.DragonRage, Strategy.AirControl);
    combination(Strategy.IronCavalry, Strategy.AllAttack);
    combination(Strategy.StrongBow, Strategy.ArrowRain);
    combination(Strategy.FireArrow, Strategy.ArrowRain);
    combination(Strategy.Hurricane, Strategy.DragonRage);

    let best = -1;
    let savingFor = -1;
    let bestScore = sim.strategyPoints[side] >= 75.0 ? 24.0 : 35.0;
    let savingScore = bestScore;

    for (let i = 0; i < STRATEGY_COUNT; i++) {
      if (sim.strategyTimer[side][i] > 0.0 || score[i] <= 0) continue;
      const recent = Math.max(0.0, 1.0 - (sim.battleTime - sim.strategyLastUsed[side][i]) / 22.0);
      // 本局从未用过的指令加新鲜度加权，保证 AI 会轮换使用全部谋略
      const fresh = sim.strategyLastUsed[side][i] < -50.0 ? 14.0 : 0.0;
      const value = score[i] - STRATEGY_COST[i] * 0.12 - recent * 24.0 + fresh + sim._randUnit() * 4.0;
      if (sim.strategyPoints[side] >= STRATEGY_COST[i]) {
        if (value > bestScore) {
          bestScore = value;
          best = i;
        }
      } else if (value > savingScore) {
        savingScore = value;
        savingFor = i;
      }
    }
    if (
      savingFor >= 0 &&
      savingScore > bestScore + 6.0 &&
      sim.strategyPoints[side] >= STRATEGY_COST[savingFor] - (savingFor === troll && saveForTroll ? 20 : 15)
    ) {
      continue;
    }
    if (best >= 0) sim._activateStrategy(side, best);
  }
}
