import {
  GAME_WIDTH,
  FIELD_ROWS,
  TERRAIN_PROFILES,
  TOP_Y,
  TEAM_SIZE,
  CASTLE_MAX_HP,
  MAX_ARROWS,
  MAX_CROWD_STONES,
  MAX_STUCK_ARROWS,
  MAX_PARTICLES,
  MAX_POPUPS,
  MAX_BLASTS,
  MAX_DRAGON_FIRES,
  WIND_STREAK_COUNT,
  RAIN_COUNT,
  INITIAL_POOL,
  FEVER_TIME,
  RECRUIT_QUEUE_SIZE,
  DRAGON_BREATH_RADIUS,
  Role,
  ROLE_COUNT,
  ROLE_META,
  ROLE_MASTERY_MAX_LEVEL,
  getRoleMasteryLevel,
  Doctrine,
  Posture,
  FlightPhase,
  RunState,
  ArrowKind,
  MagicElement,
  ELEMENTAL_TERRAIN_META,
  WeatherKind,
  WEATHER_KINDS,
  MAX_METEORS,
  METEOR_EXPLOSION_RADIUS,
  MAX_TORNADOES,
  TORNADO_RADIUS,
  Strategy,
  STRATEGY_COUNT,
  STRATEGY_META,
  FRONT_STANDS,
  laneToWorldZ,
} from '../constants.js';
import {
  MAX_GROUND_ZONES,
  getCommanderById,
  createCommanderState,
  createGroundZone,
} from '../commander-runtime.js';
import {
  DEFAULT_RULES_MODE,
  normalizeRulesMode,
  getProductionReworkConfig,
} from '../balance-rules.js';

export const TRAINING_TIME = ROLE_META.map((r) => r.trainingTime);
export const UNIT_HP = ROLE_META.map((r) => r.hp);
export const BASE_DAMAGE = ROLE_META.map((r) => r.damage);
export const ATTACK_INTERVAL = ROLE_META.map((r) => r.attackInterval);
export const MOVE_SPEED = ROLE_META.map((r) => r.moveSpeed);
export const BASE_RANGE = ROLE_META.map((r) => r.range);
export const POPULATION_COST = ROLE_META.map((r) => r.populationCost);

export const STRATEGY_COST = STRATEGY_META.map((s) => s.cost);
export const STRATEGY_DURATION = STRATEGY_META.map((s) => s.duration);
export const FIRE_WALL_RADIUS = 36.0;
export const FIRE_WALL_TICK_DAMAGE = 9;

export const DOCTRINE_WEIGHTS = [
  [20, 10, 20, 12, 10, 15, 13], // Guard
  [15, 10, 40, 8, 10, 10, 7],   // Volley
  [12, 15, 20, 8, 30, 8, 7],    // Dragon
  [10, 40, 15, 8, 10, 10, 7],   // Rush
];

export const PREFERRED_STRATEGIES = [
  [Strategy.IronWall, Strategy.HolyHeal, Strategy.MagicShield, Strategy.Thunder, Strategy.IceArrow, Strategy.SummonTroll],
  [Strategy.StrongBow, Strategy.FireArrow, Strategy.IceArrow, Strategy.PoisonArrow, Strategy.ArrowRain],
  [Strategy.DragonRage, Strategy.AirControl, Strategy.MagicShield, Strategy.Hurricane, Strategy.IceArrow],
  [Strategy.IronCavalry, Strategy.AllAttack, Strategy.Recruit, Strategy.Thunder, Strategy.PoisonArrow],
];

export const DOCTRINE_PREFERENCE = [5, 9, 11, 12];
export const LANE_OFFSETS = [-8, -3, 2, 7];
export const RALLY_X = [82.0, 72.0, 61.0, 53.0, 92.0, 78.0, 55.0];
export const BASE_RALLY_THRESHOLD = [13, 12, 11, 10];
export const ROLE_LIMIT_PERCENT = [40, 40, 50, 30, 10, 40, 30];
export const ACTIVE_SKILL_COOLDOWNS = Object.freeze({ volley: 12, fireRain: 24, gust: 10, tornado: 24 });
export const DIFFICULTIES = Object.freeze({
  easy: { hp: 0.85, attack: 0.8, training: 0.85 },
  normal: { hp: 1, attack: 1, training: 1 },
  hard: { hp: 1.15, attack: 1.15, training: 1.1 },
  hell: { hp: 1.35, attack: 1.3, training: 1.25 },
});
export const LEVEL_HP_BONUS = 0.2;
export const LEVEL_ATTACK_BONUS = 0.15;
export const CASTLE_UPGRADE_HP = 60;
export const UPGRADE_COSTS = [25, 40];
export const MANUAL_ORDERS = ['auto', 'attack', 'defend', 'focus', 'retreat'];
export const SAVE_VERSION = 1;
export const FOREST_SIGN_HP = 24;
export const TORNADO_CARRY_TIME = 1.55;
export const AIRDROP_REWARDS = [
  { name: '谋略卷轴', points: 24, reserve: 0 },
  { name: '征兵军粮', points: 0, reserve: 36 },
  { name: '综合补给', points: 12, reserve: 20 },
];

export const STAND_LANE = FRONT_STANDS.z / laneToWorldZ(1);
export const STAND_GAME_Y = 282 - (FRONT_STANDS.nominalGroundY + FRONT_STANDS.firstStep) / 0.2;

export function createAirdrop() {
  return { phase: 'waiting', x: GAME_WIDTH / 2, timer: 16, reward: 0, owner: -1, progress: 0, contested: false };
}

export function createForestSign() {
  return { phase: 'forest', x: GAME_WIDTH / 2, dropAt: -1, hp: FOREST_SIGN_HP, brokenAt: 0 };
}

export function createRoundStats() {
  return Array.from({ length: 2 }, () => ({ kills: 0, damage: 0, healing: 0, strategies: 0 }));
}

export function migrateWeatherKind(weather) {
  return weather === 5 ? WeatherKind.Storm : weather; // Former fog ID in existing saves.
}

export function normalizeSandbox(config = {}) {
  const count = (value) => Number.isFinite(Number(value)) ? Math.max(5, Math.min(TEAM_SIZE, Math.trunc(Number(value)))) : TEAM_SIZE;
  const weather = migrateWeatherKind(Number(config.weather ?? -1));
  return {
    leftCount: count(config.leftCount),
    rightCount: count(config.rightCount),
    weather: WEATHER_KINDS.includes(weather) ? weather : -1,
    terrain: config.terrain === 'flat' || TERRAIN_PROFILES.some(([id]) => id === config.terrain) ? config.terrain : 'random',
  };
}

// State stays JSON-compatible while restoring the typed arrays used by the simulation.
export function copySaveValue(value, template) {
  if (ArrayBuffer.isView(template)) {
    if (!Array.isArray(value) || value.length !== template.length || !value.every(Number.isFinite)) throw new Error('Invalid typed array');
    return new template.constructor(value);
  }
  if (Array.isArray(template)) {
    if (!Array.isArray(value) || value.length !== template.length) throw new Error('Invalid array');
    return template.map((item, i) => copySaveValue(value[i], item));
  }
  if (template && typeof template === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid object');
    const result = {};
    for (const key of Object.keys(template)) result[key] = copySaveValue(value[key], template[key]);
    return result;
  }
  if (typeof value !== typeof template || (typeof value === 'number' && !Number.isFinite(value))) throw new Error('Invalid value');
  return value;
}

export function clampCol(x) {
  const ix = Math.trunc(x);
  if (ix < 0) return 0;
  if (ix >= GAME_WIDTH) return GAME_WIDTH - 1;
  return ix;
}

export function createStandThrow() {
  return {
    active: false, time: 0, startX: 0, startY: 0, startLane: 0, standX: 0, y: 0, standBlend: 0,
    arc: 0, fromTroll: false,
  };
}

export function createTornadoFlight() {
  return {
    slot: -1, lift: 0, carry: 0, drift: 0, fallSpeed: 0, dragonHeld: false, dropSpeed: 0, dragonCarrier: 0, bossSwoop: 0,
    swoopUpSpeed: 0, swoopVx: 0, swoopVz: 0, swoopSpin: 0,
    standThrow: createStandThrow(),
  };
}

export function isOutsideField(position) {
  return position.x < 0 || position.x >= GAME_WIDTH ||
    Math.abs(laneToWorldZ(position.laneOffset + (position.tornado?.drift ?? 0))) >= FIELD_ROWS / 2;
}

export function createDragonFire() {
  return {
    active: false,
    element: 'fire',
    strikeCount: 0,
    x: 200,
    laneOffset: 0,
    radius: 32,
    laneRadius: 14,
    timer: 0,
    maxDuration: 6.0,
    tickTimer: 0,
  };
}

export function createDragonState(hp = 220, alive = false) {
  return {
    alive, x: 200, y: 82, vx: -44, laneOffset: 0, bobPhase: 0, hp, maxHp: hp,
    fireTimer: 2.4, fireFlash: 0, hurtFlash: 0, grabPhase: 'idle', grabTimer: 5, grabSerial: -1,
    swoopPhase: 'idle', swoopTimer: 9, swoopX: 200, swoopLane: 0,
    swoopPhaseTimer: 0, swoopDir: -1, swoopRadius: 72, swoopLaneRadius: 24,
    firePhase: 'idle', firePhaseTimer: 0, fireDuration: 0.95, fireDir: -1,
    fireElement: 'fire',
    fireX: 200, fireY: 240, fireLane: 0, fireRadius: 32, fireLaneRadius: 14,
    fireTickTimer: 0, fireIgnited: false,
  };
}

export function isUnitMasteryEligible(unit) {
  if (!unit) return false;
  return !unit.isTroll && !unit.isCraftsman && !unit.isAmbush &&
    (unit.garrisonSlot ?? -1) < 0 && (unit.gateGuardTimer ?? 0) <= 0;
}

export function getUnitRoleLevel(unit) {
  if (!isUnitMasteryEligible(unit)) return 1;
  return Math.max(1, Math.min(ROLE_MASTERY_MAX_LEVEL, Math.trunc(unit.roleLevel ?? 1)));
}

export function createUnit() {
  return {
    tornado: createTornadoFlight(),
    alive: false,
    spectating: false,
    level: 1,
    roleLevel: 1,
    spawnSerial: 0,
    x: 50.0,
    homeX: 50.0,
    targetX: 50.0,
    vx: 0.0,
    wanderTimer: 1.0,
    walkPhase: 0.0,
    groundY: 240.0,
    facing: 1,
    hp: 50,
    maxHp: 50,
    drawing: false,
    reloadTimer: 1.0,
    drawTimer: 0.0,
    drawDuration: 0.7,
    aimDeg: 48.0,
    aimSpeed: 280.0,
    aimTime: 0,
    hurtFlash: 0.0,
    captain: false,
    role: Role.Bow,
    healCooldown: 0.0,
    protectionCooldown: 0.0,
    protectionTimer: 0.0,
    healFlash: 0.0,
    burnTickTimer: 0.0,
    burnTicks: 0,
    arrowElement: ArrowKind.Normal,
    magicElement: MagicElement.Fire,
    freezeTimer: 0.0,
    freezeImmuneTimer: 0.0,
    slowTimer: 0.0,
    iceSlowTimer: 0.0,
    attackSlowTimer: 0.0,
    poisonTicks: 0,
    poisonTickTimer: 0.0,
    poisonDmg: 2,
    atkBuffTimer: 0.0,
    atkBuffCooldown: 0.0,
    atkBuffFlash: 0.0,
    cleanseCooldown: 0.0,
    wallCooldown: 0.0,
    blockFlash: 0.0,
    deployDust: 0.0,
    blastLiftTimer: 0.0,
    trollRamLift: false,
    blastLiftHeight: 0.0,
    laneOffset: 0,
    protectionHp: 0,
    chargeDistance: 0.0,
    chargeCooldown: 0.0,
    chargeIdleTime: 0.0,
    tacticalWait: 0.0,
    chargeDirection: 0,
    knockbackVelocity: 0.0,
    knockbackTimer: 0.0,
    knockbackRecovery: 0.0,
    healLockout: 0.0,
    wardCooldown: 0.0,
    flightY: 120.0,
    flightPhase: FlightPhase.Cruise,
    flightTimer: 0.0,
    flightStartY: 96.0,
    flightTargetY: 96.0,
    riderGrabCooldown: 3,
    riderGrabSerial: -1,
    aimingAir: false,
    attackFlash: 0.0,
    effectX: 0.0,
    effectY: 0.0,
    effectLaneOffset: 0,
    effectRadius: DRAGON_BREATH_RADIUS,
    leftSide: true,
    garrisonSlot: -1,
    isTroll: false,
    blastLiftDuration: 0.42,
    thrownToCastle: false,
    thrownFromLeft: true,
    trollRockCooldown: 0.0,
    trollGrabCooldown: 0.0,
    trollRegenTimer: 1.0,
    shotCount: 0,
    frostStacks: 0,
    frostTimer: 0.0,
    absoluteZeroFreeze: false,
    poisonStacks: 0,
    poisonExtendCd: 0.0,
    markTimer: 0.0,
    markKind: 0,
    armorShredTimer: 0.0,
    paralyzeTimer: 0.0,
    shieldSource: 0,
    sanctuarySaved: false,
    starZoneEntered: false,
    starZoneSlowUsed: false,
    holyHealCleansed: false,
    wallInterceptCd: 0.0,
    gateGuardTimer: 0.0,
    coverFireCd: 0.0,
    brokkEmpower: false,
    huoquFastReload: false,
    hasteTimer: 0.0,
    gambleNextElement: -1,
    chargeRefresh: false,
    forcedDive: false,
    forcedDiveMark: false,
    _masteryCavChargeUsed: false,
    _masteryBowShot: 0,
    _masteryFireAt: -10.0,
    _dragonFireTickedAt: -10.0,
    _mageClass: '',
    _shieldClass: '',
    _trollHpScaled: false,
    _bHealLockout: 0,
    _bAtkBuffTimer: 0,
    _bMoveBuffTimer: 0,
    _bRangeBuffTimer: 0,
    _bCleanseCd: 0,
    _bAtkBuffCd: 0,
    _bMoveBuffCd: 0,
    _bRangeBuffCd: 0,
    _bPriestAtkCd: 0,
    _bPriestMoveCd: 0,
    _bPriestRangeCd: 0,
  };
}

export function resetUnit(u) {
  u.alive = true;
  u.spectating = false;
  u.level = 1;
  u.roleLevel = 1;
  u.x = 50.0;
  u.homeX = 50.0;
  u.targetX = 50.0;
  u.vx = 0.0;
  u.wanderTimer = 1.0;
  u.walkPhase = 0.0;
  u.groundY = 240.0;
  u.facing = 1;
  u.hp = 50;
  u.maxHp = 50;
  u.drawing = false;
  u.reloadTimer = 1.0;
  u.drawTimer = 0.0;
  u.drawDuration = 0.7;
  u.aimDeg = 48.0;
  u.aimSpeed = 280.0;
  u.aimTime = 0;
  u.hurtFlash = 0.0;
  u.captain = false;
  u.role = Role.Bow;
  u.healCooldown = 0.0;
  u.protectionCooldown = 0.0;
  u.protectionTimer = 0.0;
  u.healFlash = 0.0;
  u.burnTickTimer = 0.0;
  u.burnTicks = 0;
  u.arrowElement = ArrowKind.Normal;
  u.magicElement = MagicElement.Fire;
  u.freezeTimer = 0.0;
  u.freezeImmuneTimer = 0.0;
  u.slowTimer = 0.0;
  u.iceSlowTimer = 0.0;
  u.attackSlowTimer = 0.0;
  u.poisonTicks = 0;
  u.poisonTickTimer = 0.0;
  u.poisonDmg = 2;
  u.atkBuffTimer = 0.0;
  u.atkBuffCooldown = 0.0;
  u.atkBuffFlash = 0.0;
  u.cleanseCooldown = 0.0;
  u.wallCooldown = 0.0;
  u.blockFlash = 0.0;
  u.deployDust = 0.0;
  u.blastLiftTimer = 0.0;
  u.trollRamLift = false;
  u.blastLiftHeight = 0.0;
  u.laneOffset = 0;
  u.protectionHp = 0;
  u.chargeDistance = 0.0;
  u.chargeCooldown = 0.0;
  u.chargeIdleTime = 0.0;
  u.tacticalWait = 0.0;
  u.chargeDirection = 0;
  u.knockbackVelocity = 0.0;
  u.knockbackTimer = 0.0;
  u.knockbackRecovery = 0.0;
  u.healLockout = 0.0;
  u.wardCooldown = 0.0;
  u.flightY = 120.0;
  u.tornado = createTornadoFlight();
  u.flightPhase = FlightPhase.Cruise;
  u.flightTimer = 0.0;
  u.flightStartY = 96.0;
  u.flightTargetY = 96.0;
  u.riderGrabCooldown = 3;
  u.riderGrabSerial = -1;
  u.aimingAir = false;
  u.attackFlash = 0.0;
  u.effectX = 0.0;
  u.effectY = 0.0;
  u.effectLaneOffset = 0;
  u.effectRadius = DRAGON_BREATH_RADIUS;
  u.leftSide = true;
  u.garrisonSlot = -1;
  u.isTroll = false;
  u.isCraftsman = false;
  u.isAmbush = false;
  u.ambushTimer = 0.0;
  u.repairDone = 0.0;
  u.repairInterrupt = 0.0;
  u.repairPopupCd = 0.0;
  u.blastLiftDuration = 0.42;
  u.thrownToCastle = false;
  u.thrownFromLeft = true;
  u.trollRockCooldown = 0.0;
  u.trollGrabCooldown = 0.0;
  u.trollRegenTimer = 1.0;
  u.shotCount = 0;
  u.frostStacks = 0;
  u.frostTimer = 0.0;
  u.absoluteZeroFreeze = false;
  u.poisonStacks = 0;
  u.poisonExtendCd = 0.0;
  u.markTimer = 0.0;
  u.markKind = 0;
  u.armorShredTimer = 0.0;
  u.paralyzeTimer = 0.0;
  u.shieldSource = 0;
  u.sanctuarySaved = false;
  u.starZoneEntered = false;
  u.starZoneSlowUsed = false;
  u.holyHealCleansed = false;
  u.wallInterceptCd = 0.0;
  u.gateGuardTimer = 0.0;
  u.coverFireCd = 0.0;
  u.brokkEmpower = false;
  u.huoquFastReload = false;
  u.hasteTimer = 0.0;
  u.gambleNextElement = -1;
  u.chargeRefresh = false;
  u.forcedDive = false;
  u.forcedDiveMark = false;
  u._masteryCavChargeUsed = false;
  u._masteryBowShot = 0;
  u._masteryFireAt = -10.0;
  u._scorchTickedAt = -10.0;
  u._dragonFireTickedAt = -10.0;
  u._mageClass = '';
  u._shieldClass = '';
  u._trollHpScaled = false;
  u._bHealLockout = 0;
  u._bAtkBuffTimer = 0;
  u._bMoveBuffTimer = 0;
  u._bRangeBuffTimer = 0;
  u._bCleanseCd = 0;
  u._bAtkBuffCd = 0;
  u._bMoveBuffCd = 0;
  u._bRangeBuffCd = 0;
  u._bPriestAtkCd = 0;
  u._bPriestMoveCd = 0;
  u._bPriestRangeCd = 0;
}

export function initSimFields(sim, onEvent = null) {
  sim._onEvent = typeof onEvent === 'function' ? onEvent : null;

  sim.terrainY = new Int16Array(GAME_WIDTH);
  sim.terrainProfile = 'rolling';
  sim.airdrop = createAirdrop();
  sim.forestSign = createForestSign();
  sim.terrainVersion = 0;
  sim.terrainBaseline = new Int16Array(GAME_WIDTH);
  sim.roundGeneration = 0;
  sim.spawnSerial = 0;

  sim.leftTeam = Array.from({ length: TEAM_SIZE }, createUnit);
  sim.rightTeam = Array.from({ length: TEAM_SIZE }, createUnit);
  sim.fieldSpectators = [];

  sim.covers = [
    { x: 75, hp: 90, maxHp: 90, leftSide: true },
    { x: 110, hp: 90, maxHp: 90, leftSide: true },
    { x: 290, hp: 90, maxHp: 90, leftSide: false },
    { x: 325, hp: 90, maxHp: 90, leftSide: false },
  ];

  sim.leftCatapult = {
    alive: true,
    x: 51.0,
    groundY: 240.0,
    facing: 1,
    hp: 120,
    maxHp: 120,
    reloadTimer: 3.2,
    armAngle: 0.2,
    hurtFlash: 0.0,
  };
  sim.rightCatapult = {
    alive: true,
    x: 349.0,
    groundY: 240.0,
    facing: -1,
    hp: 120,
    maxHp: 120,
    reloadTimer: 3.2,
    armAngle: 0.2,
    hurtFlash: 0.0,
  };

  sim.dragon = createDragonState();
  sim.dragonSlayerBuff = { side: -1, timer: 0 };

  sim.arrows = Array.from({ length: MAX_ARROWS }, () => ({
    active: false,
    fromLeft: true,
    fromDragon: false,
    damage: 0,
    deflectTtl: 0.0,
    kind: ArrowKind.Normal,
    x: 0.0,
    y: 0.0,
    vx: 0.0,
    vy: 0.0,
    sniper: false,
    speedMult: 1.0,
    shooterSerial: 0,
    fromSpectator: false,
    laneOffset: 0,
    laneTarget: 0,
    laneSpeed: 0,
  }));

  sim.crowdStones = Array.from({ length: MAX_CROWD_STONES }, () => ({
    active: false,
    startX: 0.0,
    startY: 0.0,
    startZ: -16.0,
    targetX: 0.0,
    targetY: 0.0,
    releasePoint: null,
    tint: null,
    t: 0.0,
    duration: 0.0,
    peak: 0.0,
    restTime: 0.0,
  }));
  sim.crowdStoneTimer = 0.2;
  sim.crowdThrowsFromFront = true;
  sim.crowdStonesEnabled = true;

  sim.stuckArrows = Array.from({ length: MAX_STUCK_ARROWS }, () => ({
    active: false,
    tipX: 0.0,
    tipY: 0.0,
    dirX: 1.0,
    dirY: 0.0,
    ttl: 0.0,
  }));

  sim.particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0.0,
    y: 0.0,
    vx: 0.0,
    vy: 0.0,
    ttl: 0.0,
  }));

  sim.popups = Array.from({ length: MAX_POPUPS }, () => ({
    active: false,
    x: 0.0,
    y: 0.0,
    timer: 0.0,
    text: '',
  }));

  sim.blasts = Array.from({ length: MAX_BLASTS }, () => ({
    x: 0.0,
    y: 0.0,
    ttl: 0.0,
    radius: DRAGON_BREATH_RADIUS,
  }));

  sim.streaks = Array.from({ length: WIND_STREAK_COUNT }, () => ({
    x: 0.0,
    y: 60.0,
    len: 10.0,
  }));

  sim.rain = Array.from({ length: RAIN_COUNT }, () => ({
    x: 0.0,
    y: TOP_Y,
  }));

  sim.state = RunState.Fighting;
  sim.weather = WeatherKind.Clear;
  sim.paused = false;
  sim.newBestPending = false;

  sim.currentScore = 0;
  sim.highScore = 0;
  sim.currentRound = 1;
  sim.roundWins = [0, 0];
  sim.wind = 0.0;
  sim.windTarget = 0.0;
  sim.windDriftTimer = 20.0;

  sim.formation = [0, 0];
  sim.castleHp = [CASTLE_MAX_HP, CASTLE_MAX_HP];
  sim.castleMaxHp = [CASTLE_MAX_HP, CASTLE_MAX_HP];
  sim.castleLevel = [1, 1];
  sim.unitLevel = [1, 1];
  sim.roleProduced = [Array(ROLE_COUNT).fill(0), Array(ROLE_COUNT).fill(0)];
  sim.roleLevel = [Array(ROLE_COUNT).fill(1), Array(ROLE_COUNT).fill(1)];
  sim.roundStats = createRoundStats();
  sim.manualOrder = ['auto', 'auto'];
  sim.manualFormation = [-1, -1];
  sim.manualRoleOrders = [Array(ROLE_COUNT).fill(-1), Array(ROLE_COUNT).fill(-1)];
  sim.autoRoleOrders = [Array(ROLE_COUNT).fill(Posture.Guard), Array(ROLE_COUNT).fill(Posture.Guard)];
  sim.roleOrderTimer = 0;
  sim.actionCooldowns = { volley: 0, fireRain: 0, gust: 0, tornado: 0 };
  sim.difficulty = 'normal';
  sim.sandboxConfig = null;
  sim.populationBudget = [TEAM_SIZE * 4, TEAM_SIZE * 4];
  sim.reservePopulation = [INITIAL_POOL, INITIAL_POOL];
  sim.strategyPoints = [30.0, 30.0];
  sim.fireWallTimer = [0.0, 0.0];
  sim.fireWallTick = [0.0, 0.0];
  sim.strategyTimer = [
    new Float32Array(STRATEGY_COUNT),
    new Float32Array(STRATEGY_COUNT),
  ];
  sim.strategyLastUsed = [
    new Float32Array(STRATEGY_COUNT).fill(-100.0),
    new Float32Array(STRATEGY_COUNT).fill(-100.0),
  ];
  sim.strategyCooldown = [0.0, 0.0];
  sim.strategyThinkTimer = [0.0, 0.0];
  sim.recoveryTick = [0.0, 0.0];
  sim.arrowRainPulse = [
    { delay: 0.0, remaining: 0 },
    { delay: 0.0, remaining: 0 },
  ];
  sim.thunderPulse = [
    { delay: 0.0, remaining: 0 },
    { delay: 0.0, remaining: 0 },
  ];
  sim.thunderX = [0.0, 0.0];
  sim.thunderFlash = [0.0, 0.0];

  sim.posture = [Posture.Guard, Posture.Guard];
  sim.rallying = [true, true];
  sim.postureTimer = [0.0, 0.0];
  sim.rallyThreshold = [13, 13];
  sim.shieldPreviouslyPresent = [false, false];
  sim.enemyPreviouslyDiving = [false, false];
  sim.recruited = [0, 0];
  sim.losses = [0, 0];

  sim.training = [
    Array.from({ length: ROLE_COUNT }, () => ({ active: false, remaining: 0.0 })),
    Array.from({ length: ROLE_COUNT }, () => ({ active: false, remaining: 0.0 })),
  ];
  sim.deploymentCooldown = [0.0, 0.0];
  sim.recruitQueue = [
    new Array(RECRUIT_QUEUE_SIZE).fill(Role.Shield),
    new Array(RECRUIT_QUEUE_SIZE).fill(Role.Shield),
  ];
  sim.recruitCount = [0, 0];
  sim.queueReplanTimer = [0.0, 0.0];

  sim.battleTime = 0.0;
  sim.feverTime = FEVER_TIME;
  sim.weatherTimer = 14.0;
  sim.lightningCooldown = 5.0;
  sim.lightningTimer = 0.0;
  sim.lightningX = 200.0;
  sim.meteors = Array.from({ length: MAX_METEORS }, () => ({
    active: false,
    x: 0.0,
    y: 0.0,
    vx: 0.0,
    vy: 0.0,
    radius: METEOR_EXPLOSION_RADIUS,
    owner: -1,
    burn: false,
  }));
  sim.skyStrikes = [[], []];
  sim.terrainTween = null;
  sim.meteorCooldown = 1.2;
  sim.tornadoes = Array.from({ length: MAX_TORNADOES }, () => ({
    active: false,
    summoned: false,
    x: 0.0,
    vx: 0.0,
    radius: TORNADO_RADIUS,
    life: 0.0,
    maxLife: 0.0,
    dmgTimer: 0.0,
    phase: 0.0,
  }));
  sim.tornadoCooldown = 1.6;
  sim.volleyBuffTimer = 0.0;
  sim.castleFireRainTimer = 0.0;
  sim.castleFireRainTick = 0.0;
  sim.sfxReleaseCd = 0.0;
  sim.sfxDrawCd = 0.0;
  sim.sfxHitCd = 0.0;
  sim.sfxHoofCd = 0.0;
  sim.sfxChargeShoutCd = 0.0;
  sim.stateTimer = 0.0;
  sim.bannerTimer = 0.0;
  sim.bannerText = '';
  sim.shakeFrames = 0;
  sim.terrainShift = null;

  sim.autoStrategy = [true, true];
  sim.autoRecruit = [true, true];
  sim.teamConfig = [TEAM_SIZE, TEAM_SIZE];
  sim.arrowElementOverride = [-1, -1];
  sim.magicElementOverride = [-1, -1];
  sim._mageElementCounter = [0, 0];

  sim.commanders = ['barton', null];
  sim.autoRandomEnemyCommander = true;
  sim.heroDescentEnabled = true;
  sim.commanderState = [createCommanderState(0), createCommanderState(1)];
  sim.elementalTerrain = [-1, -1];
  sim.groundZones = Array.from({ length: MAX_GROUND_ZONES }, createGroundZone);
  sim.dragonFires = Array.from({ length: MAX_DRAGON_FIRES }, createDragonFire);

  sim.animTick = 0;
  sim.rng = 0x20040518 >>> 0;

  sim.pendingRulesMode = DEFAULT_RULES_MODE;
  sim.rulesMode = DEFAULT_RULES_MODE;
  sim._reworkCfg = null;
  sim._customReworkCfg = null;
  sim.commanderSpecOverrides = null;
  sim.experimentalFormationRoleOrders = false;
  sim._prevReload = new WeakMap();
  sim._mageSpawnCounter = [0, 0];
  sim._shieldSpawnCounter = [0, 0];
}

const TRANSIENT_EXPORT_KEYS = new Set([
  '_onEvent',
  '_reworkCfg',
  '_customReworkCfg',
  'commanderSpecOverrides',
  'experimentalFormationRoleOrders',
  '_prevReload',
  'terrainShift',
  'terrainTween',
  'skyStrikes',
]);

const CUSTOM_IMPORT_KEYS = new Set([
  ...TRANSIENT_EXPORT_KEYS,
  'rulesMode',
  'pendingRulesMode',
  '_mageSpawnCounter',
  '_shieldSpawnCounter',
  'sandboxConfig',
  'covers',
  'commanders',
  'autoRandomEnemyCommander',
  'commanderState',
  'groundZones',
  'dragonFires',
]);

export function exportSimState(sim) {
  const state = {};
  for (const [key, value] of Object.entries(sim)) {
    if (TRANSIENT_EXPORT_KEYS.has(key)) continue;
    state[key] = value;
  }
  return JSON.parse(
    JSON.stringify({ version: SAVE_VERSION, state }, (_key, value) => (ArrayBuffer.isView(value) ? Array.from(value) : value))
  );
}

export function importSimState(sim, save) {
  if (!save || save.version !== SAVE_VERSION || !save.state || typeof save.state !== 'object') return false;
  const source = save.state;
  const template = {};
  initSimFields(template, null);
  const next = {};
  try {
    for (const [key, value] of Object.entries(template)) {
      if (CUSTOM_IMPORT_KEYS.has(key)) continue;
      if (key === 'roundWins' && !Object.hasOwn(source, key)) continue;
      if (key === 'elementalTerrain') {
        next[key] = Object.hasOwn(source, key) ? copySaveValue(source[key], value) : [-1, -1];
        if (!next[key].every(element => element === -1 || Object.hasOwn(ELEMENTAL_TERRAIN_META, element))) return false;
        continue;
      }
      if (['manualRoleOrders', 'autoRoleOrders', 'roleOrderTimer'].includes(key) && !Object.hasOwn(source, key)) {
        next[key] = value;
        continue;
      }
      if ((key === 'manualRoleOrders' || key === 'autoRoleOrders') && Array.isArray(source[key]) && source[key].length === 2) {
        const fillVal = key === 'manualRoleOrders' ? -1 : Posture.Guard;
        next[key] = copySaveValue(source[key].map((arr) => {
          if (!Array.isArray(arr)) return arr;
          const padded = arr.slice(0, ROLE_COUNT);
          while (padded.length < ROLE_COUNT) padded.push(fillVal);
          return padded;
        }), value);
        continue;
      }
      if (key === 'training' && Array.isArray(source[key]) && source[key].length === 2) {
        next[key] = copySaveValue(source[key].map((arr) => {
          if (!Array.isArray(arr)) return arr;
          const padded = arr.slice(0, ROLE_COUNT);
          while (padded.length < ROLE_COUNT) padded.push({ active: false, remaining: 0.0 });
          return padded;
        }), value);
        continue;
      }
      if (key === 'roleProduced') {
        if (Array.isArray(source[key]) && source[key].length === 2) {
          next[key] = source[key].map((arr) => {
            const safe = Array.isArray(arr) ? arr.slice(0, ROLE_COUNT) : [];
            while (safe.length < ROLE_COUNT) safe.push(0);
            return safe.map((v) => (Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0));
          });
        } else {
          next[key] = [Array(ROLE_COUNT).fill(0), Array(ROLE_COUNT).fill(0)];
        }
        continue;
      }
      if (key === 'roleLevel') {
        if (Array.isArray(source[key]) && source[key].length === 2) {
          next[key] = source[key].map((arr) => {
            const safe = Array.isArray(arr) ? arr.slice(0, ROLE_COUNT) : [];
            while (safe.length < ROLE_COUNT) safe.push(1);
            return safe.map((v) => (Number.isFinite(v) ? Math.max(1, Math.min(ROLE_MASTERY_MAX_LEVEL, Math.trunc(v))) : 1));
          });
        } else {
          next[key] = [Array(ROLE_COUNT).fill(1), Array(ROLE_COUNT).fill(1)];
        }
        continue;
      }
      if (key === 'terrainProfile' || key === 'airdrop' || key === 'forestSign') {
        next[key] = Object.hasOwn(source, key) ? copySaveValue(source[key], value) : value;
        continue;
      }
      if (key === 'fieldSpectators') {
        const spectators = source[key] ?? [];
        if (!Array.isArray(spectators)) return false;
        const baseUnit = createUnit();
        next[key] = spectators.map(unit => copySaveValue({ ...baseUnit, ...unit }, baseUnit));
        if (!next[key].every(unit => unit.alive && unit.spectating && isOutsideField(unit) &&
            Number.isInteger(unit.role) && unit.role >= 0 && unit.role < ROLE_COUNT)) return false;
        continue;
      }
      if ((key === 'leftTeam' || key === 'rightTeam') && Array.isArray(source[key])) {
        const baseUnit = createUnit();
        next[key] = copySaveValue(source[key].map(unit => ({
          ...baseUnit,
          ...unit,
          roleLevel: Number.isFinite(unit.roleLevel)
            ? Math.max(1, Math.min(ROLE_MASTERY_MAX_LEVEL, Math.trunc(unit.roleLevel)))
            : 1,
          _mageClass: unit._mageClass ?? '',
          _shieldClass: unit._shieldClass ?? '',
          tornado: { ...createTornadoFlight(), ...unit.tornado, standThrow: { ...createStandThrow(), ...unit.tornado?.standThrow } },
        })), value);
        continue;
      }
      if (key === 'arrows' && Array.isArray(source[key])) {
        next[key] = copySaveValue(source[key].map(ar => ({
          sniper: false, speedMult: 1.0, shooterSerial: 0,
          fromSpectator: false, laneOffset: 0, laneTarget: 0, laneSpeed: 0, ...ar,
        })), value);
        continue;
      }
      if (key === 'dragon' && source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        next[key] = copySaveValue({ ...value, ...source[key] }, value);
        continue;
      }
      if (key === 'actionCooldowns') {
        next[key] = copySaveValue({ tornado: 0, ...source[key] }, value);
        continue;
      }
      if (key === 'meteors' && Array.isArray(source[key])) {
        next[key] = copySaveValue(source[key].map(m => ({ owner: -1, burn: false, ...m })), value);
        continue;
      }
      if ((key === 'strategyTimer' || key === 'strategyLastUsed') && Array.isArray(source[key]) && source[key].length === 2) {
        next[key] = copySaveValue(source[key].map((arr) => {
          if (!Array.isArray(arr)) return arr;
          const padded = arr.slice(0, STRATEGY_COUNT);
          while (padded.length < STRATEGY_COUNT) padded.push(key === 'strategyTimer' ? 0 : -100);
          return padded;
        }), value);
        continue;
      }
      if (key === 'tornadoes' && Array.isArray(source[key])) {
        next[key] = copySaveValue(source[key].map(vortex => ({ summoned: false, ...vortex })), value);
        continue;
      }
      next[key] = copySaveValue(source[key], value);
    }

    if (Object.hasOwn(source, 'commanders')) {
      if (!Array.isArray(source.commanders) || source.commanders.length !== 2) return false;
      next.commanders = source.commanders.map(id => (id === null ? null : getCommanderById(id) ? id : null));
    } else {
      next.commanders = ['barton', null];
    }
    next.autoRandomEnemyCommander = typeof source.autoRandomEnemyCommander === 'boolean' ? source.autoRandomEnemyCommander : true;

    if (Array.isArray(source.commanderState) && source.commanderState.length === 2) {
      const baseCmdState = createCommanderState();
      next.commanderState = source.commanderState.map((st, idx) => {
        if (!st || typeof st !== 'object' || Array.isArray(st)) return { ...baseCmdState, id: next.commanders[idx] };
        const restored = {};
        for (const k of Object.keys(baseCmdState)) {
          if (k === 'id') {
            restored.id = st.id === null ? null : getCommanderById(st.id) ? st.id : next.commanders[idx];
          } else {
            restored[k] = Object.hasOwn(st, k) ? copySaveValue(st[k], baseCmdState[k]) : baseCmdState[k];
          }
        }
        restored.weatherRestoreKind = migrateWeatherKind(restored.weatherRestoreKind);
        return restored;
      });
    } else {
      next.commanderState = [
        { ...createCommanderState(), id: next.commanders[0] },
        { ...createCommanderState(), id: next.commanders[1] },
      ];
    }

    if (Array.isArray(source.groundZones) && source.groundZones.length === MAX_GROUND_ZONES) {
      const baseZone = createGroundZone();
      next.groundZones = source.groundZones.map(z => copySaveValue({ ...baseZone, ...z }, baseZone));
    } else {
      next.groundZones = Array.from({ length: MAX_GROUND_ZONES }, createGroundZone);
    }
    if (Array.isArray(source.dragonFires) && source.dragonFires.length === MAX_DRAGON_FIRES) {
      const baseFire = createDragonFire();
      next.dragonFires = source.dragonFires.map(z => copySaveValue({ ...baseFire, ...z }, baseFire));
    } else {
      next.dragonFires = Array.from({ length: MAX_DRAGON_FIRES }, createDragonFire);
    }

    const drop = next.airdrop;
    if (!['waiting', 'falling', 'landed'].includes(drop.phase) || drop.x < 0 || drop.x >= GAME_WIDTH ||
        !AIRDROP_REWARDS[drop.reward] || ![-1, 0, 1].includes(drop.owner) || drop.progress < 0 || drop.progress > 1) return false;
    const sign = next.forestSign;
    if (!['forest', 'flying', 'landed', 'broken'].includes(sign.phase) || sign.x < 0 || sign.x >= GAME_WIDTH ||
        sign.hp < 0 || sign.hp > FOREST_SIGN_HP) return false;
    if (next.terrainProfile !== 'flat' && !TERRAIN_PROFILES.some(([id]) => id === next.terrainProfile)) return false;
    if (source.sandboxConfig === null) next.sandboxConfig = null;
    else if (source.sandboxConfig && typeof source.sandboxConfig === 'object' && !Array.isArray(source.sandboxConfig)) next.sandboxConfig = normalizeSandbox(source.sandboxConfig);
    else return false;
    if (!Array.isArray(source.covers) || source.covers.length < 4 || source.covers.length > 8) return false;
    next.covers = source.covers.map((cover, index) => copySaveValue(
      index < 4 ? cover : { riseTimer: 0, ...cover },
      index < 4 ? template.covers[index] : { x: 0, hp: 0, maxHp: 0, leftSide: false, isEarthWall: true, ttl: 0, riseTimer: 0 },
    ));
    next.weather = migrateWeatherKind(next.weather);
    if (!Object.hasOwn(DIFFICULTIES, next.difficulty) || !Object.values(RunState).includes(next.state) || !WEATHER_KINDS.includes(next.weather) || !next.manualOrder.every((order) => MANUAL_ORDERS.includes(order))) return false;
    // In older saves, only a blue win advanced the round before a run restarted.
    next.roundWins ??= [
      Math.max(0, Math.trunc(next.currentRound) - 1) + Number(next.state === RunState.RoundWin),
      Number(next.state === RunState.GameOver),
    ];
    if (!next.roundWins.every(wins => Number.isSafeInteger(wins) && wins >= 0)) return false;
    for (let side = 0; side < 2; side++) {
      if (![next.castleLevel[side], next.unitLevel[side]].every((level) => Number.isInteger(level) && level >= 1 && level <= 3)) return false;
      if (!Number.isInteger(next.formation[side]) || next.formation[side] < 0 || next.formation[side] >= Doctrine.Count) return false;
      if (!Number.isInteger(next.recruitCount[side]) || next.recruitCount[side] < 0 || next.recruitCount[side] > RECRUIT_QUEUE_SIZE) return false;
      if (!next.recruitQueue[side].every((role) => Number.isInteger(role) && role >= 0 && role < ROLE_COUNT)) return false;
      if (!next.manualRoleOrders[side].every((order) => order === -1 || Object.values(Posture).includes(order)) ||
          !next.autoRoleOrders[side].every((order) => Object.values(Posture).includes(order))) return false;
    }
    if (![...next.leftTeam, ...next.rightTeam].every((unit) => !unit.spectating && Number.isInteger(unit.role) && unit.role >= 0 && unit.role < ROLE_COUNT)) return false;
  } catch {
    return false;
  }

  next.roundGeneration = Math.max(sim.roundGeneration, next.roundGeneration) + 1;
  next.terrainVersion = Math.max(sim.terrainVersion, next.terrainVersion) + 1;
  next.highScore = Math.max(sim.highScore, next.highScore);
  next.rulesMode = normalizeRulesMode(source.rulesMode);
  next.pendingRulesMode = normalizeRulesMode(source.pendingRulesMode ?? next.rulesMode);
  next._mageSpawnCounter = Array.isArray(source._mageSpawnCounter) && source._mageSpawnCounter.length === 2
    ? source._mageSpawnCounter.map((v) => (Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0))
    : [0, 0];
  next._shieldSpawnCounter = Array.isArray(source._shieldSpawnCounter) && source._shieldSpawnCounter.length === 2
    ? source._shieldSpawnCounter.map((v) => (Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0))
    : [0, 0];

  Object.assign(sim, next);
  if (!Object.hasOwn(source, 'roleLevel')) {
    sim.roleLevel = sim.roleProduced.map((arr) => arr.map((cnt, role) => getRoleMasteryLevel(role, cnt)));
  }
  sim.terrainShift = null;
  sim.terrainTween = null;
  sim.skyStrikes = [[], []];
  sim._applyRulesConfig(getProductionReworkConfig(sim.rulesMode));
  if (sim.commanders[0] && sim.commanders[0] === sim.commanders[1]) {
    // A duplicate lineup from an older save needs a fresh round so role and castle bonuses are initialized together.
    const rematch = sim.prepareRematch();
    sim.startRound(rematch?.round ?? sim.currentRound, rematch?.commanders ?? sim.commanders);
  }
  return true;
}
