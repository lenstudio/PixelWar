import {
  TOP_Y,
  TEAM_SIZE,
  CASTLE_MAX_HP,
  MAX_ARROWS,
  MAX_STUCK_ARROWS,
  MAX_PARTICLES,
  MAX_POPUPS,
  MAX_BLASTS,
  WIND_STREAK_COUNT,
  RAIN_COUNT,
  FEVER_TIME,
  DRAGON_BREATH_RADIUS,
  RunState,
  ROLE_COUNT,
  getRoleMasteryProgress,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  MAX_METEORS,
  MAX_TORNADOES,
  Strategy,
  WeatherKind,
} from './constants.js';
import {
  getCommanderById,
  pickRandomCommanderId,
  getCommanderSkillStatus,
  getCommanderHudState,
  castCommanderSkill,
  initRoundCommanders,
  updateCommandersRuntime,
  getEffectiveWind,
} from './commander-runtime.js';
import { getProductionReworkConfig } from './balance-rules.js';
import {
  BASE_RALLY_THRESHOLD,
  CASTLE_UPGRADE_HP,
  DIFFICULTIES,
  createAirdrop,
  createDragonState,
  createForestSign,
  createRoundStats,
  exportSimState,
  importSimState,
  initSimFields,
  normalizeSandbox,
} from './simulation/state.js';
import {
  airExposed,
  attackEarthWall,
  buildEarthquakeTarget,
  carveCrater,
  damageForestSign,
  earthWallBetween,
  generateTerrain,
  getAirdropRewardName,
  getVisualY,
  hitY,
  moveGroundUnit,
  smoothTerrain,
  startEarthquakeWave,
  stopEarthquake,
  syncGroundHeights,
  terrainMoveSpeed,
  unitGroundY,
  updateAirdrop,
  updateForestSign,
  updateTerrainShift,
} from './simulation/terrain.js';
import {
  addParticles,
  addPopup,
  announceWeather,
  canWeatherLightningHit,
  cycleWeather,
  getActionStatus,
  pickRandomWeather,
  pulseElementalTerrain,
  setCrowdStonesEnabled,
  shockWeatherUnit,
  showBanner,
  spawnBlast,
  spawnTornado,
  triggerCastleFireRain,
  triggerGustShift,
  triggerTornado,
  triggerVolleyBoost,
  updateCrowdStones,
  updateEffects,
  updateTornadoFlights,
  updateWeather,
} from './simulation/weather.js';
import {
  applyManualOrder,
  applyRulesConfig,
  applyTrollReworkHp,
  cancelQueuedRecruit,
  cancelTraining,
  cmdMod,
  cmdProfile,
  committedPopulation,
  deployTeam,
  getRecruitStatus,
  getRolePosture,
  getUpgradeStatus,
  initializeGuard,
  initializeUnit,
  isRallyingUnit,
  recordRoleProduction,
  recruitUnit,
  resolveReworkSubclasses,
  roleCost,
  roleLimit,
  setCustomReworkConfig,
  setFormation,
  setManualOrder,
  setRoleOrder,
  setRulesMode,
  trainingCount,
  trainingTime,
  unitMaxHp,
  unitPosture,
  unitRallyTargetX,
  updateCommanders,
  updateRallyPosition,
  updateReinforcements,
  updateRoleOrders,
  upgrade,
  usedPopulation,
} from './simulation/economy.js';
import {
  activateStrategy,
  addStrategyPoints,
  ambushSlots,
  castRainDance,
  getStrategyStatus,
  releaseArrowRain,
  releaseThunder,
  summonAmbush,
  summonCraftsman,
  summonTroll,
  thunderTarget,
  trollSlot,
  updateFireWall,
  updateStrategies,
  updateStrategyPulses,
} from './simulation/strategies.js';
import {
  applyIceHit,
  attackCastle,
  attackRate,
  attackRange,
  breathRadius,
  castMageAttack,
  chooseTarget,
  cleanseUnit,
  closeBowThreat,
  combatNumber,
  damageCastle,
  damageObject,
  damageUnit,
  hasDebuff,
  healUnit,
  loseUnit,
  moveMultiplier,
  resolveArrowKind,
  resolveMagicElement,
  scaledDamage,
  shieldRecoil,
  unitAttackDamage,
  updatePriestUnit,
  updateReworkUnits,
} from './simulation/combat.js';
import {
  addStuckArrow,
  bowShotY,
  computeShotFor,
  fireCatapult,
  fireFrom,
  spawnArrow,
  updateArrows,
  updateCatapult,
} from './simulation/projectiles.js';
import {
  launchUnitToCastle,
  updateCraftsman,
  updateDragonRider,
  updateRiderGrab,
  updateTeam,
} from './simulation/units.js';
import {
  bossFocus,
  carryDragonVictim,
  damageDragonBoss,
  dragonCanGrab,
  dragonMinY,
  dragonSlayerActive,
  findDensestDragonCluster,
  findDragonSwoopCluster,
  grabWithDragon,
  landThrownUnit,
  leaveField,
  releaseDragonVictim,
  spawnDragonFire,
  tryThrowToStands,
  updateDragon,
  updateDragonFire,
  updateDragonFires,
  updateDragonSwoop,
  updateFieldSpectators,
  updateStandThrow,
} from './simulation/dragon.js';

export class ArcherSim {
  constructor({ onEvent } = {}) {
    initSimFields(this, onEvent);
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

  setRulesMode(mode, opts) { return setRulesMode(this, mode, opts); }
  setCustomReworkConfig(cfg) { return setCustomReworkConfig(this, cfg); }
  getRulesMode() { return this.rulesMode; }
  getPendingRulesMode() { return this.pendingRulesMode; }
  _applyRulesConfig(cfg) { return applyRulesConfig(this, cfg); }
  _cmdProfile(side) { return cmdProfile(this, side); }
  _cmdMod(side) { return cmdMod(this, side); }
  _resolveReworkSubclasses(side) { return resolveReworkSubclasses(this, side); }
  _applyTrollReworkHp(unit) { return applyTrollReworkHp(this, unit); }
  _roleCost(side, role) { return roleCost(this, side, role); }
  _trainingTime(side, role) { return trainingTime(this, side, role); }

  setFormation(side, formation) { return setFormation(this, side, formation); }
  setManualOrder(side, order) { return setManualOrder(this, side, order); }
  setRoleOrder(side, role, order) { return setRoleOrder(this, side, role, order); }
  getRolePosture(side, role) { return getRolePosture(this, side, role); }
  _unitPosture(unit) { return unitPosture(this, unit); }
  _isRallyingUnit(unit, side) { return isRallyingUnit(this, unit, side); }
  _applyManualOrder(side) { return applyManualOrder(this, side); }

  getUpgradeStatus(side, kind) { return getUpgradeStatus(this, side, kind); }
  upgrade(side, kind) { return upgrade(this, side, kind); }
  _unitMaxHp(base, side) { return unitMaxHp(this, base, side); }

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

  exportState() { return exportSimState(this); }
  importState(save) { return importSimState(this, save); }

  getReservePopulation(side) { return Math.floor(this.reservePopulation[side] ?? 0); }
  getRecruitStatus(side, role) { return getRecruitStatus(this, side, role); }
  getRoleMasteryStatus(side, role) {
    if ((side !== 0 && side !== 1) || !Number.isInteger(role) || role < 0 || role >= ROLE_COUNT) {
      const fallbackRole = Number.isInteger(role) && role >= 0 && role < ROLE_COUNT ? role : 0;
      return { side, ...getRoleMasteryProgress(fallbackRole, 0), role };
    }
    const produced = this.roleProduced?.[side]?.[role] ?? 0;
    return { side, ...getRoleMasteryProgress(role, produced) };
  }
  getAllRoleMastery(side) {
    return Array.from({ length: ROLE_COUNT }, (_, role) => this.getRoleMasteryStatus(side, role));
  }
  _recordRoleProduction(side, role) { return recordRoleProduction(this, side, role); }
  recruitUnit(side, role) { return recruitUnit(this, side, role); }
  cancelTraining(side, role) { return cancelTraining(this, side, role); }
  cancelQueuedRecruit(side, index) { return cancelQueuedRecruit(this, side, index); }

  setArrowElementOverride(side, kind) {
    if (side === 0 || side === 1) this.arrowElementOverride[side] = kind;
  }

  setMagicElementOverride(side, elem) {
    if (side === 0 || side === 1) this.magicElementOverride[side] = elem;
  }

  getUnitArrowElement(a) { return this._resolveArrowKind(a, false); }
  getUnitMagicElement(a) { return this._resolveMagicElement(a); }
  _resolveArrowKind(a, forceFireArrow) { return resolveArrowKind(this, a, forceFireArrow); }
  _resolveMagicElement(a) { return resolveMagicElement(this, a); }
  _hasDebuff(u) { return hasDebuff(this, u); }
  _cleanseUnit(u) { return cleanseUnit(this, u); }
  _applyIceHit(unit) { return applyIceHit(this, unit); }

  setTeamConfig(leftCount, rightCount) {
    const l = Math.max(5, Math.min(TEAM_SIZE, Math.trunc(leftCount)));
    const r = Math.max(5, Math.min(TEAM_SIZE, Math.trunc(rightCount)));
    this.teamConfig[0] = l;
    this.teamConfig[1] = r;
  }

  getStrategyStatus(side, strategyId) { return getStrategyStatus(this, side, strategyId); }
  castStrategy(side, strategyId) { return this._activateStrategy(side, strategyId); }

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

  getUsedPopulation(side) { return this._usedPopulation(side === 0 ? this.leftTeam : this.rightTeam); }
  getCommittedPopulation(side) { return this._committedPopulation(side); }
  getPopulationBudget(side) { return this.populationBudget[side]; }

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

  getVisualY(unit) { return getVisualY(this, unit); }
  getCastleX(left) { return left ? 22.0 : 378.0; }
  isStrategyActive(side, strategyId) { return this.strategyTimer[side][strategyId] > 0.0; }

  _addScore(pts) {
    this.currentScore += pts;
    if (!this.sandboxConfig && this.currentScore > this.highScore) {
      this.highScore = this.currentScore;
      this.newBestPending = true;
    }
  }

  _addParticles(x, y, count) { return addParticles(this, x, y, count); }
  _addPopup(x, y, txt) { return addPopup(this, x, y, txt); }
  _showBanner(txt, sec) { return showBanner(this, txt, sec); }

  getAirdropRewardName() { return getAirdropRewardName(this); }
  _updateAirdrop(dt) { return updateAirdrop(this, dt); }
  _updateForestSign() { return updateForestSign(this); }
  _damageForestSign(damage, x, y, radius, laneOffset = 0) { return damageForestSign(this, damage, x, y, radius, laneOffset); }

  _generateTerrain(roundNum) { return generateTerrain(this, roundNum); }
  _smoothTerrain(arr = this.terrainY) { return smoothTerrain(this, arr); }
  _syncGroundHeights() { return syncGroundHeights(this); }
  _buildEarthquakeTarget(fromY) { return buildEarthquakeTarget(this, fromY); }
  _startEarthquakeWave(isStart = false) { return startEarthquakeWave(this, isStart); }
  _stopEarthquake() { return stopEarthquake(this); }
  _updateTerrainShift(dt) { return updateTerrainShift(this, dt); }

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
    this.roleProduced = [Array(ROLE_COUNT).fill(0), Array(ROLE_COUNT).fill(0)];
    this.roleLevel = [Array(ROLE_COUNT).fill(1), Array(ROLE_COUNT).fill(1)];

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
        this.covers.push({
          x: ELEMENTAL_TERRAIN_CENTERS[side], hp: 120, maxHp: 120,
          leftSide: side === 0, isEarthWall: true, ttl: -1, riseTimer: 0,
        });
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

    this.weather = this.sandboxConfig && this.sandboxConfig.weather >= 0 ? this.sandboxConfig.weather : WeatherKind.Clear;
    this.weatherTimer = 15.0;
    this.terrainShift = null;
    this.terrainTween = null;
    this.skyStrikes = [[], []];
    this.lightningCooldown = 2.6 + this._randUnit() * 2.2;
    this.lightningTimer = 0.0;
    this.meteorCooldown = 1.0 + this._randUnit() * 0.9;
    this.tornadoCooldown = 1.4 + this._randUnit() * 1.2;
    for (let i = 0; i < MAX_METEORS; i++) this.meteors[i].active = false;
    for (let i = 0; i < MAX_TORNADOES; i++) this.tornadoes[i].active = false;

    this.dragonSlayerBuff = { side: -1, timer: 0 };
    // Boss only spawns via the Dragon weather scene (at most 2 times per round).
    this.bossSpawnCount = 0;
    this.dragon = createDragonState();
    for (const z of this.dragonFires) {
      z.active = false;
      z.timer = 0;
    }

    this.state = RunState.Fighting;
    this.stateTimer = 0;
    this.bannerText = `第 ${roundNum} 回合 对决`;
    this.bannerTimer = 1.5;
  }

  _roleLimit(role, population) { return roleLimit(this, role, population); }
  _usedPopulation(team) { return usedPopulation(this, team); }
  _airExposed(unit) { return airExposed(this, unit); }
  _hitY(unit) { return hitY(this, unit); }
  _attackRange(a, direction) { return attackRange(this, a, direction); }
  _terrainMoveSpeed(a, direction) { return terrainMoveSpeed(this, a, direction); }
  _closeBowThreat(a, opponents) { return closeBowThreat(this, a, opponents); }
  _unitGroundY(unit) { return unitGroundY(this, unit); }
  _initializeUnit(a, role, isLeft, x, opts = {}) { return initializeUnit(this, a, role, isLeft, x, opts); }
  _initializeGuard(unit, isLeft, position) { return initializeGuard(this, unit, isLeft, position); }
  _deployTeam(team, population, isLeft) { return deployTeam(this, team, population, isLeft); }
  _trainingCount(side) { return trainingCount(this, side); }
  _committedPopulation(side) { return committedPopulation(this, side); }
  _updateReinforcements(dt) { return updateReinforcements(this, dt); }
  _updateCommanders(dt) { return updateCommanders(this, dt); }
  _updateRoleOrders(side) { return updateRoleOrders(this, side); }
  _unitRallyTargetX(a, side) { return unitRallyTargetX(this, a, side); }
  _updateRallyPosition(a, isLeft, dt, retreat) { return updateRallyPosition(this, a, isLeft, dt, retreat); }
  _earthWallBetween(fromX, toX, clearance = 0, unit = null) { return earthWallBetween(this, fromX, toX, clearance, unit); }
  _moveGroundUnit(unit, toX) { return moveGroundUnit(this, unit, toX); }
  _attackEarthWall(unit, wall) { return attackEarthWall(this, unit, wall); }

  _scaledDamage(base) { return scaledDamage(this, base); }
  _addStrategyPoints(side, points) { return addStrategyPoints(this, side, points); }
  _activateStrategy(side, strategy, isCopied = false) { return activateStrategy(this, side, strategy, isCopied); }
  _attackRate(a, againstCastle = false) { return attackRate(this, a, againstCastle); }
  _moveMultiplier(a) { return moveMultiplier(this, a); }
  _unitAttackDamage(a, base, charge = false, target = null, opts = {}) { return unitAttackDamage(this, a, base, charge, target, opts); }
  _trollSlot(side) { return trollSlot(this, side); }
  _summonTroll(side) { return summonTroll(this, side); }
  _summonCraftsman(side) { return summonCraftsman(this, side); }
  _castRainDance(side) { return castRainDance(this, side); }
  _updateFireWall(side, dt) { return updateFireWall(this, side, dt); }
  _ambushSlots(side) { return ambushSlots(this, side); }
  _summonAmbush(side) { return summonAmbush(this, side); }
  _updateCraftsman(a, isLeft, dt) { return updateCraftsman(this, a, isLeft, dt); }
  _launchUnitToCastle(victim, fromLeft, highArc = false) { return launchUnitToCastle(this, victim, fromLeft, highArc); }
  _shieldRecoil(a) { return shieldRecoil(this, a); }
  _bracesCharge(_target, _attacker) { return false; }
  _trollRegenAmount(_unit) { return 14; }
  _shieldElementalArrowTicks(_target, _ticks) { return 0; }
  _breathRadius(a) { return breathRadius(this, a); }
  _releaseArrowRain(side) { return releaseArrowRain(this, side); }
  _thunderTarget(side) { return thunderTarget(this, side); }
  _releaseThunder(side) { return releaseThunder(this, side); }
  _updateStrategyPulses(side, dt) { return updateStrategyPulses(this, side, dt); }
  _updateStrategies(dt) { return updateStrategies(this, dt); }

  _chooseTarget(a, opponents, regroup, groundOnly = false) { return chooseTarget(this, a, opponents, regroup, groundOnly); }
  _loseUnit(unit, creditEnemy = false) { return loseUnit(this, unit, creditEnemy); }
  _combatNumber(unit, amount, kind) { return combatNumber(this, unit, amount, kind); }
  _damageObject(target, damage, attackerSide, x, y) { return damageObject(this, target, damage, attackerSide, x, y); }
  _healUnit(unit, amount, healer = null) { return healUnit(this, unit, amount, healer); }
  _damageUnit(t, damage, fromLeft, magic, arrow, headshot = false, creditKill = true, attacker = null) {
    return damageUnit(this, t, damage, fromLeft, magic, arrow, headshot, creditKill, attacker);
  }
  _computeShotFor(a, aimCastle = false, sniperOverride = false, fixedTarget = null) {
    return computeShotFor(this, a, aimCastle, sniperOverride, fixedTarget);
  }
  _damageCastle(fromLeft, damage, creditAttack = true) { return damageCastle(this, fromLeft, damage, creditAttack); }
  _attackCastle(a, isLeft, dt) { return attackCastle(this, a, isLeft, dt); }
  _spawnArrow(fromLeft, kind, x, y, vx, vy, fromDragon = false, damage = 0) {
    return spawnArrow(this, fromLeft, kind, x, y, vx, vy, fromDragon, damage);
  }
  _addStuckArrow(tipX, tipY, vx, vy) { return addStuckArrow(this, tipX, tipY, vx, vy); }
  _carveCrater(cx, cy, radius) { return carveCrater(this, cx, cy, radius); }
  _bowShotY(a) { return bowShotY(this, a); }
  _fireFrom(a, forceFireArrow, aimCastle = false, fixedTarget = null) { return fireFrom(this, a, forceFireArrow, aimCastle, fixedTarget); }

  getActionStatus(action) { return getActionStatus(this, action); }
  triggerVolleyBoost() { return triggerVolleyBoost(this); }
  triggerCastleFireRain() { return triggerCastleFireRain(this); }
  triggerGustShift() { return triggerGustShift(this); }
  triggerTornado() { return triggerTornado(this); }
  _spawnTornado(vortex, x, vx, life, summoned = false) { return spawnTornado(this, vortex, x, vx, life, summoned); }

  _fireCatapult(cat) { return fireCatapult(this, cat); }
  _updateCatapult(cat, isLeft, dt) { return updateCatapult(this, cat, isLeft, dt); }
  _dragonSlayerActive(side) { return dragonSlayerActive(this, side); }
  _damageDragonBoss(damage, attackerSide, x, y) { return damageDragonBoss(this, damage, attackerSide, x, y); }
  _updateDragonRider(a, opponents, isLeft, regroup, dt, order) { return updateDragonRider(this, a, opponents, isLeft, regroup, dt, order); }
  _updateRiderGrab(rider, opponents, cancel, dt) { return updateRiderGrab(this, rider, opponents, cancel, dt); }
  _updateTeam(team, isLeft, dt) { return updateTeam(this, team, isLeft, dt); }
  _castMageAttack(mage, target, opponents) { return castMageAttack(this, mage, target, opponents); }
  _pulseElementalTerrain() { return pulseElementalTerrain(this); }
  _updateArrows(dt) { return updateArrows(this, dt); }
  _updateEffects(dt) { return updateEffects(this, dt); }

  _updateDragon(dt) { return updateDragon(this, dt); }
  _updateDragonFire(dt) { return updateDragonFire(this, dt); }
  _spawnDragonFire(x, laneOffset, radius, laneRadius, duration = 6.0, element = 'fire') {
    return spawnDragonFire(this, x, laneOffset, radius, laneRadius, duration, element);
  }
  _updateDragonFires(dt) { return updateDragonFires(this, dt); }
  _dragonCanGrab(unit) { return dragonCanGrab(this, unit); }
  _dragonMinY(x) { return dragonMinY(this, x); }
  _bossFocus(a) { return bossFocus(this, a); }
  _grabWithDragon(target, carrierSerial) { return grabWithDragon(this, target, carrierSerial); }
  _carryDragonVictim(target, x, y, laneOffset, feetOffset) { return carryDragonVictim(this, target, x, y, laneOffset, feetOffset); }
  _releaseDragonVictim(target, canThrowToStands) { return releaseDragonVictim(this, target, canThrowToStands); }
  _tryThrowToStands(unit, fromTroll = false) { return tryThrowToStands(this, unit, fromTroll); }
  _updateStandThrow(unit, dt) { return updateStandThrow(this, unit, dt); }
  _leaveField(unit) { return leaveField(this, unit); }
  _updateFieldSpectators(dt) { return updateFieldSpectators(this, dt); }
  _landThrownUnit(unit, damage, creditEnemy, swoop = false) { return landThrownUnit(this, unit, damage, creditEnemy, swoop); }
  _findDensestDragonCluster(radius, laneRadius, minCount = 1) { return findDensestDragonCluster(this, radius, laneRadius, minCount); }
  _findDragonSwoopCluster() { return findDragonSwoopCluster(this); }
  _updateDragonSwoop(dt) { return updateDragonSwoop(this, dt); }

  cycleWeather(targetWeather = null) { return cycleWeather(this, targetWeather); }
  _announceWeather(weather) { return announceWeather(this, weather); }
  _pickRandomWeather(currentWeather = -1) { return pickRandomWeather(this, currentWeather); }
  _canWeatherLightningHit(unit) { return canWeatherLightningHit(this, unit); }
  _shockWeatherUnit(unit, damage) { return shockWeatherUnit(this, unit, damage); }
  _updateWeather(dt) { return updateWeather(this, dt); }
  _updateTornadoFlights(dt) { return updateTornadoFlights(this, dt); }
  _spawnBlast(x, y, radius) { return spawnBlast(this, x, y, radius); }
  setCrowdStonesEnabled(enabled) { return setCrowdStonesEnabled(this, enabled); }
  _updateCrowdStones(dt) { return updateCrowdStones(this, dt); }
  _updatePriestUnit(p, team, side, dt) { return updatePriestUnit(this, p, team, side, dt); }
  _updateReworkUnits(dt) { return updateReworkUnits(this, dt); }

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
      const isSideDefeated = (side) => {
        if (this.castleHp[side] > 0) return false;
        const hero = this.commanderState?.[side]?.hero;
        const heroActive = Boolean(
          hero && (hero.phase === 'entering' || (hero.phase === 'active' && hero.alive && hero.hp > 0))
        );
        return !heroActive;
      };
      const leftDefeated = isSideDefeated(0);
      const rightDefeated = isSideDefeated(1);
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
