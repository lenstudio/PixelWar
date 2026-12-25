import * as THREE from 'three';
import {
  Role,
  gameToWorldX,
  gameToWorldY,
} from '../constants.js';
import {
  CAMERA_PRESETS,
  SMART_SHOT_HOLD,
  SMART_SHOT_REST,
  SMART_ORBIT_SPEED,
  SMART_LOOK_SPEED,
  SMART_VIEWS,
  SCOREBOARD_WIDTH,
  SCOREBOARD_HEIGHT,
  smoothCameraVector,
} from './constants.js';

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
  s._orbitalTransition = !roofView && (s.presetName === 'smart' || presetName === 'smart');
  s.presetName = presetName in CAMERA_PRESETS ? presetName : 'overview';
  s.targetCamPos.copy(preset.pos);
  s.targetLookAt.copy(preset.target);
  if (s.presetName === 'scoreboard') s._fitScoreboardCamera();
  s.presetLerpActive = true;
  s._smartFocus = null;
  s._smartScanAt = 0;
  s._smartNextFocusAt = 0;
  s._smartShotIndex = 0;
  s._smartShotElapsed = 0;
  s._smartBattleX = 0;
  const { x, y, z } = s.camera.position;
  s._smartOrbitPosition.set(Math.atan2(x, z), y, Math.hypot(x, z));
  s._smartOrbitVelocity.set(0, 0, 0);
  s._smartLookVelocity.set(0, 0, 0);
}

export function focusSmartCamera(s, x, y, priority, followDragon = false) {
  if (!Number.isFinite(x)) return false;
  const previous = s._smartFocus;
  if (previous?.until > s.time) {
    // Give each shot time to settle. Only a castle collapse can interrupt it.
    if (priority < 5 || priority <= previous.priority) return false;
  } else if (s.time < s._smartNextFocusAt && priority < 5) {
    return false;
  }
  const until = s.time + SMART_SHOT_HOLD;
  s._smartFocus = {
    x: gameToWorldX(x),
    y: Number.isFinite(y) ? gameToWorldY(y) : 11,
    priority,
    followDragon,
    until,
  };
  s._smartNextFocusAt = until + SMART_SHOT_REST;
  return true;
}

export function updateSmartCamera(s, sim, dt) {
  // Long, deliberate shots alternate between a wide shot, the blue side,
  // a front arc to the red side, and a wider sweep behind the battlefield.
  s._smartShotElapsed += dt;
  let shot = SMART_VIEWS[s._smartShotIndex];
  if (s._smartShotElapsed >= shot.duration) {
    s._smartShotElapsed -= shot.duration;
    s._smartShotIndex = (s._smartShotIndex + 1) % SMART_VIEWS.length;
    shot = SMART_VIEWS[s._smartShotIndex];
  }

  if (s.time >= s._smartScanAt) {
    s._smartScanAt = s.time + 0.75;
    let sumX = 0;
    let count = 0;
    let charging = null;
    for (const team of [sim.leftTeam ?? [], sim.rightTeam ?? []]) {
      for (const unit of team) {
        if (!unit.alive || (unit.garrisonSlot ?? -1) >= 0) continue;
        if (!charging && unit.role === Role.Cavalry && (unit.chargeDistance ?? 0) > 0) charging = unit;
        sumX += unit.x;
        count++;
      }
    }
    s._smartBattleX = count ? gameToWorldX(sumX / count) : 0;
    if (sim.dragon?.alive) s._focusSmartCamera(sim.dragon.x, sim.dragon.y, 2, true);
    else if (charging) s._focusSmartCamera(charging.x, charging.groundY, 1);
  }

  const progress = THREE.MathUtils.clamp(s._smartShotElapsed / shot.duration, 0, 1);
  const sweep = shot.endAngle !== undefined;
  // Cosine easing eases in and out of each orbital sweep.
  const ease = 0.5 - 0.5 * Math.cos(Math.PI * progress);
  const angle = sweep ? THREE.MathUtils.lerp(shot.angle, shot.endAngle, ease) : shot.angle;
  const sideLook = sweep ? THREE.MathUtils.lerp(shot.look, shot.endLook, ease) : shot.look;
  const focus = s._smartFocus;
  const focused = focus?.until > s.time;
  if (focused && focus.followDragon && sim.dragon?.alive) {
    focus.x = gameToWorldX(sim.dragon.x);
    focus.y = gameToWorldY(sim.dragon.y);
  }

  let lookX = s._smartBattleX * 0.4 + sideLook;
  let lookY = shot === SMART_VIEWS[0] ? 18 : 15;
  let radius = shot.radius + (sweep ? Math.sin(Math.PI * progress) * 7 : 0);
  if (focused) {
    lookX = THREE.MathUtils.lerp(lookX, THREE.MathUtils.clamp(focus.x, -40, 40), 0.65);
    lookY = THREE.MathUtils.clamp(focus.y, 13, 23);
    radius -= focus.priority >= 3 ? 7 : 3;
  }
  radius = THREE.MathUtils.clamp(radius, 47, CAMERA_PRESETS.smart.pos.z);
  // Rise over the town's tall rear curtain wall and citadel as the orbit
  // moves behind the arena, keeping the armies in view throughout the sweep.
  const rearLift = 47 * THREE.MathUtils.smoothstep(-Math.cos(angle), -0.25, 1);
  const height = Math.max(shot.height + (lookY - 15) * 0.45 + rearLift, lookY + 7);
  s.targetLookAt.set(lookX, lookY, 0);
  s.targetCamPos.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
}

export function advanceSmartCamera(s, dt) {
  const goalAngle = Math.atan2(s.targetCamPos.x, s.targetCamPos.z);
  const angle = s._smartOrbitPosition.x;
  const angleOffset = THREE.MathUtils.euclideanModulo(goalAngle - angle + Math.PI, Math.PI * 2) - Math.PI;
  s._smartOrbitGoal.set(angle + angleOffset, s.targetCamPos.y, Math.hypot(s.targetCamPos.x, s.targetCamPos.z));
  smoothCameraVector(s._smartOrbitPosition, s._smartOrbitGoal, s._smartOrbitVelocity, dt, 1.8, SMART_ORBIT_SPEED);
  const orbit = s._smartOrbitPosition;
  s.camera.position.set(Math.sin(orbit.x) * orbit.z, orbit.y, Math.cos(orbit.x) * orbit.z);
  smoothCameraVector(s.controls.target, s.targetLookAt, s._smartLookVelocity, dt, 1.6, SMART_LOOK_SPEED);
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

