import * as THREE from 'three';
import {
  CASTLE_HEIGHT,
  FIELD_COLUMNS as VOXEL_COLS,
  Role,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
  getUnitBlastLift,
} from '../constants.js';
import {
  createCastle,
  createCover,
  applyCommanderPalette,
  applyCastleCommanderStyle,
  createUnit,
  disposeUnit,
  updateUnit,
  updateCover,
  updateProjectileBatches,
} from '../models3d.js';
import { COMMANDERS } from '../commanders.js';
import {
  buildCommanderStanding3D,
  animateCommanderRig,
  disposeCommanderObject3D,
} from '../commander-avatars3d.js';
import {
  updateCommanderCastleDecor,
  disposeCommanderCastleDecor,
} from '../commander-castles3d.js';
import {
  COMMANDER_BY_ID,
  TERRAIN_HALF_Z,
  UNIT_POOL_LIMIT,
  standGroundOffset,
} from './constants.js';

export function unitPoolKey(s, side, role, isTroll) {
  return `${side}:${role}:${Number(Boolean(isTroll))}`;
}

export function acquireUnit(s, side, su) {
  const key = s._unitPoolKey(side, su.role, su.isTroll);
  const obj = s.unitPools.get(key)?.pop() ?? createUnit(side, su.role, Boolean(su.isTroll));
  obj.spawnSerial = su.spawnSerial;
  obj.prevX = null;
  obj.deathProgress = 0;
  obj.deathSoulSpawned = false;
  obj.animPhase = Math.random() * Math.PI * 2;
  obj._lastElemHex = undefined;
  obj.group.visible = true;
  s.scene.add(obj.group);
  return obj;
}

export function releaseUnit(s, obj) {
  s.scene.remove(obj.group);
  const key = s._unitPoolKey(obj.side, obj.role, obj.isTroll);
  if (!s.unitPools.has(key)) s.unitPools.set(key, []);
  const pool = s.unitPools.get(key);
  if (pool.length < UNIT_POOL_LIMIT) pool.push(obj);
  else disposeUnit(obj);
}

export function syncUnits(s, sim, dt) {
  const activeSet = s.activeUnits;
  activeSet.clear();
  const teams = [
    { list: sim.leftTeam || [], side: 0 },
    { list: sim.rightTeam || [], side: 1 },
    { list: sim.fieldSpectators || [], side: null },
  ];
  const leftCastleTopY = s.castles[0].group.position.y + CASTLE_HEIGHT * 0.2 * 0.68;
  const rightCastleTopY = s.castles[1].group.position.y + CASTLE_HEIGHT * 0.2 * 0.68;

  for (const { list, side: teamSide } of teams) {
    for (let i = 0; i < list.length; i++) {
      const su = list[i];
      if (!su) continue;
      const side = teamSide ?? (su.leftSide ? 0 : 1);
      const toss = su.tornado.standThrow;
      const onStands = su.spectating && toss.standBlend === 1;
      const throwY = toss.active || onStands ? gameToWorldY(toss.y) + standGroundOffset(s) * toss.standBlend : null;

      if (su.alive === true) {
        s.deadUnits.delete(su);
      } else {
        // Dead or unused slot: never re-create or loop death animation!
        if (s.deadUnits.has(su)) continue;
        const existing = s.unitMap.get(su);
        if (!existing) {
          s.deadUnits.add(su);
          continue;
        }
        // Play clean one-shot death animation + single soul wisp
        const wx = gameToWorldX(su.x);
        const wz = laneToWorldZ(su.laneOffset + su.tornado.drift);
        const wy = su.role === Role.DragonRider
          ? gameToWorldY(su.flightY ?? su.groundY ?? 120)
          : (su.garrisonSlot ?? -1) >= 0
            ? (side === 0 ? leftCastleTopY : rightCastleTopY)
            : s.getTerrainWorldY(sim, wx, wz);

        if (!existing.deathSoulSpawned) {
          existing.deathSoulSpawned = true;
          const soulHeight = existing.hpBar.position.y * (su.isTroll ? 0.46 : 0.36);
          s.vfx.spawnSoulWisp(wx, (throwY ?? wy + su.tornado.lift * 0.2) + soulHeight, wz, side, { isTroll: Boolean(su.isTroll), role: su.role });
        }
        const groundY = su.role === Role.DragonRider ? s.getTerrainWorldY(sim, wx, wz) : wy;
        updateUnit(existing, su, { x: wx, y: throwY ?? wy + su.tornado.lift * 0.2, z: wz, groundY: throwY ?? groundY }, s.time, dt, s.camera, 0);
        if (existing.deathProgress >= 1.0) {
          s.deadUnits.add(su);
          s._releaseUnit(existing);
          s.unitMap.delete(su);
        } else {
          activeSet.add(su);
        }
        continue;
      }

      activeSet.add(su);
      let obj = s.unitMap.get(su);
      if (!obj || obj.spawnSerial !== su.spawnSerial || obj.role !== su.role || obj.side !== side || Boolean(obj.isTroll) !== Boolean(su.isTroll)) {
        if (obj) s._releaseUnit(obj);
        obj = s._acquireUnit(side, su);
        s.unitMap.set(su, obj);
      }
      obj.group.visible = true;

      const wx = gameToWorldX(su.x);
      const wz = laneToWorldZ(su.laneOffset + su.tornado.drift);
      const outside = Math.abs(wx) >= VOXEL_COLS / 2 || Math.abs(wz) >= TERRAIN_HALF_Z;
      const outsideFloor = outside ? s._getOutsideGroundY(wx, wz) : null;
      let wy;
      let groundY;
      let slopeAngle = 0;

      if (su.spectating) {
        groundY = throwY ?? outsideFloor ?? s.getTerrainWorldY(sim, wx, wz);
        wy = groundY;
      } else if (su.role === Role.DragonRider) {
        wy = gameToWorldY(su.flightY ?? su.groundY ?? 120);
        groundY = s.getTerrainWorldY(sim, wx, wz);
      } else if ((su.garrisonSlot ?? -1) >= 0) {
        wy = groundY = side === 0 ? leftCastleTopY : rightCastleTopY;
      } else {
        groundY = s.getTerrainWorldY(sim, wx, wz);
        wy = groundY + getUnitBlastLift(su) * 0.2;
        const yL = s.getTerrainWorldY(sim, wx - 1.0, wz);
        const yR = s.getTerrainWorldY(sim, wx + 1.0, wz);
        slopeAngle = Math.atan2(yR - yL, 2.0) * 0.45;

        if (!toss.active && s.quality !== 'low' && (su.deployDust ?? 0) > 0 && Math.random() < dt * 10) {
          s.vfx.spawnBurst(wx, groundY + 0.15, wz, 0xcbd5e1, 2, 3.6);
        }
      }

      if (su.role === Role.Mage && sim.getUnitMagicElement) {
        su.activeMagicElement = sim.getUnitMagicElement(su);
      }
      let renderedY = su.spectating ? wy : throwY ?? wy + su.tornado.lift * 0.2;
      if (!su.spectating && outsideFloor !== null && throwY === null) {
        const height = Math.max(0, renderedY - groundY);
        renderedY += (outsideFloor - groundY) * (1 - Math.min(1, height / 8));
        groundY = outsideFloor;
      }
      updateUnit(obj, su, { x: wx, y: renderedY, z: wz, groundY: throwY ?? groundY }, s.time, dt, s.camera, slopeAngle);
    }
  }

  // Hide / remove stale unit meshes
  for (const [su, obj] of s.unitMap.entries()) {
    if (!activeSet.has(su)) {
      s._releaseUnit(obj);
      s.unitMap.delete(su);
    }
  }
}

export function syncCovers(s, sim, visible = true) {
  const covers = visible ? sim.covers || [] : [];
  while (s.coverPool.length < covers.length) {
    const idx = s.coverPool.length;
    const c = createCover(covers[idx]?.isEarthWall ? 2 : idx % 2);
    s.scene.add(c.group);
    s.coverPool.push(c);
  }
  for (let i = 0; i < s.coverPool.length; i++) {
    const sc = covers[i];
    const groundY = sc ? s.getTerrainWorldY(sim, gameToWorldX(sc.x ?? 200), laneToWorldZ(sc.laneOffset ?? 0)) : null;
    updateCover(s.coverPool[i], sc, sim.terrainY, groundY);
  }
}

export function syncArrows(s, sim) {
  if (s.projectileBatches) {
    updateProjectileBatches(s.projectileBatches, sim);
  }
}

export function rebuildBackdropCommandersCastles(s, activeId0, activeId1) {
  if (!s.backdropCommandersGroup) return;
  const key = `${activeId0 || ''}|${activeId1 || ''}`;
  if (key === s._backdropCastleKey) return;
  s._backdropCastleKey = key;

  if (s.backdropCastles?.length) {
    for (const entry of s.backdropCastles) {
      disposeCommanderCastleDecor(entry.castle);
      s.backdropCommandersGroup.remove(entry.castle.group);
      if (entry.plinth) {
        s.backdropCommandersGroup.remove(entry.plinth);
        entry.plinth.geometry?.dispose?.();
      }
    }
    s.backdropCastles = [];
  }

  const pool = COMMANDERS.filter((c) => c.id !== activeId0 && c.id !== activeId1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const slots = [
    // Back ridge behind scoreboard wall (10)
    [-74, 3.0, -56, 0.70, 0.28, 0],
    [-58, 5.4, -68, 0.74, 0.20, 0],
    [-44, 2.8, -54, 0.66, 0.14, 0],
    [-30, 5.8, -70, 0.72, 0.10, 0],
    [-19, 4.2, -60, 0.66, 0.05, 0],
    [19, 4.2, -60, 0.66, -0.05, 1],
    [30, 5.8, -70, 0.72, -0.10, 1],
    [44, 2.8, -54, 0.66, -0.14, 1],
    [58, 5.4, -68, 0.74, -0.20, 1],
    [74, 3.0, -56, 0.70, -0.28, 1],
    // Far left flank curving around arena (6)
    [-78, 2.8, -36, 0.68, 0.78, 0],
    [-82, 3.6, -16, 0.70, 1.25, 0],
    [-80, 2.4, 4, 0.68, 1.55, 0],
    [-78, 3.2, 24, 0.66, 1.92, 0],
    [-68, 2.2, 42, 0.62, 2.28, 0],
    [-50, 1.8, 54, 0.58, 2.62, 0],
    // Far right flank curving around arena (6)
    [78, 2.8, -36, 0.68, -0.78, 1],
    [82, 3.6, -16, 0.70, -1.25, 1],
    [80, 2.4, 4, 0.68, -1.55, 1],
    [78, 3.2, 24, 0.66, -1.92, 1],
    [68, 2.2, 42, 0.62, -2.28, 1],
    [50, 1.8, 54, 0.58, -2.62, 1],
  ];
  const baseY = s.backdropTerraceY ?? 5;
  const count = Math.min(slots.length, pool.length);

  for (let i = 0; i < count; i++) {
    const cmd = pool[i];
    const [x, yOffset, z, scale, rotY, sideHint] = slots[i];
    const castle = createCastle(sideHint);
    applyCastleCommanderStyle(castle, cmd);
    if (castle.commander?.unit) castle.commander.unit.visible = false;
    if (castle.cat?.group) castle.cat.group.visible = false;
    castle.group.position.set(x, baseY + yOffset, z);
    castle.group.scale.setScalar(scale);
    castle.group.rotation.y = rotY;
    castle.group.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });
    s.backdropCommandersGroup.add(castle.group);

    const plinthGeo = new THREE.BoxGeometry(10.5 * scale, 16, 12.5 * scale);
    const plinth = new THREE.Mesh(plinthGeo, s.mcMats.stoneBricks);
    plinth.position.set(x, baseY + yOffset - 8, z);
    plinth.rotation.y = rotY;
    plinth.castShadow = false;
    plinth.receiveShadow = true;
    s.backdropCommandersGroup.add(plinth);

    s.backdropCastles.push({ castle, cmd, plinth });
  }
}

export function syncCastleCommanders(s, sim, dt, walk = 1) {
  const id0 = sim.commanders?.[0] || sim.commanderState?.[0]?.id || null;
  const id1 = sim.commanders?.[1] || sim.commanderState?.[1]?.id || null;
  const ids = [id0, id1];

  if (id0 !== s.castleCommanderIds[0] || id1 !== s.castleCommanderIds[1]) {
    s._rebuildBackdropCommandersCastles(id0, id1);
    const cmds = [
      id0 ? COMMANDER_BY_ID.get(id0) || null : null,
      id1 ? COMMANDER_BY_ID.get(id1) || null : null,
    ];

    // Update both sides' shared troop & castle palettes (aware of mirror matches)
    applyCommanderPalette(0, cmds[0], cmds[1]);
    applyCommanderPalette(1, cmds[1], cmds[0]);
    applyCastleCommanderStyle(s.castles[0], cmds[0]);
    applyCastleCommanderStyle(s.castles[1], cmds[1]);

    for (let side = 0; side < 2; side++) {
      if (ids[side] === s.castleCommanderIds[side]) continue;

      const prev = s.castleCommanders[side];
      if (prev?.group) {
        s.castles[side].commandDeck.remove(prev.group);
        disposeCommanderObject3D(prev.group);
        s.castleCommanders[side] = null;
      }

      const cmd = cmds[side];
      const castle = s.castles[side];
      if (cmd) {
        const group = buildCommanderStanding3D(cmd, {
          includePedestal: false,
          includeAuraRing: true,
          castShadow: true,
        });
        // Face opposing castle (+X for side 0, -X for side 1) with a slight front-camera turn
        const baseYaw = side === 0 ? Math.PI * 0.5 - 0.16 : -Math.PI * 0.5 + 0.16;
        const baseScale = 1.28;
        group.position.set(0, 0.02, 0);
        group.scale.setScalar(baseScale);
        group.rotation.y = baseYaw;
        castle.commandDeck.add(group);
        if (castle.commander?.unit) castle.commander.unit.visible = false;
        s.castleCommanders[side] = {
          group,
          rig: group.userData.commanderRig,
          baseScale,
          baseYaw,
          commander: cmd,
        };
      } else if (castle.commander?.unit) {
        castle.commander.unit.visible = true;
      }
    }

    s.castleCommanderIds[0] = id0;
    s.castleCommanderIds[1] = id1;
  }

  for (let side = 0; side < 2; side++) {
    if (s.commanderSkillPulse[side] > 0) {
      s.commanderSkillPulse[side] = Math.max(0, s.commanderSkillPulse[side] - dt);
    }
    const entry = s.castleCommanders[side];
    if (!entry || !s.castles[side].commandDeck.visible) continue;
    const direction = side === 0 ? 1 : -1;
    entry.group.visible = walk > 0;
    entry.group.position.x = -direction * 2.65 * (1 - walk);

    const pulseNorm = s.commanderSkillPulse[side] > 0 ? s.commanderSkillPulse[side] / 1.65 : 0;
    const pulseWave = Math.sin(pulseNorm * Math.PI);
    const skillActive = (sim.commanderState?.[side]?.skillActiveTimer ?? 0) > 0;
    const hover = Math.min(1.25, (sim.rallying?.[side] ? 0.45 : 0) + (skillActive ? 0.35 : 0) + pulseWave * 1.1);

    const turn = THREE.MathUtils.smoothstep(walk, 0.72, 1);
    const yaw = THREE.MathUtils.lerp(direction * Math.PI / 2, entry.baseYaw, turn);
    animateCommanderRig(entry.rig, s.time, hover, yaw, 0);

    const stride = Math.sin(walk * Math.PI * 6) * (1 - turn);
    entry.rig.leftLeg.rotation.x = stride * 0.75;
    entry.rig.rightLeg.rotation.x = -stride * 0.75;
    entry.rig.leftArm.rotation.x -= stride * 0.55;
    entry.rig.rightArm.rotation.x += stride * 0.55;

    // Brief heroic scale & elevation pulse when casting commander skill
    const scale = entry.baseScale * (1 + pulseWave * 0.24);
    entry.group.scale.setScalar(scale);
    entry.group.position.y = 0.02 + Math.abs(stride) * 0.12 + pulseWave * 0.42;

    if (entry.rig.auraRing && entry.rig.auraMat) {
      entry.rig.auraRing.visible = walk === 1;
      const idlePulse = 0.5 + 0.5 * Math.sin(s.time * 3.1 + side * Math.PI);
      const ringScale = 1 + idlePulse * 0.04 + pulseWave * 0.36;
      entry.rig.auraRing.scale.set(ringScale, 1 + pulseWave * 0.6, ringScale);
      entry.rig.auraRing.rotation.y = s.time * (0.45 + pulseWave * 2.2) * (side === 0 ? 1 : -1);
      entry.rig.auraMat.emissiveIntensity = 0.55 + idlePulse * 0.25 + pulseWave * 2.4;
      entry.rig.auraMat.opacity = Math.min(1, 0.72 + pulseWave * 0.28);
    }
  }
}

