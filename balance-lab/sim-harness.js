import {
  Role,
  Posture,
  MagicElement,
  ROLE_COUNT,
  ROLE_META,
  RunState,
  FlightPhase,
  FEVER_TIME,
  POOL_CAP,
  MAX_SIMULTANEOUS_TRAINING,
  RECRUIT_QUEUE_SIZE,
  TEAM_SIZE,
} from '../src/constants.js';
import { ArcherSim } from '../src/simulation.js';
import { countNearbyShieldsForTroll, MARK_KIND } from '../src/commander-runtime.js';
import { getReworkConfig } from './rework-config.js';

const TROLL_METRIC_ROLE = 5;
const PRIEST_METRIC_ROLE = 6;
const INFANTRY_METRIC_ROLE = 7;
const METRIC_ROLE_COUNT = 8;
const TROLL_EQUIV_POP_COST = 12;
const TROLL_EQUIV_TRAIN_SEC = 1;
const TROLL_THEORY_INTERVAL = 1.0;

function getMetricRole(unit) {
  if (!unit) return -1;
  if (unit.isTroll) return TROLL_METRIC_ROLE;
  if (unit.role === Role.Priest) return PRIEST_METRIC_ROLE;
  if (unit.role === Role.Infantry) return INFANTRY_METRIC_ROLE;
  if (unit.role === Role.Mage && unit._mageClass === 'priest') return PRIEST_METRIC_ROLE;
  if (unit.role === Role.Shield && unit._shieldClass === 'infantry') return INFANTRY_METRIC_ROLE;
  return unit.role;
}

function createRoleMetrics() {
  return {
    recruited: 0,
    died: 0,
    popCostSum: 0,
    trainSecSum: 0,
    damageDealt: 0,
    damageTaken: 0,
    overkill: 0,
    healReceived: 0,
    healDone: 0,
    shieldAbsorbed: 0,
    shieldBlockedCount: 0,
    shieldMitigated: 0,
    lifetimeSum: 0,
    quickDeaths: 0,
    firstDmgTimeSum: 0,
    firstDmgTimeCount: 0,
    zeroDmgDeaths: 0,
    outRangePokeDamage: 0,
    attacksSum: 0,
    theoryAttackTimeSum: 0,
    chargeHits: 0,
    headshots: 0,
    dragonBreathHits: 0,
  };
}

function createSideMetrics() {
  return {
    roles: Array.from({ length: METRIC_ROLE_COUNT }, createRoleMetrics),
    castleDamageDealt: 0,
    economy: {
      activeSlotIntegral: 0,
      queueBlockedSec: 0,
      popCapWasteSec: 0,
      popIntegral: Array(METRIC_ROLE_COUNT).fill(0),
      totalPopIntegral: 0,
      totalTime: 0,
    },
  };
}

function normalizeRoleWeights(weights) {
  if (!Array.isArray(weights)) return null;
  if (weights.length >= ROLE_COUNT) return weights;
  // Expand legacy 5-element weights [Shield, Cav, Bow, Mage, Dragon] -> 7-element
  // [Shield, Cav, Bow, Warlock, Dragon, Infantry, Priest]
  const w0 = Math.max(0, weights[0] || 0);
  const w1 = Math.max(0, weights[1] || 0);
  const w2 = Math.max(0, weights[2] || 0);
  const w3 = Math.max(0, weights[3] || 0);
  const w4 = Math.max(0, weights[4] || 0);
  const out = new Array(ROLE_COUNT).fill(0);
  out[0] = w0 * 0.5;
  out[1] = w1;
  out[2] = w2;
  out[3] = w3 * 0.5;
  out[4] = w4;
  if (ROLE_COUNT > 5) out[5] = w0 * 0.5;
  if (ROLE_COUNT > 6) out[6] = w3 * 0.5;
  return out;
}

function pickWeightedRole(weights, rngFn) {
  const norm = normalizeRoleWeights(weights);
  if (!norm) return Role.Shield;
  let total = 0;
  for (let i = 0; i < ROLE_COUNT; i++) total += Math.max(0, norm[i] || 0);
  if (total <= 0) return Role.Shield;
  let roll = rngFn() * total;
  for (let i = 0; i < ROLE_COUNT; i++) {
    const w = Math.max(0, norm[i] || 0);
    if (roll < w) return i;
    roll -= w;
  }
  return Role.Shield;
}

export class InstrumentedArcherSim extends ArcherSim {
  constructor(task) {
    super({});
    this._task = task;
    this.heroDescentEnabled = Boolean(task.heroDescentEnabled);
    this._reworkCfg = getReworkConfig(task.rulesMode);
    if (typeof this.setCustomReworkConfig === 'function') {
      this.setCustomReworkConfig(this._reworkCfg);
    } else {
      this.commanderSpecOverrides = this._reworkCfg?.commanderSpecOverrides;
      this.experimentalFormationRoleOrders = this._reworkCfg?.formationRoleOrders === true;
    }
    this._formationOrders = task.recordFormationOrders ? [] : null;
    this._lastFormationSampleAt = -1;
    this._trollRegenSuppressedUntil = new WeakMap();
    this._targetedMetrics = task.targetedSchedule ? {
      shieldBraces: 0, trollSuppressionHits: 0, shieldElementalHits: 0,
      counterplay: { huoquMarks: 0, huoquVolleyArrows: 0, huoquVolleyHits: 0, teslaSupportedHits: 0, teslaWindows: 0, teslaSeparations: 0 },
      resources: [0, 1].map(() => ({ atStrategyCapSec: 0, atPopulationCapSec: 0, strategyOverflow: 0 })),
    } : null;
    this._huoquVolleyTargets = this._targetedMetrics ? new WeakMap() : null;
    this._teslaWindows = this._targetedMetrics ? new Map() : null;
    this._rulesMode = this._reworkCfg ? this._reworkCfg.id : 'baseline';
    this._isRework = Boolean(this._reworkCfg);
    this._mageSpawnCounter = [0, 0];
    this._shieldSpawnCounter = [0, 0];
    this._overrides = Array.isArray(task.overrides) ? task.overrides : [null, null];
    this._fixedWeights = Array.isArray(task.weights) ? task.weights : null;
    this._fixedComp = Boolean(task.fixedComp && this._fixedWeights);
    this._metrics = {
      sides: [createSideMetrics(), createSideMetrics()],
      roleDamageMatrix: Array.from({ length: METRIC_ROLE_COUNT }, () => Array(METRIC_ROLE_COUNT).fill(0)),
      roleKillMatrix: Array.from({ length: METRIC_ROLE_COUNT }, () => Array(METRIC_ROLE_COUNT).fill(0)),
      boss: {
        spawned: false,
        maxHp: 0,
        damageTaken: 0,
        killed: false,
        lifetime: 0,
        damageDealt: 0,
        damageToLeft: 0,
        damageToRight: 0,
        killsDealt: 0,
        grabs: 0,
        breaths: 0,
        damageByRole: Array(METRIC_ROLE_COUNT).fill(0),
      },
      timeline: [],
    };
    this._inBossUpdate = false;
    this._lastTimelineAt = -15;
    this._inPostInit = false;
    this._prevReload = new WeakMap();
    this._unitBySerial = new Map();
    this._skillCasts = [0, 0];
    this._prevSkillCd = [0, 0];
  }

  _roleOverride(side, role) {
    const sideOv = this._overrides?.[side];
    return sideOv ? (sideOv[role] || null) : null;
  }

  _roleCost(side, role) {
    const base = super._roleCost(side, role);
    const ov = this._roleOverride(side, role);
    if (!ov || !ov.populationCostDelta) return base;
    return Math.max(1, Math.round(base + ov.populationCostDelta));
  }

  _cmdProfile(side) {
    if (!this._isRework || !this._reworkCfg?.commanderProfiles) return null;
    const cid = this.commanders?.[side];
    return cid ? (this._reworkCfg.commanderProfiles[cid] || null) : null;
  }

  _cmdMod(side) {
    const prof = this._cmdProfile(side);
    if (prof) return prof;
    if (!this._isRework || !this._reworkCfg?.commanderMods) return null;
    const cid = this.commanders?.[side];
    return cid ? (this._reworkCfg.commanderMods[cid] || null) : null;
  }

  _resolveReworkSubclasses(side) {
    const prof = !this._fixedComp ? this._cmdProfile(side) : null;
    return {
      shieldClass: prof?.shieldClass || 'mixed',
      mageClass: prof?.mageClass || (Array.isArray(this._task.mageClassMix) ? this._task.mageClassMix[side] : 'mixed'),
    };
  }

  _trainingTime(side, role) {
    const base = super._trainingTime(side, role);
    const ov = this._roleOverride(side, role);
    if (!ov || !ov.trainingTimeMult) return base;
    return Math.max(0.3, base * ov.trainingTimeMult);
  }

  _attackRange(a, direction) {
    const base = super._attackRange(a, direction);
    const side = a.leftSide ? 0 : 1;
    const ov = this._roleOverride(side, a.role);
    if (ov && ov.rangeMult) return Math.max(4, base * ov.rangeMult);
    return base;
  }

  _terrainMoveSpeed(a, direction) {
    const base = super._terrainMoveSpeed(a, direction);
    const side = a.leftSide ? 0 : 1;
    const ov = this._roleOverride(side, a.role);
    if (ov && ov.moveSpeedMult) return Math.max(1, base * ov.moveSpeedMult);
    return base;
  }

  _initializeUnit(a, role, isLeft, x) {
    super._initializeUnit(a, role, isLeft, x);
    this._trollRegenSuppressedUntil?.delete(a);
    const side = isLeft ? 0 : 1;

    let cost = this._roleCost(side, role);
    let trainSec = this._trainingTime(side, role);
    let theoryInterval = ROLE_META[role]?.attackInterval ?? 1.0;

    if (this._isRework && role === Role.Mage && a._mageClass === 'priest') {
      const pc = this._reworkCfg.priest;
      cost = pc.populationCost;
      trainSec = pc.trainingTime;
      theoryInterval = pc.attackInterval;
    } else if (this._isRework && this._reworkCfg.infantry && role === Role.Shield && a._shieldClass === 'infantry') {
      const ic = this._reworkCfg.infantry;
      cost = ic.populationCost;
      trainSec = ic.trainingTime;
      theoryInterval = ic.attackInterval;
    } else if (this._isRework) {
      const baseOv = this._reworkCfg.roleMults?.[role];
      theoryInterval *= baseOv?.attackIntervalMult ?? 1.0;
    }

    const probeOv = this._roleOverride(side, role);
    if (probeOv) {
      if (probeOv.hpMult) {
        const scaledHp = Math.max(1, Math.round(a.maxHp * probeOv.hpMult));
        a.maxHp = scaledHp;
        a.hp = scaledHp;
      }
      theoryInterval *= probeOv.attackIntervalMult ?? 1.0;
    }

    a._bSpawnTime = this.battleTime || 0;
    a._bFirstDmgTime = -1;
    a._bDmgDealt = 0;
    a._bAttacks = 0;
    a._bSpawnCost = cost;
    a._bSpawnTrainTime = trainSec;
    a._bTrollCounted = false;
    a._bTheoryInterval = theoryInterval;
    this._prevReload.set(a, a.reloadTimer || 0);
    if (a.spawnSerial > 0) {
      this._unitBySerial.set(a.spawnSerial, a);
    }

    const mRole = getMetricRole(a);
    const rm = this._metrics.sides[side].roles[mRole];
    rm.recruited++;
    rm.popCostSum += cost;
    rm.trainSecSum += trainSec;
  }

  _castMageAttack(mage, target, opponents) {
    if (!this._isRework || (!this._reworkCfg?.teslaTrollSlow && !this._reworkCfg?.trollAntiRegen && !this._targetedMetrics)) {
      return super._castMageAttack(mage, target, opponents);
    }
    if (mage._mageClass === 'priest') {
      mage.reloadTimer = Math.max(mage.reloadTimer, this._reworkCfg.priest.attackInterval * 0.5);
      return;
    }
    // Lab-only targeted experiments (teslaTrollSlow / trollAntiRegen / targetedMetrics)
    const wc = this._reworkCfg.warlock;
    const elem = this._resolveMagicElement(mage);
    const isAoe = wc.aoeElements.includes(elem);
    const baseDmg = wc.baseDamage ?? 14;
    const castInterval = wc.attackInterval ?? 1.5;
    if (!isAoe) {
      const dmg = Math.max(1, Math.round(baseDmg * wc.singleMult));
      mage.attackFlash = 0.24;
      mage.reloadTimer = castInterval;
      this._hitWithWarlockSpell(mage, target, dmg, elem);
    } else {
      mage.attackFlash = 0.24;
      mage.reloadTimer = castInterval;
      const dmg = Math.max(1, Math.round(baseDmg * wc.aoeMult));
      let hits = 0;
      for (let i = 0; i < opponents.length && hits < wc.aoeMaxTargets; i++) {
        const opp = opponents[i];
        if (!opp.alive || opp.garrisonSlot >= 0) continue;
        if (Math.abs(opp.x - target.x) <= wc.aoeRadius) {
          this._hitWithWarlockSpell(mage, opp, dmg, elem);
          hits++;
        }
      }
    }
  }

  _hitWithWarlockSpell(mage, target, damage, element) {
    const previousHp = target.hp;
    this._damageUnit(target, damage, mage.leftSide, true, false, false, true, mage);
    if (target.alive && target.isTroll && target.hp < previousHp && element === MagicElement.Thunder &&
        this.getCommander(mage.leftSide ? 0 : 1) === 'tesla' && countNearbyShieldsForTroll(this, target)) {
      const slow = this._reworkCfg?.teslaTrollSlow;
      if (slow) target.slowTimer = Math.max(target.slowTimer, slow);
      if (this._targetedMetrics) {
        this._targetedMetrics.counterplay.teslaSupportedHits++;
        if (!this._teslaWindows.has(target)) {
          this._targetedMetrics.counterplay.teslaWindows++;
          this._teslaWindows.set(target, { serial: target.spawnSerial, until: this.battleTime + 3 });
        }
      }
    }
    const tuning = this._reworkCfg?.trollAntiRegen;
    if (!tuning || !target.alive || !target.isTroll || target.hp >= previousHp ||
        (element !== MagicElement.Fire && element !== MagicElement.Poison)) return;
    this._trollRegenSuppressedUntil.set(target, this.battleTime + tuning.duration);
    if (this._targetedMetrics) this._targetedMetrics.trollSuppressionHits++;
  }

  _forestSignRandom() {
    return this._randUnit();
  }

  _recordHuoquMark() {
    if (this._targetedMetrics) this._targetedMetrics.counterplay.huoquMarks++;
  }

  _spawnArrow(...args) {
    const arrow = super._spawnArrow(...args);
    if (arrow) this._huoquVolleyTargets?.delete(arrow);
    return arrow;
  }

  _recordHuoquVolleyArrow(arrow, target) {
    if (!this._targetedMetrics) return;
    this._targetedMetrics.counterplay.huoquVolleyArrows++;
    this._huoquVolleyTargets.set(arrow, target.spawnSerial);
  }

  _recordHuoquVolleyImpact(arrow, victim, previousHp) {
    if (!this._huoquVolleyTargets?.has(arrow)) return;
    if (this._huoquVolleyTargets.get(arrow) === victim.spawnSerial && victim.hp < previousHp &&
        victim.markKind === MARK_KIND.HuoquBreak && victim.markTimer > 0) {
      this._targetedMetrics.counterplay.huoquVolleyHits++;
    }
    this._huoquVolleyTargets.delete(arrow);
  }

  _bracesCharge(target, attacker) {
    const braced = this._reworkCfg?.frontalShieldBrace && getMetricRole(target) === Role.Shield &&
      this._unitPosture(target) === Posture.Guard && (attacker.x - target.x) * target.facing > 0;
    if (braced && this._targetedMetrics) this._targetedMetrics.shieldBraces++;
    return Boolean(braced);
  }

  _trollRegenAmount(unit) {
    const amount = super._trollRegenAmount(unit);
    return this.battleTime < (this._trollRegenSuppressedUntil.get(unit) ?? 0)
      ? amount * this._reworkCfg.trollAntiRegen.multiplier : amount;
  }

  _shieldElementalArrowTicks(target, ticks) {
    const multiplier = this._reworkCfg?.shieldArrowEffectMultiplier;
    if (!multiplier || getMetricRole(target) !== Role.Shield) return 0;
    if (this._targetedMetrics) this._targetedMetrics.shieldElementalHits++;
    return Math.round(ticks * multiplier);
  }

  _strategyCap(side) {
    return this._reworkCfg?.strategyCaps?.[this.commanders[side]] ?? 100;
  }

  _addStrategyPoints(side, points) {
    const cap = this._strategyCap(side);
    const next = this.strategyPoints[side] + points;
    this.strategyPoints[side] = Math.min(cap, next);
    if (this._targetedMetrics) this._targetedMetrics.resources[side].strategyOverflow += Math.max(0, next - cap);
  }

  _deployTeam(team, population, isLeft) {
    const cap = this._reworkCfg?.populationCaps?.[this.commanders[isLeft ? 0 : 1]];
    return super._deployTeam(team, cap == null ? population : Math.min(population, cap), isLeft);
  }

  _reclassifyTrollUnit(u, side) {
    if (!u || !u.isTroll || u._bTrollCounted) return;
    u._bTrollCounted = true;
    const prevBucket = u._shieldClass === 'infantry' ? INFANTRY_METRIC_ROLE : Role.Shield;
    const prevMeta = this._metrics.sides[side].roles[prevBucket];
    if (prevMeta) {
      prevMeta.recruited = Math.max(0, prevMeta.recruited - 1);
      prevMeta.popCostSum = Math.max(0, prevMeta.popCostSum - (u._bSpawnCost || 0));
      prevMeta.trainSecSum = Math.max(0, prevMeta.trainSecSum - (u._bSpawnTrainTime || 0));
    }
    u._bSpawnCost = TROLL_EQUIV_POP_COST;
    u._bSpawnTrainTime = TROLL_EQUIV_TRAIN_SEC;
    u._bTheoryInterval = TROLL_THEORY_INTERVAL;
    const trollMeta = this._metrics.sides[side].roles[TROLL_METRIC_ROLE];
    trollMeta.recruited++;
    trollMeta.popCostSum += TROLL_EQUIV_POP_COST;
    trollMeta.trainSecSum += TROLL_EQUIV_TRAIN_SEC;
  }

  _summonTroll(side) {
    const ok = super._summonTroll(side);
    if (ok) {
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive && team[i].isTroll && !team[i]._bTrollCounted) {
          this._reclassifyTrollUnit(team[i], side);
        }
      }
    }
    return ok;
  }

  _fillFixedQueues() {
    for (let side = 0; side < 2; side++) {
      const prof = !this._fixedComp ? this._cmdProfile(side) : null;
      const weights = this._fixedComp ? this._fixedWeights?.[side] : prof?.weights;
      if (!weights) continue;
      this.autoRecruit[side] = false;
      while (this.recruitCount[side] < RECRUIT_QUEUE_SIZE) {
        const role = pickWeightedRole(weights, () => this._randUnit());
        this.recruitQueue[side][this.recruitCount[side]++] = role;
      }
    }
  }

  _applyFixedInitialComposition() {
    if (!this._fixedComp) return;
    for (let side = 0; side < 2; side++) {
      const weights = this._fixedWeights[side];
      if (!weights) continue;
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      const isLeft = side === 0;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.garrisonSlot >= 0) continue;
        const desired = pickWeightedRole(weights, () => this._randUnit());
        if (desired !== u.role) {
          this._initializeUnit(u, desired, isLeft, u.x);
        }
      }
    }
  }

  _healUnit(unit, amount, healer = null) {
    const before = unit.hp;
    super._healUnit(unit, amount, healer);
    const healed = Math.max(0, unit.hp - before);
    if (healed <= 0) return;
    const side = unit.leftSide ? 0 : 1;
    const uRole = getMetricRole(unit);
    if (uRole >= 0 && uRole < METRIC_ROLE_COUNT) {
      this._metrics.sides[side].roles[uRole].healReceived += healed;
    }
    if (healer) {
      const hRole = getMetricRole(healer);
      if (hRole >= 0 && hRole < METRIC_ROLE_COUNT) {
        const hSide = healer.leftSide ? 0 : 1;
        this._metrics.sides[hSide].roles[hRole].healDone += healed;
      }
    }
  }

  _damageCastle(fromLeft, damage, creditAttack = true) {
    const side = fromLeft ? 1 : 0;
    const before = this.castleHp[side];
    super._damageCastle(fromLeft, damage, creditAttack);
    const dealt = Math.max(0, before - this.castleHp[side]);
    if (dealt > 0) {
      this._metrics.sides[fromLeft ? 0 : 1].castleDamageDealt += dealt;
    }
  }

  _updateDragon(dt) {
    const dragon = this.dragon;
    const prevFlash = dragon ? (dragon.fireFlash || 0) : 0;
    this._inBossUpdate = true;
    try {
      super._updateDragon(dt);
    } finally {
      this._inBossUpdate = false;
    }
    if (dragon && dragon.alive && (dragon.fireFlash || 0) > prevFlash + 0.05) {
      this._metrics.boss.breaths++;
    }
  }

  _grabWithDragon(target, carrierSerial) {
    if (carrierSerial === 0) {
      this._metrics.boss.grabs++;
    }
    super._grabWithDragon(target, carrierSerial);
  }

  _findArrowShooter(t, fromLeft) {
    if (!this.arrows) return null;
    for (let i = 0; i < this.arrows.length; i++) {
      const ar = this.arrows[i];
      if (!ar || !ar.shooterSerial || ar.fromDragon || ar.fromLeft !== fromLeft) continue;
      if (Math.abs(ar.x - t.x) < 28) {
        const unit = this._unitBySerial.get(ar.shooterSerial);
        if (unit) return unit;
      }
    }
    return null;
  }

  _damageUnit(t, damage, fromLeft, magic, arrow, headshot = false, creditKill = true, attacker = null) {
    if (!t || !t.alive || t.garrisonSlot >= 0) return;
    let scaledDamage = damage;
    let resolvedAttacker = attacker;
    let attrSide = -1;
    let attrRole = -1;

    if (resolvedAttacker && resolvedAttacker.role >= 0 && resolvedAttacker.role < ROLE_COUNT) {
      attrSide = resolvedAttacker.leftSide ? 0 : 1;
      attrRole = getMetricRole(resolvedAttacker);
      if (resolvedAttacker.isTroll && !resolvedAttacker._bTrollCounted) {
        this._reclassifyTrollUnit(resolvedAttacker, attrSide);
      }
    } else if (arrow && creditKill) {
      attrSide = fromLeft ? 0 : 1;
      attrRole = Role.Bow;
      resolvedAttacker = this._findArrowShooter(t, fromLeft);
    }

    if (attrSide >= 0 && attrRole >= 0 && attrRole < ROLE_COUNT) {
      const ov = this._roleOverride(attrSide, attrRole);
      if (ov && ov.damageMult) {
        scaledDamage = damage * ov.damageMult;
      }
    }

    const beforeHp = t.hp;
    const beforeProt = t.protectionHp || 0;
    const beforeAlive = t.alive;
    const beforeBlock = t.blockFlash || 0;

    super._damageUnit(t, scaledDamage, fromLeft, magic, arrow, headshot, creditKill, attacker);

    const hpLoss = Math.max(0, beforeHp - t.hp);
    const protLoss = Math.max(0, beforeProt - (t.protectionHp || 0));
    const totalMitigated = Math.max(0, scaledDamage - hpLoss - protLoss);
    const overkill = beforeHp > 0 && t.hp === 0 ? Math.max(0, Math.round(scaledDamage) - beforeHp) : 0;
    const killed = beforeAlive && !t.alive;
    const blocked = arrow && t.role === Role.Shield && !t.isTroll && t._shieldClass !== 'infantry' && hpLoss === 0 && (t.blockFlash || 0) > beforeBlock;

    const tSide = t.leftSide ? 0 : 1;
    if (t.isTroll && !t._bTrollCounted) {
      this._reclassifyTrollUnit(t, tSide);
    }
    const tRole = getMetricRole(t);
    const tMeta = this._metrics.sides[tSide].roles[tRole];
    if (tMeta) {
      tMeta.damageTaken += hpLoss;
      tMeta.shieldAbsorbed += protLoss;
      tMeta.overkill += overkill;
      if (blocked) tMeta.shieldBlockedCount++;
      if (arrow && tRole === Role.Shield && totalMitigated > 0) {
        tMeta.shieldMitigated += totalMitigated;
      }
    }

    if (this._inBossUpdate) {
      const dealt = hpLoss + protLoss;
      if (dealt > 0) {
        const b = this._metrics.boss;
        b.damageDealt += dealt;
        if (tSide === 0) b.damageToLeft += dealt;
        else b.damageToRight += dealt;
        if (tRole >= 0 && tRole < METRIC_ROLE_COUNT) {
          b.damageByRole[tRole] += dealt;
        }
      }
      if (killed) this._metrics.boss.killsDealt++;
    }

    if (attrSide >= 0 && attrRole >= 0) {
      const aMeta = this._metrics.sides[attrSide].roles[attrRole];
      if (aMeta) {
        const dealt = hpLoss + protLoss;
        aMeta.damageDealt += dealt;
        if (resolvedAttacker) {
          resolvedAttacker._bDmgDealt = (resolvedAttacker._bDmgDealt || 0) + dealt;
          if (dealt > 0 && resolvedAttacker._bFirstDmgTime < 0) {
            resolvedAttacker._bFirstDmgTime = this.battleTime;
            const elapsed = Math.max(0, this.battleTime - (resolvedAttacker._bSpawnTime || 0));
            aMeta.firstDmgTimeSum += elapsed;
            aMeta.firstDmgTimeCount++;
          }
          if (dealt > 0) {
            const dist = Math.abs(t.x - resolvedAttacker.x);
            const targetRange = this._attackRange(t, resolvedAttacker.x >= t.x ? 1 : -1);
            if (dist > targetRange * 1.05) {
              aMeta.outRangePokeDamage += dealt;
            }
          }
        }
        if (dealt > 0) {
          if (headshot) aMeta.headshots++;
          if (attrRole === Role.Cavalry && !arrow && !magic && resolvedAttacker && (resolvedAttacker.chargeDistance || 0) > 12) {
            aMeta.chargeHits++;
          }
          if (attrRole === Role.DragonRider && resolvedAttacker && resolvedAttacker.flightPhase === FlightPhase.Breath) {
            aMeta.dragonBreathHits++;
          }
        }
        this._metrics.roleDamageMatrix[attrRole][tRole] += dealt;
        if (killed) {
          this._metrics.roleKillMatrix[attrRole][tRole] += 1;
        }
      }
    }
  }

  _loseUnit(unit, creditEnemy = false) {
    if (unit && unit.alive && unit.role >= 0 && unit.role < ROLE_COUNT) {
      const side = unit.leftSide ? 0 : 1;
      if (unit.isTroll && !unit._bTrollCounted) {
        this._reclassifyTrollUnit(unit, side);
      }
      const mRole = getMetricRole(unit);
      const rm = this._metrics.sides[side].roles[mRole];
      const lifetime = Math.max(0, this.battleTime - (unit._bSpawnTime || 0));
      rm.died++;
      rm.lifetimeSum += lifetime;
      if (lifetime < 3.0) rm.quickDeaths++;
      if ((unit._bDmgDealt || 0) <= 0) rm.zeroDmgDeaths++;
      rm.attacksSum += unit._bAttacks || 0;
      rm.theoryAttackTimeSum += lifetime / Math.max(0.15, unit._bTheoryInterval || 1.0);
    }
    super._loseUnit(unit, creditEnemy);
  }

  _sampleTick(dt) {
    if (this._teslaWindows) {
      for (const [troll, window] of this._teslaWindows) {
        const stillActive = troll.alive && troll.isTroll && troll.garrisonSlot < 0 && troll.spawnSerial === window.serial;
        if (stillActive && this.battleTime < window.until) continue;
        if (stillActive && !countNearbyShieldsForTroll(this, troll)) this._targetedMetrics.counterplay.teslaSeparations++;
        this._teslaWindows.delete(troll);
      }
    }
    if (this._formationOrders && this.battleTime - this._lastFormationSampleAt >= 1) {
      this._lastFormationSampleAt = this.battleTime;
      const orders = [this.leftTeam, this.rightTeam].map((team) => {
        const activeOrders = Array(ROLE_COUNT).fill(null);
        for (const unit of team) {
          if (unit.alive && unit.garrisonSlot < 0 && !unit.isTroll && unit.gateGuardTimer <= 0) {
            activeOrders[unit.role] = this._unitPosture(unit);
          }
        }
        return activeOrders;
      });
      this._formationOrders.push([Math.round(this.battleTime * 10) / 10, ...orders]);
    }
    for (let side = 0; side < 2; side++) {
      const cd = this.commanderState?.[side]?.skillCooldown || 0;
      const prevCd = this._prevSkillCd[side];
      if (!this._task.disableActiveSkill?.[side] && prevCd <= 0.5 && cd > 3.0) {
        this._skillCasts[side]++;
      }
      this._prevSkillCd[side] = this.commanderState?.[side]?.skillCooldown || 0;
    }

    for (let side = 0; side < 2; side++) {
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      const econ = this._metrics.sides[side].economy;
      econ.totalTime += dt;
      if (this._targetedMetrics) {
        const resources = this._targetedMetrics.resources[side];
        if (this.strategyPoints[side] >= this._strategyCap(side)) resources.atStrategyCapSec += dt;
        if (this._committedPopulation(side) >= this.populationBudget[side]) resources.atPopulationCapSec += dt;
      }

      let activeSlots = 0;
      for (let r = 0; r < ROLE_COUNT; r++) {
        if (this.training[side][r]?.active) activeSlots++;
      }
      econ.activeSlotIntegral += (activeSlots / Math.max(1, MAX_SIMULTANEOUS_TRAINING)) * dt;
      if (this.reservePopulation[side] >= POOL_CAP - 0.1) {
        econ.popCapWasteSec += dt;
      }
      if (activeSlots >= MAX_SIMULTANEOUS_TRAINING && this.reservePopulation[side] >= 4.0) {
        econ.queueBlockedSec += dt;
      }

      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive) continue;
        if (u.isTroll && !u._bTrollCounted) {
          this._reclassifyTrollUnit(u, side);
        }
        const mRole = getMetricRole(u);
        const cost = u._bSpawnCost || ROLE_META[u.role]?.populationCost || 4;
        econ.popIntegral[mRole] += cost * dt;
        econ.totalPopIntegral += cost * dt;

        const prev = this._prevReload.get(u) ?? 0;
        const curr = u.reloadTimer || 0;
        if (curr > prev + 0.12) {
          u._bAttacks = (u._bAttacks || 0) + 1;
          if (!u.isTroll) {
            const ov = this._roleOverride(side, u.role);
            if (ov?.attackIntervalMult) {
              u.reloadTimer = Math.max(0.08, curr * ov.attackIntervalMult);
            }
          }
        }
        this._prevReload.set(u, u.reloadTimer || 0);
      }
    }

    if (this.dragon && this.dragon.maxHp > 0 && this._metrics.boss.spawned) {
      if (this.dragon.alive) {
        this._metrics.boss.lifetime += dt;
        this._metrics.boss.damageTaken = Math.max(this._metrics.boss.damageTaken, Math.max(0, this.dragon.maxHp - this.dragon.hp));
      } else if (!this._metrics.boss.killed) {
        this._metrics.boss.killed = true;
        this._metrics.boss.damageTaken = this.dragon.maxHp;
      }
    }

    if (this.battleTime - this._lastTimelineAt >= 15.0) {
      this._lastTimelineAt = this.battleTime;
      this._metrics.timeline.push([
        Math.round(this.battleTime),
        Math.round(this.castleHp[0]),
        Math.round(this.castleHp[1]),
        this.getAliveCount(0),
        this.getAliveCount(1),
      ]);
    }
  }

  _finalize(elapsedMs) {
    // Count surviving units' partial lifetime/attacks so fast stomps still produce clean averages.
    for (let side = 0; side < 2; side++) {
      const team = side === 0 ? this.leftTeam : this.rightTeam;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role < 0 || u.role >= ROLE_COUNT) continue;
        if (u.isTroll && !u._bTrollCounted) {
          this._reclassifyTrollUnit(u, side);
        }
        const mRole = getMetricRole(u);
        const rm = this._metrics.sides[side].roles[mRole];
        const lifetime = Math.max(0, this.battleTime - (u._bSpawnTime || 0));
        rm.died++;
        rm.lifetimeSum += lifetime;
        rm.attacksSum += u._bAttacks || 0;
        rm.theoryAttackTimeSum += lifetime / Math.max(0.15, u._bTheoryInterval || 1.0);
      }
    }

    let winner = -1;
    if (this.state === RunState.RoundWin) winner = 0;
    else if (this.state === RunState.GameOver) winner = 1;
    else if (this.castleHp[0] !== this.castleHp[1]) winner = this.castleHp[0] > this.castleHp[1] ? 0 : 1;

    const sidesOut = [0, 1].map((side) => {
      const sd = this._metrics.sides[side];
      const econ = sd.economy;
      const t = Math.max(0.001, econ.totalTime);
      const pTot = Math.max(0.001, econ.totalPopIntegral);
      return {
        castleDamageDealt: Math.round(sd.castleDamageDealt),
        economy: {
          slotUtilization: Number((econ.activeSlotIntegral / t).toFixed(4)),
          queueBlockedSec: Number(econ.queueBlockedSec.toFixed(2)),
          popCapWasteSec: Number(econ.popCapWasteSec.toFixed(2)),
          popShare: econ.popIntegral.map((v) => Number((v / pTot).toFixed(4))),
        },
        roles: sd.roles.map((r) => ({
          ...r,
          damageDealt: Math.round(r.damageDealt),
          damageTaken: Math.round(r.damageTaken),
          overkill: Math.round(r.overkill),
          healReceived: Math.round(r.healReceived),
          healDone: Math.round(r.healDone),
          shieldAbsorbed: Math.round(r.shieldAbsorbed),
          shieldMitigated: Math.round(r.shieldMitigated),
          outRangePokeDamage: Math.round(r.outRangePokeDamage),
          lifetimeSum: Number(r.lifetimeSum.toFixed(2)),
          firstDmgTimeSum: Number(r.firstDmgTimeSum.toFixed(2)),
          theoryAttackTimeSum: Number(r.theoryAttackTimeSum.toFixed(2)),
        })),
      };
    });

    const bossOut = {
      ...this._metrics.boss,
      damageTaken: Math.round(this._metrics.boss.damageTaken),
      damageDealt: Math.round(this._metrics.boss.damageDealt),
      damageToLeft: Math.round(this._metrics.boss.damageToLeft),
      damageToRight: Math.round(this._metrics.boss.damageToRight),
      lifetime: Number(this._metrics.boss.lifetime.toFixed(2)),
      damageByRole: this._metrics.boss.damageByRole.map((v) => Math.round(v)),
    };

    return {
      task_index: this._task.task_index,
      suite: this._task.suite,
      winner,
      duration: Number(this.battleTime.toFixed(2)),
      fever_reached: this.battleTime >= FEVER_TIME,
      left_key: this._task.left_key,
      right_key: this._task.right_key,
      terrain: this.terrainProfile,
      result: {
        seed: this._task.seed,
        elapsedMs: Math.round(elapsedMs),
        weather: Number.isInteger(this._task.weather) && this._task.weather >= 0 ? this._task.weather : this.weather,
        castleHpEnd: [Math.round(this.castleHp[0]), Math.round(this.castleHp[1])],
        sides: sidesOut,
        roleDamageMatrix: this._metrics.roleDamageMatrix.map((row) => row.map((v) => Math.round(v))),
        roleKillMatrix: this._metrics.roleKillMatrix,
        skillCasts: this._skillCasts.slice(),
        boss: bossOut,
        timeline: this._metrics.timeline,
        ...(this._formationOrders ? { formationOrders: this._formationOrders } : {}),
        ...(this._targetedMetrics ? { targetedMetrics: this._targetedMetrics } : {}),
      },
    };
  }
}

export function runBalanceTask(task) {
  const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  const sim = new InstrumentedArcherSim(task);
  sim.rng = (Number(task.seed) >>> 0) || 0x20040518;
  sim.autoRandomEnemyCommander = false;
  const lockedWeather = Number.isInteger(task.weather) && task.weather >= 0 ? task.weather : -1;
  sim.sandboxConfig = {
    ...(sim.sandboxConfig || {}),
    terrain: task.terrain || 'rolling',
    weather: lockedWeather,
    boss: task.boss === 'on' ? 'on' : 'off',
  };
  const commanders = Array.isArray(task.commanders) ? task.commanders.slice() : [null, null];
  sim.startRound(Number(task.roundNum) > 0 ? Number(task.roundNum) : 1, commanders);
  if (sim.dragon && sim.dragon.alive) {
    sim._metrics.boss.spawned = true;
    sim._metrics.boss.maxHp = sim.dragon.maxHp || 0;
  }
  if (task.fixedComp) {
    sim._applyFixedInitialComposition();
    sim._fillFixedQueues();
  }

  const dt = Number(task.dt) > 0 ? Number(task.dt) : 0.05;
  const maxBattleTime = Number(task.maxBattleTime) > 0 ? Number(task.maxBattleTime) : 240;
  const maxSteps = Math.ceil(maxBattleTime / dt) + 5;

  for (let step = 0; step < maxSteps; step++) {
    if (sim.state !== RunState.Fighting || sim.battleTime >= maxBattleTime) break;
    if (lockedWeather >= 0) {
      sim.weather = lockedWeather;
      sim.weatherTimer = 60.0;
    }
    if (Array.isArray(task.disableActiveSkill)) {
      for (let side = 0; side < 2; side++) {
        if (task.disableActiveSkill[side] && sim.commanderState?.[side]) {
          sim.commanderState[side].skillCooldown = 999;
          sim.commanderState[side].skillActiveTimer = 0;
        }
      }
    }
    if (task.fixedComp || sim._cmdProfile(0)?.weights || sim._cmdProfile(1)?.weights) {
      sim._fillFixedQueues();
    }
    sim.update(dt, false);
    sim._sampleTick(dt);
  }

  const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  return sim._finalize(t1 - t0);
}
