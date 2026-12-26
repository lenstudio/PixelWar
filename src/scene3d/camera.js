import * as THREE from 'three';
import {
  Role,
  gameToWorldX,
  gameToWorldY,
} from '../constants.js';
import {
  CAMERA_PRESETS,
  isSmartCameraPreset,
  SMART_SHOT_HOLD,
  SMART_SHOT_REST,
  SMART_CAM_SPEED,
  SMART_LOOK_SPEED,
  BROADCAST_CAMERAS,
  SMART_STYLE_PROFILES,
  SMART_SHOT_TYPES,
  SCOREBOARD_WIDTH,
  SCOREBOARD_HEIGHT,
  smoothCameraVector,
} from './constants.js';

const PACE_BY_SPEED = [0.58, 1.0, 1.45];
const SMOOTH_BY_SPEED = [0.68, 1.0, 1.32];

const _tmpPos = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();

function getStyleProfile(presetName) {
  return SMART_STYLE_PROFILES[presetName] || SMART_STYLE_PROFILES.smart;
}

function ensureSmartState(s) {
  if (!s._smart) {
    s._smart = {
      clock: 0,
      scanAt: 0,
      shotType: 'cruise_patrol',
      shotElapsed: 0,
      shotDuration: 12,
      sideSign: 1,
      seqIndex: 0,
      siegeSide: -1,
      battleX: 0,
      rawFrontX: 0,
      prevFrontX: 0,
      battleSpan: 40,
      shotSpan: 40,
      momentum: 0,
      firstEntry: true,
      lastCutAt: -20,
      focus: null,
      nextFocusAt: 0,
      lastShotType: null,
    };
  }
  return s._smart;
}

function getShotConfig(profile, shotType) {
  if (profile.broadcast) {
    return BROADCAST_CAMERAS[shotType] || BROADCAST_CAMERAS.main_stand;
  }
  return SMART_SHOT_TYPES[shotType] || SMART_SHOT_TYPES.cruise_patrol;
}

export function resetSmartCameraState(s, firstEntry = true) {
  const st = ensureSmartState(s);
  const profile = getStyleProfile(s.presetName);
  const initialShot = profile.sequence[0] || (profile.broadcast ? 'main_stand' : 'cruise_patrol');
  const cfg = getShotConfig(profile, initialShot);
  st.clock = 0;
  st.scanAt = 0;
  st.shotType = initialShot;
  st.shotElapsed = 0;
  st.shotDuration = (firstEntry ? Math.min(cfg.duration, 7.5) : cfg.duration) * profile.durationScale;
  st.sideSign = 1;
  st.seqIndex = 1 % profile.sequence.length;
  st.siegeSide = -1;
  st.battleX = 0;
  st.rawFrontX = 0;
  st.prevFrontX = 0;
  st.battleSpan = 40;
  st.shotSpan = 40;
  st.momentum = 0;
  st.firstEntry = firstEntry;
  st.lastCutAt = -20;
  st.focus = null;
  st.nextFocusAt = 0;
  st.lastShotType = null;
  s._smartFocus = null;
  s._smartScanAt = 0;
  s._smartNextFocusAt = 0;
  s._smartShotIndex = 0;
  s._smartShotElapsed = 0;
  s._smartBattleX = 0;
  s._smartOrbitVelocity.set(0, 0, 0);
  s._smartLookVelocity.set(0, 0, 0);
}

export function setKeyboardCameraInput(s, input) {
  const next = {
    left: Boolean(input?.left),
    right: Boolean(input?.right),
    up: Boolean(input?.up),
    down: Boolean(input?.down),
    shift: Boolean(input?.shift),
  };
  const active = next.left || next.right || next.up || next.down;
  s._keyCamInput = next;
  if (active) {
    s.presetLerpActive = false;
    s._orbitalTransition = false;
    s._smartOrbitVelocity.set(0, 0, 0);
    s._smartLookVelocity.set(0, 0, 0);
  }
}

export function setCameraSpeed(s, level) {
  const idx = Math.max(0, Math.min(2, Math.round(Number(level) || 0)));
  s.cameraSpeedLevel = idx;
  s.cameraSpeedMultiplier = [0.25, 0.5, 0.925][idx];
}

export function setCameraPreset(s, presetName) {
  const preset = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.overview;
  const roofView = s.presetName === 'scoreboard' || presetName === 'scoreboard';
  const enteringSmart = isSmartCameraPreset(presetName);
  const leavingSmart = isSmartCameraPreset(s.presetName);
  s._orbitalTransition = !roofView && (leavingSmart || enteringSmart);
  s.presetName = presetName in CAMERA_PRESETS ? presetName : 'overview';
  s.targetCamPos.copy(preset.pos);
  s.targetLookAt.copy(preset.target);
  if (s.presetName === 'scoreboard') s._fitScoreboardCamera();
  s.presetLerpActive = true;
  resetSmartCameraState(s, true);
  // If user was behind the arena when switching to a smart mode, cut cleanly to front hemisphere
  // so the camera never flies through the rear curtain wall or castles.
  if (enteringSmart && s.camera.position.z < 12) {
    s.camera.position.copy(preset.pos);
    s.controls.target.copy(preset.target);
    s.controls.update();
  }
}

export function focusSmartCamera(s, x, y, priority, followDragon = false, options = null) {
  if (!Number.isFinite(x)) return false;
  const profile = getStyleProfile(s.presetName);
  if (priority < profile.eventMinPriority) return false;

  const st = ensureSmartState(s);
  const previous = st.focus;
  const now = st.clock;
  if (previous?.until > now) {
    // Give each shot plenty of calm hold time; only castle collapse or much higher priority interrupts.
    if (priority < 5 && (priority <= previous.priority || now - st.lastCutAt < 2.5)) {
      return false;
    }
  } else if (now < st.nextFocusAt && priority < 4) {
    return false;
  }

  const hold = (priority >= 5 ? 7.5 : priority >= 4 ? 6.0 : SMART_SHOT_HOLD) * Math.min(1.2, profile.durationScale);
  const until = now + hold;
  const worldX = gameToWorldX(x);
  const worldY = Number.isFinite(y) ? gameToWorldY(y) : 15;
  const preferredShot = options?.shot || (followDragon ? 'air_dragon' : priority >= 5 ? 'siege_focus' : null);

  st.focus = {
    x: worldX,
    y: worldY,
    priority,
    followDragon,
    shot: preferredShot,
    side: options?.side ?? (worldX < -20 ? 0 : worldX > 20 ? 1 : -1),
    wantsCut: Boolean(priority >= profile.eventCutPriority || (options?.cut && priority >= profile.eventCutPriority)),
    applied: false,
    until,
  };
  st.nextFocusAt = until + SMART_SHOT_REST;
  s._smartFocus = st.focus;
  return true;
}

function analyzeSmartBattle(st, sim, realDt) {
  const leftUnits = [];
  const rightUnits = [];
  let charging = null;

  for (const unit of sim.leftTeam ?? []) {
    if (!unit.alive || (unit.garrisonSlot ?? -1) >= 0) continue;
    const wx = gameToWorldX(unit.x);
    leftUnits.push({ unit, wx });
    if (!charging && unit.role === Role.Cavalry && (unit.chargeDistance ?? 0) > 12) charging = unit;
  }
  for (const unit of sim.rightTeam ?? []) {
    if (!unit.alive || (unit.garrisonSlot ?? -1) >= 0) continue;
    const wx = gameToWorldX(unit.x);
    rightUnits.push({ unit, wx });
    if (!charging && unit.role === Role.Cavalry && (unit.chargeDistance ?? 0) > 12) charging = unit;
  }

  // Spearheads: average of the frontmost 3 units on each side.
  let leftSpearX = -42;
  let rightSpearX = 42;
  if (leftUnits.length > 0) {
    leftUnits.sort((a, b) => b.wx - a.wx);
    const n = Math.min(3, leftUnits.length);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += leftUnits[i].wx;
    leftSpearX = sum / n;
  }
  if (rightUnits.length > 0) {
    rightUnits.sort((a, b) => a.wx - b.wx);
    const n = Math.min(3, rightUnits.length);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += rightUnits[i].wx;
    rightSpearX = sum / n;
  }

  let targetFrontX = 0;
  let targetSpan = 40;

  if (leftUnits.length > 0 && rightUnits.length > 0) {
    const gap = Math.max(0, rightSpearX - leftSpearX);
    const clashMidX = (leftSpearX + rightSpearX) * 0.5;

    let wSum = 0;
    let xSum = 0;
    let spreadMin = clashMidX;
    let spreadMax = clashMidX;

    for (const { unit, wx } of leftUnits) {
      const dist = Math.abs(wx - rightSpearX);
      const roleBoost = (unit.role === Role.Shield || unit.role === Role.Infantry || unit.role === Role.Cavalry || unit.isTroll) ? 1.3 : 0.9;
      const w = roleBoost / (1 + (dist / 15) * (dist / 15));
      wSum += w;
      xSum += wx * w;
      if (dist < 28) {
        if (wx < spreadMin) spreadMin = wx;
        if (wx > spreadMax) spreadMax = wx;
      }
    }
    for (const { unit, wx } of rightUnits) {
      const dist = Math.abs(wx - leftSpearX);
      const roleBoost = (unit.role === Role.Shield || unit.role === Role.Infantry || unit.role === Role.Cavalry || unit.isTroll) ? 1.3 : 0.9;
      const w = roleBoost / (1 + (dist / 15) * (dist / 15));
      wSum += w;
      xSum += wx * w;
      if (dist < 28) {
        if (wx < spreadMin) spreadMin = wx;
        if (wx > spreadMax) spreadMax = wx;
      }
    }

    const weightedX = wSum > 0 ? xSum / wSum : clashMidX;
    const engagedBlend = gap <= 20 ? 0.6 : 0.45;
    targetFrontX = clashMidX * engagedBlend + weightedX * (1 - engagedBlend);
    targetSpan = THREE.MathUtils.clamp(Math.max(gap + 14, spreadMax - spreadMin + 8), 20, 62);
  } else if (leftUnits.length > 0) {
    targetFrontX = THREE.MathUtils.clamp(leftSpearX + 6, -34, 36);
    targetSpan = 34;
  } else if (rightUnits.length > 0) {
    targetFrontX = THREE.MathUtils.clamp(rightSpearX - 6, -36, 34);
    targetSpan = 34;
  }

  targetFrontX = THREE.MathUtils.clamp(targetFrontX, -36, 36);
  const delta = targetFrontX - st.prevFrontX;
  if (Math.abs(delta) > 1.2) {
    st.momentum = THREE.MathUtils.lerp(st.momentum, Math.sign(delta), 0.25);
  } else {
    st.momentum *= 0.88;
  }
  st.prevFrontX = targetFrontX;
  st.rawFrontX = targetFrontX;

  if (rightUnits.length > 0 && rightSpearX < -23) st.siegeSide = 0;
  else if (leftUnits.length > 0 && leftSpearX > 23) st.siegeSide = 1;
  else st.siegeSide = -1;

  const spanAlpha = 1 - Math.exp(-Math.max(0.05, realDt) * 1.2);
  st.battleSpan = THREE.MathUtils.lerp(st.battleSpan, targetSpan, spanAlpha);

  return { charging };
}

function chooseSafeSideSign(st, shotType, anchorX, siegeSide) {
  if (shotType === 'siege_focus') {
    if (siegeSide === 0) return 1;
    if (siegeSide === 1) return -1;
    return anchorX <= 0 ? 1 : -1;
  }
  if (anchorX < -16) return 1;
  if (anchorX > 16) return -1;
  return -st.sideSign;
}

function computeBroadcastCameraPose(s, st, sim, camId, outPos, outLook) {
  const cfg = BROADCAST_CAMERAS[camId] || BROADCAST_CAMERAS.main_stand;
  const focus = st.focus;
  const focused = focus && focus.until > st.clock;

  let anchorX = st.battleX;
  let targetY = cfg.lookY;

  if (focused) {
    const blend = focus.priority >= 5 ? 0.9 : focus.priority >= 4 ? 0.78 : 0.62;
    anchorX = THREE.MathUtils.lerp(anchorX, THREE.MathUtils.clamp(focus.x, -40, 40), blend);
    if (camId === 'air_follow' || focus.followDragon) {
      targetY = THREE.MathUtils.clamp(focus.y * 0.65 + 5.5, 16, 24);
    }
  } else if (camId === 'air_follow' && sim.dragon?.alive) {
    anchorX = THREE.MathUtils.clamp(gameToWorldX(sim.dragon.x), -36, 36);
    targetY = THREE.MathUtils.clamp(gameToWorldY(sim.dragon.y) * 0.65 + 5.5, 16.5, 24);
  }

  const aspectPad = s.camera.aspect < 1.45 ? (1.45 - s.camera.aspect) * 14 : 0;

  if (cfg.mode === 'tripod') {
    outPos.set(cfg.pos[0], cfg.pos[1], cfg.pos[2] + aspectPad);
    const rawLookX = cfg.lookBaseX !== undefined
      ? THREE.MathUtils.lerp(cfg.lookBaseX, anchorX, cfg.panWeight)
      : anchorX * cfg.panWeight;
    const lookX = THREE.MathUtils.clamp(rawLookX, cfg.lookClamp[0], cfg.lookClamp[1]);
    outLook.set(lookX, targetY, 0);
    return;
  }

  const camX = THREE.MathUtils.clamp(anchorX * cfg.railWeight, cfg.railClamp[0], cfg.railClamp[1]);
  const lookX = THREE.MathUtils.clamp(anchorX * cfg.panWeight, cfg.lookClamp[0], cfg.lookClamp[1]);
  outPos.set(camX, cfg.railY, cfg.railZ + aspectPad);
  outLook.set(lookX, targetY, 0);
}

function selectNextBroadcastCamera(st, sim, forcedShot = null) {
  const focus = st.focus;
  const focused = focus && focus.until > st.clock;
  const hint = forcedShot || (focused ? focus.shot : null);

  if (hint === 'air_dragon' || (sim.dragon?.alive && st.shotType !== 'air_follow')) {
    return st.shotType === 'air_follow' ? 'skycam' : 'air_follow';
  }
  if (hint === 'siege_focus' || st.siegeSide !== -1) {
    const side = (focused && focus.side >= 0) ? focus.side : st.siegeSide;
    const goalCam = side === 0 ? 'blue_goal' : 'red_goal';
    if (st.shotType !== goalCam) return goalCam;
    return side === 0 ? 'blue_stand' : 'red_stand';
  }

  // Pick a natural sports-broadcast pool based on which half of the field the action is in.
  let pool;
  if (st.battleX < -10) {
    pool = ['blue_stand', 'sideline_rail', 'main_stand', 'skycam'];
  } else if (st.battleX > 10) {
    pool = ['red_stand', 'sideline_rail', 'main_stand', 'skycam'];
  } else {
    pool = ['main_stand', 'sideline_rail', 'skycam', 'blue_stand', 'red_stand'];
  }

  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[st.seqIndex % pool.length];
    st.seqIndex = (st.seqIndex + 1) % pool.length;
    if (candidate !== st.shotType) return candidate;
  }
  return 'main_stand';
}

function computeSmartShotPose(s, st, sim, shotType, progress, outPos, outLook) {
  const profile = getStyleProfile(s.presetName);
  if (profile.broadcast) {
    computeBroadcastCameraPose(s, st, sim, shotType, outPos, outLook);
    return;
  }
  const cfg = SMART_SHOT_TYPES[shotType] || SMART_SHOT_TYPES.cruise_patrol;
  const focus = st.focus;
  const focused = focus && focus.until > st.clock;

  let anchorX = st.battleX;
  let targetY = cfg.lookY;

  if (focused) {
    const blend = focus.priority >= 5 ? 0.85 : focus.priority >= 4 ? 0.72 : 0.55;
    anchorX = THREE.MathUtils.lerp(anchorX, THREE.MathUtils.clamp(focus.x, -39, 39), blend);
    if (shotType === 'air_dragon' || focus.followDragon) {
      targetY = THREE.MathUtils.clamp(focus.y * 0.65 + 5.5, 16, 24);
    } else if (focus.priority >= 4) {
      targetY = THREE.MathUtils.clamp(focus.y * 0.35 + 10.5, 14.5, 18.5);
    }
  } else if (shotType === 'air_dragon' && sim.dragon?.alive) {
    anchorX = THREE.MathUtils.clamp(gameToWorldX(sim.dragon.x), -36, 36);
    targetY = THREE.MathUtils.clamp(gameToWorldY(sim.dragon.y) * 0.65 + 5.5, 16.5, 24);
  } else if (shotType === 'siege_focus') {
    const side = st.siegeSide !== -1 ? st.siegeSide : (anchorX <= 0 ? 0 : 1);
    const castleAnchor = side === 0 ? -32 : 32;
    anchorX = THREE.MathUtils.lerp(castleAnchor, THREE.MathUtils.clamp(anchorX, -38, 38), 0.35);
  }

  const effectiveAnchorX = THREE.MathUtils.clamp(anchorX * cfg.anchorWeight, -34, 34);
  const ease = 0.5 - 0.5 * Math.cos(Math.PI * THREE.MathUtils.clamp(progress, 0, 1));
  const motion = profile.motionScale;

  const sideSign = st.sideSign;
  const azimuth = THREE.MathUtils.clamp(
    sideSign * (cfg.azimuth + cfg.azimuthSweep * motion * ease),
    -0.44,
    0.44,
  );

  // Use locked shotSpan so the camera never pumps in and out during a shot.
  const aspectPad = s.camera.aspect < 1.45 ? (1.45 - s.camera.aspect) * 14 : 0;
  const spanPad = Math.max(0, st.shotSpan - 28) * (cfg.spanFactor ?? 0.2);
  let radius = cfg.radius + cfg.radiusDelta * motion * ease + spanPad + aspectPad;
  if (focused && focus.priority >= 5) radius = Math.min(radius, 52);
  radius = THREE.MathUtils.clamp(radius, 46, 88);

  const height = THREE.MathUtils.clamp(
    cfg.height + cfg.heightDelta * motion * ease + (targetY - cfg.lookY) * 0.4,
    21,
    40,
  );

  const leadX = (cfg.leadOffset ?? 0) * sideSign;
  const lookX = THREE.MathUtils.clamp(effectiveAnchorX + leadX, -38, 38);
  const camX = THREE.MathUtils.clamp(effectiveAnchorX + Math.sin(azimuth) * radius, -52, 52);
  const camZ = THREE.MathUtils.clamp(Math.cos(azimuth) * radius, 40, 88);

  outLook.set(lookX, targetY, 0);
  outPos.set(camX, height, camZ);
}

function selectNextShotType(s, st, sim, forcedShot = null) {
  const profile = getStyleProfile(s.presetName);
  if (profile.broadcast) {
    return selectNextBroadcastCamera(st, sim, forcedShot);
  }
  if (forcedShot && SMART_SHOT_TYPES[forcedShot]) {
    // Steady mode stays in macro cruise/wide views even during events.
    if (profile.cutMode === 'none' && forcedShot === 'low_hero') return 'cruise_patrol';
    return forcedShot;
  }
  const focus = st.focus;
  if (focus && focus.until > st.clock && focus.shot && SMART_SHOT_TYPES[focus.shot]) {
    if (profile.cutMode === 'none' && focus.shot === 'low_hero') return 'cruise_patrol';
    return focus.shot;
  }
  if (sim.dragon?.alive && st.shotType !== 'air_dragon') {
    return 'air_dragon';
  }
  if (st.siegeSide !== -1 && st.shotType !== 'siege_focus' && profile.cutMode !== 'none') {
    return 'siege_focus';
  }
  const seq = profile.sequence;
  for (let i = 0; i < seq.length; i++) {
    const candidate = seq[st.seqIndex % seq.length];
    st.seqIndex = (st.seqIndex + 1) % seq.length;
    if (candidate !== st.shotType || seq.length === 1) return candidate;
  }
  return seq[0] || 'cruise_patrol';
}

function startSmartShot(s, st, sim, nextType, wantCut) {
  const profile = getStyleProfile(s.presetName);
  const prevType = st.shotType;
  const cfg = getShotConfig(profile, nextType);
  const focus = st.focus;
  const focused = focus && focus.until > st.clock;
  const anchorForSign = focused ? focus.x : st.battleX;
  const siegeSide = focused && focus.side >= 0 ? focus.side : st.siegeSide;

  st.lastShotType = prevType;
  st.shotType = nextType;
  st.shotElapsed = 0;
  st.shotDuration = cfg.duration * profile.durationScale;
  st.shotSpan = st.battleSpan;
  st.sideSign = chooseSafeSideSign(st, nextType, anchorForSign, siegeSide);

  computeSmartShotPose(s, st, sim, nextType, 0, _tmpPos, _tmpLook);
  s.targetCamPos.copy(_tmpPos);
  s.targetLookAt.copy(_tmpLook);

  // Decide whether to perform a clean cut or a silky-smooth cruise glide based on style.
  let shouldCut = false;
  if (wantCut && !st.firstEntry && profile.cutMode !== 'none') {
    const jumpDist = s.camera.position.distanceTo(_tmpPos);
    if (profile.cutMode === 'frequent') {
      shouldCut = nextType !== prevType || jumpDist > 16;
    } else if (profile.cutMode === 'balanced') {
      shouldCut = (nextType !== prevType && jumpDist > 20) || (focused && focus.priority >= profile.eventCutPriority);
    } else if (profile.cutMode === 'gentle') {
      shouldCut = Boolean(focused && focus.priority >= profile.eventCutPriority);
    }
  }

  if (shouldCut) {
    s.camera.position.copy(_tmpPos);
    s.controls.target.copy(_tmpLook);
    s._smartOrbitVelocity.set(0, 0, 0);
    s._smartLookVelocity.set(0, 0, 0);
    s.controls.update();
    st.lastCutAt = st.clock;
  }
  st.firstEntry = false;
}

export function updateSmartCamera(s, sim, camDt, realDt = camDt) {
  const st = ensureSmartState(s);
  const profile = getStyleProfile(s.presetName);
  const dt = Math.min(0.1, Math.max(0.001, realDt));
  const pace = PACE_BY_SPEED[s.cameraSpeedLevel ?? 1] ?? 1.0;

  st.clock += dt;
  st.shotElapsed += dt * pace;

  // Periodic tactical scan (0.5s cadence keeps telemetry calm and jitter-free).
  if (st.clock >= st.scanAt) {
    st.scanAt = st.clock + 0.5;
    const { charging } = analyzeSmartBattle(st, sim, 0.5);
    if (sim.dragon?.alive && (!st.focus || st.focus.until <= st.clock)) {
      focusSmartCamera(s, sim.dragon.x, sim.dragon.y, 3, true, { shot: 'air_dragon' });
    } else if (charging && (!st.focus || st.focus.until <= st.clock)) {
      focusSmartCamera(s, charging.x, charging.groundY, 2, false, { shot: 'frontline_track' });
    }
  }

  // Deadzone + slow weighted follow: completely eliminates micro-shaking when units shuffle.
  const frontDelta = st.rawFrontX - st.battleX;
  if (Math.abs(frontDelta) > profile.frontDeadzone) {
    const excess = frontDelta - Math.sign(frontDelta) * profile.frontDeadzone;
    const followAlpha = 1 - Math.exp(-dt * profile.followRate);
    st.battleX += excess * followAlpha;
  }
  s._smartBattleX = st.battleX;

  // Only adjust shotSpan gently if battle spread changes dramatically.
  if (Math.abs(st.battleSpan - st.shotSpan) > 12) {
    st.shotSpan = THREE.MathUtils.lerp(st.shotSpan, st.battleSpan, 1 - Math.exp(-dt * 0.35));
  }

  // Update active dragon tracking coordinates smoothly.
  const focus = st.focus;
  const focused = focus && focus.until > st.clock;
  if (focused && focus.followDragon && sim.dragon?.alive) {
    const dragonAlpha = 1 - Math.exp(-dt * 1.4);
    focus.x = THREE.MathUtils.lerp(focus.x, gameToWorldX(sim.dragon.x), dragonAlpha);
    focus.y = THREE.MathUtils.lerp(focus.y, gameToWorldY(sim.dragon.y), dragonAlpha);
  }

  // React to urgent focus events when style allows.
  if (focused && !focus.applied) {
    focus.applied = true;
    const canCutNow = focus.priority >= 5 || (st.clock - st.lastCutAt >= profile.minCutHold * 0.7);
    if (focus.wantsCut && canCutNow) {
      const targetShot = selectNextShotType(s, st, sim, focus.shot);
      startSmartShot(s, st, sim, targetShot, true);
      return;
    }
  }

  // Advance to the next shot when current shot finishes.
  if (st.shotElapsed >= st.shotDuration) {
    const nextType = selectNextShotType(s, st, sim);
    const canCut = st.clock - st.lastCutAt >= profile.minCutHold;
    startSmartShot(s, st, sim, nextType, canCut);
    return;
  }

  const progress = THREE.MathUtils.clamp(st.shotElapsed / Math.max(1, st.shotDuration), 0, 1);
  computeSmartShotPose(s, st, sim, st.shotType, progress, s.targetCamPos, s.targetLookAt);
}

export function advanceSmartCamera(s, camDt, realDt = camDt) {
  const profile = getStyleProfile(s.presetName);
  const dt = Math.min(0.1, Math.max(0.001, realDt));
  const speedScale = SMOOTH_BY_SPEED[s.cameraSpeedLevel ?? 1] ?? 1.0;
  const stepDt = dt * speedScale;

  // Heavy, critically damped cinema crane smoothing (slow, calm, zero micro-jitter).
  smoothCameraVector(s.camera.position, s.targetCamPos, s._smartOrbitVelocity, stepDt, profile.posSmooth, SMART_CAM_SPEED);
  smoothCameraVector(s.controls.target, s.targetLookAt, s._smartLookVelocity, stepDt, profile.lookSmooth, SMART_LOOK_SPEED);

  if (isSmartCameraPreset(s.presetName)) {
    if (s.camera.position.z < 34) s.camera.position.z = 34;
    if (s.camera.position.y < 19) s.camera.position.y = 19;
  }
}

export function fitScoreboardCamera(s) {
  const vertical = Math.tan(THREE.MathUtils.degToRad(s.camera.fov / 2));
  const halfWidth = SCOREBOARD_WIDTH / 2 + 4.5;
  const halfHeight = SCOREBOARD_HEIGHT / 2 + 7;
  const distance = Math.min(s.controls.maxDistance - 1,
    Math.max(halfHeight, halfWidth / s.camera.aspect) / vertical);
  s.scoreboard.display.getWorldPosition(s.targetLookAt);
  s.targetCamPos.copy(s.targetLookAt);
  s.targetCamPos.y += 4;
  s.targetCamPos.z += distance;
}
