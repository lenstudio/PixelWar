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
import { getHeroSpec } from '../commanders/hero-ai.js';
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
    const hero = sim.commanderState?.[side]?.hero;
    const heroOnField = Boolean(hero && (hero.phase === 'entering' || hero.phase === 'active' || hero.phase === 'returning'));
    const entry = s.castleCommanders[side];
    if (!entry || !s.castles[side].commandDeck.visible) continue;
    const direction = side === 0 ? 1 : -1;
    entry.group.visible = walk > 0 && !heroOnField;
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

  // Sync descending field heroes (dramatic drop-in, aura ring, walk/attack, floating HP bar)
  if (!s.fieldHeroes) s.fieldHeroes = [null, null];
  for (let side = 0; side < 2; side++) {
    const hero = sim.commanderState?.[side]?.hero;
    const cmdId = ids[side];
    const cmd = cmdId ? COMMANDER_BY_ID.get(cmdId) || null : null;
    const activePhase = hero && (hero.phase === 'entering' || hero.phase === 'active' || hero.phase === 'returning');
    let fh = s.fieldHeroes[side];

    if (!activePhase || !cmd) {
      if (fh?.group) fh.group.visible = false;
      continue;
    }

    if (!fh || fh.id !== cmdId) {
      if (fh?.group) {
        s.scene.remove(fh.group);
        disposeCommanderObject3D(fh.group);
      }
      const group = buildCommanderStanding3D(cmd, {
        includePedestal: false,
        includeAuraRing: true,
        castShadow: true,
      });
      const spec = getHeroSpec(cmdId);
      const isDragonHero = Boolean(spec?.flying || spec?.roleProxy === Role.DragonRider);
      const mount = isDragonHero ? buildCommanderDragonMount(side, cmd) : buildCommanderMount(side, cmd);
      group.add(mount.group);
      // Unified high-contrast nameplate + framed HP bar Sprite (zero lookAt/offset bugs)
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 256;
      labelCanvas.height = 96;
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }));
      labelSprite.position.set(0, 6.35, 0);
      labelSprite.scale.set(5.8, 2.18, 1);
      labelSprite.renderOrder = 30;
      group.add(labelSprite);

      // Soft volumetric spotlight beam (very tall + smooth alpha gradient so the top never cuts off)
      const beamCanvas = document.createElement('canvas');
      beamCanvas.width = 4;
      beamCanvas.height = 128;
      const bctx = beamCanvas.getContext('2d');
      const bgrad = bctx.createLinearGradient(0, 0, 0, 128);
      bgrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
      bgrad.addColorStop(0.28, 'rgba(255,255,255,0.10)');
      bgrad.addColorStop(0.68, 'rgba(255,255,255,0.42)');
      bgrad.addColorStop(0.92, 'rgba(255,255,255,0.75)');
      bgrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      bctx.fillStyle = bgrad;
      bctx.fillRect(0, 0, 4, 128);
      const beamTex = new THREE.CanvasTexture(beamCanvas);
      const beaconGeo = new THREE.CylinderGeometry(1.15, 2.05, 68, 20, 1, true);
      beaconGeo.translate(0, 34, 0);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: side === 0 ? 0x38bdf8 : 0xfb7185,
        map: beamTex,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.renderOrder = 12;
      group.add(beacon);

      // Wide ground halo ring
      const haloGeo = new THREE.RingGeometry(2.55, 3.05, 28);
      haloGeo.rotateX(-Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({
        color: side === 0 ? 0x38bdf8 : 0xfb7185,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(0, 0.14, 0);
      halo.renderOrder = 13;
      group.add(halo);

      s.scene.add(group);
      fh = {
        id: cmdId,
        labelText: `★ ${side === 0 ? '蓝帅' : '红帅'} · ${cmd.name || cmdId}`,
        group,
        mount,
        rig: group.userData.commanderRig,
        labelCanvas,
        labelTex,
        labelSprite,
        lastHudKey: '',
        beacon,
        beaconMat,
        halo,
        haloMat,
        lastBurstAt: 0,
        color: new THREE.Color(cmd.color || (side === 0 ? '#38bdf8' : '#f43f5e')),
      };
      s.fieldHeroes[side] = fh;
    }

    fh.group.visible = true;
    const wx = gameToWorldX(hero.x);
    const wz = laneToWorldZ(hero.laneOffset || 0);
    const groundY = s.getTerrainWorldY(sim, wx, wz);
    let wy = hero.flightY > 40 ? gameToWorldY(hero.flightY) : groundY;
    let scale = 1.62;

    if (hero.phase === 'entering') {
      const t = Math.max(0, Math.min(1, 1 - hero.phaseTimer / 1.6));
      scale = 1.38 + t * 0.24;
      if (s.quality !== 'low' && Math.random() < dt * 22) {
        s.vfx.spawnBurst(wx, wy + 1.4, wz, Math.random() < 0.5 ? fh.color.getHex() : 0xfde047, 4, 7.2);
      }
    } else if (hero.phase === 'returning') {
      const t = Math.max(0, Math.min(1, 1 - hero.phaseTimer / 0.8));
      wy += t * 22.0;
      scale = 1.62 * (1 - t * 0.65);
    } else {
      const atkPulse = hero.attackFlash > 0 ? Math.sin(Math.min(1, hero.attackFlash / 0.28) * Math.PI) : 0;
      scale = 1.62 + atkPulse * 0.14;
    }

    const dir = hero.facing >= 0 ? 1 : -1;
    const atkDur = 0.42;
    const atkPhase = hero.attackFlash > 0 ? Math.max(0, Math.min(1, hero.attackFlash / atkDur)) : 0;
    const atkSwing = Math.sin(atkPhase * Math.PI);

    fh.group.position.set(wx + dir * atkSwing * 0.85, wy + 0.05 + atkSwing * 0.25, wz);
    fh.group.scale.setScalar(scale);
    fh.group.rotation.z = -dir * atkSwing * 0.18;
    const yaw = hero.facing >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const hover = hero.flightY > 40 ? 0.9 : (hero.attackFlash > 0 ? 0.85 : 0.25);
    animateCommanderRig(fh.rig, s.time, hover, yaw, 0);

    // Clear, dramatic weapon swing & lunge animation when attacking!
    if (atkSwing > 0.02) {
      if (fh.rig.rightArm) {
        fh.rig.rightArm.rotation.x = -1.75 + (1 - atkPhase) * 2.55;
        fh.rig.rightArm.rotation.z = -0.25 * atkSwing;
      }
      if (fh.rig.leftArm) {
        fh.rig.leftArm.rotation.x = -0.45 - atkSwing * 0.65;
      }
      if (fh.rig.body) {
        fh.rig.body.rotation.y = (0.5 - atkPhase) * 0.75 * dir;
      }
      if (s.quality !== 'low' && atkPhase > 0.42 && atkPhase < 0.78 && s.time - (fh.lastSwingBurstAt || 0) >= 0.22) {
        fh.lastSwingBurstAt = s.time;
        s.vfx.spawnBurst(wx + dir * 2.1, wy + 1.8, wz, fh.color.getHex(), 5, 7.5);
      }
    } else if (fh.rig.body) {
      fh.rig.body.rotation.y = 0;
    }

    // Mounted horse / dragon gait animation & seated commander posture
    const moveSpeedRatio = Math.min(1, Math.abs(hero.vx || 0) / 8);
    const gait = hero.walkPhase * 1.4 || s.time * 6;
    let mountBob = 0;
    if (fh.mount?.isDragon) {
      const m = fh.mount;
      const flapFreq = hero.attackFlash > 0 ? 9.2 : 5.4 + moveSpeedRatio * 1.8;
      const flap = Math.sin(s.time * flapFreq + side * 1.2);
      mountBob = flap * 0.16;
      m.bodyGroup.position.y = mountBob;
      m.wingL.rotation.z = 0.28 + flap * 0.52;
      m.wingR.rotation.z = -0.28 - flap * 0.52;
      m.headRig.rotation.x = Math.cos(s.time * 3.0) * 0.08 - (hero.attackFlash > 0 ? 0.18 : 0);
      m.tailRig.rotation.x = -0.10 + Math.sin(s.time * 3.2) * 0.14;
      m.tailRig.rotation.y = Math.sin(s.time * 2.4) * 0.22;
    } else if (fh.mount) {
      const m = fh.mount;
      mountBob = moveSpeedRatio > 0.05 ? Math.abs(Math.sin(gait)) * 0.09 * moveSpeedRatio : Math.sin(s.time * 2.2) * 0.025;
      m.bodyGroup.position.y = mountBob;
      const legSwing = Math.sin(gait) * 0.56 * moveSpeedRatio;
      m.legs[0].rotation.x = legSwing;
      m.legs[3].rotation.x = legSwing;
      m.legs[1].rotation.x = -legSwing;
      m.legs[2].rotation.x = -legSwing;
      m.headRig.rotation.x = Math.cos(gait * 2) * 0.06 * moveSpeedRatio;
      m.tailRig.rotation.x = -0.18 + Math.sin(gait) * 0.22 * moveSpeedRatio;
      m.tailRig.rotation.y = Math.sin(s.time * 3.5) * (0.08 + 0.14 * moveSpeedRatio);
    }
    if (fh.rig.bodyRoot) {
      fh.rig.bodyRoot.position.y = (fh.mount?.seatY ?? 1.22) + mountBob;
    }
    if (fh.rig.leftLeg && fh.rig.rightLeg) {
      const legSpread = fh.mount?.isDragon ? 0.52 : 0.46;
      fh.rig.leftLeg.position.set(-legSpread, 0.34, 0.08);
      fh.rig.rightLeg.position.set(legSpread, 0.34, 0.08);
      fh.rig.leftLeg.rotation.set(-0.56, 0, 0.14);
      fh.rig.rightLeg.rotation.set(-0.56, 0, -0.14);
    }

    if (fh.rig.auraRing && fh.rig.auraMat) {
      fh.rig.auraRing.visible = true;
      const pulse = 0.5 + 0.5 * Math.sin(s.time * 4.2 + side * Math.PI);
      const rs = 1.35 + pulse * 0.18 + (hero.unyieldingTimer > 0 ? 0.4 : 0);
      fh.rig.auraRing.scale.set(rs, 1, rs);
      fh.rig.auraRing.rotation.y = s.time * (1.2 + (hero.unyieldingTimer > 0 ? 2.5 : 0)) * (side === 0 ? 1 : -1);
      fh.rig.auraMat.emissiveIntensity = hero.unyieldingTimer > 0 ? 2.2 : 1.0 + pulse * 0.5;
      fh.rig.auraMat.opacity = 0.85;
    }

    const pulseBeat = 0.5 + 0.5 * Math.sin(s.time * 5.0 + side * Math.PI);
    const isGold = hero.unyieldingTimer > 0;
    const isSkillFlash = hero.attackFlash > 0.30;
    const accentHex = isGold ? 0xfbbf24 : (side === 0 ? 0x38bdf8 : 0xfb7185);
    if (fh.beacon && fh.beaconMat) {
      fh.beacon.visible = hero.phase !== 'returning';
      fh.beaconMat.color.setHex(isSkillFlash ? 0xfef08a : accentHex);
      fh.beaconMat.opacity = hero.phase === 'entering'
        ? 0.34
        : isSkillFlash
          ? 0.38
          : (isGold ? 0.32 : 0.20 + pulseBeat * 0.06);
    }
    if (fh.halo && fh.haloMat) {
      fh.halo.visible = hero.phase === 'active' || hero.phase === 'entering';
      const hs = 1.0 + pulseBeat * 0.14 + (isGold ? 0.18 : 0) + (isSkillFlash ? 0.45 : 0);
      fh.halo.scale.set(hs, 1, hs);
      fh.haloMat.color.setHex(isSkillFlash ? 0xfef08a : accentHex);
      fh.haloMat.opacity = isGold || isSkillFlash ? 0.96 : 0.72 + pulseBeat * 0.2;
    }
    // Skill cast / stadium cheer burst VFX (throttled cleanly)
    if (hero.phase === 'active' && (isSkillFlash || isGold) && s.quality !== 'low' && s.time - (fh.lastBurstAt || 0) >= 0.18) {
      fh.lastBurstAt = s.time;
      s.vfx.spawnBurst(wx, wy + 1.8, wz, isSkillFlash ? 0xfef08a : fh.color.getHex(), isSkillFlash ? 7 : 4, isSkillFlash ? 8.5 : 5.5);
    }
    if ((sim.heroCheerTimer ?? 0) > 0 && s.quality !== 'low' && Math.random() < dt * 12) {
      const sideSign = Math.random() < 0.5 ? -1 : 1;
      const cx = wx + (Math.random() - 0.5) * 26;
      const cz = sideSign * (13 + Math.random() * 6);
      s.vfx.spawnBurst(cx, 6 + Math.random() * 4, cz, Math.random() < 0.5 ? 0xfde047 : fh.color.getHex(), 2, 6.2);
    }

    const hpRatio = hero.phase === 'entering' ? 1 : Math.max(0, Math.min(1, hero.hp / Math.max(1, hero.maxHp)));
    const showHud = hero.phase === 'active' || hero.phase === 'entering';
    fh.labelSprite.visible = showHud;
    if (showHud) {
      const pctInt = Math.round(hpRatio * 100);
      const hudKey = `${pctInt}:${isGold ? 1 : 0}:${isSkillFlash ? 1 : 0}`;
      if (hudKey !== fh.lastHudKey) {
        fh.lastHudKey = hudKey;
        const ctx2d = fh.labelCanvas.getContext('2d');
        const borderCol = isGold || isSkillFlash ? '#fde047' : (side === 0 ? '#38bdf8' : '#fb7185');
        const barCol = isGold ? '#fbbf24' : (side === 0 ? '#38bdf8' : '#f43f5e');
        ctx2d.clearRect(0, 0, 256, 96);
        // Name pill
        ctx2d.fillStyle = 'rgba(15, 23, 42, 0.90)';
        ctx2d.strokeStyle = borderCol;
        ctx2d.lineWidth = 4;
        ctx2d.beginPath();
        ctx2d.roundRect(10, 6, 236, 46, 13);
        ctx2d.fill();
        ctx2d.stroke();
        ctx2d.font = 'bold 26px "Noto Sans SC", system-ui, sans-serif';
        ctx2d.textAlign = 'center';
        ctx2d.textBaseline = 'middle';
        ctx2d.fillStyle = '#fde047';
        ctx2d.fillText(fh.labelText, 128, 30);
        // Framed HP bar directly below pill
        ctx2d.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx2d.strokeStyle = '#fef08a';
        ctx2d.lineWidth = 3;
        ctx2d.beginPath();
        ctx2d.roundRect(24, 60, 208, 24, 6);
        ctx2d.fill();
        ctx2d.stroke();
        const fillW = Math.round(200 * hpRatio);
        if (fillW > 0) {
          ctx2d.fillStyle = barCol;
          ctx2d.beginPath();
          ctx2d.roundRect(28, 64, fillW, 16, 4);
          ctx2d.fill();
        }
        fh.labelTex.needsUpdate = true;
      }
    }
  }
}

function buildCommanderMount(side, cmd) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const coatHex = side === 0 ? 0xe5ebf2 : 0x3b2b23;
  const maneHex = side === 0 ? 0x64748b : 0x18181b;
  const bardingHex = cmd?.color ? new THREE.Color(cmd.color).getHex() : (side === 0 ? 0x1d4ed8 : 0xb91c1c);

  const horseMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.9, metalness: 0.05 });
  const maneMat = new THREE.MeshStandardMaterial({ color: maneHex, roughness: 0.94, metalness: 0.02 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88, metalness: 0.1 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5b3a29, roughness: 0.85, metalness: 0.05 });
  const bardingMat = new THREE.MeshStandardMaterial({ color: bardingHex, roughness: 0.72, metalness: 0.18 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.75 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const addBox = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Warhorse torso & royal barding (facing +Z)
  addBox(bodyGroup, 0.96, 0.84, 1.92, horseMat, 0, 1.24, 0);
  addBox(bodyGroup, 1.02, 0.16, 0.96, leatherMat, 0, 1.70, -0.06);
  addBox(bodyGroup, 1.04, 0.52, 1.56, bardingMat, 0, 1.20, -0.04);
  addBox(bodyGroup, 1.07, 0.11, 1.60, goldMat, 0, 0.93, -0.04);
  // Breastplate & croup armor accents
  addBox(bodyGroup, 1.06, 0.58, 0.22, goldMat, 0, 1.20, 0.79);
  addBox(bodyGroup, 1.08, 0.50, 0.28, bardingMat, 0, 1.25, -0.82);

  // Articulated neck, head, snout, ears, mane & chamfron armor
  const headRig = new THREE.Group();
  headRig.position.set(0, 1.52, 0.72);
  addBox(headRig, 0.52, 0.94, 0.56, horseMat, 0, 0.28, 0.16, 0.35);
  addBox(headRig, 0.56, 0.50, 0.66, horseMat, 0, 0.72, 0.46, 0.22);
  addBox(headRig, 0.46, 0.36, 0.46, horseMat, 0, 0.58, 0.84, 0.22);
  addBox(headRig, 0.14, 0.28, 0.14, horseMat, 0.18, 1.06, 0.26);
  addBox(headRig, 0.14, 0.28, 0.14, horseMat, -0.18, 1.06, 0.26);
  addBox(headRig, 0.04, 0.12, 0.12, eyeMat, 0.29, 0.80, 0.56, 0, 0, 0, false);
  addBox(headRig, 0.04, 0.12, 0.12, eyeMat, -0.29, 0.80, 0.56, 0, 0, 0, false);
  addBox(headRig, 0.18, 0.92, 0.20, maneMat, 0, 0.44, -0.08, 0.35);
  addBox(headRig, 0.48, 0.14, 0.42, goldMat, 0, 0.94, 0.52, 0.22);
  addBox(headRig, 0.50, 0.28, 0.12, leatherMat, 0, 0.52, 0.86, 0.22);
  bodyGroup.add(headRig);

  // Articulated tail
  const tailRig = new THREE.Group();
  tailRig.position.set(0, 1.38, -0.96);
  addBox(tailRig, 0.22, 0.86, 0.22, maneMat, 0, -0.14, -0.14, 0.42);
  addBox(tailRig, 0.24, 0.42, 0.34, maneMat, 0, -0.52, -0.28, 0.48);
  bodyGroup.add(tailRig);

  // 4 articulated legs anchored cleanly at y = 0
  const legs = [];
  for (const [lx, lz] of [[0.31, 0.70], [-0.31, 0.70], [0.31, -0.70], [-0.31, -0.70]]) {
    const hip = new THREE.Group();
    hip.position.set(lx, 0.84, lz);
    addBox(hip, 0.29, 0.44, 0.29, horseMat, 0, -0.22, 0);
    addBox(hip, 0.23, 0.28, 0.23, horseMat, 0, -0.56, 0);
    addBox(hip, 0.29, 0.14, 0.30, hoofMat, 0, -0.77, 0.02);
    bodyGroup.add(hip);
    legs.push(hip);
  }

  return { group, bodyGroup, headRig, tailRig, legs, isDragon: false, seatY: 1.22 };
}

function buildCommanderDragonMount(side, cmd) {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const scaleColor = cmd?.color ? new THREE.Color(cmd.color) : new THREE.Color(side === 0 ? 0x0ea5e9 : 0xbe123c);
  const darkScale = scaleColor.clone().multiplyScalar(0.55);
  const wingMembrane = scaleColor.clone().lerp(new THREE.Color(0x0f172a), 0.35);

  const scaleMat = new THREE.MeshStandardMaterial({ color: scaleColor, roughness: 0.62, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: darkScale, roughness: 0.72, metalness: 0.22 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.1 });
  const wingMat = new THREE.MeshStandardMaterial({ color: wingMembrane, roughness: 0.78, metalness: 0.1, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.32, metalness: 0.78 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5b3a29, roughness: 0.85, metalness: 0.05 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const addBox = (parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Dragon torso, belly armor, saddle & dorsal spines (facing +Z)
  addBox(bodyGroup, 1.18, 0.92, 2.35, scaleMat, 0, 1.18, 0);
  addBox(bodyGroup, 1.06, 0.28, 2.08, bellyMat, 0, 0.68, 0.02);
  addBox(bodyGroup, 1.12, 0.16, 0.92, leatherMat, 0, 1.68, -0.05);
  addBox(bodyGroup, 1.16, 0.08, 0.98, goldMat, 0, 1.62, -0.05);
  for (const sz of [-0.95, -0.58, 0.62, 0.98]) {
    addBox(bodyGroup, 0.16, 0.36, 0.22, goldMat, 0, 1.72, sz, -0.25);
  }

  // Tucked dragon fore/hind claws
  for (const [cx, cz] of [[0.62, 0.78], [-0.62, 0.78], [0.64, -0.78], [-0.64, -0.78]]) {
    addBox(bodyGroup, 0.30, 0.62, 0.36, darkMat, cx, 0.64, cz, 0.25);
    addBox(bodyGroup, 0.32, 0.18, 0.44, goldMat, cx, 0.34, cz + 0.06, 0.1);
  }

  // Articulated neck, horned dragon head, glowing eyes & snout
  const headRig = new THREE.Group();
  headRig.position.set(0, 1.38, 1.05);
  addBox(headRig, 0.68, 0.68, 0.92, scaleMat, 0, 0.26, 0.36, -0.28);
  addBox(headRig, 0.80, 0.62, 0.88, scaleMat, 0, 0.56, 0.98, 0.06);
  addBox(headRig, 0.60, 0.38, 0.72, darkMat, 0, 0.46, 1.62, 0.08);
  addBox(headRig, 0.56, 0.18, 0.68, bellyMat, 0, 0.26, 1.54, 0.06);
  addBox(headRig, 0.08, 0.14, 0.18, eyeMat, 0.40, 0.66, 1.12, 0, 0, 0, false);
  addBox(headRig, 0.08, 0.14, 0.18, eyeMat, -0.40, 0.66, 1.12, 0, 0, 0, false);
  // Swept horns
  addBox(headRig, 0.16, 0.20, 0.68, goldMat, 0.30, 0.92, 0.74, 0.32, 0.18);
  addBox(headRig, 0.16, 0.20, 0.68, goldMat, -0.30, 0.92, 0.74, 0.32, -0.18);
  // Neck crest spines
  addBox(headRig, 0.14, 0.32, 0.22, goldMat, 0, 0.72, 0.18, -0.3);
  bodyGroup.add(headRig);

  // Articulated long tail with golden tip blade
  const tailRig = new THREE.Group();
  tailRig.position.set(0, 1.14, -1.16);
  addBox(tailRig, 0.66, 0.58, 1.08, scaleMat, 0, -0.02, -0.48, 0.08);
  addBox(tailRig, 0.44, 0.38, 1.02, darkMat, 0, -0.08, -1.36, 0.04);
  addBox(tailRig, 0.20, 0.32, 0.38, goldMat, 0, 0.12, -1.94, 0.22);
  addBox(tailRig, 0.76, 0.12, 0.44, goldMat, 0, -0.08, -1.92, 0.0);
  bodyGroup.add(tailRig);

  // Articulated broad voxel wings (hinged at torso shoulders)
  const buildWing = (sideSign) => {
    const wing = new THREE.Group();
    wing.position.set(sideSign * 0.60, 1.56, 0.22);
    addBox(wing, 1.45, 0.18, 0.24, darkMat, sideSign * 0.72, 0.06, 0.10);
    addBox(wing, 1.55, 0.16, 0.22, darkMat, sideSign * 2.15, 0.12, -0.04, 0, sideSign * -0.18);
    addBox(wing, 1.45, 0.06, 1.25, wingMat, sideSign * 0.72, 0.0, -0.52);
    addBox(wing, 1.65, 0.06, 1.10, wingMat, sideSign * 2.18, 0.04, -0.56, 0, sideSign * -0.18);
    addBox(wing, 0.90, 0.06, 0.78, wingMat, sideSign * 3.15, 0.02, -0.48, 0, sideSign * -0.26);
    addBox(wing, 0.16, 0.22, 0.24, goldMat, sideSign * 1.44, 0.14, 0.12);
    bodyGroup.add(wing);
    return wing;
  };
  const wingL = buildWing(-1);
  const wingR = buildWing(1);

  return { group, bodyGroup, headRig, tailRig, wingL, wingR, isDragon: true, seatY: 1.28 };
}

