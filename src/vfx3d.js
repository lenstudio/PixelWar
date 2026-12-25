import * as THREE from 'three';
import { RunState } from './constants.js';
import {
  initVfxTextures,
  disposeVfxTextures,
  getPopupTexture,
} from './vfx3d/textures.js';
import {
  flushInstanced,
  allocParticleSlot,
  populateRightAngleBolt,
  normalizeColor,
  normalizeColorHex,
  cssColor,
  initCorePools,
  resetCorePools,
  disposeCorePools,
  spawnIconParticles,
  spawnWardRing,
  spawnSparks,
  spawnChargeDust,
  spawnBurst,
  updateCoreParticles,
  updateWardsAndIcons,
} from './vfx3d/primitives.js';
import {
  initImpactPools,
  resetImpactPools,
  disposeImpactPools,
  syncBlastLightCap,
  spawnCrater,
  spawnSoulWisp,
  spawnExplosionParticles,
  spawnExplosion,
  spawnThunderbolt,
  spawnCastleCollapseWave,
  spawnCastleHit,
  updateBlastsAndCraters,
  updateCastleCollapse,
  updateThunderbolts,
  updateSoulsAndPopups,
} from './vfx3d/impacts.js';
import {
  initProjectilePools,
  resetProjectilePools,
  disposeProjectilePools,
  sampleMageOrbArc,
  spawnMagicImpact,
  spawnMageOrb,
  spawnFireworkBurst,
  updateMageOrbs,
  spawnElementalTerrainAmbient,
  updateArrowTrailsAndPebbles,
} from './vfx3d/projectiles.js';
import {
  initDragonPools,
  resetDragonPools,
  disposeDragonPools,
  emitDragonRiderBreathEmbers,
  updateDragonFires,
  updateDragonSlayerVfx,
  updateDragonSwoopVfx,
} from './vfx3d/dragon-vfx.js';
import {
  initAtmospherePools,
  resetAtmospherePools,
  disposeAtmospherePools,
  updateTornadoParticles,
  updateAtmosphere,
  updateZoneAmbients,
} from './vfx3d/atmosphere.js';
import {
  findEventUnit,
  handleVfxEvent,
} from './vfx3d/events.js';

export class VfxSystem3D {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.time = 0;
    this.qualityScale = 1.0;
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._tmpColor = new THREE.Color();
    this._tmpColor2 = new THREE.Color();
    this._velDir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._quat = new THREE.Quaternion();
    this._roundGeneration = null;

    initVfxTextures(this);
    initCorePools(this);
    initImpactPools(this);
    initDragonPools(this);
    initProjectilePools(this);
    initAtmospherePools(this);
  }

  _flushInstanced(mesh, count, hasColor = false, hasAlpha = false) {
    flushInstanced(mesh, count, hasColor, hasAlpha);
  }

  _allocParticleSlot(arr, maxLen, cursorKey) {
    return allocParticleSlot(this, arr, maxLen, cursorKey);
  }

  _syncBlastLightCap() {
    return syncBlastLightCap(this);
  }

  _getPopupTexture(text, color) {
    return getPopupTexture(this._popupTexCache, text, color);
  }

  _populateRightAngleBolt(segs, topX, topY, topZ, botX, botY, botZ, jitterX, jitterZ, thickness, glowSegs = null, jitterY = 0) {
    populateRightAngleBolt(segs, topX, topY, topZ, botX, botY, botZ, jitterX, jitterZ, thickness, glowSegs, jitterY);
  }

  spawnIconParticles(wx, wy, wz = 0, kind = 'enchant', count = 6, opts = {}) {
    spawnIconParticles(this, wx, wy, wz, kind, count, opts);
  }

  spawnCrater(wx, wy, wz = 0, radius = 3.2, isDragon = false) {
    spawnCrater(this, wx, wy, wz, radius, isDragon);
  }

  spawnSoulWisp(wx, wy, wz = 0, side = 0, opts = {}) {
    spawnSoulWisp(this, wx, wy, wz, side, opts);
  }

  spawnExplosionParticles(wx, wy, wz = 0, radius = 3.8, colorHex = 0xf97316, opts = {}) {
    spawnExplosionParticles(this, wx, wy, wz, radius, colorHex, opts);
  }

  spawnExplosion(wx, wy, wz = 0, radius = 3.8, colorHex = 0xf97316, opts = {}) {
    spawnExplosion(this, wx, wy, wz, radius, colorHex, opts);
  }

  spawnWardRing(wx, wy, wz = 0, colorHex = 0x38bdf8, radius = 3.6, opts = {}) {
    spawnWardRing(this, wx, wy, wz, colorHex, radius, opts);
  }

  _spawnSparks(wx, wy, wz, colors, opts = {}) {
    spawnSparks(this, wx, wy, wz, colors, opts);
  }

  _spawnChargeDust(wx, wy, wz, direction, charging) {
    spawnChargeDust(this, wx, wy, wz, direction, charging);
  }

  _spawnMagicImpact(wx, wy, wz, element, side, terrain = false) {
    spawnMagicImpact(this, wx, wy, wz, element, side, terrain);
  }

  spawnBurst(wx, wy, wz = 0, colorHex = 0xfbbf24, count = 10, speed = 8) {
    spawnBurst(this, wx, wy, wz, colorHex, count, speed);
  }

  spawnThunderbolt(wx, wy = 0, wz = 0, colorHex = 0x38bdf8, compact = false) {
    spawnThunderbolt(this, wx, wy, wz, colorHex, compact);
  }

  _spawnCastleCollapseWave(wx, groundY, wz, side = 0, scale = 1.0) {
    spawnCastleCollapseWave(this, wx, groundY, wz, side, scale);
  }

  spawnCastleHit(wx, wy, wz = 0, payload = {}, groundY = null) {
    spawnCastleHit(this, wx, wy, wz, payload, groundY);
  }

  _syncRound(sim) {
    if (sim?.roundGeneration === undefined || this._roundGeneration === sim.roundGeneration) return;
    this._roundGeneration = sim.roundGeneration;
    resetCorePools(this);
    resetImpactPools(this);
    resetDragonPools(this);
    resetProjectilePools(this);
    resetAtmospherePools(this);
  }

  _eventUnit(sim, payload, roles = null, includeDead = false) {
    return findEventUnit(sim, payload, roles, includeDead);
  }

  handleEvent(type, payload = {}, sim = null) {
    handleVfxEvent(this, type, payload, sim);
  }

  _sampleMageOrbArc(out, slot, t) {
    sampleMageOrbArc(out, slot, t);
  }

  _spawnMageOrb(payload, sim, getGroundY) {
    spawnMageOrb(this, payload, sim, getGroundY);
  }

  _spawnFireworkBurst(wx, wy, wz, colors, isAttack) {
    spawnFireworkBurst(this, wx, wy, wz, colors, isAttack);
  }

  _updateMageOrbs(dt, sim, getTerrainWorldY, getSpectatorY) {
    updateMageOrbs(this, dt, sim, getTerrainWorldY, getSpectatorY);
  }

  _spawnElementalTerrainAmbient(sim, getTerrainWorldY) {
    spawnElementalTerrainAmbient(this, sim, getTerrainWorldY);
  }

  _updateDragonFires(sim, dt, getTerrainWorldY, wind) {
    updateDragonFires(this, sim, dt, getTerrainWorldY, wind);
  }

  _updateDragonSlayerVfx(sim, dt, getTerrainWorldY) {
    updateDragonSlayerVfx(this, sim, dt, getTerrainWorldY);
  }

  _updateDragonSwoopVfx(sim, dt, getTerrainWorldY) {
    updateDragonSwoopVfx(this, sim, dt, getTerrainWorldY);
  }

  _updateTornadoParticles(sim, getTerrainWorldY) {
    updateTornadoParticles(this, sim, getTerrainWorldY);
  }

  sync(sim, dt, getTerrainWorldY = null, getSpectatorY = null) {
    this.time += dt;
    this._trailSpawnAccum += dt;
    this._syncRound(sim);
    for (let i = this.combatNumbers.length - 1; i >= 0; i--) {
      const number = this.combatNumbers[i];
      number.timer -= dt;
      if (number.timer <= 0) this.combatNumbers.splice(i, 1);
    }
    const wind = typeof sim.getBattleWind === 'function' ? sim.getBattleWind() : (sim.wind ?? 0);

    updateCoreParticles(this, sim, dt, wind, getTerrainWorldY);
    updateBlastsAndCraters(this, sim, dt, getTerrainWorldY);
    updateWardsAndIcons(this, dt);
    updateCastleCollapse(this, sim, dt, getTerrainWorldY);
    emitDragonRiderBreathEmbers(this, sim, getTerrainWorldY);
    updateMageOrbs(this, dt, sim, getTerrainWorldY, getSpectatorY);
    updateThunderbolts(this, sim, dt, getTerrainWorldY);
    updateAtmosphere(this, sim, dt, wind, getTerrainWorldY);
    updateDragonFires(this, sim, dt, getTerrainWorldY, wind);
    updateDragonSwoopVfx(this, sim, dt, getTerrainWorldY);
    updateDragonSlayerVfx(this, sim, dt, getTerrainWorldY);

    this._elementalAmbientTimer = (this._elementalAmbientTimer ?? 0) - dt;
    if (this._elementalAmbientTimer <= 0 && sim.state === RunState.Fighting) {
      this._elementalAmbientTimer = this.qualityScale < 0.3 ? 0.55 : 0.36;
      spawnElementalTerrainAmbient(this, sim, getTerrainWorldY);
    }

    updateZoneAmbients(this, sim, dt, getTerrainWorldY);
    updateArrowTrailsAndPebbles(this, sim, getTerrainWorldY);
    updateSoulsAndPopups(this, sim, dt);
  }

  _normalizeColor(c) {
    return normalizeColor(c);
  }

  _normalizeColorHex(c) {
    return normalizeColorHex(c);
  }

  _cssColor(c) {
    return cssColor(c);
  }

  dispose() {
    disposeVfxTextures(this);
    disposeCorePools(this);
    disposeImpactPools(this);
    disposeDragonPools(this);
    disposeProjectilePools(this);
    disposeAtmospherePools(this);
    this.scene.remove(this.group);
  }
}
