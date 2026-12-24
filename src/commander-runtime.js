import {
  GAME_WIDTH,
  FIELD_COLUMNS,
  TEAM_SIZE,
  CASTLE_MAX_HP,
  CASTLE_GUARD_COUNT,
  POOL_CAP,
  MAX_SIMULTANEOUS_TRAINING,
  Role,
  ROLE_COUNT,
  ROLE_META,
  Doctrine,
  Posture,
  FlightPhase,
  RunState,
  ArrowKind,
  MagicElement,
  WeatherKind,
  Strategy,
  STRATEGY_META,
  laneToWorldZ,
} from './constants.js';
import { COMMANDERS } from './commanders.js';

export const SHIELD_SOURCE = Object.freeze({
  None: 0,
  Mage: 1,
  BartonAnvil: 2,
  GabrielCurtain: 3,
  MerlinStar: 4,
  ClaraSave: 5,
  JackGamble: 6,
});

export const MARK_KIND = Object.freeze({
  None: 0,
  FreyaAerial: 1,
  HuoquBreak: 2,
  RobinEagle: 3,
});

export const MAX_GROUND_ZONES = 16;

const COMMANDER_MAP = new Map(COMMANDERS.map((c) => [c.id, c]));

export function getCommanderById(id) {
  if (!id) return null;
  return COMMANDER_MAP.get(id) || null;
}

export function pickRandomCommanderId(randFn = Math.random, ...excluded) {
  const pool = COMMANDERS.filter((c) => !excluded.includes(c.id));
  const idx = Math.floor(randFn() * pool.length) % pool.length;
  return pool[idx].id;
}

/**
 * Structured numeric parameters for all 24 commanders.
 * Every cooldown, duration, multiplier, and tactical preference lives here.
 */
export const COMMANDER_SPECS = Object.freeze({
  barton: Object.freeze({
    cooldown: 28,
    skillDuration: 5,
    skillKind: 'shield',
    passiveDrPerShield: 0.03,
    passiveDrMaxStacks: 5,
    shieldHpBonus: 0.25,
    shieldSpeedPenalty: -0.20,
    anvilShieldHp: 40,
    anvilReflectRatio: 0.25,
    anvilReflectKb: 58,
  }),
  clara: Object.freeze({
    cooldown: 32,
    skillDuration: 5,
    skillKind: 'sanctuary',
    healBonus: 0.30,
    mageAtkPenalty: -0.25,
    martyrRange: 40,
    martyrHeal: 8,
    sanctuaryRadius: 56,
    sanctuaryHps: 6,
    saveShieldHp: 8,
    saveShieldDur: 2,
  }),
  hawke: Object.freeze({
    cooldown: 30,
    skillDuration: 5,
    skillKind: 'fortify',
    castleHpBonus: 0.20,
    wallRangeBonus: 0.25,
    fieldShieldSpeedPenalty: -0.20,
    gateInterceptRange: 36,
    gateInterceptCd: 4.0,
    gateHealCastle: 25,
    gateFortifyDur: 5.0,
    gateGuardDur: 8.0,
    wallVsSummonBonus: 0.20,
  }),
  grom: Object.freeze({
    cooldown: 40,
    skillDuration: 8,
    skillKind: 'awaken',
    dormantTime: 45,
    dormantCastleRatio: 0.60,
    dormantDr: 0.15,
    dormantSpeedPenalty: -0.20,
    awakenTrollHpBonus: 0.30,
    awakenAtkBonus: 0.20,
    trollKnockbackRange: 32,
  }),
  robin: Object.freeze({
    cooldown: 26,
    skillDuration: 6,
    skillKind: 'snipe',
    bowRangeBonus: 0.30,
    sniperDmgBonus: 0.60,
    bowReloadPenalty: 0.15,
    sniperEveryN: 4,
  }),
  ignis: Object.freeze({
    cooldown: 30,
    skillDuration: 6,
    skillKind: 'fire_wall',
    scorchDur: 5.0,
    scorchDps: 4,
    scorchRadius: 24,
    fireWallDps: 8,
    fireWallRadius: 42,
    clearDmgBonus: 0.20,
    rainDurPenalty: 0.40,
    fireEveryN: 4,
  }),
  elsa: Object.freeze({
    cooldown: 30,
    skillDuration: 2.5,
    skillKind: 'freeze',
    freezeDurBonus: 0.30,
    shatterDmgBonus: 0.40,
    nonFrozenPenalty: -0.15,
    absoluteZeroFreeze: 2.5,
    shatterSlowRadius: 34,
    shatterSlowDur: 2.0,
    frostWindow: 4.0,
    frostTriggerStacks: 3,
    frostFreezeBase: 1.0,
  }),
  vick: Object.freeze({
    cooldown: 28,
    skillDuration: 7,
    skillKind: 'poison_cloud',
    poisonDpsPerStack: 2,
    poisonMaxStacks: 3,
    poisonStackDur: 4.0,
    poisonFullHealPenalty: -0.45,
    bowDirectPenalty: -0.20,
    plagueRange: 28,
    plagueMaxTargets: 2,
    cloudRadius: 48,
    cloudSlowMult: 0.75,
    extendDur: 1.0,
    extendCd: 2.0,
  }),
  lance: Object.freeze({
    cooldown: 25,
    skillDuration: 5,
    skillKind: 'charge',
    chargeDmgBonus: 0.50,
    hornChargeSpeedBonus: 0.25,
    nonChargeAtkPenalty: -0.20,
    chargeKillHeal: 15,
    chargeIgniteTicks: 3,
  }),
  kahn: Object.freeze({
    cooldown: 28,
    skillDuration: 3,
    skillKind: 'recruit',
    trainTimeReduction: 0.25,
    popRegenBonus: 0.20,
    hpPenalty: -0.15,
    hasteBonus: 0.15,
    hasteDur: 3.0,
  }),
  leah: Object.freeze({
    cooldown: 24,
    skillDuration: 6,
    skillKind: 'blitz',
    startBonusPop: 20,
    earlyCastleTime: 45,
    earlyCastleDmgBonus: 0.25,
    latePopRegenPenalty: -0.20,
    blitzMoveBonus: 0.25,
    blitzCastleAtkSpeedBonus: 0.30,
    blitzBlindWallDur: 3.0,
    blitzCavVsWallBonus: 0.20,
  }),
  temur: Object.freeze({
    cooldown: 25,
    skillDuration: 6,
    skillKind: 'wind',
    tailwindCavSpeedBonus: 0.25,
    tailwindBowRangeBonus: 0.20,
    tailwindArrowSpeedBonus: 0.20,
    headwindBowReloadPenalty: 0.20,
    gustPushKb: 95,
  }),
  tesla: Object.freeze({
    cooldown: 30,
    skillDuration: 1.8,
    skillKind: 'thunder',
    chainEveryN: 3,
    chainMaxJumps: 2,
    chainDmgRatio: 0.60,
    chainRange: 38,
    boltsBase: 4,
    boltsStormBonus: 2,
    boltDamage: 14,
    boltRadius: 24,
    boltParalyze: 0.6,
    mageSpeedPenalty: -0.20,
  }),
  draco: Object.freeze({
    cooldown: 32,
    skillDuration: 2.0,
    skillKind: 'dragon_dive',
    dragonCostDelta: -2,
    shieldCavCostDelta: 1,
    diveRadiusBonus: 0.30,
    diveFearDur: 1.0,
    armorShredRatio: 0.15,
    armorShredDur: 4.0,
  }),
  freya: Object.freeze({
    cooldown: 30,
    skillDuration: 6,
    skillKind: 'dragon_dive',
    markBaseDur: 4.0,
    markSkillDur: 6.0,
    cavMarkDmgBonus: 0.45,
    dragonGroundPenalty: -0.15,
    markKillHeal: 10,
  }),
  merlin: Object.freeze({
    cooldown: 22,
    skillDuration: 6,
    skillKind: 'star_circle',
    starInterval: 40,
    starMaxStacks: 4,
    starDmgPerStack: 0.05,
    circleRadius: 58,
    circleAtkSpeedBonus: 0.30,
    circleShieldBase: 20,
    circleShieldPerStack: 5,
    trainTimePenalty: 0.20,
    circleSlowDur: 2.0,
  }),
  ug: Object.freeze({
    cooldown: 34,
    skillDuration: 6,
    skillKind: 'troll_frenzy',
    throwSplashDmg: 18,
    throwSplashRadius: 36,
    throwDistBonus: 0.30,
    frenzyGrabCdReduction: 0.40,
    normalSwingPenalty: 0.25,
    poisonMudDur: 3.0,
    poisonMudRadius: 26,
  }),
  jack: Object.freeze({
    cooldown: 22,
    skillDuration: 8,
    skillKind: 'dice',
    naturalPopGain: 12,
    skillPopGain: 18,
    buffDur: 6.0,
    buffSpeedBonus: 0.20,
    buffDmgBonus: 0.20,
    buffShieldHp: 15,
    stableLimit: 12.0,
    stableRegenPenalty: -0.20,
    tempWeatherDur: 8.0,
  }),
  zero: Object.freeze({
    cooldown: 20,
    skillDuration: 0,
    skillKind: 'mirror',
    scanInterval: 15.0,
    copyWindow: 10.0,
    copyCostRatio: 0.50,
    counterTrainReduction: 0.25,
    otherTrainPenalty: 0.15,
    counterDmgBonus: 0.15,
  }),
  ares: Object.freeze({
    cooldown: 35,
    skillDuration: 10,
    skillKind: 'blood_rage',
    atkPerStack: 0.05,
    rageThreshold: 0.30,
    lifestealRatio: 0.15,
    lowHpBonusFire: 4,
    castleVulnBonus: 0.15,
  }),
  brokk: Object.freeze({
    cooldown: 36,
    skillDuration: 0,
    skillKind: 'fortify',
    symbiosisRange: 36,
    trollDrPerShield: 0.04,
    trollDrMax: 0.24,
    shieldKbReduction: 0.60,
    lonelyTrollSpeedPenalty: -0.20,
    skillHealShields: 20,
    skillHealRadius: 42,
    empowerBonus: 0.15,
  }),
  huoqu: Object.freeze({
    cooldown: 26,
    skillDuration: 5,
    skillKind: 'charge',
    markBaseDur: 3.0,
    markSkillDur: 5.0,
    bowVsMarkBonus: 0.30,
    cavVsCastlePenalty: -0.20,
    killReloadReduction: 0.30,
  }),
  liguang: Object.freeze({
    cooldown: 28,
    skillDuration: 5,
    skillKind: 'phalanx',
    behindShieldRange: 45,
    behindShieldRangeBonus: 0.20,
    counterShotCd: 3.0,
    counterShotSkillCd: 1.5,
    counterArrowSpeedBonus: 0.20,
    holdBlockChance: 0.95,
    exposedRangedPenalty: 0.15,
  }),
  gabriel: Object.freeze({
    cooldown: 30,
    skillDuration: 6,
    skillKind: 'arcane_curtain',
    shieldBonus: 0.30,
    curtainBaseShield: 30,
    curtainIronWallDur: 5.0,
    shockRadius: 30,
    shockMagicShieldDmg: 12,
    shockCurtainDmg: 20,
    shockKb: 85,
    shockSlowDur: 2.0,
    unshieldedMagicPenalty: 0.15,
  }),
});

const ZERO_COUNTER_TABLE = Object.freeze({
  [Role.Shield]: Object.freeze({ role: Role.Mage, element: MagicElement.Fire }),
  [Role.Bow]: Object.freeze({ role: Role.Cavalry, element: MagicElement.Wind }),
  [Role.Cavalry]: Object.freeze({ role: Role.Infantry, element: MagicElement.Earth }),
  [Role.Mage]: Object.freeze({ role: Role.Bow, element: MagicElement.Ice }),
  [Role.DragonRider]: Object.freeze({ role: Role.Bow, element: MagicElement.Wind }),
  [Role.Infantry]: Object.freeze({ role: Role.Mage, element: MagicElement.Fire }),
  [Role.Priest]: Object.freeze({ role: Role.Cavalry, element: MagicElement.Wind }),
});

export function createCommanderState() {
  return {
    id: null,
    skillCooldown: 0,
    skillActiveTimer: 0,
    dormant: false,
    awakeTriggered: false,
    starlightStacks: 0,
    starlightTimer: 0,
    starZoneX: GAME_WIDTH / 2,
    starZoneTimer: 0,
    fireWallTimer: 0,
    fireWallTick: 0,
    poisonCloudX: GAME_WIDTH / 2,
    poisonCloudTimer: 0,
    poisonCloudTick: 0,
    windOverrideTimer: 0,
    blindWallTimer: 0,
    gambleBuff: '',
    gambleBuffTimer: 0,
    weatherStableTimer: 0,
    weatherRestoreTimer: 0,
    weatherRestoreKind: -1,
    scanTimer: 15,
    scannedEnemyRole: -1,
    counterRole: -1,
    counterElement: -1,
    enemyLastStrategy: -1,
    enemyLastStrategyAt: -999,
    volleyMarkTimer: 0,
    huoquWindowTimer: 0,
    huoquTriggered: false,
    teslaBoltsRemaining: 0,
    teslaBoltTimer: 0,
    teslaTargetX: GAME_WIDTH / 2,
    sanctuaryX: GAME_WIDTH / 2,
    sanctuaryTimer: 0,
    sanctuaryTick: 0,
    trollFrenzyTimer: 0,
    bloodRageTimer: 0,
    holdShieldTimer: 0,
    anvilWallTimer: 0,
    arcaneCurtainTimer: 0,
    redHornTimer: 0,
    blitzTimer: 0,
    earthAwakenTimer: 0,
    aiSkillThinkTimer: 2.0,
    aiOrder: Posture.Attack,
    aiRallyX: 80,
    aiTacticLabel: '',
    aiHoldTimer: 0,
    aiLastCombatTime: 0,
  };
}

export function createGroundZone() {
  return {
    active: false,
    kind: 'scorch', // 'scorch' | 'poisonMud'
    side: 0,
    x: 200,
    radius: 24,
    timer: 0,
    tickTimer: 0,
    dmg: 4,
  };
}

function getTeam(sim, side) {
  return side === 0 ? sim.leftTeam : sim.rightTeam;
}

function getEnemyTeam(sim, side) {
  return side === 0 ? sim.rightTeam : sim.leftTeam;
}

function getCmdId(sim, side) {
  return sim?.commanderState?.[side]?.id || sim?.commanders?.[side] || null;
}

function getState(sim, side) {
  return sim?.commanderState?.[side] || null;
}

function clampX(x) {
  return Math.max(0, Math.min(GAME_WIDTH - 1, Math.trunc(x)));
}

function terrainYAt(sim, x) {
  return sim.terrainY[clampX(x)] ?? 240;
}

function countAliveRole(team, role, { excludeTroll = false, excludeGarrison = true } = {}) {
  let c = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.role !== role) continue;
    if (excludeTroll && u.isTroll) continue;
    if (excludeGarrison && u.garrisonSlot >= 0) continue;
    c++;
  }
  return c;
}

function findFrontlineX(sim, side) {
  const team = getTeam(sim, side);
  const home = sim.getCastleX(side === 0);
  let best = home;
  let found = false;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
    if (!found || (side === 0 ? u.x > best : u.x < best)) {
      best = u.x;
      found = true;
    }
  }
  return found ? best : GAME_WIDTH / 2;
}

function findDensestClusterX(team, radius, { roleFilter = -1, groundOnly = true, unitFilter = null } = {}) {
  let bestX = -1;
  let bestCount = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0) continue;
    if (groundOnly && u.role === Role.DragonRider) continue;
    if (roleFilter >= 0 && u.role !== roleFilter) continue;
    if (unitFilter && !unitFilter(u)) continue;
    let count = 0;
    for (let j = 0; j < TEAM_SIZE; j++) {
      const o = team[j];
      if (!o.alive || o.garrisonSlot >= 0) continue;
      if (groundOnly && o.role === Role.DragonRider) continue;
      if (roleFilter >= 0 && o.role !== roleFilter) continue;
      if (unitFilter && !unitFilter(o)) continue;
      if (Math.abs(o.x - u.x) <= radius) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      bestX = u.x;
    }
  }
  return { x: bestX, count: bestCount };
}

function findBrokkWoundedShields(team, healAmount) {
  return findDensestClusterX(team, COMMANDER_SPECS.brokk.skillHealRadius, {
    roleFilter: Role.Shield,
    unitFilter: (unit) => !unit.isTroll && unit.maxHp - unit.hp >= healAmount,
  });
}

function isBowBehindShield(sim, bow) {
  if (!bow || bow.role !== Role.Bow || bow.garrisonSlot >= 0) return false;
  const side = bow.leftSide ? 0 : 1;
  const team = getTeam(sim, side);
  const dir = bow.leftSide ? 1 : -1;
  const range = COMMANDER_SPECS.liguang.behindShieldRange;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const s = team[i];
    if (!s.alive || s.garrisonSlot >= 0 || s.role !== Role.Shield || s.isTroll) continue;
    const ahead = (s.x - bow.x) * dir;
    if (ahead >= 0 && ahead <= range) return true;
  }
  return false;
}

export function countNearbyShieldsForTroll(sim, troll) {
  const side = troll.leftSide ? 0 : 1;
  const team = getTeam(sim, side);
  const range = COMMANDER_SPECS.brokk.symbiosisRange;
  let count = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0 || u.role !== Role.Shield || u.isTroll) continue;
    if (Math.abs(u.x - troll.x) <= range) count++;
  }
  return count;
}

function isShieldNearTroll(sim, shield) {
  if (!shield || shield.role !== Role.Shield || shield.isTroll) return false;
  const side = shield.leftSide ? 0 : 1;
  const team = getTeam(sim, side);
  const range = COMMANDER_SPECS.brokk.symbiosisRange;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (u.alive && u.isTroll && Math.abs(u.x - shield.x) <= range) return true;
  }
  return false;
}

export function spawnGroundZone(sim, side, kind, x, radius, duration, dmg) {
  if (!sim.groundZones) return;
  let slot = null;
  let oldest = sim.groundZones[0];
  for (let i = 0; i < sim.groundZones.length; i++) {
    const z = sim.groundZones[i];
    if (!z.active) {
      slot = z;
      break;
    }
    if (z.timer < oldest.timer) oldest = z;
  }
  const target = slot || oldest;
  target.active = true;
  target.kind = kind;
  target.side = side;
  target.x = Math.max(24, Math.min(GAME_WIDTH - 24, x));
  target.radius = radius;
  target.timer = duration;
  target.tickTimer = 0.25;
  target.dmg = dmg;
}

export function applyPoisonStack(target, stacksToAdd, duration = 4.0, dpsPerStack = 2) {
  if (!target.alive || target.garrisonSlot >= 0 || target.role === Role.DragonRider) return;
  const maxStacks = COMMANDER_SPECS.vick.poisonMaxStacks;
  const prev = target.poisonStacks || 0;
  target.poisonStacks = Math.min(maxStacks, Math.max(1, prev + stacksToAdd));
  if (target.poisonTicks <= 0) target.poisonTickTimer = 1.0;
  target.poisonTicks = Math.max(target.poisonTicks, Math.ceil(duration));
  target.poisonDmg = Math.max(target.poisonDmg || 2, target.poisonStacks * dpsPerStack);
}

function spawnFreeTrollAt(sim, side, x, hpBonus = 0) {
  if (sim.battleTime < 120) {
    const st = getState(sim, side);
    if (st) st.pendingTrollSpawn = { x, hpBonus };
    return null;
  }
  const isLeft = side === 0;
  const slot = sim._trollSlot(side);
  if (!slot) return null;
  const clampedX = Math.max(46, Math.min(GAME_WIDTH - 46, x));
  sim._initializeUnit(slot, Role.Shield, isLeft, clampedX);
  slot.isTroll = true;
  const baseHp = 450 * (1 + hpBonus);
  const trollHp = sim._unitMaxHp(baseHp, side);
  slot.hp = trollHp;
  slot.maxHp = trollHp;
  slot.laneOffset = 0;
  slot.deployDust = 0.85;
  slot.reloadTimer = 0.4;
  slot.trollRockCooldown = 0.8;
  slot.trollGrabCooldown = 1.2;
  slot.trollRegenTimer = 1.0;
  sim._applyTrollReworkHp?.(slot);
  sim._addPopup(slot.x, slot.groundY - 40.0, '巨魔降临');
  return slot;
}

export function triggerChainLightning(sim, side, originUnit, baseDamage, excludeSet = null, enhanced = false) {
  if (baseDamage <= 0) return;
  const spec = COMMANDER_SPECS.tesla;
  const weatherStrike = side === null;
  const candidates = weatherStrike ? [...sim.leftTeam, ...sim.rightTeam] : getEnemyTeam(sim, side);
  const visited = excludeSet ? new Set(excludeSet) : new Set();
  if (originUnit) visited.add(originUnit);

  let currentX = originUnit ? originUnit.x : GAME_WIDTH / 2;
  let currentY = originUnit ? sim._hitY(originUnit) : 200;
  let currentLane = (originUnit?.laneOffset ?? 0) + (originUnit?.tornado.drift ?? 0);
  let chainDmg = Math.max(1, Math.round(baseDamage * (enhanced ? spec.chainDmgRatio : 0.5)));
  const maxJumps = weatherStrike ? 2 : enhanced ? spec.chainMaxJumps : 1;

  for (let jump = 0; jump < maxJumps; jump++) {
    let best = null;
    let bestDist = spec.chainRange + 0.01;
    for (const u of candidates) {
      if (visited.has(u)) continue;
      if (weatherStrike ? !sim._canWeatherLightningHit(u) : !u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
      const dx = u.x - currentX;
      const laneDelta = u.laneOffset + u.tornado.drift - currentLane;
      const d = weatherStrike ? Math.hypot(dx, laneToWorldZ(laneDelta) * GAME_WIDTH / FIELD_COLUMNS) : Math.abs(dx);
      if (d <= spec.chainRange && d < bestDist) {
        bestDist = d;
        best = u;
      }
    }
    if (!best) break;
    visited.add(best);
    const nextX = best.x;
    const nextY = sim._hitY(best);
    const nextLane = best.laneOffset + best.tornado.drift;
    if (weatherStrike) {
      sim._shockWeatherUnit(best, chainDmg);
      chainDmg = Math.max(1, Math.ceil(chainDmg / 2));
    } else {
      sim._damageUnit(best, chainDmg, side === 0, true, false);
    }
    sim._emit('chain_lightning', {
      side,
      x1: currentX,
      y1: currentY,
      lane1: currentLane,
      x2: nextX,
      y2: nextY,
      lane2: nextLane,
      color: weatherStrike ? '#7dd3fc' : '#a78bfa',
    });
    currentX = nextX;
    currentY = nextY;
    currentLane = nextLane;
  }
}

function fireBonusArrowFromBow(sim, bow, { sniper = false, speedMult = 1.0, targetOverride = null, huoquVolley = false } = {}) {
  if (getAttackRateMult(sim, bow) <= 0) return false;
  const side = bow.leftSide ? 0 : 1;
  const enemy = getEnemyTeam(sim, side);
  let target = targetOverride;
  if (!target) {
    if (sniper) {
      target = pickRobinSniperTarget(sim, bow, enemy);
    } else {
      target = sim._chooseTarget(bow, enemy, false);
    }
  }
  if (!target || !target.alive) return false;
  const dir = target.x >= bow.x ? 1 : -1;
  if (Math.abs(target.x - bow.x) > sim._attackRange(bow, dir)) return false;

  const sx = bow.x + (target.role === Role.DragonRider ? 0 : dir * 5.0);
  const sy = bow.groundY - 15.0;
  const tx = target.x;
  const ty = sim._hitY(target);
  const dist = Math.abs(tx - sx);
  const flightTime = Math.max(0.24, Math.min(1.6, dist / (165.0 * speedMult) + 0.25));
  const windComp = sniper ? 0 : 0.5 * sim.getBattleWind() * 45.0 * flightTime * flightTime;
  const vx = (tx - sx - windComp) / flightTime;
  const vy = (ty - sy - 0.5 * 175.0 * flightTime * flightTime) / flightTime;
  const kind = sim._resolveArrowKind(bow, false);
  const base = bow.garrisonSlot >= 0 ? 5 : ROLE_META[Role.Bow].damage;
  const innateFire = kind === ArrowKind.Fire && !sim.isStrategyActive(side, Strategy.FireArrow) ? 1.25 : 1.0;
  let dmg = Math.max(1, Math.round(sim._unitAttackDamage(bow, base, false, target, { arrow: true }) * innateFire));
  if (sniper && getCmdId(sim, side) === 'robin') {
    dmg = Math.max(1, Math.round(dmg * (1 + COMMANDER_SPECS.robin.sniperDmgBonus)));
  }
  const ar = sim._spawnArrow(bow.leftSide, kind, sx, sy, vx, vy, false, dmg);
  if (ar) {
    ar.sniper = sniper;
    ar.speedMult = speedMult;
    ar.shooterSerial = bow.spawnSerial;
    if (huoquVolley) sim._recordHuoquVolleyArrow?.(ar, target);
  }
  bow.facing = dir;
  bow.attackFlash = 0.2;
  return true;
}

export function pickRobinSniperTarget(sim, bow, opponents) {
  const side = bow.leftSide ? 0 : 1;
  const rangeRight = sim._attackRange(bow, 1);
  const rangeLeft = sim._attackRange(bow, -1);
  let best = null;
  let bestHp = Infinity;
  let bestMarked = false;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const t = opponents[i];
    if (!t.alive || t.garrisonSlot >= 0) continue;
    if (t.role !== Role.Bow && t.role !== Role.Mage) continue;
    const dist = Math.abs(t.x - bow.x);
    const range = t.x >= bow.x ? rangeRight : rangeLeft;
    if (dist > range) continue;
    const marked = t.markKind === MARK_KIND.RobinEagle && t.markTimer > 0;
    if (marked && !bestMarked) {
      bestMarked = true;
      best = t;
      bestHp = t.hp;
    } else if (marked === bestMarked && t.hp < bestHp) {
      best = t;
      bestHp = t.hp;
    }
  }
  return best || sim._chooseTarget(bow, opponents, false);
}

// ============================================================================
// 1. Round Initialization
// ============================================================================

export function initRoundCommanders(sim) {
  if (!sim.commanderState) {
    sim.commanderState = [createCommanderState(), createCommanderState()];
  }
  if (!sim.groundZones) {
    sim.groundZones = Array.from({ length: MAX_GROUND_ZONES }, createGroundZone);
  } else {
    for (let i = 0; i < sim.groundZones.length; i++) {
      sim.groundZones[i].active = false;
    }
  }

  for (let side = 0; side < 2; side++) {
    const id = sim.commanders?.[side] || null;
    const st = createCommanderState();
    st.id = id;
    sim.commanderState[side] = st;
    const cmd = getCommanderById(id);
    if (!cmd) continue;

    // Apply commander's doctrine if player didn't manually override formation
    if (sim.manualFormation[side] < 0 && typeof cmd.doctrine === 'number') {
      sim.formation[side] = cmd.doctrine;
    }

    // Hawke: +20% Castle Max HP & +1 extra wall archer (slot 2)
    if (id === 'hawke') {
      const bonus = Math.round(sim.castleMaxHp[side] * COMMANDER_SPECS.hawke.castleHpBonus);
      sim.castleMaxHp[side] += bonus;
      sim.castleHp[side] = sim.castleMaxHp[side];
      const team = getTeam(sim, side);
      const extraSlot = team[CASTLE_GUARD_COUNT];
      if (extraSlot && !extraSlot.alive) {
        sim._initializeGuard(extraSlot, side === 0, CASTLE_GUARD_COUNT);
        extraSlot.x = sim.getCastleX(side === 0);
        extraSlot.homeX = extraSlot.x;
        extraSlot.groundY = sim._unitGroundY(extraSlot);
        sim.recruited[side]++;
      }
    }

    // Grom: starts dormant
    if (id === 'grom') {
      st.dormant = true;
      st.awakeTriggered = false;
    }

    // Leah: +20 bonus reserve pop at round start (capped at POOL_CAP)
    if (id === 'leah') {
      sim.reservePopulation[side] = Math.min(
        POOL_CAP,
        sim.reservePopulation[side] + COMMANDER_SPECS.leah.startBonusPop
      );
    }

    // Zero: initial 15s scan timer
    if (id === 'zero') {
      st.scanTimer = COMMANDER_SPECS.zero.scanInterval;
    }

    // Merlin: starlight timer
    if (id === 'merlin') {
      st.starlightStacks = 0;
      st.starlightTimer = COMMANDER_SPECS.merlin.starInterval;
    }
  }
}

// ============================================================================
// 2. Economy, Recruitment, Training, Role Weights & AI Preferences
// ============================================================================

export function getCommanderRoleWeights(sim, side, baseWeights) {
  const id = getCmdId(sim, side);
  const profile = sim?._reworkCfg?.commanderProfiles?.[id] || null;
  const profileWeights = profile?.weights;
  let weights;
  if (Array.isArray(profileWeights) && profileWeights.length === ROLE_COUNT) {
    weights = profileWeights.slice();
  } else {
    let raw5 = null;
    if (Array.isArray(profileWeights) && profileWeights.length === 5) {
      raw5 = profileWeights;
    } else {
      const cmd = getCommanderById(id);
      if (!cmd || !cmd.roleWeights) return baseWeights;
      raw5 = [
        cmd.roleWeights[Role.Shield] ?? 0,
        cmd.roleWeights[Role.Cavalry] ?? 0,
        cmd.roleWeights[Role.Bow] ?? 0,
        cmd.roleWeights[Role.Mage] ?? 0,
        cmd.roleWeights[Role.DragonRider] ?? 0,
      ];
    }
    const shieldW = raw5[0] ?? 0;
    const mageW = raw5[3] ?? 0;
    const sClass = profile?.shieldClass || 'mixed';
    const mClass = profile?.mageClass || 'mixed';
    const shieldPart = sClass === 'infantry' ? 0 : sClass === 'shield' ? shieldW : shieldW * 0.5;
    const infantryPart = shieldW - shieldPart;
    const warlockPart = mClass === 'priest' ? 0 : mClass === 'warlock' ? mageW : mageW * 0.5;
    const priestPart = mageW - warlockPart;
    weights = [
      shieldPart,
      raw5[1] ?? 0,
      raw5[2] ?? 0,
      warlockPart,
      raw5[4] ?? 0,
      infantryPart,
      priestPart,
    ];
  }

  // Zero dynamically shifts weight heavily toward the scanned counter role
  if (id === 'zero') {
    const st = getState(sim, side);
    if (st && st.counterRole >= 0 && st.counterRole < ROLE_COUNT) {
      weights[st.counterRole] += 55;
    }
  }
  return weights;
}

export function getCommanderRoleCost(sim, side, role, baseCost) {
  const id = getCmdId(sim, side);
  if (id === 'draco') {
    const spec = COMMANDER_SPECS.draco;
    if (role === Role.DragonRider) return Math.max(4, baseCost + spec.dragonCostDelta);
    if (role === Role.Shield || role === Role.Cavalry) return baseCost + spec.shieldCavCostDelta;
  }
  return baseCost;
}

export function getCommanderTrainingTime(sim, side, role, baseTime) {
  const id = getCmdId(sim, side);
  if (!id) return baseTime;
  if (id === 'kahn') {
    if (role === Role.Shield || role === Role.Cavalry || role === Role.Bow) {
      return baseTime * (1 - COMMANDER_SPECS.kahn.trainTimeReduction);
    }
  } else if (id === 'merlin') {
    if (role === Role.Mage || role === Role.DragonRider) {
      return baseTime * (1 + COMMANDER_SPECS.merlin.trainTimePenalty);
    }
  } else if (id === 'zero') {
    const st = getState(sim, side);
    if (st && st.counterRole >= 0) {
      if (role === st.counterRole) return baseTime * (1 - COMMANDER_SPECS.zero.counterTrainReduction);
      return baseTime * (1 + COMMANDER_SPECS.zero.otherTrainPenalty);
    }
  }
  return baseTime;
}

export function getCommanderMaxTrainingSlots(sim, side, role) {
  const id = getCmdId(sim, side);
  if (id === 'kahn' && (role === Role.Shield || role === Role.Cavalry || role === Role.Bow)) {
    return MAX_SIMULTANEOUS_TRAINING + 1;
  }
  return MAX_SIMULTANEOUS_TRAINING;
}

export function getCommanderPopRegenMult(sim, side) {
  const id = getCmdId(sim, side);
  if (id === 'kahn') return 1 + COMMANDER_SPECS.kahn.popRegenBonus;
  if (id === 'leah' && sim.battleTime >= COMMANDER_SPECS.leah.earlyCastleTime) {
    return 1 + COMMANDER_SPECS.leah.latePopRegenPenalty;
  }
  if (id === 'jack') {
    const st = getState(sim, side);
    if (st && st.weatherStableTimer >= COMMANDER_SPECS.jack.stableLimit) {
      return 1 + COMMANDER_SPECS.jack.stableRegenPenalty;
    }
  }
  return 1.0;
}

export function getPreferredStrategies(sim, side) {
  const cmd = getCommanderById(getCmdId(sim, side));
  return cmd?.strategies || null;
}

export function getMageBehavior(sim, unit) {
  const side = unit.leftSide ? 0 : 1;
  const cmd = getCommanderById(getCmdId(sim, side));
  const focus = cmd?.mageFocus || '';
  if (focus === '回复系') return 'heal';
  if (focus === '防御系') return 'defense';
  if (focus === '攻击系') return 'attack';
  return 'balanced';
}

export function getEffectiveWind(sim, baseWind) {
  let leftForce = sim.commanderState?.[0]?.windOverrideTimer > 0 ? 1 : 0;
  let rightForce = sim.commanderState?.[1]?.windOverrideTimer > 0 ? 1 : 0;
  const dir = leftForce - rightForce;
  if (dir === 0) return baseWind;
  return dir * 0.95;
}

// ============================================================================
// 3. Unit Initialization Hook
// ============================================================================

export function onUnitInitialized(sim, unit) {
  const side = unit.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  if (!cmd) return;

  // Apply commander's magic element affinity to mages (if not overridden by user)
  if (unit.role === Role.Mage && cmd.affinity) {
    if (typeof cmd.affinity.magicElement === 'number') {
      unit.magicElement = cmd.affinity.magicElement;
    } else if (id === 'zero') {
      const st = getState(sim, side);
      if (st && st.counterElement >= 0) unit.magicElement = st.counterElement;
    }
  }

  // Apply arrow element bias for elemental volley commanders
  if (unit.role === Role.Bow && unit.garrisonSlot < 0) {
    if (id === 'elsa') unit.arrowElement = ArrowKind.Normal; // weaponBonus uses normal arrows for frost stacks; IceArrow strategy gives ice
    else if (id === 'vick') unit.arrowElement = ArrowKind.Poison;
    else if (id === 'robin') unit.arrowElement = ArrowKind.Normal;
  }

  // HP modifiers
  if (id === 'barton' && unit.role === Role.Shield && !unit.isTroll) {
    unit.maxHp = Math.round(unit.maxHp * (1 + COMMANDER_SPECS.barton.shieldHpBonus));
    unit.hp = unit.maxHp;
  } else if (
    id === 'kahn' &&
    !unit.isTroll &&
    unit.garrisonSlot < 0 &&
    (unit.role === Role.Shield || unit.role === Role.Cavalry || unit.role === Role.Bow)
  ) {
    unit.maxHp = Math.max(10, Math.round(unit.maxHp * (1 + COMMANDER_SPECS.kahn.hpPenalty)));
    unit.hp = unit.maxHp;
  }
}

// ============================================================================
// 4. Combat & Stat Modifier Hooks
// ============================================================================

export function getAttackRangeMult(sim, a, direction) {
  const side = a.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  let mult = 1.0;

  if (id === 'hawke' && a.garrisonSlot >= 0) {
    mult *= 1 + COMMANDER_SPECS.hawke.wallRangeBonus;
  }
  if (id === 'robin' && a.role === Role.Bow && a.garrisonSlot < 0) {
    mult *= 1 + COMMANDER_SPECS.robin.bowRangeBonus;
  }
  if (id === 'temur' && a.role === Role.Bow) {
    const tailwind = sim.getBattleWind() * (a.leftSide ? 1 : -1);
    if (tailwind > 0.05) mult *= 1 + COMMANDER_SPECS.temur.tailwindBowRangeBonus;
  }
  if (id === 'liguang' && a.role === Role.Bow && isBowBehindShield(sim, a)) {
    mult *= 1 + COMMANDER_SPECS.liguang.behindShieldRangeBonus;
  }
  return mult;
}

export function getAttackRateMult(sim, a, againstCastle = false) {
  const side = a.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);
  let mult = 1.0;

  // Blinded wall archer (Leah's Blitz)
  if (a.garrisonSlot >= 0 && st && st.blindWallTimer > 0) {
    return 0.0;
  }

  if (id === 'robin' && a.role === Role.Bow && a.garrisonSlot < 0) {
    mult /= 1 + COMMANDER_SPECS.robin.bowReloadPenalty;
  }
  if (id === 'lance' && a.role === Role.Cavalry && a.chargeDistance < 32.0) {
    mult *= 1 + COMMANDER_SPECS.lance.nonChargeAtkPenalty;
  }
  if (id === 'leah' && againstCastle && st && st.blitzTimer > 0) {
    mult *= 1 + COMMANDER_SPECS.leah.blitzCastleAtkSpeedBonus;
  }
  if (id === 'temur' && a.role === Role.Bow) {
    const tailwind = sim.getBattleWind() * (a.leftSide ? 1 : -1);
    if (tailwind < -0.05) mult /= 1 + COMMANDER_SPECS.temur.headwindBowReloadPenalty;
  }
  if (
    id === 'merlin' &&
    st &&
    st.starZoneTimer > 0 &&
    (a.role === Role.Mage || a.role === Role.DragonRider) &&
    Math.abs(a.x - st.starZoneX) <= COMMANDER_SPECS.merlin.circleRadius
  ) {
    mult *= 1 + COMMANDER_SPECS.merlin.circleAtkSpeedBonus;
  }
  if (id === 'ug' && a.isTroll) {
    mult /= 1 + COMMANDER_SPECS.ug.normalSwingPenalty;
  }
  if (a.huoquFastReload) {
    mult /= 1 - COMMANDER_SPECS.huoqu.killReloadReduction;
  }
  return mult;
}

export function getMoveSpeedMult(sim, a) {
  const side = a.leftSide ? 0 : 1;
  const enemySide = 1 - side;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);
  const enemySt = getState(sim, enemySide);

  // Liguang: holdShieldTimer pins shields in place
  if (id === 'liguang' && a.role === Role.Shield && !a.isTroll && st && st.holdShieldTimer > 0) {
    return 0.0;
  }
  // Hawke: temporary gate guards stay at gate
  if (a.gateGuardTimer > 0) {
    return 0.0;
  }

  let mult = 1.0;

  // Ares Blood Rage: immune to slow
  const slowImmune = id === 'ares' && st && st.bloodRageTimer > 0;

  if (id === 'barton' && a.role === Role.Shield && !a.isTroll) {
    mult *= 1 + COMMANDER_SPECS.barton.shieldSpeedPenalty;
  }
  if (id === 'hawke' && a.role === Role.Shield && !a.isTroll && a.gateGuardTimer <= 0) {
    mult *= 1 + COMMANDER_SPECS.hawke.fieldShieldSpeedPenalty;
  }
  if (id === 'grom' && st && st.dormant) {
    mult *= 1 + COMMANDER_SPECS.grom.dormantSpeedPenalty;
  }
  if (id === 'lance' && a.role === Role.Cavalry && st && st.redHornTimer > 0) {
    mult *= 1 + COMMANDER_SPECS.lance.hornChargeSpeedBonus;
  }
  if (a.hasteTimer > 0) {
    mult *= 1 + COMMANDER_SPECS.kahn.hasteBonus;
  }
  if (id === 'leah' && st && st.blitzTimer > 0) {
    mult *= 1 + COMMANDER_SPECS.leah.blitzMoveBonus;
  }
  if (id === 'temur' && a.role === Role.Cavalry) {
    const tailwind = sim.getBattleWind() * (a.leftSide ? 1 : -1);
    if (tailwind > 0.05) mult *= 1 + COMMANDER_SPECS.temur.tailwindCavSpeedBonus;
  }
  if (id === 'tesla' && a.role === Role.Mage) {
    mult *= 1 + COMMANDER_SPECS.tesla.mageSpeedPenalty;
  }
  if (id === 'jack' && st && st.gambleBuffTimer > 0 && st.gambleBuff === 'speed') {
    mult *= 1 + COMMANDER_SPECS.jack.buffSpeedBonus;
  }
  if (id === 'brokk' && a.isTroll && countNearbyShieldsForTroll(sim, a) === 0) {
    mult *= 1 + COMMANDER_SPECS.brokk.lonelyTrollSpeedPenalty;
  }

  // Enemy Vick poison cloud slow
  if (
    !slowImmune &&
    a.role !== Role.DragonRider &&
    enemySt &&
    enemySt.id === 'vick' &&
    enemySt.poisonCloudTimer > 0 &&
    Math.abs(a.x - enemySt.poisonCloudX) <= COMMANDER_SPECS.vick.cloudRadius
  ) {
    mult *= COMMANDER_SPECS.vick.cloudSlowMult;
  }

  return mult;
}

export function getDamageOutgoingMult(sim, a, target, opts = {}) {
  const { charge = false, arrow = false, againstCastle = false, againstCover = false } = opts;
  const side = a.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);
  let mult = 1.0;

  // 龙枪：弓手/法师对龙骑增伤
  if (target && target.role === Role.DragonRider && (a.role === Role.Bow || a.role === Role.Mage)
    && sim.isStrategyActive(side, Strategy.DragonHarpoon)) {
    mult *= 1.6;
  }
  if (id === 'clara' && a.role === Role.Mage) {
    mult *= 1 + COMMANDER_SPECS.clara.mageAtkPenalty;
  }
  if (id === 'hawke' && a.garrisonSlot >= 0 && target && target.isTroll) {
    const gateX = sim.getCastleX(a.leftSide);
    if (Math.abs(target.x - gateX) <= 105) {
      mult *= 1 + COMMANDER_SPECS.hawke.wallVsSummonBonus;
    }
  }
  if (id === 'grom' && st && st.earthAwakenTimer > 0) {
    mult *= 1 + COMMANDER_SPECS.grom.awakenAtkBonus;
  }
  if (id === 'vick' && a.role === Role.Bow && arrow) {
    mult *= 1 + COMMANDER_SPECS.vick.bowDirectPenalty;
  }
  if (id === 'lance' && a.role === Role.Cavalry && charge) {
    mult *= 1 + COMMANDER_SPECS.lance.chargeDmgBonus;
  }
  if (id === 'leah') {
    if (againstCastle && sim.battleTime <= COMMANDER_SPECS.leah.earlyCastleTime) {
      mult *= 1 + COMMANDER_SPECS.leah.earlyCastleDmgBonus;
    }
    if (againstCover && a.role === Role.Cavalry && st && st.blitzTimer > 0) {
      mult *= 1 + COMMANDER_SPECS.leah.blitzCavVsWallBonus;
    }
  }
  if (id === 'freya') {
    if (a.role === Role.DragonRider && target && target.role !== Role.DragonRider) {
      mult *= 1 + COMMANDER_SPECS.freya.dragonGroundPenalty;
    }
    if (a.role === Role.Cavalry && target && target.markKind === MARK_KIND.FreyaAerial && target.markTimer > 0) {
      mult *= 1 + COMMANDER_SPECS.freya.cavMarkDmgBonus;
    }
  }
  if (id === 'merlin' && st && st.starlightStacks > 0 && (a.role === Role.Mage || a.role === Role.DragonRider)) {
    mult *= 1 + st.starlightStacks * COMMANDER_SPECS.merlin.starDmgPerStack;
  }
  if (id === 'jack' && st && st.gambleBuffTimer > 0 && st.gambleBuff === 'damage') {
    mult *= 1 + COMMANDER_SPECS.jack.buffDmgBonus;
  }
  if (id === 'zero' && st && st.counterRole >= 0 && a.role === st.counterRole && target && target.role === st.scannedEnemyRole) {
    mult *= 1 + COMMANDER_SPECS.zero.counterDmgBonus;
  }
  if (id === 'ares') {
    const missingRatio = Math.max(0, (sim.castleMaxHp[side] - sim.castleHp[side]) / Math.max(1, sim.castleMaxHp[side]));
    const stacks = Math.floor(missingRatio * 10);
    if (stacks > 0) mult *= 1 + stacks * COMMANDER_SPECS.ares.atkPerStack;
  }
  if (id === 'brokk' && a.isTroll && a.brokkEmpower) {
    mult *= 1 + COMMANDER_SPECS.brokk.empowerBonus;
  }
  if (id === 'huoqu') {
    if (a.role === Role.Cavalry && againstCastle) {
      mult *= 1 + COMMANDER_SPECS.huoqu.cavVsCastlePenalty;
    }
    if (a.role === Role.Bow && target && target.markKind === MARK_KIND.HuoquBreak && target.markTimer > 0) {
      mult *= 1 + COMMANDER_SPECS.huoqu.bowVsMarkBonus;
    }
  }

  return mult;
}

export function getDamageIncomingMult(sim, target, opts = {}) {
  const { magic = false, arrow = false, fromLeft = false } = opts;
  const side = target.leftSide ? 0 : 1;
  const attackerSide = fromLeft ? 0 : 1;
  const id = getCmdId(sim, side);
  const attackerId = getCmdId(sim, attackerSide);
  const st = getState(sim, side);
  let mult = 1.0;

  // Barton: +3% DR per alive friendly shield (max 5 = 15%)
  if (id === 'barton' && target.role === Role.Shield && !target.isTroll) {
    const shields = Math.min(
      COMMANDER_SPECS.barton.passiveDrMaxStacks,
      countAliveRole(getTeam(sim, side), Role.Shield, { excludeTroll: true })
    );
    mult *= 1 - shields * COMMANDER_SPECS.barton.passiveDrPerShield;
  }

  // Grom: dormant -15% damage taken
  if (id === 'grom' && st && st.dormant) {
    mult *= 1 - COMMANDER_SPECS.grom.dormantDr;
  }

  // Brokk: troll gets -4% dmg per nearby shield (max -24%)
  if (id === 'brokk' && target.isTroll) {
    const near = countNearbyShieldsForTroll(sim, target);
    const maxReduction = sim.commanderSpecOverrides?.brokk?.trollDrMax ?? COMMANDER_SPECS.brokk.trollDrMax;
    const dr = Math.min(maxReduction, near * COMMANDER_SPECS.brokk.trollDrPerShield);
    mult *= 1 - dr;
  }

  // Liguang: bows NOT behind shield take +15% ranged dmg
  if (id === 'liguang' && arrow && target.role === Role.Bow && !isBowBehindShield(sim, target)) {
    mult *= 1 + COMMANDER_SPECS.liguang.exposedRangedPenalty;
  }

  // Gabriel: unshielded shields take +15% magic dmg
  if (
    id === 'gabriel' &&
    magic &&
    target.role === Role.Shield &&
    !target.isTroll &&
    (target.protectionTimer <= 0 || target.protectionHp <= 0)
  ) {
    mult *= 1 + COMMANDER_SPECS.gabriel.unshieldedMagicPenalty;
  }

  // Elsa: bow vs frozen -> Shatter (+40% dmg), bow vs non-frozen -> -15% dmg
  if (attackerId === 'elsa' && arrow) {
    if (target.freezeTimer > 0) {
      mult *= 1 + COMMANDER_SPECS.elsa.shatterDmgBonus;
    } else {
      mult *= 1 + COMMANDER_SPECS.elsa.nonFrozenPenalty;
    }
  }

  // Draco armor shred debuff (-15% armor -> +15% dmg taken)
  if (target.armorShredTimer > 0) {
    mult *= 1 + COMMANDER_SPECS.draco.armorShredRatio;
  }

  return mult;
}

export function getCastleDamageIncomingMult(sim, side) {
  const id = getCmdId(sim, side);
  if (id === 'ares') {
    const ratio = sim.castleHp[side] / Math.max(1, sim.castleMaxHp[side]);
    if (ratio <= COMMANDER_SPECS.ares.rageThreshold) {
      return 1 + COMMANDER_SPECS.ares.castleVulnBonus;
    }
  }
  return 1.0;
}

export function getHealAmountMult(sim, healer, target) {
  let mult = 1.0;
  if (healer) {
    const side = healer.leftSide ? 0 : 1;
    if (getCmdId(sim, side) === 'clara' && healer.role === Role.Mage) {
      mult *= 1 + COMMANDER_SPECS.clara.healBonus;
    }
  }
  // Vick: 3 stacks of poison -> -45% healing received
  if (target && (target.poisonStacks || 0) >= COMMANDER_SPECS.vick.poisonMaxStacks && target.poisonTicks > 0) {
    mult *= 1 + COMMANDER_SPECS.vick.poisonFullHealPenalty;
  }
  return mult;
}

export function getShieldRecoilMult(sim, unit) {
  const side = unit.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);

  // Barton Anvil Wall: immune to knockback
  if (id === 'barton' && unit.role === Role.Shield && !unit.isTroll && st && st.anvilWallTimer > 0) {
    return 0.0;
  }
  // Ares Blood Rage: immune to knockback
  if (id === 'ares' && st && st.bloodRageTimer > 0) {
    return 0.0;
  }
  // Brokk: shields near troll get -60% knockback
  if (id === 'brokk' && isShieldNearTroll(sim, unit)) {
    return 1 - COMMANDER_SPECS.brokk.shieldKbReduction;
  }
  return 1.0;
}

export function getShieldArrowBlockChance(sim, shield) {
  const side = shield.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);
  if (id === 'liguang' && st && st.holdShieldTimer > 0 && shield.role === Role.Shield && !shield.isTroll) {
    return COMMANDER_SPECS.liguang.holdBlockChance;
  }
  if (sim.isStrategyActive(side, Strategy.IronWall)) return 0.9;
  return 0.0;
}

export function isCavalryIgnoringShields(sim, cav) {
  const side = cav.leftSide ? 0 : 1;
  if (sim.isStrategyActive(side, Strategy.IronCavalry)) return true;
  const st = getState(sim, side);
  if (!st) return false;
  if (st.id === 'lance' && st.redHornTimer > 0) return true;
  if (st.id === 'huoqu' && st.huoquWindowTimer > 0) return true;
  return false;
}

export function getShieldValueMult(sim, target) {
  const side = target.leftSide ? 0 : 1;
  if (getCmdId(sim, side) === 'gabriel' && target.role === Role.Shield && !target.isTroll) {
    return 1 + COMMANDER_SPECS.gabriel.shieldBonus;
  }
  return 1.0;
}

// ============================================================================
// 5. Event-Driven Combat Hooks
// ============================================================================

export function onShieldBrokenByDamage(sim, unit, attackerSide) {
  const side = unit.leftSide ? 0 : 1;
  if (getCmdId(sim, side) !== 'gabriel') return;
  if (unit.role !== Role.Shield || unit.isTroll) return;
  if (unit.shieldSource !== SHIELD_SOURCE.Mage && unit.shieldSource !== SHIELD_SOURCE.GabrielCurtain) return;

  const spec = COMMANDER_SPECS.gabriel;
  const dmg = unit.shieldSource === SHIELD_SOURCE.GabrielCurtain ? spec.shockCurtainDmg : spec.shockMagicShieldDmg;
  unit.shieldSource = SHIELD_SOURCE.None;

  const enemy = getEnemyTeam(sim, side);
  const ux = unit.x;
  const uy = sim._hitY(unit);
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
    if (Math.abs(e.x - ux) > spec.shockRadius) continue;
    sim._damageUnit(e, dmg, side === 0, true, false);
    if (e.alive) {
      e.slowTimer = Math.max(e.slowTimer, spec.shockSlowDur);
      if (e.knockbackRecovery <= 0) {
        const dir = e.x >= ux ? 1 : -1;
        e.knockbackVelocity = dir * spec.shockKb * sim._shieldRecoil(e);
        e.knockbackTimer = 0.3;
        e.knockbackRecovery = 0.65;
      }
    }
  }
  sim._spawnBlast(ux, uy, spec.shockRadius);
  sim._addPopup(ux, uy - 22, '魔盾共振!');
  sim._emit('commander_skill', {
    side,
    commanderId: 'gabriel',
    skillName: '魔盾共振',
    color: '#3b82f6',
    x: ux,
    y: uy,
    radius: spec.shockRadius,
    kind: 'arcane_curtain',
  });
}

export function onBeforeUnitDeath(sim, unit) {
  const side = unit.leftSide ? 0 : 1;
  const st = getState(sim, side);
  if (
    st &&
    st.id === 'clara' &&
    st.sanctuaryTimer > 0 &&
    !unit.sanctuarySaved &&
    unit.garrisonSlot < 0 &&
    Math.abs(unit.x - st.sanctuaryX) <= COMMANDER_SPECS.clara.sanctuaryRadius
  ) {
    unit.sanctuarySaved = true;
    unit.hp = 1;
    // WeaponBonus: 8 shield for 2s
    unit.protectionHp = Math.max(unit.protectionHp, COMMANDER_SPECS.clara.saveShieldHp);
    unit.protectionTimer = Math.max(unit.protectionTimer, COMMANDER_SPECS.clara.saveShieldDur);
    unit.shieldSource = SHIELD_SOURCE.ClaraSave;
    unit.healFlash = 0.6;
    sim._addPopup(unit.x, sim._hitY(unit) - 20, '圣光庇护!');
    sim._emit('ward', { side, x: unit.x, y: sim._hitY(unit), enhanced: true });
    return true; // Prevent death
  }
  return false;
}

export function onUnitDeath(sim, unit, killerSide) {
  const side = unit.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);

  // Clara: Martyr's Hymn heals allies within 40 for 8 HP
  if (id === 'clara' && unit.garrisonSlot < 0) {
    const spec = COMMANDER_SPECS.clara;
    const team = getTeam(sim, side);
    let healed = false;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const ally = team[i];
      if (!ally.alive || ally === unit || ally.garrisonSlot >= 0) continue;
      if (Math.abs(ally.x - unit.x) <= spec.martyrRange) {
        sim._healUnit(ally, spec.martyrHeal);
        ally.healFlash = 0.4;
        healed = true;
      }
    }
    if (healed) {
      sim._emit('heal', { side, x: unit.x, y: sim._hitY(unit), amount: spec.martyrHeal });
    }
  }

  // Vick: Plague Spread when poisoned enemy dies
  if (killerSide === 0 || killerSide === 1) {
    const killerId = getCmdId(sim, killerSide);
    if (killerId === 'vick' && unit.poisonTicks > 0) {
      const spec = COMMANDER_SPECS.vick;
      const alliesOfDead = getTeam(sim, side);
      let spread = 0;
      for (let i = 0; i < TEAM_SIZE && spread < spec.plagueMaxTargets; i++) {
        const nearby = alliesOfDead[i];
        if (!nearby.alive || nearby === unit || nearby.garrisonSlot >= 0 || nearby.role === Role.DragonRider) continue;
        if (Math.abs(nearby.x - unit.x) <= spec.plagueRange) {
          applyPoisonStack(nearby, 1, spec.poisonStackDur, spec.poisonDpsPerStack);
          sim._addPopup(nearby.x, sim._hitY(nearby) - 16, '瘟疫传染');
          spread++;
        }
      }
    }
  }
}

export function onShieldBlockArrow(sim, shield) {
  const side = shield.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);

  // Brokk: weaponBonus — shield in symbiosis blocking arrow empowers nearest troll +15% next swing
  if (id === 'brokk' && isShieldNearTroll(sim, shield)) {
    const team = getTeam(sim, side);
    let nearestTroll = null;
    let bestDist = Infinity;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const u = team[i];
      if (u.alive && u.isTroll) {
        const d = Math.abs(u.x - shield.x);
        if (d < bestDist) {
          bestDist = d;
          nearestTroll = u;
        }
      }
    }
    if (nearestTroll) nearestTroll.brokkEmpower = true;
  }

  // Liguang: shield block triggers nearest behind-shield bow to counter-shot (+20% speed)
  if (id === 'liguang') {
    const spec = COMMANDER_SPECS.liguang;
    const team = getTeam(sim, side);
    const dir = shield.leftSide ? 1 : -1;
    let bestBow = null;
    let bestDist = Infinity;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const b = team[i];
      if (!b.alive || b.role !== Role.Bow || b.garrisonSlot >= 0 || b.coverFireCd > 0) continue;
      const behind = (shield.x - b.x) * dir;
      if (behind >= 0 && behind <= spec.behindShieldRange && behind < bestDist) {
        bestDist = behind;
        bestBow = b;
      }
    }
    if (bestBow) {
      const fired = fireBonusArrowFromBow(sim, bestBow, { speedMult: 1 + spec.counterArrowSpeedBonus });
      if (fired) {
        bestBow.coverFireCd = st && st.holdShieldTimer > 0 ? spec.counterShotSkillCd : spec.counterShotCd;
      }
    }
  }
}

export function onMeleeDamageTaken(sim, defender, attacker, rawDamage) {
  if (!defender || !attacker || !attacker.alive) return;
  const side = defender.leftSide ? 0 : 1;
  const st = getState(sim, side);

  // Barton: Anvil Wall reflects 25% melee damage + small knockback while shield holds
  if (
    st &&
    st.id === 'barton' &&
    st.anvilWallTimer > 0 &&
    defender.role === Role.Shield &&
    !defender.isTroll &&
    defender.protectionTimer > 0 &&
    defender.protectionHp > 0 &&
    defender.shieldSource === SHIELD_SOURCE.BartonAnvil
  ) {
    const spec = COMMANDER_SPECS.barton;
    const reflect = Math.max(1, Math.round(rawDamage * spec.anvilReflectRatio));
    sim._damageUnit(attacker, reflect, defender.leftSide, false, false);
    if (attacker.alive && attacker.knockbackRecovery <= 0) {
      const dir = attacker.x >= defender.x ? 1 : -1;
      attacker.knockbackVelocity = dir * spec.anvilReflectKb * sim._shieldRecoil(attacker);
      attacker.knockbackTimer = 0.22;
      attacker.knockbackRecovery = 0.55;
    }
  }
}

export function onBasicAttackHit(sim, attacker, target, dealtDamage, { charge = false, magic = false, arrow = false } = {}) {
  if (!attacker || !target) return;
  const side = attacker.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  const st = getState(sim, side);

  // Ares: Blood Rage lifesteal (15%) + low-HP melee +4 fire dmg
  if (id === 'ares' && st && st.bloodRageTimer > 0 && dealtDamage > 0) {
    const spec = COMMANDER_SPECS.ares;
    let totalDmg = dealtDamage;
    if (
      (attacker.role === Role.Shield || attacker.role === Role.Cavalry) &&
      attacker.hp * 2 < attacker.maxHp &&
      target.alive
    ) {
      const previousHp = target.hp;
      sim._damageUnit(target, spec.lowHpBonusFire, attacker.leftSide, false, false);
      totalDmg += Math.max(0, previousHp - target.hp);
    }
    const heal = Math.max(1, Math.round(totalDmg * spec.lifestealRatio));
    sim._healUnit(attacker, heal);
  }

  // Jack: weaponBonus — next attack applies random Fire/Ice/Poison
  if (attacker.gambleNextElement >= 0 && dealtDamage > 0) {
    const elem = attacker.gambleNextElement;
    attacker.gambleNextElement = -1;
    if (!target.alive) return;
    if (elem === MagicElement.Fire) {
      if (target.burnTicks === 0) target.burnTickTimer = 1.0;
      target.burnTicks = Math.max(target.burnTicks, 3);
    } else if (elem === MagicElement.Ice && target.freezeImmuneTimer <= 0) {
      target.freezeTimer = Math.max(target.freezeTimer, 1.2);
      target.slowTimer = Math.max(target.slowTimer, 2.0);
    } else if (elem === MagicElement.Poison) {
      applyPoisonStack(target, 1, 4.0, 2);
    }
  }

  // Lance: charge hit ignites 3s; charge kill heals 15 HP
  if (id === 'lance' && attacker.role === Role.Cavalry && charge) {
    const spec = COMMANDER_SPECS.lance;
    if (target.alive) {
      if (target.burnTicks === 0) target.burnTickTimer = 1.0;
      target.burnTicks = Math.max(target.burnTicks, spec.chargeIgniteTicks);
    } else {
      sim._healUnit(attacker, spec.chargeKillHeal);
      attacker.healFlash = 0.45;
    }
  }

  // Freya: cav consuming aerial mark (+45% already in dmg mult; consume mark & heal 10 if killed)
  if (id === 'freya' && attacker.role === Role.Cavalry && target.markKind === MARK_KIND.FreyaAerial && target.markTimer > 0) {
    target.markKind = MARK_KIND.None;
    target.markTimer = 0;
    if (!target.alive) {
      sim._healUnit(attacker, COMMANDER_SPECS.freya.markKillHeal);
      attacker.healFlash = 0.45;
    }
  }

  // Huoqu: cav charge applies Break Mark; first mark in window triggers bow volley
  if (id === 'huoqu' && attacker.role === Role.Cavalry && charge && target.alive) {
    const spec = COMMANDER_SPECS.huoqu;
    const inWindow = st && st.huoquWindowTimer > 0;
    target.markKind = MARK_KIND.HuoquBreak;
    target.markTimer = inWindow ? spec.markSkillDur : spec.markBaseDur;
    sim._recordHuoquMark?.();
    sim._addPopup(target.x, sim._hitY(target) - 18, '破阵标记');
    if (inWindow && !st.huoquTriggered) {
      st.huoquTriggered = true;
      const team = getTeam(sim, side);
      for (let i = 0; i < TEAM_SIZE; i++) {
        const b = team[i];
        if (b.alive && b.role === Role.Bow) {
          fireBonusArrowFromBow(sim, b, { targetOverride: target, huoquVolley: true });
        }
      }
    }
  }

  if (magic && attacker.role === Role.Mage) {
    let enhanced = false;
    if (id === 'tesla') {
      attacker.shotCount++;
      enhanced = attacker.shotCount % COMMANDER_SPECS.tesla.chainEveryN === 0;
    }
    if (enhanced || sim.getUnitMagicElement(attacker) === MagicElement.Thunder) {
      triggerChainLightning(sim, side, target, dealtDamage, null, enhanced);
    }
  }

  // Merlin: first mage attack inside Astral Circle slows target 20% for 2s
  if (
    id === 'merlin' &&
    magic &&
    attacker.role === Role.Mage &&
    st &&
    st.starZoneTimer > 0 &&
    !attacker.starZoneSlowUsed &&
    Math.abs(attacker.x - st.starZoneX) <= COMMANDER_SPECS.merlin.circleRadius
  ) {
    attacker.starZoneSlowUsed = true;
    if (target.alive) target.slowTimer = Math.max(target.slowTimer, COMMANDER_SPECS.merlin.circleSlowDur);
  }

  // Grom: troll every 3rd swing knocks back nearby enemies
  if (id === 'grom' && attacker.isTroll) {
    attacker.shotCount = (attacker.shotCount || 0) + 1;
    if (attacker.shotCount % 3 === 0) {
      const enemy = getEnemyTeam(sim, side);
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
        if (Math.abs(e.x - attacker.x) <= COMMANDER_SPECS.grom.trollKnockbackRange && e.knockbackRecovery <= 0) {
          e.knockbackVelocity = attacker.facing * 115 * sim._shieldRecoil(e);
          e.knockbackTimer = 0.35;
          e.knockbackRecovery = 0.7;
        }
      }
      sim._addPopup(attacker.x, attacker.groundY - 34, '苍岩震击!');
    }
  }

  // Brokk: consume empower after troll swing
  if (id === 'brokk' && attacker.isTroll && attacker.brokkEmpower) {
    attacker.brokkEmpower = false;
  }
}

export function onArrowImpactUnit(sim, arrow, victim, prevHp) {
  if (!arrow || !victim || arrow.fromDragon) return;
  const attackerSide = arrow.fromLeft ? 0 : 1;
  const id = getCmdId(sim, attackerSide);
  if (id === 'huoqu') sim._recordHuoquVolleyImpact?.(arrow, victim, prevHp);
  if ((id === 'ares' || id === 'jack') && victim.hp < prevHp && arrow.shooterSerial) {
    const bow = getTeam(sim, attackerSide).find(unit => unit.alive && unit.spawnSerial === arrow.shooterSerial) ??
      sim.fieldSpectators?.find(unit => unit.alive && unit.spawnSerial === arrow.shooterSerial);
    if (bow) onBasicAttackHit(sim, bow, victim, prevHp - victim.hp);
  }

  // Ignis: fire arrow leaves Scorch
  if (id === 'ignis' && arrow.kind === ArrowKind.Fire) {
    const spec = COMMANDER_SPECS.ignis;
    const isRain = sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm;
    const dur = spec.scorchDur * (isRain ? 1 - spec.rainDurPenalty : 1);
    spawnGroundZone(sim, attackerSide, 'scorch', victim.x, spec.scorchRadius, dur, spec.scorchDps);
  }

  // Elsa: Shatter frozen target (unfreeze + Absolute Zero ice ring slow) & Frost stacks on normal arrows
  if (id === 'elsa' && victim.hp < prevHp) {
    const spec = COMMANDER_SPECS.elsa;
    if (victim.freezeTimer > 0) {
      const wasAbsZero = victim.absoluteZeroFreeze;
      victim.freezeTimer = 0;
      victim.absoluteZeroFreeze = false;
      victim.freezeImmuneTimer = Math.max(victim.freezeImmuneTimer, 1.2);
      sim._addPopup(victim.x, sim._hitY(victim) - 20, '碎冰!');
      if (wasAbsZero) {
        const enemy = getTeam(sim, victim.leftSide ? 0 : 1);
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - victim.x) <= spec.shatterSlowRadius) {
            e.slowTimer = Math.max(e.slowTimer, spec.shatterSlowDur);
          }
        }
      }
    } else if (arrow.kind === ArrowKind.Normal && victim.alive) {
      if (victim.frostTimer <= 0) victim.frostStacks = 0;
      victim.frostStacks = (victim.frostStacks || 0) + 1;
      victim.frostTimer = spec.frostWindow;
      if (victim.frostStacks >= spec.frostTriggerStacks && victim.freezeImmuneTimer <= 0) {
        victim.frostStacks = 0;
        victim.frostTimer = 0;
        victim.freezeTimer = spec.frostFreezeBase * (1 + spec.freezeDurBonus);
        victim.drawing = false;
        victim.chargeDistance = 0;
        sim._addPopup(victim.x, sim._hitY(victim) - 18, '霜印冻结');
      }
    }
  }

  // Vick: normal poison arrow extends existing poison by 1s (2s cd)
  if (id === 'vick' && arrow.kind === ArrowKind.Poison && victim.alive && victim.hp < prevHp) {
    const spec = COMMANDER_SPECS.vick;
    if (victim.poisonTicks <= 0 || victim.poisonStacks <= 0) {
      applyPoisonStack(victim, 1, spec.poisonStackDur, spec.poisonDpsPerStack);
    } else if (victim.poisonExtendCd <= 0) {
      victim.poisonTicks += Math.ceil(spec.extendDur);
      victim.poisonExtendCd = spec.extendCd;
    }
  }

  // Huoqu: bow killing Break-Marked target gets -30% next reload
  if (id === 'huoqu' && !victim.alive && victim.markKind === MARK_KIND.HuoquBreak && arrow.shooterSerial) {
    const team = getTeam(sim, attackerSide);
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && team[i].spawnSerial === arrow.shooterSerial) {
        team[i].huoquFastReload = true;
        break;
      }
    }
  }
}

export function onDragonDiveHit(sim, dragon, victim, impactX) {
  const side = dragon.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);

  // Ignis: dragon breath leaves Scorch
  if (id === 'ignis' && !victim) {
    const spec = COMMANDER_SPECS.ignis;
    const isRain = sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm;
    const dur = spec.scorchDur * (isRain ? 1 - spec.rainDurPenalty : 1);
    spawnGroundZone(sim, side, 'scorch', impactX, spec.scorchRadius, dur, spec.scorchDps);
  }

  if (!victim || !victim.alive) return;

  // Draco: armor shred 4s + fear stun 1s if forcedDive
  if (id === 'draco') {
    victim.armorShredTimer = COMMANDER_SPECS.draco.armorShredDur;
    if (dragon.forcedDive) {
      victim.paralyzeTimer = Math.max(victim.paralyzeTimer || 0, COMMANDER_SPECS.draco.diveFearDur);
    }
  }

  // Freya: mark ground enemy 4s (6s if forcedDiveMark)
  if (id === 'freya') {
    victim.markKind = MARK_KIND.FreyaAerial;
    victim.markTimer = dragon.forcedDiveMark
      ? COMMANDER_SPECS.freya.markSkillDur
      : COMMANDER_SPECS.freya.markBaseDur;
  }
}

export function onDragonAirKill(sim, dragon) {
  const side = dragon.leftSide ? 0 : 1;
  if (getCmdId(sim, side) === 'draco') {
    dragon.reloadTimer = 0;
  }
}

export function onTrollThrowHitCastle(sim, fromLeft, castleX) {
  const side = fromLeft ? 0 : 1;
  if (getCmdId(sim, side) !== 'ug') return;
  const spec = COMMANDER_SPECS.ug;
  const enemy = getEnemyTeam(sim, side);
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
    if (Math.abs(e.x - castleX) <= spec.throwSplashRadius) {
      sim._damageUnit(e, spec.throwSplashDmg, fromLeft, false, false);
    }
  }
  spawnGroundZone(sim, side, 'poisonMud', castleX, spec.poisonMudRadius, spec.poisonMudDur, 2);
}

export function onThunderBoltHits(sim, side, struckUnits, baseDamage) {
  if (getCmdId(sim, side) !== 'tesla' || !struckUnits || struckUnits.length === 0) return;
  const exclude = new Set(struckUnits);
  triggerChainLightning(sim, side, struckUnits[0], baseDamage, exclude, true);
}

export function onStrategyCast(sim, side, strategyId, isCopied = false) {
  // Zero records enemy's last non-copied strategy
  const enemySide = 1 - side;
  const enemySt = getState(sim, enemySide);
  if (!isCopied && enemySt && enemySt.id === 'zero') {
    enemySt.enemyLastStrategy = strategyId;
    enemySt.enemyLastStrategyAt = sim.battleTime;
  }
  // Clara resets holyHealCleansed tracking per HolyHeal cast
  if (strategyId === Strategy.HolyHeal && getCmdId(sim, side) === 'clara') {
    const team = getTeam(sim, side);
    for (let i = 0; i < TEAM_SIZE; i++) {
      team[i].holyHealCleansed = false;
    }
  }
}

export function onWeatherChanged(sim, newWeather, isCommanderSkill = false, casterSide = -1) {
  for (let side = 0; side < 2; side++) {
    const st = getState(sim, side);
    if (!st || st.id !== 'jack') continue;
    st.weatherStableTimer = 0;
    const spec = COMMANDER_SPECS.jack;
    const popGain = isCommanderSkill && side === casterSide ? spec.skillPopGain : spec.naturalPopGain;
    sim.reservePopulation[side] = Math.min(POOL_CAP, sim.reservePopulation[side] + popGain);

    const roll = sim._nextRand() % 3;
    const buffs = ['speed', 'damage', 'shield'];
    const team = getTeam(sim, side);
    for (const unit of team) {
      if (unit.shieldSource !== SHIELD_SOURCE.JackGamble) continue;
      unit.protectionHp = 0;
      unit.protectionTimer = 0;
      unit.shieldSource = SHIELD_SOURCE.None;
    }
    st.gambleBuff = buffs[roll];
    st.gambleBuffTimer = spec.buffDur;
    if (st.gambleBuff === 'shield') {
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.protectionHp > spec.buffShieldHp) continue;
        u.protectionHp = Math.max(u.protectionHp, spec.buffShieldHp);
        u.protectionTimer = Math.max(u.protectionTimer, spec.buffDur);
        u.shieldSource = SHIELD_SOURCE.JackGamble;
      }
    }
    const label = st.gambleBuff === 'speed' ? '顺风加速' : st.gambleBuff === 'damage' ? '顺风增伤' : '顺风护盾';
    sim._addPopup(sim.getCastleX(side === 0), 160, `${label} +${popGain}人口`);
  }
}

export function getArrowSpeedMult(sim, bow) {
  const side = bow.leftSide ? 0 : 1;
  if (getCmdId(sim, side) === 'temur') {
    const tailwind = sim.getBattleWind() * (bow.leftSide ? 1 : -1);
    if (tailwind > 0.05) return 1 + COMMANDER_SPECS.temur.tailwindArrowSpeedBonus;
  }
  return 1.0;
}

export function getBreathRadiusMult(sim, dragon) {
  const side = dragon.leftSide ? 0 : 1;
  if (getCmdId(sim, side) === 'draco' && dragon.forcedDive) {
    return 1 + COMMANDER_SPECS.draco.diveRadiusBonus;
  }
  return 1.0;
}

export function getTrollGrabCooldownMult(sim, troll) {
  const side = troll.leftSide ? 0 : 1;
  const st = getState(sim, side);
  if (st && st.id === 'ug' && st.trollFrenzyTimer > 0) {
    return 1 - COMMANDER_SPECS.ug.frenzyGrabCdReduction;
  }
  return 1.0;
}

export function getTrollThrowDistanceMult(sim, fromLeft) {
  if (getCmdId(sim, fromLeft ? 0 : 1) === 'ug') {
    return 1 + COMMANDER_SPECS.ug.throwDistBonus;
  }
  return 1.0;
}

export function resolveBowShotModifiers(sim, bow, baseKind) {
  const side = bow.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  let kind = baseKind;
  let sniper = false;
  let damageMult = 1.0;

  if (bow.garrisonSlot < 0) {
    bow.shotCount = (bow.shotCount || 0) + 1;
    if (id === 'robin' && bow.shotCount % COMMANDER_SPECS.robin.sniperEveryN === 0) {
      sniper = true;
      damageMult *= 1 + COMMANDER_SPECS.robin.sniperDmgBonus;
    }
    if (id === 'ignis' && kind === ArrowKind.Normal && bow.shotCount % COMMANDER_SPECS.ignis.fireEveryN === 0) {
      kind = ArrowKind.Fire;
    }
  }
  // Consume Huoqu fast reload buff on shot
  if (bow.huoquFastReload) {
    bow.huoquFastReload = false;
  }
  return { kind, sniper, damageMult, speedMult: getArrowSpeedMult(sim, bow) };
}

export function getCommanderTargetPriorityOffset(sim, attacker, target) {
  const side = attacker.leftSide ? 0 : 1;
  const id = getCmdId(sim, side);
  let offset = 0;

  // Freya: cav prioritize aerial-marked targets
  if (id === 'freya' && attacker.role === Role.Cavalry && target.markKind === MARK_KIND.FreyaAerial && target.markTimer > 0) {
    offset -= 140;
  }
  // Huoqu: bows prioritize break-marked targets
  if (id === 'huoqu' && attacker.role === Role.Bow && target.markKind === MARK_KIND.HuoquBreak && target.markTimer > 0 &&
      Math.abs(target.x - attacker.x) <= sim._attackRange(attacker, target.x >= attacker.x ? 1 : -1)) {
    offset -= 140;
  }
  // Robin: bows prioritize eagle-marked bow/mage targets
  if (id === 'robin' && attacker.role === Role.Bow && target.markKind === MARK_KIND.RobinEagle && target.markTimer > 0) {
    offset -= 160;
  }
  return offset;
}

export function pickUgFrenzyGrabTarget(sim, troll, opponents, range) {
  const side = troll.leftSide ? 0 : 1;
  const st = getState(sim, side);
  if (!st || st.id !== 'ug' || st.trollFrenzyTimer <= 0) return null;
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = opponents[i];
    if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider || e.isTroll) continue;
    const d = Math.abs(e.x - troll.x);
    if (d > range) continue;
    if (e.poisonTicks > 0 && d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

export function tryHawkeGateIntercept(sim, arrow, targetSide) {
  if (getCmdId(sim, targetSide) !== 'hawke') return false;
  const gateX = sim.getCastleX(targetSide === 0);
  if (Math.abs(arrow.x - gateX) > COMMANDER_SPECS.hawke.gateInterceptRange) return false;
  const team = getTeam(sim, targetSide);
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0 || u.role !== Role.Shield || u.isTroll) continue;
    if (u.wallInterceptCd > 0) continue;
    if (Math.abs(u.x - gateX) <= COMMANDER_SPECS.hawke.gateInterceptRange) {
      u.wallInterceptCd = COMMANDER_SPECS.hawke.gateInterceptCd;
      u.blockFlash = 0.25;
      sim._addPopup(u.x, sim._hitY(u) - 18, '拦箭');
      sim._emit('shield_block', { x: u.x, y: sim._hitY(u), laneOffset: u.laneOffset, facing: u.facing, ironWall: true });
      return true;
    }
  }
  return false;
}

// ============================================================================
// 6. Active Commander Skill Status & Casting (All 24 Commanders)
// ============================================================================

export function getCommanderSkillStatus(sim, side) {
  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  const st = getState(sim, side);
  if (!cmd || !st) {
    return {
      commanderId: null,
      skillName: '',
      cooldown: 0,
      maxCooldown: 0,
      ready: false,
      active: false,
      activeRemaining: 0,
      disabledReason: '未选择统帅',
      color: '#64748b',
    };
  }

  const spec = COMMANDER_SPECS[id];
  const maxCooldown = spec.cooldown;
  const cooldown = Math.max(0, st.skillCooldown);
  const activeRemaining = Math.max(0, st.skillActiveTimer);
  const active = activeRemaining > 0;
  let disabledReason = '';

  if (sim.paused || sim.state !== RunState.Fighting || sim.castleHp[side] <= 0) {
    disabledReason = '当前无法释放';
  } else if (cooldown > 0) {
    disabledReason = `冷却 ${cooldown.toFixed(1)}s`;
  } else {
    const team = getTeam(sim, side);
    if (id === 'grom' && st.dormant) {
      disabledReason = '沉眠中（45秒或城堡≤60%苏醒）';
    } else if (id === 'draco' && countAliveRole(team, Role.DragonRider) === 0) {
      disabledReason = '需要至少 1 名龙骑在场';
    } else if (id === 'freya' && (countAliveRole(team, Role.DragonRider) === 0 || countAliveRole(team, Role.Cavalry) === 0)) {
      disabledReason = '需要龙骑与骑兵同时在场';
    } else if (id === 'brokk' && countAliveRole(team, Role.Shield, { excludeTroll: true }) === 0) {
      disabledReason = '需要至少 1 名盾兵在场';
    } else if (id === 'ares' && sim.castleHp[side] / Math.max(1, sim.castleMaxHp[side]) > spec.rageThreshold) {
      disabledReason = '城堡生命需 ≤ 30%';
    } else if (id === 'zero') {
      const canCopy =
        st.enemyLastStrategy >= 0 &&
        sim.battleTime - st.enemyLastStrategyAt <= spec.copyWindow &&
        !sim.isStrategyActive(side, st.enemyLastStrategy) &&
        sim.strategyPoints[side] >= Math.ceil(STRATEGY_META[st.enemyLastStrategy].cost * spec.copyCostRatio);
      const canFinishCounter = st.counterRole >= 0 && Boolean(sim.training[side]?.[st.counterRole]?.active);
      if (!canCopy && !canFinishCounter) {
        disabledReason = '无可复制策略或训练中的克制兵种';
      }
    }
  }

  return {
    commanderId: id,
    skillName: cmd.commanderSkill.name,
    cooldown,
    maxCooldown,
    ready: !disabledReason,
    active,
    activeRemaining,
    disabledReason,
    color: cmd.color,
  };
}

export function getCommanderHudState(sim, side) {
  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  const st = getState(sim, side);
  if (!cmd || !st) {
    return {
      commanderId: null,
      name: '',
      title: '',
      fullName: '',
      color: '#64748b',
      accent: '#cbd5e1',
      faction: '',
      passiveName: '',
      passiveStatus: '',
      stacks: 0,
      activeSkillName: '',
      activeRemaining: 0,
      tacticLabel: '',
    };
  }

  let passiveStatus = cmd.passiveSkill.name;
  let stacks = 0;
  const team = getTeam(sim, side);

  if (id === 'barton') {
    stacks = Math.min(5, countAliveRole(team, Role.Shield, { excludeTroll: true }));
    passiveStatus = `铁壁 ${stacks}层 (-${stacks * 3}%)`;
  } else if (id === 'grom') {
    passiveStatus = st.dormant ? `沉眠中 (${Math.max(0, Math.ceil(45 - sim.battleTime))}s)` : '大地已苏醒';
  } else if (id === 'merlin') {
    stacks = st.starlightStacks;
    passiveStatus = `星辉 ${stacks}层 (+${stacks * 5}%)`;
  } else if (id === 'ares') {
    stacks = Math.floor(Math.max(0, (sim.castleMaxHp[side] - sim.castleHp[side]) / Math.max(1, sim.castleMaxHp[side])) * 10);
    passiveStatus = `怒意 ${stacks}层 (+${stacks * 5}%)`;
  } else if (id === 'zero') {
    passiveStatus = st.counterRole >= 0 ? `克制:${ROLE_META[st.counterRole].nameZh}` : '扫描中';
  } else if (id === 'jack') {
    const map = { speed: '加速', damage: '增伤', shield: '护盾' };
    passiveStatus = st.gambleBuffTimer > 0 && map[st.gambleBuff] ? `加注:${map[st.gambleBuff]}` : '待变天';
  } else if (id === 'temur') {
    const tw = sim.getBattleWind() * (side === 0 ? 1 : -1);
    passiveStatus = tw > 0.05 ? '顺风狼群' : tw < -0.05 ? '逆风拉扯' : '微风';
  } else if (id === 'leah') {
    passiveStatus = sim.battleTime < 45 ? `速推期 (${Math.ceil(45 - sim.battleTime)}s)` : '后继乏力';
  }

  return {
    commanderId: id,
    name: cmd.name,
    title: cmd.title,
    fullName: cmd.fullName,
    color: cmd.color,
    accent: cmd.accent,
    faction: cmd.faction,
    passiveName: cmd.passiveSkill.name,
    passiveStatus,
    stacks,
    activeSkillName: cmd.commanderSkill.name,
    activeRemaining: Math.max(0, st.skillActiveTimer),
    tacticLabel: st.aiTacticLabel || '',
  };
}

export function castCommanderSkill(sim, side, { freeBypass = false } = {}) {
  const status = getCommanderSkillStatus(sim, side);
  if (!freeBypass && !status.ready) return false;

  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  const st = getState(sim, side);
  const spec = COMMANDER_SPECS[id];
  if (!cmd || !st || !spec) return false;

  const team = getTeam(sim, side);
  const enemy = getEnemyTeam(sim, side);
  const isLeft = side === 0;
  let effectX = findFrontlineX(sim, side);
  let effectY = terrainYAt(sim, effectX) - 16;
  let effectRadius = 40;

  const skillCdMult = sim?._cmdMod?.(side)?.skillCooldownMult;
  st.skillCooldown = skillCdMult ? Math.max(4, spec.cooldown * skillCdMult) : spec.cooldown;
  st.skillActiveTimer = spec.skillDuration;

  switch (id) {
    case 'barton': {
      st.anvilWallTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role !== Role.Shield || u.isTroll) continue;
        u.protectionHp = Math.max(u.protectionHp, spec.anvilShieldHp);
        u.protectionTimer = Math.max(u.protectionTimer, spec.skillDuration);
        u.shieldSource = SHIELD_SOURCE.BartonAnvil;
      }
      break;
    }

    case 'clara': {
      st.sanctuaryX = effectX;
      st.sanctuaryTimer = spec.skillDuration;
      st.sanctuaryTick = 0.5;
      effectRadius = spec.sanctuaryRadius;
      for (let i = 0; i < TEAM_SIZE; i++) {
        team[i].sanctuarySaved = false;
      }
      break;
    }

    case 'hawke': {
      const gateX = sim.getCastleX(isLeft);
      effectX = gateX;
      effectY = terrainYAt(sim, gateX) - 24;
      sim.castleHp[side] = Math.min(sim.castleMaxHp[side], sim.castleHp[side] + spec.gateHealCastle);
      sim.strategyTimer[side][Strategy.Fortify] = Math.max(sim.strategyTimer[side][Strategy.Fortify], spec.gateFortifyDur);
      let spawned = 0;
      for (let i = CASTLE_GUARD_COUNT + 1; i < TEAM_SIZE && spawned < 2; i++) {
        if (!team[i].alive) {
          const sx = gateX + (isLeft ? 22 + spawned * 8 : -22 - spawned * 8);
          sim._initializeUnit(team[i], Role.Shield, isLeft, sx);
          team[i].gateGuardTimer = spec.gateGuardDur;
          team[i].deployDust = 0.5;
          spawned++;
        }
      }
      if (spawned > 0) st.skillActiveTimer = Math.max(st.skillActiveTimer, spec.gateGuardDur);
      break;
    }

    case 'grom': {
      const gateX = sim.getCastleX(isLeft) + (isLeft ? 30 : -30);
      effectX = gateX;
      effectY = terrainYAt(sim, gateX) - 24;
      st.earthAwakenTimer = spec.skillDuration;
      spawnFreeTrollAt(sim, side, gateX, spec.awakenTrollHpBonus);
      break;
    }

    case 'robin': {
      st.volleyMarkTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (e.alive && e.garrisonSlot < 0 && (e.role === Role.Bow || e.role === Role.Mage)) {
          e.markKind = MARK_KIND.RobinEagle;
          e.markTimer = spec.skillDuration;
        }
      }
      for (let i = 0; i < TEAM_SIZE; i++) {
        const b = team[i];
        if (b.alive && b.role === Role.Bow) {
          fireBonusArrowFromBow(sim, b, { sniper: true });
        }
      }
      break;
    }

    case 'ignis': {
      const isRain = sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm;
      const dur = spec.skillDuration * (isRain ? 1 - spec.rainDurPenalty : 1);
      st.fireWallTimer = dur;
      st.skillActiveTimer = dur;
      st.fireWallTick = 0.25;
      effectX = GAME_WIDTH / 2;
      effectY = terrainYAt(sim, effectX) - 10;
      effectRadius = spec.fireWallRadius;
      break;
    }

    case 'elsa': {
      effectX = findFrontlineX(sim, 1 - side);
      effectY = terrainYAt(sim, effectX) - 14;
      effectRadius = 58;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
        if (Math.abs(e.x - effectX) <= effectRadius) {
          e.freezeTimer = spec.absoluteZeroFreeze; // Ignores +30% freeze duration bonus
          e.absoluteZeroFreeze = true;
          e.drawing = false;
          e.chargeDistance = 0;
          e.vx = 0;
        }
      }
      break;
    }

    case 'vick': {
      effectX = findFrontlineX(sim, 1 - side);
      effectY = terrainYAt(sim, effectX) - 12;
      effectRadius = spec.cloudRadius;
      st.poisonCloudX = effectX;
      st.poisonCloudTimer = spec.skillDuration;
      st.poisonCloudTick = 0.3;
      break;
    }

    case 'lance': {
      st.redHornTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role !== Role.Cavalry) continue;
        u.chargeCooldown = 0;
        u.chargeDistance = 36;
        u.chargeRefresh = true;
      }
      break;
    }

    case 'kahn': {
      const gateX = sim.getCastleX(isLeft);
      effectX = gateX + (isLeft ? 28 : -28);
      effectY = terrainYAt(sim, effectX) - 14;
      const roles = [Role.Shield, Role.Cavalry, Role.Bow];
      for (const r of roles) {
        const order = sim.training[side][r];
        if (!order.active) continue;
        let slot = null;
        for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE; i++) {
          if (!team[i].alive) {
            slot = team[i];
            break;
          }
        }
        if (!slot) break;
        const spawnX = 44 + sim._randUnit() * 6;
        sim._initializeUnit(slot, r, isLeft, isLeft ? spawnX : GAME_WIDTH - spawnX);
        slot.deployDust = 0.35;
        slot.hasteTimer = spec.hasteDur;
        sim.recruited[side]++;
        order.active = false;
        order.remaining = 0;
      }
      break;
    }

    case 'leah': {
      st.blitzTimer = spec.skillDuration;
      const enemySt = getState(sim, 1 - side);
      if (enemySt) enemySt.blindWallTimer = spec.blitzBlindWallDur;
      break;
    }

    case 'temur': {
      st.windOverrideTimer = spec.skillDuration;
      const enemyFront = findFrontlineX(sim, 1 - side);
      effectX = enemyFront;
      effectY = terrainYAt(sim, enemyFront) - 16;
      const pushDir = isLeft ? 1 : -1;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
        if (Math.abs(e.x - enemyFront) <= 64 && e.knockbackRecovery <= 0) {
          e.knockbackVelocity = pushDir * spec.gustPushKb * sim._shieldRecoil(e);
          e.knockbackTimer = 0.38;
          e.knockbackRecovery = 0.7;
          e.drawing = false;
          e.chargeDistance = 0;
        }
      }
      break;
    }

    case 'tesla': {
      const cluster = findDensestClusterX(enemy, spec.boltRadius);
      effectX = cluster.x >= 0 ? cluster.x : findFrontlineX(sim, 1 - side);
      effectY = terrainYAt(sim, effectX) - 10;
      effectRadius = spec.boltRadius;
      st.teslaTargetX = effectX;
      st.teslaBoltsRemaining = spec.boltsBase + (sim.weather === WeatherKind.Storm ? spec.boltsStormBonus : 0);
      st.teslaBoltTimer = 0;
      break;
    }

    case 'draco': {
      let leadDragon = null;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const d = team[i];
        if (!d.alive || d.role !== Role.DragonRider) continue;
        if (!leadDragon || (isLeft ? d.x > leadDragon.x : d.x < leadDragon.x)) leadDragon = d;
        d.forcedDive = true;
        d.flightPhase = FlightPhase.Dive;
        d.flightTimer = 0.45;
        d.flightStartY = d.flightY;
        d.flightTargetY = Math.max(108, d.groundY - 76);
        d.reloadTimer = 0;
      }
      if (leadDragon) {
        effectX = leadDragon.x;
        effectY = leadDragon.flightY;
        effectRadius = sim._breathRadius(leadDragon);
      }
      break;
    }

    case 'freya': {
      const enemyFront = findFrontlineX(sim, 1 - side);
      let nearestDragon = null;
      let bestDist = Infinity;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const d = team[i];
        if (!d.alive || d.role !== Role.DragonRider) continue;
        const dist = Math.abs(d.x - enemyFront);
        if (dist < bestDist) {
          bestDist = dist;
          nearestDragon = d;
        }
      }
      if (nearestDragon) {
        effectX = nearestDragon.x;
        effectY = nearestDragon.flightY;
        nearestDragon.forcedDive = true;
        nearestDragon.forcedDiveMark = true;
        nearestDragon.flightPhase = FlightPhase.Dive;
        nearestDragon.flightTimer = 0.45;
        nearestDragon.flightStartY = nearestDragon.flightY;
        nearestDragon.flightTargetY = Math.max(108, nearestDragon.groundY - 76);
        nearestDragon.reloadTimer = 0;
      }
      break;
    }

    case 'merlin': {
      effectX = GAME_WIDTH / 2;
      effectY = terrainYAt(sim, effectX) - 10;
      effectRadius = spec.circleRadius;
      st.starZoneX = effectX;
      st.starZoneTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        team[i].starZoneEntered = false;
        team[i].starZoneSlowUsed = false;
      }
      break;
    }

    case 'ug': {
      st.trollFrenzyTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive && team[i].isTroll) {
          team[i].trollGrabCooldown = 0;
          effectX = team[i].x;
          effectY = team[i].groundY - 24;
        }
      }
      break;
    }

    case 'jack': {
      const candidates = [
        WeatherKind.Storm,
        WeatherKind.MeteorShower,
        WeatherKind.Tornado,
      ].filter((w) => w !== sim.weather);
      const nextWeather = candidates[sim._nextRand() % candidates.length];
      if (st.weatherRestoreTimer <= 0) {
        st.weatherRestoreKind = sim.weather;
      }
      st.weatherRestoreTimer = spec.tempWeatherDur;
      sim.cycleWeather(nextWeather);
      onWeatherChanged(sim, nextWeather, true, side);
      // WeaponBonus: all currently alive allies' next attack applies random Fire/Ice/Poison
      const elems = [MagicElement.Fire, MagicElement.Ice, MagicElement.Poison];
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive) {
          team[i].gambleNextElement = elems[sim._nextRand() % 3];
        }
      }
      break;
    }

    case 'zero': {
      const canCopy =
        st.enemyLastStrategy >= 0 &&
        sim.battleTime - st.enemyLastStrategyAt <= spec.copyWindow &&
        !sim.isStrategyActive(side, st.enemyLastStrategy);
      const copyCost = canCopy ? Math.ceil(STRATEGY_META[st.enemyLastStrategy].cost * spec.copyCostRatio) : Infinity;
      if (canCopy && sim.strategyPoints[side] >= copyCost) {
        const stratId = st.enemyLastStrategy;
        const fullCost = STRATEGY_META[stratId].cost;
        const savedPts = sim.strategyPoints[side];
        // Temporarily ensure points suffice for _activateStrategy, then charge 50% ceil
        sim.strategyPoints[side] = Math.max(sim.strategyPoints[side], fullCost);
        const oldCd = sim.strategyCooldown[side];
        sim.strategyCooldown[side] = 0;
        const ok = sim._activateStrategy(side, stratId, true);
        if (ok) {
          sim.strategyPoints[side] = Math.max(0, savedPts - copyCost);
        } else {
          sim.strategyPoints[side] = savedPts;
          sim.strategyCooldown[side] = oldCd;
        }
      } else if (st.counterRole >= 0 && sim.training[side][st.counterRole]?.active) {
        const order = sim.training[side][st.counterRole];
        let slot = null;
        for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE; i++) {
          if (!team[i].alive) {
            slot = team[i];
            break;
          }
        }
        if (slot) {
          const spawnX = 44 + sim._randUnit() * 6;
          sim._initializeUnit(slot, st.counterRole, isLeft, isLeft ? spawnX : GAME_WIDTH - spawnX);
          slot.deployDust = 0.35;
          sim.recruited[side]++;
          order.active = false;
          order.remaining = 0;
        }
      }
      break;
    }

    case 'ares': {
      st.bloodRageTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive) team[i].slowTimer = 0;
      }
      break;
    }

    case 'brokk': {
      const tuning = sim.commanderSpecOverrides?.brokk;
      const shieldHeal = tuning?.skillHealShields ?? spec.skillHealShields;
      const wounded = tuning?.aiMinWoundedShields ? findBrokkWoundedShields(team, shieldHeal) : null;
      const cluster = wounded && wounded.count >= tuning.aiMinWoundedShields
        ? wounded
        : findDensestClusterX(team, spec.skillHealRadius, { roleFilter: Role.Shield });
      effectX = cluster.x >= 0 ? cluster.x : sim.getCastleX(isLeft) + (isLeft ? 48 : -48);
      effectY = terrainYAt(sim, effectX) - 18;
      spawnFreeTrollAt(sim, side, effectX, 0);
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (u.alive && u.role === Role.Shield && !u.isTroll && Math.abs(u.x - effectX) <= spec.skillHealRadius) {
          sim._healUnit(u, shieldHeal);
          u.healFlash = 0.5;
        }
      }
      break;
    }

    case 'huoqu': {
      st.huoquWindowTimer = spec.skillDuration;
      st.huoquTriggered = false;
      break;
    }

    case 'liguang': {
      st.holdShieldTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const b = team[i];
        if (b.alive && b.role === Role.Bow && isBowBehindShield(sim, b)) {
          fireBonusArrowFromBow(sim, b, { speedMult: 1.0 });
        }
      }
      break;
    }

    case 'gabriel': {
      st.arcaneCurtainTimer = spec.skillDuration;
      const shieldAmt = Math.round(spec.curtainBaseShield * (1 + spec.shieldBonus));
      sim.strategyTimer[side][Strategy.IronWall] = Math.max(sim.strategyTimer[side][Strategy.IronWall], spec.curtainIronWallDur);
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role !== Role.Shield || u.isTroll) continue;
        u.protectionHp = Math.max(u.protectionHp, shieldAmt);
        u.protectionTimer = Math.max(u.protectionTimer, spec.skillDuration);
        u.shieldSource = SHIELD_SOURCE.GabrielCurtain;
      }
      break;
    }
  }

  sim._addPopup(effectX, effectY - 20, cmd.commanderSkill.name);
  sim._emit('commander_skill', {
    side,
    commanderId: id,
    skillName: cmd.commanderSkill.name,
    color: cmd.color,
    x: effectX,
    y: effectY,
    radius: effectRadius,
    kind: spec.skillKind,
    cast: true,
  });
  return true;
}

// ============================================================================
// 7. Per-Frame Commander Runtime Update & AI Auto-Cast
// ============================================================================

export function updateCommandersRuntime(sim, dt) {
  if (!sim.commanderState || sim.state !== RunState.Fighting) return;

  // Update ground zones (Ignis scorch & Ug poison mud)
  if (sim.groundZones) {
    for (let i = 0; i < sim.groundZones.length; i++) {
      const z = sim.groundZones[i];
      if (!z.active) continue;
      z.timer -= dt;
      if (z.timer <= 0) {
        z.active = false;
        continue;
      }
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer += 1.0;
        const enemy = getEnemyTeam(sim, z.side);
        const ownerSt = getState(sim, z.side);
        for (let j = 0; j < TEAM_SIZE; j++) {
          const e = enemy[j];
          if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
          if (Math.abs(e.x - z.x) > z.radius) continue;
          if (z.kind === 'scorch') {
            // Non-stacking with Ignis Fire Wall (Fire Wall takes precedence if higher)
            const inFireWall =
              ownerSt &&
              ownerSt.id === 'ignis' &&
              ownerSt.fireWallTimer > 0 &&
              Math.abs(e.x - GAME_WIDTH / 2) <= COMMANDER_SPECS.ignis.fireWallRadius;
            if (inFireWall) continue;
            // Avoid double-ticking from overlapping scorch zones in same second
            if ((e._scorchTickedAt || -1) >= sim.battleTime - 0.85) continue;
            e._scorchTickedAt = sim.battleTime;
            const clearMult = sim.weather === WeatherKind.Clear ? 1 + COMMANDER_SPECS.ignis.clearDmgBonus : 1;
            sim._damageUnit(e, Math.round(z.dmg * clearMult), z.side === 0, false, false);
          } else if (z.kind === 'poisonMud') {
            applyPoisonStack(e, 1, 3.0, 2);
          }
        }
      }
    }
  }

  for (let side = 0; side < 2; side++) {
    const st = sim.commanderState[side];
    const id = st?.id;
    const team = getTeam(sim, side);
    const enemy = getEnemyTeam(sim, side);

    // Tick per-unit commander timers
    for (let i = 0; i < TEAM_SIZE; i++) {
      const u = team[i];
      if (!u.alive) continue;
      if (u.frostTimer > 0) {
        u.frostTimer = Math.max(0, u.frostTimer - dt);
        if (u.frostTimer <= 0) u.frostStacks = 0;
      }
      if (u.poisonExtendCd > 0) u.poisonExtendCd = Math.max(0, u.poisonExtendCd - dt);
      if (u.poisonTicks <= 0) u.poisonStacks = 0;
      if (u.markTimer > 0) {
        u.markTimer = Math.max(0, u.markTimer - dt);
        if (u.markTimer <= 0) u.markKind = MARK_KIND.None;
      }
      if (u.armorShredTimer > 0) u.armorShredTimer = Math.max(0, u.armorShredTimer - dt);
      if (u.paralyzeTimer > 0) u.paralyzeTimer = Math.max(0, u.paralyzeTimer - dt);
      if (u.wallInterceptCd > 0) u.wallInterceptCd = Math.max(0, u.wallInterceptCd - dt);
      if (u.coverFireCd > 0) u.coverFireCd = Math.max(0, u.coverFireCd - dt);
      if (u.hasteTimer > 0) u.hasteTimer = Math.max(0, u.hasteTimer - dt);
      if (u.gateGuardTimer > 0) {
        u.gateGuardTimer -= dt;
        if (u.gateGuardTimer <= 0) {
          u.alive = false;
        }
      }
    }

    if (!id) continue;

    st.skillCooldown = Math.max(0, st.skillCooldown - dt);
    st.skillActiveTimer = Math.max(0, st.skillActiveTimer - dt);
    st.blindWallTimer = Math.max(0, st.blindWallTimer - dt);
    st.windOverrideTimer = Math.max(0, st.windOverrideTimer - dt);
    st.gambleBuffTimer = Math.max(0, st.gambleBuffTimer - dt);
    st.volleyMarkTimer = Math.max(0, st.volleyMarkTimer - dt);
    st.huoquWindowTimer = Math.max(0, st.huoquWindowTimer - dt);
    st.trollFrenzyTimer = Math.max(0, st.trollFrenzyTimer - dt);
    st.bloodRageTimer = Math.max(0, st.bloodRageTimer - dt);
    st.holdShieldTimer = Math.max(0, st.holdShieldTimer - dt);
    st.anvilWallTimer = Math.max(0, st.anvilWallTimer - dt);
    st.arcaneCurtainTimer = Math.max(0, st.arcaneCurtainTimer - dt);
    st.redHornTimer = Math.max(0, st.redHornTimer - dt);
    st.blitzTimer = Math.max(0, st.blitzTimer - dt);
    st.earthAwakenTimer = Math.max(0, st.earthAwakenTimer - dt);

    // Deferred troll spawn (3-minute rule)
    if (st.pendingTrollSpawn && sim.battleTime >= 120) {
      const p = st.pendingTrollSpawn;
      st.pendingTrollSpawn = null;
      spawnFreeTrollAt(sim, side, p.x, p.hpBonus || 0);
    }

    // Grom: check awakening at 45s or castle <= 60% HP
    if (id === 'grom' && st.dormant) {
      const hpRatio = sim.castleHp[side] / Math.max(1, sim.castleMaxHp[side]);
      if (sim.battleTime >= COMMANDER_SPECS.grom.dormantTime || hpRatio <= COMMANDER_SPECS.grom.dormantCastleRatio) {
        st.dormant = false;
        st.awakeTriggered = true;
        castCommanderSkill(sim, side, { freeBypass: true });
      }
    }

    // Clara: Sanctuary healing tick
    if (id === 'clara' && st.sanctuaryTimer > 0) {
      st.sanctuaryTimer = Math.max(0, st.sanctuaryTimer - dt);
      st.sanctuaryTick -= dt;
      if (st.sanctuaryTick <= 0) {
        st.sanctuaryTick += 1.0;
        const spec = COMMANDER_SPECS.clara;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const u = team[i];
          if (u.alive && u.garrisonSlot < 0 && Math.abs(u.x - st.sanctuaryX) <= spec.sanctuaryRadius) {
            sim._healUnit(u, spec.sanctuaryHps);
            u.healFlash = 0.35;
          }
        }
      }
    }

    // Ignis: Fire Wall damage tick
    if (id === 'ignis' && st.fireWallTimer > 0) {
      st.fireWallTimer = Math.max(0, st.fireWallTimer - dt);
      st.fireWallTick -= dt;
      if (st.fireWallTick <= 0) {
        st.fireWallTick += 1.0;
        const spec = COMMANDER_SPECS.ignis;
        const clearMult = sim.weather === WeatherKind.Clear ? 1 + spec.clearDmgBonus : 1;
        const dmg = Math.round(spec.fireWallDps * clearMult);
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - GAME_WIDTH / 2) <= spec.fireWallRadius) {
            sim._damageUnit(e, dmg, side === 0, false, false);
          }
        }
      }
    }

    // Vick: Poison Cloud tick
    if (id === 'vick' && st.poisonCloudTimer > 0) {
      st.poisonCloudTimer = Math.max(0, st.poisonCloudTimer - dt);
      st.poisonCloudTick -= dt;
      if (st.poisonCloudTick <= 0) {
        st.poisonCloudTick += 1.0;
        const spec = COMMANDER_SPECS.vick;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - st.poisonCloudX) <= spec.cloudRadius) {
            applyPoisonStack(e, 1, spec.poisonStackDur, spec.poisonDpsPerStack);
          }
        }
      }
    }

    // Tesla: multi-bolt storm column
    if (id === 'tesla' && st.teslaBoltsRemaining > 0) {
      st.teslaBoltTimer -= dt;
      if (st.teslaBoltTimer <= 0) {
        st.teslaBoltsRemaining--;
        st.teslaBoltTimer = 0.32;
        const spec = COMMANDER_SPECS.tesla;
        const bx = st.teslaTargetX + (sim._randUnit() - 0.5) * 16;
        const by = terrainYAt(sim, bx) - 4;
        const struck = [];
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
          if (Math.abs(e.x - bx) <= spec.boltRadius) {
            sim._damageUnit(e, spec.boltDamage, side === 0, true, false);
            if (e.alive) e.paralyzeTimer = Math.max(e.paralyzeTimer || 0, spec.boltParalyze);
            struck.push(e);
          }
        }
        sim._spawnBlast(bx, by, spec.boltRadius);
        sim._emit('thunder', { side, x: bx, y: by, radius: spec.boltRadius });
        if (struck.length > 0) {
          triggerChainLightning(sim, side, struck[0], spec.boltDamage, new Set(struck), true);
        }
      }
    }

    // Merlin: Starlight stacks every 40s + Astral Circle shield entry/exit
    if (id === 'merlin') {
      const spec = COMMANDER_SPECS.merlin;
      if (st.starlightStacks < spec.starMaxStacks) {
        st.starlightTimer -= dt;
        if (st.starlightTimer <= 0) {
          st.starlightTimer += spec.starInterval;
          st.starlightStacks++;
          sim._addPopup(sim.getCastleX(side === 0), 150, `星辉 ${st.starlightStacks}层`);
        }
      }
      if (st.starZoneTimer > 0) {
        st.starZoneTimer = Math.max(0, st.starZoneTimer - dt);
        const shieldVal = spec.circleShieldBase + st.starlightStacks * spec.circleShieldPerStack;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const u = team[i];
          if (!u.alive || (u.role !== Role.Mage && u.role !== Role.DragonRider)) continue;
          const inside = Math.abs(u.x - st.starZoneX) <= spec.circleRadius;
          if (inside && !u.starZoneEntered) {
            u.starZoneEntered = true;
            u.protectionHp = Math.max(u.protectionHp, shieldVal);
            u.protectionTimer = Math.max(u.protectionTimer, st.starZoneTimer);
            u.shieldSource = SHIELD_SOURCE.MerlinStar;
          } else if (!inside && u.shieldSource === SHIELD_SOURCE.MerlinStar) {
            u.protectionHp = 0;
            u.protectionTimer = 0;
            u.shieldSource = SHIELD_SOURCE.None;
          }
        }
      }
    }

    // Jack: weather stable timer + temporary weather restore
    if (id === 'jack') {
      st.weatherStableTimer += dt;
      if (st.weatherRestoreTimer > 0) {
        st.weatherRestoreTimer -= dt;
        if (st.weatherRestoreTimer <= 0 && st.weatherRestoreKind >= 0) {
          const prev = st.weatherRestoreKind;
          st.weatherRestoreKind = -1;
          sim.cycleWeather(prev); // Restoring weather does NOT re-trigger passive
        }
      }
    }

    // Zero: 15s tactical scan
    if (id === 'zero') {
      st.scanTimer -= dt;
      if (st.scanTimer <= 0) {
        st.scanTimer = COMMANDER_SPECS.zero.scanInterval;
        const counts = Array(ROLE_COUNT).fill(0);
        for (let i = 0; i < TEAM_SIZE; i++) {
          if (enemy[i].alive && enemy[i].garrisonSlot < 0) counts[enemy[i].role]++;
        }
        let maxCount = 0;
        let maxRole = -1;
        let tied = false;
        for (let r = 0; r < ROLE_COUNT; r++) {
          if (counts[r] > maxCount) {
            maxCount = counts[r];
            maxRole = r;
            tied = false;
          } else if (counts[r] === maxCount && maxCount > 0) {
            tied = true;
          }
        }
        if (maxRole >= 0 && !tied) {
          st.scannedEnemyRole = maxRole;
          const counter = ZERO_COUNTER_TABLE[maxRole];
          st.counterRole = counter.role;
          st.counterElement = counter.element;
          sim._addPopup(sim.getCastleX(side === 0), 155, `扫描:克制${ROLE_META[maxRole].nameZh}`);
        }
      }
    }

    // AI auto-cast commander skill when autoStrategy is enabled for this side
    if (sim.autoStrategy[side]) {
      st.aiSkillThinkTimer -= dt;
      if (st.aiSkillThinkTimer <= 0) {
        st.aiSkillThinkTimer = 1.6;
        if (shouldAiCastCommanderSkill(sim, side)) {
          castCommanderSkill(sim, side);
        }
      }
    }
  }
}

function shouldAiCastCommanderSkill(sim, side) {
  const status = getCommanderSkillStatus(sim, side);
  if (!status.ready) return false;
  const id = status.commanderId;
  const team = getTeam(sim, side);
  const enemy = getEnemyTeam(sim, side);

  let myMobile = 0;
  let enemyMobile = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    if (team[i].alive && team[i].garrisonSlot < 0) myMobile++;
    if (enemy[i].alive && enemy[i].garrisonSlot < 0) enemyMobile++;
  }
  if (enemyMobile === 0 && id !== 'kahn' && id !== 'jack') return false;

  if (id === 'barton' || id === 'gabriel' || id === 'liguang') {
    return countAliveRole(team, Role.Shield, { excludeTroll: true }) >= 2 && enemyMobile >= 2;
  }
  if (id === 'hawke') {
    return sim.castleHp[side] < sim.castleMaxHp[side] * 0.85 || enemyMobile >= 3;
  }
  if (id === 'kahn') {
    let trainingSCB = 0;
    for (const r of [Role.Shield, Role.Cavalry, Role.Bow]) {
      if (sim.training[side][r].active) trainingSCB++;
    }
    return trainingSCB >= 2;
  }
  if (id === 'lance' || id === 'huoqu') {
    if (countAliveRole(team, Role.Cavalry) < 2) return false;
    const sync = sim.commanderSpecOverrides?.huoqu?.aiVolleySync;
    if (id !== 'huoqu' || !sync) return true;
    const cavalry = team.filter((u) => u.alive && u.garrisonSlot < 0 && u.role === Role.Cavalry);
    const bows = team.filter((u) => u.alive && u.garrisonSlot < 0 && u.role === Role.Bow && getAttackRateMult(sim, u) > 0);
    return enemy.some((target) => target.alive && target.garrisonSlot < 0 && target.role !== Role.DragonRider &&
      cavalry.some((unit) => Math.abs(unit.x - target.x) <= sync) &&
      bows.some((bow) => Math.abs(bow.x - target.x) <= sim._attackRange(bow, target.x >= bow.x ? 1 : -1)));
  }
  if (id === 'ug') {
    return team.some((u) => u.alive && u.isTroll);
  }
  const brokkTuning = sim.commanderSpecOverrides?.brokk;
  if (id === 'brokk' && brokkTuning?.aiMinWoundedShields) {
    const shieldHeal = brokkTuning.skillHealShields ?? COMMANDER_SPECS.brokk.skillHealShields;
    if (findBrokkWoundedShields(team, shieldHeal).count >= brokkTuning.aiMinWoundedShields) return true;
    const castleX = sim.getCastleX(side === 0);
    return !team.some((u) => u.alive && u.isTroll) && enemy.some((u) =>
      u.alive && u.garrisonSlot < 0 && Math.abs(u.x - castleX) <= brokkTuning.aiEmergencySummonRange
    );
  }
  return myMobile >= 2;
}
