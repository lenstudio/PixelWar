import {
  GAME_WIDTH,
  FIELD_ROWS,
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
  MAX_DRAGON_FIRES,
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
  DRAGON_AIR_STANDOFF,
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
  ARROW_MAGIC_ELEMENT,
  MagicElement,
  MAGIC_ELEMENT_COUNT,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  EARTH_WALL_HALF_WIDTH,
  EARTH_WALL_HEIGHT,
  ELEMENTAL_TERRAIN_META,
  WeatherKind,
  WEATHER_KINDS,
  SNOW_ATTACK_RATE_MULT,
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
  getUnitBlastLift,
} from './constants.js';
import {
  applyCommanderFormationRoleOrders,
  evaluateCommanderMacroAI,
  getUnitTacticalMoveDecision,
  getFormationCombatModifiers,
} from './commander-ai.js';
import {
  SHIELD_SOURCE,
  MARK_KIND,
  MAX_GROUND_ZONES,
  getCommanderById,
  pickRandomCommanderId,
  createCommanderState,
  createGroundZone,
  getCommanderSkillStatus,
  getCommanderHudState,
  castCommanderSkill,
  initRoundCommanders,
  updateCommandersRuntime,
  onUnitInitialized,
  onWeatherChanged,
  onStrategyCast,
  getCommanderRoleWeights,
  getCommanderRoleCost,
  getCommanderTrainingTime,
  getCommanderMaxTrainingSlots,
  getCommanderPopRegenMult,
  getPreferredStrategies,
  getMageBehavior,
  getEffectiveWind,
  getAttackRangeMult,
  getAttackRateMult,
  getMoveSpeedMult,
  getDamageOutgoingMult,
  getDamageIncomingMult,
  getCastleDamageIncomingMult,
  getHealAmountMult,
  getShieldRecoilMult,
  getShieldArrowBlockChance,
  isCavalryIgnoringShields,
  getShieldValueMult,
  getArrowSpeedMult,
  getBreathRadiusMult,
  getTrollGrabCooldownMult,
  getTrollThrowDistanceMult,
  resolveBowShotModifiers,
  pickRobinSniperTarget,
  getCommanderTargetPriorityOffset,
  pickUgFrenzyGrabTarget,
  tryHawkeGateIntercept,
  onShieldBrokenByDamage,
  onBeforeUnitDeath,
  onUnitDeath,
  onShieldBlockArrow,
  onMeleeDamageTaken,
  onBasicAttackHit,
  onArrowImpactUnit,
  onDragonDiveHit,
  onDragonAirKill,
  onTrollThrowHitCastle,
  onThunderBoltHits,
  applyPoisonStack,
  triggerChainLightning,
} from './commander-runtime.js';
import {
  DEFAULT_RULES_MODE,
  normalizeRulesMode,
  getProductionReworkConfig,
} from './balance-rules.js';
const TRAINING_TIME = ROLE_META.map((r) => r.trainingTime);
const UNIT_HP = ROLE_META.map((r) => r.hp);
const BASE_DAMAGE = ROLE_META.map((r) => r.damage);
const ATTACK_INTERVAL = ROLE_META.map((r) => r.attackInterval);
const MOVE_SPEED = ROLE_META.map((r) => r.moveSpeed);
const BASE_RANGE = ROLE_META.map((r) => r.range);
const POPULATION_COST = ROLE_META.map((r) => r.populationCost);

const STRATEGY_COST = STRATEGY_META.map((s) => s.cost);
const STRATEGY_DURATION = STRATEGY_META.map((s) => s.duration);
const FIRE_WALL_RADIUS = 36.0;
const FIRE_WALL_TICK_DAMAGE = 9;

const DOCTRINE_WEIGHTS = [
  [20, 10, 20, 12, 10, 15, 13], // Guard
  [15, 10, 40, 8, 10, 10, 7],   // Volley
  [12, 15, 20, 8, 30, 8, 7],    // Dragon
  [10, 40, 15, 8, 10, 10, 7],   // Rush
];

const PREFERRED_STRATEGIES = [
  [Strategy.IronWall, Strategy.HolyHeal, Strategy.MagicShield, Strategy.Thunder, Strategy.IceArrow, Strategy.SummonTroll],
  [Strategy.StrongBow, Strategy.FireArrow, Strategy.IceArrow, Strategy.PoisonArrow, Strategy.ArrowRain],
  [Strategy.DragonRage, Strategy.AirControl, Strategy.MagicShield, Strategy.Hurricane, Strategy.IceArrow],
  [Strategy.IronCavalry, Strategy.AllAttack, Strategy.Recruit, Strategy.Thunder, Strategy.PoisonArrow],
];

const DOCTRINE_PREFERENCE = [5, 9, 11, 12];
const LANE_OFFSETS = [-8, -3, 2, 7];
const RALLY_X = [82.0, 72.0, 61.0, 53.0, 92.0, 78.0, 55.0];
const BASE_RALLY_THRESHOLD = [13, 12, 11, 10];
const ROLE_LIMIT_PERCENT = [40, 40, 50, 30, 10, 40, 30];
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

function migrateWeatherKind(weather) {
  return weather === 5 ? WeatherKind.Storm : weather; // Former fog ID in existing saves.
}

function normalizeSandbox(config = {}) {
  const count = (value) => Number.isFinite(Number(value)) ? Math.max(5, Math.min(TEAM_SIZE, Math.trunc(Number(value)))) : TEAM_SIZE;
  const weather = migrateWeatherKind(Number(config.weather ?? -1));
  return {
    leftCount: count(config.leftCount),
    rightCount: count(config.rightCount),
    weather: WEATHER_KINDS.includes(weather) ? weather : -1,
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
  return { slot: -1, lift: 0, carry: 0, drift: 0, fallSpeed: 0, dragonHeld: false, dropSpeed: 0, dragonCarrier: 0, bossSwoop: 0,
    swoopUpSpeed: 0, swoopVx: 0, swoopVz: 0, swoopSpin: 0,
    standThrow: createStandThrow() };
}

function createStandThrow() {
  return { active: false, time: 0, startX: 0, startY: 0, startLane: 0, standX: 0, y: 0, standBlend: 0,
    arc: 0, fromTroll: false };
}

const STAND_LANE = FRONT_STANDS.z / laneToWorldZ(1);
const STAND_GAME_Y = 282 - (FRONT_STANDS.nominalGroundY + FRONT_STANDS.firstStep) / 0.2;

function isOutsideField(position) {
  return position.x < 0 || position.x >= GAME_WIDTH ||
    Math.abs(laneToWorldZ(position.laneOffset + (position.tornado?.drift ?? 0))) >= FIELD_ROWS / 2;
}

function createDragonFire() {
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

function createDragonState(hp = 220, alive = false) {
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

function createUnit() {
  return {
    tornado: createTornadoFlight(),
    alive: false,
    spectating: false,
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

function resetUnit(u) {
  u.alive = true;
  u.spectating = false;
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
    this.fieldSpectators = [];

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
    this.dragonSlayerBuff = { side: -1, timer: 0 };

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
      sniper: false,
      speedMult: 1.0,
      shooterSerial: 0,
      fromSpectator: false,
      laneOffset: 0,
      laneTarget: 0,
      laneSpeed: 0,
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
    this.crowdStonesEnabled = true;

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
    this.manualRoleOrders = [Array(ROLE_COUNT).fill(-1), Array(ROLE_COUNT).fill(-1)];
    this.autoRoleOrders = [Array(ROLE_COUNT).fill(Posture.Guard), Array(ROLE_COUNT).fill(Posture.Guard)];
    this.roleOrderTimer = 0;
    this.actionCooldowns = { volley: 0, fireRain: 0, gust: 0, tornado: 0 };
    this.difficulty = 'normal';
    this.sandboxConfig = null;
    this.populationBudget = [TEAM_SIZE * 4, TEAM_SIZE * 4];
    this.reservePopulation = [INITIAL_POOL, INITIAL_POOL];
    this.strategyPoints = [30.0, 30.0];
    this.fireWallTimer = [0.0, 0.0];
    this.fireWallTick = [0.0, 0.0];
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
    this.terrainShift = null;

    this.autoStrategy = [true, true];
    this.autoRecruit = [true, true];
    this.teamConfig = [TEAM_SIZE, TEAM_SIZE];
    this.arrowElementOverride = [-1, -1];
    this.magicElementOverride = [-1, -1];
    this._mageElementCounter = [0, 0];

    this.commanders = ['barton', null];
    this.autoRandomEnemyCommander = true;
    this.commanderState = [createCommanderState(), createCommanderState()];
    this.elementalTerrain = [-1, -1];
    this.groundZones = Array.from({ length: MAX_GROUND_ZONES }, createGroundZone);
    this.dragonFires = Array.from({ length: MAX_DRAGON_FIRES }, createDragonFire);

    this.animTick = 0;
    this.rng = 0x20040518 >>> 0;

    this.pendingRulesMode = DEFAULT_RULES_MODE;
    this.rulesMode = DEFAULT_RULES_MODE;
    this._reworkCfg = null;
    this._customReworkCfg = null;
    this.commanderSpecOverrides = null;
    this.experimentalFormationRoleOrders = false;
    this._prevReload = new WeakMap();
    this._mageSpawnCounter = [0, 0];
    this._shieldSpawnCounter = [0, 0];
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

  setCommander(side, commanderId) {
    if (side !== 0 && side !== 1) return false;
    if (commanderId === 'random') {
      if (side === 1) this.autoRandomEnemyCommander = true;
      const picked = pickRandomCommanderId(() => this._randUnit(), this.commanders[1 - side]);
      this.commanders[side] = picked;
      if (this.commanderState?.[side]) this.commanderState[side].id = picked;
      return true;
    }
    if (commanderId === null || commanderId === '') {
      if (side === 1) this.autoRandomEnemyCommander = false;
      this.commanders[side] = null;
      if (this.commanderState?.[side]) this.commanderState[side].id = null;
      return true;
    }
    if (!getCommanderById(commanderId) || commanderId === this.commanders[1 - side]) return false;
    if (side === 1) this.autoRandomEnemyCommander = false;
    this.commanders[side] = commanderId;
    if (this.commanderState?.[side]) this.commanderState[side].id = commanderId;
    return true;
  }

  getCommander(side) {
    if (side !== 0 && side !== 1) return null;
    return this.commanders[side] ?? null;
  }

  setCommanders(left, right) {
    if (!getCommanderById(left) || !getCommanderById(right) || left === right) return false;
    this.commanders = [left, right];
    this.commanderState[0].id = left;
    this.commanderState[1].id = right;
    return true;
  }

  getCommanderName(side) {
    return getCommanderById(this.getCommander(side))?.name || (side === 0 ? '左席统帅' : '右席统帅');
  }

  getRoundWinner() {
    if (this.state === RunState.RoundWin) return 0;
    if (this.state === RunState.GameOver) return 1;
    return null;
  }

  setAutoRandomEnemyCommander(enabled) {
    this.autoRandomEnemyCommander = Boolean(enabled);
  }

  getCommanderSkillStatus(side) {
    return getCommanderSkillStatus(this, side);
  }

  getCommanderHudState(side) {
    return getCommanderHudState(this, side);
  }

  castCommanderSkill(side) {
    return castCommanderSkill(this, side);
  }

  setRulesMode(mode, { applyImmediately = false } = {}) {
    this.pendingRulesMode = normalizeRulesMode(mode);
    if (applyImmediately && !this._customReworkCfg) {
      this.rulesMode = this.pendingRulesMode;
      this._applyRulesConfig(getProductionReworkConfig(this.rulesMode));
    }
    return this.pendingRulesMode;
  }

  setCustomReworkConfig(cfg) {
    this._customReworkCfg = cfg || null;
    this._applyRulesConfig(this._customReworkCfg);
  }

  getRulesMode() {
    return this.rulesMode;
  }

  getPendingRulesMode() {
    return this.pendingRulesMode;
  }

  _applyRulesConfig(cfg) {
    this._reworkCfg = cfg || null;
    this.commanderSpecOverrides = cfg?.commanderSpecOverrides || null;
    this.experimentalFormationRoleOrders = Boolean(cfg?.formationRoleOrders);
  }

  _cmdProfile(side) {
    if (!this._reworkCfg?.commanderProfiles) return null;
    const cid = this.commanders?.[side];
    return cid ? (this._reworkCfg.commanderProfiles[cid] || null) : null;
  }

  _cmdMod(side) {
    const prof = this._cmdProfile(side);
    if (prof) return prof;
    if (!this._reworkCfg?.commanderMods) return null;
    const cid = this.commanders?.[side];
    return cid ? (this._reworkCfg.commanderMods[cid] || null) : null;
  }

  _resolveReworkSubclasses(side) {
    const prof = this._cmdProfile(side);
    return {
      mageClass: prof?.mageClass || 'mixed',
      shieldClass: prof?.shieldClass || 'mixed',
    };
  }

  _applyTrollReworkHp(unit) {
    if (!this._reworkCfg || !unit || !unit.isTroll || unit._trollHpScaled) return;
    const side = unit.leftSide ? 0 : 1;
    const cm = this._cmdMod(side);
    const tHpMult = (this._reworkCfg.trollHpMult ?? 1) * (cm?.trollHpMult ?? 1);
    unit._shieldClass = '';
    if (tHpMult !== 1) {
      const scaled = Math.max(1, Math.round(unit.maxHp * tHpMult));
      unit.maxHp = scaled;
      unit.hp = scaled;
    }
    unit._trollHpScaled = true;
  }

  _roleCost(side, role) {
    return getCommanderRoleCost(this, side, role, POPULATION_COST[role]);
  }

  _trainingTime(side, role) {
    const base = getCommanderTrainingTime(this, side, role, TRAINING_TIME[role]);
    if (!this._reworkCfg) return base;
    const cm = this._cmdMod(side);
    const mult = cm?.trainTimeMult ?? 1;
    return Math.max(0.3, base * mult);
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
    this.roleOrderTimer = 0;
    if (order === 'auto') {
      this.postureTimer[side] = 0;
    } else {
      this._applyManualOrder(side);
    }
    return true;
  }

  setRoleOrder(side, role, order) {
    if ((side !== 0 && side !== 1) || !Number.isInteger(role) || role < 0 || role >= ROLE_COUNT ||
        (order !== -1 && !Object.values(Posture).includes(order))) return false;
    this.manualRoleOrders[side][role] = order;
    this.roleOrderTimer = 0;
    return true;
  }

  getRolePosture(side, role) {
    if (role === Role.Shield && this.commanderState[side].holdShieldTimer > 0) return Posture.Guard;
    const override = this.manualRoleOrders[side][role];
    if (override >= 0) return override;
    if (this.manualOrder[side] !== 'auto') return this.posture[side];
    return this.autoRoleOrders[side][role];
  }

  _unitPosture(unit) {
    const side = unit.leftSide ? 0 : 1;
    if (unit.garrisonSlot >= 0 || unit.gateGuardTimer > 0) return Posture.Guard;
    if (unit.isTroll) {
      const override = this.manualRoleOrders[side][Role.Shield];
      return override >= 0 ? override : Posture.Attack;
    }
    return this.getRolePosture(side, unit.role);
  }

  _isRallyingUnit(unit, side) {
    return unit.gateGuardTimer <= 0 && !(unit.role === Role.Shield && this.commanderState[side].holdShieldTimer > 0) &&
      this.rallying[side] && this.manualRoleOrders[side][unit.role] < 0;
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
      if (
        key === '_onEvent' ||
        key === '_reworkCfg' ||
        key === '_customReworkCfg' ||
        key === 'commanderSpecOverrides' ||
        key === 'experimentalFormationRoleOrders' ||
        key === '_prevReload' ||
        key === 'terrainShift'
      ) continue;
      state[key] = value;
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
        if (
          key === '_onEvent' ||
          key === '_reworkCfg' ||
          key === '_customReworkCfg' ||
          key === 'commanderSpecOverrides' ||
          key === 'experimentalFormationRoleOrders' ||
          key === '_prevReload' ||
          key === 'terrainShift' ||
          key === 'rulesMode' ||
          key === 'pendingRulesMode' ||
          key === '_mageSpawnCounter' ||
          key === '_shieldSpawnCounter' ||
          key === 'sandboxConfig' ||
          key === 'covers' ||
          key === 'commanders' ||
          key === 'autoRandomEnemyCommander' ||
          key === 'commanderState' ||
          key === 'groundZones' ||
          key === 'dragonFires'
        ) continue;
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
    next.roundGeneration = Math.max(this.roundGeneration, next.roundGeneration) + 1;
    next.terrainVersion = Math.max(this.terrainVersion, next.terrainVersion) + 1;
    next.highScore = Math.max(this.highScore, next.highScore);
    next.rulesMode = normalizeRulesMode(source.rulesMode);
    next.pendingRulesMode = normalizeRulesMode(source.pendingRulesMode ?? next.rulesMode);
    next._mageSpawnCounter = Array.isArray(source._mageSpawnCounter) && source._mageSpawnCounter.length === 2
      ? source._mageSpawnCounter.map((v) => Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0)
      : [0, 0];
    next._shieldSpawnCounter = Array.isArray(source._shieldSpawnCounter) && source._shieldSpawnCounter.length === 2
      ? source._shieldSpawnCounter.map((v) => Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0)
      : [0, 0];
    Object.assign(this, next);
    this.terrainShift = null;
    this._applyRulesConfig(getProductionReworkConfig(this.rulesMode));
    if (this.commanders[0] && this.commanders[0] === this.commanders[1]) {
      // A duplicate lineup from an older save needs a fresh round so role and castle bonuses are initialized together.
      const rematch = this.prepareRematch();
      this.startRound(rematch?.round ?? this.currentRound, rematch?.commanders ?? this.commanders);
    }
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
    const cost = this._roleCost(side, role);
    const free = this.populationBudget[side] - this._committedPopulation(side);
    const active = this._trainingCount(side);
    const maxSlots = getCommanderMaxTrainingSlots(this, side, role);
    const atLimit = totalCount >= limit;
    const fighting = !this.paused && this.state === RunState.Fighting && this.castleHp[side] > 0;
    const canStartNow =
      fighting &&
      !atLimit &&
      !isTraining &&
      active < maxSlots &&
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
      this.training[side][role].remaining = this._trainingTime(side, role);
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
      this.reservePopulation[side] + this._roleCost(side, role)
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
    if (this.commanders[side] === 'tesla') return MagicElement.Thunder;
    return a.magicElement ?? MagicElement.Fire;
  }

  _hasDebuff(u) {
    return u.freezeTimer > 0 || u.poisonTicks > 0 || u.burnTicks > 0 || u.slowTimer > 0 ||
      u.iceSlowTimer > 0 || u.attackSlowTimer > 0;
  }

  _cleanseUnit(u) {
    u.burnTicks = 0;
    u.burnTickTimer = 0.0;
    u.poisonTicks = 0;
    u.poisonTickTimer = 0.0;
    u.poisonStacks = 0;
    u.poisonDmg = 0;
    u.slowTimer = 0.0;
    u.iceSlowTimer = 0.0;
    u.attackSlowTimer = 0.0;
    u.absoluteZeroFreeze = false;
    if (u.freezeTimer > 0) {
      u.freezeTimer = 0.0;
      u.freezeImmuneTimer = Math.max(u.freezeImmuneTimer, 1.5);
    }
    u.healFlash = Math.max(u.healFlash, 0.45);
  }

  _applyIceHit(unit) {
    unit.iceSlowTimer = 3.0;
    if (unit.freezeTimer > 0 || unit.freezeImmuneTimer > 0) return;
    unit.freezeTimer = 3.0;
    unit.drawing = false;
    unit.chargeDistance = 0.0;
    unit.vx = 0.0;
    this._addPopup(unit.x, this._hitY(unit) - 16.0, '冻结');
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
    else if (strategyId === Strategy.SummonTroll && this.battleTime < 180.0) reason = "开局 3 分钟后才能召唤巨魔";
    else if (strategyId === Strategy.SummonTroll && !this._trollSlot(side)) reason = '没有空余出战位置';
    else if (strategyId === Strategy.Repair && this.castleHp[side] >= this.castleMaxHp[side]) reason = '城堡完好无损';
    else if (strategyId === Strategy.Repair && (side === 0 ? this.leftTeam : this.rightTeam).some((u) => u.alive && u.isCraftsman)) reason = '工匠已在场';
    else if (strategyId === Strategy.Repair && !this._trollSlot(side)) reason = '没有空余出战位置';
    else if (strategyId === Strategy.RainDance && this.weather === WeatherKind.Rain) reason = '已经在下雨了';
    else if (strategyId === Strategy.Ambush && !this._ambushSlots(side)) reason = '出战位置不足（需3个）';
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
    const baseWind = dir === 0 ? this.wind : Math.max(-1.0, Math.min(1.0, 0.35 * this.wind + dir * 0.9));
    return getEffectiveWind(this, baseWind);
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
    return unit.groundY + unit.laneOffset + unit.tornado.drift - getUnitBlastLift(unit) - unit.tornado.lift;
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
    this._showBanner(`${this.getCommanderName(side)}夺取空投 · ${reward.name}`, 2.4);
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
    this.terrainShift = null;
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
      // Increase the relief of generated profiles while keeping the flat sandbox level.
      let iy = Math.round(sandboxTerrain === 'flat' ? 242 : 218 + (h - 218) * 1.28);
      if (iy < 140) iy = 140;
      if (iy > 272) iy = 272;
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

  _smoothTerrain(arr = this.terrainY) {
    const maxSlope = 2;
    for (let x = 1; x < GAME_WIDTH; x++) {
      arr[x] = Math.max(arr[x], arr[x - 1] - maxSlope);
    }
    for (let x = GAME_WIDTH - 2; x >= 0; x--) {
      arr[x] = Math.max(arr[x], arr[x + 1] - maxSlope);
    }
  }

  _syncGroundHeights() {
    for (let i = 0; i < TEAM_SIZE; i++) {
      this.leftTeam[i].groundY = this._unitGroundY(this.leftTeam[i]);
      this.rightTeam[i].groundY = this._unitGroundY(this.rightTeam[i]);
    }
    if (this.leftCatapult) this.leftCatapult.groundY = this.terrainY[clampCol(this.leftCatapult.x)];
    if (this.rightCatapult) this.rightCatapult.groundY = this.terrainY[clampCol(this.rightCatapult.x)];
  }

  _buildEarthquakeTarget(fromY) {
    const out = new Int16Array(GAME_WIDTH);
    const numBumps = 4 + (this._nextRand() % 3);
    const bumps = [];
    let hasRise = false;
    let hasDip = false;
    for (let b = 0; b < numBumps; b++) {
      const cx = (b + 0.15 + this._randUnit() * 0.7) / numBumps;
      const sigma = 0.08 + this._randUnit() * 0.10;
      const curH = fromY[clampCol(cx * (GAME_WIDTH - 1))];
      let sign;
      if (curH < 185) sign = 1;
      else if (curH > 238) sign = -1;
      else sign = (this._nextRand() & 1) ? 1 : -1;
      if (sign < 0) hasRise = true;
      else hasDip = true;
      const amp = 32 + this._randUnit() * 34;
      bumps.push({ cx, sigma, sign, amp });
    }
    if (!hasRise) bumps[this._nextRand() % numBumps].sign = -1;
    else if (!hasDip) bumps[this._nextRand() % numBumps].sign = 1;

    const baseLevel = 208 + (this._randUnit() - 0.5) * 28;
    const waveFreq = 2.5 + this._randUnit() * 3.5;
    const wavePhase = this._randUnit() * Math.PI * 2;
    const waveAmp = 10 + this._randUnit() * 14;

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
      return clampPad(curY + dir * (10 + Math.round(this._randUnit() * 8)));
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
    this._smoothTerrain(out);
    out.fill(out[pad], 0, pad);
    out.fill(out[GAME_WIDTH - 1 - pad], GAME_WIDTH - pad);
    return out;
  }

  _startEarthquakeWave(isStart = false) {
    const from = Int16Array.from(this.terrainY);
    const to = this._buildEarthquakeTarget(from);
    this.terrainShift = {
      from,
      to,
      t: 0.0,
      dur: 1.6 + this._randUnit() * 0.9,
    };
    this.shakeFrames = Math.max(this.shakeFrames, isStart ? 7 : 4);
    this._emit('earthquake', { phase: isStart ? 'start' : 'wave' });
  }

  _stopEarthquake() {
    if (!this.terrainShift) return;
    this.terrainShift = null;
    this.terrainBaseline.set(this.terrainY);
    this._syncGroundHeights();
    this.terrainVersion++;
    this._emit('earthquake', { phase: 'end' });
  }

  _updateTerrainShift(dt) {
    if (this.weather !== WeatherKind.Earthquake) {
      if (this.terrainShift) this._stopEarthquake();
      return;
    }
    if (this.state !== RunState.Fighting) return;
    if (!this.terrainShift) this._startEarthquakeWave(true);
    const q = this.terrainShift;
    q.t = Math.min(q.dur, q.t + dt);
    const u = q.t / q.dur;
    const k = u * u * (3 - 2 * u);
    const from = q.from;
    const to = q.to;
    let changed = false;
    for (let x = 0; x < GAME_WIDTH; x++) {
      const nextY = Math.round(from[x] + (to[x] - from[x]) * k);
      if (nextY !== this.terrainY[x]) {
        this.terrainY[x] = nextY;
        this.terrainBaseline[x] = nextY;
        changed = true;
      } else if (this.terrainBaseline[x] !== nextY) {
        this.terrainBaseline[x] = nextY;
      }
    }
    if (changed) {
      this._syncGroundHeights();
      this.terrainVersion++;
    }
    if ((this.animTick % 12) === 0) {
      this.shakeFrames = Math.max(this.shakeFrames, 2);
    }
    if (q.t >= q.dur) {
      this.terrainY.set(to);
      this.terrainBaseline.set(to);
      this._syncGroundHeights();
      this.terrainVersion++;
      this._startEarthquakeWave(false);
    }
  }

  prepareRematch() {
    if (this.state === RunState.Fighting) return null;
    const winner = this.getRoundWinner();
    const commanders = this.commanders.slice();
    if (winner !== null) commanders[1 - winner] = pickRandomCommanderId(() => this._randUnit(), ...commanders);
    return { round: this.currentRound + 1, winner, previous: this.commanders.slice(), commanders };
  }

  _forestSignRandom() {
    return Math.random();
  }

  startRound(roundNum, commanders = null) {
    if (this._customReworkCfg) {
      this._applyRulesConfig(this._customReworkCfg);
    } else {
      this.rulesMode = this.pendingRulesMode;
      this._applyRulesConfig(getProductionReworkConfig(this.rulesMode));
    }
    this._mageSpawnCounter = [0, 0];
    this._shieldSpawnCounter = [0, 0];
    this.currentRound = roundNum;
    this.roundGeneration++;
    this.fieldSpectators = [];
    this.roundStats = createRoundStats();
    this.airdrop = createAirdrop();
    this.forestSign = createForestSign();
    if (this._forestSignRandom() < 0.32) {
      this.forestSign.dropAt = 14 + this._forestSignRandom() * 19;
      this.forestSign.x += (this._forestSignRandom() < 0.5 ? -1 : 1) * 36;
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
    this.terrainShift = null;

    this._generateTerrain(roundNum);
    this.wind = this._randUnit() * 2.0 - 1.0;
    this.windTarget = this.wind;
    this.windDriftTimer = 20.0 + this._randUnit() * 5.0;

    if (commanders) {
      this.commanders = commanders.slice();
    } else if (this.autoRandomEnemyCommander) {
      this.commanders[1] = pickRandomCommanderId(() => this._randUnit(), this.commanders[0]);
    }
    if (this.commanders[0] && this.commanders[0] === this.commanders[1]) {
      this.commanders[1] = pickRandomCommanderId(() => this._randUnit(), this.commanders[0]);
    }
    this.commanderState[0].id = this.commanders[0];
    this.commanderState[1].id = this.commanders[1];
    this.elementalTerrain = this.commanders.map(id => getCommanderById(id)?.startingTerrain ?? -1);

    this._deployTeam(this.leftTeam, this.teamConfig[0], true);
    this._deployTeam(this.rightTeam, this.teamConfig[1], false);
    initRoundCommanders(this);
    for (let side = 0; side < 2; side++) {
      this.rallyThreshold[side] = Math.min(
        this.teamConfig[side],
        BASE_RALLY_THRESHOLD[this.formation[side]] + (this._nextRand() % 2)
      );
    }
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
      this.fireWallTimer[side] = 0.0;
      this.strategyLastUsed[side].fill(-100.0);
    }

    this.covers = [
      { x: 75, hp: 90, maxHp: 90, leftSide: true },
      { x: 110, hp: 90, maxHp: 90, leftSide: true },
      { x: 290, hp: 90, maxHp: 90, leftSide: false },
      { x: 325, hp: 90, maxHp: 90, leftSide: false },
    ];
    for (let side = 0; side < 2; side++) {
      if (this.elementalTerrain[side] === MagicElement.Earth) {
        this.covers.push({ x: ELEMENTAL_TERRAIN_CENTERS[side], hp: 120, maxHp: 120,
          leftSide: side === 0, isEarthWall: true, ttl: -1, riseTimer: 0 });
      }
    }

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
    this.terrainShift = null;
    this.lightningCooldown = 2.6 + this._randUnit() * 2.2;
    this.lightningTimer = 0.0;
    this.meteorCooldown = 1.0 + this._randUnit() * 0.9;
    this.tornadoCooldown = 1.4 + this._randUnit() * 1.2;
    for (let i = 0; i < MAX_METEORS; i++) this.meteors[i].active = false;
    for (let i = 0; i < MAX_TORNADOES; i++) this.tornadoes[i].active = false;

    this.dragonSlayerBuff = { side: -1, timer: 0 };
    const bossMode = this.sandboxConfig?.boss || 'auto';
    if (bossMode === 'on' || (bossMode === 'auto' && roundNum % 3 === 0)) {
      const hp = 6000; // boss 血量 6000
      this.dragon = createDragonState(hp, true);
    } else this.dragon = createDragonState();
    for (const z of this.dragonFires) {
      z.active = false;
      z.timer = 0;
    }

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
    const side = team === this.leftTeam ? 0 : 1;
    let used = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && !team[i].isTroll && !team[i].isAmbush) used += this._roleCost(side, team[i].role);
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
    let base;
    if (a.isTroll) {
      base = 28.0;
    } else {
      const formRangeMult = getFormationCombatModifiers(this, a).rangeMult;
      if (a.role !== Role.Bow) {
        base = BASE_RANGE[a.role] * getAttackRangeMult(this, a, direction) * formRangeMult;
      } else {
        let range = a.garrisonSlot >= 0 ? WALL_ARCHER_RANGE : BASE_RANGE[a.role];
        if (a.garrisonSlot < 0 && a.groundY < 225.0) range *= 1.1;
        const tailwind = this.getBattleWind() * direction;
        if (tailwind > 0.1) range *= 1.2;
        else if (tailwind < -0.1) range *= 0.85;
        if (this.isStrategyActive(a.leftSide ? 0 : 1, Strategy.StrongBow)) range *= 1.25;
        base = range * getAttackRangeMult(this, a, direction) * formRangeMult;
      }
    }
    if (this._reworkCfg && (a._bRangeBuffTimer || 0) > 0) {
      base *= this._reworkCfg.priest.rangeMult;
    }
    return base;
  }

  _terrainMoveSpeed(a, direction) {
    const x = clampCol(a.x);
    const ahead = clampCol(x + direction * 2);
    const slope = this.terrainY[ahead] - this.terrainY[x];
    const speed = (a.isTroll ? 26.0 : MOVE_SPEED[a.role]) * this._moveMultiplier(a);
    let base = speed * (slope < 0 ? 0.75 : slope > 0 ? 1.25 : 1.0) / ROAD_STRETCH;
    if (this._reworkCfg && (a._bMoveBuffTimer || 0) > 0) {
      base *= this._reworkCfg.priest.moveSpdMult;
    }
    return base;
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
      else if (roll < 0.52) a.arrowElement = ArrowKind.Fire;
      else if (roll < 0.66) a.arrowElement = ArrowKind.Ice;
      else if (roll < 0.80) a.arrowElement = ArrowKind.Poison;
      else if (roll < 0.90) a.arrowElement = ArrowKind.Thunder;
      else if (roll < 0.95) a.arrowElement = ArrowKind.Earth;
      else a.arrowElement = ArrowKind.Wind;
    } else if (role === Role.Mage) {
      a.magicElement = this._mageElementCounter[side]++ % MAGIC_ELEMENT_COUNT;
    }
    onUnitInitialized(this, a);
    if (this._reworkCfg) {
      if (role === Role.Priest) {
        a._mageClass = 'priest';
        a.protectionCooldown = 999;
        a.wallCooldown = 999;
        a.atkBuffCooldown = 999;
      } else if (role === Role.Warlock) {
        a._mageClass = 'warlock';
        a.healCooldown = 999;
        a.cleanseCooldown = 999;
        a.protectionCooldown = 999;
        a.wallCooldown = 999;
        a.atkBuffCooldown = 999;
      } else if (role === Role.Infantry) {
        a._shieldClass = 'infantry';
      } else if (role === Role.Shield) {
        a._shieldClass = 'shield';
      }
      if (this._reworkCfg.disableShield) {
        a.protectionHp = 0;
        a.protectionTimer = 0;
        a.protectionCooldown = 999;
      }
      this._prevReload.set(a, a.reloadTimer || 0);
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
    this.autoRoleOrders[side].fill(Posture.Guard);
    this.roleOrderTimer = 0;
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
      if (this.training[side][role].active) used += this._roleCost(side, role);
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
        this.reservePopulation[side] + POOL_REGEN_RATE * getCommanderPopRegenMult(this, side) * dt
      );
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      const enemy = side === 0 ? this.rightTeam : this.leftTeam;
      let slot = null;
      const allyCount = Array(ROLE_COUNT).fill(0);
      const enemyCount = Array(ROLE_COUNT).fill(0);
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
      const weights = getCommanderRoleWeights(this, side, DOCTRINE_WEIGHTS[style].slice()).slice();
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
      const maxSlotsCap = Math.max(
        MAX_SIMULTANEOUS_TRAINING,
        getCommanderMaxTrainingSlots(this, side, Role.Shield)
      );

      if (!this.autoRecruit[side]) {
        while (active < maxSlotsCap && free >= 4 && this.reservePopulation[side] >= 4.0) {
          let role = -1;
          let index = -1;
          for (let i = 0; i < this.recruitCount[side]; i++) {
            const candidate = this.recruitQueue[side][i];
            const cost = this._roleCost(side, candidate);
            if (
              active < getCommanderMaxTrainingSlots(this, side, candidate) &&
              !this.training[side][candidate].active &&
              cost <= free &&
              cost <= this.reservePopulation[side] &&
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
          const cost = this._roleCost(side, role);
          this.reservePopulation[side] -= cost;
          free -= cost;
          active++;
          allyCount[role]++;
          this.training[side][role].active = true;
          this.training[side][role].remaining = this._trainingTime(side, role);
        }
        continue;
      }

      const chooseRole = (capacity, pool, counts, idleOnly) => {
        const eligible = Array(ROLE_COUNT).fill(0);
        let total = 0;
        for (let role = 0; role < ROLE_COUNT; role++) {
          const cost = this._roleCost(side, role);
          if (
            (idleOnly && (this.training[side][role].active || active >= getCommanderMaxTrainingSlots(this, side, role))) ||
            cost > capacity ||
            cost > pool ||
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
          const cost = this._roleCost(side, role);
          capacity -= cost;
          pool -= cost;
        }
        this.queueReplanTimer[side] = 1.0;
      };

      if (this.queueReplanTimer[side] <= 0.0 || this.recruitCount[side] === 0) planQueue();

      while (active < maxSlotsCap && free >= 4 && this.reservePopulation[side] >= 4.0) {
        let role = -1;
        let index = -1;
        for (let i = 0; i < this.recruitCount[side]; i++) {
          const candidate = this.recruitQueue[side][i];
          const cost = this._roleCost(side, candidate);
          if (
            active < getCommanderMaxTrainingSlots(this, side, candidate) &&
            !this.training[side][candidate].active &&
            cost <= free &&
            cost <= this.reservePopulation[side] &&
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
        const cost = this._roleCost(side, role);
        this.reservePopulation[side] -= cost;
        free -= cost;
        active++;
        allyCount[role]++;
        this.training[side][role].active = true;
        this.training[side][role].remaining = this._trainingTime(side, role);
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

      if (this.commanders[side]) {
        const prevPosture = this.posture[side];
        const prevRallying = this.rallying[side];
        const macro = evaluateCommanderMacroAI(this, side, dt);
        if (!anyMobile) {
          this.rallying[side] = true;
          this.posture[side] = Posture.Guard;
          this.postureTimer[side] = 0.0;
        } else {
          this.posture[side] = macro.order;
          this.rallying[side] = macro.order === Posture.Guard;
          this.postureTimer[side] = 0.0;
        }
        if (this.posture[side] !== prevPosture || this.rallying[side] !== prevRallying) {
          this._updateRoleOrders(side);
        }
        this.shieldPreviouslyPresent[side] = shield;
        this.enemyPreviouslyDiving[side] = diving;
        continue;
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

    this.roleOrderTimer -= dt;
    if (this.roleOrderTimer <= 0) {
      this.roleOrderTimer = 0.75;
      this._updateRoleOrders(0);
      this._updateRoleOrders(1);
    }
  }

  _updateRoleOrders(side) {
    const orders = this.autoRoleOrders[side];
    orders.fill(this.posture[side]);
    if (this.manualOrder[side] !== 'auto' || this.battleTime >= FEVER_TIME + 60) return;

    const team = side === 0 ? this.leftTeam : this.rightTeam;
    const enemies = side === 0 ? this.rightTeam : this.leftTeam;
    const direction = side === 0 ? 1 : -1;
    const gate = this.getCastleX(side === 0) * direction;
    const front = Array(ROLE_COUNT).fill(-Infinity);
    const count = Array(ROLE_COUNT).fill(0);
    const wounded = Array(ROLE_COUNT).fill(0);
    let enemyFront = Infinity;
    let enemyAir = false;
    let marked = false;
    let trollFront = -Infinity;
    const formationOrders = this.experimentalFormationRoleOrders && this.battleTime < FEVER_TIME;

    for (const unit of enemies) {
      if (!unit.alive || unit.garrisonSlot >= 0) continue;
      if (unit.role === Role.DragonRider) enemyAir = true;
      else enemyFront = Math.min(enemyFront, unit.x * direction);
      if (formationOrders && unit.markKind === MARK_KIND.HuoquBreak && unit.markTimer > 0) marked = true;
    }
    for (const unit of team) {
      if (!unit.alive || unit.garrisonSlot >= 0 || unit.gateGuardTimer > 0) continue;
      if (unit.isTroll) {
        if (formationOrders) trollFront = Math.max(trollFront, unit.x * direction);
        continue;
      }
      front[unit.role] = Math.max(front[unit.role], unit.x * direction);
      count[unit.role]++;
      if (unit.hp < unit.maxHp * 0.4) wounded[unit.role]++;
    }

    // Before the rally ends, only the screen and interceptors respond immediately to threats.
    if (enemyFront - gate < 82) {
      orders[Role.Shield] = Posture.Attack;
      orders[Role.Infantry] = Posture.Attack;
      orders[Role.Cavalry] = Posture.Attack;
    }
    if (enemyAir) orders[Role.DragonRider] = Posture.Attack;
    if (this.rallying[side]) return;

    if (this.posture[side] === Posture.Retreat) {
      orders[Role.Shield] = Posture.Guard;
      orders[Role.Infantry] = Posture.Guard;
      orders[Role.Cavalry] = Posture.Guard;
    }
    const shieldFront = front[Role.Shield];
    const covered = (role) => shieldFront >= front[role] + 8 && shieldFront <= front[role] + 65;
    for (const role of [Role.Bow, Role.Mage, Role.Priest]) {
      if (!count[role]) continue;
      const distance = enemyFront - front[role];
      if (!covered(role) && (Math.abs(distance) < 34 || (Math.abs(distance) < 62 && wounded[role] * 2 > count[role]))) {
        orders[role] = Posture.Retreat;
      }
      else if (this.posture[side] === Posture.Attack && covered(role) && distance >= 0 && distance <= BASE_RANGE[role] * 0.8) {
        orders[role] = Posture.Guard;
      }
    }

    const commander = this.getCommander(side);
    const st = this.commanderState[side];
    const cavDistance = enemyFront - front[Role.Cavalry];
    if (st.redHornTimer > 0 || st.blitzTimer > 0 || st.huoquWindowTimer > 0 || st.bloodRageTimer > 0) {
      orders[Role.Cavalry] = Posture.Attack;
    } else if (cavDistance > 16 && cavDistance < 85 && wounded[Role.Cavalry] * 2 > count[Role.Cavalry]) {
      orders[Role.Cavalry] = Posture.Retreat;
    } else if (commander === 'temur' && this.getBattleWind() * direction < -0.15 && cavDistance > 25 && cavDistance < 80) {
      orders[Role.Cavalry] = Posture.Guard;
    } else if (commander === 'huoqu' && count[Role.Bow] && front[Role.Cavalry] - front[Role.Bow] > 65 && cavDistance > 24 && cavDistance < 90) {
      orders[Role.Cavalry] = Posture.Guard;
    }
    if (st.dormant && enemyFront - gate > 82) orders[Role.Shield] = Posture.Guard;
    if (st.holdShieldTimer > 0) orders[Role.Shield] = Posture.Guard;
    if (!enemyAir && Math.abs(enemyFront - front[Role.DragonRider]) < 75 &&
        wounded[Role.DragonRider] * 2 > count[Role.DragonRider]) orders[Role.DragonRider] = Posture.Retreat;
    if (formationOrders && Number.isFinite(enemyFront) && enemyFront - gate >= 82) {
      applyCommanderFormationRoleOrders(commander, { orders, front, count, wounded, enemyFront, st, trollFront, marked });
    }
  }

  _unitRallyTargetX(a, side) {
    if (this.manualOrder[side] === 'auto' && this.commanders[side]) {
      const st = this.commanderState[side];
      if (st && typeof st.aiRallyX === 'number' && Number.isFinite(st.aiRallyX)) {
        const dir = side === 0 ? 1 : -1;
        const offset = RALLY_X[a.role] - 70.0;
        return Math.max(44.0, Math.min(GAME_WIDTH - 44.0, st.aiRallyX + dir * offset));
      }
    }
    return a.targetX;
  }

  _updateRallyPosition(a, isLeft, dt, retreat) {
    if (a.garrisonSlot >= 0) return;
    const side = isLeft ? 0 : 1;
    const target = retreat ? (isLeft ? 57.0 : 343.0) : this._unitRallyTargetX(a, side);
    const distance = target - a.x;
    const oldX = a.x;
    if (Math.abs(distance) > 1.0) {
      const direction = distance > 0.0 ? 1 : -1;
      const speed = this._terrainMoveSpeed(a, direction) * (retreat ? 1.15 : 1.0);
      this._moveGroundUnit(a, a.x + direction * Math.min(Math.abs(distance), speed * dt));
      a.facing = direction;
    }
    a.vx = (a.x - oldX) / Math.max(0.001, dt);
    a.groundY = this._unitGroundY(a);
    a.walkPhase += Math.abs(a.vx) * dt * 0.42;
    if (retreat) {
      a.drawing = false;
      a.chargeDistance = 0;
    }
  }

  _earthWallBetween(fromX, toX, clearance = 0) {
    const distance = Math.abs(toX - fromX);
    if (distance === 0) return null;
    const direction = Math.sign(toX - fromX);
    let nearest = null;
    let nearestDistance = distance + EARTH_WALL_HALF_WIDTH + clearance;
    for (const wall of this.covers) {
      if (!wall.isEarthWall || wall.hp <= 0) continue;
      const offset = (wall.x - fromX) * direction;
      // A wall that rose around a unit lets it step out on its own side.
      if (offset > 0 && offset <= nearestDistance) {
        nearest = wall;
        nearestDistance = offset;
      }
    }
    return nearest;
  }

  _moveGroundUnit(unit, toX) {
    const clearance = unit.isTroll ? 6 : unit.role === Role.Cavalry ? 4 : 3;
    const wall = this._earthWallBetween(unit.x, toX, clearance);
    if (!wall) {
      unit.x = toX;
      return null;
    }
    const direction = Math.sign(toX - unit.x);
    const stopX = wall.x - direction * (EARTH_WALL_HALF_WIDTH + clearance);
    unit.x = direction > 0 ? Math.max(unit.x, stopX) : Math.min(unit.x, stopX);
    if (unit.chargeDistance >= 32) this._addPopup(unit.x, this._hitY(unit) - 14, '冲锋受阻');
    unit.chargeDistance = 0;
    return wall;
  }

  _attackEarthWall(unit, wall) {
    if (unit.reloadTimer > 0) return;
    const damage = this._unitAttackDamage(unit, unit.isTroll ? 18 : BASE_DAMAGE[unit.role]);
    const y = this.terrainY[clampCol(wall.x)] - 12;
    this._damageObject(wall, damage, wall.leftSide === unit.leftSide ? null : unit.leftSide ? 0 : 1, wall.x, y);
    unit.effectX = wall.x;
    unit.effectY = y;
    unit.attackFlash = 0.24;
    unit.reloadTimer = ATTACK_INTERVAL[unit.role];
    this._emit('element_impact', { element: MagicElement.Earth, x: wall.x, y, laneOffset: unit.laneOffset });
    if (wall.hp === 0) this._addPopup(wall.x, y - 15, '土墙崩塌！');
  }

  _scaledDamage(base) {
    const stages = this.battleTime >= FEVER_TIME ? Math.floor((this.battleTime - FEVER_TIME) / 15.0) : 0;
    return Math.max(1, Math.floor((base * (5 + stages) + 2) / 5));
  }

  _addStrategyPoints(side, points) {
    this.strategyPoints[side] = Math.min(100.0, this.strategyPoints[side] + points);
  }

  _activateStrategy(side, strategy, isCopied = false) {
    const index = strategy;
    if (!this.getStrategyStatus(side, index).canCast) return false;
    if (strategy === Strategy.SummonTroll && !this._summonTroll(side)) return false;
    if (strategy === Strategy.Repair && !this._summonCraftsman(side)) return false;
    if (strategy === Strategy.Ambush && !this._summonAmbush(side)) return false;

    if (strategy === Strategy.RainDance) this._castRainDance(side);
    if (strategy === Strategy.FireWall) {
      this.fireWallTimer[side] = STRATEGY_DURATION[index];
      this.fireWallTick[side] = 0.0;
    }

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
          const cap = Math.round(50 * getShieldValueMult(this, team[i]));
          team[i].protectionHp = Math.min(cap, Math.round(team[i].protectionHp * 2));
          if (!team[i].shieldSource) team[i].shieldSource = SHIELD_SOURCE.Mage;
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
    onStrategyCast(this, side, strategy, isCopied);
    return true;
  }

  _attackRate(a, againstCastle = false) {
    const side = a.leftSide ? 0 : 1;
    let rate = 1.0;
    if (this._dragonSlayerActive(side)) rate *= 1.10;
    if (a.role === Role.Bow && this.isStrategyActive(side, Strategy.StrongBow)) rate *= 1.3;
    if (a.garrisonSlot >= 0) {
      rate *= 1 + (this.castleLevel[side] - 1) * 0.12;
      if (this.isStrategyActive(side, Strategy.Fortify)) rate *= 1.25;
    }
    if (this.commanderState[side].bloodRageTimer <= 0) {
      if (a.slowTimer > 0.0) rate *= 0.7;
      if (a.attackSlowTimer > 0.0) rate *= 0.65;
    }
    if (this.weather === WeatherKind.Snow) rate *= SNOW_ATTACK_RATE_MULT;
    rate *= getAttackRateMult(this, a, againstCastle);
    rate *= getFormationCombatModifiers(this, a).attackRateMult;
    return rate;
  }

  _moveMultiplier(a) {
    const side = a.leftSide ? 0 : 1;
    let rate = this.isStrategyActive(side, Strategy.AllAttack) ? 1.2 : 1.0;
    if (a.role === Role.Cavalry && this.isStrategyActive(side, Strategy.IronCavalry)) rate *= 1.4;
    if (a.role === Role.DragonRider && this.isStrategyActive(side, Strategy.AirControl)) rate *= 1.3;
    const slowImmune = this.commanderState?.[side]?.id === 'ares' && this.commanderState[side].bloodRageTimer > 0;
    if ((a.slowTimer > 0.0 || a.iceSlowTimer > 0.0) && !slowImmune) rate *= 0.5;
    const enemySide = 1 - side;
    if (!slowImmune && a.role !== Role.DragonRider && a.garrisonSlot < 0 && !a.tornado.lift &&
        this.elementalTerrain[enemySide] === MagicElement.Ice &&
        Math.abs(a.x - ELEMENTAL_TERRAIN_CENTERS[enemySide]) <= ELEMENTAL_TERRAIN_RADIUS) rate *= 0.65;
    rate *= getMoveSpeedMult(this, a);
    rate *= getFormationCombatModifiers(this, a).moveSpeedMult;
    return rate;
  }

  _unitAttackDamage(a, base, charge = false, target = null, opts = {}) {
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
    if (this._dragonSlayerActive(a.leftSide ? 0 : 1)) multiplier *= 1.15;
    multiplier *= getDamageOutgoingMult(this, a, target, { charge, ...opts });
    const formMod = getFormationCombatModifiers(this, a);
    multiplier *= formMod.outgoingDmgMult;
    const isRanged = Boolean(opts.arrow || a.role === Role.Bow || a.role === Role.Mage || a.role === Role.Priest);
    const isMelee = !isRanged && (a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry);
    if (isRanged) multiplier *= formMod.rangedDmgMult;
    if (isMelee) multiplier *= formMod.meleeDmgMult;
    if (charge) multiplier *= formMod.chargeDmgMult;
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
    const trollHp = this._unitMaxHp(450, side);
    slot.hp = trollHp;
    slot.maxHp = trollHp;
    slot.laneOffset = 0;
    slot.deployDust = 0.85;
    slot.reloadTimer = 0.4;
    slot.trollRockCooldown = 0.8;
    slot.trollGrabCooldown = 1.2;
    slot.trollRegenTimer = 1.0;
    this._applyTrollReworkHp(slot);
    this._addPopup(slot.x, slot.groundY - 40.0, '巨魔降临');
    return true;
  }

  _summonCraftsman(side) {
    const isLeft = side === 0;
    const slot = this._trollSlot(side);
    if (!slot) return false;
    const spawnX = this.getCastleX(isLeft) + (isLeft ? 14.0 : -14.0);
    this._initializeUnit(slot, Role.Infantry, isLeft, spawnX);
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
    this._addPopup(slot.x, slot.groundY - 34.0, '工匠出动');
    this._addParticles(slot.x, slot.groundY - 8.0, 6);
    return true;
  }

  // 祈雨：切换为雨天并浇灭全场灼烧
  _castRainDance(side) {
    this.cycleWeather(WeatherKind.Rain);
    for (const team of [this.leftTeam, this.rightTeam]) {
      for (let i = 0; i < TEAM_SIZE; i++) {
        team[i].burnTicks = 0;
        team[i].burnTickTimer = 0.0;
      }
    }
    for (const z of this.dragonFires) {
      if (z.active && (z.element || 'fire') === 'fire') z.timer = Math.min(z.timer, 0.35);
    }
    const cx = this.getCastleX(side === 0);
    this._addPopup(cx, this.terrainY[clampCol(cx)] - 60.0, '祈雨');
    this._emit('rain', {});
  }

  // 火墙：中场区域，每 0.5s 对敌地面单位造成伤害并灼烧
  _updateFireWall(side, dt) {
    if (this.fireWallTimer[side] <= 0.0) return;
    this.fireWallTimer[side] = Math.max(0.0, this.fireWallTimer[side] - dt);
    this.fireWallTick[side] -= dt;
    if (this.fireWallTick[side] > 0.0) return;
    this.fireWallTick[side] = 0.5;
    const enemy = side === 0 ? this.rightTeam : this.leftTeam;
    const cx = GAME_WIDTH / 2;
    let hit = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const e = enemy[i];
      if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider || Math.abs(e.x - cx) > FIRE_WALL_RADIUS) continue;
      this._damageUnit(e, FIRE_WALL_TICK_DAMAGE, side === 0, true, false, false, true, null);
      if (e.alive) {
        if (e.burnTicks === 0) e.burnTickTimer = 1.0;
        e.burnTicks = Math.max(e.burnTicks, 2);
      }
      hit++;
    }
    const y = this.terrainY[clampCol(cx)] - 4.0;
    this._emit('commander_skill', { side, commanderId: 'strategy', skillName: '火墙', x: cx, y, radius: FIRE_WALL_RADIUS, kind: 'fire_wall' });
    if (hit > 0) this._addPopup(cx, y - 18.0, '灼烧');
  }

  _ambushSlots(side) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    const slots = [];
    for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE && slots.length < 3; i++) {
      if (!team[i].alive) slots.push(team[i]);
    }
    return slots.length === 3 ? slots : null;
  }

  // 伏兵：敌方阵后杀出 3 名不占人口的轻骑，15 秒后撤离
  _summonAmbush(side) {
    const isLeft = side === 0;
    const slots = this._ambushSlots(side);
    if (!slots) return false;
    const spawnX = isLeft ? 262.0 : GAME_WIDTH - 262.0;
    const lanes = [-14.0, 0.0, 14.0];
    for (let k = 0; k < 3; k++) {
      const slot = slots[k];
      this._initializeUnit(slot, Role.Cavalry, isLeft, spawnX);
      slot.isAmbush = true;
      slot.ambushTimer = 15.0;
      slot.laneOffset = lanes[k];
      slot.deployDust = 0.7;
      slot.reloadTimer = 0.3 + 0.1 * k;
      slot.chargeCooldown = 0.0;
    }
    this._addPopup(spawnX, this.terrainY[clampCol(spawnX)] - 14.0, '伏兵杀出！');
    this._emit('charge_shout', { side, mass: true, x: spawnX });
    return true;
  }

  _updateCraftsman(a, isLeft, dt) {
    a.drawing = false;
    a.chargeDistance = 0.0;
    const side = isLeft ? 0 : 1;
    const standX = this.getCastleX(isLeft) + (isLeft ? 10.0 : -10.0);
    a.facing = isLeft ? 1 : -1;
    a.repairPopupCd = Math.max(0.0, a.repairPopupCd - dt);
    if (a.repairInterrupt > 0.0) {
      a.repairInterrupt = Math.max(0.0, a.repairInterrupt - dt);
      return;
    }
    if (Math.abs(a.x - standX) > 2.0) {
      const dir = Math.sign(standX - a.x) || 1.0;
      this._moveGroundUnit(a, a.x + dir * 22.0 * dt);
      a.groundY = this._unitGroundY(a);
      return;
    }
    if (this.castleHp[side] >= this.castleMaxHp[side] || a.repairDone >= 80.0) {
      this._loseUnit(a, false);
      this._addPopup(a.x, this._hitY(a) - 14.0, '完工');
      return;
    }
    const heal = Math.min(
      4.0 * dt,
      this.castleMaxHp[side] - this.castleHp[side],
      80.0 - a.repairDone
    );
    if (heal <= 0.0) return;
    this.castleHp[side] = Math.min(this.castleMaxHp[side], this.castleHp[side] + heal);
    a.repairDone += heal;
    a.attackFlash = 0.22;
    if (a.repairPopupCd <= 0.0) {
      a.repairPopupCd = 1.0;
      this._addPopup(a.x, this._hitY(a) - 16.0, '+4');
      this._addParticles(a.x + (isLeft ? 6 : -6), a.groundY - 14.0, 3);
    }
  }

  _launchUnitToCastle(victim, fromLeft, highArc = false) {
    if (victim.thrownToCastle || victim.garrisonSlot >= 0 || victim.tornado.lift > 0) return;
    if (this._tryThrowToStands(victim, true)) return;
    const castleX = fromLeft ? 355.0 : 45.0;
    const dist = Math.abs(castleX - victim.x);
    const distMult = getTrollThrowDistanceMult(this, fromLeft);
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

  _shieldRecoil(a) {
    const base = a.isTroll
      ? 0.25
      : a.role === Role.Shield && this.isStrategyActive(a.leftSide ? 0 : 1, Strategy.IronWall)
        ? 0.4
        : 1.0;
    const kbResist = getFormationCombatModifiers(this, a).kbResist;
    const infMult = this._reworkCfg && (a.role === Role.Infantry || a._shieldClass === 'infantry') ? (this._reworkCfg.infantry?.recoilMult ?? 1) : 1;
    return base * getShieldRecoilMult(this, a) * Math.max(0.1, 1.0 - kbResist) * infMult;
  }

  _bracesCharge(_target, _attacker) {
    return false;
  }

  _trollRegenAmount(_unit) {
    return 14;
  }

  _shieldElementalArrowTicks(_target, _ticks) {
    return 0;
  }

  _breathRadius(a) {
    return (
      DRAGON_BREATH_RADIUS *
      (this.isStrategyActive(a.leftSide ? 0 : 1, Strategy.DragonRage) ? 1.2 : 1.0) *
      getBreathRadiusMult(this, a)
    );
  }

  _releaseArrowRain(side) {
    const team = side === 0 ? this.leftTeam : this.rightTeam;
    const enemy = side === 0 ? this.rightTeam : this.leftTeam;
    let shooters = 0;
    for (let i = 0; i < TEAM_SIZE && shooters < 4; i++) {
      const a = team[i];
      if (!a.alive || a.role !== Role.Bow || this._unitPosture(a) === Posture.Retreat) {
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
      const damage = Math.max(1, Math.round(this._unitAttackDamage(a, base, false, target, { arrow: true }) * innateFireBonus));
      const ar1 = this._spawnArrow(side === 0, kind, x, y, vx - 5.0, vy - 3.0, false, damage);
      if (ar1) ar1.shooterSerial = a.spawnSerial;
      const ar2 = this._spawnArrow(side === 0, kind, x, y, vx + 5.0, vy + 3.0, false, damage);
      if (ar2) ar2.shooterSerial = a.spawnSerial;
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

    for (let i = 0; i < TEAM_SIZE; i++) {
      const target = enemy[i];
      if (!target.alive || target.garrisonSlot >= 0 || target.role === Role.DragonRider) continue;
      let inRange = false;
      for (let j = 0; j < TEAM_SIZE; j++) {
        if (team[j].alive && team[j].role === Role.Mage && this._unitPosture(team[j]) !== Posture.Retreat &&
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

  _releaseThunder(side) {
    const { target } = this._thunderTarget(side);
    if (!target) return;
    const x = target.x;
    this.thunderX[side] = x;
    this.thunderFlash[side] = 0.35;
    const enemy = side === 0 ? this.rightTeam : this.leftTeam;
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
      this._damageUnit(a, THUNDER_DAMAGE, side === 0, true, false);
      if (a.alive) a.reloadTimer = Math.max(a.reloadTimer, 0.6);
      struckUnits.push(a);
    }
    onThunderBoltHits(this, side, struckUnits, THUNDER_DAMAGE);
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
      this._updateFireWall(side, dt);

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

      const ally = Array(ROLE_COUNT).fill(0);
      const foe = Array(ROLE_COUNT).fill(0);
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
          ? 24 + 2 * shield + 2 * foe[2] + foe[1]
          : 0;
      score[3] =
        attack && contact && cav >= 1 && (cav >= 2 || foe[0] >= 1)
          ? 25 + 7 * cav + 4 * foe[0]
          : 0;
      score[4] = mage >= 1 && injured >= 2 ? 17 + 4 * mage + 3 * injured : 0;
      score[5] =
        contact && mage >= 1
          ? 36 + 5 * mage + 4 * foe[4] + ((side === 0 ? this.rightCatapult : this.leftCatapult).alive ? 8 : 0)
          : 0;
      score[6] =
        attack && contact && dragonCount >= 1
          ? 44 + 11 * dragonCount + 2 * (foe[1] + foe[3])
          : 0;
      if (this.weather === WeatherKind.Rain || this.weather === WeatherKind.Storm) {
        score[6] *= this.weather === WeatherKind.Storm ? 0.65 : 0.8;
      }
      score[7] =
        dragonCount >= 1 && (foe[4] >= 1 || contact) ? 44 + 8 * dragonCount + 8 * foe[4] : 0;
      score[8] =
        this._trainingCount(side) >= 2 && mobile <= 10 && this.reservePopulation[side] >= 8.0
          ? 30 + 2 * (10 - mobile)
          : 0;
      score[9] = nearby >= 2 ? 42 + 5 * nearby + (this.castleMaxHp[side] - this.castleHp[side]) * 0.08 : 0;
      score[10] = injured >= 3 ? 11 + 4 * injured : 0;
      score[11] = attack && contact && mobile >= 8 ? 24 + 2 * mobile : 0;

      const headwind = this.wind * (side === 0 ? 1.0 : -1.0) < -0.1;
      score[12] =
        contact && (dragonCount >= 1 || foe[4] >= 1 || bow >= 3)
          ? 30 + 4 * dragonCount + 4 * foe[4] + 2 * bow + (headwind ? 8 : 0)
          : 0;

      let readyBows = 0;
      if (contact) {
        const targets = side === 0 ? this.rightTeam : this.leftTeam;
        for (let i = 0; i < TEAM_SIZE && readyBows < 4; i++) {
          const a = team[i];
          if (!a.alive || a.role !== Role.Bow || this._unitPosture(a) === Posture.Retreat) {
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

      // 祈雨：敌方火矢生效或己方多人灼烧时价值最高
      const burning = team.filter(u => u.alive && u.burnTicks > 0).length;
      score[Strategy.RainDance] = this.weather === WeatherKind.Rain ? 0
        : this.isStrategyActive(enemySide, Strategy.FireArrow) ? 88 + 3 * burning
        : burning >= 2 ? 38 + 4 * burning : 0;

      // 伏兵：敌方后排（弓/法）越多越值，需 3 个空位
      const ambushSlots = this._ambushSlots(side);
      if (ambushSlots && contact) score[Strategy.Ambush] = foe[2] + foe[3] >= 3 ? 27 + 3 * (foe[2] + foe[3]) : 0;

      // 拒马：敌方骑兵多或敌方铁骑生效时
      score[Strategy.Stakes] = contact && foe[1] >= 2 ? 40 + 6 * foe[1] : 0;
      // 龙枪：敌方龙骑在场
      score[Strategy.DragonHarpoon] = (bow >= 2 || mage >= 1) && foe[4] >= 1 ? 46 + 10 * foe[4] : 0;
      // 修城：城堡受损且无工匠在场
      const castleMissing = this.castleMaxHp[side] - this.castleHp[side];
      score[Strategy.Repair] = castleMissing >= this.castleMaxHp[side] * 0.15 && !team.some(u => u.alive && u.isCraftsman) && this._trollSlot(side)
        ? 50 + Math.min(20, castleMissing * 0.1) : 0;
      // 火墙：中场附近敌方地面部队密集
      let midFoes = 0;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - GAME_WIDTH / 2) <= FIRE_WALL_RADIUS + 24) midFoes++;
      }
      score[Strategy.FireWall] = midFoes >= 3 ? 30 + 4 * midFoes : 0;

      const style = this.formation[side];
      const cmdPreferred = getPreferredStrategies(this, side);
      const preferredList = cmdPreferred && cmdPreferred.length > 0 ? cmdPreferred : PREFERRED_STRATEGIES[style];
      for (const s of preferredList) {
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
      counter(Strategy.IronCavalry, Strategy.Stakes);
      counter(Strategy.DragonRage, Strategy.DragonHarpoon);
      counter(Strategy.FireArrow, Strategy.FireWall);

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
        // 本局从未用过的指令加新鲜度加权，保证 AI 会轮换使用全部谋略
        const fresh = this.strategyLastUsed[side][i] < -50.0 ? 14.0 : 0.0;
        const value = score[i] - STRATEGY_COST[i] * 0.12 - recent * 24.0 + fresh + this._randUnit() * 4.0;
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

  _chooseTarget(a, opponents, regroup, groundOnly = false) {
    const side = a.leftSide ? 0 : 1;
    const ironCavalry = a.role === Role.Cavalry && isCavalryIgnoringShields(this, a);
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

    if (isDragon && !groundOnly) {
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
      if (t.tornado.lift > 0 && (a.isTroll || a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry)) continue;
      const airborne = t.role === Role.DragonRider;
      if (groundOnly && airborne) continue;
      if (isDragon && enemyDragon && !airborne) continue;
      if ((airborne || t.garrisonSlot >= 0) && (a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry)) {
        continue;
      }
      if (t.garrisonSlot >= 0 && a.role === Role.DragonRider) continue;
      if (airborne && a.role !== Role.DragonRider && (!this._airExposed(t) || a.role === Role.Mage)) {
        continue;
      }

      const distance = Math.abs(t.x - a.x);
      const bowRange = t.x >= a.x ? bowRangeRight : bowRangeLeft;
      if (a.spectating && (isOutsideField(t) || distance > (isBow ? bowRange : this._attackRange(a, t.x >= a.x ? 1 : -1)))) continue;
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
      cost += getCommanderTargetPriorityOffset(this, a, t);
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
      this.reservePopulation[side] + this._roleCost(side, unit.role) / 2.0
    );
    onUnitDeath(this, unit, creditEnemy ? 1 - side : -1);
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

  _healUnit(unit, amount, healer = null) {
    if (amount <= 0) return;
    const formHealMult = healer
      ? getFormationCombatModifiers(this, healer).healMult
      : getFormationCombatModifiers(this, unit).healMult;
    const scaled = Math.max(1, Math.round(amount * getHealAmountMult(this, healer, unit) * formHealMult));
    const healed = Math.min(scaled, unit.maxHp - unit.hp);
    if (healed <= 0) return;
    unit.hp += healed;
    this.roundStats[unit.leftSide ? 0 : 1].healing += healed;
    this._combatNumber(unit, healed, 'heal');
  }

  _damageUnit(t, damage, fromLeft, magic, arrow, headshot = false, creditKill = true, attacker = null) {
    if (!t.alive || t.garrisonSlot >= 0) return;
    if (this._reworkCfg) {
      if (this._reworkCfg.disableShield) {
        t.protectionHp = 0;
        t.protectionTimer = 0;
      }
      let scaledDamage = damage;
      const attrSide = attacker && attacker.role >= 0 && attacker.role < ROLE_COUNT
        ? (attacker.leftSide ? 0 : 1)
        : (arrow && creditKill ? (fromLeft ? 0 : 1) : -1);
      const cc = this._reworkCfg.counters;
      if (!magic) {
        if (t.role === Role.Cavalry) {
          scaledDamage *= cc.cavalryPhysVulnFix;
          if (arrow && (t.chargeDistance || 0) > 8) scaledDamage *= cc.cavalryChargeArrowMult;
        }
        if (t.role === Role.Infantry || (t.role === Role.Shield && !t.isTroll && t._shieldClass === 'infantry')) {
          if (attacker?.role === Role.DragonRider && this._reworkCfg.infantry) {
            scaledDamage *= this._reworkCfg.infantry.vsAoeDragonMult;
          }
        } else if (arrow && t.role === Role.Shield) {
          scaledDamage *= cc.shieldArrowMult;
        }
        if (arrow && t.role === Role.DragonRider) scaledDamage *= cc.bowVsDragonMult;
        if (arrow && (t.role === Role.Warlock || t.role === Role.Priest)) scaledDamage *= cc.bowVsWarlockPriestMult;
        if (!arrow && attacker?.role === Role.Cavalry &&
            (t.role === Role.Bow || t.role === Role.Warlock || t.role === Role.Priest)) {
          scaledDamage *= cc.cavalryVsBacklineMult;
        }
        if (!arrow && (attacker?.role === Role.Infantry || (attacker?.role === Role.Shield && !attacker.isTroll && attacker._shieldClass === 'infantry')) &&
            this._reworkCfg.infantry && t.role === Role.Cavalry) {
          scaledDamage *= this._reworkCfg.infantry.vsCavalryMult;
        }
      } else {
        if (t.role === Role.Infantry || (t.role === Role.Shield && !t.isTroll && t._shieldClass === 'infantry')) {
          scaledDamage *= (this._reworkCfg.infantry?.vsAoeDragonMult ?? 1.0);
        } else if (t.role === Role.Shield) {
          scaledDamage *= cc.magicVsShieldMult;
        }
        if (t.role === Role.Bow) scaledDamage *= cc.magicVsBowMult;
        if (t.role === Role.Cavalry) scaledDamage *= cc.magicVsCavalryMult;
      }
      const atkCm = attrSide >= 0 ? this._cmdMod(attrSide) : null;
      if (atkCm?.outgoingDmgMult) scaledDamage *= atkCm.outgoingDmgMult;
      const defCm = this._cmdMod(t.leftSide ? 0 : 1);
      if (defCm?.incomingDmgMult) scaledDamage *= defCm.incomingDmgMult;

      if (magic && t.role === Role.DragonRider) {
        const mDmg = Math.max(1, Math.round(scaledDamage * cc.magicVsDragonDirectMult));
        const actual = Math.min(t.hp, mDmg);
        t.hp -= actual;
        if (creditKill) this.roundStats[t.leftSide ? 1 : 0].damage += actual;
        this._combatNumber(t, actual, 'magic');
        t.hurtFlash = 0.22;
        this._addParticles(t.x, this._hitY(t), 3);
        if (fromLeft) this._addScore(t.hp > 0 ? 15 : 50);
        if (t.isCraftsman && t.hp > 0) {
          t.repairInterrupt = 1.0;
          this._addPopup(t.x, this._hitY(t) - 12.0, '中断');
        }
        if (t.hp === 0) {
          if (!onBeforeUnitDeath(this, t)) {
            this._loseUnit(t, creditKill);
            this._addPopup(t.x, this._hitY(t) - 14.0, '击杀!');
          }
        }
        if (this.sfxHitCd <= 0.0) {
          this._emit('hit', { x: t.x, y: this._hitY(t), damage: mDmg, magic: true, arrow: false });
          this.sfxHitCd = 0.11;
        }
        return;
      }
      damage = scaledDamage;
    }
    let dmg = this._scaledDamage(damage);
    if (t.isTroll && arrow && !magic) {
      dmg = Math.max(1, Math.round(dmg * 0.55));
    }

    if (arrow && !magic && t.role === Role.Shield) {
      const blockChance = getShieldArrowBlockChance(this, t);
      if (blockChance > 0 && this._randUnit() < blockChance) {
        t.blockFlash = 0.2;
        onShieldBlockArrow(this, t);
        if (this.sfxHitCd <= 0.0) {
          this._emit('shield_block', { x: t.x, y: this._hitY(t), laneOffset: t.laneOffset, facing: t.facing, ironWall: true });
          this.sfxHitCd = 0.12;
        }
        return;
      }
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
            this._unitPosture(t) === Posture.Guard
              ? Math.floor(dmg / 4)
              : Math.floor((dmg * 2) / 5);
        } else {
          dmg = Math.floor((dmg * 3) / 5);
        }
      }
      if (t.role === Role.Cavalry) dmg = Math.floor((dmg * 6) / 5);
      if (arrow && (t.role === Role.Mage || t.role === Role.Priest)) dmg = Math.floor((dmg * 3) / 2);
      if (t.role === Role.DragonRider) dmg = Math.max(1, dmg - 2);
    }

    if (arrow && t.role === Role.Shield) {
      t.blockFlash = 0.2;
      onShieldBlockArrow(this, t);
    }
    if (arrow && t.role === Role.Shield && this.sfxHitCd <= 0.0) {
      this._emit('shield_block', { x: t.x, y: this._hitY(t), laneOffset: t.laneOffset, facing: t.facing, ironWall: false });
      this.sfxHitCd = 0.12;
    }

    const formMod = getFormationCombatModifiers(this, t);
    let formIncoming = formMod.incomingDmgMult;
    if (arrow && !magic && formMod.rangedDr > 0) formIncoming *= Math.max(0.25, 1.0 - formMod.rangedDr);
    if (magic && formMod.magicDr > 0) formIncoming *= Math.max(0.25, 1.0 - formMod.magicDr);
    if (!arrow && !magic && attacker && attacker.role === Role.Cavalry && formMod.chargeDr > 0) {
      formIncoming *= Math.max(0.25, 1.0 - formMod.chargeDr);
    }
    dmg = Math.max(1, Math.round(dmg * getDamageIncomingMult(this, t, { magic, arrow, fromLeft }) * formIncoming));
    if (t.protectionTimer > 0 && t.protectionHp > 0) {
      const absorbed = Math.min(dmg, t.protectionHp);
      t.protectionHp -= absorbed;
      dmg -= absorbed;
      this._combatNumber(t, absorbed, 'shield');
      this._addParticles(t.x, this._hitY(t), 2);
      if (t.protectionHp <= 0) {
        t.protectionHp = 0;
        t.protectionTimer = 0;
        onShieldBrokenByDamage(this, t, fromLeft ? 0 : 1);
      }
      if (dmg === 0) {
        if (!magic && !arrow && attacker) onMeleeDamageTaken(this, t, attacker, damage);
        return;
      }
    }

    const actualDamage = Math.min(t.hp, dmg);
    t.hp -= actualDamage;
    if (creditKill) this.roundStats[t.leftSide ? 1 : 0].damage += actualDamage;
    this._combatNumber(t, actualDamage, headshot ? 'critical' : magic ? 'magic' : 'damage');
    t.hurtFlash = 0.22;
    this._addParticles(t.x, this._hitY(t), 3);
    if (fromLeft) this._addScore(t.hp > 0 ? 15 : headshot ? 100 : 50);
    if (t.isCraftsman && t.hp > 0) {
      t.repairInterrupt = 1.0;
      this._addPopup(t.x, this._hitY(t) - 12.0, '中断');
    }

    if (t.hp === 0) {
      if (!onBeforeUnitDeath(this, t)) {
        this._loseUnit(t, creditKill);
        this._addPopup(t.x, this._hitY(t) - 14.0, '击杀!');
      }
    }

    if (!magic && !arrow && attacker) {
      onMeleeDamageTaken(this, t, attacker, damage);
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

  _computeShotFor(a, aimCastle = false, sniperOverride = false, fixedTarget = null) {
    const opponents = a.leftSide ? this.rightTeam : this.leftTeam;
    const target = aimCastle
      ? null
      : fixedTarget ?? (sniperOverride
        ? pickRobinSniperTarget(this, a, opponents)
        : this._chooseTarget(a, opponents, false));
    a.aimingAir = Boolean(target && (target.role === Role.DragonRider || target.garrisonSlot >= 0 || target.tornado.lift > 0));
    const bossFocus = !aimCastle && !a.aimingAir && this._bossFocus(a);
    const targetX = bossFocus ? this.dragon.x : target ? target.x : this.getCastleX(!a.leftSide);
    const targetY = bossFocus ? this.dragon.y : target
      ? this._hitY(target)
      : this.terrainY[clampCol(targetX)] - 18.0;
    if (bossFocus) a.aimingAir = true;
    const delta = targetX - a.x;
    a.facing = delta >= 0 ? 1 : -1;

    const speedMult = getArrowSpeedMult(this, a);
    const shotY = this._bowShotY(a);
    let time = Math.max(0.31, Math.min(2.1, Math.abs(delta) / (140.0 * speedMult) + 0.42 / speedMult));
    if (a.aimingAir) {
      time = Math.max(0.3, Math.min(0.85, Math.abs(delta) / (280.0 * speedMult) + 0.28 / speedMult));
    }
    if (!a.aimingAir && Math.abs(delta) > 25.0) {
      for (let step = 1; step < 10; step++) {
        const f = step / 10.0;
          const lineY = shotY * (1.0 - f) + targetY * f;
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

    const windComp = sniperOverride ? 0.0 : 0.5 * this.getBattleWind() * WIND_ACCELERATION * time * time;
    const vx = (tx - a.x - (a.aimingAir || a.spectating ? 0.0 : a.facing * 5.0) - windComp) / time;
    const vy = (ty - shotY - 0.5 * GRAVITY * time * time) / time;
    a.facing = vx >= 0 ? 1 : -1;
    a.aimDeg = Math.atan2(-vy, Math.abs(vx)) * 57.29578;
    a.aimSpeed = Math.hypot(vx, vy);
    a.aimTime = time;
    return target;
  }

  _damageCastle(fromLeft, damage, creditAttack = true) {
    const side = fromLeft ? 1 : 0;
    if (this.castleHp[side] <= 0) return;
    let dmg = this._scaledDamage(damage);
    if (this.isStrategyActive(side, Strategy.Fortify)) {
      dmg = Math.max(1, Math.floor((dmg * 60 + 50) / 100));
    }
    dmg = Math.max(1, Math.round(dmg * (1 - (this.castleLevel[side] - 1) * 0.08)));
    dmg = Math.max(1, Math.round(dmg * getCastleDamageIncomingMult(this, side)));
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
    const side = isLeft ? 0 : 1;
    const oldX = a.x;
    const melee = role === Role.Shield || role === Role.Cavalry || role === Role.Infantry;
    const wallInWay = melee ? this._earthWallBetween(a.x, x) : null;
    let contactedWall = null;
    if (distance > range || wallInWay) {
      let stepSpeed = speed;
      if (
        this.manualOrder[side] === 'auto' &&
        this.manualRoleOrders[side][a.role] < 0 &&
        this.commanders[side]
      ) {
        const moveDecision = getUnitTacticalMoveDecision(this, a);
        if (moveDecision.targetLaneOffset != null && distance >= 14.0) {
          a.laneOffset = Math.max(
            -14.0,
            Math.min(14.0, a.laneOffset + (moveDecision.targetLaneOffset - a.laneOffset) * Math.min(1.0, dt * 3.0))
          );
        }
        if (moveDecision.hold) {
          stepSpeed = 0.0;
        } else if (typeof moveDecision.speedMult === 'number' && moveDecision.speedMult !== 1.0) {
          stepSpeed *= Math.max(0.0, Math.min(1.25, moveDecision.speedMult));
        }
      }
      if (stepSpeed > 0.0) {
        contactedWall = this._moveGroundUnit(a, Math.max(10.0, Math.min(390.0, a.x + a.facing * stepSpeed * dt)));
        a.drawing = false;
      }
    }
    a.vx = (a.x - oldX) / Math.max(0.001, dt);
    a.groundY = this._unitGroundY(a);
    a.walkPhase += Math.abs(a.vx) * dt * 0.42;
    if (melee && (wallInWay || contactedWall)) {
      if (contactedWall) this._attackEarthWall(a, contactedWall);
      return;
    }
    if (Math.abs(x - a.x) > range) return;

    const extraCastleRate = Math.max(0, this._attackRate(a, true) - this._attackRate(a, false));
    if (extraCastleRate > 0) a.reloadTimer -= dt * extraCastleRate;
    if (a.role === Role.Bow) {
      if (!a.drawing && a.reloadTimer <= 0.0) {
        a.drawing = true;
        a.drawTimer = 0.0;
        this._computeShotFor(a, true);
      } else if (a.drawing) {
        a.drawTimer += dt * this._attackRate(a, true);
        if (a.drawTimer >= a.drawDuration) {
          this._fireFrom(a, false, true);
          a.drawing = false;
          a.reloadTimer = Math.max(0.1, ATTACK_INTERVAL[role] - a.drawDuration);
        }
      }
    } else {
      if (a.reloadTimer <= 0.0) {
        const damage = this._unitAttackDamage(a, a.isTroll ? 28 : BASE_DAMAGE[role], false, null, { againstCastle: true });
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

  _bowShotY(a) {
    return (a.spectating && a.tornado.standThrow.standBlend === 1 ? a.tornado.standThrow.y : a.groundY) - 15.0;
  }

  _fireFrom(a, forceFireArrow, aimCastle = false, fixedTarget = null) {
    if (!a.alive || this._attackRate(a) <= 0 || this._unitPosture(a) === Posture.Retreat) return;
    let target = this._computeShotFor(a, aimCastle, false, fixedTarget);
    if (!a.spectating && !a.aimingAir && this._closeBowThreat(a, a.leftSide ? this.rightTeam : this.leftTeam)) return;
    const side = a.leftSide ? 0 : 1;
    const baseKind = this._resolveArrowKind(a, forceFireArrow);
    const mods = resolveBowShotModifiers(this, a, baseKind);
    if (mods.sniper) target = this._computeShotFor(a, aimCastle, true, fixedTarget);
    const rad = a.aimDeg * 0.01745329;
    const sx = a.x + (a.aimingAir || a.spectating ? 0.0 : a.facing * 5.0);
    const sy = this._bowShotY(a);
    const vx = a.facing * a.aimSpeed * Math.cos(rad);
    const vy = -a.aimSpeed * Math.sin(rad);
    const kind = mods.kind;
    const innateFireBonus =
      kind === ArrowKind.Fire && !this.isStrategyActive(side, Strategy.FireArrow) ? 1.25 : 1.0;
    const damage = Math.max(
      1,
      Math.round(
        this._unitAttackDamage(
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
    const ar = this._spawnArrow(a.leftSide, kind, sx, sy, vx, vy, false, damage);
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
    if (this.sfxReleaseCd <= 0.0) {
      this._emit('arrow_release', { side, kind, x: sx, y: sy, laneOffset: a.spectating ? a.laneOffset : undefined });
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
    const lifeMult = summoned ? 1 : (this._reworkCfg?.naturalTornadoLifeMult ?? 1);
    const scaledLife = life * lifeMult;
    Object.assign(vortex, {
      active: true, summoned, x, vx, radius: TORNADO_RADIUS,
      life: scaledLife, maxLife: scaledLife, dmgTimer: 0.2, phase: this._randUnit() * Math.PI * 2,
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

  // 屠龙增益：击杀 boss 的一方全军 90s 攻击+15% 攻速+10%
  _dragonSlayerActive(side) {
    return this.dragonSlayerBuff.side === side && this.dragonSlayerBuff.timer > 0;
  }

  _damageDragonBoss(damage, attackerSide, x, y) {
    const dragon = this.dragon;
    if (!dragon.alive) return;
    this._damageObject(dragon, damage, attackerSide, x, y);
    dragon.hurtFlash = 0.22;
    if (dragon.hp === 0) {
      dragon.alive = false;
      dragon.swoopPhase = 'idle';
      dragon.swoopPhaseTimer = 0;
      dragon.firePhase = 'idle';
      dragon.firePhaseTimer = 0;
      dragon.fireFlash = 0;
      dragon.fireIgnited = false;
      this.roundStats[attackerSide === 0 || attackerSide === 1 ? attackerSide : 0].kills++;
      if (attackerSide === 0 || attackerSide === 1) {
        this._addScore(500);
        this.shakeFrames = Math.max(this.shakeFrames, 12);
        this.dragonSlayerBuff = { side: attackerSide, timer: 90 };
        this._showBanner(`巨龙已斩！${attackerSide === 0 ? '蓝方' : '红方'}龙血觉醒：全军 攻击+15% 攻速+10%`, 3.2);
        const winnerTeam = attackerSide === 0 ? this.leftTeam : this.rightTeam;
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
        this._emit('dragon_slayer', {
          side: attackerSide,
          x: dragon.x,
          y: dragon.y,
          laneOffset: dragon.laneOffset,
          castleX: this.getCastleX(attackerSide === 0),
          duration: 90,
          targets,
        });
      } else {
        this._showBanner('巨龙已斩!', 1.3);
      }
      this._addParticles(dragon.x, dragon.y, 18);
      this._addPopup(dragon.x, dragon.y - 12.0, '巨龙击杀!');
      this._emit('explosion', { x: dragon.x, y: dragon.y, dragonBoss: true });
    }
  }

  _updateDragonRider(a, opponents, isLeft, regroup, dt, order) {
    a.riderGrabCooldown = Math.max(0, a.riderGrabCooldown - dt);
    const side = isLeft ? 0 : 1;
    const guarding = order === Posture.Guard;
    const retreating = order === Posture.Retreat;
    if (a.flightPhase === FlightPhase.GrabDive || a.flightPhase === FlightPhase.GrabCarry) {
      this._updateRiderGrab(a, opponents, guarding || retreating, dt);
      return;
    }
    let target = this._chooseTarget(a, opponents, regroup, a.forcedDive);
    const airTarget = Boolean(target && target.role === Role.DragonRider);
    // 有 boss 时优先集火 boss（仅非空战目标时接管，避免与敌方龙骑士空战冲突）
    const bossPriority = !airTarget && this.dragon.alive;
    if (airTarget && this.isStrategyActive(side, Strategy.AirControl)) {
      a.reloadTimer -= dt * 0.3;
    }
    const cityX = this.getCastleX(!isLeft);
    const siegeCity =
      !airTarget &&
      !bossPriority &&
      this.battleTime >= FEVER_TIME + 30.0 &&
      (Math.abs(cityX - a.x) <= BASE_RANGE[4] ||
        (this.battleTime >= FEVER_TIME + 60.0 && (!target || Math.abs(target.x - a.x) > 45.0)));
    if (siegeCity) target = null;

    const targetX = bossPriority ? this.dragon.x : target ? target.x : cityX;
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
      const range = airTarget || bossPriority ? DRAGON_AIR_RANGE : BASE_RANGE[Role.DragonRider];
      if (retreating || (guarding && this._isRallyingUnit(a, side) && !airTarget && !bossPriority)) {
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
      a.groundY = this._unitGroundY(a);
      a.flightY += Math.max(-65.0 * dt, Math.min(65.0 * dt, cruiseY - a.flightY));
      if (!retreating && !bossPriority && (!guarding || target) && Math.abs(targetX - a.x) <= range && a.reloadTimer <= 0.0 && !airTarget) {
        if (!guarding && a.riderGrabCooldown === 0 && target && this._dragonCanGrab(target) && Math.abs(target.x - a.x) <= 60) {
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
              ? this._hitY(target)
              : this.terrainY[clampCol(impactX)] - 20.0;
          a.effectX = impactX;
          a.effectY = impactY;
          a.effectLaneOffset = target && Math.abs(impactX - targetX) < 1.0 ? target.laneOffset + target.tornado.drift : 0;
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
            const victimDmg = Math.floor(
              (this._unitAttackDamage(a, BASE_DAMAGE[4], false, victim) * damagePercent + 50) / 100
            );
            this._damageUnit(victim, victimDmg, isLeft, false, false, false, true, a);
            onDragonDiveHit(this, a, victim, impactX);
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
              victim.trollRamLift = false;
              victim.drawing = false;
              victim.chargeDistance = 0.0;
            }
          }
          onDragonDiveHit(this, a, null, impactX);
          a.forcedDive = false;
          a.forcedDiveMark = false;
          if (Math.abs(impactX - this.getCastleX(!isLeft)) <= radius) {
            const castleDmg = Math.floor(
              (this._unitAttackDamage(a, BASE_DAMAGE[4], false, null, { againstCastle: true }) * damagePercent + 50) / 100
            );
            this._damageCastle(isLeft, castleDmg);
          }
          this._spawnBlast(impactX, this.terrainY[clampCol(impactX)] - 3.0, radius);
          this._emit('dragon_fire', { side, rider: true, x: impactX, y: impactY, laneOffset: a.effectLaneOffset, radius });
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
      a.effectLaneOffset = target.laneOffset + target.tornado.drift;
      a.attackFlash = 0.55;
      const airDamage = Math.floor(
        (this._unitAttackDamage(a, DRAGON_AIR_DAMAGE, false, target) * damagePercent + 50) / 100
      );
      const previousHp = target.hp;
      this._damageUnit(target, airDamage, isLeft, false, false, false, true, a);
      onBasicAttackHit(this, a, target, Math.max(0, previousHp - target.hp));
      this._emit('dragon_fire', {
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
        onDragonAirKill(this, a);
      }
    } else if (!retreating && bossPriority && a.reloadTimer <= 0.0 && Math.abs(this.dragon.x - a.x) <= DRAGON_AIR_RANGE) {
      // 集火 boss：直接喷射伤害 boss 本体
      a.facing = this.dragon.x >= a.x ? 1 : -1;
      a.effectX = this.dragon.x;
      a.effectY = this.dragon.y;
      a.effectLaneOffset = this.dragon.laneOffset;
      a.attackFlash = 0.55;
      const bossDamage = Math.floor(
        (this._unitAttackDamage(a, DRAGON_AIR_DAMAGE) * damagePercent + 50) / 100
      );
      this._damageDragonBoss(bossDamage, side, this.dragon.x, this.dragon.y);
      this._emit('dragon_fire', {
        side,
        rider: true,
        air: true,
        x: this.dragon.x,
        y: this.dragon.y,
        laneOffset: this.dragon.laneOffset,
        radius: 14,
      });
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
      a.reloadTimer -= dt * this._attackRate(a);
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
        this._leaveField(a);
        continue;
      }

      if (a.freezeTimer > 0.0) {
        a.freezeTimer = Math.max(0.0, a.freezeTimer - dt);
        if (a.freezeTimer <= 0.0) {
          a.freezeImmuneTimer = 1.5;
          a.absoluteZeroFreeze = false;
          if (a.iceSlowTimer > 0) this._emit('ice_thaw', { x: a.x, y: this._hitY(a), laneOffset: a.laneOffset });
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

      const order = this._unitPosture(a);
      const guarding = order === Posture.Guard;
      const retreating = order === Posture.Retreat;
      if (a.isTroll) {
        a.trollRockCooldown = Math.max(0.0, a.trollRockCooldown - dt);
        a.trollGrabCooldown = Math.max(0.0, a.trollGrabCooldown - dt);
        a.trollRegenTimer -= dt;
        if (a.trollRegenTimer <= 0.0) {
          a.trollRegenTimer = 1.0;
          if (a.hp < a.maxHp) {
            this._healUnit(a, this._trollRegenAmount(a));
            a.healFlash = 0.22;
          }
        }
      }
      const skillStep = dt * (guarding ? 1.25 : 1.0);
      a.wardCooldown = Math.max(0.0, a.wardCooldown - skillStep);

      if (a.role === Role.DragonRider) {
        this._updateDragonRider(a, opponents, isLeft, regroup, dt, order);
        continue;
      }

      if (a.isCraftsman) {
        this._updateCraftsman(a, isLeft, dt);
        continue;
      }

      if (a.isAmbush) {
        a.ambushTimer -= dt;
        if (a.ambushTimer <= 0.0) {
          this._loseUnit(a, false);
          this._addPopup(a.x, this._hitY(a) - 14.0, '撤离');
          continue;
        }
      }

      if (a.knockbackTimer > 0.0) {
        const oldX = a.x;
        const step = Math.min(dt, a.knockbackTimer);
        const landingX = a.x + a.knockbackVelocity * step;
        const nextX = wasLaunched ? landingX : Math.max(42, Math.min(358, landingX));
        if (getUnitBlastLift(a) >= EARTH_WALL_HEIGHT) a.x = nextX;
        else if (this._moveGroundUnit(a, nextX)) {
          a.knockbackTimer = 0;
          a.blastLiftTimer = 0;
          a.thrownToCastle = false;
        }
        a.vx = (a.x - oldX) / Math.max(0.001, dt);
        a.groundY = this._unitGroundY(a);
        a.knockbackTimer = Math.max(0.0, a.knockbackTimer - dt);
        if (wasLaunched && a.knockbackTimer === 0 && a.blastLiftTimer === 0 && isOutsideField(a)) {
          this._leaveField(a);
          continue;
        }
        if (a.knockbackTimer <= 0.0 && a.thrownToCastle) {
          a.thrownToCastle = false;
          if (Math.abs(a.x - this.getCastleX(isLeft)) <= 24.0) {
            this._damageCastle(a.thrownFromLeft, 6);
            this._damageUnit(a, 8, a.thrownFromLeft, false, false);
            onTrollThrowHitCastle(this, a.thrownFromLeft, a.x);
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

      if (a.role === Role.Priest) {
        const holyHeal = this.isStrategyActive(side, Strategy.HolyHeal);
        a.healCooldown = Math.max(0.0, a.healCooldown - skillStep * (holyHeal ? 1.0 / 0.7 : 1.0));
        a.cleanseCooldown = Math.max(0.0, a.cleanseCooldown - skillStep * (holyHeal ? 1.0 / 0.7 : 1.0));
      } else if (a.role === Role.Mage) {
        const holyHeal = this.isStrategyActive(side, Strategy.HolyHeal);
        const mageElem = this._resolveMagicElement(a);
        const mageBehavior = getMageBehavior(this, a);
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
          const canPlace = !this.covers.some(wall => wall.isEarthWall && wall.hp > 0 &&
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
              this.covers.push(targetWall);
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
              fromX: a.x,
              fromY: a.groundY,
              fromLaneOffset: a.laneOffset ?? 0,
              facing: a.facing || (a.leftSide ? 1 : -1),
              spectating: Boolean(a.spectating),
              attack: false,
            });
          }
        }

        if (a.reloadTimer <= 0.0 && a.healCooldown <= 0.0 && (this.battleTime < 150.0 || holyHeal)) {
          const healThreshold = mageBehavior === 'heal' ? 8.5 : mageBehavior === 'attack' ? 5.0 : 7.0;
          let wounded = null;
          for (let j = 0; j < TEAM_SIZE; j++) {
            const ally = team[j];
            if (
              ally === a ||
              !ally.alive ||
              ally.garrisonSlot >= 0 ||
              ally.healLockout > 0.0 ||
              Math.abs(ally.x - a.x) > MAGE_SUPPORT_RANGE ||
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
            this._healUnit(wounded, amount, a);
            wounded.healLockout = 1.5;
            wounded.healFlash = 0.45;
            const claraHolyHeal = holyHeal && this.getCommander(side) === 'clara';
            if (this._hasDebuff(wounded) && (!claraHolyHeal || !wounded.holyHealCleansed)) {
              this._cleanseUnit(wounded);
              if (claraHolyHeal) wounded.holyHealCleansed = true;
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
              const baseShield = this.isStrategyActive(side, Strategy.MagicShield) ? 50 : 25;
              protectedUnit.protectionHp = Math.round(baseShield * getShieldValueMult(this, protectedUnit));
              protectedUnit.shieldSource = SHIELD_SOURCE.Mage;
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
          this._moveGroundUnit(a, Math.max(42.0, Math.min(358.0, a.x + away * this._terrainMoveSpeed(a, away) * dt)));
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
          if (
            this.manualOrder[side] === 'auto' &&
            this.manualRoleOrders[side][a.role] < 0 &&
            this.commanders[side]
          ) {
            const moveDecision = getUnitTacticalMoveDecision(this, a);
            if (moveDecision.targetLaneOffset != null && enemyDistance >= 14.0) {
              a.laneOffset = Math.max(
                -14.0,
                Math.min(14.0, a.laneOffset + (moveDecision.targetLaneOffset - a.laneOffset) * Math.min(1.0, dt * 3.0))
              );
            }
          }
          if (this._isRallyingUnit(a, side)) this._updateRallyPosition(a, isLeft, dt, false);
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
      const melee = a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry;
      const wallInWay = melee && target.role !== Role.DragonRider ? this._earthWallBetween(a.x, target.x) : null;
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

      const ironCavalry = a.role === Role.Cavalry && isCavalryIgnoringShields(this, a);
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
      if (wallInWay) desired = a.facing * speed;
      if (a.drawing && distance >= 20.0 && distance <= range) desired = 0.0;
      if (guarding && a.garrisonSlot < 0) {
        desired = 0.0;
        const rallyTargetX = this._unitRallyTargetX(a, side);
        if (this._isRallyingUnit(a, side) && distance > range && Math.abs(rallyTargetX - a.x) > 1.0) {
          desired = (rallyTargetX >= a.x ? 1.0 : -1.0) * speed;
        }
      }
      if (a.garrisonSlot >= 0) desired = 0.0;
      if (a.role === Role.Bow && distance <= range && desired * a.facing > 0.0) {
        desired = 0.0;
      }
      if (
        this.manualOrder[side] === 'auto' &&
        this.manualRoleOrders[side][a.role] < 0 &&
        this.commanders[side] &&
        a.garrisonSlot < 0
      ) {
        const moveDecision = getUnitTacticalMoveDecision(this, a);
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

      const oldX = a.x;
      if (Math.abs(desired) > 0.1) {
        desired *= this._terrainMoveSpeed(a, desired >= 0.0 ? 1 : -1) / speed;
      }
      const contactedWall = a.garrisonSlot < 0
        ? this._moveGroundUnit(a, Math.max(42.0, Math.min(358.0, a.x + desired * dt))) : null;
      a.vx = (a.x - oldX) / Math.max(0.001, dt);
      a.groundY = this._unitGroundY(a);
      a.walkPhase += Math.abs(a.vx) * dt * 0.42;
      if (melee && contactedWall) {
        if (!guarding) this._attackEarthWall(a, contactedWall);
        continue;
      }

      if (a.isTroll && Math.abs(a.vx) > 2.0) {
        const ramDir = a.vx >= 0.0 ? 1 : -1;
        let rammed = false;
        for (let j = 0; j < TEAM_SIZE; j++) {
          const v = opponents[j];
          if (!v.alive || v.garrisonSlot >= 0 || v.role === Role.DragonRider || v.isTroll) continue;
          if (Math.abs(v.x - a.x) <= 20.0 && v.knockbackRecovery <= 0.0 && !this._earthWallBetween(a.x, v.x)) {
            v.knockbackVelocity = ramDir * 120.0 * this._shieldRecoil(v);
            v.knockbackTimer = 0.45;
            v.knockbackRecovery = 0.9;
            v.blastLiftDuration = 0.45;
            v.blastLiftTimer = 0.45;
            v.blastLiftHeight = 15.0;
            v.trollRamLift = true;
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
        this._emit('troll_attack', { side, x: sx, y: sy });
      }

      if (
        wallInWay || Math.abs(target.x - a.x) > range ||
        (target.role === Role.DragonRider && !this._airExposed(target))
      ) {
        a.drawing = false;
        continue;
      }

      const chargeReady =
        a.role === Role.Cavalry && a.chargeDistance >= 32.0 && a.chargeCooldown <= 0.0;
      const chargeBraced = chargeReady && target.role === Role.Shield &&
        (!ironCavalry || a.reloadTimer <= 0.0) && this._bracesCharge(target, a);
      // 拒马：敌方骑兵冲锋被架住，伤害减半且不击退
      const stakesHold = chargeReady && this.isStrategyActive(target.leftSide ? 0 : 1, Strategy.Stakes);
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
        this._addPopup(target.x, target.groundY - 29.0, '格挡');
        this._addPopup(a.x, a.groundY - 38.0, '击退');
        this._addParticles(target.x, target.groundY - 12.0, 8);
        this._emit('shield_block', { x: target.x, y: target.groundY - 12.0, laneOffset: target.laneOffset, facing: target.facing, brace: true });
        this.sfxHitCd = 0.12;
        this._damageUnit(target, this._unitAttackDamage(a, 6), isLeft, false, false, false, true, a);
        if (!chargeStopped && target.alive && target.knockbackRecovery <= 0.0) {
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
            this._fireFrom(a, false);
            a.drawing = false;
            a.reloadTimer = Math.max(
              0.1,
              (a.garrisonSlot >= 0 ? WALL_ARCHER_INTERVAL : ATTACK_INTERVAL[role]) - a.drawDuration
            );
          }
        }
      } else if (a.reloadTimer <= 0.0) {
        if (a.role === Role.Mage || a.role === Role.Priest) {
          this._castMageAttack(a, target, opponents);
          continue;
        }
        const charge = chargeReady;
        const effectiveCharge = charge && !chargeStopped;
        const baseDmg = a.isTroll ? 18 : effectiveCharge ? BASE_DAMAGE[role] * 2 : BASE_DAMAGE[role];
        const damage = this._unitAttackDamage(a, baseDmg, effectiveCharge, target);
        a.effectX = target.x;
        a.effectY = this._hitY(target);
        a.attackFlash = 0.24;
        if (charge) {
          a.chargeCooldown = 2.0;
          this._addPopup(a.x, a.groundY - 32.0, '冲锋');
        }
        a.chargeDistance = 0.0;
        const prevTargetHp = target.hp;
        this._damageUnit(target, damage, isLeft, false, false, false, true, a);
        const dealtDamage = Math.max(0, prevTargetHp - target.hp);
        onBasicAttackHit(this, a, target, dealtDamage, { charge: effectiveCharge });
        if (a.isTroll) {
          const grabCandidate = a.trollGrabCooldown <= 0.0
            ? (pickUgFrenzyGrabTarget(this, a, opponents, range + 12.0) || target)
            : target;
          const tx = grabCandidate.x;
          const ty = this._hitY(grabCandidate);
          if (!grabCandidate.isTroll && grabCandidate.role !== Role.DragonRider && a.trollGrabCooldown <= 0.0) {
            this._damageUnit(grabCandidate, this._unitAttackDamage(a, 12, false, grabCandidate), isLeft, false, false, false, true, a);
            if (grabCandidate.alive) {
              this._launchUnitToCastle(grabCandidate, isLeft, true);
            }
            a.attackFlash = 0.55;
            a.trollGrabCooldown = 3.8 * getTrollGrabCooldownMult(this, a);
            a.reloadTimer = 1.0;
            this._addPopup(tx, ty - 28.0, '抓起扔回城堡!');
            this._addParticles(tx, ty, 12);
            this._emit('charge_shout', { x: a.x, y: a.groundY - 30.0, side, mass: false });
            continue;
          }
          this._damageUnit(target, this._unitAttackDamage(a, 19, false, target), isLeft, false, false, false, true, a);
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
            this._damageUnit(v, this._unitAttackDamage(a, 12, false, v), isLeft, false, false, false, true, a);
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
        if (effectiveCharge && target.alive && target.knockbackRecovery <= 0.0) {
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

  _castMageAttack(mage, target, opponents) {
    // boss 集火：boss 在射程内时术士直接轰击 boss
    if (mage.role === Role.Mage && this._bossFocus(mage)) {
      const side = mage.leftSide ? 0 : 1;
      const boss = this.dragon;
      mage.effectX = boss.x;
      mage.effectY = boss.y;
      mage.effectLaneOffset = boss.laneOffset;
      mage.chargeDistance = 0;
      mage.attackFlash = 0.24;
      mage.reloadTimer = ATTACK_INTERVAL[Role.Mage];
      this._damageDragonBoss(this._unitAttackDamage(mage, BASE_DAMAGE[Role.Mage], false, null), side, boss.x, boss.y);
      this._emit('magic_cast', {
        element: this._resolveMagicElement(mage),
        side,
        x: boss.x,
        y: boss.y,
        laneOffset: boss.laneOffset,
        fromX: mage.x,
        fromY: mage.groundY,
        fromLaneOffset: mage.laneOffset ?? 0,
        facing: mage.facing || (mage.leftSide ? 1 : -1),
        spectating: Boolean(mage.spectating),
        attack: true,
      });
      return;
    }
    if (this._reworkCfg) {
      if (mage.role === Role.Priest || mage._mageClass === 'priest') {
        mage.reloadTimer = Math.max(mage.reloadTimer, this._reworkCfg.priest.attackInterval * 0.5);
        return;
      }
      const side = mage.leftSide ? 0 : 1;
      const x = target.x;
      const y = this._hitY(target);
      mage.effectX = x;
      mage.effectY = y;
      mage.effectLaneOffset = target.laneOffset + target.tornado.drift;
      mage.chargeDistance = 0;
      const wc = this._reworkCfg.warlock;
      const elem = this._resolveMagicElement(mage);
      const isAoe = wc.aoeElements.includes(elem);
      const baseDmg = wc.baseDamage ?? 14;
      const castInterval = wc.attackInterval ?? 1.5;
      mage.attackFlash = 0.24;
      mage.reloadTimer = castInterval;
      if (!isAoe) {
        const dmg = Math.max(1, Math.round(baseDmg * wc.singleMult));
        this._damageUnit(target, dmg, mage.leftSide, true, false, false, true, mage);
      } else {
        const dmg = Math.max(1, Math.round(baseDmg * wc.aoeMult));
        let hits = 0;
        for (let i = 0; i < opponents.length && hits < wc.aoeMaxTargets; i++) {
          const opp = opponents[i];
          if (!opp.alive || opp.garrisonSlot >= 0) continue;
          if (Math.abs(opp.x - target.x) <= wc.aoeRadius) {
            this._damageUnit(opp, dmg, mage.leftSide, true, false, false, true, mage);
            hits++;
          }
        }
      }
      this._emit('magic_cast', {
        element: elem,
        side,
        x,
        y,
        laneOffset: mage.effectLaneOffset,
        fromX: mage.x,
        fromY: mage.groundY,
        fromLaneOffset: mage.laneOffset ?? 0,
        facing: mage.facing || (mage.leftSide ? 1 : -1),
        spectating: Boolean(mage.spectating),
        attack: true,
      });
      return;
    }
    const side = mage.leftSide ? 0 : 1;
    const x = target.x;
    const y = this._hitY(target);
    mage.effectX = x;
    mage.effectY = y;
    mage.effectLaneOffset = target.laneOffset + target.tornado.drift;
    mage.chargeDistance = 0;
    mage.attackFlash = 0.24;
    mage.reloadTimer = ATTACK_INTERVAL[Role.Mage];

    const previousHp = target.hp;
    const damage = this._unitAttackDamage(mage, BASE_DAMAGE[Role.Mage], false, target);
    this._damageUnit(target, damage, mage.leftSide, true, false, false, true, mage);
    onBasicAttackHit(this, mage, target, Math.max(0, previousHp - target.hp), { magic: true });

    const element = this._resolveMagicElement(mage);
    if (element === MagicElement.Fire && target.alive) {
      if (target.burnTicks === 0) target.burnTickTimer = 1.0;
      target.burnTicks = Math.max(target.burnTicks, 2);
    } else if (element === MagicElement.Poison) {
      applyPoisonStack(target, 1, 5.0, 2);
      let nearby = 0;
      for (const unit of opponents) {
        if (unit === target || !unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider || Math.abs(unit.x - x) > 14.0) continue;
        applyPoisonStack(unit, 1, 5.0, 2);
        if (++nearby === 2) break;
      }
      this._addPopup(x, y - 16.0, '中毒');
    } else if (element === MagicElement.Ice && target.alive) {
      this._applyIceHit(target);
    } else if (element === MagicElement.Earth && target.alive) {
      target.attackSlowTimer = Math.max(target.attackSlowTimer, 3.0);
    } else if (element === MagicElement.Wind) {
      for (const unit of opponents) {
        if (!unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider ||
            Math.abs(unit.x - x) > 16.0 || unit.knockbackRecovery > 0) continue;
        unit.knockbackVelocity = mage.facing * 135.0 * this._shieldRecoil(unit);
        unit.knockbackTimer = 0.38;
        unit.knockbackRecovery = 0.7;
        unit.blastLiftDuration = 0.28;
        unit.blastLiftTimer = 0.28;
        unit.blastLiftHeight = 5.0;
        unit.drawing = false;
        unit.chargeDistance = 0.0;
      }
      this._addPopup(x, y - 16.0, '击退');
    }
    this._emit('magic_cast', {
      element,
      side,
      x,
      y,
      laneOffset: mage.effectLaneOffset,
      fromX: mage.x,
      fromY: mage.groundY,
      fromLaneOffset: mage.laneOffset ?? 0,
      facing: mage.facing || (mage.leftSide ? 1 : -1),
      spectating: Boolean(mage.spectating),
      attack: true,
    });
  }

  _pulseElementalTerrain() {
    for (let side = 0; side < 2; side++) {
      const element = this.elementalTerrain[side];
      if (element !== MagicElement.Poison && element !== MagicElement.Thunder && element !== MagicElement.Wind) continue;
      const center = ELEMENTAL_TERRAIN_CENTERS[side];
      const enemy = side === 0 ? this.rightTeam : this.leftTeam;
      if (element === MagicElement.Wind) {
        this._emit('magic_cast', { element, side, x: center, y: this.terrainY[center], terrain: true });
      }
      for (const unit of enemy) {
        if (!unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider || unit.tornado.lift ||
            unit.thrownToCastle || Math.abs(unit.x - center) > ELEMENTAL_TERRAIN_RADIUS) continue;
        if (element === MagicElement.Poison) {
          applyPoisonStack(unit, 1, 4.0, 2);
        } else if (element === MagicElement.Thunder) {
          this._damageUnit(unit, 7, side === 0, true, false);
          this._emit('magic_cast', { element, side, x: unit.x, y: this._hitY(unit), laneOffset: unit.laneOffset, terrain: true });
        } else if (unit.knockbackRecovery <= 0.0) {
          unit.knockbackVelocity = (side === 0 ? 1 : -1) * 65 * this._shieldRecoil(unit);
          unit.knockbackTimer = 0.24;
          unit.knockbackRecovery = 0.65;
          unit.drawing = false;
          unit.chargeDistance = 0.0;
        }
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
          tryHawkeGateIntercept(this, ar, targetSide)
        ) {
          ar.active = true;
          ar.deflectTtl = 0.5;
          ar.vx = -ar.vx * 0.25;
          ar.vy = -36.0;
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

        // Roofs intercept enemy fire; a solid earth wall intercepts low shots from either side.
        for (let c = 0; c < this.covers.length; c++) {
          const cover = this.covers[c];
          if (cover.hp <= 0 || (!cover.isEarthWall && cover.leftSide === ar.fromLeft)) continue;
          const coverCol = clampCol(cover.x);
          const groundY = this.terrainY[coverCol];
          const roofY = groundY - 27;
          if (cover.isEarthWall) {
            if (Math.abs(ar.x - cover.x) > EARTH_WALL_HALF_WIDTH || ar.y < groundY - EARTH_WALL_HEIGHT || ar.y > groundY) continue;
          } else {
            if (ar.vy <= 0.0 || Math.abs(ar.x - cover.x) > 10.0 || ar.y < roofY || ar.y > roofY + 5.0) continue;
          }
          const damage = ar.kind === ArrowKind.Boulder ? 55 : ar.kind === ArrowKind.Fire ? 30 : 8;
          this._damageObject(cover, damage, ar.fromDragon || cover.leftSide === ar.fromLeft ? null : ar.fromLeft ? 0 : 1, ar.x, ar.y);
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

        // Check hit against Dragon Boss（受击范围已同步放大 180%）
        if (
          !ar.fromDragon &&
          this.dragon.alive &&
          Math.abs(ar.x - this.dragon.x) <= 32.0 &&
          Math.abs(ar.y - this.dragon.y) <= 18.0
        ) {
          ar.active = false;
          const ddmg = ar.kind === ArrowKind.Boulder ? 65 : ar.kind === ArrowKind.Fire ? 34 : 24;
          this._damageDragonBoss(ddmg, ar.fromLeft ? 0 : 1, ar.x, ar.y);
          this._addParticles(ar.x, ar.y, ar.kind === ArrowKind.Boulder ? 14 : 6);
          if (ar.fromLeft) this._addScore(25);
          if (this.dragon.alive && this.sfxHitCd <= 0.0) {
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
          if (arrow && !ar.sniper && !flying && tg.role !== Role.Shield) {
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
          const attackerSide = ar.fromLeft ? 0 : 1;
          const element = ARROW_MAGIC_ELEMENT[ar.kind];
          if (element !== undefined && !ar.fromDragon && victim.hp < previousHp) {
            this._emit('element_impact', { element, side: attackerSide, x: victim.x, y: ar.y, laneOffset: victim.laneOffset });
          }
          if (ar.kind === ArrowKind.Thunder && !ar.fromDragon) {
            triggerChainLightning(this, attackerSide, victim, previousHp - victim.hp);
          }
          if (arrow) {
            onArrowImpactUnit(this, ar, victim, previousHp);
          }
          const poisonArrow = ar.kind === ArrowKind.Poison && this.getCommander(attackerSide) !== 'vick';
          const shieldTicks = victim.alive && !ar.fromDragon && victim.role === Role.Shield && (ar.kind === ArrowKind.Fire || poisonArrow)
            ? this._shieldElementalArrowTicks(victim, poisonArrow ? 5 : 3)
            : 0;
          if (
            victim.alive &&
            (victim.hp < previousHp || shieldTicks > 0) &&
            !ar.fromDragon
          ) {
            if (ar.kind === ArrowKind.Fire) {
              if (victim.burnTicks === 0) victim.burnTickTimer = 1.0;
              victim.burnTicks = shieldTicks ? Math.max(victim.burnTicks, shieldTicks) : 3;
            } else if (ar.kind === ArrowKind.Ice) {
              this._applyIceHit(victim);
            } else if (ar.kind === ArrowKind.Earth) {
              victim.attackSlowTimer = Math.max(victim.attackSlowTimer, 2.5);
            } else if (ar.kind === ArrowKind.Wind) {
              if (victim.role !== Role.DragonRider && !victim.tornado.lift && !victim.thrownToCastle && victim.knockbackRecovery <= 0) {
                victim.knockbackVelocity = (ar.fromLeft ? 1 : -1) * 78 * this._shieldRecoil(victim);
                victim.knockbackTimer = 0.24;
                victim.knockbackRecovery = 0.7;
                victim.drawing = false;
                victim.chargeDistance = 0;
              }
            } else if (poisonArrow) {
              if (victim.poisonTicks === 0) victim.poisonTickTimer = 1.0;
              victim.poisonTicks = shieldTicks ? Math.max(victim.poisonTicks, shieldTicks) : 5;
              victim.poisonDmg = Math.max(victim.poisonDmg || 0, 2);
              this._addPopup(victim.x, this._hitY(victim) - 16.0, '中毒');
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
        if (cov.ttl >= 0) {
          cov.ttl = Math.max(0, cov.ttl - dt);
          if (cov.ttl === 0) cov.hp = 0;
        }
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
    this._updateDragonFires(dt);
    const dragon = this.dragon;
    if (!dragon.alive) return;
    dragon.hurtFlash = Math.max(0, dragon.hurtFlash - dt);
    dragon.fireFlash = Math.max(0, dragon.fireFlash - dt);
    dragon.bobPhase += dt * 3.4;
    if (dragon.firePhase && dragon.firePhase !== 'idle') {
      this._updateDragonFire(dt);
      return;
    }
    if (dragon.grabPhase !== 'idle') {
      dragon.grabPhase = 'idle';
      dragon.grabSerial = -1;
    }
    if (this._updateDragonSwoop(dt)) return;

    dragon.x = Math.max(55, Math.min(345, dragon.x + dragon.vx * dt));
    if (dragon.x === 55) dragon.vx = Math.abs(dragon.vx);
    if (dragon.x === 345) dragon.vx = -Math.abs(dragon.vx);
    dragon.y += (82 + Math.sin(dragon.bobPhase) * 14 - dragon.y) * Math.min(1, dt * 4);
    dragon.y = Math.max(dragon.y, this._dragonMinY(dragon.x));
    dragon.laneOffset *= Math.max(0, 1 - dt * 2);
    dragon.fireTimer -= dt;
    if (dragon.fireTimer > 0) return;

    const cluster = this._findDensestDragonCluster(32, 14, 1);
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
    dragon.fireElement = elements[this._nextRand() % elements.length];
    dragon.fireDir = fireX < dragon.x ? -1 : 1;
    dragon.vx = dragon.fireDir * 44;
    dragon.fireX = fireX;
    dragon.fireLane = fireLane;
    dragon.fireY = this.terrainY[clampCol(fireX)];
    dragon.fireRadius = 32;
    dragon.fireLaneRadius = 14;
    dragon.firePhase = 'windup';
    dragon.firePhaseTimer = 0.42;
    dragon.fireDuration = 0.95;
    dragon.fireTickTimer = 0;
    dragon.fireIgnited = false;
  }

  _updateDragonFire(dt) {
    const dragon = this.dragon;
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
      dragon.y = Math.max(dragon.y, this._dragonMinY(dragon.x));
      dragon.laneOffset += (dragon.fireLane * 0.55 - dragon.laneOffset) * Math.min(1, dt * 3.5);
      dragon.fireY = this.terrainY[clampCol(dragon.fireX)];

      if (dragon.firePhaseTimer <= 0) {
        dragon.firePhase = 'breath';
        dragon.fireDuration = 0.95;
        dragon.firePhaseTimer = 0.95;
        dragon.fireFlash = 0.95;
        dragon.fireTickTimer = 0.14;
        dragon.fireIgnited = false;
        this._emit('dragon_fire', {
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
    dragon.y = Math.max(dragon.y, this._dragonMinY(dragon.x));
    dragon.fireY = this.terrainY[clampCol(dragon.fireX)];

    dragon.fireTickTimer -= dt;
    if (!dragon.fireIgnited && dragon.fireTickTimer <= 0) {
      dragon.fireIgnited = true;
      const elem = dragon.fireElement || 'fire';
      const radius = dragon.fireRadius;
      const laneRadius = dragon.fireLaneRadius;
      const troops = [...this.leftTeam, ...this.rightTeam];
      const thunderHits = [];

      if (elem === 'thunder') {
        this.shakeFrames = Math.max(this.shakeFrames, 6);
        this._emit('thunder', { side: -1, x: dragon.fireX, y: dragon.fireY, laneOffset: dragon.fireLane, color: 0xa78bfa });
      }

      let hitCount = 0;
      for (const unit of troops) {
        if (!this._dragonCanGrab(unit)) continue;
        const distance = Math.hypot((unit.x - dragon.fireX) / radius, (unit.laneOffset - dragon.fireLane) / laneRadius);
        if (distance > 1) continue;
        hitCount++;
        if (elem === 'ice') {
          this._damageUnit(unit, Math.round(16 - 6 * distance), false, false, false, false, false);
          if (unit.alive) this._applyIceHit(unit);
        } else if (elem === 'poison') {
          this._damageUnit(unit, Math.round(14 - 5 * distance), false, false, false, false, false);
          if (unit.alive) {
            if (unit.poisonTicks === 0) unit.poisonTickTimer = 1.0;
            unit.poisonTicks = Math.max(unit.poisonTicks, 5);
            unit.poisonDmg = Math.max(unit.poisonDmg || 0, 4);
          }
        } else if (elem === 'thunder') {
          this._damageUnit(unit, Math.round(22 - 8 * distance), false, false, false, false, false);
          if (unit.alive) {
            unit.paralyzeTimer = Math.max(unit.paralyzeTimer, 0.9);
          }
          if (thunderHits.length < 4) thunderHits.push(unit);
        } else {
          this._damageUnit(unit, Math.round(20 - 8 * distance), false, false, false, false, false);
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
          this._emit('chain_lightning', {
            x1: a.x, y1: a.groundY - 12, lane1: a.laneOffset,
            x2: b.x, y2: b.groundY - 12, lane2: b.laneOffset,
            color: 0xa78bfa,
          });
        }
      }

      if (hitCount > 0) {
        if (elem === 'ice') this._addPopup(dragon.fireX, dragon.fireY - 22, '寒冰吐息');
        else if (elem === 'poison') this._addPopup(dragon.fireX, dragon.fireY - 22, '剧毒吐息');
        else if (elem === 'thunder') this._addPopup(dragon.fireX, dragon.fireY - 22, '雷霆吐息');
      }

      const zoneDuration = elem === 'poison' ? 6.5 : elem === 'thunder' ? 5.0 : 6.0;
      this._spawnDragonFire(dragon.fireX, dragon.fireLane, radius, laneRadius, zoneDuration, elem);
      this._emit('dragon_fire_impact', {
        side: -1, boss: true,
        element: elem,
        x: dragon.fireX, y: dragon.fireY, laneOffset: dragon.fireLane,
        radius, laneRadius,
      });
    }

    if (dragon.firePhaseTimer <= 0) {
      dragon.firePhase = 'idle';
      dragon.fireTimer = 2.8 + this._randUnit() * 1.4;
    }
  }

  _spawnDragonFire(x, laneOffset, radius, laneRadius, duration = 6.0, element = 'fire') {
    let slot = null;
    let oldest = this.dragonFires[0];
    for (const z of this.dragonFires) {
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

  _updateDragonFires(dt) {
    if (!this.dragonFires) return;
    for (const z of this.dragonFires) {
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
      for (const team of [this.leftTeam, this.rightTeam]) {
        for (let i = 0; i < TEAM_SIZE; i++) {
          const unit = team[i];
          if (!this._dragonCanGrab(unit)) continue;
          const dist = Math.hypot((unit.x - z.x) / z.radius, (unit.laneOffset - z.laneOffset) / z.laneRadius);
          if (dist > 1) continue;
          if ((unit._dragonFireTickedAt ?? -10) >= this.battleTime - 0.42) continue;
          unit._dragonFireTickedAt = this.battleTime;
          if (elem === 'ice') {
            const dmg = Math.max(2, Math.round(4 - 2 * dist));
            this._damageUnit(unit, dmg, false, false, false, false, false);
            if (unit.alive) {
              unit.iceSlowTimer = Math.max(unit.iceSlowTimer, 2.0);
              unit.attackSlowTimer = Math.max(unit.attackSlowTimer, 1.5);
              if (dist <= 0.55 && unit.freezeTimer <= 0 && unit.freezeImmuneTimer <= 0) {
                unit.freezeTimer = 1.6;
              }
            }
          } else if (elem === 'poison') {
            const dmg = Math.max(2, Math.round(5 - 2 * dist));
            this._damageUnit(unit, dmg, false, false, false, false, false);
            if (unit.alive) {
              if (unit.poisonTicks === 0) unit.poisonTickTimer = 1.0;
              unit.poisonTicks = Math.max(unit.poisonTicks, 4);
              unit.poisonDmg = Math.min(7, Math.max(unit.poisonDmg || 0, 4) + (dist <= 0.55 ? 1 : 0));
            }
          } else if (elem === 'thunder') {
            const dmg = Math.max(3, Math.round(6 - 2 * dist));
            this._damageUnit(unit, dmg, false, false, false, false, false);
            if (unit.alive) {
              unit.paralyzeTimer = Math.max(unit.paralyzeTimer, 0.35);
              if (!strikeTarget) strikeTarget = unit;
            }
          } else {
            const dmg = Math.max(3, Math.round(7 - 3 * dist));
            this._damageUnit(unit, dmg, false, false, false, false, false);
            if (unit.alive) {
              if (unit.burnTicks === 0) unit.burnTickTimer = 1.0;
              unit.burnTicks = Math.max(unit.burnTicks, 2);
            }
          }
        }
      }
      if (elem === 'thunder' && z.strikeCount % 3 === 0 && strikeTarget && strikeTarget.alive) {
        this._emit('thunder', {
          side: -1, x: strikeTarget.x, y: strikeTarget.groundY,
          laneOffset: strikeTarget.laneOffset, color: 0xc084fc,
        });
        this._damageUnit(strikeTarget, 6, false, false, false, false, false);
      }
    }
  }

  _dragonCanGrab(unit) {
    return unit.alive && unit.garrisonSlot < 0 && unit.role !== Role.DragonRider &&
      !unit.thrownToCastle && unit.tornado.lift === 0;
  }

  // boss 飞行高度上限：不得超过弓箭射程（y 最小值 = 地面 - 弓射程）
  _dragonMinY(x) {
    return this.terrainY[clampCol(Math.floor(x))] - BASE_RANGE[Role.Bow];
  }

  // 弓兵/术士集火 boss：boss 存活且在本方射程内
  _bossFocus(a) {
    return this.dragon.alive && (a.role === Role.Bow || a.role === Role.Mage) &&
      a.garrisonSlot < 0 && Math.abs(this.dragon.x - a.x) <= BASE_RANGE[a.role] * 1.05;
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
      this._tryThrowToStands(target);
    }
  }

  _tryThrowToStands(unit, fromTroll = false) {
    if (this._randUnit() >= 0.22) return false;
    const flight = unit.tornado;
    const side = this._randUnit() < 0.5 ? -1 : 1;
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
    return true;
  }

  _updateStandThrow(unit, dt) {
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
    unit.groundY = this._unitGroundY(unit);
    toss.y = apex + 0.5 * GRAVITY * (toss.time - riseTime) ** 2;
    flight.lift = Math.max(0.01, unit.groundY - toss.y);
    if (progress === 1) {
      this._emit('stand_land', { x: unit.x, y: STAND_GAME_Y, laneOffset: STAND_LANE, stands: true });
      this._leaveField(unit);
    }
  }

  _leaveField(unit) {
    const team = unit.leftSide ? this.leftTeam : this.rightTeam;
    const index = team.indexOf(unit);
    if (index < 0) return;

    const { x, groundY, laneOffset, role, leftSide, isTroll, hp, maxHp,
      spawnSerial, level, arrowElement, magicElement, shotCount, reloadTimer, drawDuration } = unit;
    const { drift, standThrow } = unit.tornado;
    resetUnit(unit);
    Object.assign(unit, { x, groundY, laneOffset: laneOffset + drift, role, leftSide, isTroll, hp, maxHp, spawnSerial, spectating: true });
    if (role === Role.Bow || role === Role.Mage) {
      Object.assign(unit, { level, arrowElement, magicElement, shotCount, reloadTimer, drawDuration });
    }
    unit.tornado.standThrow = { ...standThrow, active: false };
    this.fieldSpectators.push(unit);
    team[index] = createUnit();
  }

  _updateFieldSpectators(dt) {
    for (const unit of this.fieldSpectators) {
      if (!unit.alive || (unit.role !== Role.Bow && unit.role !== Role.Mage)) continue;
      unit.attackFlash = Math.max(0, unit.attackFlash - dt);
      const attackStep = dt * this._attackRate(unit);
      unit.reloadTimer = Math.max(0, unit.reloadTimer - attackStep);
      const opponents = unit.leftSide ? this.rightTeam : this.leftTeam;
      const target = this._unitPosture(unit) === Posture.Retreat ? null : this._chooseTarget(unit, opponents, false);
      if (!target) {
        unit.drawing = false;
        continue;
      }
      unit.effectX = target.x;
      unit.effectLaneOffset = target.laneOffset + target.tornado.drift;
      unit.facing = target.x >= unit.x ? 1 : -1;
      if (unit.role === Role.Mage) {
        if (unit.reloadTimer === 0) this._castMageAttack(unit, target, opponents);
        continue;
      }
      if (unit.drawing) {
        unit.drawTimer += attackStep;
        if (unit.drawTimer >= unit.drawDuration) {
          this._fireFrom(unit, false, false, target);
          unit.drawing = false;
          unit.attackFlash = 0.24;
          unit.reloadTimer = Math.max(0.1, ATTACK_INTERVAL[Role.Bow] - unit.drawDuration);
        }
      } else if (unit.reloadTimer === 0) {
        unit.drawing = true;
        unit.drawTimer = 0;
        this._computeShotFor(unit, false, false, target);
      }
    }
  }

  _landThrownUnit(unit, damage, creditEnemy, swoop = false) {
    const flight = unit.tornado;
    unit.deployDust = 0.35;
    this._emit('dragon_land', { x: unit.x, y: unit.groundY, laneOffset: unit.laneOffset + flight.drift, swoop });
    if (this.state === RunState.Fighting) this._damageUnit(unit, damage,
      creditEnemy && !unit.leftSide, false, false, false, creditEnemy);
  }

  _findDensestDragonCluster(radius, laneRadius, minCount = 1) {
    const troops = [...this.leftTeam, ...this.rightTeam];
    const crowd = troops.filter(unit => this._dragonCanGrab(unit));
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
      const distToDragon = Math.abs(finalX - this.dragon.x);
      if (!best || finalCount > best.score || (finalCount === best.score && distToDragon < best.distToDragon)) {
        best = {
          score: finalCount,
          x: finalX,
          laneOffset: finalLane,
          groundY: this.terrainY[clampCol(finalX)],
          unit,
          distToDragon,
        };
      }
    }
    return best;
  }

  _findDragonSwoopCluster() {
    return this._findDensestDragonCluster(72, 24, 4);
  }

  _updateDragonSwoop(dt) {
    const dragon = this.dragon;
    dragon.swoopTimer -= dt;
    if (dragon.swoopPhase === 'idle') {
      if (dragon.swoopTimer > 0) return false;
      const cluster = this._findDragonSwoopCluster();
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
      const ascendY = Math.max(this._dragonMinY(dragon.x), 56);
      dragon.y += (ascendY - dragon.y) * Math.min(1, dt * 4.2);
      dragon.laneOffset += (dragon.swoopLane * 0.6 - dragon.laneOffset) * Math.min(1, dt * 3.5);
      if (dragon.swoopPhaseTimer <= 0) {
        dragon.swoopPhase = 'dive';
        dragon.swoopPhaseTimer = 1.6;
        this._emit('gust_shift', { windTarget: dir * 0.9 });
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
      const pullTargetY = Math.max(this._dragonMinY(dragon.x), 74);
      dragon.y = Math.max(pullTargetY, dragon.y - 145 * dt);
      if (dragon.swoopPhaseTimer <= 0) {
        dragon.swoopPhase = 'idle';
      }
      return true;
    }

    // 'dive' phase: high-speed angled swoop into the target cluster
    dragon.swoopPhaseTimer = Math.max(0, (dragon.swoopPhaseTimer ?? 1.6) - dt);
    const targetY = this.terrainY[clampCol(dragon.swoopX)] - 24;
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
    dragon.swoopTimer = 10 + this._randUnit() * 5;
    dragon.fireFlash = 0.55;
    this.shakeFrames = Math.max(this.shakeFrames, 10);

    const troops = [...this.leftTeam, ...this.rightTeam];
    let launched = 0;
    for (const victim of troops) {
      if (!this._dragonCanGrab(victim)) continue;
      const ox = (victim.x - dragon.swoopX) / radius;
      const oz = (victim.laneOffset - dragon.swoopLane) / laneRadius;
      const distance = Math.hypot(ox, oz);
      if (distance > 1) continue;
      this._damageUnit(victim, Math.round(18 - 8 * distance), false, false, false, false, false);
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
      this._emit('dragon_grab', { x: victim.x, y: victim.groundY - 12, laneOffset: victim.laneOffset, rider: false, swoop: true });
      launched++;
    }
    if (launched > 0) {
      this._addPopup(dragon.swoopX, this.terrainY[clampCol(dragon.swoopX)] - 46, `俯冲卷起 ×${launched}`);
    }
    this._emit('dragon_swoop', {
      side: -1, boss: true, x: dragon.swoopX, y: this.terrainY[clampCol(dragon.swoopX)],
      laneOffset: dragon.swoopLane, radius, laneRadius, dir,
      sourceX: dragon.x, sourceY: dragon.y, sourceLane: dragon.laneOffset,
      launched, tornado: false,
    });
    return true;
  }

  cycleWeather(targetWeather = null) {
    const next = targetWeather === null
      ? WEATHER_KINDS[(WEATHER_KINDS.indexOf(this.weather) + 1) % WEATHER_KINDS.length]
      : migrateWeatherKind(targetWeather);
    if (!WEATHER_KINDS.includes(next)) return;
    const prevWeather = this.weather;
    if (prevWeather === WeatherKind.Earthquake && next !== WeatherKind.Earthquake) {
      this._stopEarthquake();
    }
    this.weather = next;
    this.weatherTimer = 14.0 + this._randUnit() * 6.0;
    if (next === WeatherKind.Earthquake) {
      this.terrainShift = null;
    }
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
    else if (weather === WeatherKind.Storm) this._showBanner('雷暴来袭！落雷会连锁触电', 1.2);
    else if (weather === WeatherKind.MeteorShower) this._showBanner('陨石雨降临! 随机爆炸', 1.3);
    else if (weather === WeatherKind.Snow) this._showBanner('大雪纷飞! 双方攻速降低', 1.2);
    else if (weather === WeatherKind.Tornado) this._showBanner('龙卷风来袭！小心被卷上天空', 1.3);
    else if (weather === WeatherKind.Dragon) this._showBanner('巨龙来袭！巨龙已加入战场', 1.6);
    else if (weather === WeatherKind.Earthquake) this._showBanner('地动山摇！地形持续随机升降', 1.4);
    if (weather === WeatherKind.Rain || weather === WeatherKind.Storm) {
      this._emit('rain', {});
    }
    if (weather === WeatherKind.Dragon && !this.dragon.alive) {
      const hp = 6000; // boss 血量 6000（巨龙来袭天气入场同值）
      this.dragon = createDragonState(hp, true);
      this._addPopup(this.dragon.x, this.dragon.y - 14, '巨龙降临');
      this._emit('explosion', { x: this.dragon.x, y: this.dragon.y, dragonBoss: true });
    }
  }

  _pickRandomWeather(currentWeather = -1) {
    if (this._randUnit() < 0.4) return WeatherKind.Clear;
    const candidates = WEATHER_KINDS.filter(weather =>
      weather !== WeatherKind.Clear &&
      weather !== currentWeather &&
      !(weather === WeatherKind.Dragon && this.dragon.alive));
    return candidates[this._nextRand() % candidates.length];
  }

  _canWeatherLightningHit(unit) {
    return unit.alive && unit.garrisonSlot < 0 && !isOutsideField(unit) && this._airExposed(unit);
  }

  _shockWeatherUnit(unit, damage) {
    const dealt = Math.min(damage, unit.hp);
    unit.hp -= dealt;
    unit.hurtFlash = 0.25;
    this._combatNumber(unit, dealt, 'magic');
    if (unit.hp === 0) {
      this._loseUnit(unit, false);
    } else {
      unit.paralyzeTimer = Math.max(unit.paralyzeTimer, 0.45);
    }
  }

  _updateWeather(dt) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0.0 && !(this.sandboxConfig && this.sandboxConfig.weather >= 0)) {
      this.weatherTimer = 14.0 + this._randUnit() * 6.0;
      const prevWeather = this.weather;
      this.weather = this._pickRandomWeather(prevWeather);
      if (this.weather !== prevWeather) {
        this._announceWeather(this.weather);
        onWeatherChanged(this, this.weather, false, -1);
      }
    }
    this._updateTerrainShift(dt);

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

        const struck = new Set();
        let origin = null;
        let closest = Infinity;
        for (const team of [this.leftTeam, this.rightTeam]) {
          for (const unit of team) {
            const distance = Math.abs(unit.x - this.lightningX);
            if (distance > 16.0 || !this._canWeatherLightningHit(unit)) continue;
            struck.add(unit);
            if (distance < closest) {
              origin = unit;
              closest = distance;
            }
            this._shockWeatherUnit(unit, 22);
          }
        }
        if (origin) triggerChainLightning(this, null, origin, 22, struck);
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
              const nextX = Math.max(42.0, Math.min(358.0, u.x + push * 6.0 * (1.0 - dist / (m.radius + 4.0))));
              if (u.role === Role.DragonRider || u.tornado.lift >= EARTH_WALL_HEIGHT) u.x = nextX;
              else this._moveGroundUnit(u, nextX);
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
            this._leaveField(unit);
            continue;
          }
          this._landThrownUnit(unit, riderGrab ? 16 : 22, riderGrab);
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
          this._landThrownUnit(unit, 6, false, true);
          unit.laneOffset = Math.max(-16, Math.min(16, unit.laneOffset + flight.drift));
          flight.drift = 0;
        }
        unit.groundY = this._unitGroundY(unit);
        unit.vx = 0;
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
        if (flight.slot >= 0 && flight.lift >= 42 && this.state === RunState.Fighting && this._tryThrowToStands(unit)) continue;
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
            this._leaveField(unit);
            continue;
          }
          unit.laneOffset += flight.drift;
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

  setCrowdStonesEnabled(enabled) {
    this.crowdStonesEnabled = Boolean(enabled);
    if (!this.crowdStonesEnabled) {
      for (const stone of this.crowdStones) {
        stone.active = false;
        stone.restTime = 0.0;
        stone.releasePoint = null;
      }
      this.crowdStoneTimer = 0.2;
    }
  }

  _updateCrowdStones(dt) {
    if (!this.crowdStonesEnabled) return;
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

  _updatePriestUnit(p, team, _side, dt) {
    const pc = this._reworkCfg.priest;
    p.protectionCooldown = 999;
    p.wallCooldown = 999;
    p.atkBuffCooldown = 999;
    p._bPriestAtkCd = Math.max(0, (p._bPriestAtkCd || 0) - dt);
    p._bPriestMoveCd = Math.max(0, (p._bPriestMoveCd || 0) - dt);
    p._bPriestRangeCd = Math.max(0, (p._bPriestRangeCd || 0) - dt);
    if (p.reloadTimer > 0) return;

    const allies = [];
    for (let j = 0; j < TEAM_SIZE; j++) {
      const ally = team[j];
      if (!ally.alive || ally.garrisonSlot >= 0 || ally === p) continue;
      if (Math.abs(ally.x - p.x) <= pc.supportRange) allies.push(ally);
    }
    if (allies.length === 0) return;

    if (p.cleanseCooldown <= 0) {
      const debuffed = allies.filter((a) => this._hasDebuff && this._hasDebuff(a));
      if (debuffed.length > 0) {
        const count = Math.min(pc.maxBuffTargets, debuffed.length);
        for (let i = 0; i < count; i++) this._cleanseUnit(debuffed[i]);
        p.cleanseCooldown = pc.cleanseCooldown;
        p.reloadTimer = pc.attackInterval;
        return;
      }
    }
    if (p.healCooldown <= 0) {
      let wounded = null;
      for (const ally of allies) {
        if (ally.healLockout > 0 || ally.hp >= ally.maxHp * 0.85) continue;
        if (!wounded || ally.hp / ally.maxHp < wounded.hp / wounded.maxHp) wounded = ally;
      }
      if (wounded) {
        this._healUnit(wounded, pc.healAmount, p);
        wounded.healLockout = pc.healLockout;
        wounded.healFlash = 0.4;
        p.healCooldown = pc.healCooldown;
        p.reloadTimer = pc.attackInterval;
        return;
      }
    }
    if (p._bPriestAtkCd <= 0) {
      let buffed = 0;
      for (const ally of allies) {
        if (buffed >= pc.maxBuffTargets) break;
        ally._bAtkBuffTimer = Math.max(ally._bAtkBuffTimer || 0, pc.atkSpdDuration);
        buffed++;
      }
      if (buffed > 0) {
        p._bPriestAtkCd = pc.atkSpdCooldown;
        p.reloadTimer = pc.attackInterval;
        return;
      }
    }
    if (p._bPriestMoveCd <= 0) {
      let buffed = 0;
      for (const ally of allies) {
        if (buffed >= pc.maxBuffTargets) break;
        ally._bMoveBuffTimer = Math.max(ally._bMoveBuffTimer || 0, pc.moveSpdDuration);
        buffed++;
      }
      if (buffed > 0) {
        p._bPriestMoveCd = pc.moveSpdCooldown;
        p.reloadTimer = pc.attackInterval;
        return;
      }
    }
    if (p._bPriestRangeCd <= 0) {
      let buffed = 0;
      for (const ally of allies) {
        if (buffed >= pc.maxBuffTargets) break;
        ally._bRangeBuffTimer = Math.max(ally._bRangeBuffTimer || 0, pc.rangeDuration);
        buffed++;
      }
      if (buffed > 0) {
        p._bPriestRangeCd = pc.rangeCooldown;
        p.reloadTimer = pc.attackInterval;
      }
    }
  }

  _updateReworkUnits(dt) {
    if (!this._reworkCfg) return;
    for (let side = 0; side < 2; side++) {
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive) continue;
        if (this._reworkCfg.disableShield) {
          u.protectionHp = 0;
          u.protectionTimer = 0;
          u.protectionCooldown = 999;
        }
        u._bAtkBuffTimer = Math.max(0, (u._bAtkBuffTimer || 0) - dt);
        u._bMoveBuffTimer = Math.max(0, (u._bMoveBuffTimer || 0) - dt);
        u._bRangeBuffTimer = Math.max(0, (u._bRangeBuffTimer || 0) - dt);
        if (u.role === Role.Priest || (u.role === Role.Mage && u._mageClass === 'priest')) {
          this._updatePriestUnit(u, team, side, dt);
        } else if (u.role === Role.Warlock) {
          u.healCooldown = 999;
          u.cleanseCooldown = 999;
          u.wallCooldown = 999;
          u.atkBuffCooldown = 999;
        }
        const prev = this._prevReload.get(u) ?? 0;
        const curr = u.reloadTimer || 0;
        if (curr > prev + 0.12 && !u.isTroll && (u._bAtkBuffTimer || 0) > 0) {
          u.reloadTimer = Math.max(0.08, curr * this._reworkCfg.priest.atkSpdIntervalMult);
        }
        this._prevReload.set(u, u.reloadTimer || 0);
      }
    }
    if (this._reworkCfg.maxTornadoes && Array.isArray(this.tornadoes)) {
      let activeCount = 0;
      for (let i = 0; i < this.tornadoes.length; i++) {
        const tn = this.tornadoes[i];
        if (!tn || !tn.active) continue;
        activeCount++;
        if (activeCount > this._reworkCfg.maxTornadoes) {
          tn.active = false;
        } else if (this._reworkCfg.tornadoExtraDecay) {
          tn.life = Math.max(0, (tn.life || 0) - this._reworkCfg.tornadoExtraDecay * dt);
          if (tn.life <= 0) tn.active = false;
        }
      }
    }
  }

  update(dt, autoAdvanceRound = true) {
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
      if (this.dragonSlayerBuff.timer > 0) this.dragonSlayerBuff.timer = Math.max(0, this.dragonSlayerBuff.timer - dt);
      this._updateForestSign();
      if (previousTime < FEVER_TIME && this.battleTime >= FEVER_TIME) {
        this._showBanner('燃起来吧！', 2.0);
      }
      this._updateCommanders(dt);
      this._updateStrategies(dt);
      updateCommandersRuntime(this, dt);
      if (Math.floor(previousTime / 2) < Math.floor(this.battleTime / 2)) this._pulseElementalTerrain();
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
      this._updateReworkUnits(dt);
      this._updateDragon(dt);
      this._updateFieldSpectators(dt);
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
    } else {
      // Let displayed skill durations finish during settlement without running combat effects.
      for (const commander of this.commanderState) {
        commander.skillActiveTimer = Math.max(0, commander.skillActiveTimer - dt);
      }
      this.stateTimer = Math.max(0, this.stateTimer - dt);
      if (autoAdvanceRound && this.stateTimer === 0) {
        const next = this.prepareRematch();
        this.startRound(next.round, next.commanders);
      }
    }
  }
}
