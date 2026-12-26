import {
  Role,
  Strategy,
  ARROW_MAGIC_ELEMENT,
  MagicElement,
  gameToWorldX,
  worldToGameX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  SPARK_COLORS,
  MAGE_VISUALS,
  normalizeColor,
  normalizeColorHex,
  populateRightAngleBolt,
  spawnIconParticles,
  spawnWardRing,
  spawnSparks,
  spawnChargeDust,
  spawnBurst,
} from './primitives.js';
import {
  spawnCrater,
  spawnExplosion,
  spawnThunderbolt,
  spawnCastleHit,
} from './impacts.js';
import {
  spawnMagicImpact,
  spawnMageOrb,
} from './projectiles.js';
import {
  triggerDragonSlayer,
  triggerDragonSwoop,
  triggerDragonFireEvent,
  triggerDragonFireImpact,
  triggerDragonLandingEvent,
} from './dragon-vfx.js';

export function findEventUnit(sim, payload, roles = null, includeDead = false) {
  if (!sim || !Number.isFinite(payload.x)) return null;
  let best = null;
  let bestScore = Infinity;
  const teams = [sim.leftTeam || [], sim.rightTeam || []];
  for (let side = 0; side < teams.length; side++) {
    if ((payload.side === 0 || payload.side === 1) && side !== payload.side) continue;
    for (const unit of teams[side]) {
      if (!unit || (!includeDead && !unit.alive) || (roles && !roles.includes(unit.role))) continue;
      const distance = Math.abs(unit.x - payload.x);
      if (distance > 9) continue;
      const score = distance + (Number.isFinite(payload.y) ? Math.abs((unit.role === Role.DragonRider ? unit.flightY : unit.groundY - 12) - payload.y) * 0.16 : 0);
      if (score < bestScore) {
        best = unit;
        bestScore = score;
      }
    }
  }
  return best;
}

export function handleVfxEvent(vfx, type, payload = {}, sim = null) {
  vfx._syncRound(sim);
  const getGroundY = (wx, wz) => {
    if (!sim?.terrainY || sim.terrainY.length === 0) return 5.5;
    const ix = Math.max(0, Math.min(sim.terrainY.length - 1, Math.round(worldToGameX(wx))));
    return gameToWorldY(sim.terrainY[ix]);
  };

  const actorRoles = type === 'shield_block' ? [Role.Shield] :
    type === 'arrow_release' || type === 'arrow_draw' ? [Role.Bow] :
    type === 'hoofbeat' ? [Role.Cavalry] : null;
  const anchorActor = type === 'shield_block' || type === 'arrow_release' || type === 'arrow_draw' ||
    type === 'hoofbeat' || type === 'hit' || type === 'headshot' || type === 'unit_die' || type === 'charge_shout';
  const eventUnit = anchorActor && payload.laneOffset === undefined ? findEventUnit(sim, payload, actorRoles, type === 'unit_die') : null;
  const wx = payload.x !== undefined ? gameToWorldX(payload.x) : payload.side === 0 ? gameToWorldX(70) : payload.side === 1 ? gameToWorldX(330) : 0;
  const wz = laneToWorldZ(payload.laneOffset ?? eventUnit?.laneOffset ?? 0);
  const wy = payload.y !== undefined ? gameToWorldY(payload.y) : getGroundY(wx, wz);

  if (type === 'combat_number') {
    const amount = Math.round(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(payload.x)) return;
    const kind = payload.kind ?? 'damage';
    const color = {
      damage: '#ffffff',
      critical: '#ffb347',
      magic: '#c084fc',
      heal: '#86efac',
      shield: '#7dd3fc',
    }[kind] ?? '#ffffff';
    const capacity = vfx.qualityScale < 0.3 ? 10 : vfx.qualityScale < 0.8 ? 20 : 36;
    const y = Number.isFinite(payload.y) ? payload.y : 282 - wy / 0.2;
    const laneOffset = payload.laneOffset ?? 0;
    // Combine rapid strikes at the same spot, keeping the battlefield readable at high speed.
    let entry = vfx.combatNumbers.find((number) => number.kind === kind && number.timer > 0.62 &&
      Math.abs(number.x - payload.x) < 2 && Math.abs(number.y - y) < 3 && Math.abs(number.laneOffset - laneOffset) < 1);
    if (entry) {
      entry.amount += amount;
      entry.timer = 0.85;
    } else {
      if (vfx.combatNumbers.length >= capacity) vfx.combatNumbers.shift();
      entry = { active: true, x: payload.x, y, laneOffset, amount, kind, timer: 0.85, color, combat: true };
      vfx.combatNumbers.push(entry);
    }
    entry.text = kind === 'heal' ? `+${entry.amount}` : kind === 'shield' ? `[${entry.amount}]` :
      kind === 'critical' ? `-${entry.amount}!` : `-${entry.amount}`;
    return;
  }

  if (type === 'castle_hit') {
    spawnCastleHit(vfx, wx, wy, wz, payload, getGroundY(wx, wz));
  } else if (type === 'hit' || type === 'headshot') {
    const critical = type === 'headshot';
    const colors = critical ? SPARK_COLORS.critical : payload.magic ? SPARK_COLORS.arcane : SPARK_COLORS.metal;
    spawnSparks(vfx, wx, wy, wz, colors, {
      count: critical ? 13 : payload.arrow ? 6 : 8,
      speed: critical ? 10 : 7.2,
      lift: critical ? 6.2 : 3.5,
      stretch: payload.arrow ? 3.1 : 2.4,
      life: critical ? 0.46 : 0.3,
    });
    if (critical) {
      spawnIconParticles(vfx, wx, wy + 0.3, wz, 'enchant', 2, { colorHex: colors[1], spread: 0.75, scale: 0.82, duration: 0.4 });
      spawnWardRing(vfx, wx, wy, wz, colors[1], 1.4, { duration: 0.28, vertical: true });
    }
  } else if (type === 'arrow_release' && Number.isFinite(payload.x)) {
    const visual = MAGE_VISUALS[ARROW_MAGIC_ELEMENT[payload.kind]];
    spawnSparks(vfx, wx, wy, wz, visual?.colors ?? SPARK_COLORS.metal, {
      count: visual ? 7 : 4, direction: payload.side === 1 ? -1 : 1, speed: 5.5,
      spread: 1.3, lift: 2.8, gravity: 9, life: 0.3, size: visual ? 1.1 : 0.62,
    });
  } else if (type === 'arrow_draw' && Number.isFinite(payload.x)) {
    spawnIconParticles(vfx, wx, wy + 0.05, wz, 'enchant', 1, { colorHex: 0xfef3c7, spread: 0.15, scale: 0.42, vyBase: 0.5, duration: 0.38 });
  } else if (type === 'catapult_fire' && Number.isFinite(payload.x)) {
    const direction = payload.side === 1 ? -1 : 1;
    spawnSparks(vfx, wx, wy, wz, SPARK_COLORS.earth, { count: 8, direction, speed: 7, lift: 6, stretch: 1.2, life: 0.38 });
    spawnChargeDust(vfx, wx - direction * 0.8, getGroundY(wx, wz), wz, direction, true);
    spawnWardRing(vfx, wx - direction * 0.65, getGroundY(wx, wz) + 0.1, wz, 0xb6a38f, 1.9, { duration: 0.32 });
  } else if (type === 'hoofbeat' && Number.isFinite(payload.x)) {
    const direction = payload.facing ?? Math.sign(eventUnit?.vx || (payload.side === 1 ? -1 : 1));
    const groundY = getGroundY(wx, wz);
    spawnChargeDust(vfx, wx, groundY, wz, direction, payload.charging);
    if (payload.charging) {
      spawnSparks(vfx, wx - direction * 0.55, groundY + 0.2, wz, SPARK_COLORS.earth,
        { count: 4, direction: -direction, speed: 5, lift: 1.4, life: 0.3, stretch: 2.5 });
    }
  } else if (type === 'charge_shout') {
    const direction = Math.sign(eventUnit?.vx || (payload.side === 1 ? -1 : 1));
    const groundY = getGroundY(wx, wz);
    spawnChargeDust(vfx, wx, groundY, wz, direction, true);
    spawnSparks(vfx, wx, groundY + 0.6, wz, SPARK_COLORS.wind, { count: payload.mass ? 9 : 5, direction: -direction, spread: 1.25, speed: 8.5, lift: 1.2, stretch: 3.6, life: 0.45, gravity: 1 });
    spawnWardRing(vfx, wx, groundY + 0.14, wz, payload.side === 1 ? 0xfda4af : 0x93c5fd, payload.mass ? 5 : 1.8, { duration: 0.46 });
  } else if (type === 'heal') {
    spawnWardRing(vfx, wx, wy + 0.4, wz, 0x4ade80, 4.2);
    spawnBurst(vfx, wx, wy + 1.5, wz, 0x86efac, 8, 6);
    spawnIconParticles(vfx, wx, wy + 1.4, wz, 'heal', 5, { spread: 2.4, scale: 0.72 });
  } else if (type === 'shield_block') {
    const direction = payload.facing ?? eventUnit?.facing ?? (eventUnit?.leftSide === false ? -1 : 1);
    const hitX = wx + direction * 0.45;
    const strong = payload.ironWall || payload.brace;
    spawnWardRing(vfx, hitX, wy + 0.2, wz, strong ? 0xfef08a : 0xbae6fd, strong ? 2.1 : 1.3, { vertical: true, duration: 0.38, angle: Math.PI / 4 });
    spawnSparks(vfx, hitX, wy + 0.2, wz, strong ? SPARK_COLORS.critical : SPARK_COLORS.shield, { count: strong ? 12 : 7, direction, speed: strong ? 9 : 7, spread: 2.5, stretch: 3, life: 0.37 });
    spawnIconParticles(vfx, hitX, wy + 0.14, wz, 'enchant', 1, { colorHex: strong ? 0xfef3c7 : 0xe0f2fe, spread: 0.1, scale: 0.62, vyBase: 0, duration: 0.24 });
  } else if (type === 'unit_die') {
    spawnBurst(vfx, wx, wy + 0.6, wz, 0xd6d3d1, 8, 5);
  } else if (type === 'crater') {
    const r = Math.max(2.6, (payload.radius ?? 24) * 0.18);
    spawnCrater(vfx, wx, getGroundY(wx, wz), wz, r, false);
  } else if (type === 'earthquake') {
    if (payload.phase === 'start' || payload.phase === 'wave') {
      const count = payload.phase === 'start' ? 6 : 3;
      for (let i = 0; i < count; i++) {
        const ex = (Math.random() - 0.5) * 84;
        const ez = (Math.random() - 0.5) * 14;
        const gy = getGroundY(ex, ez);
        if (payload.phase === 'start') {
          spawnExplosion(vfx, ex, gy + 0.35, ez, 3.2, 0x92703c, {});
        } else {
          spawnBurst(vfx, ex, gy + 0.3, ez, i % 2 === 0 ? 0x92703c : 0xa17c52, 9, 5.5);
        }
      }
    }
  } else if (type === 'dragon_slayer') {
    triggerDragonSlayer(vfx, wx, wy, wz, payload, getGroundY);
  } else if (type === 'dragon_swoop') {
    triggerDragonSwoop(vfx, wx, wz, payload, getGroundY);
  } else if (type === 'dragon_fire') {
    triggerDragonFireEvent(vfx, wx, wy, wz, payload, getGroundY);
  } else if (type === 'dragon_fire_impact') {
    triggerDragonFireImpact(vfx, wx, wz, payload, getGroundY);
  } else if (type === 'dragon_grab' || type === 'dragon_land' || type === 'stand_land') {
    triggerDragonLandingEvent(vfx, type, wx, wy, wz, payload);
  } else if (type === 'ward') {
    const col = payload.side === 1 ? 0xf43f5e : 0x38bdf8;
    spawnWardRing(vfx, wx, wy + 0.7, wz, col, 4.8);
    spawnBurst(vfx, wx, wy + 1.2, wz, col, 7, 7);
    spawnIconParticles(vfx, wx, wy + 1.3, wz, 'enchant', 5, { colorHex: col, spread: 2.2, scale: 0.68 });
  } else if (type === 'volley_boost') {
    const side = payload.side ?? 0;
    const sx = side === 0 ? gameToWorldX(70) : gameToWorldX(330);
    const sy = getGroundY(sx, 0);
    spawnWardRing(vfx, sx, sy + 0.7, 0, 0xfde047, 10);
    spawnIconParticles(vfx, sx, sy + 2.0, 0, 'enchant', 8, { colorHex: 0xfde047, spread: 6.0, scale: 0.8 });
  } else if (type === 'castle_fire_rain') {
    spawnWardRing(vfx, wx, wy + 1.0, 0, 0xf97316, 12);
    spawnBurst(vfx, wx, wy + 1.5, 0, 0xfb923c, 16, 9);
    spawnIconParticles(vfx, wx, wy + 1.8, 0, 'flame', 14, { spread: 6.5, scale: 0.9 });
  } else if (type === 'thunder') {
    const col = payload.color ?? (payload.side === 1 ? 0xfb7185 : 0x38bdf8);
    if (payload.side === 0 || payload.side === 1) vfx._lastThunderFlash[payload.side] = sim?.thunderFlash?.[payload.side] ?? 0.35;
    spawnThunderbolt(vfx, wx, getGroundY(wx, wz), wz, col);
  } else if (type === 'lightning') {
    vfx._lastLightningTimer = sim?.lightningTimer ?? 0.25;
    spawnThunderbolt(vfx, wx, getGroundY(wx, wz), wz, 0x38bdf8);
  } else if (type === 'explosion') {
    const r = Math.max(3.2, (payload.radius ?? 28) * 0.22);
    spawnExplosion(vfx, wx, wy + 0.35, wz, r, payload.boulder ? 0xf97316 : 0xfb923c, { isBoulder: !!payload.boulder });
    if (payload.boulder || r >= 4.2) {
      spawnCrater(vfx, wx, getGroundY(wx, wz), wz, r * 0.8, false);
    }
  } else if (type === 'strategy') {
    const side = payload.side ?? 0;
    const sx = side === 0 ? gameToWorldX(70) : gameToWorldX(330);
    const sy = getGroundY(sx, 0);
    if (payload.strategyId === Strategy.HolyHeal || payload.strategyId === Strategy.Recover) {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0x4ade80, 14);
      spawnBurst(vfx, sx, sy + 2.0, 0, 0x86efac, 18, 9);
      spawnIconParticles(vfx, sx, sy + 2.2, 0, 'heal', 12, { spread: 10.0, scale: 0.9 });
    } else if (payload.strategyId === Strategy.MagicShield || payload.strategyId === Strategy.IronWall || payload.strategyId === Strategy.Fortify) {
      const col = side === 0 ? 0x38bdf8 : 0xf43f5e;
      spawnWardRing(vfx, sx, sy + 0.7, 0, col, 16);
      spawnBurst(vfx, sx, sy + 2.2, 0, side === 0 ? 0xbae6fd : 0xfda4af, 16, 8);
      spawnIconParticles(vfx, sx, sy + 2.2, 0, 'enchant', 12, { colorHex: col, spread: 10.0, scale: 0.88 });
    } else if (payload.strategyId === Strategy.Thunder) {
      const tx = gameToWorldX(sim?.thunderX?.[side] ?? (side === 0 ? 290 : 110));
      spawnThunderbolt(vfx, tx, getGroundY(tx, 0), 0, side === 0 ? 0x38bdf8 : 0xfb7185);
    } else if (payload.strategyId === Strategy.Hurricane) {
      vfx.hurricaneTimer = 3.5;
    } else if (payload.strategyId === Strategy.FireArrow) {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0xf97316, 12);
      spawnIconParticles(vfx, sx, sy + 2.0, 0, 'flame', 10, { spread: 8.5, scale: 0.85 });
    } else if (payload.strategyId === Strategy.IceArrow) {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0x38bdf8, 12);
      spawnIconParticles(vfx, sx, sy + 2.0, 0, 'enchant', 10, { colorHex: 0x7dd3fc, spread: 8.5, scale: 0.85 });
    } else if (payload.strategyId === Strategy.PoisonArrow) {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0x22c55e, 12);
      spawnIconParticles(vfx, sx, sy + 2.0, 0, 'enchant', 10, { colorHex: 0x4ade80, spread: 8.5, scale: 0.85 });
    } else if (payload.strategyId === Strategy.SummonTroll) {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0x4ade80, 15);
      spawnBurst(vfx, sx, sy + 1.8, 0, 0xd97706, 20, 10);
      spawnIconParticles(vfx, sx, sy + 2.2, 0, 'enchant', 10, { colorHex: 0x4ade80, spread: 8.0, scale: 0.9 });
      spawnIconParticles(vfx, sx, sy + 2.4, 0, 'flame', 8, { spread: 6.5, scale: 0.82 });
    } else if (payload.strategyId === Strategy.DragonRage) {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0xd946ef, 13);
      spawnIconParticles(vfx, sx, sy + 2.2, 0, 'dragon', 10, { spread: 8.5, scale: 0.9 });
    } else {
      spawnWardRing(vfx, sx, sy + 0.7, 0, 0xfde047, 12);
      spawnIconParticles(vfx, sx, sy + 2.0, 0, 'enchant', 9, { colorHex: 0xfde047, spread: 8.0, scale: 0.82 });
    }
  } else if (type === 'magic_cast' || type === 'element_impact') {
    if (type === 'magic_cast' && !payload.terrain && Number.isFinite(payload.fromX)) {
      spawnMageOrb(vfx, payload, sim, getGroundY);
    } else {
      spawnMagicImpact(vfx, wx, wy + 0.35, wz, payload.element ?? MagicElement.Fire, payload.side, payload.terrain);
    }
  } else if (type === 'ice_thaw') {
    spawnSparks(vfx, wx, wy, wz, SPARK_COLORS.ice, { count: 12, speed: 5.5, lift: 2.8, gravity: 13, stretch: 2.5, size: 1.4, life: 0.55 });
  } else if (type === 'cleanse') {
    spawnWardRing(vfx, wx, wy + 0.6, wz, 0xfef9c3, 4.6);
    spawnBurst(vfx, wx, wy + 1.3, wz, 0xe0f2fe, 9, 6.5);
    spawnIconParticles(vfx, wx, wy + 1.6, wz, 'enchant', 6, {
      colorHex: 0xfef08a,
      spread: 2.6,
      scale: 0.76,
    });
  } else if (type === 'commander_skill') {
    const colHex = normalizeColor(payload.color) || (payload.side === 1 ? 0xf87171 : 0x38bdf8);
    const rWorld = Math.max(2.6, Math.min(18, (payload.radius ?? 55) * 0.16));
    const gy = Math.max(0.25, getGroundY(wx, wz));
    const kind = payload.kind || 'shield';
    spawnWardRing(vfx, wx, gy + 0.45, wz, colHex, rWorld, { duration: 0.88, spin: 0.85 });
    if (payload.cast) {
      const teamColor = payload.side === 1 ? 0xfda4af : 0x93c5fd;
      spawnWardRing(vfx, wx, gy + 0.2, wz, teamColor, rWorld * 1.12, { duration: 1.12, spin: -0.65 });
    }
    if (kind === 'sanctuary' || kind === 'awaken') {
      spawnIconParticles(vfx, wx, gy + 1.2, wz, kind === 'sanctuary' ? 'heal' : 'enchant', 10, {
        colorHex: colHex,
        spread: rWorld * 0.75,
        scale: 0.88,
      });
      spawnBurst(vfx, wx, gy + 1.0, wz, colHex, 12, 6.5);
    } else if (kind === 'fire_wall' || kind === 'dragon_dive' || kind === 'blood_rage') {
      const sparkY = kind === 'dragon_dive' ? Math.max(gy + 0.6, wy) : gy + 0.6;
      spawnSparks(vfx, wx, sparkY, wz, kind === 'dragon_dive' ? SPARK_COLORS.dragon : SPARK_COLORS.flame, {
        count: 16,
        speed: 8.5,
        lift: 5.5,
        life: 0.6,
      });
      spawnIconParticles(vfx, wx, sparkY + 0.5, wz, kind === 'dragon_dive' ? 'dragon' : 'flame', 10, {
        spread: rWorld * 0.7,
        scale: 0.9,
      });
    } else if (kind === 'freeze') {
      spawnSparks(vfx, wx, gy + 0.5, wz, SPARK_COLORS.ice, { count: 14, speed: 7.2, lift: 4.5, life: 0.58 });
      spawnIconParticles(vfx, wx, gy + 1.1, wz, 'ice', 8, { spread: rWorld * 0.65, scale: 0.82 });
    } else if (kind === 'poison_cloud') {
      spawnSparks(vfx, wx, gy + 0.5, wz, SPARK_COLORS.poison, { count: 12, speed: 5.0, lift: 3.2, life: 0.75 });
      spawnIconParticles(vfx, wx, gy + 1.0, wz, 'poison', 8, { spread: rWorld * 0.7, scale: 0.85 });
    } else if (kind === 'wind' || kind === 'blitz' || kind === 'charge') {
      const dir = payload.side === 1 ? -1 : 1;
      spawnSparks(vfx, wx, gy + 0.8, wz, SPARK_COLORS.wind, {
        count: 14,
        direction: dir,
        spread: 1.5,
        speed: 10.5,
        lift: 2.0,
        stretch: 3.8,
        life: 0.48,
      });
      spawnIconParticles(vfx, wx, gy + 1.3, wz, 'enchant', 7, { colorHex: colHex, spread: rWorld * 0.6, scale: 0.8 });
    } else if (kind === 'thunder') {
      spawnSparks(vfx, wx, gy + 0.8, wz, SPARK_COLORS.arcane, { count: 16, speed: 9.0, lift: 6.5, life: 0.52 });
      spawnWardRing(vfx, wx, gy + 0.8, wz, 0xe0f2fe, rWorld * 0.75, { duration: 0.5, vertical: true });
    } else if (kind === 'shield' || kind === 'fortify' || kind === 'phalanx' || kind === 'arcane_curtain') {
      spawnWardRing(vfx, wx, gy + 2.2, wz, colHex, rWorld * 0.72, { duration: 0.96, vertical: true });
      spawnSparks(vfx, wx, gy + 1.0, wz, SPARK_COLORS.shield, { count: 12, speed: 6.5, lift: 4, life: 0.6 });
    } else if (kind === 'star_circle' || kind === 'mirror' || kind === 'dice' || kind === 'snipe') {
      spawnWardRing(vfx, wx, gy + 1.0, wz, colHex, rWorld * 0.62, { duration: 1.05, angle: Math.PI / 4, spin: -1.5 });
      spawnIconParticles(vfx, wx, gy + 2.2, wz, 'enchant', 11, {
        colorHex: colHex, spread: rWorld * 0.65, scale: 1.02, vyBase: 3,
      });
    } else {
      spawnBurst(vfx, wx, gy + 1.2, wz, colHex, 14, 7.2);
      spawnIconParticles(vfx, wx, gy + 1.3, wz, 'enchant', 8, {
        colorHex: colHex,
        spread: rWorld * 0.65,
        scale: 0.84,
      });
    }
  } else if (type === 'chain_lightning') {
    const colHex = normalizeColorHex(payload.color ?? 0x7dd3fc);
    const x1 = gameToWorldX(payload.x1 ?? 200);
    const y1 = gameToWorldY(payload.y1 ?? 220);
    const x2 = gameToWorldX(payload.x2 ?? 200);
    const y2 = gameToWorldY(payload.y2 ?? 220);
    const z1 = laneToWorldZ(payload.lane1 ?? 0);
    const z2 = laneToWorldZ(payload.lane2 ?? 0);
    const slot = vfx.thunderPool.find(t => t.life <= 0) || vfx.thunderPool.reduce((oldest, t) => t.life < oldest.life ? t : oldest);
    slot.x = x2;
    slot.z = z2;
    slot.life = slot.maxLife;
    slot.strikeY = y2 - 1.1;
    slot.coreColor = 0xf5f3ff;
    slot.glowColor = colHex;
    slot.flashColor = colHex;
    populateRightAngleBolt(slot.coreSegs, x1 - x2, y1, z1 - z2, 0, y2, 0, 1.6, 1.2, 0.2, slot.glowSegs, 1.6);
    spawnSparks(vfx, x2, y2, z2, SPARK_COLORS.thunder, { count: 7, speed: 5, lift: 4, stretch: 3, life: 0.38 });
  } else if (type === 'role_level_up') {
    const isLv3 = (payload.level ?? 2) >= 3;
    const colorHex = isLv3 ? 0xfbbf24 : 0x38bdf8;
    const burstHex = isLv3 ? 0xfef08a : 0xe0f2fe;
    const targets = Array.isArray(payload.promotedUnits) && payload.promotedUnits.length > 0
      ? payload.promotedUnits.slice(0, 6)
      : [{ x: payload.x, y: payload.y, laneOffset: payload.laneOffset }];
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const ux = target.x !== undefined ? gameToWorldX(target.x) : wx;
      const uz = laneToWorldZ(target.laneOffset ?? payload.laneOffset ?? 0);
      const uy = target.y !== undefined ? gameToWorldY(target.y) : getGroundY(ux, uz);
      sumX += ux;
      sumY += uy;
      sumZ += uz;
      spawnWardRing(vfx, ux, uy + 0.35, uz, colorHex, isLv3 ? 6.2 : 4.5, {
        duration: isLv3 ? 1.15 : 0.78,
        spin: isLv3 ? 1.8 : 1.0,
      });
      spawnBurst(vfx, ux, uy + 1.15, uz, burstHex, isLv3 ? 20 : 12, isLv3 ? 9.5 : 6.2);
      spawnIconParticles(vfx, ux, uy + 1.3, uz, 'enchant', isLv3 ? 12 : 7, {
        colorHex,
        spread: isLv3 ? 3.2 : 2.0,
        scale: isLv3 ? 1.0 : 0.78,
        vyBase: isLv3 ? 3.4 : 1.8,
        duration: isLv3 ? 1.2 : 0.9,
      });
      if (isLv3) {
        // Outer golden shockwave ring
        spawnWardRing(vfx, ux, uy + 0.55, uz, 0xfef08a, 8.5, {
          duration: 1.32,
          spin: -1.35,
        });
        // Tall radiant vertical golden pillar rings
        spawnWardRing(vfx, ux, uy + 2.0, uz, 0xfbbf24, 4.4, {
          duration: 1.15,
          vertical: true,
          spin: -1.2,
        });
        spawnWardRing(vfx, ux, uy + 4.8, uz, 0xfef08a, 3.6, {
          duration: 1.25,
          vertical: true,
          spin: 1.5,
        });
        spawnWardRing(vfx, ux, uy + 7.4, uz, 0xffffff, 2.6, {
          duration: 1.0,
          vertical: true,
          spin: -2.0,
        });
        spawnSparks(vfx, ux, uy + 0.8, uz, SPARK_COLORS.critical, {
          count: 14,
          speed: 5.5,
          lift: 13.5,
          gravity: 11,
          stretch: 3.4,
          life: 0.82,
          size: 1.15,
        });
      } else if (i === 0) {
        spawnWardRing(vfx, ux, uy + 0.5, uz, 0xe0f2fe, 6.2, {
          duration: 0.92,
          spin: -0.8,
        });
      }
    }
    if (isLv3 && targets.length > 0) {
      const cx = sumX / targets.length;
      const cy = sumY / targets.length;
      const cz = sumZ / targets.length;
      // Arena-scale squad promotion shockwave & soaring golden beacon
      spawnWardRing(vfx, cx, cy + 0.45, cz, 0xfbbf24, 13.0, {
        duration: 1.4,
        spin: 0.9,
      });
      spawnIconParticles(vfx, cx, cy + 1.8, cz, 'enchant', 16, {
        colorHex: 0xfef08a,
        spread: 5.5,
        scale: 1.18,
        vyBase: 5.6,
        duration: 1.35,
      });
    }
  }
}
