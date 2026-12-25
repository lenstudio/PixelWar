import {
  ArrowKind,
  MagicElement,
  POOL_CAP,
  ROLE_META,
  Role,
  Strategy,
  TEAM_SIZE,
  WeatherKind,
} from '../constants.js';
import { COMMANDER_SPECS, MARK_KIND, SHIELD_SOURCE } from './runtime-specs.js';
import {
  applyPoisonStack,
  getCmdId,
  getEnemyTeam,
  getState,
  getTeam,
  isShieldNearTroll,
  pickRobinSniperTarget,
  spawnGroundZone,
  triggerChainLightning,
} from './runtime-helpers.js';
import { getAttackRateMult } from './runtime-modifiers.js';

export function fireBonusArrowFromBow(sim, bow, { sniper = false, speedMult = 1.0, targetOverride = null, huoquVolley = false } = {}) {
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

