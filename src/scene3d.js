import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  DIFFICULTY_OPTIONS,
  DOCTRINE_META,
  POSTURE_META,
  RunState,
  FIELD_COLUMNS as VOXEL_COLS,
  CASTLE_HEIGHT,
  ArrowKind,
  MagicElement,
  WeatherKind,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from './constants.js';
import {
  createCastle,
  updateCastle,
  createCatapult,
  updateCatapult,
  createDragonBoss,
  updateDragonBoss,
  createProjectileBatches,
  disposeUnit,
} from './models3d.js';
import { disposeCommanderObject3D } from './commander-avatars3d.js';
import {
  updateCommanderCastleDecor,
  disposeCommanderCastleDecor,
} from './commander-castles3d.js';
import { VfxSystem3D } from './vfx3d.js';
import {
  TERRAIN_BASE_Y,
  TERRAIN_RISE_START,
  CASTLE_RISE_START,
  COMMANDER_WALK_START,
  CAMERA_PRESETS,
  isSmartCameraPreset,
  quantizeColumnY,
  batchSceneryBoxes,
  getOutsideGroundY,
  standGroundOffset,
  disposeInstancedMeshes,
} from './scene3d/constants.js';
import { buildMinecraftTextures, buildMaterials } from './scene3d/textures.js';
import {
  softenBackdrop,
  buildSky,
  buildLights,
  buildTerrain,
  updateTerrain,
  getTerrainWorldY,
} from './scene3d/environment.js';
import {
  buildLowBackdrop,
  buildFestival,
  buildSceneryArena,
} from './scene3d/scenery-arena.js';
import { buildSceneryDetails } from './scene3d/scenery-details.js';
import {
  buildArenaMoat,
  buildMoatWildlife,
  updateMoatWildlife,
  buildForestVisitors,
  updateForestVisitors,
  buildForestSign,
  updateForestSign,
  buildAirdrop,
  updateAirdrop,
  updateCrowd,
} from './scene3d/world-life.js';
import {
  buildScoreboard,
  buildScoreboardSpectators,
  updateScoreboardSpectators,
  updateScoreboard,
  drawScoreboardMinimap,
} from './scene3d/scoreboard.js';
import {
  updateWeather,
  maybeSpawnSnowman,
  updateSnowmen,
  emitFireworkParticle,
  spawnFireworkRocket,
  burstFirework,
  updateFireworks,
  updateAtmosphere,
} from './scene3d/atmosphere.js';
import {
  unitPoolKey,
  acquireUnit,
  releaseUnit,
  syncUnits,
  syncCovers,
  syncArrows,
  rebuildBackdropCommandersCastles,
  syncCastleCommanders,
} from './scene3d/entities.js';
import {
  setKeyboardCameraInput,
  setCameraSpeed,
  setCameraPreset,
  resetSmartCameraState,
  focusSmartCamera,
  updateSmartCamera,
  advanceSmartCamera,
  fitScoreboardCamera,
} from './scene3d/camera.js';

export const BATTLEFIELD_INTRO_DURATION = 4.15;

export class BattleScene3D {
  constructor(containerEl) {
    this.container = containerEl;
    const width = Math.max(1, containerEl.clientWidth || window.innerWidth);
    const height = Math.max(1, containerEl.clientHeight || window.innerHeight);

    // Scene & Minecraft Overworld distance fog
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9ec4ff, 0.0046);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    containerEl.appendChild(this.renderer.domElement);

    // Camera & controls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 340);
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 18;
    this.controls.maxDistance = 120;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.14;
    this.controls.update();

    this.presetName = 'overview';
    this.cameraSpeedLevel = 1;
    this.cameraSpeedMultiplier = 0.5;
    this._cinematicTime = 0;
    this._keyCamInput = { left: false, right: false, up: false, down: false, shift: false };
    this._keyCamOffset = new THREE.Vector3();
    this._keyCamSpherical = new THREE.Spherical();
    this._keyCamRight = new THREE.Vector3();
    this.presetLerpActive = false;
    this._orbitalTransition = false;
    this.targetCamPos = CAMERA_PRESETS.overview.pos.clone();
    this.targetLookAt = CAMERA_PRESETS.overview.target.clone();
    this._smartFocus = null;
    this._smartScanAt = 0;
    this._smartNextFocusAt = 0;
    this._smartShotIndex = 0;
    this._smartShotElapsed = 0;
    this._smartBattleX = 0;
    this._smartOrbitPosition = CAMERA_PRESETS.smart.pos.clone();
    this._smartOrbitGoal = new THREE.Vector3();
    this._smartOrbitVelocity = new THREE.Vector3();
    this._smartLookVelocity = new THREE.Vector3();

    // Cancel auto-lerp when user grabs the camera
    this._onControlsStart = () => {
      this.presetLerpActive = false;
      this._orbitalTransition = false;
      this._smartOrbitVelocity.set(0, 0, 0);
      this._smartLookVelocity.set(0, 0, 0);
    };
    this.controls.addEventListener('start', this._onControlsStart);

    this.time = 0;
    this.lastTerrainVersion = -1;
    this.lastRoundGeneration = null;
    this.lastRoundNumber = null;
    this.lastBattleTime = null;
    this._terrainInitialized = false;
    this._nextColumnTopY = new Float32Array(VOXEL_COLS);
    this._shakeOffset = new THREE.Vector3();
    this._columnTopY = new Float32Array(VOXEL_COLS).fill(5.5);
    this._baselineTopY = null;

    // Build procedural Minecraft textures & matte block materials
    this.mcTex = buildMinecraftTextures();
    this._buildMaterials();

    // Build Minecraft Overworld environment
    this.terrainBaseY = TERRAIN_BASE_Y;
    this._buildSky();
    this._buildLights();
    this._buildTerrain();
    this._buildScenery();
    this._softenBackdrop();
    this._buildAirdrop();

    // Build permanent actors
    this.castles = [createCastle(0), createCastle(1)];
    this.castles[0].group.position.set(gameToWorldX(22), gameToWorldY(254), 0);
    this.castles[1].group.position.set(gameToWorldX(378), gameToWorldY(254), 0);
    this.scene.add(this.castles[0].group, this.castles[1].group);

    // Standing 3D voxel commanders mounted on each castle's command balcony
    this.castleCommanderIds = [null, null];
    this.castleCommanders = [null, null];
    this.fieldHeroes = [null, null];
    this.commanderSkillPulse = [0, 0];

    this.catapults = [createCatapult(0), createCatapult(1)];
    this.scene.add(this.catapults[0].group, this.catapults[1].group);

    this.dragonObj = createDragonBoss();
    this.dragonObj.group.visible = false;
    this.scene.add(this.dragonObj.group);

    // Dynamic entity pools
    this.unitMap = new Map(); // simUnit -> unitObj
    this.unitPools = new Map(); // side / role / troll variant -> idle models
    this.activeUnits = new Set();
    this.deadUnits = new WeakSet(); // permanently prevent dead/unused slots from re-spawning & twitching!
    this.coverPool = [];
    this.projectileBatches = createProjectileBatches(256, 160);
    this.scene.add(this.projectileBatches.group);

    // VFX system
    this.vfx = new VfxSystem3D(this.scene);

    // Weather state lerping (Overworld clear defaults)
    this._skyTopCurrent = this.skyUniforms.topColor.value.clone();
    this._skyHorizonCurrent = this.skyUniforms.bottomColor.value.clone();
    this._fogCurrent = new THREE.Color(0xcadfe9);
    this._skyTopTarget = new THREE.Color(0x78a7ff);
    this._skyHorizonTarget = new THREE.Color(0xb8d4ff);
    this._fogTarget = new THREE.Color(0x9ec4ff);
    this._sunColorCurrent = new THREE.Color(0xfffdf0);
    this._sunColorTarget = new THREE.Color(0xfffdf0);
    this._cloudColorCurrent = new THREE.Color(0xffffff);
    this._cloudColorTarget = new THREE.Color(0xffffff);
    this._lightningSkyColor = new THREE.Color(0xe0f2fe);
    this._lightningHorizonColor = new THREE.Color(0xffffff);
    this._lightningFogColor = new THREE.Color(0xe2e8f0);
    this._scoreboardFrustum = new THREE.Frustum();
    this._scoreboardProjScreenMatrix = new THREE.Matrix4();
    this._fogDensityCurrent = 0.0046;
    this._fogDensityTarget = 0.0046;
    this.quality = 'high';
    this.viewDistance = 'high';
    this._promoShake = 0;
    this._promoSlowMoTimer = 0;
    this._edgeFlashTimer = 0;
    this._edgeFlashDuration = 0.6;
    this._edgeFlashColor = 'rgba(251, 191, 36, 0.52)';
    this._edgeFlashEl = null;

    // Resize observer
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(containerEl);
    }
  }

  _buildMaterials() {
    buildMaterials(this);
  }

  _softenBackdrop() {
    softenBackdrop(this);
  }

  _buildSky() {
    buildSky(this);
  }

  _buildLights() {
    buildLights(this);
  }

  _buildTerrain() {
    buildTerrain(this);
  }

  _quantizeColumnY(rawWorldY) {
    return quantizeColumnY(this, rawWorldY);
  }

  _updateTerrain(terrainY, terrainBaseline = null, newRound = false, profile = 'rolling', elementalTerrain = [], rise = 1) {
    return updateTerrain(this, terrainY, terrainBaseline, newRound, profile, elementalTerrain, rise);
  }

  _batchSceneryBoxes(roots, targetGroup = this.sceneryGroup) {
    batchSceneryBoxes(this, roots, targetGroup);
  }

  _buildLowBackdrop(terraceY = 2.0) {
    buildLowBackdrop(this, terraceY);
  }

  _buildScenery() {
    const ctx = buildSceneryArena(this);
    buildSceneryDetails(this, ctx);
  }

  _buildFestival(terraceY) {
    buildFestival(this, terraceY);
  }

  _updateWeather(sim, dt) {
    updateWeather(this, sim, dt);
  }

  getTerrainWorldY(sim, wx, wz = 0) {
    return getTerrainWorldY(this, sim, wx, wz);
  }

  _unitPoolKey(side, role, isTroll) {
    return unitPoolKey(this, side, role, isTroll);
  }

  _acquireUnit(side, su) {
    return acquireUnit(this, side, su);
  }

  _releaseUnit(obj) {
    releaseUnit(this, obj);
  }

  _syncUnits(sim, dt) {
    syncUnits(this, sim, dt);
  }

  _syncCovers(sim, visible = true) {
    syncCovers(this, sim, visible);
  }

  _syncArrows(sim) {
    syncArrows(this, sim);
  }

  setKeyboardCameraInput(input) {
    setKeyboardCameraInput(this, input);
  }

  setCameraSpeed(level) {
    setCameraSpeed(this, level);
  }

  setCameraPreset(presetName) {
    setCameraPreset(this, presetName);
  }

  _focusSmartCamera(x, y, priority, followDragon = false, options = null) {
    return focusSmartCamera(this, x, y, priority, followDragon, options);
  }

  _updateSmartCamera(sim, dt, realDt = dt) {
    updateSmartCamera(this, sim, dt, realDt);
  }

  _advanceSmartCamera(dt, realDt = dt) {
    advanceSmartCamera(this, dt, realDt);
  }

  _getOutsideGroundY(wx, wz) {
    return getOutsideGroundY(this, wx, wz);
  }

  _standGroundOffset() {
    return standGroundOffset(this);
  }

  _maybeSpawnSnowman(x, laneOffset) {
    maybeSpawnSnowman(this, x, laneOffset);
  }

  _updateSnowmen(sim, visible) {
    updateSnowmen(this, sim, visible);
  }

  handleEvent(type, payload = {}) {
    if (type === 'magic_cast' && payload.element === MagicElement.Ice) {
      this._maybeSpawnSnowman(payload.x, payload.laneOffset ?? 0);
    }
    if (type === 'stand_land') {
      this.standImpact = { x: gameToWorldX(payload.x), time: this.time };
      payload = { ...payload, y: payload.y - this._standGroundOffset() / 0.2 };
    }
    let fans = null;
    if (type === 'unit_die' || type === 'castle_hit') fans = 1 - payload.side;
    if (type === 'charge_shout') fans = payload.side;
    if (type === 'dragon_slayer' && (payload.side === 0 || payload.side === 1)) {
      fans = payload.side;
      this.scoreboard.spectators.reactionAt = this.time;
    }
    if (type === 'commander_skill' && (payload.side === 0 || payload.side === 1)) {
      this.commanderSkillPulse[payload.side] = 1.65;
      fans = payload.side;
    }
    if (type === 'role_level_up' && (payload.side === 0 || payload.side === 1)) {
      const lv = payload.level ?? 2;
      fans = payload.side;
      if (lv >= 3) {
        this.scoreboard.spectators.reactionAt = this.time;
      }
      if (payload.side === 0) {
        if (lv >= 3) {
          this._triggerEdgeFlash('rgba(251, 191, 36, 0.56)', 1.05);
          this._promoShake = Math.max(this._promoShake, 0.75);
          this._promoSlowMoTimer = Math.max(this._promoSlowMoTimer, 0.55);
        } else {
          this._triggerEdgeFlash('rgba(56, 189, 248, 0.3)', 0.55);
        }
      }
    }
    if (type === 'round_win') fans = 0;
    if (type === 'game_over') fans = 1;
    if ((type === 'commander_skill' && payload.cast) || type === 'round_win' || type === 'game_over') {
      this.scoreboard.spectators.reactionAt = this.time;
    }
    if ((fans === 0 || fans === 1) && (this.time - this.cheerStart[fans] > 1.65 || payload.destroyed)) {
      this.cheerStart[fans] = this.time;
    }
    if (isSmartCameraPreset(this.presetName) && this.presetLerpActive) {
      if (type === 'castle_hit') {
        this._focusSmartCamera(payload.x, payload.y, payload.destroyed ? 5 : 3, false, {
          shot: 'siege_focus',
          side: payload.side,
          cut: Boolean(payload.destroyed),
        });
      } else if (type === 'dragon_slayer' || type === 'boss_death_roar') {
        this._focusSmartCamera(payload.x, payload.y, 4, false, { shot: 'air_dragon', cut: true });
      } else if (type === 'dragon_swoop' || type === 'boss_swoop_dive') {
        this._focusSmartCamera(payload.x, (payload.y ?? 200) - 24, 4, true, { shot: 'air_dragon', cut: true });
      } else if (type === 'boss_breath_windup') {
        this._focusSmartCamera(payload.x, payload.y, 3, true, { shot: 'air_dragon' });
      } else if (type === 'dragon_fire' && payload.boss) {
        this._focusSmartCamera((payload.sourceX + payload.x) / 2, (payload.sourceY + payload.y) / 2, 3, true, { shot: 'air_dragon' });
      } else if (type === 'dragon_fire' || (type === 'dragon_grab' && !payload.swoop)) {
        this._focusSmartCamera(payload.x, payload.y, 2, type === 'dragon_grab' && !payload.rider, { shot: 'air_dragon' });
      } else if (type === 'commander_skill' && (payload.cast || Number.isFinite(payload.x))) {
        const fx = Number.isFinite(payload.x) ? payload.x : (payload.side === 0 ? 120 : 280);
        const fy = Number.isFinite(payload.y) ? payload.y : 230;
        this._focusSmartCamera(fx, fy, 3, false, { shot: 'low_hero', cut: Boolean(payload.cast) });
      } else if (type === 'catapult_destroy') {
        this._focusSmartCamera(payload.x, payload.y, 3, false, { shot: 'low_hero' });
      } else if (type === 'airdrop_land') {
        this._focusSmartCamera(payload.x, 235, 2, false, { shot: 'frontline_track' });
      } else if (type === 'charge_shout') {
        this._focusSmartCamera(payload.x, payload.y, 2, false, { shot: 'low_hero' });
      } else if (type === 'role_level_up') {
        const list = Array.isArray(payload.promotedUnits) && payload.promotedUnits.length > 0 ? payload.promotedUnits : null;
        const fx = list ? list.reduce((acc, u) => acc + (u.x ?? payload.x ?? 200), 0) / list.length : payload.x;
        const fy = list ? list.reduce((acc, u) => acc + (u.y ?? payload.y ?? 240), 0) / list.length : payload.y;
        const lv3 = (payload.level ?? 2) >= 3;
        this._focusSmartCamera(fx, fy, lv3 ? 3 : 2, false, { shot: lv3 ? 'low_hero' : 'frontline_track', cut: lv3 });
      }
    }
    if (this.vfx) {
      this.vfx.handleEvent(type, payload, this._lastSim);
    }
  }

  _triggerEdgeFlash(color, duration) {
    if (!this.container) return;
    if (!this._edgeFlashEl && typeof document !== 'undefined') {
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:12;opacity:0;transition:none;';
      this.container.appendChild(el);
      this._edgeFlashEl = el;
    }
    this._edgeFlashColor = color;
    this._edgeFlashDuration = Math.max(0.2, duration);
    this._edgeFlashTimer = this._edgeFlashDuration;
    if (this._edgeFlashEl) {
      this._edgeFlashEl.style.boxShadow = `inset 0 0 110px 28px ${color}`;
      this._edgeFlashEl.style.opacity = '1';
    }
  }

  sync(sim, dt = 0.016, matchup = null, introElapsed = null, worldTimeScale = 1) {
    const safeDt = Math.min(0.1, Math.max(0.001, dt));
    const inIntro = introElapsed !== null;
    if (this._edgeFlashTimer > 0) {
      this._edgeFlashTimer = Math.max(0, this._edgeFlashTimer - safeDt);
      if (this._edgeFlashEl) {
        const ratio = this._edgeFlashTimer / this._edgeFlashDuration;
        this._edgeFlashEl.style.opacity = String(ratio * ratio);
      }
    }
    if (this._promoShake > 0) {
      this._promoShake = Math.max(0, this._promoShake - safeDt * 1.25);
    }
    let promoScale = 1;
    if (this._promoSlowMoTimer > 0) {
      this._promoSlowMoTimer = Math.max(0, this._promoSlowMoTimer - safeDt);
      const t = this._promoSlowMoTimer / 0.55;
      promoScale = 1 - 0.65 * Math.min(1, t * 1.4);
    }
    const timeScale = inIntro
      ? 1
      : Math.max(0.05, Math.min(4, Number.isFinite(worldTimeScale) ? worldTimeScale : 1)) * promoScale;
    const worldDt = safeDt * timeScale;
    this.time += worldDt;
    this._lastSim = sim;
    const introStarting = inIntro && (!this._inBattlefieldIntro || introElapsed < this._lastIntroElapsed);
    const introEnded = !inIntro && this._inBattlefieldIntro;
    this._inBattlefieldIntro = inIntro;
    this._lastIntroElapsed = introElapsed;
    const terrainRise = inIntro ? THREE.MathUtils.smoothstep(introElapsed, TERRAIN_RISE_START, CASTLE_RISE_START) : 1;
    const castleRise = inIntro ? THREE.MathUtils.smoothstep(introElapsed, CASTLE_RISE_START, COMMANDER_WALK_START) : 1;
    const commanderWalk = inIntro ? THREE.MathUtils.clamp(
      (introElapsed - COMMANDER_WALK_START) / (BATTLEFIELD_INTRO_DURATION - COMMANDER_WALK_START), 0, 1,
    ) : 1;

    // 1. Deformable voxel terrain sync
    const tv = sim.terrainVersion ?? 0;
    const newRound = sim.roundGeneration !== undefined
      ? sim.roundGeneration !== this.lastRoundGeneration
      : sim.currentRound !== this.lastRoundNumber || tv < this.lastTerrainVersion ||
        (this.lastBattleTime !== null && (sim.battleTime ?? 0) < this.lastBattleTime);
    if (newRound) {
      this.cheerStart.fill(-Infinity);
      this.standImpact = null;
      for (const obj of this.unitMap.values()) this._releaseUnit(obj);
      this.unitMap.clear();
      this.deadUnits = new WeakSet();
      resetSmartCameraState(this, true);
      const overview = CAMERA_PRESETS.overview;
      const preset = !inIntro && this.presetName === 'scoreboard' ? CAMERA_PRESETS.scoreboard : overview;
      this.targetCamPos.copy(preset.pos);
      this.targetLookAt.copy(preset.target);
      if (preset === CAMERA_PRESETS.scoreboard) this._fitScoreboardCamera();
      this.camera.position.copy(this.targetCamPos);
      this.controls.target.copy(this.targetLookAt);
      this.controls.update();
    }
    if (introStarting) {
      this.camera.position.copy(CAMERA_PRESETS.overview.pos);
      this.controls.target.copy(CAMERA_PRESETS.overview.target);
      this.controls.update();
    } else if (introEnded) {
      this.setCameraPreset(this.presetName);
    }
    // Keep both castles in the shot on narrow screens, then restore the normal view.
    if (inIntro || introEnded) {
      const zoom = inIntro ? Math.min(1, this.camera.aspect / 1.55) : 1;
      if (this.camera.zoom !== zoom) {
        this.camera.zoom = zoom;
        this.camera.updateProjectionMatrix();
      }
    }
    this.lastRoundGeneration = sim.roundGeneration;
    this.lastRoundNumber = sim.currentRound;
    this.lastBattleTime = sim.battleTime ?? 0;
    if (newRound || tv !== this.lastTerrainVersion || terrainRise !== this._terrainRise) {
      const terrainChanged = this._updateTerrain(sim.terrainY, sim.terrainBaseline, newRound, sim.terrainProfile, sim.elementalTerrain, terrainRise);
      this._terrainRise = terrainRise;
      this.lastTerrainVersion = tv;
      // Keep arena-edge torches, fences, boulders & flowers seated flush on voxel terrain
      if (terrainChanged && this.ridgeProps) {
        for (let i = 0; i < this.ridgeProps.length; i++) {
          const rp = this.ridgeProps[i];
          rp.mesh.position.y = this.getTerrainWorldY(sim, rp.px, rp.pz) + rp.yOff;
        }
      }
    }

    // 2. Sky, weather, fog, lighting, clouds, river, torch flicker
    this._updateWeather(sim, worldDt);
    const showArena = this.viewDistance !== 'low';
    const showFar = this.viewDistance === 'high';
    if (this.quality !== 'low' && showArena) {
      const sceneryUpdateDue = this.time >= (this._nextCrowdUpdate ?? 0);
      // Match new throws to a hand before drawing their first frame, even on medium quality.
      const needsReleasePose = sim.crowdStones?.some((stone) => stone.active && !stone.releasePoint);
      if (sceneryUpdateDue || needsReleasePose) this._updateCrowd(sim);
      if (sceneryUpdateDue) {
        if (showFar) {
          this._updateForestVisitors();
          this._updateMoatWildlife();
        }
        this._nextCrowdUpdate = this.time + (this.quality === 'medium' ? 0.083 : 0);
      }
    }
    if (this.quality !== 'low' && showFar && this.backdropCastles?.length) {
      for (const entry of this.backdropCastles) {
        updateCommanderCastleDecor(entry.castle, this.time, worldDt);
      }
    }
    if (this.quality !== 'low' && showFar) this._updateFireworks(sim, worldDt);
    this._updateAtmosphere(sim, worldDt, matchup);
    this._updateAirdrop(sim);
    this._updateForestSign(sim);

    // 3. Castles (grounded flush on voxel cobblestone foundation)
    const leftGroundY = this.getTerrainWorldY(sim, gameToWorldX(22), 0);
    const rightGroundY = this.getTerrainWorldY(sim, gameToWorldX(378), 0);
    const castleDepth = (1 - castleRise) * 26;
    this.castles[0].group.position.y = leftGroundY - castleDepth;
    this.castles[1].group.position.y = rightGroundY - castleDepth;
    const wind = typeof sim.getBattleWind === 'function' ? sim.getBattleWind() : (sim.wind ?? 0);
    const castleHp = sim.castleHp || [300, 300];
    for (const [side, castle] of this.castles.entries()) {
      updateCastle(castle, castleHp[side], this.time, wind, worldDt, sim.castleMaxHp?.[side], newRound, {
        posture: sim.posture?.[side], rallying: sim.rallying?.[side], battleTime: sim.battleTime,
      });
      updateCommanderCastleDecor(castle, this.time, worldDt);
      castle.group.visible = castleRise > 0;
    }
    this._syncCastleCommanders(sim, worldDt, commanderWalk);

    // 4. Catapults (flush with exact 3D voxel terrain)
    const leftCatY = sim.leftCatapult
      ? this.getTerrainWorldY(sim, gameToWorldX(sim.leftCatapult.x), laneToWorldZ(sim.leftCatapult.laneOffset ?? 0))
      : null;
    const rightCatY = sim.rightCatapult
      ? this.getTerrainWorldY(sim, gameToWorldX(sim.rightCatapult.x), laneToWorldZ(sim.rightCatapult.laneOffset ?? 0))
      : null;
    updateCatapult(this.catapults[0], inIntro ? null : sim.leftCatapult, worldDt, leftCatY);
    updateCatapult(this.catapults[1], inIntro ? null : sim.rightCatapult, worldDt, rightCatY);

    // 5. Covers, Units, Dragon, Projectiles
    this._syncCovers(sim, !inIntro);
    this._updateSnowmen(sim, !inIntro);
    if (!inIntro) this._syncUnits(sim, worldDt);
    const bossFireGroundY = !inIntro && sim.dragon?.alive &&
      (sim.dragon.firePhase === 'windup' || sim.dragon.firePhase === 'breath')
      ? this.getTerrainWorldY(sim, gameToWorldX(sim.dragon.fireX ?? sim.dragon.x), laneToWorldZ(sim.dragon.fireLane ?? 0))
      : null;
    updateDragonBoss(this.dragonObj, inIntro ? null : sim.dragon, this.time, this.camera, worldDt, newRound, bossFireGroundY);
    this._syncArrows(sim);

    // 6. VFX (pass terrain sampler so Mage beams, domes, and thunderbolts sit flush)
    this.vfx.sync(sim, worldDt, (s, x, z) => this.getTerrainWorldY(s, x, z),
      unit => this.unitMap.get(unit)?.group.position.y);
    this.vfx.group.visible = !inIntro;

    // 7. Camera preset animation
    const camDt = safeDt * this.cameraSpeedMultiplier;
    const smartActive = isSmartCameraPreset(this.presetName);
    if (!inIntro && smartActive && this.presetLerpActive) {
      if (!sim.paused) this._updateSmartCamera(sim, camDt, safeDt);
      this._advanceSmartCamera(camDt, safeDt);
    } else if (!inIntro && this.presetName === 'cinematic' && this.presetLerpActive) {
      this._cinematicTime += camDt;
      const orbitAngle = Math.sin(this._cinematicTime * 0.22) * 0.58;
      this.targetCamPos.set(Math.sin(orbitAngle) * 52, 16.5 + Math.sin(this._cinematicTime * 0.4) * 2.5, Math.cos(orbitAngle) * 46);
      this.targetLookAt.set(Math.sin(orbitAngle * 0.4) * 6, 16.5, 0);
    }

    if (!inIntro && this.presetLerpActive && !smartActive) {
      if (this._orbitalTransition) {
        this._advanceSmartCamera(camDt, safeDt);
      } else {
        const lerpAmt = Math.min(1, camDt * 4.2);
        this.camera.position.lerp(this.targetCamPos, lerpAmt);
        this.controls.target.lerp(this.targetLookAt, lerpAmt);
      }
      if (
        this.presetName !== 'cinematic' &&
        this.camera.position.distanceTo(this.targetCamPos) < 0.08 &&
        this.controls.target.distanceTo(this.targetLookAt) < 0.08
      ) {
        this.presetLerpActive = false;
        this._orbitalTransition = false;
      }
    }

    if (this._keyCamInput.left || this._keyCamInput.right || this._keyCamInput.up || this._keyCamInput.down) {
      const h = (this._keyCamInput.right ? 1 : 0) - (this._keyCamInput.left ? 1 : 0);
      const v = (this._keyCamInput.down ? 1 : 0) - (this._keyCamInput.up ? 1 : 0);
      const kDt = safeDt * this.cameraSpeedMultiplier;
      if (this._keyCamInput.shift) {
        if (h !== 0) {
          this._keyCamRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
          this._keyCamRight.y = 0;
          if (this._keyCamRight.lengthSq() > 1e-6) this._keyCamRight.normalize();
          const panStep = h * 34 * kDt;
          const prevX = this.controls.target.x;
          const prevZ = this.controls.target.z;
          const nextX = THREE.MathUtils.clamp(prevX + this._keyCamRight.x * panStep, -65, 65);
          const nextZ = THREE.MathUtils.clamp(prevZ + this._keyCamRight.z * panStep, -45, 45);
          const dx = nextX - prevX;
          const dz = nextZ - prevZ;
          this.controls.target.x = nextX;
          this.controls.target.z = nextZ;
          this.camera.position.x += dx;
          this.camera.position.z += dz;
        }
        if (v !== 0) {
          this._keyCamOffset.subVectors(this.camera.position, this.controls.target);
          this._keyCamSpherical.setFromVector3(this._keyCamOffset);
          this._keyCamSpherical.radius = THREE.MathUtils.clamp(
            this._keyCamSpherical.radius + v * 38 * kDt,
            this.controls.minDistance,
            this.controls.maxDistance,
          );
          this.camera.position.copy(this.controls.target).add(this._keyCamOffset.setFromSpherical(this._keyCamSpherical));
        }
      } else {
        this._keyCamOffset.subVectors(this.camera.position, this.controls.target);
        this._keyCamSpherical.setFromVector3(this._keyCamOffset);
        this._keyCamSpherical.theta += h * 1.15 * kDt;
        this._keyCamSpherical.phi = THREE.MathUtils.clamp(
          this._keyCamSpherical.phi + v * 0.75 * kDt,
          this.controls.minPolarAngle,
          this.controls.maxPolarAngle,
        );
        this.camera.position.copy(this.controls.target).add(this._keyCamOffset.setFromSpherical(this._keyCamSpherical));
      }
    }

    this.controls.update();

    // Medium quality renders moving shadows at 10Hz. Models and camera remain smooth.
    if (this.quality === 'medium' && this.time >= (this._nextShadowUpdate ?? 0)) {
      this.renderer.shadowMap.needsUpdate = true;
      this._nextShadowUpdate = this.time + 0.1;
    }

    // 8. Camera shake from sim.shakeFrames & local promotion shake
    const shakeFrames = sim.shakeFrames ?? 0;
    const promoShake = this._promoShake ?? 0;
    if ((shakeFrames > 0 || promoShake > 0) && !isSmartCameraPreset(this.presetName) && !this._orbitalTransition) {
      const intensity = Math.min(1.6, Math.max(shakeFrames * 0.14, promoShake));
      this._shakeOffset.set(
        (Math.random() - 0.5) * intensity,
        (Math.random() - 0.5) * intensity,
        (Math.random() - 0.5) * intensity * 0.4
      );
      this.camera.position.add(this._shakeOffset);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.sub(this._shakeOffset);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _buildArenaMoat(terraceY, makeBox) {
    buildArenaMoat(this, terraceY, makeBox);
  }

  _buildMoatWildlife() {
    buildMoatWildlife(this);
  }

  _updateMoatWildlife() {
    updateMoatWildlife(this);
  }

  _buildForestVisitors(terraceY, makeBox) {
    buildForestVisitors(this, terraceY, makeBox);
  }

  _updateForestVisitors() {
    updateForestVisitors(this);
  }

  _buildForestSign(terraceY, makeBox) {
    buildForestSign(this, terraceY, makeBox);
  }

  _updateForestSign(sim) {
    updateForestSign(this, sim);
  }

  _buildScoreboard(keep, makeBox) {
    buildScoreboard(this, keep, makeBox);
  }

  _buildScoreboardSpectators(gallery) {
    return buildScoreboardSpectators(this, gallery);
  }

  _updateScoreboardSpectators(sim) {
    updateScoreboardSpectators(this, sim);
  }

  _updateScoreboard(sim, matchup) {
    updateScoreboard(this, sim, matchup);
  }

  _drawScoreboardMinimap(ctx, sim, drop) {
    drawScoreboardMinimap(this, ctx, sim, drop);
  }

  _buildAirdrop() {
    buildAirdrop(this);
  }

  _updateAirdrop(sim) {
    updateAirdrop(this, sim);
  }

  _updateCrowd(sim) {
    updateCrowd(this, sim);
  }

  _emitFireworkParticle(x, y, z, vx, vy, vz, colorHex, maxLife = 1.2, size = 1.0, twinkle = false, drag = 0.955, gravity = 4.5) {
    emitFireworkParticle(this, x, y, z, vx, vy, vz, colorHex, maxLife, size, twinkle, drag, gravity);
  }

  _spawnFireworkRocket() {
    spawnFireworkRocket(this);
  }

  _burstFirework(r) {
    burstFirework(this, r);
  }

  _updateFireworks(sim, dt) {
    updateFireworks(this, sim, dt);
  }

  _updateAtmosphere(sim, dt, matchup) {
    updateAtmosphere(this, sim, dt, matchup);
  }

  _applyPixelRatio(width, height) {
    const dpr = window.devicePixelRatio || 1;
    let targetDpr;
    if (this.quality === 'high') {
      targetDpr = Math.min(dpr, 2);
    } else if (this.quality === 'medium') {
      targetDpr = Math.min(dpr, 1.15);
    } else {
      // Low quality caps total rendered pixels (~500K px) so high-res tablets stay smooth.
      const area = Math.max(1, width * height);
      const budgetDpr = Math.sqrt(500000 / area);
      targetDpr = Math.max(0.5, Math.min(dpr, 0.72, budgetDpr));
    }
    this.renderer.setPixelRatio(targetDpr);
  }

  setViewDistance(level) {
    const v = level === 'low' || level === 'medium' ? level : 'high';
    this.viewDistance = v;
    this._nextCrowdUpdate = 0;
    this._applyVisibility();
  }

  _applyVisibility() {
    const q = this.quality || 'high';
    const v = this.viewDistance || 'high';
    const showArena = v !== 'low';
    const showFar = v === 'high';

    if (this.lowBackdropGroup) this.lowBackdropGroup.visible = v === 'low';
    if (this.arenaSceneryGroup) this.arenaSceneryGroup.visible = showArena;
    if (this.farSceneryGroup) this.farSceneryGroup.visible = showFar;

    // Bring the scoreboard closer to the battlefield when village cottages are hidden.
    if (this.scoreboardGroup) {
      const targetZ = v === 'low' ? -21.5 : v === 'medium' ? -24.5 : -37.5;
      if (this.scoreboardGroup.position.z !== targetZ) {
        this.scoreboardGroup.position.z = targetZ;
        this.scoreboardGroup.updateMatrixWorld(true);
        if (this.presetName === 'scoreboard') {
          this.presetLerpActive = true;
          this._fitScoreboardCamera();
        }
      }
    }

    for (const prop of (this.arenaEdgeProps || [])) {
      if (prop) prop.visible = showArena;
    }
    if (this.scoreboard?.spectators?.batches) {
      for (const batch of this.scoreboard.spectators.batches) {
        batch.visible = showArena;
      }
      if (showArena) this.scoreboard.spectators.nextUpdate = 0;
    }

    for (const detail of this.sceneryDetail) detail.visible = showFar && q !== 'low';
    for (const detail of (this.highOnlyDetail || [])) detail.visible = showFar && q === 'high';
    for (const detail of [this.ambientGlowInst, this.chimneySmokeInst]) {
      if (detail) detail.visible = showFar && q === 'high';
    }
    for (const detail of [this.birdLeftWingInst, this.birdRightWingInst]) {
      if (detail) detail.visible = showFar && q !== 'low';
    }
    const cloudStep = v === 'low'
      ? Infinity
      : v === 'medium'
        ? (q === 'low' ? 4 : 2)
        : (q === 'high' ? 1 : q === 'medium' ? 2 : 4);
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].group.visible = Number.isFinite(cloudStep) && i % cloudStep === 0;
    }
    for (const mesh of (this.crowdMeshes || [])) if (mesh) mesh.visible = showArena && q !== 'low';
    if (this.moatWildlife?.group) this.moatWildlife.group.visible = showFar && q !== 'low';
    if (this.forestVisitors?.group) this.forestVisitors.group.visible = showFar && q !== 'low';
    if (this.fireworkInst) {
      const showFw = showFar && q !== 'low';
      this.fireworkInst.visible = showFw;
      if (!showFw) {
        this.fireworkInst.count = 0;
        if (this._fwRockets) this._fwRockets.length = 0;
        if (this._fwParticles) {
          for (let i = 0; i < this._fwParticles.length; i++) this._fwParticles[i].active = false;
        }
      }
    }
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  setQuality(level) {
    const q = level === 'low' || level === 'medium' ? level : 'high';
    this.quality = q;
    this.renderer.shadowMap.autoUpdate = q === 'high';
    this._nextShadowUpdate = 0;
    this._nextCrowdUpdate = 0;

    if (q === 'low') {
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
      if (this.lightningLight) this.lightningLight.intensity = 0;
    } else {
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) {
        this.sunLight.castShadow = true;
        const size = q === 'high' ? 2048 : 1024;
        if (this.sunLight.shadow.mapSize.x !== size) {
          this.sunLight.shadow.mapSize.set(size, size);
          if (this.sunLight.shadow.map) {
            this.sunLight.shadow.map.dispose();
            this.sunLight.shadow.map = null;
          }
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.rimLight) this.rimLight.visible = q !== 'low';

    this._applyVisibility();
    if (this.vfx) {
      this.vfx.qualityScale = q === 'high' ? 1.0 : q === 'medium' ? 0.55 : 0.22;
    }
    this.resize();
  }

  resize() {
    if (!this.container) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;
    if (this.presetName === 'scoreboard' && aspect !== this.camera.aspect) this.presetLerpActive = true;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this._applyPixelRatio(width, height);
    this.renderer.setSize(width, height);
    if (this.presetName === 'scoreboard' && this.presetLerpActive) this._fitScoreboardCamera();
  }

  _fitScoreboardCamera() {
    fitScoreboardCamera(this);
  }

  _rebuildBackdropCommandersCastles(activeId0, activeId1) {
    rebuildBackdropCommandersCastles(this, activeId0, activeId1);
  }

  _syncCastleCommanders(sim, dt, walk = 1) {
    syncCastleCommanders(this, sim, dt, walk);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.controls.removeEventListener('start', this._onControlsStart);
    this.controls.dispose();
    if (this.mcTex) {
      Object.values(this.mcTex).forEach((tex) => tex?.dispose?.());
    }
    if (this.mcMats) {
      const disposedMats = new Set();
      for (const mat of Object.values(this.mcMats)) {
        if (!mat || Array.isArray(mat) || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        mat.dispose?.();
      }
    }
    if (this._sceneryBoxGeoCache) {
      for (const geo of this._sceneryBoxGeoCache.values()) geo?.dispose?.();
      this._sceneryBoxGeoCache.clear();
    }
    disposeInstancedMeshes(this.sceneryGroup);
    this._voxelBoxGeo?.dispose?.();
    this.scoreboard.texture.dispose();
    this.scoreboard.display.geometry.dispose();
    this.scoreboard.display.material.dispose();
    for (const entry of this.backdropCastles || []) {
      disposeCommanderCastleDecor(entry.castle);
      entry.plinth?.geometry?.dispose?.();
    }
    this.backdropCastles = [];
    for (const { group } of this.scoreboard.spectators.roster) disposeCommanderObject3D(group);
    for (const batch of this.scoreboard.spectators.batches) {
      batch.material.dispose();
      batch.dispose();
    }
    this.forestSign.plate.geometry.dispose();
    this.forestSign.plate.material.map.dispose();
    this.forestSign.plate.material.dispose();
    disposeInstancedMeshes(this.forestVisitors.group);
    this.forestVisitors.water.geometry.dispose();
    this.moatWater.geometry.dispose();
    this.moatWater.material.dispose();
    disposeInstancedMeshes(this.moatWildlife.group);
    this.moatWildlife.palette.dispose();
    for (let side = 0; side < 2; side++) {
      if (this.castleCommanders?.[side]?.group) {
        this.castles[side].commandDeck.remove(this.castleCommanders[side].group);
        disposeCommanderObject3D(this.castleCommanders[side].group);
        this.castleCommanders[side] = null;
      }
      if (this.fieldHeroes?.[side]?.group) {
        this.scene.remove(this.fieldHeroes[side].group);
        disposeCommanderObject3D(this.fieldHeroes[side].group);
        this.fieldHeroes[side] = null;
      }
    }
    for (const castle of this.castles) {
      disposeCommanderCastleDecor(castle);
      disposeInstancedMeshes(castle.commandDeck);
    }
    for (const material of this.forestVisitors.materials) material.dispose();
    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
    for (const obj of this.unitMap.values()) {
      this.scene.remove(obj.group);
      disposeUnit(obj);
    }
    this.unitMap.clear();
    for (const pool of this.unitPools.values()) {
      for (const obj of pool) disposeUnit(obj);
    }
    this.unitPools.clear();
    if (this.projectileBatches?.group) {
      this.projectileBatches.group.traverse((mesh) => {
        if (mesh.isInstancedMesh) {
          mesh.geometry?.dispose?.();
          mesh.material?.dispose?.();
          mesh.dispose();
        }
      });
      this.scene.remove(this.projectileBatches.group);
      this.projectileBatches = null;
    }
    if (this._edgeFlashEl) {
      this._edgeFlashEl.remove();
      this._edgeFlashEl = null;
    }
    this.vfx.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

}
