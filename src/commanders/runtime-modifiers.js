import {
  ArrowKind,
  CASTLE_GUARD_COUNT,
  MAX_SIMULTANEOUS_TRAINING,
  POOL_CAP,
  ROLE_COUNT,
  Role,
  Strategy,
} from '../constants.js';
import {
  COMMANDER_SPECS,
  MARK_KIND,
  MAX_GROUND_ZONES,
  createCommanderState,
  createGroundZone,
  getCommanderById,
} from './runtime-specs.js';
import {
  countAliveRole,
  countNearbyShieldsForTroll,
  getCmdId,
  getState,
  getTeam,
  isBowBehindShield,
  isShieldNearTroll,
} from './runtime-helpers.js';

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

