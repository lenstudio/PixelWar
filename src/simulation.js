import {
  GAME_WIDTH,
  TERRAIN_PROFILES,
  AIRDROP_RADIUS,
  AIRDROP_DESCENT,
  FOREST_SIGN_FLIGHT_TIME,
  ROAD_STRETCH,
  TOP_Y,
  BOTTOM_Y,
  TEAM_SIZE,
  CASTLE_MAX_HP,
  CASTLE_HEIGHT,
  CASTLE_HALF_WIDTH,
  GRAVITY,
  WIND_ACCELERATION,
  MAX_ARROWS,
  MAX_CROWD_STONES,
  MAX_STUCK_ARROWS,
  MAX_PARTICLES,
  MAX_POPUPS,
  MAX_BLASTS,
  WIND_STREAK_COUNT,
  RAIN_COUNT,
  INITIAL_POOL,
  POOL_CAP,
  POOL_REGEN_RATE,
  EMERGENCY_THRESHOLD,
  FEVER_TIME,
  RECRUIT_QUEUE_SIZE,
  MAX_SIMULTANEOUS_TRAINING,
  DEPLOYMENT_INTERVAL,
  CASTLE_GUARD_COUNT,
  BOW_MIN_RANGE,
  BOW_STANDOFF_RANGE,
  WALL_ARCHER_RANGE,
  WALL_ARCHER_INTERVAL,
  WALL_ARCHER_DAMAGE,
  DRAGON_AIR_DAMAGE,
  DRAGON_AIR_RANGE,
  DRAGON_BREATH_RADIUS,
  DRAGON_WIND_SPEED_FACTOR,
  DRAGON_RAIN_DAMAGE_PERCENT,
  DRAGON_STORM_DAMAGE_PERCENT,
  MAGE_SUPPORT_RANGE,
  MAGE_WARD_RANGE,
  ENHANCED_WARD_RANGE,
  THUNDER_RANGE,
  THUNDER_RADIUS,
  THUNDER_DAMAGE,
  THUNDER_MAX_TARGETS,
  Role,
  ROLE_COUNT,
  ROLE_META,
  Doctrine,
  Posture,
  FlightPhase,
  RunState,
  ArrowKind,
  MagicElement,
  MAGIC_ELEMENT_COUNT,
  WeatherKind,
  WEATHER_COUNT,
  SNOW_ATTACK_RATE_MULT,
  FOG_MOVE_SPEED_MULT,
  MAX_METEORS,
  METEOR_EXPLOSION_RADIUS,
  METEOR_DAMAGE,
  MAX_TORNADOES,
  TORNADO_RADIUS,
  TORNADO_DPS_TICK,
  TORNADO_TICK_DAMAGE,
  Strategy,
  STRATEGY_COUNT,
  STRATEGY_META,
  FRONT_STANDS,
  worldToGameX,
  laneToWorldZ,
} from './constants.js';

const TRAINING_TIME = ROLE_META.map((r) => r.trainingTime);
const UNIT_HP = ROLE_META.map((r) => r.hp);
const BASE_DAMAGE = ROLE_META.map((r) => r.damage);
const ATTACK_INTERVAL = ROLE_META.map((r) => r.attackInterval);
const MOVE_SPEED = ROLE_META.map((r) => r.moveSpeed);
const BASE_RANGE = ROLE_META.map((r) => r.range);
const POPULATION_COST = ROLE_META.map((r) => r.populationCost);

const STRATEGY_COST = STRATEGY_META.map((s) => s.cost);
const STRATEGY_DURATION = STRATEGY_META.map((s) => s.duration);

const DOCTRINE_WEIGHTS = [
  [35, 10, 20, 25, 10], // Guard
  [25, 10, 40, 15, 10], // Volley
  [20, 15, 20, 15, 30], // Dragon
  [20, 40, 15, 15, 10], // Rush
];

const PREFERRED_STRATEGIES = [
  [Strategy.IronWall, Strategy.HolyHeal, Strategy.MagicShield, Strategy.Thunder, Strategy.IceArrow, Strategy.SummonTroll],
  [Strategy.StrongBow, Strategy.FireArrow, Strategy.IceArrow, Strategy.PoisonArrow, Strategy.ArrowRain],
  [Strategy.DragonRage, Strategy.AirControl, Strategy.MagicShield, Strategy.Hurricane, Strategy.IceArrow],
  [Strategy.IronCavalry, Strategy.AllAttack, Strategy.Recruit, Strategy.Thunder, Strategy.PoisonArrow],
];

const DOCTRINE_PREFERENCE = [5, 9, 11, 12];
const LANE_OFFSETS = [-8, -3, 2, 7];
const RALLY_X = [82.0, 72.0, 61.0, 53.0, 92.0];
const BASE_RALLY_THRESHOLD = [13, 12, 11, 10];
const ROLE_LIMIT_PERCENT = [40, 40, 50, 30];
const ACTIVE_SKILL_COOLDOWNS = Object.freeze({ volley: 12, fireRain: 24, gust: 10, tornado: 24 });
const DIFFICULTIES = Object.freeze({
  easy: { hp: 0.85, attack: 0.8, training: 0.85 },
  normal: { hp: 1, attack: 1, training: 1 },
  hard: { hp: 1.15, attack: 1.15, training: 1.1 },
  hell: { hp: 1.35, attack: 1.3, training: 1.25 },
});
const LEVEL_HP_BONUS = 0.2;
const LEVEL_ATTACK_BONUS = 0.15;
const CASTLE_UPGRADE_HP = 60;
const UPGRADE_COSTS = [25, 40];
const MANUAL_ORDERS = ['auto', 'attack', 'defend', 'focus', 'retreat'];
const SAVE_VERSION = 1;
const FOREST_SIGN_HP = 24;
const TORNADO_CARRY_TIME = 1.55;
const AIRDROP_REWARDS = [
  { name: '谋略卷轴', points: 24, reserve: 0 },
  { name: '征兵军粮', points: 0, reserve: 36 },
  { name: '综合补给', points: 12, reserve: 20 },
];

function createAirdrop() {
  return { phase: 'waiting', x: GAME_WIDTH / 2, timer: 16, reward: 0, owner: -1, progress: 0, contested: false };
}

function createForestSign() {
  return { phase: 'forest', x: GAME_WIDTH / 2, dropAt: -1, hp: FOREST_SIGN_HP, brokenAt: 0 };
}

function createRoundStats() {
  return Array.from({ length: 2 }, () => ({ kills: 0, damage: 0, healing: 0, strategies: 0 }));
}

function normalizeSandbox(config = {}) {
  const count = (value) => Number.isFinite(Number(value)) ? Math.max(5, Math.min(TEAM_SIZE, Math.trunc(Number(value)))) : TEAM_SIZE;
  const weather = Number(config.weather ?? -1);
  return {
    leftCount: count(config.leftCount),
    rightCount: count(config.rightCount),
    weather: Number.isInteger(weather) && weather >= -1 && weather < WEATHER_COUNT ? weather : -1,
    terrain: config.terrain === 'flat' || TERRAIN_PROFILES.some(([id]) => id === config.terrain) ? config.terrain : 'random',
    boss: ['auto', 'on', 'off'].includes(config.boss) ? config.boss : 'auto',
  };
}

// State stays JSON-compatible while restoring the typed arrays used by the simulation.
function copySaveValue(value, template) {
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


function clampCol(x) {
  const ix = Math.trunc(x);
  if (ix < 0) return 0;
  if (ix >= GAME_WIDTH) return GAME_WIDTH - 1;
  return ix;
}

function createTornadoFlight() {
  return { slot: -1, lift: 0, carry: 0, drift: 0, dragonHeld: false, dropSpeed: 0, dragonCarrier: 0,
    standThrow: createStandThrow() };
}

function createStandThrow() {
  return { active: false, time: 0, startX: 0, startY: 0, startLane: 0, standX: 0, y: 0, standBlend: 0,
    arc: 0, damage: 0, creditEnemy: false };
}

const STAND_THROW_FLIGHT = 1.1;
const STAND_THROW_RECOVERY = 1.95;
const STAND_THROW_END = 3.02;
const STAND_LANE = FRONT_STANDS.z / laneToWorldZ(1);
const STAND_GAME_Y = 282 - (FRONT_STANDS.nominalGroundY + FRONT_STANDS.firstStep) / 0.2;

function createDragonState(hp = 220, alive = false) {
  return {
    alive, x: 200, y: 82, vx: -44, laneOffset: 0, bobPhase: 0, hp, maxHp: hp,
    fireTimer: 2.4, fireFlash: 0, hurtFlash: 0, grabPhase: 'idle', grabTimer: 5, grabSerial: -1,
  };
}

function createUnit() {
  return {
    tornado: createTornadoFlight(),
    alive: false,
    level: 1,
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
  };
}

function resetUnit(u) {
  u.alive = true;
  u.level = 1;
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
  u.effectRadius = DRAGON_BREATH_RADIUS;
  u.leftSide = true;
  u.garrisonSlot = -1;
  u.isTroll = false;
  u.blastLiftDuration = 0.42;
  u.thrownToCastle = false;
  u.thrownFromLeft = true;
  u.trollRockCooldown = 0.0;
  u.trollGrabCooldown = 0.0;
  u.trollRegenTimer = 1.0;
}

export class ArcherSim {
  constructor({ onEvent } = {}) {
    this._onEvent = typeof onEvent === 'function' ? onEvent : null;

    this.terrainY = new Int16Array(GAME_WIDTH);
    this.terrainProfile = 'rolling';
    this.airdrop = createAirdrop();
    this.forestSign = createForestSign();
    this.terrainVersion = 0;
    this.terrainBaseline = new Int16Array(GAME_WIDTH);
    this.roundGeneration = 0;
    this.spawnSerial = 0;

    this.leftTeam = Array.from({ length: TEAM_SIZE }, createUnit);
    this.rightTeam = Array.from({ length: TEAM_SIZE }, createUnit);

    this.covers = [
      { x: 75, hp: 90, maxHp: 90, leftSide: true },
      { x: 110, hp: 90, maxHp: 90, leftSide: true },
      { x: 290, hp: 90, maxHp: 90, leftSide: false },
      { x: 325, hp: 90, maxHp: 90, leftSide: false },
    ];

    this.leftCatapult = {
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
    this.rightCatapult = {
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

    this.dragon = createDragonState();

    this.arrows = Array.from({ length: MAX_ARROWS }, () => ({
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
    }));

    this.crowdStones = Array.from({ length: MAX_CROWD_STONES }, () => ({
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
    this.crowdStoneTimer = 0.2;
    this.crowdThrowsFromFront = true;

    this.stuckArrows = Array.from({ length: MAX_STUCK_ARROWS }, () => ({
      active: false,
      tipX: 0.0,
      tipY: 0.0,
      dirX: 1.0,
      dirY: 0.0,
      ttl: 0.0,
    }));

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0.0,
      y: 0.0,
      vx: 0.0,
      vy: 0.0,
      ttl: 0.0,
    }));

    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false,
      x: 0.0,
      y: 0.0,
      timer: 0.0,
      text: '',
    }));

    this.blasts = Array.from({ length: MAX_BLASTS }, () => ({
      x: 0.0,
      y: 0.0,
      ttl: 0.0,
      radius: DRAGON_BREATH_RADIUS,
    }));

    this.streaks = Array.from({ length: WIND_STREAK_COUNT }, () => ({
      x: 0.0,
      y: 60.0,
      len: 10.0,
    }));

    this.rain = Array.from({ length: RAIN_COUNT }, () => ({
      x: 0.0,
      y: TOP_Y,
    }));

    this.state = RunState.Fighting;
    this.weather = WeatherKind.Clear;
    this.paused = false;
    this.newBestPending = false;

    this.currentScore = 0;
    this.highScore = 0;
    this.currentRound = 1;
    this.roundWins = [0, 0];
    this.wind = 0.0;
    this.windTarget = 0.0;
    this.windDriftTimer = 20.0;

    this.formation = [0, 0];
    this.castleHp = [CASTLE_MAX_HP, CASTLE_MAX_HP];
    this.castleMaxHp = [CASTLE_MAX_HP, CASTLE_MAX_HP];
    this.castleLevel = [1, 1];
    this.unitLevel = [1, 1];
    this.roundStats = createRoundStats();
    this.manualOrder = ['auto', 'auto'];
    this.manualFormation = [-1, -1];
    this.actionCooldowns = { volley: 0, fireRain: 0, gust: 0, tornado: 0 };
    this.difficulty = 'normal';
    this.sandboxConfig = null;
    this.populationBudget = [TEAM_SIZE * 4, TEAM_SIZE * 4];
    this.reservePopulation = [INITIAL_POOL, INITIAL_POOL];
    this.strategyPoints = [30.0, 30.0];
    this.strategyTimer = [
      new Float32Array(STRATEGY_COUNT),
      new Float32Array(STRATEGY_COUNT),
    ];
    this.strategyLastUsed = [
      new Float32Array(STRATEGY_COUNT).fill(-100.0),
      new Float32Array(STRATEGY_COUNT).fill(-100.0),
    ];
    this.strategyCooldown = [0.0, 0.0];
    this.strategyThinkTimer = [0.0, 0.0];
    this.recoveryTick = [0.0, 0.0];
    this.arrowRainPulse = [
      { delay: 0.0, remaining: 0 },
      { delay: 0.0, remaining: 0 },
    ];
    this.thunderPulse = [
      { delay: 0.0, remaining: 0 },
      { delay: 0.0, remaining: 0 },
    ];
    this.thunderX = [0.0, 0.0];
    this.thunderFlash = [0.0, 0.0];

    this.posture = [Posture.Guard, Posture.Guard];
    this.rallying = [true, true];
    this.postureTimer = [0.0, 0.0];
    this.rallyThreshold = [13, 13];
    this.shieldPreviouslyPresent = [false, false];
    this.enemyPreviouslyDiving = [false, false];
    this.recruited = [0, 0];
    this.losses = [0, 0];

    this.training = [
      Array.from({ length: ROLE_COUNT }, () => ({ active: false, remaining: 0.0 })),
      Array.from({ length: ROLE_COUNT }, () => ({ active: false, remaining: 0.0 })),
    ];
    this.deploymentCooldown = [0.0, 0.0];
    this.recruitQueue = [
      new Array(RECRUIT_QUEUE_SIZE).fill(Role.Shield),
      new Array(RECRUIT_QUEUE_SIZE).fill(Role.Shield),
    ];
    this.recruitCount = [0, 0];
    this.queueReplanTimer = [0.0, 0.0];

    this.battleTime = 0.0;
    this.feverTime = FEVER_TIME;
    this.weatherTimer = 14.0;
    this.lightningCooldown = 5.0;
    this.lightningTimer = 0.0;
    this.lightningX = 200.0;
    this.meteors = Array.from({ length: MAX_METEORS }, () => ({
      active: false,
      x: 0.0,
      y: 0.0,
      vx: 0.0,
      vy: 0.0,
      radius: METEOR_EXPLOSION_RADIUS,
    }));
    this.meteorCooldown = 1.2;
    this.tornadoes = Array.from({ length: MAX_TORNADOES }, () => ({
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
    this.tornadoCooldown = 1.6;
    this.volleyBuffTimer = 0.0;
    this.castleFireRainTimer = 0.0;
    this.castleFireRainTick = 0.0;
    this.sfxReleaseCd = 0.0;
    this.sfxDrawCd = 0.0;
    this.sfxHitCd = 0.0;
    this.sfxHoofCd = 0.0;
    this.sfxChargeShoutCd = 0.0;
    this.stateTimer = 0.0;
    this.bannerTimer = 0.0;
    this.bannerText = '';
    this.shakeFrames = 0;

    this.autoStrategy = [true, true];
    this.autoRecruit = [true, true];
    this.teamConfig = [TEAM_SIZE, TEAM_SIZE];
    this.arrowElementOverride = [-1, -1];
    this.magicElementOverride = [-1, -1];
    this._mageElementCounter = [0, 0];

    this.animTick = 0;
    this.rng = 0x20040518 >>> 0;
  }

  _emit(type, payload = {}) {
    if (this._onEvent) {
      this._onEvent(type, payload);
    }
  }

  _nextRand() {
    let s = this.rng >>> 0;
    s = (s ^ ((s << 13) >>> 0)) >>> 0;
    s = (s ^ (s >>> 17)) >>> 0;
    s = (s ^ ((s << 5) >>> 0)) >>> 0;
    this.rng = s >>> 0;
    return this.rng;
  }

  _randUnit() {
    return (this._nextRand() & 0xffff) / 65535.0;
  }

  begin(bestScore = 0) {
    this.highScore = bestScore;
    this.newBestPending = false;
    this.paused = false;
    this.resetRun();
  }

  resetRun({ keepRoundWins = false } = {}) {
    this.currentScore = 0;
    this.currentRound = 1;
    if (!keepRoundWins) this.roundWins.fill(0);
    this.paused = false;
    this.castleLevel.fill(1);
    this.unitLevel.fill(1);
    this.volleyBuffTimer = 0.0;
    this.castleFireRainTimer = 0.0;
    this.castleFireRainTick = 0.0;
    this.sfxReleaseCd = 0.0;
    this.sfxDrawCd = 0.0;
    this.sfxHitCd = 0.0;
    this.sfxHoofCd = 0.0;
    this.sfxChargeShoutCd = 0.0;
    this.bannerTimer = 0.0;
    this.bannerText = '';
    for (let i = 0; i < WIND_STREAK_COUNT; i++) {
      this.streaks[i].x = this._randUnit() * 390.0;
      this.streaks[i].y = 48.0 + this._randUnit() * 95.0;
      this.streaks[i].len = 4.0;
    }
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rain[i].x = this._randUnit() * 400.0;
      this.rain[i].y = TOP_Y + this._randUnit() * 230.0;
    }
    this.startRound(1);
  }

  togglePause() {
    this.paused = !this.paused;
  }

  setPaused(val) {
    this.paused = Boolean(val);
  }

  setAutoStrategy(side, enabled) {
    if (side === 0 || side === 1) {
      this.autoStrategy[side] = Boolean(enabled);
    }
  }

  setAutoRecruit(side, enabled) {
    if ((side === 0 || side === 1) && this.autoRecruit[side] !== Boolean(enabled)) {
      this.autoRecruit[side] = Boolean(enabled);
      if (!this.autoRecruit[side]) {
        this.recruitCount[side] = 0;
      } else {
        this.queueReplanTimer[side] = 0.0;
      }
    }
  }

  setDifficulty(difficulty) {
    if (!Object.hasOwn(DIFFICULTIES, difficulty)) return false;
    this.difficulty = difficulty;
    return true;
  }

  setFormation(side, formation) {
    if (formation === 'auto') formation = -1;
    if ((side !== 0 && side !== 1) || !Number.isInteger(formation) || formation < -1 || formation >= Doctrine.Count) return false;
    this.manualFormation[side] = formation;
    if (formation >= 0) {
      this.formation[side] = formation;
      this.rallyThreshold[side] = BASE_RALLY_THRESHOLD[formation];
      this.queueReplanTimer[side] = 0;
    }
    return true;
  }

  setManualOrder(side, order) {
    if ((side !== 0 && side !== 1) || !MANUAL_ORDERS.includes(order)) return false;
    this.manualOrder[side] = order;
    if (order === 'auto') {
      this.postureTimer[side] = 0;
    } else {
      this._applyManualOrder(side);
    }
    return true;
  }

  _applyManualOrder(side) {
    const order = this.manualOrder[side];
    this.posture[side] = order === 'retreat' ? Posture.Retreat : order === 'defend' ? Posture.Guard : Posture.Attack;
    this.rallying[side] = order === 'defend';
    this.postureTimer[side] = 0;
  }

  getUpgradeStatus(side, kind) {
    if ((side !== 0 && side !== 1) || !['units', 'castle'].includes(kind)) return { level: 0, cost: 0, canUpgrade: false, reason: '无效升级' };
    const level = kind === 'units' ? this.unitLevel[side] : this.castleLevel[side];
    const cost = UPGRADE_COSTS[level - 1] ?? 0;
    const reason = level >= 3 ? '已满级' : this.paused || this.state !== RunState.Fighting || this.castleHp[side] <= 0 ? '当前无法升级' : this.strategyPoints[side] < cost ? `需要 ${cost} 战术点` : '';
    return { level, cost, canUpgrade: !reason, reason };
  }

  upgrade(side, kind) {
    const status = this.getUpgradeStatus(side, kind);
    if (!status.canUpgrade) return false;
    this.strategyPoints[side] -= status.cost;
    if (kind === 'units') {
      this.unitLevel[side]++;
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      for (const unit of team) {
        if (!unit.alive) continue;
        const previousMax = unit.maxHp;
        const base = UNIT_HP[unit.role] * (unit.isTroll ? 5 : 1);
        unit.level = this.unitLevel[side];
        unit.maxHp = this._unitMaxHp(base, side);
        unit.hp = Math.max(1, Math.min(unit.maxHp, unit.hp + unit.maxHp - previousMax));
      }
    } else {
      this.castleLevel[side]++;
      this.castleMaxHp[side] += CASTLE_UPGRADE_HP;
      this.castleHp[side] = Math.min(this.castleMaxHp[side], this.castleHp[side] + CASTLE_UPGRADE_HP);
      const catapult = side === 0 ? this.leftCatapult : this.rightCatapult;
      catapult.maxHp += 20;
      if (catapult.alive) catapult.hp += 20;
    }
    return true;
  }

  _unitMaxHp(base, side) {
    const difficulty = side === 1 && !this.sandboxConfig ? DIFFICULTIES[this.difficulty].hp : 1;
    return Math.round(base * difficulty * (1 + (this.unitLevel[side] - 1) * LEVEL_HP_BONUS));
  }

  startSandbox(config = {}) {
    this.sandboxConfig = normalizeSandbox(config);
    this.setTeamConfig(this.sandboxConfig.leftCount, this.sandboxConfig.rightCount);
    this.resetRun();
    return true;
  }

  stopSandbox() {
    this.sandboxConfig = null;
    this.setTeamConfig(TEAM_SIZE, TEAM_SIZE);
    this.resetRun();
  }

  exportState() {
    const state = {};
    for (const [key, value] of Object.entries(this)) {
      if (key !== '_onEvent') state[key] = value;
    }
    return JSON.parse(JSON.stringify({ version: SAVE_VERSION, state }, (_key, value) => ArrayBuffer.isView(value) ? Array.from(value) : value));
  }

  importState(save) {
    if (!save || save.version !== SAVE_VERSION || !save.state || typeof save.state !== 'object') return false;
    const source = save.state;
    const template = new ArcherSim();
    const next = {};
    try {
      for (const [key, value] of Object.entries(template)) {
        if (key === '_onEvent' || key === 'sandboxConfig' || key === 'covers') continue;
        if (key === 'roundWins' && !Object.hasOwn(source, key)) continue;
        if (key === 'terrainProfile' || key === 'airdrop' || key === 'forestSign') {
          next[key] = Object.hasOwn(source, key) ? copySaveValue(source[key], value) : value;
          continue;
        }
        if ((key === 'leftTeam' || key === 'rightTeam') && Array.isArray(source[key])) {
          next[key] = copySaveValue(source[key].map(unit => ({
            riderGrabCooldown: 3, riderGrabSerial: -1, ...unit,
            tornado: { ...createTornadoFlight(), ...unit.tornado, standThrow: { ...createStandThrow(), ...unit.tornado?.standThrow } },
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
        if (key === 'tornadoes' && Array.isArray(source[key])) {
          next[key] = copySaveValue(source[key].map(vortex => ({ summoned: false, ...vortex })), value);
          continue;
        }
        next[key] = copySaveValue(source[key], value);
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
      if (!Object.hasOwn(DIFFICULTIES, next.difficulty) || !Object.values(RunState).includes(next.state) || !Object.values(WeatherKind).includes(next.weather) || !next.manualOrder.every((order) => MANUAL_ORDERS.includes(order))) return false;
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
      }
      if (![...next.leftTeam, ...next.rightTeam].every((unit) => Number.isInteger(unit.role) && unit.role >= 0 && unit.role < ROLE_COUNT)) return false;
    } catch {
      return false;
    }
    next.roundGeneration = Math.max(this.roundGeneration, next.roundGeneration) + 1;
    next.terrainVersion = Math.max(this.terrainVersion, next.terrainVersion) + 1;
    next.highScore = Math.max(this.highScore, next.highScore);
    Object.assign(this, next);
    return true;
  }

  getReservePopulation(side) {
    return Math.floor(this.reservePopulation[side] ?? 0);
  }

  getRecruitStatus(side, role) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    let aliveOfRole = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && team[i].role === role) aliveOfRole++;
    }
    const isTraining = Boolean(this.training[side]?.[role]?.active);
    let queuedOfRole = 0;
    const qCount = this.recruitCount[side] ?? 0;
    const queue = this.recruitQueue[side];
    for (let i = 0; i < qCount; i++) {
      if (queue[i] === role) queuedOfRole++;
    }
    const totalCount = aliveOfRole + (isTraining ? 1 : 0) + queuedOfRole;
    const popMax = Math.floor(this.populationBudget[side] / 4);
    const limit = this._roleLimit(role, popMax);
    const cost = POPULATION_COST[role];
    const free = this.populationBudget[side] - this._committedPopulation(side);
    const active = this._trainingCount(side);
    const atLimit = totalCount >= limit;
    const fighting = !this.paused && this.state === RunState.Fighting && this.castleHp[side] > 0;
    const canStartNow =
      fighting &&
      !atLimit &&
      !isTraining &&
      active < MAX_SIMULTANEOUS_TRAINING &&
      cost <= free &&
      cost <= this.reservePopulation[side];
    const queueFull = qCount >= RECRUIT_QUEUE_SIZE;
    const canQueue = fighting && !atLimit && !queueFull;
    return {
      canStartNow,
      canQueue,
      atLimit,
      queueFull,
      cost,
      count: totalCount,
      limit,
      queuedCount: queuedOfRole,
      freePop: free,
    };
  }

  recruitUnit(side, role) {
    if (this.paused || this.state !== RunState.Fighting) return false;
    if (side !== 0 && side !== 1) return false;
    if (role < 0 || role >= ROLE_COUNT) return false;
    if (this.castleHp[side] <= 0) return false;

    const status = this.getRecruitStatus(side, role);
    if (status.atLimit) return false;

    if (status.canStartNow) {
      this.reservePopulation[side] -= status.cost;
      this.training[side][role].active = true;
      this.training[side][role].remaining = TRAINING_TIME[role];
      return true;
    }
    if (status.canQueue) {
      this.recruitQueue[side][this.recruitCount[side]++] = role;
      return true;
    }
    return false;
  }

  cancelTraining(side, role) {
    if (side !== 0 && side !== 1) return false;
    if (role < 0 || role >= ROLE_COUNT) return false;
    if (!this.training[side][role].active) return false;
    this.training[side][role].active = false;
    this.training[side][role].remaining = 0.0;
    this.reservePopulation[side] = Math.min(
      POOL_CAP,
      this.reservePopulation[side] + POPULATION_COST[role]
    );
    return true;
  }

  cancelQueuedRecruit(side, index) {
    if (side !== 0 && side !== 1) return false;
    if (index < 0 || index >= this.recruitCount[side]) return false;
    for (let i = index + 1; i < this.recruitCount[side]; i++) {
      this.recruitQueue[side][i - 1] = this.recruitQueue[side][i];
    }
    this.recruitCount[side]--;
    return true;
  }

  setArrowElementOverride(side, kind) {
    if (side === 0 || side === 1) {
      this.arrowElementOverride[side] = kind;
    }
  }

  setMagicElementOverride(side, elem) {
    if (side === 0 || side === 1) {
      this.magicElementOverride[side] = elem;
    }
  }

  getUnitArrowElement(a) {
    return this._resolveArrowKind(a, false);
  }

  getUnitMagicElement(a) {
    return this._resolveMagicElement(a);
  }

  _resolveArrowKind(a, forceFireArrow) {
    if (forceFireArrow) return ArrowKind.Fire;
    const side = a.leftSide ? 0 : 1;
    if (this.isStrategyActive(side, Strategy.FireArrow)) return ArrowKind.Fire;
    if (this.isStrategyActive(side, Strategy.IceArrow)) return ArrowKind.Ice;
    if (this.isStrategyActive(side, Strategy.PoisonArrow)) return ArrowKind.Poison;
    if (this.arrowElementOverride[side] >= 0) return this.arrowElementOverride[side];
    return a.arrowElement ?? ArrowKind.Normal;
  }

  _resolveMagicElement(a) {
    const side = a.leftSide ? 0 : 1;
    if (this.magicElementOverride[side] >= 0) return this.magicElementOverride[side];
    return a.magicElement ?? MagicElement.Fire;
  }

  _hasDebuff(u) {
    return u.freezeTimer > 0 || u.poisonTicks > 0 || u.burnTicks > 0 || u.slowTimer > 0;
  }

  _cleanseUnit(u) {
    u.burnTicks = 0;
    u.burnTickTimer = 0.0;
    u.poisonTicks = 0;
    u.poisonTickTimer = 0.0;
    u.slowTimer = 0.0;
    if (u.freezeTimer > 0) {
      u.freezeTimer = 0.0;
      u.freezeImmuneTimer = Math.max(u.freezeImmuneTimer, 1.5);
    }
    u.healFlash = Math.max(u.healFlash, 0.45);
  }

  setTeamConfig(leftCount, rightCount) {
    const l = Math.max(5, Math.min(TEAM_SIZE, Math.trunc(leftCount)));
    const r = Math.max(5, Math.min(TEAM_SIZE, Math.trunc(rightCount)));
    this.teamConfig[0] = l;
    this.teamConfig[1] = r;
  }

  getStrategyStatus(side, strategyId) {
    if ((side !== 0 && side !== 1) || !Number.isInteger(strategyId) || strategyId < 0 || strategyId >= STRATEGY_COUNT) return { canCast: false, cooldown: 0, active: false, reason: '无效战术' };
    const cooldown = this.strategyCooldown[side];
    const active = this.isStrategyActive(side, strategyId);
    const activeCount = this.strategyTimer[side].filter((time) => time > 0).length;
    let reason = '';
    if (this.paused || this.state !== RunState.Fighting || this.castleHp[side] <= 0) reason = '当前无法释放';
    else if (active) reason = '生效中';
    else if (cooldown > 0) reason = `冷却 ${cooldown.toFixed(1)}s`;
    else if (activeCount >= 2) reason = '战术已满';
    else if (strategyId === Strategy.SummonTroll && !this._trollSlot(side)) reason = '没有空余出战位置';
    else if (this.strategyPoints[side] < STRATEGY_COST[strategyId]) reason = `需要 ${STRATEGY_COST[strategyId]} 战术点`;
    return { canCast: !reason, cooldown, active, reason };
  }

  castStrategy(side, strategyId) {
    return this._activateStrategy(side, strategyId);
  }

  consumeNewBestFlag() {
    const f = this.newBestPending;
    this.newBestPending = false;
    return f;
  }

  getAliveCount(side) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    let cnt = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive) cnt++;
    }
    return cnt;
  }

  getUsedPopulation(side) {
    return this._usedPopulation(side === 0 ? this.leftTeam : this.rightTeam);
  }

  getCommittedPopulation(side) {
    return this._committedPopulation(side);
  }

  getPopulationBudget(side) {
    return this.populationBudget[side];
  }

  getBattleWind() {
    const dir =
      (this.isStrategyActive(0, Strategy.Hurricane) ? 1 : 0) -
      (this.isStrategyActive(1, Strategy.Hurricane) ? 1 : 0);
    if (dir === 0) return this.wind;
    return Math.max(-1.0, Math.min(1.0, 0.35 * this.wind + dir * 0.9));
  }

  getBuffTag() {
    return this.castleFireRainTimer > 0.0
      ? '火雨'
      : this.volleyBuffTimer > 0.0
        ? '齐射'
        : '';
  }

  getVisualY(unit) {
    if (unit.role === Role.DragonRider) return unit.flightY - unit.tornado.lift;
    const lift =
      unit.blastLiftTimer > 0.0
        ? Math.sin(Math.PI * Math.min(1.0, unit.blastLiftTimer / (unit.blastLiftDuration || 0.42))) * unit.blastLiftHeight
        : 0.0;
    return unit.groundY + unit.laneOffset + unit.tornado.drift - lift - unit.tornado.lift;
  }

  getCastleX(left) {
    return left ? 22.0 : 378.0;
  }

  isStrategyActive(side, strategyId) {
    return this.strategyTimer[side][strategyId] > 0.0;
  }

  _addScore(pts) {
    this.currentScore += pts;
    if (!this.sandboxConfig && this.currentScore > this.highScore) {
      this.highScore = this.currentScore;
      this.newBestPending = true;
    }
  }

  _addParticles(x, y, count) {
    for (let n = 0; n < count; n++) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = this.particles[i];
        if (!pt.active) {
          pt.active = true;
          pt.x = x;
          pt.y = y;
          const ang = this._randUnit() * 6.283185;
          const spd = 35.0 + this._randUnit() * 90.0;
          pt.vx = Math.cos(ang) * spd;
          pt.vy = Math.sin(ang) * spd - 25.0;
          pt.ttl = 0.22 + this._randUnit() * 0.2;
          break;
        }
      }
    }
  }

  _addPopup(x, y, txt) {
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pp = this.popups[i];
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

  _showBanner(txt, sec) {
    this.bannerText = txt;
    this.bannerTimer = sec;
  }

  getAirdropRewardName() {
    return AIRDROP_REWARDS[this.airdrop.reward].name;
  }

  _updateAirdrop(dt) {
    const drop = this.airdrop;
    drop.timer -= dt;
    if (drop.phase === 'waiting') {
      if (drop.timer > 0) return;
      drop.phase = 'falling';
      drop.x = GAME_WIDTH * 0.5 + Math.round((this._randUnit() - 0.5) * 32);
      drop.reward = this._nextRand() % AIRDROP_REWARDS.length;
      drop.timer = AIRDROP_DESCENT;
      this._showBanner(`空投来袭 · ${this.getAirdropRewardName()}`, 2);
      return;
    }
    if (drop.phase === 'falling') {
      if (drop.timer > 0) return;
      drop.phase = 'landed';
      drop.timer = 22;
      this._addParticles(drop.x, this.terrainY[clampCol(drop.x)] - 3, 8);
    }
    if (drop.timer <= 0) {
      this.airdrop = { ...createAirdrop(), timer: 28 };
      this._showBanner('空投补给已过期', 1.4);
      return;
    }

    const inRange = (unit) => unit.alive && unit.garrisonSlot < 0 && unit.role !== Role.DragonRider &&
      !unit.thrownToCastle && unit.tornado.lift === 0 && Math.abs(unit.x - drop.x) <= AIRDROP_RADIUS;
    const blue = this.leftTeam.some(inRange);
    const red = this.rightTeam.some(inRange);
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
    this._addStrategyPoints(side, reward.points);
    this.reservePopulation[side] = Math.min(POOL_CAP, this.reservePopulation[side] + reward.reserve);
    this._showBanner(`${side === 0 ? '蓝方' : '红方'}夺取空投 · ${reward.name}`, 2.4);
    this._addParticles(drop.x, this.terrainY[clampCol(drop.x)] - 12, 12);
    this.airdrop = { ...createAirdrop(), timer: 28 };
  }

  _updateForestSign() {
    const sign = this.forestSign;
    if (sign.phase === 'forest' && sign.dropAt >= 0 && this.battleTime >= sign.dropAt) sign.phase = 'flying';
    if (sign.phase === 'flying' && this.battleTime >= sign.dropAt + FOREST_SIGN_FLIGHT_TIME) {
      sign.phase = 'landed';
      this._emit('hit', { x: sign.x, y: this.terrainY[clampCol(sign.x)] });
    }
  }

  _damageForestSign(damage, x, y, radius, laneOffset = 0) {
    const sign = this.forestSign;
    if (sign.phase !== 'landed') return false;
    const ground = this.terrainY[clampCol(sign.x)];
    if (Math.abs(sign.x - x) > 14 + radius || Math.abs(ground - 15 - y) > 11 + radius ||
        Math.abs(laneOffset) > 5 + radius) return false;
    sign.hp = Math.max(0, sign.hp - damage);
    if (sign.hp === 0) {
      sign.phase = 'broken';
      sign.brokenAt = this.battleTime;
    }
    return true;
  }

  _generateTerrain(roundNum) {
    const sandboxTerrain = this.sandboxConfig?.terrain;
    const selected = TERRAIN_PROFILES.findIndex(([id]) => id === sandboxTerrain);
    const kind = selected >= 0 ? selected : this._nextRand() % TERRAIN_PROFILES.length;
    this.terrainProfile = sandboxTerrain === 'flat' ? 'flat' : TERRAIN_PROFILES[kind][0];
    const phase = this._randUnit() * 1.5;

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
      const hills = Math.sin(nx * Math.PI * (8 + 2*(kind%3)) + phase * 3) * 7.5
        + Math.sin(nx * Math.PI * 17 - phase * 2) * 3.2;
      if (kind < 5) h += fade * fade * (3 - 2 * fade) * hills;
      let iy = Math.round(sandboxTerrain === 'flat' ? 242 : h);
      if (iy < 140) iy = 140;
      if (iy > 266) iy = 266;
      this.terrainY[x] = iy;
    }

    if (this._nextRand() & 1) {
      for (let x = 0; x < GAME_WIDTH / 2; x++) {
        const old = this.terrainY[x];
        this.terrainY[x] = this.terrainY[GAME_WIDTH - 1 - x];
        this.terrainY[GAME_WIDTH - 1 - x] = old;
      }
    }
    const pad = CASTLE_HALF_WIDTH * 2 + 2;
    this.terrainY.fill(this.terrainY[pad], 0, pad);
    this.terrainY.fill(this.terrainY[GAME_WIDTH-1-pad], GAME_WIDTH-pad);
    this._smoothTerrain();
    this.terrainBaseline.set(this.terrainY);
    this.terrainVersion++;
  }

  _smoothTerrain() {
    const maxSlope = 2;
    for (let x = 1; x < GAME_WIDTH; x++) {
      this.terrainY[x] = Math.max(this.terrainY[x], this.terrainY[x - 1] - maxSlope);
    }
    for (let x = GAME_WIDTH - 2; x >= 0; x--) {
      this.terrainY[x] = Math.max(this.terrainY[x], this.terrainY[x + 1] - maxSlope);
    }
  }

  startRound(roundNum) {
    this.currentRound = roundNum;
    this.roundGeneration++;
    this.roundStats = createRoundStats();
    this.airdrop = createAirdrop();
    this.forestSign = createForestSign();
    if (Math.random() < 0.32) {
      this.forestSign.dropAt = 14 + Math.random() * 19;
      this.forestSign.x += (Math.random() < 0.5 ? -1 : 1) * 36;
    }
    this.actionCooldowns = { volley: 0, fireRain: 0, gust: 0, tornado: 0 };
    this.volleyBuffTimer = 0;
    this.castleFireRainTimer = 0;
    this.castleFireRainTick = 0;
    for (let side = 0; side < 2; side++) {
      this.castleMaxHp[side] = CASTLE_MAX_HP + (this.castleLevel[side] - 1) * CASTLE_UPGRADE_HP;
      this.castleHp[side] = this.castleMaxHp[side];
    }
    for (let i = 0; i < MAX_ARROWS; i++) this.arrows[i].active = false;
    for (const stone of this.crowdStones) {
      stone.active = false;
      stone.restTime = 0.0;
    }
    this.crowdStoneTimer = 0.2;
    this.crowdThrowsFromFront = true;
    for (let i = 0; i < MAX_STUCK_ARROWS; i++) this.stuckArrows[i].active = false;
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
    for (let i = 0; i < MAX_POPUPS; i++) this.popups[i].active = false;
    for (let i = 0; i < MAX_BLASTS; i++) {
      this.blasts[i].x = 0.0;
      this.blasts[i].y = 0.0;
      this.blasts[i].ttl = 0.0;
      this.blasts[i].radius = DRAGON_BREATH_RADIUS;
    }
    this.shakeFrames = 0;

    this._generateTerrain(roundNum);
    this.wind = this._randUnit() * 2.0 - 1.0;
    this.windTarget = this.wind;
    this.windDriftTimer = 20.0 + this._randUnit() * 5.0;

    this._deployTeam(this.leftTeam, this.teamConfig[0], true);
    this._deployTeam(this.rightTeam, this.teamConfig[1], false);
    this.battleTime = 0.0;

    for (let side = 0; side < 2; side++) {
      this.strategyPoints[side] = 30.0;
      this.strategyCooldown[side] = 0.0;
      this.strategyThinkTimer[side] = 0.0;
      this.recoveryTick[side] = 0.0;
      this.arrowRainPulse[side].delay = 0.0;
      this.arrowRainPulse[side].remaining = 0;
      this.thunderPulse[side].delay = 0.0;
      this.thunderPulse[side].remaining = 0;
      this.thunderX[side] = 0.0;
      this.thunderFlash[side] = 0.0;
      this.strategyTimer[side].fill(0.0);
      this.strategyLastUsed[side].fill(-100.0);
    }

    this.covers = [
      { x: 75, hp: 90, maxHp: 90, leftSide: true },
      { x: 110, hp: 90, maxHp: 90, leftSide: true },
      { x: 290, hp: 90, maxHp: 90, leftSide: false },
      { x: 325, hp: 90, maxHp: 90, leftSide: false },
    ];

    this.leftCatapult = {
      alive: true,
      x: 51.0,
      groundY: this.terrainY[51],
      facing: 1,
      hp: 120 + 20 * (this.castleLevel[0] - 1),
      maxHp: 120 + 20 * (this.castleLevel[0] - 1),
      reloadTimer: 3.2,
      armAngle: 0.2,
      hurtFlash: 0.0,
    };
    this.rightCatapult = {
      alive: true,
      x: 349.0,
      groundY: this.terrainY[349],
      facing: -1,
      hp: 120 + 20 * (this.castleLevel[1] - 1),
      maxHp: 120 + 20 * (this.castleLevel[1] - 1),
      reloadTimer: 3.2,
      armAngle: 0.2,
      hurtFlash: 0.0,
    };

    this.weather = this.sandboxConfig && this.sandboxConfig.weather >= 0 ? this.sandboxConfig.weather : this._pickRandomWeather(-1);
    this.weatherTimer = 14.0 + this._randUnit() * 6.0;
    this.lightningCooldown = 2.6 + this._randUnit() * 2.2;
    this.lightningTimer = 0.0;
    this.meteorCooldown = 1.0 + this._randUnit() * 0.9;
    this.tornadoCooldown = 1.4 + this._randUnit() * 1.2;
    for (let i = 0; i < MAX_METEORS; i++) this.meteors[i].active = false;
    for (let i = 0; i < MAX_TORNADOES; i++) this.tornadoes[i].active = false;

    const bossMode = this.sandboxConfig?.boss || 'auto';
    if (bossMode === 'on' || (bossMode === 'auto' && roundNum % 3 === 0)) {
      const hp = Math.min(360, 200 + roundNum * 15);
      this.dragon = createDragonState(hp, true);
    } else this.dragon = createDragonState();

    this.state = RunState.Fighting;
    this.stateTimer = 0;
    this.bannerText = `第 ${roundNum} 回合 对决`;
    this.bannerTimer = 1.5;
  }

  _roleLimit(role, population) {
    if (role === Role.DragonRider) return Math.max(1, Math.floor(population / 10));
    return Math.max(1, Math.floor((population * ROLE_LIMIT_PERCENT[role] + 99) / 100));
  }

  _usedPopulation(team) {
    let used = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && !team[i].isTroll) used += POPULATION_COST[team[i].role];
    }
    return used;
  }

  _airExposed(unit) {
    return unit.role !== Role.DragonRider || unit.flightPhase !== FlightPhase.Cruise || unit.tornado.lift > 0;
  }

  _hitY(unit) {
    return (unit.role === Role.DragonRider ? unit.flightY : unit.groundY - 12.0) - unit.tornado.lift;
  }

  _attackRange(a, direction) {
    if (a.isTroll) return 28.0;
    if (a.role !== Role.Bow) return BASE_RANGE[a.role];
    let range = a.garrisonSlot >= 0 ? WALL_ARCHER_RANGE : BASE_RANGE[a.role];
    if (a.garrisonSlot < 0 && a.groundY < 225.0) range *= 1.1;
    const tailwind = this.getBattleWind() * direction;
    if (tailwind > 0.1) range *= 1.2;
    else if (tailwind < -0.1) range *= 0.85;
    if (this.isStrategyActive(a.leftSide ? 0 : 1, Strategy.StrongBow)) range *= 1.25;
    return range;
  }

  _terrainMoveSpeed(a, direction) {
    const x = clampCol(a.x);
    const ahead = clampCol(x + direction * 2);
    const slope = this.terrainY[ahead] - this.terrainY[x];
    const speed = (a.isTroll ? 26.0 : MOVE_SPEED[a.role]) * this._moveMultiplier(a);
    return speed * (slope < 0 ? 0.75 : slope > 0 ? 1.25 : 1.0) / ROAD_STRETCH;
  }

  _closeBowThreat(a, opponents) {
    if (a.garrisonSlot >= 0) return null;
    let nearest = null;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const enemy = opponents[i];
      if (!enemy.alive || enemy.garrisonSlot >= 0 || enemy.role === Role.DragonRider) continue;
      if (
        Math.abs(enemy.x - a.x) < BOW_MIN_RANGE &&
        (!nearest || Math.abs(enemy.x - a.x) < Math.abs(nearest.x - a.x))
      ) {
        nearest = enemy;
      }
    }
    return nearest;
  }

  _unitGroundY(unit) {
    if (unit.garrisonSlot >= 0) {
      return this.terrainY[clampCol(this.getCastleX(unit.leftSide))] - CASTLE_HEIGHT;
    }
    return this.terrainY[clampCol(unit.x)];
  }

  _initializeUnit(a, role, isLeft, x) {
    resetUnit(a);
    a.role = role;
    a.x = x;
    a.homeX = x;
    a.targetX = x;
    a.groundY = this.terrainY[clampCol(x)];
    a.flightY = 96.0;
    a.leftSide = isLeft;
    a.facing = isLeft ? 1 : -1;
    a.laneOffset = LANE_OFFSETS[this._nextRand() % 4];
    a.targetX = isLeft ? RALLY_X[role] : GAME_WIDTH - RALLY_X[role];
    const side = isLeft ? 0 : 1;
    a.level = this.unitLevel[side];
    a.spawnSerial = ++this.spawnSerial;
    a.hp = this._unitMaxHp(UNIT_HP[role], side);
    a.maxHp = a.hp;
    a.reloadTimer = 0.45 + this._randUnit() * 1.4;
    a.healCooldown = 2.8 + this._randUnit();
    a.protectionCooldown = 1.5 + this._randUnit();
    a.atkBuffCooldown = 1.5 + this._randUnit();
    a.cleanseCooldown = 1.5 + this._randUnit();
    a.wallCooldown = 1.5 + this._randUnit();
    a.drawDuration = 0.25 + this._randUnit() * 0.12;
    a.walkPhase = this._randUnit() * 6.28;
    if (role === Role.Bow) {
      const roll = this._randUnit();
      if (roll < 0.35) a.arrowElement = ArrowKind.Normal;
      else if (roll < 0.60) a.arrowElement = ArrowKind.Fire;
      else if (roll < 0.80) a.arrowElement = ArrowKind.Ice;
      else a.arrowElement = ArrowKind.Poison;
    } else if (role === Role.Mage) {
      a.magicElement = this._mageElementCounter[side]++ % MAGIC_ELEMENT_COUNT;
    }
  }

  _initializeGuard(unit, isLeft, position) {
    const offset = position === 0 ? -10.0 : 10.0;
    const x = this.getCastleX(isLeft) + (isLeft ? offset : -offset);
    this._initializeUnit(unit, Role.Bow, isLeft, x);
    unit.arrowElement = ArrowKind.Normal;
    unit.garrisonSlot = position;
    unit.laneOffset = 0;
    unit.groundY = this._unitGroundY(unit);
  }

  _deployTeam(team, population, isLeft) {
    const pop = Math.max(5, Math.min(TEAM_SIZE, population));
    const side = isLeft ? 0 : 1;
    const style = this.manualFormation[side] >= 0 ? this.manualFormation[side] : this._nextRand() % Doctrine.Count;
    this.formation[side] = style;
    this.populationBudget[side] = pop * 4;
    this.reservePopulation[side] = INITIAL_POOL;
    this.deploymentCooldown[side] = 0.0;
    this.recruitCount[side] = 0;
    this.queueReplanTimer[side] = 0.0;
    for (let r = 0; r < ROLE_COUNT; r++) {
      this.training[side][r].active = false;
      this.training[side][r].remaining = 0.0;
    }
    this.posture[side] = Posture.Guard;
    this.rallying[side] = true;
    this.postureTimer[side] = 0.0;
    this.rallyThreshold[side] = Math.min(pop, BASE_RALLY_THRESHOLD[style] + (this._nextRand() % 2));
    this.shieldPreviouslyPresent[side] = false;
    this.enemyPreviouslyDiving[side] = false;
    this.recruited[side] = CASTLE_GUARD_COUNT;
    this.losses[side] = 0;

    for (let i = 0; i < TEAM_SIZE; i++) {
      resetUnit(team[i]);
      team[i].alive = false;
      if (i < CASTLE_GUARD_COUNT) {
        this._initializeGuard(team[i], isLeft, i);
      }
    }
  }

  _trainingCount(side) {
    let count = 0;
    for (let r = 0; r < ROLE_COUNT; r++) {
      if (this.training[side][r].active) count++;
    }
    return count;
  }

  _committedPopulation(side) {
    let used = this._usedPopulation(side === 0 ? this.leftTeam : this.rightTeam);
    for (let role = 0; role < ROLE_COUNT; role++) {
      if (this.training[side][role].active) used += POPULATION_COST[role];
    }
    return used;
  }

  _updateReinforcements(dt) {
    const firstSide = this.animTick & 1;
    for (let step = 0; step < 2; step++) {
      const side = (step + firstSide) & 1;
      if (this.castleHp[side] <= 0) continue;
      this.reservePopulation[side] = Math.min(
        POOL_CAP,
        this.reservePopulation[side] + POOL_REGEN_RATE * dt
      );
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      const enemy = side === 0 ? this.rightTeam : this.leftTeam;
      let slot = null;
      const allyCount = [0, 0, 0, 0, 0];
      const enemyCount = [0, 0, 0, 0, 0];
      let alive = 0;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive) {
          alive++;
          allyCount[team[i].role]++;
        } else if (!slot) {
          slot = team[i];
        }
        if (enemy[i].alive) enemyCount[enemy[i].role]++;
      }

      const trainingSpeed =
        (side === 1 && !this.sandboxConfig ? DIFFICULTIES[this.difficulty].training : 1) *
        (alive < EMERGENCY_THRESHOLD ? 1.5 : 1.0) *
        (this.battleTime >= FEVER_TIME ? 2.0 : 1.0) *
        (this.isStrategyActive(side, Strategy.Recruit) ? 1.5 : 1.0);
      this.deploymentCooldown[side] = Math.max(0.0, this.deploymentCooldown[side] - dt);
      this.queueReplanTimer[side] -= dt;

      let readyRole = -1;
      let longestWait = 0.0;
      for (let role = 0; role < ROLE_COUNT; role++) {
        const order = this.training[side][role];
        if (!order.active) continue;
        order.remaining -= dt * trainingSpeed;
        if (order.remaining <= longestWait) {
          longestWait = order.remaining;
          readyRole = role;
        }
      }

      if (slot && readyRole >= 0 && this.deploymentCooldown[side] <= 0.0) {
        const spawnX = 44.0 + this._randUnit() * 5.0;
        this._initializeUnit(slot, readyRole, side === 0, side === 0 ? spawnX : GAME_WIDTH - spawnX);
        slot.deployDust = 0.1;
        this.recruited[side]++;
        allyCount[readyRole]++;
        alive++;
        this.training[side][readyRole].active = false;
        this.training[side][readyRole].remaining = 0.0;
        this.deploymentCooldown[side] = DEPLOYMENT_INTERVAL;
      }

      let free = this.populationBudget[side] - this._committedPopulation(side);
      let active = this._trainingCount(side);
      for (let role = 0; role < ROLE_COUNT; role++) {
        if (this.training[side][role].active) allyCount[role]++;
      }

      const style = this.formation[side];
      const weights = DOCTRINE_WEIGHTS[style].slice();
      if (enemyCount[4] >= 2) {
        weights[2] = Math.floor((weights[2] * 13) / 10);
        weights[4] = Math.floor((weights[4] * 13) / 10);
      }
      if (enemyCount[0] >= 5) {
        weights[3] = Math.floor((weights[3] * 13) / 10);
      }
      if (style === Doctrine.Rush) {
        if (enemyCount[0] >= 2 && allyCount[3] < 3) weights[3] += 18;
        if (enemyCount[4] >= 1 && allyCount[2] < 3) weights[2] += 8;
      }
      if (style === Doctrine.Volley) {
        if (allyCount[0] * 2 < allyCount[2] + 2) weights[0] += 15;
        if (allyCount[3] * 3 < allyCount[2] + 2) weights[3] += 18;
        if (allyCount[4] === 0) weights[4] += 22;
        if (allyCount[1] === 0) weights[1] += 10;
      }
      if (style === Doctrine.Dragon && allyCount[4] >= 1) {
        weights[4] = Math.floor((weights[4] * 2) / 3);
        weights[0] += 6;
        weights[2] += 4;
      }
      if (allyCount[0] === 0) weights[0] += 32;

      const popMax = Math.floor(this.populationBudget[side] / 4);

      if (!this.autoRecruit[side]) {
        while (active < MAX_SIMULTANEOUS_TRAINING && free >= 4 && this.reservePopulation[side] >= 4.0) {
          let role = -1;
          let index = -1;
          for (let i = 0; i < this.recruitCount[side]; i++) {
            const candidate = this.recruitQueue[side][i];
            if (
              !this.training[side][candidate].active &&
              POPULATION_COST[candidate] <= free &&
              POPULATION_COST[candidate] <= this.reservePopulation[side] &&
              allyCount[candidate] < this._roleLimit(candidate, popMax)
            ) {
              role = candidate;
              index = i;
              break;
            }
          }
          if (role < 0) break;
          for (let i = index + 1; i < this.recruitCount[side]; i++) {
            this.recruitQueue[side][i - 1] = this.recruitQueue[side][i];
          }
          this.recruitCount[side]--;
          this.reservePopulation[side] -= POPULATION_COST[role];
          free -= POPULATION_COST[role];
          active++;
          allyCount[role]++;
          this.training[side][role].active = true;
          this.training[side][role].remaining = TRAINING_TIME[role];
        }
        continue;
      }

      const chooseRole = (capacity, pool, counts, idleOnly) => {
        const eligible = [0, 0, 0, 0, 0];
        let total = 0;
        for (let role = 0; role < ROLE_COUNT; role++) {
          if (
            (idleOnly && this.training[side][role].active) ||
            POPULATION_COST[role] > capacity ||
            POPULATION_COST[role] > pool ||
            counts[role] >= this._roleLimit(role, popMax)
          ) {
            continue;
          }
          eligible[role] = weights[role];
          total += eligible[role];
        }
        if (total === 0) return -1;
        let roll = this._nextRand() % total;
        for (let role = 0; role < ROLE_COUNT; role++) {
          if (roll < eligible[role]) return role;
          roll -= eligible[role];
        }
        return -1;
      };

      const planQueue = () => {
        this.recruitCount[side] = 0;
        const projected = allyCount.slice();
        let capacity = free;
        let pool = this.reservePopulation[side];
        while (this.recruitCount[side] < RECRUIT_QUEUE_SIZE) {
          const role = chooseRole(capacity, pool, projected, false);
          if (role < 0) break;
          this.recruitQueue[side][this.recruitCount[side]++] = role;
          projected[role]++;
          capacity -= POPULATION_COST[role];
          pool -= POPULATION_COST[role];
        }
        this.queueReplanTimer[side] = 1.0;
      };

      if (this.queueReplanTimer[side] <= 0.0 || this.recruitCount[side] === 0) planQueue();

      while (active < MAX_SIMULTANEOUS_TRAINING && free >= 4 && this.reservePopulation[side] >= 4.0) {
        let role = -1;
        let index = -1;
        for (let i = 0; i < this.recruitCount[side]; i++) {
          const candidate = this.recruitQueue[side][i];
          if (
            !this.training[side][candidate].active &&
            POPULATION_COST[candidate] <= free &&
            POPULATION_COST[candidate] <= this.reservePopulation[side] &&
            allyCount[candidate] < this._roleLimit(candidate, popMax)
          ) {
            role = candidate;
            index = i;
            break;
          }
        }
        if (role < 0) role = chooseRole(free, this.reservePopulation[side], allyCount, true);
        if (role < 0) break;
        if (index >= 0) {
          for (let i = index + 1; i < this.recruitCount[side]; i++) {
            this.recruitQueue[side][i - 1] = this.recruitQueue[side][i];
          }
          this.recruitCount[side]--;
        }
        this.reservePopulation[side] -= POPULATION_COST[role];
        free -= POPULATION_COST[role];
        active++;
        allyCount[role]++;
        this.training[side][role].active = true;
        this.training[side][role].remaining = TRAINING_TIME[role];
      }

      if (this.queueReplanTimer[side] <= 0.0 || this.recruitCount[side] === 0) planQueue();
    }
  }

  _updateCommanders(dt) {
    for (let side = 0; side < 2; side++) {
      if (this.manualOrder[side] !== 'auto') {
        this._applyManualOrder(side);
        continue;
      }
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      const enemy = side === 0 ? this.rightTeam : this.leftTeam;
      let shield = false;
      let anyMobile = false;
      let diving = false;
      let rearExposed = false;

      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive && team[i].garrisonSlot < 0) {
          anyMobile = true;
          if (team[i].role === Role.Shield) shield = true;
          if (!rearExposed && (team[i].role === Role.Bow || team[i].role === Role.Mage)) {
            for (let j = 0; j < TEAM_SIZE; j++) {
              if (
                enemy[j].alive &&
                enemy[j].garrisonSlot < 0 &&
                enemy[j].role !== Role.DragonRider &&
                Math.abs(team[i].x - enemy[j].x) <= 60.0
              ) {
                rearExposed = true;
                break;
              }
            }
          }
        }
        if (
          enemy[i].alive &&
          enemy[i].role === Role.DragonRider &&
          (enemy[i].flightPhase === FlightPhase.Dive || enemy[i].flightPhase === FlightPhase.Breath)
        ) {
          diving = true;
        }
      }

      if (!anyMobile) {
        this.rallying[side] = true;
        this.posture[side] = Posture.Guard;
        this.postureTimer[side] = 0.0;
      } else if (this.rallying[side]) {
        const target = Math.min(this.populationBudget[side], this.rallyThreshold[side] * 4);
        if (
          this._usedPopulation(team) >= target ||
          (this.battleTime >= FEVER_TIME + 30.0 && anyMobile)
        ) {
          this.rallying[side] = false;
          this.posture[side] = Posture.Attack;
        }
      } else {
        this.postureTimer[side] = Math.max(0.0, this.postureTimer[side] - dt);
        if (this.postureTimer[side] <= 0.0) this.posture[side] = Posture.Attack;
        if (this.battleTime >= FEVER_TIME + 60.0) {
          this.posture[side] = Posture.Attack;
          this.postureTimer[side] = 0.0;
        } else if (this.shieldPreviouslyPresent[side] && !shield && rearExposed) {
          this.posture[side] = Posture.Retreat;
          this.postureTimer[side] = 3.0;
        } else if (
          this.posture[side] !== Posture.Retreat &&
          diving &&
          !this.enemyPreviouslyDiving[side] &&
          this._randUnit() < 0.5
        ) {
          this.posture[side] = Posture.Guard;
          this.postureTimer[side] = 2.5;
        }
      }
      this.shieldPreviouslyPresent[side] = shield;
      this.enemyPreviouslyDiving[side] = diving;
    }
  }

  _updateRallyPosition(a, isLeft, dt, retreat) {
    if (a.garrisonSlot >= 0) return;
    const target = retreat ? (isLeft ? 57.0 : 343.0) : a.targetX;
    const distance = target - a.x;
    const oldX = a.x;
    if (Math.abs(distance) > 1.0) {
      const direction = distance > 0.0 ? 1 : -1;
      const speed = this._terrainMoveSpeed(a, direction) * (retreat ? 1.15 : 1.0);
      a.x += direction * Math.min(Math.abs(distance), speed * dt);
      a.facing = direction;
    }
    a.vx = (a.x - oldX) / Math.max(0.001, dt);
    a.groundY = this._unitGroundY(a);
    a.walkPhase += Math.abs(a.vx) * dt * 0.42;
    if (retreat) a.drawing = false;
  }

  _scaledDamage(base) {
    const stages = this.battleTime >= FEVER_TIME ? Math.floor((this.battleTime - FEVER_TIME) / 15.0) : 0;
    return Math.max(1, Math.floor((base * (5 + stages) + 2) / 5));
  }

  _addStrategyPoints(side, points) {
    this.strategyPoints[side] = Math.min(100.0, this.strategyPoints[side] + points);
  }

  _activateStrategy(side, strategy) {
    const index = strategy;
    if (!this.getStrategyStatus(side, index).canCast) return false;
    if (strategy === Strategy.SummonTroll && !this._summonTroll(side)) return false;

    this.strategyPoints[side] -= STRATEGY_COST[index];
    this.strategyTimer[side][index] = STRATEGY_DURATION[index];
    this.strategyLastUsed[side][index] = this.battleTime;
    this.strategyCooldown[side] = 5.0;
    this.roundStats[side].strategies++;
    if (strategy === Strategy.Recover) this.recoveryTick[side] = 1.0;
    if (strategy === Strategy.ArrowRain) {
      this.arrowRainPulse[side].delay = 0.0;
      this.arrowRainPulse[side].remaining = 3;
    }
    if (strategy === Strategy.Thunder) {
      this.thunderPulse[side].delay = 0.0;
      this.thunderPulse[side].remaining = 3;
    }
    if (strategy === Strategy.MagicShield) {
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive && team[i].protectionTimer > 0.0 && team[i].protectionHp > 0) {
          team[i].protectionHp = Math.min(50, team[i].protectionHp * 2);
        }
      }
    }
    if (strategy === Strategy.SummonTroll) {
      const sx = side === 0 ? 74.0 : GAME_WIDTH - 74.0;
      const sy = this.terrainY[clampCol(sx)] - 10.0;
      this._emit('charge_shout', { side, mass: true, x: sx, y: sy });
      this._emit('explosion', { x: sx, y: sy, radius: 18 });
      this.sfxChargeShoutCd = Math.max(this.sfxChargeShoutCd, 2.2);
    }
    const meta = STRATEGY_META[index];
    this._emit('strategy', {
      side,
      strategyId: index,
      key: meta.key,
      nameZh: meta.nameZh,
      nameEn: meta.nameEn,
    });
    if (strategy === Strategy.AllAttack || strategy === Strategy.IronCavalry) {
      this._emit('charge_shout', { side, mass: true });
      this.sfxChargeShoutCd = Math.max(this.sfxChargeShoutCd, 2.2);
    }
    return true;
  }

  _attackRate(a) {
    const side = a.leftSide ? 0 : 1;
    let rate = 1.0;
    if (a.role === Role.Bow && this.isStrategyActive(side, Strategy.StrongBow)) rate *= 1.3;
    if (a.garrisonSlot >= 0) {
      rate *= 1 + (this.castleLevel[side] - 1) * 0.12;
      if (this.isStrategyActive(side, Strategy.Fortify)) rate *= 1.25;
    }
    if (a.slowTimer > 0.0) rate *= 0.7;
    if (this.weather === WeatherKind.Snow) rate *= SNOW_ATTACK_RATE_MULT;
    return rate;
  }

  _moveMultiplier(a) {
    const side = a.leftSide ? 0 : 1;
    let rate = this.isStrategyActive(side, Strategy.AllAttack) ? 1.2 : 1.0;
    if (a.role === Role.Cavalry && this.isStrategyActive(side, Strategy.IronCavalry)) rate *= 1.4;
    if (a.role === Role.DragonRider && this.isStrategyActive(side, Strategy.AirControl)) rate *= 1.3;
    if (a.slowTimer > 0.0) rate *= 0.5;
    if (this.weather === WeatherKind.Fog) rate *= FOG_MOVE_SPEED_MULT;
    return rate;
  }

  _unitAttackDamage(a, base, charge = false) {
    const side = a.leftSide ? 0 : 1;
    let multiplier = this.isStrategyActive(side, Strategy.AllAttack) ? 1.2 : 1.0;
    multiplier *= 1 + (a.level - 1) * LEVEL_ATTACK_BONUS;
    if (a.garrisonSlot >= 0) multiplier *= 1 + (this.castleLevel[side] - 1) * 0.15;
    if (side === 1 && !this.sandboxConfig) multiplier *= DIFFICULTIES[this.difficulty].attack;
    if (a.role === Role.Bow && this.isStrategyActive(side, Strategy.FireArrow)) multiplier *= 1.5;
    if (a.role === Role.Cavalry && charge && this.isStrategyActive(side, Strategy.IronCavalry)) {
      multiplier *= 1.3;
    }
    if (a.role === Role.DragonRider && this.isStrategyActive(side, Strategy.DragonRage)) {
      multiplier *= 1.4;
    }
    if (a.role === Role.Mage && this._resolveMagicElement(a) === MagicElement.Fire) {
      multiplier *= 1.25;
    }
    if (a.atkBuffTimer > 0.0) {
      multiplier *= 1.35;
    }
    return Math.max(1, Math.round(base * multiplier));
  }

  _trollSlot(side) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE; i++) {
      if (!team[i].alive) return team[i];
    }
    return null;
  }

  _summonTroll(side) {
    const isLeft = side === 0;
    const slot = this._trollSlot(side);
    if (!slot) return false;
    const spawnX = isLeft ? 74.0 : GAME_WIDTH - 74.0;
    this._initializeUnit(slot, Role.Shield, isLeft, spawnX);
    slot.isTroll = true;
    const trollHp = this._unitMaxHp(UNIT_HP[Role.Shield] * 5, side);
    slot.hp = trollHp;
    slot.maxHp = trollHp;
    slot.laneOffset = 0;
    slot.deployDust = 0.85;
    slot.reloadTimer = 0.4;
    slot.trollRockCooldown = 0.8;
    slot.trollGrabCooldown = 1.2;
    slot.trollRegenTimer = 1.0;
    this._addPopup(slot.x, slot.groundY - 40.0, '巨魔降临');
    return true;
  }

  _launchUnitToCastle(victim, fromLeft, highArc = false) {
    if (victim.thrownToCastle || victim.garrisonSlot >= 0 || victim.tornado.lift > 0) return;
    if (this._tryThrowToStands(victim, 8, true)) return;
    const castleX = fromLeft ? 355.0 : 45.0;
    const dist = Math.abs(castleX - victim.x);
    const flightTime = Math.max(0.9, dist / (highArc ? 100 : 115) + 0.4);
    victim.knockbackVelocity = (castleX - victim.x) / flightTime;
    victim.knockbackTimer = flightTime;
    victim.knockbackRecovery = flightTime + 0.45;
    victim.blastLiftDuration = flightTime;
    victim.blastLiftTimer = flightTime;
    victim.blastLiftHeight = Math.min(
      highArc ? 82.0 : 68.0,
      (highArc ? 32.0 : 24.0) + dist * (highArc ? 0.28 : 0.24)
    );
    victim.thrownToCastle = true;
    victim.thrownFromLeft = fromLeft;
    victim.drawing = false;
    victim.chargeDistance = 0.0;
  }

  _shieldRecoil(a) {
    if (a.isTroll) return 0.25;
    return a.role === Role.Shield && this.isStrategyActive(a.leftSide ? 0 : 1, Strategy.IronWall)
      ? 0.4
      : 1.0;
  }

  _breathRadius(a) {
    return (
      DRAGON_BREATH_RADIUS *
      (this.isStrategyActive(a.leftSide ? 0 : 1, Strategy.DragonRage) ? 1.2 : 1.0)
    );
  }

  _releaseArrowRain(side) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    const enemy = side === 0 ? this.rightTeam : this.leftTeam;
    let shooters = 0;
    for (let i = 0; i < TEAM_SIZE && shooters < 4; i++) {
      const a = team[i];
      if (!a.alive || a.role !== Role.Bow || (a.garrisonSlot < 0 && this.posture[side] === Posture.Retreat)) {
        continue;
      }
      const target = this._chooseTarget(a, enemy, false);
      if (
        !target ||
        Math.abs(target.x - a.x) > this._attackRange(a, target.x >= a.x ? 1 : -1) ||
        (target.role !== Role.DragonRider && this._closeBowThreat(a, enemy))
      ) {
        continue;
      }
      this._computeShotFor(a, false);
      const angle = a.aimDeg * 0.01745329;
      const vx = a.facing * a.aimSpeed * Math.cos(angle);
      const vy = -a.aimSpeed * Math.sin(angle);
      const x = a.x + (a.aimingAir ? 0.0 : a.facing * 5.0);
      const y = a.groundY - 15.0;
      const base = a.garrisonSlot >= 0 ? WALL_ARCHER_DAMAGE : BASE_DAMAGE[Role.Bow];
      const kind = this._resolveArrowKind(a, false);
      const innateFireBonus =
        kind === ArrowKind.Fire && !this.isStrategyActive(side, Strategy.FireArrow) ? 1.25 : 1.0;
      const damage = Math.max(1, Math.round(this._unitAttackDamage(a, base) * innateFireBonus));
      this._spawnArrow(side === 0, kind, x, y, vx - 5.0, vy - 3.0, false, damage);
      this._spawnArrow(side === 0, kind, x, y, vx + 5.0, vy + 3.0, false, damage);
      shooters++;
    }
    if (shooters > 0) {
      this._emit('arrow_release', { side, volley: true, count: shooters * 2 });
    }
  }

  _thunderTarget(side) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    const enemy = side === 0 ? this.rightTeam : this.leftTeam;
    let best = null;
    let clusterSize = 0;
    let bestScore = 0;
    if (this.posture[side] === Posture.Retreat) return { target: null, clusterSize: 0 };

    for (let i = 0; i < TEAM_SIZE; i++) {
      const target = enemy[i];
      if (!target.alive || target.garrisonSlot >= 0 || target.role === Role.DragonRider) continue;
      let inRange = false;
      for (let j = 0; j < TEAM_SIZE; j++) {
        if (team[j].alive && team[j].role === Role.Mage && Math.abs(team[j].x - target.x) <= THUNDER_RANGE) {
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

  _releaseThunder(side) {
    const { target } = this._thunderTarget(side);
    if (!target) return;
    const x = target.x;
    this.thunderX[side] = x;
    this.thunderFlash[side] = 0.35;
    const enemy = side === 0 ? this.rightTeam : this.leftTeam;
    const struck = new Uint8Array(TEAM_SIZE);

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
      this._damageUnit(a, THUNDER_DAMAGE, side === 0, true, false);
      if (a.alive) a.reloadTimer = Math.max(a.reloadTimer, 0.6);
    }
    const y = this.terrainY[clampCol(x)] - 3.0;
    this._spawnBlast(x, y, THUNDER_RADIUS);
    this._emit('thunder', { side, x, y, radius: THUNDER_RADIUS });
  }

  _updateStrategyPulses(side, dt) {
    this.thunderFlash[side] = Math.max(0.0, this.thunderFlash[side] - dt);
    const strategies = [Strategy.ArrowRain, Strategy.Thunder];
    const pulses = [this.arrowRainPulse[side], this.thunderPulse[side]];
    for (let i = 0; i < 2; i++) {
      const pulse = pulses[i];
      if (!this.isStrategyActive(side, strategies[i])) continue;
      pulse.delay -= Math.min(dt, this.strategyTimer[side][strategies[i]]);
      while (pulse.remaining > 0 && pulse.delay <= 0.0) {
        pulse.remaining--;
        pulse.delay += 2.0;
        if (i === 0) this._releaseArrowRain(side);
        else this._releaseThunder(side);
      }
    }
  }

  _updateStrategies(dt) {
    for (let step = 0; step < 2; step++) {
      const side = (step + (this.animTick & 1)) & 1;
      const enemySide = 1 - side;
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      const enemy = side === 0 ? this.rightTeam : this.leftTeam;
      this._addStrategyPoints(side, dt);
      this._updateStrategyPulses(side, dt);

      if (this.isStrategyActive(side, Strategy.Recover)) {
        this.recoveryTick[side] -= Math.min(dt, this.strategyTimer[side][Strategy.Recover]);
        while (this.recoveryTick[side] <= 0.0) {
          this.recoveryTick[side] += 1.0;
          let healedAny = false;
          for (let i = 0; i < TEAM_SIZE; i++) {
            const a = team[i];
            if (a.alive && a.garrisonSlot < 0 && a.hp < a.maxHp) {
              this._healUnit(a, 2);
              a.healFlash = 0.45;
              healedAny = true;
            }
          }
          if (healedAny) {
            this._emit('heal', { side, recover: true });
          }
        }
      }

      for (let i = 0; i < STRATEGY_COUNT; i++) {
        this.strategyTimer[side][i] = Math.max(0.0, this.strategyTimer[side][i] - dt);
      }
      this.strategyCooldown[side] = Math.max(0.0, this.strategyCooldown[side] - dt);
      this.strategyThinkTimer[side] -= dt;

      if (!this.autoStrategy[side]) continue;
      if (
        this.strategyThinkTimer[side] > 0.0 ||
        this.strategyCooldown[side] > 0.0 ||
        this.strategyPoints[side] < 20.0
      ) {
        continue;
      }
      this.strategyThinkTimer[side] = 0.75;

      const ally = [0, 0, 0, 0, 0];
      const foe = [0, 0, 0, 0, 0];
      let injured = 0;
      let nearby = 0;
      let mobile = 0;
      let active = 0;
      const home = this.getCastleX(side === 0);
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
        if (this.strategyTimer[side][i] > 0.0) active++;
      }
      if (active >= 2) continue;

      const contact = distance < 120.0 || nearby > 0;
      const attack = this.posture[side] === Posture.Attack;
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
          ? 11 + 2 * shield + 2 * foe[2] + foe[1]
          : 0;
      score[3] =
        attack && contact && cav >= 1 && (cav >= 2 || foe[0] >= 1)
          ? 25 + 7 * cav + 4 * foe[0]
          : 0;
      score[4] = mage >= 1 && injured >= 2 ? 17 + 4 * mage + 3 * injured : 0;
      score[5] =
        contact && mage >= 1
          ? 22 + 5 * mage + 4 * foe[4] + ((side === 0 ? this.rightCatapult : this.leftCatapult).alive ? 5 : 0)
          : 0;
      score[6] =
        attack && contact && dragonCount >= 1
          ? 28 + 11 * dragonCount + 2 * (foe[1] + foe[3])
          : 0;
      if (this.weather === WeatherKind.Rain || this.weather === WeatherKind.Storm) {
        score[6] *= this.weather === WeatherKind.Storm ? 0.65 : 0.8;
      }
      score[7] =
        dragonCount >= 1 && foe[4] >= 1 && contact ? 23 + 8 * dragonCount + 8 * foe[4] : 0;
      score[8] =
        this._trainingCount(side) >= 2 && mobile <= 10 && this.reservePopulation[side] >= 8.0
          ? 30 + 2 * (10 - mobile)
          : 0;
      score[9] = nearby >= 2 ? 20 + 5 * nearby + (this.castleMaxHp[side] - this.castleHp[side]) * 0.08 : 0;
      score[10] = injured >= 3 ? 11 + 4 * injured : 0;
      score[11] = attack && contact && mobile >= 8 ? 24 + 2 * mobile : 0;

      const headwind = this.wind * (side === 0 ? 1.0 : -1.0) < -0.1;
      score[12] =
        contact && (dragonCount >= 1 || foe[4] >= 1 || bow >= 3)
          ? 20 + 4 * dragonCount + 4 * foe[4] + 2 * bow + (headwind ? 8 : 0)
          : 0;

      let readyBows = 0;
      if (contact) {
        const targets = side === 0 ? this.rightTeam : this.leftTeam;
        for (let i = 0; i < TEAM_SIZE && readyBows < 4; i++) {
          const a = team[i];
          if (!a.alive || a.role !== Role.Bow || (a.garrisonSlot < 0 && this.posture[side] === Posture.Retreat)) {
            continue;
          }
          const target = this._chooseTarget(a, targets, false);
          if (
            target &&
            Math.abs(target.x - a.x) <= this._attackRange(a, target.x >= a.x ? 1 : -1) &&
            (target.role === Role.DragonRider || !this._closeBowThreat(a, targets))
          ) {
            readyBows++;
          }
        }
      }
      score[13] = readyBows >= 2 ? 28 + 6 * readyBows + 2 * (foe[3] + foe[4]) : 0;

      let thunderGroup = 0;
      if (mage >= 1) {
        thunderGroup = this._thunderTarget(side).clusterSize;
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
      const canSummon = groundFoes > 0 && !team.some(u => u.alive && u.isTroll) && this._trollSlot(side);
      const saveForTroll = canSummon && this.battleTime >= 15 && needsFrontline
        && this.battleTime - this.strategyLastUsed[side][troll] >= 28;
      if (canSummon) score[troll] = (saveForTroll ? 79 : 43) + Math.min(12, groundFoes * 2);

      const style = this.formation[side];
      for (const s of PREFERRED_STRATEGIES[style]) {
        if (score[s] > 0) score[s] += DOCTRINE_PREFERENCE[style];
      }

      const counter = (threat, answer) => {
        if (score[answer] > 0 && this.isStrategyActive(enemySide, threat)) {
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

      const combination = (first, second) => {
        if (this.isStrategyActive(side, first) && score[second] > 0) score[second] += 8;
        if (this.isStrategyActive(side, second) && score[first] > 0) score[first] += 8;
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
      let bestScore = this.strategyPoints[side] >= 75.0 ? 24.0 : 35.0;
      let savingScore = bestScore;

      for (let i = 0; i < STRATEGY_COUNT; i++) {
        if (this.strategyTimer[side][i] > 0.0 || score[i] <= 0) continue;
        const recent = Math.max(0.0, 1.0 - (this.battleTime - this.strategyLastUsed[side][i]) / 22.0);
        const value = score[i] - STRATEGY_COST[i] * 0.12 - recent * 24.0 + this._randUnit() * 4.0;
        if (this.strategyPoints[side] >= STRATEGY_COST[i]) {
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
        this.strategyPoints[side] >= STRATEGY_COST[savingFor] - (savingFor === troll && saveForTroll ? 20 : 15)
      ) {
        continue;
      }
      if (best >= 0) this._activateStrategy(side, best);
    }
  }

  _chooseTarget(a, opponents, regroup) {
    const side = a.leftSide ? 0 : 1;
    const ironCavalry = a.role === Role.Cavalry && this.isStrategyActive(side, Strategy.IronCavalry);
    const isBow = a.role === Role.Bow;
    const isDragon = a.role === Role.DragonRider;
    const volleyFormation = isBow && this.formation[side] === Doctrine.Volley;
    const bowRangeRight = isBow ? this._attackRange(a, 1) : 0.0;
    const bowRangeLeft = isBow ? this._attackRange(a, -1) : 0.0;
    const dragonRadius = isDragon ? this._breathRadius(a) : 0.0;

    let nearestShieldRight = 1e8;
    let nearestShieldLeft = 1e8;
    let enemyDragon = false;

    if (a.role === Role.Cavalry && !ironCavalry) {
      for (let i = 0; i < TEAM_SIZE; i++) {
        const guard = opponents[i];
        if (!guard.alive || guard.role !== Role.Shield) continue;
        const delta = guard.x - a.x;
        if (delta >= 0.0) nearestShieldRight = Math.min(nearestShieldRight, delta);
        if (delta <= 0.0) nearestShieldLeft = Math.min(nearestShieldLeft, -delta);
      }
    }

    if (isDragon) {
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (opponents[i].alive && opponents[i].garrisonSlot < 0 && opponents[i].role === Role.DragonRider) {
          enemyDragon = true;
          break;
        }
      }
    }

    if (a.garrisonSlot >= 0) {
      let dragonTarget = null;
      let closest = 1e8;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const t = opponents[i];
        if (!t.alive || t.role !== Role.DragonRider || !this._airExposed(t)) continue;
        const distance = Math.abs(t.x - a.x);
        if (distance <= (t.x >= a.x ? bowRangeRight : bowRangeLeft) && distance < closest) {
          closest = distance;
          dragonTarget = t;
        }
      }
      if (dragonTarget) return dragonTarget;
    }

    let best = null;
    let bestCost = 1e8;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const t = opponents[i];
      if (!t.alive || t.garrisonSlot >= 0) continue;
      if (t.tornado.lift > 0 && (a.isTroll || a.role === Role.Shield || a.role === Role.Cavalry)) continue;
      const airborne = t.role === Role.DragonRider;
      if (isDragon && enemyDragon && !airborne) continue;
      if ((airborne || t.garrisonSlot >= 0) && (a.role === Role.Shield || a.role === Role.Cavalry)) {
        continue;
      }
      if (t.garrisonSlot >= 0 && a.role === Role.DragonRider) continue;
      if (airborne && a.role !== Role.DragonRider && (!this._airExposed(t) || a.role === Role.Mage)) {
        continue;
      }

      const distance = Math.abs(t.x - a.x);
      const bowRange = t.x >= a.x ? bowRangeRight : bowRangeLeft;
      let cost = distance;
      if (isBow && distance > bowRange) cost += 240.0;
      if (volleyFormation && distance <= bowRange) {
        if (t.role === Role.Mage || t.role === Role.Bow) cost -= 24.0;
        if (t.role === Role.Shield) cost += 15.0;
      }
      if (a.role === Role.Mage && distance > BASE_RANGE[Role.Mage]) cost += 80.0;
      if (a.role === Role.Cavalry && !regroup && (t.role === Role.Bow || t.role === Role.Mage)) {
        cost -= 75.0;
      }
      if (ironCavalry && t.role === Role.Shield) cost += 75.0;
      if (a.role === Role.Cavalry && !ironCavalry && t.role !== Role.Shield) {
        if ((t.x >= a.x ? nearestShieldRight : nearestShieldLeft) < distance) cost += 85.0;
      }
      if (a.role === Role.Mage && t.role === Role.Shield) cost -= 30.0;
      if (isBow && airborne && distance <= bowRange) cost -= 500.0;

      if (this.manualOrder[side] === 'focus') {
        cost += (t.hp / Math.max(1, t.maxHp)) * 100;
      }
      if (isDragon) {
        if (t.role === Role.Cavalry || t.role === Role.Mage) cost -= 75.0;
        if (t.role === Role.Bow) cost += 24.0;
        if (airborne) cost -= 1000.0;
        // At most three nearby targets yield a 24-point discount. Skip scans that cannot win.
        if (cost - 24 >= bestCost) continue;
        let nearby = 0;
        for (let j = 0; j < TEAM_SIZE && nearby < 3; j++) {
          const other = opponents[j];
          if (
            other !== t &&
            other.alive &&
            (other.role === Role.DragonRider) === airborne &&
            Math.abs(other.x - t.x) <= dragonRadius
          ) {
            nearby++;
          }
        }
        cost -= 8.0 * nearby;
      }

      if (cost < bestCost) {
        bestCost = cost;
        best = t;
      }
    }

    if (best && a.role === Role.Cavalry && !ironCavalry) {
      const distance = Math.abs(best.x - a.x);
      const direction = best.x >= a.x ? 1.0 : -1.0;
      let nearest = distance + 2.0;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const guard = opponents[i];
        if (!guard.alive || guard.role !== Role.Shield) continue;
        const ahead = (guard.x - a.x) * direction;
        if (ahead >= -2.0 && ahead <= nearest) {
          nearest = ahead;
          best = guard;
        }
      }
    }
    return best;
  }

  _loseUnit(unit, creditEnemy = false) {
    if (!unit.alive) return;
    unit.alive = false;
    const side = unit.leftSide ? 0 : 1;
    this.losses[side]++;
    this._addStrategyPoints(side, 1.0);
    if (creditEnemy) {
      this._addStrategyPoints(1 - side, 2.0);
      this.roundStats[1 - side].kills++;
    }
    this.reservePopulation[side] = Math.min(
      POOL_CAP,
      this.reservePopulation[side] + POPULATION_COST[unit.role] / 2.0
    );
    this._emit('unit_die', {
      side,
      role: unit.role,
      x: unit.x,
      y: this._hitY(unit),
      creditEnemy,
    });
  }

  _combatNumber(unit, amount, kind) {
    if (amount <= 0) return;
    this._emit('combat_number', { x: unit.x, y: this._hitY(unit), laneOffset: unit.laneOffset + unit.tornado.drift, amount, kind });
  }

  _damageObject(target, damage, attackerSide, x, y) {
    const actualDamage = Math.min(target.hp, damage);
    target.hp -= actualDamage;
    if (attackerSide === 0 || attackerSide === 1) this.roundStats[attackerSide].damage += actualDamage;
    if (actualDamage > 0) this._emit('combat_number', { x, y, laneOffset: 0, amount: actualDamage, kind: 'damage' });
    return actualDamage;
  }

  _healUnit(unit, amount) {
    const healed = Math.min(amount, unit.maxHp - unit.hp);
    if (healed <= 0) return;
    unit.hp += healed;
    this.roundStats[unit.leftSide ? 0 : 1].healing += healed;
    this._combatNumber(unit, healed, 'heal');
  }

  _damageUnit(t, damage, fromLeft, magic, arrow, headshot = false, creditKill = true) {
    if (!t.alive || t.garrisonSlot >= 0) return;
    let dmg = this._scaledDamage(damage);
    if (t.isTroll && arrow && !magic) {
      dmg = Math.max(1, Math.round(dmg * 0.55));
    }

    if (
      arrow &&
      !magic &&
      t.role === Role.Shield &&
      this.isStrategyActive(t.leftSide ? 0 : 1, Strategy.IronWall) &&
      this._randUnit() < 0.9
    ) {
      t.blockFlash = 0.2;
      if (this.sfxHitCd <= 0.0) {
        this._emit('shield_block', { x: t.x, y: this._hitY(t), laneOffset: t.laneOffset, facing: t.facing, ironWall: true });
        this.sfxHitCd = 0.12;
      }
      return;
    }

    if (magic) {
      if (t.role === Role.DragonRider) return;
      if (t.role === Role.Shield) dmg = Math.floor((dmg * 3) / 2);
      if (t.role === Role.Bow) dmg = Math.floor((dmg * 2) / 3);
      if (t.role === Role.Cavalry) dmg = Math.floor(dmg / 3);
    } else {
      if (t.role === Role.Shield) {
        if (arrow) {
          dmg =
            this.posture[t.leftSide ? 0 : 1] === Posture.Guard
              ? Math.floor(dmg / 4)
              : Math.floor((dmg * 2) / 5);
        } else {
          dmg = Math.floor((dmg * 3) / 5);
        }
      }
      if (t.role === Role.Cavalry) dmg = Math.floor((dmg * 6) / 5);
      if (arrow && t.role === Role.Mage) dmg = Math.floor((dmg * 3) / 2);
      if (t.role === Role.DragonRider) dmg = Math.max(1, dmg - 2);
    }

    if (arrow && t.role === Role.Shield) t.blockFlash = 0.2;
    if (arrow && t.role === Role.Shield && this.sfxHitCd <= 0.0) {
      this._emit('shield_block', { x: t.x, y: this._hitY(t), laneOffset: t.laneOffset, facing: t.facing, ironWall: false });
      this.sfxHitCd = 0.12;
    }

    dmg = Math.max(1, dmg);
    if (t.protectionTimer > 0 && t.protectionHp > 0) {
      const absorbed = Math.min(dmg, t.protectionHp);
      t.protectionHp -= absorbed;
      dmg -= absorbed;
      this._combatNumber(t, absorbed, 'shield');
      this._addParticles(t.x, this._hitY(t), 2);
      if (dmg === 0) return;
    }

    const actualDamage = Math.min(t.hp, dmg);
    t.hp -= actualDamage;
    if (creditKill) this.roundStats[t.leftSide ? 1 : 0].damage += actualDamage;
    this._combatNumber(t, actualDamage, headshot ? 'critical' : magic ? 'magic' : 'damage');
    t.hurtFlash = 0.22;
    this._addParticles(t.x, this._hitY(t), 3);
    if (fromLeft) this._addScore(t.hp > 0 ? 15 : headshot ? 100 : 50);

    if (t.hp === 0) {
      this._loseUnit(t, creditKill);
      this._addPopup(t.x, this._hitY(t) - 14.0, '击杀!');
    }

    if (this.sfxHitCd <= 0.0) {
      this._emit(headshot ? 'headshot' : 'hit', {
        x: t.x,
        y: this._hitY(t),
        damage: dmg,
        magic,
        arrow,
      });
      this.sfxHitCd = 0.11;
    }
  }

  _computeShotFor(a, aimCastle = false) {
    const target = aimCastle
      ? null
      : this._chooseTarget(a, a.leftSide ? this.rightTeam : this.leftTeam, false);
    a.aimingAir = Boolean(target && (target.role === Role.DragonRider || target.garrisonSlot >= 0 || target.tornado.lift > 0));
    const targetX = target ? target.x : this.getCastleX(!a.leftSide);
    const targetY = target
      ? this._hitY(target)
      : this.terrainY[clampCol(targetX)] - 18.0;
    const delta = targetX - a.x;
    a.facing = delta >= 0 ? 1 : -1;

    let time = Math.max(0.31, Math.min(2.1, Math.abs(delta) / 140.0 + 0.42));
    if (a.aimingAir) {
      time = Math.max(0.3, Math.min(0.85, Math.abs(delta) / 280.0 + 0.28));
    }
    if (!a.aimingAir && Math.abs(delta) > 25.0) {
      for (let step = 1; step < 10; step++) {
        const f = step / 10.0;
        const lineY = (a.groundY - 15.0) * (1.0 - f) + targetY * f;
        const required = lineY - this.terrainY[clampCol(a.x + delta * f)] + 5.0;
        if (required > 0) {
          time = Math.max(time, Math.sqrt((2.0 * required) / (GRAVITY * f * (1.0 - f))));
        }
      }
      time = Math.min(time, 2.8);
    }

    const tx = Math.max(3.0, Math.min(396.0, targetX + (target ? target.vx * time * 0.55 : 0.0)));
    let ty = a.aimingAir
      ? targetY
      : this.terrainY[clampCol(tx)] - (target ? 12.0 : 18.0);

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

    const vx =
      (tx - a.x - (a.aimingAir ? 0.0 : a.facing * 5.0) - 0.5 * this.getBattleWind() * WIND_ACCELERATION * time * time) /
      time;
    const vy = (ty - (a.groundY - 15.0) - 0.5 * GRAVITY * time * time) / time;
    a.facing = vx >= 0 ? 1 : -1;
    a.aimDeg = Math.atan2(-vy, Math.abs(vx)) * 57.29578;
    a.aimSpeed = Math.hypot(vx, vy);
  }

  _damageCastle(fromLeft, damage, creditAttack = true) {
    const side = fromLeft ? 1 : 0;
    if (this.castleHp[side] <= 0) return;
    let dmg = this._scaledDamage(damage);
    if (this.isStrategyActive(side, Strategy.Fortify)) {
      dmg = Math.max(1, Math.floor((dmg * 60 + 50) / 100));
    }
    dmg = Math.max(1, Math.round(dmg * (1 - (this.castleLevel[side] - 1) * 0.08)));
    const actualDamage = Math.min(this.castleHp[side], dmg);
    this.castleHp[side] -= actualDamage;
    if (creditAttack) this.roundStats[1 - side].damage += actualDamage;
    const x = this.getCastleX(side === 0);
    const y = this.terrainY[clampCol(x)] - 16.0;
    this._emit('combat_number', { x, y, laneOffset: 0, amount: actualDamage, kind: 'damage' });
    this._addParticles(x, y, 5);
    if (fromLeft && creditAttack) this._addScore(8);

    const destroyed = this.castleHp[side] === 0;
    if (destroyed) {
      const defenders = side === 0 ? this.leftTeam : this.rightTeam;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (defenders[i].alive && defenders[i].garrisonSlot >= 0) {
          this._loseUnit(defenders[i], creditAttack);
        }
      }
      this._addPopup(x, y - 22.0, '堡垒陷落');
      this._emit('castle_hit', { side, fromLeft, damage: dmg, hp: 0, destroyed: true, x, y });
      this._emit('explosion', { x, y, radius: 28 });
    } else if (this.sfxHitCd <= 0.0) {
      this._emit('castle_hit', {
        side,
        fromLeft,
        damage: dmg,
        hp: this.castleHp[side],
        destroyed: false,
        x,
        y,
      });
      this.sfxHitCd = 0.12;
    }
  }

  _attackCastle(a, isLeft, dt) {
    if (a.garrisonSlot >= 0) {
      a.vx = 0.0;
      a.groundY = this._unitGroundY(a);
      a.drawing = false;
      return;
    }
    const x = isLeft ? 358.0 : 42.0;
    const dx = x - a.x;
    const distance = Math.abs(dx);
    a.facing = dx >= 0.0 ? 1 : -1;
    const role = a.role;
    const range = this._attackRange(a, a.facing);
    const speed = this._terrainMoveSpeed(a, a.facing);
    const oldX = a.x;
    if (distance > range) {
      a.x = Math.max(10.0, Math.min(390.0, a.x + a.facing * speed * dt));
      a.drawing = false;
    }
    a.vx = (a.x - oldX) / Math.max(0.001, dt);
    a.groundY = this._unitGroundY(a);
    a.walkPhase += Math.abs(a.vx) * dt * 0.42;
    if (Math.abs(x - a.x) > range) return;

    if (a.role === Role.Bow) {
      if (!a.drawing && a.reloadTimer <= 0.0) {
        a.drawing = true;
        a.drawTimer = 0.0;
        this._computeShotFor(a, true);
      } else if (a.drawing) {
        a.drawTimer += dt * this._attackRate(a);
        if (a.drawTimer >= a.drawDuration) {
          this._computeShotFor(a, true);
          this._fireFrom(a, false);
          a.drawing = false;
          a.reloadTimer = Math.max(0.1, ATTACK_INTERVAL[role] - a.drawDuration);
        }
      }
    } else if (a.reloadTimer <= 0.0) {
      const damage = this._unitAttackDamage(a, a.isTroll ? 28 : BASE_DAMAGE[role]);
      this._damageCastle(isLeft, damage);
      a.effectX = x;
      a.effectY = this.terrainY[clampCol(x)] - 15.0;
      if (a.isTroll) {
        a.attackFlash = 0.48;
        a.reloadTimer = 1.2;
        this._emit('explosion', { x: a.effectX, y: a.effectY, radius: 18 });
      } else {
        a.attackFlash = 0.24;
        a.reloadTimer = ATTACK_INTERVAL[role];
      }
    }
  }

  _spawnArrow(fromLeft, kind, x, y, vx, vy, fromDragon = false, damage = 0) {
    for (let i = 0; i < MAX_ARROWS; i++) {
      const ar = this.arrows[i];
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
        return;
      }
    }
  }

  _addStuckArrow(tipX, tipY, vx, vy) {
    const spd = Math.max(1.0, Math.hypot(vx, vy));
    const dirX = vx / spd;
    const dirY = vy / spd;
    for (let i = 0; i < MAX_STUCK_ARROWS; i++) {
      const sa = this.stuckArrows[i];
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
    const idx = this._nextRand() % MAX_STUCK_ARROWS;
    const sa = this.stuckArrows[idx];
    sa.active = true;
    sa.tipX = tipX;
    sa.tipY = tipY;
    sa.dirX = dirX;
    sa.dirY = dirY;
    sa.ttl = 7.0;
  }

  _carveCrater(cx, cy, radius) {
    const startX = Math.max(6, cx - radius);
    const endX = Math.min(GAME_WIDTH - 7, cx + radius);
    for (let x = startX; x <= endX; x++) {
      const dx = x - cx;
      const depth = Math.trunc(Math.sqrt(Math.max(0.0, radius * radius - dx * dx)));
      const newY = cy + Math.trunc(depth / 2);
      if (newY > this.terrainY[x]) {
        this.terrainY[x] = Math.min(272, newY);
      }
    }
    this._smoothTerrain();
    this.terrainVersion++;
    for (let i = 0; i < TEAM_SIZE; i++) {
      this.leftTeam[i].groundY = this._unitGroundY(this.leftTeam[i]);
      this.rightTeam[i].groundY = this._unitGroundY(this.rightTeam[i]);
    }
    this.leftCatapult.groundY = this.terrainY[clampCol(this.leftCatapult.x)];
    this.rightCatapult.groundY = this.terrainY[clampCol(this.rightCatapult.x)];
    this._emit('crater', { x: cx, y: cy, radius });
  }

  _fireFrom(a, forceFireArrow) {
    if (!a.alive || (!a.aimingAir && this._closeBowThreat(a, a.leftSide ? this.rightTeam : this.leftTeam))) {
      return;
    }
    const rad = a.aimDeg * 0.01745329;
    const sx = a.x + (a.aimingAir ? 0.0 : a.facing * 5.0);
    const sy = a.groundY - 15.0;
    const vx = a.facing * a.aimSpeed * Math.cos(rad);
    const vy = -a.aimSpeed * Math.sin(rad);
    const side = a.leftSide ? 0 : 1;
    const kind = this._resolveArrowKind(a, forceFireArrow);
    const innateFireBonus =
      kind === ArrowKind.Fire && !this.isStrategyActive(side, Strategy.FireArrow) ? 1.25 : 1.0;
    const damage = Math.max(
      1,
      Math.round(
        this._unitAttackDamage(
          a,
          a.garrisonSlot >= 0 ? WALL_ARCHER_DAMAGE : BASE_DAMAGE[Role.Bow]
        ) * innateFireBonus
      )
    );
    this._spawnArrow(a.leftSide, kind, sx, sy, vx, vy, false, damage);
    if (this.sfxReleaseCd <= 0.0) {
      this._emit('arrow_release', { side, kind, x: sx, y: sy });
      this.sfxReleaseCd = 0.11;
    }
  }

  getActionStatus(action) {
    const duration = Object.hasOwn(ACTIVE_SKILL_COOLDOWNS, action) ? ACTIVE_SKILL_COOLDOWNS[action] : 0;
    const cooldown = this.actionCooldowns[action] ?? 0;
    let reason = '';
    if (!duration) reason = '无效技能';
    else if (this.paused || this.state !== RunState.Fighting || this.castleHp[0] <= 0) reason = '当前无法释放';
    else if (cooldown > 0) reason = `冷却 ${cooldown.toFixed(1)}s`;
    else if (action === 'tornado' && this.tornadoes.every(vortex => vortex.active)) reason = '战场上的龙卷风已达上限';
    return { canCast: !reason, cooldown, duration, reason };
  }

  triggerVolleyBoost() {
    if (!this.getActionStatus('volley').canCast) return false;
    this.actionCooldowns.volley = ACTIVE_SKILL_COOLDOWNS.volley;
    this.volleyBuffTimer = 2.0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const a = this.leftTeam[i];
      if (!a.alive || a.role !== Role.Bow) continue;
      const target = this._chooseTarget(a, this.rightTeam, false);
      if (
        !target ||
        (target.role !== Role.DragonRider && this._closeBowThreat(a, this.rightTeam)) ||
        Math.abs(target.x - a.x) > this._attackRange(a, target.x >= a.x ? 1 : -1)
      ) {
        continue;
      }
      this._computeShotFor(a, false);
      this._fireFrom(a, true);
      a.drawing = false;
      a.reloadTimer = 1.0 + this._randUnit() * 1.4;
    }
    if (this.leftCatapult.alive) {
      this._fireCatapult(this.leftCatapult);
      this.leftCatapult.reloadTimer = 5.5;
    }
    this._showBanner('攻城齐射!', 1.2);
    this._emit('volley_boost', { side: 0 });
    return true;
  }

  triggerCastleFireRain() {
    if (!this.getActionStatus('fireRain').canCast) return false;
    this.actionCooldowns.fireRain = ACTIVE_SKILL_COOLDOWNS.fireRain;
    this.castleFireRainTimer = 3.0;
    this.castleFireRainTick = 0.0;
    const castleX = this.getCastleX(true);
    const castleTopY = this.terrainY[clampCol(castleX)] - CASTLE_HEIGHT;
    this._showBanner('城堡火箭雨!', 1.4);
    this._emit('castle_fire_rain', { side: 0, x: castleX, y: castleTopY });
    return true;
  }

  triggerGustShift() {
    if (!this.getActionStatus('gust').canCast) return false;
    this.actionCooldowns.gust = ACTIVE_SKILL_COOLDOWNS.gust;
    const dir = this.getBattleWind() >= 0.0 ? -1.0 : 1.0;
    this.windTarget = dir * (0.7 + this._randUnit() * 0.3);
    this._showBanner('狂风骤起!', 1.1);
    this._emit('gust_shift', { windTarget: this.windTarget });
    return true;
  }

  triggerTornado() {
    if (!this.getActionStatus('tornado').canCast) return false;
    const vortex = this.tornadoes.find(candidate => !candidate.active);
    this.actionCooldowns.tornado = ACTIVE_SKILL_COOLDOWNS.tornado;
    const direction = this.getBattleWind() < 0 ? -1 : 1;
    this._spawnTornado(vortex, GAME_WIDTH / 2, direction * 24, 8, true);
    this._showBanner('龙卷来袭！', 1.5);
    return true;
  }

  _spawnTornado(vortex, x, vx, life, summoned = false) {
    Object.assign(vortex, {
      active: true, summoned, x, vx, radius: TORNADO_RADIUS,
      life, maxLife: life, dmgTimer: 0.2, phase: this._randUnit() * Math.PI * 2,
    });
    this._emit('gust_shift', { windTarget: vx > 0 ? 0.9 : -0.9 });
  }

  _fireCatapult(cat) {
    if (!cat.alive) return;
    const isLeft = cat.facing > 0;
    const opponents = isLeft ? this.rightTeam : this.leftTeam;
    const aliveIdx = [];
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (opponents[i].alive) aliveIdx.push(i);
    }
    const sx = cat.x + cat.facing * 4.0;
    const sy = cat.groundY - 16.0;
    const siege = this.battleTime >= FEVER_TIME + 60.0;
    const tx = siege
      ? this.getCastleX(!isLeft)
      : aliveIdx.length > 0
        ? opponents[aliveIdx[this._nextRand() % aliveIdx.length]].x
        : isLeft
          ? 320.0
          : 80.0;
    const ty = this.terrainY[clampCol(tx)] - (siege ? 25.0 : 0.0);

    const deg = 54.0 + this._randUnit() * 10.0;
    const rad = deg * 0.01745329;
    const cosA = Math.cos(rad);
    const tanA = Math.tan(rad);
    const ax = this.getBattleWind() * WIND_ACCELERATION;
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
    v = Math.max(190.0, Math.min(410.0, v * (0.95 + this._randUnit() * 0.1)));

    this._spawnArrow(isLeft, ArrowKind.Boulder, sx, sy, cat.facing * v * cosA, -v * Math.sin(rad));
    cat.armAngle = 1.0;
    this._emit('catapult_fire', { side: isLeft ? 0 : 1, x: sx, y: sy, laneOffset: cat.laneOffset });
  }

  _updateCatapult(cat, isLeft, dt) {
    if (!cat.alive) return;
    if (cat.hurtFlash > 0.0) cat.hurtFlash = Math.max(0.0, cat.hurtFlash - dt);
    if (cat.armAngle > 0.2) cat.armAngle = Math.max(0.2, cat.armAngle - dt * 2.2);
    cat.reloadTimer -= dt * (this.weather === WeatherKind.Snow ? SNOW_ATTACK_RATE_MULT : 1.0);
    if (cat.reloadTimer <= 0.0) {
      this._fireCatapult(cat);
      cat.reloadTimer = (5.4 + this._randUnit() * 2.6) / (1 + (this.castleLevel[isLeft ? 0 : 1] - 1) * 0.2);
    }
  }

  _updateDragonRider(a, opponents, isLeft, regroup, dt) {
    a.riderGrabCooldown = Math.max(0, a.riderGrabCooldown - dt);
    const side = isLeft ? 0 : 1;
    const guarding = this.posture[side] === Posture.Guard;
    const retreating = this.posture[side] === Posture.Retreat;
    if (a.flightPhase === FlightPhase.GrabDive || a.flightPhase === FlightPhase.GrabCarry) {
      this._updateRiderGrab(a, opponents, guarding || retreating, dt);
      return;
    }
    let target = this._chooseTarget(a, opponents, regroup);
    const airTarget = Boolean(target && target.role === Role.DragonRider);
    if (airTarget && this.isStrategyActive(side, Strategy.AirControl)) {
      a.reloadTimer -= dt * 0.3;
    }
    const cityX = this.getCastleX(!isLeft);
    const siegeCity =
      !airTarget &&
      this.battleTime >= FEVER_TIME + 30.0 &&
      (Math.abs(cityX - a.x) <= BASE_RANGE[4] ||
        (this.battleTime >= FEVER_TIME + 60.0 && (!target || Math.abs(target.x - a.x) > 45.0)));
    if (siegeCity) target = null;

    const targetX = target ? target.x : cityX;
    const dx = targetX - a.x;
    const distance = Math.abs(dx);
    a.facing = dx >= 0.0 ? 1 : -1;
    const cruiseY = 96.0 + Math.sin(a.walkPhase * 0.5) * 9.0;
    a.walkPhase += dt * 9.0;
    const dragonSpeed = MOVE_SPEED[4] * this._moveMultiplier(a);
    const windVelocity = this.getBattleWind() * MOVE_SPEED[4] * DRAGON_WIND_SPEED_FACTOR;
    const damagePercent =
      this.weather === WeatherKind.Storm
        ? DRAGON_STORM_DAMAGE_PERCENT
        : this.weather === WeatherKind.Rain
          ? DRAGON_RAIN_DAMAGE_PERCENT
          : 100;

    if (a.flightPhase === FlightPhase.Cruise) {
      const oldX = a.x;
      const range = airTarget ? DRAGON_AIR_RANGE : BASE_RANGE[Role.DragonRider];
      if (retreating || (guarding && this.rallying[side] && !airTarget)) {
        const destination = retreating ? (isLeft ? 74.0 : 326.0) : a.targetX;
        const direction = destination >= a.x ? 1.0 : -1.0;
        const speed = dragonSpeed * (retreating ? 1.15 : 1.0) + direction * windVelocity;
        a.x += direction * Math.min(Math.abs(destination - a.x), speed * dt);
        a.facing = direction >= 0.0 ? 1 : -1;
      } else if ((!guarding || airTarget) && distance > range) {
        const velocity = a.facing * dragonSpeed + windVelocity;
        a.x = Math.max(42.0, Math.min(358.0, a.x + velocity * dt));
      }
      a.vx = (a.x - oldX) / Math.max(0.001, dt);
      a.groundY = this._unitGroundY(a);
      a.flightY += Math.max(-65.0 * dt, Math.min(65.0 * dt, cruiseY - a.flightY));
      if (!guarding && !retreating && Math.abs(targetX - a.x) <= range && a.reloadTimer <= 0.0 && !airTarget) {
        if (a.riderGrabCooldown === 0 && target && this._dragonCanGrab(target) && Math.abs(target.x - a.x) <= 60) {
          a.flightPhase = FlightPhase.GrabDive;
          a.flightTimer = 2;
          a.riderGrabSerial = target.spawnSerial;
          a.riderGrabCooldown = 10;
          return;
        }
        a.flightPhase = FlightPhase.Dive;
        a.flightTimer = 0.6;
        a.flightStartY = a.flightY;
        a.flightTargetY = Math.max(cruiseY + 12.0, a.groundY - 76.0);
      }
    } else {
      a.vx = 0.0;
      if ((airTarget || guarding || retreating) && a.flightPhase !== FlightPhase.Climb) {
        a.flightPhase = FlightPhase.Climb;
        a.flightTimer = 0.6;
        a.flightStartY = a.flightY;
      }
      a.flightTimer -= dt;
      if (a.flightPhase === FlightPhase.Dive) {
        const fraction = Math.max(0.0, Math.min(1.0, 1.0 - a.flightTimer / 0.6));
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
              ? this._hitY(target)
              : this.terrainY[clampCol(impactX)] - 20.0;
          a.effectX = impactX;
          a.effectY = impactY;
          a.attackFlash = 0.8;
          const breathDamage = Math.floor(
            (this._unitAttackDamage(a, BASE_DAMAGE[4]) * damagePercent + 50) / 100
          );
          const radius = this._breathRadius(a);
          a.effectRadius = radius;
          for (let j = 0; j < TEAM_SIZE; j++) {
            const victim = opponents[j];
            if (!victim.alive || victim.role === Role.DragonRider || Math.abs(victim.x - impactX) > radius) {
              continue;
            }
            this._damageUnit(victim, breathDamage, isLeft, false, false);
            if (victim.alive && victim.garrisonSlot < 0 && !victim.thrownToCastle) {
              const offset = victim.x - impactX;
              const direction =
                Math.abs(offset) < 1.0 ? (j & 1 ? 1.0 : -1.0) : offset > 0.0 ? 1.0 : -1.0;
              const strength = 1.0 - Math.min(1.0, Math.abs(offset) / radius);
              victim.knockbackVelocity =
                direction * (70.0 + 55.0 * strength) * this._shieldRecoil(victim);
              victim.knockbackTimer = 0.36;
              victim.knockbackRecovery = 0.65;
              victim.blastLiftDuration = 0.42;
              victim.blastLiftTimer = 0.42;
              victim.blastLiftHeight = 8.0 + 8.0 * strength;
              victim.drawing = false;
              victim.chargeDistance = 0.0;
            }
          }
          if (Math.abs(impactX - this.getCastleX(!isLeft)) <= radius) {
            this._damageCastle(isLeft, breathDamage);
          }
          this._spawnBlast(impactX, this.terrainY[clampCol(impactX)] - 3.0, radius);
          this._emit('dragon_fire', { side, rider: true, x: impactX, y: impactY, radius });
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
      a.effectY = this._hitY(target);
      a.attackFlash = 0.32;
      const airDamage = Math.floor(
        (this._unitAttackDamage(a, DRAGON_AIR_DAMAGE) * damagePercent + 50) / 100
      );
      this._damageUnit(target, airDamage, isLeft, false, false);
      a.reloadTimer = ATTACK_INTERVAL[4];
    }
  }

  _updateRiderGrab(rider, opponents, cancel, dt) {
    const target = opponents.find(unit => unit.alive && unit.spawnSerial === rider.riderGrabSerial);
    const diving = rider.flightPhase === FlightPhase.GrabDive;
    const holding = target?.tornado.dragonHeld && target.tornado.dragonCarrier === rider.spawnSerial;
    rider.flightTimer -= dt;
    if (cancel || rider.flightTimer <= 0 || !target || (diving ? !this._dragonCanGrab(target) : !holding)) {
      if (holding) this._releaseDragonVictim(target, !cancel && rider.flightTimer <= 0);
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
      rider.groundY = this._unitGroundY(rider);
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5 || Math.abs(target.laneOffset - rider.laneOffset) > 1.5) return;
      rider.flightPhase = FlightPhase.GrabCarry;
      rider.flightTimer = 1.5;
      this._grabWithDragon(target, rider.spawnSerial);
    }

    rider.x = Math.max(42, Math.min(358, rider.x + rider.facing * 30 * dt));
    rider.vx = (rider.x - oldX) / dt;
    rider.groundY = this._unitGroundY(rider);
    rider.flightY = Math.max(85, rider.flightY - 100 * dt);
    this._carryDragonVictim(target, rider.x - rider.facing * 3, rider.flightY, rider.laneOffset, 15);
  }

  _updateTeam(team, isLeft, dt) {
    const opponents = isLeft ? this.rightTeam : this.leftTeam;
    const side = isLeft ? 0 : 1;
    const regroup = this.getAliveCount(side) <= 3;

    for (let i = 0; i < TEAM_SIZE; i++) {
      const a = team[i];
      if (!a.alive) continue;

      if (a.burnTicks > 0) {
        a.burnTickTimer -= dt;
        while (a.burnTicks > 0 && a.burnTickTimer <= 0.0 && a.alive) {
          a.burnTicks--;
          a.burnTickTimer += 1.0;
          this._damageUnit(a, 1, !isLeft, false, false);
        }
        if (!a.alive) continue;
      }

      if (a.poisonTicks > 0) {
        a.poisonTickTimer -= dt;
        while (a.poisonTicks > 0 && a.poisonTickTimer <= 0.0 && a.alive) {
          a.poisonTicks--;
          a.poisonTickTimer += 1.0;
          this._damageUnit(a, a.poisonDmg || 2, !isLeft, false, false);
        }
        if (!a.alive) continue;
      }

      a.hurtFlash = Math.max(0.0, a.hurtFlash - dt);
      a.healFlash = Math.max(0.0, a.healFlash - dt);
      a.blockFlash = Math.max(0.0, a.blockFlash - dt);
      a.deployDust = Math.max(0.0, a.deployDust - dt);
      a.blastLiftTimer = Math.max(0.0, a.blastLiftTimer - dt);
      a.protectionTimer = Math.max(0.0, a.protectionTimer - dt);
      if (a.protectionTimer <= 0.0) a.protectionHp = 0;
      a.attackFlash = Math.max(0.0, a.attackFlash - dt);
      a.reloadTimer -= dt * this._attackRate(a);
      a.chargeCooldown = Math.max(0.0, a.chargeCooldown - dt);
      a.knockbackRecovery = Math.max(0.0, a.knockbackRecovery - dt);
      a.healLockout = Math.max(0.0, a.healLockout - dt);
      a.freezeImmuneTimer = Math.max(0.0, a.freezeImmuneTimer - dt);
      a.slowTimer = Math.max(0.0, a.slowTimer - dt);
      a.atkBuffTimer = Math.max(0.0, a.atkBuffTimer - dt);
      a.atkBuffFlash = Math.max(0.0, a.atkBuffFlash - dt);
      a.atkBuffCooldown = Math.max(0.0, a.atkBuffCooldown - dt);
      if (a.tornado.lift > 0) continue;

      if (a.freezeTimer > 0.0) {
        a.freezeTimer = Math.max(0.0, a.freezeTimer - dt);
        if (a.freezeTimer <= 0.0) a.freezeImmuneTimer = 1.5;
        a.vx = 0.0;
        a.drawing = false;
        a.chargeDistance = 0.0;
        if (!a.thrownToCastle) continue;
      }

      const guarding = !a.isTroll && this.posture[side] === Posture.Guard;
      const retreating = !a.isTroll && this.posture[side] === Posture.Retreat && a.garrisonSlot < 0;
      if (a.isTroll) {
        a.trollRockCooldown = Math.max(0.0, a.trollRockCooldown - dt);
        a.trollGrabCooldown = Math.max(0.0, a.trollGrabCooldown - dt);
        a.trollRegenTimer -= dt;
        if (a.trollRegenTimer <= 0.0) {
          a.trollRegenTimer = 1.0;
          if (a.hp < a.maxHp) {
            this._healUnit(a, 14);
            a.healFlash = 0.22;
          }
        }
      }
      const skillStep = dt * (guarding ? 1.25 : 1.0);
      a.wardCooldown = Math.max(0.0, a.wardCooldown - skillStep);

      if (a.role === Role.DragonRider) {
        this._updateDragonRider(a, opponents, isLeft, regroup, dt);
        continue;
      }

      if (a.knockbackTimer > 0.0) {
        const oldX = a.x;
        const step = Math.min(dt, a.knockbackTimer);
        a.x = Math.max(42.0, Math.min(358.0, a.x + a.knockbackVelocity * step));
        a.vx = (a.x - oldX) / Math.max(0.001, dt);
        a.groundY = this._unitGroundY(a);
        a.knockbackTimer = Math.max(0.0, a.knockbackTimer - dt);
        if (a.knockbackTimer <= 0.0 && a.thrownToCastle) {
          a.thrownToCastle = false;
          if (Math.abs(a.x - this.getCastleX(isLeft)) <= 24.0) {
            this._damageCastle(a.thrownFromLeft, 6);
            this._damageUnit(a, 8, a.thrownFromLeft, false, false);
            this._addPopup(a.x, a.groundY - 28.0, '撞城!');
            this._addParticles(a.x, a.groundY - 12.0, 10);
            this._emit('explosion', { x: a.x, y: a.groundY - 12.0, radius: 14 });
          }
        }
        a.drawing = false;
        a.chargeDistance = 0.0;
        continue;
      }

      if (retreating) {
        this._updateRallyPosition(a, isLeft, dt, true);
        continue;
      }

      if (a.role === Role.Mage) {
        const holyHeal = this.isStrategyActive(side, Strategy.HolyHeal);
        const mageElem = this._resolveMagicElement(a);
        a.healCooldown -= skillStep * (holyHeal ? 1.0 / 0.7 : 1.0);
        a.protectionCooldown -= skillStep;
        a.cleanseCooldown -= skillStep * (holyHeal ? 1.0 / 0.7 : 1.0);
        a.wallCooldown = Math.max(0.0, a.wallCooldown - skillStep);

        // Earth Magic support cast: summon / repair / relocate Cover Wall (掩体墙)
        if (mageElem === MagicElement.Earth && a.reloadTimer <= 0.0 && a.wallCooldown <= 0.0) {
          const wallX = Math.max(52, Math.min(348, Math.round(a.x + (isLeft ? 18 : -18))));
          const activeWalls = [];
          let deadSlot = null;
          for (let c = 0; c < this.covers.length; c++) {
            const cov = this.covers[c];
            if (!cov.isEarthWall) continue;
            if (cov.hp <= 0) {
              if (!deadSlot) deadSlot = cov;
            } else if (cov.leftSide === isLeft) {
              activeWalls.push(cov);
            }
          }
          const EARTH_WALL_RISE_DURATION = 0.48;
          let targetWall = null;
          if (activeWalls.length < 2) {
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
              this.covers.push(targetWall);
            }
          } else {
            let lowest = activeWalls[0];
            for (let k = 1; k < activeWalls.length; k++) {
              if (activeWalls[k].hp < lowest.hp) lowest = activeWalls[k];
            }
            if (lowest.hp < lowest.maxHp) {
              lowest.hp = lowest.maxHp;
              lowest.ttl = 15.0;
              targetWall = lowest;
            } else if (Math.abs(lowest.x - wallX) > 35) {
              lowest.x = wallX;
              lowest.ttl = 15.0;
              lowest.riseTimer = EARTH_WALL_RISE_DURATION;
              targetWall = lowest;
            }
          }
          if (targetWall) {
            const wy = this.terrainY[clampCol(targetWall.x)] - 12.0;
            a.wallCooldown = 7.5;
            a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
            a.attackFlash = 0.28;
            a.effectX = targetWall.x;
            a.effectY = wy;
            this._addPopup(targetWall.x, wy - 14.0, '掩体墙');
            this._emit('magic_cast', {
              element: MagicElement.Earth,
              side,
              x: targetWall.x,
              y: wy,
            });
          }
        }

        // Cleanse abnormal status effects (freeze, poison, burn, slow) on allies
        if (a.reloadTimer <= 0.0 && a.cleanseCooldown <= 0.0) {
          const candidates = [];
          for (let j = 0; j < TEAM_SIZE; j++) {
            const ally = team[j];
            if (!ally.alive || ally.garrisonSlot >= 0 || Math.abs(ally.x - a.x) > MAGE_SUPPORT_RANGE) {
              continue;
            }
            if (!this._hasDebuff(ally)) continue;
            const prio =
              ally.freezeTimer > 0 ? 4 : ally.poisonTicks > 0 ? 3 : ally.burnTicks > 0 ? 2 : 1;
            candidates.push({ ally, prio });
          }
          if (candidates.length > 0) {
            candidates.sort((x, y) => y.prio - x.prio);
            const cleansedCount = Math.min(3, candidates.length);
            for (let k = 0; k < cleansedCount; k++) {
              this._cleanseUnit(candidates[k].ally);
            }
            const primary = candidates[0].ally;
            a.cleanseCooldown = 4.5;
            a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
            this._addPopup(primary.x, this._hitY(primary) - 16.0, '净化');
            this._emit('cleanse', {
              side,
              x: primary.x,
              y: this._hitY(primary),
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
              Math.abs(ally.x - a.x) > MAGE_SUPPORT_RANGE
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
            a.effectY = this._hitY(firstAlly);
            this._addPopup(firstAlly.x, this._hitY(firstAlly) - 18.0, '+攻击');
            this._emit('magic_cast', {
              element: MagicElement.Fire,
              side,
              x: firstAlly.x,
              y: this._hitY(firstAlly),
            });
          }
        }

        if (a.reloadTimer <= 0.0 && a.healCooldown <= 0.0 && (this.battleTime < 150.0 || holyHeal)) {
          let wounded = null;
          for (let j = 0; j < TEAM_SIZE; j++) {
            const ally = team[j];
            if (
              ally === a ||
              !ally.alive ||
              ally.garrisonSlot >= 0 ||
              ally.healLockout > 0.0 ||
              Math.abs(ally.x - a.x) > MAGE_SUPPORT_RANGE ||
              ally.hp * 10 >= ally.maxHp * 7
            ) {
              continue;
            }
            if (!wounded || ally.hp * wounded.maxHp < wounded.hp * ally.maxHp) {
              wounded = ally;
            }
          }
          if (wounded) {
            const amount = holyHeal ? 27 : 18;
            this._healUnit(wounded, amount);
            wounded.healLockout = 1.5;
            wounded.healFlash = 0.45;
            if (this._hasDebuff(wounded)) {
              this._cleanseUnit(wounded);
              this._addPopup(wounded.x, this._hitY(wounded) - 16.0, '净化');
              this._emit('cleanse', { side, x: wounded.x, y: this._hitY(wounded), count: 1 });
            }
            a.healCooldown = 4.0;
            a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
            this._emit('heal', { side, x: wounded.x, y: this._hitY(wounded), amount });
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
              Math.abs(ally.x - a.x) > MAGE_SUPPORT_RANGE ||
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
              protectedUnit.protectionHp = this.isStrategyActive(side, Strategy.MagicShield) ? 50 : 25;
            }
            protectedUnit.protectionTimer = 2.5;
            a.protectionCooldown = 6.0;
            a.reloadTimer = ATTACK_INTERVAL[Role.Mage];
          }
        }
      }

      const target = this._chooseTarget(a, opponents, regroup);
      const antiAir = Boolean(
        target &&
        target.role === Role.DragonRider &&
        Math.abs(target.x - a.x) <= this._attackRange(a, target.x >= a.x ? 1 : -1)
      );

      if (a.role === Role.Bow && !antiAir) {
        const threat = this._closeBowThreat(a, opponents);
        if (threat) {
          a.drawing = false;
          if (guarding) {
            a.vx = 0.0;
            continue;
          }
          const away = threat.x >= a.x ? -1 : 1;
          const oldX = a.x;
          a.x = Math.max(42.0, Math.min(358.0, a.x + away * this._terrainMoveSpeed(a, away) * dt));
          a.vx = (a.x - oldX) / Math.max(0.001, dt);
          a.groundY = this._unitGroundY(a);
          a.walkPhase += Math.abs(a.vx) * dt * 0.42;
          continue;
        }
      }

      const cityFront = isLeft ? 358.0 : 42.0;
      const cityDistance = Math.abs(cityFront - a.x);
      const cityDirection = cityFront >= a.x ? 1 : -1;
      const siegeRange = this._attackRange(a, cityDirection);
      const enemyDistance = target ? Math.abs(target.x - a.x) : 1000.0;
      const nearbyShield = Boolean(target && target.role === Role.Shield && enemyDistance <= 32.0);
      const siegeTarget =
        a.garrisonSlot < 0 &&
        !antiAir &&
        !nearbyShield &&
        ((a.role === Role.Bow && cityDistance <= siegeRange && enemyDistance > siegeRange) ||
          (this.battleTime >= FEVER_TIME + 30.0 &&
            ((cityDistance <= siegeRange && enemyDistance > (a.role === Role.Bow ? 20.0 : 16.0)) ||
              (this.battleTime >= FEVER_TIME + 60.0 && enemyDistance > 36.0))));

      if (
        !target ||
        siegeTarget ||
        (Math.abs(a.x - this.getCastleX(!isLeft)) < 30.0 && Math.abs(a.x - target.x) > 42.0)
      ) {
        if (guarding && a.garrisonSlot < 0) {
          if (this.rallying[side]) this._updateRallyPosition(a, isLeft, dt, false);
          else {
            a.vx = 0.0;
            a.drawing = false;
          }
        } else {
          this._attackCastle(a, isLeft, dt);
        }
        continue;
      }

      const dx = target.x - a.x;
      const distance = Math.abs(dx);
      a.facing = dx >= 0 ? 1 : -1;
      const melee = a.role === Role.Shield || a.role === Role.Cavalry;
      const role = a.role;
      const speed = a.isTroll ? 26.0 : MOVE_SPEED[role];
      const range = this._attackRange(a, a.facing);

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
          if (i === j || !team[j].alive || team[j].role !== a.role) continue;
          const separation = a.x - team[j].x;
          if (Math.abs(separation) < 6.0) {
            desired += (separation > 0 || (separation === 0 && i > j) ? 1.0 : -1.0) * 2.0;
          }
        }
        desired = Math.max(-speed, Math.min(speed, desired));
      }

      const ironCavalry = a.role === Role.Cavalry && this.isStrategyActive(side, Strategy.IronCavalry);
      if (a.role === Role.Cavalry && !ironCavalry && this.formation[side] === Doctrine.Rush) {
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
      if (a.drawing && distance >= 20.0 && distance <= range) desired = 0.0;
      if (guarding && a.garrisonSlot < 0) {
        desired = 0.0;
        if (this.rallying[side] && distance > range && Math.abs(a.targetX - a.x) > 1.0) {
          desired = (a.targetX >= a.x ? 1.0 : -1.0) * speed;
        }
      }
      if (a.garrisonSlot >= 0) desired = 0.0;
      if (a.role === Role.Bow && distance <= range && desired * a.facing > 0.0) {
        desired = 0.0;
      }

      const oldX = a.x;
      if (Math.abs(desired) > 0.1) {
        desired *= this._terrainMoveSpeed(a, desired >= 0.0 ? 1 : -1) / speed;
      }
      if (a.garrisonSlot < 0) {
        a.x = Math.max(42.0, Math.min(358.0, a.x + desired * dt));
      }
      a.vx = (a.x - oldX) / Math.max(0.001, dt);
      a.groundY = this._unitGroundY(a);
      a.walkPhase += Math.abs(a.vx) * dt * 0.42;

      if (a.isTroll && Math.abs(a.vx) > 2.0) {
        const ramDir = a.vx >= 0.0 ? 1 : -1;
        let rammed = false;
        for (let j = 0; j < TEAM_SIZE; j++) {
          const v = opponents[j];
          if (!v.alive || v.garrisonSlot >= 0 || v.role === Role.DragonRider || v.isTroll) continue;
          if (Math.abs(v.x - a.x) <= 20.0 && v.knockbackRecovery <= 0.0) {
            v.knockbackVelocity = ramDir * 120.0 * this._shieldRecoil(v);
            v.knockbackTimer = 0.45;
            v.knockbackRecovery = 0.9;
            v.blastLiftDuration = 0.45;
            v.blastLiftTimer = 0.45;
            v.blastLiftHeight = 15.0;
            v.drawing = false;
            v.chargeDistance = 0.0;
            this._damageUnit(v, this._unitAttackDamage(a, 11), isLeft, false, false);
            this._addPopup(v.x, v.groundY - 26.0, '撞飞!');
            this._addParticles(v.x, v.groundY - 12.0, 6);
            rammed = true;
          }
        }
        if (rammed) {
          this._emit('explosion', { x: a.x + ramDir * 10.0, y: a.groundY - 12.0, radius: 12 });
        }
      }

      if (a.role === Role.Cavalry) {
        const prevChargeDist = a.chargeDistance;
        if (Math.abs(a.vx) > 5.0 && a.chargeCooldown <= 0.0) {
          const direction = a.vx > 0.0 ? 1 : -1;
          if (a.chargeDirection !== direction) a.chargeDistance = 0.0;
          a.chargeDirection = direction;
          a.chargeDistance = Math.min(48.0, a.chargeDistance + Math.abs(a.x - oldX));
          a.chargeIdleTime = 0.0;
        } else {
          a.chargeIdleTime += dt;
          if (a.chargeIdleTime > 0.45) a.chargeDistance = 0.0;
        }
        if (Math.abs(a.vx) > 8.0 && this.sfxHoofCd <= 0.0) {
          const galloping = a.chargeDistance >= 16.0 || ironCavalry;
          this._emit('hoofbeat', { x: a.x, y: a.groundY, side, laneOffset: a.laneOffset, facing: a.facing, charging: galloping });
          this.sfxHoofCd = galloping ? 0.34 : 0.48;
        }
        if (prevChargeDist < 24.0 && a.chargeDistance >= 24.0 && this.sfxChargeShoutCd <= 0.0) {
          this._emit('charge_shout', { x: a.x, y: a.groundY - 18.0, side, mass: false });
          this.sfxChargeShoutCd = 2.6;
        }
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
          (tx - sx - 0.5 * this.getBattleWind() * WIND_ACCELERATION * tFlight * tFlight) / tFlight;
        const vy = (ty - sy - 0.5 * GRAVITY * tFlight * tFlight) / tFlight;
        this._spawnArrow(
          isLeft,
          ArrowKind.Boulder,
          sx,
          sy,
          vx,
          vy,
          false,
          this._unitAttackDamage(a, 18)
        );
        a.attackFlash = 0.45;
        a.trollRockCooldown = 2.8;
        this._addPopup(a.x, a.groundY - 48.0, '巨石投掷');
        this._emit('catapult_fire', { side, x: sx, y: sy });
      }

      if (
        Math.abs(target.x - a.x) > range ||
        (target.role === Role.DragonRider && !this._airExposed(target))
      ) {
        a.drawing = false;
        continue;
      }

      const chargeReady =
        a.role === Role.Cavalry && a.chargeDistance >= 32.0 && a.chargeCooldown <= 0.0;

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
        this._addPopup(target.x, target.groundY - 29.0, '格挡');
        this._addPopup(a.x, a.groundY - 38.0, '击退');
        this._addParticles(target.x, target.groundY - 12.0, 8);
        this._emit('shield_block', { x: target.x, y: target.groundY - 12.0, laneOffset: target.laneOffset, facing: target.facing, brace: true });
        this.sfxHitCd = 0.12;
        this._damageUnit(target, this._unitAttackDamage(a, 6), isLeft, false, false);
        if (target.alive && target.knockbackRecovery <= 0.0) {
          target.knockbackVelocity = a.facing * 80.0 * this._shieldRecoil(target);
          target.knockbackTimer = 0.3;
          target.knockbackRecovery = 0.85;
          target.drawing = false;
        }
        continue;
      }

      if (a.role === Role.Bow) {
        if (distance < BOW_MIN_RANGE && a.garrisonSlot < 0 && target.role !== Role.DragonRider) {
          a.drawing = false;
        } else if (!a.drawing && a.reloadTimer <= 0.0) {
          a.drawing = true;
          a.drawTimer = 0.0;
          this._computeShotFor(a, false);
          if (this.sfxDrawCd <= 0.0) {
            this._emit('arrow_draw', { side, x: a.x, y: a.groundY - 15.0 });
            this.sfxDrawCd = 0.7;
          }
        } else if (a.drawing) {
          a.drawTimer += dt * this._attackRate(a);
          if (a.drawTimer >= a.drawDuration) {
            if (target.role === Role.DragonRider && !this._airExposed(target)) {
              a.drawing = false;
              continue;
            }
            this._computeShotFor(a, false);
            this._fireFrom(a, false);
            a.drawing = false;
            a.reloadTimer = Math.max(
              0.1,
              (a.garrisonSlot >= 0 ? WALL_ARCHER_INTERVAL : ATTACK_INTERVAL[role]) - a.drawDuration
            );
          }
        }
      } else if (a.reloadTimer <= 0.0) {
        const magic = a.role === Role.Mage;
        const charge = chargeReady;
        const baseDmg = a.isTroll ? 18 : charge ? BASE_DAMAGE[role] * 2 : BASE_DAMAGE[role];
        const damage = this._unitAttackDamage(a, baseDmg, charge);
        a.effectX = target.x;
        a.effectY = this._hitY(target);
        a.attackFlash = 0.24;
        if (charge) {
          a.chargeCooldown = 2.0;
          this._addPopup(a.x, a.groundY - 32.0, '冲锋');
        }
        a.chargeDistance = 0.0;
        this._damageUnit(target, damage, isLeft, magic, false);
        if (a.isTroll) {
          const tx = target.x;
          const ty = this._hitY(target);
          if (!target.isTroll && target.role !== Role.DragonRider && a.trollGrabCooldown <= 0.0) {
            this._damageUnit(target, this._unitAttackDamage(a, 12), isLeft, false, false);
            if (target.alive) {
              this._launchUnitToCastle(target, isLeft, true);
            }
            a.attackFlash = 0.55;
            a.trollGrabCooldown = 3.8;
            a.reloadTimer = 1.0;
            this._addPopup(tx, ty - 28.0, '抓起扔回城堡!');
            this._addParticles(tx, ty, 12);
            this._emit('charge_shout', { x: a.x, y: a.groundY - 30.0, side, mass: false });
            continue;
          }
          this._damageUnit(target, this._unitAttackDamage(a, 19), isLeft, false, false);
          if (target.alive && !target.isTroll && target.role !== Role.DragonRider) {
            this._launchUnitToCastle(target, isLeft, false);
          }
          let cleaved = 0;
          for (let j = 0; j < TEAM_SIZE && cleaved < 12; j++) {
            const v = opponents[j];
            if (!v.alive || v === target || v.garrisonSlot >= 0 || v.role === Role.DragonRider || v.isTroll) {
              continue;
            }
            if (Math.abs(v.x - tx) > 38.0) continue;
            this._damageUnit(v, this._unitAttackDamage(a, 12), isLeft, false, false);
            if (v.alive) {
              this._launchUnitToCastle(v, isLeft, false);
            }
            cleaved++;
          }
          this._addPopup(tx, ty - 24.0, '重击打飞!');
          this._addParticles(tx, ty, 14);
          this._emit('explosion', { x: tx, y: ty, radius: 20 });
          a.attackFlash = 0.48;
          a.reloadTimer = 1.25;
          continue;
        }
        if (magic) {
          const elem = this._resolveMagicElement(a);
          const tx = target.x;
          const ty = this._hitY(target);
          if (elem === MagicElement.Fire) {
            if (target.alive) {
              if (target.burnTicks === 0) target.burnTickTimer = 1.0;
              target.burnTicks = Math.max(target.burnTicks, 2);
            }
            this._emit('magic_cast', { element: elem, side, x: tx, y: ty });
          } else if (elem === MagicElement.Poison) {
            let poisoned = 0;
            for (let j = 0; j < TEAM_SIZE && poisoned < 3; j++) {
              const v = j === 0 ? target : opponents[j];
              if (!v || !v.alive || v.garrisonSlot >= 0 || v.role === Role.DragonRider) continue;
              if (v !== target && Math.abs(v.x - tx) > 14.0) continue;
              if (v.poisonTicks === 0) v.poisonTickTimer = 1.0;
              v.poisonTicks = 5;
              v.poisonDmg = Math.max(v.poisonDmg || 0, 3);
              poisoned++;
            }
            this._addPopup(tx, ty - 16.0, '中毒');
            this._emit('magic_cast', { element: elem, side, x: tx, y: ty });
          } else if (elem === MagicElement.Ice) {
            if (target.alive) {
              target.slowTimer = Math.max(target.slowTimer, 3.0);
              if (target.freezeImmuneTimer <= 0.0) {
                target.freezeTimer = 2.2;
                target.drawing = false;
                target.chargeDistance = 0.0;
                target.vx = 0.0;
                this._addPopup(tx, ty - 16.0, '冻结');
              }
            }
            this._emit('magic_cast', { element: elem, side, x: tx, y: ty });
          } else if (elem === MagicElement.Earth) {
            this._emit('magic_cast', { element: elem, side, x: tx, y: ty });
          } else if (elem === MagicElement.Wind) {
            for (let j = 0; j < TEAM_SIZE; j++) {
              const v = opponents[j];
              if (!v.alive || v.garrisonSlot >= 0 || v.role === Role.DragonRider) continue;
              if (Math.abs(v.x - tx) <= 16.0 && v.knockbackRecovery <= 0.0) {
                v.knockbackVelocity = a.facing * 135.0 * this._shieldRecoil(v);
                v.knockbackTimer = 0.38;
                v.knockbackRecovery = 0.7;
                 v.blastLiftDuration = 0.28;
                 v.blastLiftTimer = 0.28;
                v.blastLiftHeight = 5.0;
                v.drawing = false;
                v.chargeDistance = 0.0;
              }
            }
            this._addPopup(tx, ty - 16.0, '击退');
            this._emit('magic_cast', { element: elem, side, x: tx, y: ty });
          }
        }
        if (charge && target.alive && target.knockbackRecovery <= 0.0) {
          target.knockbackVelocity = a.facing * 150.0 * this._shieldRecoil(target);
          target.knockbackTimer = 0.4;
          target.knockbackRecovery = 0.85;
          target.chargeDistance = 0.0;
          target.drawing = false;
          this._addPopup(target.x, target.groundY - 31.0, '震退');
        }
        a.reloadTimer = charge ? 0.95 : ATTACK_INTERVAL[role];
      }
    }
  }

  _updateArrows(dt) {
    const windAcceleration = this.getBattleWind() * WIND_ACCELERATION;
    const living = [[], []];
    const shields = [[], []];
    const mages = [[], []];

    for (let side = 0; side < 2; side++) {
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const a = team[i];
        if (!a.alive) continue;
        living[side].push(a);
        if (a.role === Role.Shield) shields[side].push(a);
        if (a.role === Role.Mage) mages[side].push(a);
      }
    }

    for (let idx = 0; idx < MAX_ARROWS; idx++) {
      const ar = this.arrows[idx];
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
        ar.vx += windAcceleration * subDt;
        ar.vy += GRAVITY * subDt;
        ar.x += ar.vx * subDt;
        ar.y += ar.vy * subDt;

        if (ar.x < 0.0 || ar.x >= GAME_WIDTH || ar.y > BOTTOM_Y) {
          ar.active = false;
          break;
        }

        if (
          ar.kind === ArrowKind.Boulder &&
          ar.vy > 0.0 &&
          this.posture[targetSide] !== Posture.Retreat
        ) {
          const enhanced = this.isStrategyActive(targetSide, Strategy.MagicShield);
          let first = null;
          const sideMages = mages[targetSide];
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
            this._addPopup(ar.x, ar.y - 8.0, '护盾');
            this._addParticles(ar.x, ar.y, 10);
            this._emit('ward', { side: targetSide, x: ar.x, y: ar.y, enhanced });
            ar.active = false;
            break;
          }
          if (!ar.active) break;
        }

        const signDamage = ar.kind === ArrowKind.Boulder ? 24 : ar.kind === ArrowKind.Fire ? 16 : 8;
        if (this._damageForestSign(signDamage, ar.x, ar.y, 0, ar.laneOffset)) {
          ar.active = false;
          this._emit('hit', { x: ar.x, y: ar.y, laneOffset: ar.laneOffset });
          break;
        }

        // Roofs & Earth Magic walls stop incoming enemy projectiles
        for (let c = 0; c < this.covers.length; c++) {
          const cover = this.covers[c];
          if (cover.hp === 0 || cover.leftSide === ar.fromLeft) continue;
          const coverCol = clampCol(cover.x);
          const groundY = this.terrainY[coverCol];
          const roofY = groundY - 27;
          if (cover.isEarthWall) {
            if (Math.abs(ar.x - cover.x) > 9.0 || ar.y < groundY - 26 || ar.y > groundY) continue;
          } else {
            if (ar.vy <= 0.0 || Math.abs(ar.x - cover.x) > 10.0 || ar.y < roofY || ar.y > roofY + 5.0) continue;
          }
          const damage = ar.kind === ArrowKind.Boulder ? 55 : ar.kind === ArrowKind.Fire ? 30 : 8;
          this._damageObject(cover, damage, ar.fromDragon ? null : ar.fromLeft ? 0 : 1, ar.x, ar.y);
          this._addParticles(ar.x, ar.y, cover.hp ? 3 : 10);
          if (!cover.hp) this._addPopup(cover.x, roofY - 3.0, '破掩体!');
          if (this.sfxHitCd <= 0.0) {
            this._emit(ar.kind === ArrowKind.Normal ? 'hit' : 'explosion', {
              x: ar.x,
              y: ar.y,
              cover: true,
            });
            this.sfxHitCd = 0.12;
          }
          ar.active = false;
          break;
        }
        if (!ar.active) break;

        // Check hit against Dragon Boss
        if (
          !ar.fromDragon &&
          this.dragon.alive &&
          Math.abs(ar.x - this.dragon.x) <= 18.0 &&
          Math.abs(ar.y - this.dragon.y) <= 10.0
        ) {
          ar.active = false;
          const ddmg = ar.kind === ArrowKind.Boulder ? 65 : ar.kind === ArrowKind.Fire ? 34 : 24;
          this._damageObject(this.dragon, ddmg, ar.fromLeft ? 0 : 1, ar.x, ar.y);
          this.dragon.hurtFlash = 0.22;
          this._addParticles(ar.x, ar.y, ar.kind === ArrowKind.Boulder ? 14 : 6);
          if (ar.fromLeft) this._addScore(25);
          if (this.dragon.hp === 0) {
            this.dragon.alive = false;
            this.roundStats[ar.fromLeft ? 0 : 1].kills++;
            if (ar.fromLeft) this._addScore(500);
            this._addParticles(this.dragon.x, this.dragon.y, 18);
            this._addPopup(this.dragon.x, this.dragon.y - 12.0, '巨龙击杀!');
            this._showBanner('巨龙已斩!', 1.3);
            this._emit('explosion', { x: this.dragon.x, y: this.dragon.y, dragonBoss: true });
          } else if (this.sfxHitCd <= 0.0) {
            this._emit('hit', { x: ar.x, y: ar.y, dragonBoss: true });
            this.sfxHitCd = 0.11;
          }
          break;
        }

        // Check hit against opposing catapult
        const oppCat = ar.fromLeft ? this.rightCatapult : this.leftCatapult;
        if (
          oppCat.alive &&
          Math.abs(ar.x - oppCat.x) <= 10.0 &&
          ar.y >= oppCat.groundY - 16.0 &&
          ar.y <= oppCat.groundY
        ) {
          ar.active = false;
          const cdmg = ar.kind === ArrowKind.Boulder ? 45 : ar.kind === ArrowKind.Fire ? 26 : 14;
          this._damageObject(oppCat, cdmg, ar.fromDragon ? null : ar.fromLeft ? 0 : 1, ar.x, ar.y);
          oppCat.hurtFlash = 0.22;
          this._addParticles(ar.x, ar.y, ar.kind === ArrowKind.Boulder ? 14 : 6);
          if (oppCat.hp === 0) {
            oppCat.alive = false;
            if (!ar.fromDragon) this.roundStats[ar.fromLeft ? 0 : 1].kills++;
            if (ar.fromLeft && !ar.fromDragon) this._addScore(180);
            this._addPopup(oppCat.x, oppCat.groundY - 24.0, '攻城摧毁!');
            this._emit('explosion', { x: oppCat.x, y: oppCat.groundY - 10.0, catapult: true });
          } else if (this.sfxHitCd <= 0.0) {
            this._emit('hit', { x: ar.x, y: ar.y, catapult: true });
            this.sfxHitCd = 0.11;
          }
          break;
        }

        // Check hit against opposing castle
        const castleSide = ar.fromLeft ? 1 : 0;
        const cityX = this.getCastleX(castleSide === 0);
        const cityY = this.terrainY[clampCol(cityX)];
        const distanceToCity = Math.abs(ar.x - cityX);
        const wallTop = cityY - CASTLE_HEIGHT - (distanceToCity <= 6.0 ? 10.0 : 0.0);
        if (
          this.castleHp[castleSide] > 0 &&
          distanceToCity <= CASTLE_HALF_WIDTH &&
          ar.y >= wallTop &&
          ar.y <= cityY
        ) {
          ar.active = false;
          this._damageCastle(
            ar.fromLeft,
            ar.damage > 0 ? ar.damage : ar.kind === ArrowKind.Boulder ? 18 : 15,
            !ar.fromDragon
          );
          break;
        }

        // Check hit against any living enemy unit
        for (let i = 0; i < targets.length; i++) {
          const tg = targets[i];
          if (!tg.alive || tg.garrisonSlot >= 0) continue;
          const flying = tg.role === Role.DragonRider;
          const dxH = ar.x - tg.x;
          if (Math.abs(dxH) > (flying ? 13.0 : 5.0)) continue;
          if (flying && !this._airExposed(tg)) continue;
          const impactGround = tg.groundY - tg.tornado.lift;
          const hy = flying ? this._hitY(tg) : impactGround - 19.0;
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
          if (arrow && !flying && tg.role !== Role.Shield) {
            const sideShields = shields[targetSide];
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
          this._damageUnit(
            victim,
            dmg,
            ar.fromLeft && !ar.fromDragon,
            false,
            arrow,
            hitHead && victim === tg,
            !ar.fromDragon
          );
          if (
            victim.alive &&
            victim.hp < previousHp &&
            !ar.fromDragon
          ) {
            if (ar.kind === ArrowKind.Fire) {
              if (victim.burnTicks === 0) victim.burnTickTimer = 1.0;
              victim.burnTicks = 3;
            } else if (ar.kind === ArrowKind.Ice) {
              victim.slowTimer = Math.max(victim.slowTimer, 2.2);
              if (victim.freezeImmuneTimer <= 0.0) {
                victim.freezeTimer = 1.3;
                victim.drawing = false;
                victim.chargeDistance = 0.0;
                victim.vx = 0.0;
                this._addPopup(victim.x, this._hitY(victim) - 16.0, '冻结');
                this._emit('magic_cast', {
                  element: MagicElement.Ice,
                  side: ar.fromLeft ? 0 : 1,
                  x: victim.x,
                  y: this._hitY(victim),
                });
              }
            } else if (ar.kind === ArrowKind.Poison) {
              if (victim.poisonTicks === 0) victim.poisonTickTimer = 1.0;
              victim.poisonTicks = 5;
              victim.poisonDmg = Math.max(victim.poisonDmg || 0, 2);
              this._addPopup(victim.x, this._hitY(victim) - 16.0, '中毒');
              this._emit('magic_cast', {
                element: MagicElement.Poison,
                side: ar.fromLeft ? 0 : 1,
                x: victim.x,
                y: this._hitY(victim),
              });
            }
          }
          if (arrow && victim.role === Role.Shield) {
            ar.active = true;
            ar.deflectTtl = 0.5;
            ar.vx = -ar.vx * 0.25;
            ar.vy = -36.0;
            break;
          }
          break;
        }
        if (!ar.active || ar.deflectTtl > 0.0) break;

        // Terrain hit
        const ix = clampCol(ar.x);
        if (ar.y >= this.terrainY[ix]) {
          ar.active = false;
          if (ar.kind === ArrowKind.Boulder || (ar.kind === ArrowKind.Fire && ar.damage === 0)) {
            const boulder = ar.kind === ArrowKind.Boulder;
            this._carveCrater(ix, this.terrainY[ix], boulder ? 18 : 11);
            this._addParticles(ar.x, ar.y, boulder ? 16 : 9);
            const splashR = boulder ? 24.0 : 16.0;
            const splashDmg = boulder ? 38 : 18;
            this._damageForestSign(splashDmg, ar.x, ar.y, splashR, ar.laneOffset);
            for (let i = 0; i < targets.length; i++) {
              const target = targets[i];
              if (
                target.alive &&
                target.role !== Role.DragonRider &&
                Math.abs(ar.x - target.x) <= splashR &&
                 Math.abs(ar.y - (target.groundY - target.tornado.lift)) <= splashR
              ) {
                this._damageUnit(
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
              this._damageObject(oppCat, splashDmg, ar.fromDragon ? null : ar.fromLeft ? 0 : 1, oppCat.x, oppCat.groundY - 10);
              if (oppCat.hp === 0) {
                oppCat.alive = false;
                if (!ar.fromDragon) this.roundStats[ar.fromLeft ? 0 : 1].kills++;
              }
            }
            if (this.sfxHitCd <= 0.0) {
              this._emit('explosion', { x: ar.x, y: ar.y, radius: splashR, boulder });
              this.sfxHitCd = 0.12;
            }
          } else {
            this._addStuckArrow(ar.x, ar.y, ar.vx, ar.vy);
          }
          break;
        }
      }
    }
  }

  _updateEffects(dt) {
    for (const action of Object.keys(ACTIVE_SKILL_COOLDOWNS)) {
      this.actionCooldowns[action] = Math.max(0, this.actionCooldowns[action] - dt);
    }
    if (this.volleyBuffTimer > 0.0) this.volleyBuffTimer = Math.max(0.0, this.volleyBuffTimer - dt);
    if (this.state === RunState.Fighting && this.castleFireRainTimer > 0.0) {
      if (this.castleHp[0] <= 0) {
        this.castleFireRainTimer = 0.0;
      } else {
        this.castleFireRainTimer = Math.max(0.0, this.castleFireRainTimer - dt);
        this.castleFireRainTick -= dt;
        const castleX = this.getCastleX(true);
        const castleTopY = this.terrainY[clampCol(castleX)] - CASTLE_HEIGHT;
        const wind = this.getBattleWind();
        while (this.castleFireRainTick <= 0.0) {
          this.castleFireRainTick += 0.085;
          const enemyHalfTargets = [];
          const anyTargets = [];
          for (let i = 0; i < TEAM_SIZE; i++) {
            const u = this.rightTeam[i];
            if (!u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
            anyTargets.push(u);
            if (u.x >= 180.0) enemyHalfTargets.push(u);
          }
          const pool = enemyHalfTargets.length > 0 ? enemyHalfTargets : anyTargets;
          for (let k = 0; k < 3; k++) {
            const sx = castleX + (this._randUnit() - 0.5) * 18.0;
            const sy = castleTopY - 4.0 - this._randUnit() * 14.0;
            let tx;
            if (pool.length > 0 && this._randUnit() < 0.6) {
              const target = pool[Math.floor(this._randUnit() * pool.length)];
              tx = Math.max(195.0, Math.min(362.0, target.x + (this._randUnit() - 0.5) * 34.0));
            } else {
              tx = 215.0 + this._randUnit() * 147.0;
            }
            const ty = this.terrainY[clampCol(tx)] - 10.0;
            const dx = tx - sx;
            const time = Math.max(
              0.9,
              Math.min(2.2, Math.abs(dx) / 170.0 + 0.45 + (this._randUnit() - 0.5) * 0.28)
            );
            const vx = (dx - 0.5 * wind * WIND_ACCELERATION * time * time) / time;
            const vy = (ty - sy - 0.5 * GRAVITY * time * time) / time;
            const damage = Math.max(1, Math.round(this._scaledDamage(7)));
            this._spawnArrow(true, ArrowKind.Fire, sx, sy, vx, vy, false, damage);
          }
          if (this.sfxReleaseCd <= 0.0) {
            this._emit('arrow_release', { side: 0, kind: ArrowKind.Fire, x: castleX, y: castleTopY });
            this.sfxReleaseCd = 0.14;
          }
        }
      }
    }
    if (this.sfxReleaseCd > 0.0) this.sfxReleaseCd = Math.max(0.0, this.sfxReleaseCd - dt);
    if (this.sfxDrawCd > 0.0) this.sfxDrawCd = Math.max(0.0, this.sfxDrawCd - dt);
    if (this.sfxHitCd > 0.0) this.sfxHitCd = Math.max(0.0, this.sfxHitCd - dt);
    if (this.sfxHoofCd > 0.0) this.sfxHoofCd = Math.max(0.0, this.sfxHoofCd - dt);
    if (this.sfxChargeShoutCd > 0.0) this.sfxChargeShoutCd = Math.max(0.0, this.sfxChargeShoutCd - dt);

    for (let i = 0; i < MAX_STUCK_ARROWS; i++) {
      const sa = this.stuckArrows[i];
      if (!sa.active) continue;
      sa.ttl -= dt;
      if (sa.ttl <= 0.0) sa.active = false;
    }
    for (let c = 0; c < this.covers.length; c++) {
      const cov = this.covers[c];
      if (cov.isEarthWall && cov.hp > 0) {
        if (cov.riseTimer > 0) cov.riseTimer = Math.max(0, cov.riseTimer - dt);
        cov.ttl -= dt;
        if (cov.ttl <= 0.0) cov.hp = 0;
      }
    }
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 170.0 * dt;
      pt.ttl -= dt;
      if (pt.ttl <= 0.0) pt.active = false;
    }
    for (let i = 0; i < MAX_POPUPS; i++) {
      const pp = this.popups[i];
      if (!pp.active) continue;
      pp.y -= 18.0 * dt;
      pp.timer -= dt;
      if (pp.timer <= 0.0) pp.active = false;
    }
    const bw = this.getBattleWind();
    for (let i = 0; i < WIND_STREAK_COUNT; i++) {
      const st = this.streaks[i];
      st.x += bw * 30.0 * dt;
      if (st.x < -20.0) st.x = GAME_WIDTH + 10.0;
      if (st.x > GAME_WIDTH + 20.0) st.x = -10.0;
    }
  }

  _updateDragon(dt) {
    const dragon = this.dragon;
    if (!dragon.alive) return;
    dragon.hurtFlash = Math.max(0, dragon.hurtFlash - dt);
    dragon.fireFlash = Math.max(0, dragon.fireFlash - dt);
    dragon.bobPhase += dt * 3.4;
    dragon.grabTimer -= dt;
    if (dragon.grabPhase !== 'idle' || dragon.grabTimer <= 0) {
      if (this._updateDragonGrab(dt)) return;
    }

    dragon.x = Math.max(55, Math.min(345, dragon.x + dragon.vx * dt));
    if (dragon.x === 55) dragon.vx = Math.abs(dragon.vx);
    if (dragon.x === 345) dragon.vx = -Math.abs(dragon.vx);
    dragon.y += (82 + Math.sin(dragon.bobPhase) * 14 - dragon.y) * Math.min(1, dt * 4);
    dragon.laneOffset *= Math.max(0, 1 - dt * 2);
    dragon.fireTimer -= dt;
    if (dragon.fireTimer > 0) return;

    const troops = [...this.leftTeam, ...this.rightTeam];
    const targets = troops.filter(unit => this._dragonCanGrab(unit) && Math.abs(unit.x - dragon.x) <= 130);
    dragon.fireTimer = targets.length ? 2.4 + this._randUnit() * 1.2 : 0.6;
    if (!targets.length) return;
    const { x, laneOffset, groundY } = targets[this._nextRand() % targets.length];
    const radius = 32, laneRadius = 14;
    for (const unit of troops) {
      if (!this._dragonCanGrab(unit)) continue;
      const distance = Math.hypot((unit.x - x) / radius, (unit.laneOffset - laneOffset) / laneRadius);
      if (distance <= 1) this._damageUnit(unit, Math.round(27 - 11 * distance), false, false, false, false, false);
    }
    const direction = x < dragon.x ? -1 : 1;
    dragon.vx = direction * Math.abs(dragon.vx);
    dragon.fireFlash = 0.36;
    this._emit('dragon_fire', {
      side: -1, boss: true, x, y: groundY, laneOffset, radius, laneRadius,
      sourceX: dragon.x + direction * 16, sourceY: dragon.y + 4, sourceLane: dragon.laneOffset,
    });
  }

  _dragonCanGrab(unit) {
    return unit.alive && unit.garrisonSlot < 0 && unit.role !== Role.DragonRider &&
      !unit.thrownToCastle && unit.tornado.lift === 0;
  }

  _grabWithDragon(target, carrierSerial) {
    target.tornado.lift = 0.01;
    target.tornado.dragonHeld = true;
    target.tornado.dragonCarrier = carrierSerial;
    target.tornado.dropSpeed = 28;
    target.drawing = false;
    target.chargeDistance = 0;
    target.knockbackTimer = 0;
    target.blastLiftTimer = 0;
    this._emit('dragon_grab', { x: target.x, y: target.groundY - 12, laneOffset: target.laneOffset, rider: carrierSerial > 0 });
  }

  _carryDragonVictim(target, x, y, laneOffset, feetOffset) {
    target.x = x;
    target.groundY = this._unitGroundY(target);
    target.tornado.lift = Math.max(0.01, target.groundY - y - feetOffset);
    target.tornado.drift = laneOffset - target.laneOffset;
    target.vx = 0;
  }

  _releaseDragonVictim(target, canThrowToStands) {
    const flight = target.tornado;
    flight.dragonHeld = false;
    if (canThrowToStands && flight.lift >= 65) {
      const riderGrab = flight.dragonCarrier > 0;
      this._tryThrowToStands(target, riderGrab ? 16 : 22, riderGrab);
    }
  }

  _tryThrowToStands(unit, damage, creditEnemy) {
    if (this._randUnit() >= 0.22) return false;
    const flight = unit.tornado;
    const side = this._randUnit() < 0.5 ? -1 : 1;
    const y = unit.groundY - flight.lift;
    Object.assign(flight.standThrow, {
      active: true, time: 0, startX: unit.x, startY: y, startLane: unit.laneOffset + flight.drift,
      standX: worldToGameX(side * (FRONT_STANDS.x + 4.48)), y, standBlend: 0, damage, creditEnemy,
      arc: Math.max(22, 108 - flight.lift * 0.7),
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
    return true;
  }

  _updateStandThrow(unit, dt) {
    const flight = unit.tornado;
    const toss = flight.standThrow;
    const previousTime = toss.time;
    toss.time = Math.min(STAND_THROW_END, toss.time + dt);
    const returning = toss.time > STAND_THROW_RECOVERY;
    const progress = returning ? (toss.time - STAND_THROW_RECOVERY) / (STAND_THROW_END - STAND_THROW_RECOVERY)
      : Math.min(1, toss.time / STAND_THROW_FLIGHT);
    const towardStand = returning ? 1 - progress : progress;
    toss.standBlend = towardStand;
    unit.x = toss.startX + (toss.standX - toss.startX) * towardStand;
    const fieldLane = returning ? unit.laneOffset : toss.startLane;
    flight.drift = fieldLane + (STAND_LANE - fieldLane) * towardStand - unit.laneOffset;
    unit.groundY = this._unitGroundY(unit);
    if (returning) {
      const fieldY = this.terrainY[clampCol(toss.startX)];
      toss.y = STAND_GAME_Y + (fieldY - STAND_GAME_Y) * progress - Math.sin(Math.PI * progress) * 96;
    } else {
      toss.y = toss.startY + (STAND_GAME_Y - toss.startY) * progress ** 3 - Math.sin(Math.PI * progress) * toss.arc;
    }
    flight.lift = Math.max(0.01, unit.groundY - toss.y);
    if (previousTime < STAND_THROW_FLIGHT && toss.time >= STAND_THROW_FLIGHT) {
      this._landThrownUnit(unit, toss.damage, toss.creditEnemy, true);
    }
    if (toss.time === STAND_THROW_END) {
      toss.active = false;
      flight.lift = 0;
      flight.drift = 0;
      unit.deployDust = 0.25;
    }
  }

  _landThrownUnit(unit, damage, creditEnemy, stands = false) {
    const flight = unit.tornado;
    unit.deployDust = 0.35;
    this._emit(stands ? 'stand_land' : 'dragon_land', { x: unit.x, y: stands ? STAND_GAME_Y : unit.groundY,
      laneOffset: unit.laneOffset + flight.drift, stands });
    if (this.state === RunState.Fighting) this._damageUnit(unit, damage,
      creditEnemy && !unit.leftSide, false, false, false, creditEnemy);
  }

  _updateDragonGrab(dt) {
    const dragon = this.dragon;
    const troops = [...this.leftTeam, ...this.rightTeam];
    if (dragon.grabPhase === 'idle') {
      const targets = troops.filter(unit => this._dragonCanGrab(unit));
      dragon.grabTimer = 1;
      if (!targets.length) return false;
      dragon.grabSerial = targets[this._nextRand() % targets.length].spawnSerial;
      dragon.grabPhase = 'dive';
      dragon.grabTimer = 3.6;
    }

    const target = troops.find(unit => unit.alive && unit.spawnSerial === dragon.grabSerial);
    if (dragon.grabTimer <= 0 || !target ||
        (dragon.grabPhase === 'dive' && !this._dragonCanGrab(target))) {
      if (target?.tornado.dragonHeld && target.tornado.dragonCarrier === 0) this._releaseDragonVictim(target, dragon.grabTimer <= 0);
      dragon.grabPhase = 'idle';
      dragon.grabSerial = -1;
      dragon.grabTimer = 5 + this._randUnit() * 3;
      dragon.fireTimer = Math.max(0.65, dragon.fireTimer);
      return false;
    }

    if (dragon.grabPhase === 'dive') {
      const dx = target.x - dragon.x;
      if (Math.abs(dx) > 2) dragon.vx = Math.sign(dx) * 44;
      dragon.x += Math.max(-125 * dt, Math.min(125 * dt, dx));
      dragon.y += Math.max(-125 * dt, Math.min(125 * dt, target.groundY - 24 - dragon.y));
      dragon.laneOffset += (target.laneOffset - dragon.laneOffset) * Math.min(1, dt * 5);
      if (Math.abs(dx) > 6 || Math.abs(target.groundY - 24 - dragon.y) > 4 ||
          Math.abs(target.laneOffset - dragon.laneOffset) > 2) return true;

      dragon.grabPhase = 'carry';
      dragon.grabTimer = 1.9;
      this._grabWithDragon(target, 0);
    }

    dragon.x = Math.max(35, Math.min(365, dragon.x + dragon.vx * dt));
    if (dragon.x === 35) dragon.vx = Math.abs(dragon.vx);
    if (dragon.x === 365) dragon.vx = -Math.abs(dragon.vx);
    dragon.y = Math.max(55, dragon.y - 116 * dt);
    this._carryDragonVictim(target, dragon.x, dragon.y, dragon.laneOffset, 23);
    return true;
  }

  cycleWeather(targetWeather = null) {
    if (targetWeather !== null) {
      this.weather = ((targetWeather % WEATHER_COUNT) + WEATHER_COUNT) % WEATHER_COUNT;
    } else {
      this.weather = (this.weather + 1) % WEATHER_COUNT;
    }
    this.weatherTimer = 14.0 + this._randUnit() * 6.0;
    if (this.sandboxConfig && this.sandboxConfig.weather >= 0) this.sandboxConfig.weather = this.weather;
    if (this.weather === WeatherKind.Storm) {
      this.lightningCooldown = Math.min(this.lightningCooldown, 0.8);
    } else if (this.weather === WeatherKind.MeteorShower) {
      this.meteorCooldown = Math.min(this.meteorCooldown, 0.4);
    } else if (this.weather === WeatherKind.Tornado) {
      this.tornadoCooldown = Math.min(this.tornadoCooldown, 0.5);
    }
    this._announceWeather(this.weather);
  }

  _announceWeather(weather) {
    if (weather === WeatherKind.Clear) this._showBanner('拨云见日 · 天气转晴', 1.0);
    else if (weather === WeatherKind.Rain) this._showBanner('风雨大作', 1.0);
    else if (weather === WeatherKind.Storm) this._showBanner('雷暴来袭! 随机落雷', 1.2);
    else if (weather === WeatherKind.MeteorShower) this._showBanner('陨石雨降临! 随机爆炸', 1.3);
    else if (weather === WeatherKind.Snow) this._showBanner('大雪纷飞! 双方攻速降低', 1.2);
    else if (weather === WeatherKind.Fog) this._showBanner('大雾弥漫! 行进速度降低', 1.2);
    else if (weather === WeatherKind.Tornado) this._showBanner('龙卷风来袭！小心被卷上天空', 1.3);
  }

  _pickRandomWeather(currentWeather = -1) {
    if (this._randUnit() < 0.4) return WeatherKind.Clear;
    const abnormalCount = WEATHER_COUNT - 1;
    if (currentWeather > WeatherKind.Clear) {
      const idx = (currentWeather - 1 + 1 + (this._nextRand() % (abnormalCount - 1))) % abnormalCount;
      return idx + 1;
    }
    return 1 + (this._nextRand() % abnormalCount);
  }

  _updateWeather(dt) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0.0 && !(this.sandboxConfig && this.sandboxConfig.weather >= 0)) {
      this.weatherTimer = 14.0 + this._randUnit() * 6.0;
      const prevWeather = this.weather;
      this.weather = this._pickRandomWeather(prevWeather);
      if (this.weather !== prevWeather) {
        this._announceWeather(this.weather);
      }
    }

    if (this.weather === WeatherKind.Rain || this.weather === WeatherKind.Storm) {
      const fallSpd = this.weather === WeatherKind.Storm ? 210.0 : 155.0;
      const bw = this.getBattleWind();
      for (let i = 0; i < RAIN_COUNT; i++) {
        const rd = this.rain[i];
        rd.x += bw * 26.0 * dt;
        rd.y += fallSpd * dt;
        if (rd.y > BOTTOM_Y) {
          rd.y = TOP_Y + 2;
          rd.x = this._randUnit() * 400.0;
        }
        if (rd.x < 0.0) rd.x += 400.0;
        if (rd.x >= 400.0) rd.x -= 400.0;
      }
    }

    if (this.lightningTimer > 0.0) {
      this.lightningTimer = Math.max(0.0, this.lightningTimer - dt);
    }
    if (this.weather === WeatherKind.Storm && this.state === RunState.Fighting) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0.0) {
        this.lightningCooldown = 2.6 + this._randUnit() * 2.2;
        this.lightningX = 36.0 + this._randUnit() * 328.0;
        this.lightningTimer = 0.25;
        const ix = clampCol(this.lightningX);
        const iy = this.terrainY[ix];
        this._carveCrater(ix, iy, 10);
        this._addParticles(this.lightningX, iy, 10);
        this._emit('lightning', { x: this.lightningX, y: iy });

        const zapTeam = (team) => {
          for (let i = 0; i < TEAM_SIZE; i++) {
            const u = team[i];
            if (
              u.alive &&
              u.garrisonSlot < 0 &&
              (u.role !== Role.DragonRider || u.flightPhase !== FlightPhase.Cruise) &&
              Math.abs(u.x - this.lightningX) <= 16.0
            ) {
              const damage = Math.min(22, u.hp);
              u.hp -= damage;
              this._combatNumber(u, damage, 'damage');
              u.hurtFlash = 0.25;
              if (u.hp === 0) {
                this._loseUnit(u, false);
                this._addPopup(u.x, u.groundY - 24.0, '雷击!');
              }
            }
          }
        };
        zapTeam(this.leftTeam);
        zapTeam(this.rightTeam);
      }
    }

    // Meteor Shower: random falling meteors that explode on impact
    if (this.weather === WeatherKind.MeteorShower && this.state === RunState.Fighting) {
      this.meteorCooldown -= dt;
      if (this.meteorCooldown <= 0.0) {
        this.meteorCooldown = 1.0 + this._randUnit() * 1.0;
        for (let i = 0; i < MAX_METEORS; i++) {
          const m = this.meteors[i];
          if (!m.active) {
            const tx = 42.0 + this._randUnit() * 316.0;
            const vx = (this._randUnit() - 0.5) * 68.0;
            const vy = 145.0 + this._randUnit() * 45.0;
            m.active = true;
            m.x = Math.max(20.0, Math.min(380.0, tx - vx * 1.1));
            m.y = TOP_Y - 12.0;
            m.vx = vx;
            m.vy = vy;
            m.radius = METEOR_EXPLOSION_RADIUS;
            break;
          }
        }
      }
    }

    for (let i = 0; i < MAX_METEORS; i++) {
      const m = this.meteors[i];
      if (!m.active) continue;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const ix = clampCol(m.x);
      const groundY = this.terrainY[ix];
      if (m.y >= groundY) {
        m.active = false;
        this._carveCrater(ix, groundY, 13);
        this._spawnBlast(m.x, groundY - 3.0, m.radius);
        this._addParticles(m.x, groundY, 14);
        this._emit('explosion', {
          x: m.x,
          y: groundY,
          radius: m.radius,
          boulder: true,
          meteor: true,
        });

        const blastTeam = (team) => {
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
                this._combatNumber(u, absorbed, 'shield');
              }
              if (dmg > 0) {
                const damage = Math.min(dmg, u.hp);
                u.hp -= damage;
                this._combatNumber(u, damage, 'damage');
              }
              u.hurtFlash = 0.28;
              const push = u.x >= m.x ? 1.0 : -1.0;
              u.x = Math.max(42.0, Math.min(358.0, u.x + push * 6.0 * (1.0 - dist / (m.radius + 4.0))));
              if (u.hp === 0) {
                this._loseUnit(u, false);
                this._addPopup(u.x, u.groundY - 24.0, '陨石!');
              }
            }
          }
        };
        blastTeam(this.leftTeam);
        blastTeam(this.rightTeam);

        const blastCat = (cat) => {
          if (!cat || !cat.alive) return;
          const dist = Math.abs(cat.x - m.x);
          if (dist <= m.radius) {
            const dmg = Math.max(4, Math.round(METEOR_DAMAGE * 0.5));
            this._damageObject(cat, dmg, null, cat.x, cat.groundY - 10);
            cat.hurtFlash = 0.28;
            if (cat.hp === 0) cat.alive = false;
          }
        };
        blastCat(this.leftCatapult);
        blastCat(this.rightCatapult);
      }
    }

    // Tornado: wandering vortexes that deal periodic AoE damage
    if (this.weather === WeatherKind.Tornado && this.state === RunState.Fighting) {
      this.tornadoCooldown -= dt;
      if (this.tornadoCooldown <= 0.0) {
        this.tornadoCooldown = 3.0 + this._randUnit() * 2.2;
        const naturalCount = this.tornadoes.filter(vortex => vortex.active && !vortex.summoned).length;
        const freeSlot = this.tornadoes.find(vortex => !vortex.active);
        if (naturalCount < 2 && freeSlot) {
          const life = 6.5 + this._randUnit() * 3.5;
          const x = 60.0 + this._randUnit() * 280.0;
          const vx = (this._randUnit() < 0.5 ? -1.0 : 1.0) * (18.0 + this._randUnit() * 18.0);
          this._spawnTornado(freeSlot, x, vx, life);
        }
      }
    }

    for (let i = 0; i < MAX_TORNADOES; i++) {
      const t = this.tornadoes[i];
      if (!t.active) continue;
      t.life -= dt * (t.summoned || this.weather === WeatherKind.Tornado ? 1.0 : 2.5);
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
      if (this.state !== RunState.Fighting) continue;
      const damageTick = t.dmgTimer <= 0;
      if (damageTick) t.dmgTimer = TORNADO_DPS_TICK;
      const sweptLeft = Math.min(previousX, t.x) - t.radius;
      const sweptRight = Math.max(previousX, t.x) + t.radius;
      for (const team of [this.leftTeam, this.rightTeam]) for (const u of team) {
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
        }
        if (!damageTick || flight.slot !== i || flight.carry > TORNADO_CARRY_TIME - 0.35) continue;
        const absorbed = u.protectionTimer > 0 ? Math.min(u.protectionHp, TORNADO_TICK_DAMAGE) : 0;
        u.protectionHp -= absorbed;
        this._combatNumber(u, absorbed, 'shield');
        const damage = Math.min(u.hp, TORNADO_TICK_DAMAGE - absorbed);
        u.hp -= damage;
        this._combatNumber(u, damage, 'damage');
        u.hurtFlash = 0.18;
        if (u.hp === 0) this._loseUnit(u, false);
      }
    }
  }

  _updateTornadoFlights(dt) {
    for (const team of [this.leftTeam, this.rightTeam]) for (const unit of team) {
      const flight = unit.tornado;
      if (!unit.alive || flight.lift <= 0) continue;
      if (flight.standThrow.active) {
        this._updateStandThrow(unit, dt);
        continue;
      }
      if (flight.dropSpeed > 0) {
        const riderGrab = flight.dragonCarrier > 0;
        if (flight.dragonHeld && this.state === RunState.Fighting) {
          const opponents = unit.leftSide ? this.rightTeam : this.leftTeam;
          const holding = riderGrab ? opponents.some(rider => rider.alive && rider.spawnSerial === flight.dragonCarrier &&
            rider.flightPhase === FlightPhase.GrabCarry && rider.riderGrabSerial === unit.spawnSerial &&
            rider.freezeTimer <= 0 && rider.tornado.lift === 0) : this.dragon.alive;
          if (holding) continue;
        }
        flight.dragonHeld = false;
        flight.dropSpeed += 185 * dt;
        flight.lift = Math.max(0, flight.lift - flight.dropSpeed * dt);
        flight.drift *= Math.max(0, 1 - 3 * dt);
        if (flight.lift === 0) {
          flight.dropSpeed = 0;
          flight.dragonCarrier = 0;
          this._landThrownUnit(unit, riderGrab ? 16 : 22, riderGrab);
          flight.drift = 0;
        }
        continue;
      }
      const vortex = this.tornadoes[flight.slot];
      if (vortex?.active && this.state === RunState.Fighting && flight.carry > 0) {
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
        if (flight.slot >= 0 && flight.lift >= 42 && this.state === RunState.Fighting && this._tryThrowToStands(unit, 8, false)) continue;
        flight.slot = -1;
        flight.lift = Math.max(0, flight.lift - 29 * dt);
        flight.drift *= Math.max(0, 1 - dt * 1.5);
        if (flight.lift === 0) {
          flight.drift = 0;
          unit.deployDust = 0.2;
        }
      }
      unit.groundY = this._unitGroundY(unit);
      unit.vx = 0;
    }
  }

  _spawnBlast(x, y, radius) {
    this._damageForestSign(24, x, y, radius);
    let slot = this.blasts[0];
    for (let i = 0; i < MAX_BLASTS; i++) {
      if (this.blasts[i].ttl <= 0.0) {
        slot = this.blasts[i];
        break;
      }
      if (this.blasts[i].ttl < slot.ttl) slot = this.blasts[i];
    }
    slot.x = x;
    slot.y = y;
    slot.ttl = 0.45;
    slot.radius = radius;
    this.shakeFrames = 2;
    this._addParticles(x, y, 15);
    this._emit('explosion', { x, y, radius });
  }

  _updateCrowdStones(dt) {
    this.crowdStoneTimer -= dt;
    if (this.crowdStoneTimer <= 0.0) {
      this.crowdStoneTimer += 0.34 + this._randUnit() * 0.12;
      const slot = this.crowdStones.find((s) => !s.active && s.restTime <= 0.0);
      if (slot) {
        const fromLeftStand = this._randUnit() < 0.5;
        const fromFrontStand = this.crowdThrowsFromFront;
        this.crowdThrowsFromFront = !fromFrontStand;
        const seat = this._randUnit();
        const side = fromLeftStand ? -1 : 1;
        const standX = fromFrontStand ? FRONT_STANDS.x + (seat - 0.5) * 7.75 : 7.5 + seat * 27.5;
        const startX = worldToGameX(side * standX);
        const startIx = Math.round(startX);
        const centerOffset = (this._randUnit() + this._randUnit() - 1.0) * 22.0;
        const targetX = GAME_WIDTH * 0.5 + centerOffset;
        const targetIx = Math.round(targetX);

        slot.active = true;
        slot.startX = startX;
        slot.startY = fromFrontStand ? STAND_GAME_Y - 8.0 : (this.terrainY[startIx] ?? 200.0) - 18.0;
        const row = this._randUnit();
        slot.startZ = fromFrontStand ? FRONT_STANDS.z + row * 1.8 : -28.4 - row * 3.9;
        slot.targetX = targetX;
        slot.targetY = this.terrainY[targetIx] ?? 200.0;
        slot.releasePoint = null;
        slot.tint = null;
        slot.t = 0.0;
        slot.duration = 3.2 + this._randUnit() * 0.6;
        slot.peak = 52.0 + this._randUnit() * 12.0;
      }
    }

    for (const stone of this.crowdStones) {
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
      for (const team of [this.leftTeam, this.rightTeam]) {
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
        this._damageUnit(victim, 5, stone.startX < GAME_WIDTH * 0.5, false, false, false, false);
      } else {
        stone.restTime = 0.65;
      }
    }
  }

  update(dt) {
    if (this.paused) return;
    if (!Number.isFinite(dt) || dt <= 0) return;

    this.animTick = (this.animTick + 1) >>> 0;
    if (this.shakeFrames > 0) this.shakeFrames--;
    for (let i = 0; i < MAX_BLASTS; i++) {
      this.blasts[i].ttl = Math.max(0.0, this.blasts[i].ttl - dt);
    }
    this._updateEffects(dt);
    this._updateWeather(dt);
    this._updateTornadoFlights(dt);
    if (this.bannerTimer > 0.0) this.bannerTimer = Math.max(0.0, this.bannerTimer - dt);

    if (this.state === RunState.Fighting) {
      const previousTime = this.battleTime;
      this.battleTime += dt;
      this._updateForestSign();
      if (previousTime < FEVER_TIME && this.battleTime >= FEVER_TIME) {
        this._showBanner('燃起来吧！', 2.0);
      }
      this._updateCommanders(dt);
      this._updateStrategies(dt);
      this.windDriftTimer -= dt;
      if (this.windDriftTimer <= 0.0) {
        this.windDriftTimer = 20.0 + this._randUnit() * 5.0;
        this.windTarget = this._randUnit() * 2.0 - 1.0;
      }
      this.wind += (this.windTarget - this.wind) * Math.min(1.0, dt * 0.35);

      if (this.animTick & 1) {
        this._updateTeam(this.leftTeam, true, dt);
        this._updateTeam(this.rightTeam, false, dt);
        this._updateCatapult(this.leftCatapult, true, dt);
        this._updateCatapult(this.rightCatapult, false, dt);
      } else {
        this._updateTeam(this.rightTeam, false, dt);
        this._updateTeam(this.leftTeam, true, dt);
        this._updateCatapult(this.rightCatapult, false, dt);
        this._updateCatapult(this.leftCatapult, true, dt);
      }
      this._updateDragon(dt);
      this._updateArrows(dt);
      this._updateCrowdStones(dt);
      this._updateReinforcements(dt);
      if (this.castleHp[0] > 0 && this.castleHp[1] > 0) this._updateAirdrop(dt);

      const leftAlive = this.getAliveCount(0);
      const leftDefeated = this.castleHp[0] === 0;
      const rightDefeated = this.castleHp[1] === 0;
      if (leftDefeated && rightDefeated) {
        this.state = RunState.Draw;
        this.stateTimer = 5.0;
      } else if (rightDefeated) {
        this.roundWins[0]++;
        this._addScore(300 + this.currentRound * 80 + leftAlive * 25);
        this.state = RunState.RoundWin;
        this.stateTimer = 5.0;
        this._emit('round_win', { round: this.currentRound, score: this.currentScore });
      } else if (leftDefeated) {
        this.roundWins[1]++;
        this.state = RunState.GameOver;
        this.stateTimer = 5.0;
        this._emit('game_over', { round: this.currentRound, score: this.currentScore });
      }
    } else if (this.state === RunState.RoundWin) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0.0) {
        this.startRound(this.currentRound + 1);
      }
    } else if (this.state === RunState.GameOver || this.state === RunState.Draw) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0.0) {
        this.startRound(this.currentRound + 1);
      }
    }
  }
}
