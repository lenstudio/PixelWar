import * as THREE from 'three';
import {
  WeatherKind,
  RunState,
  CASTLE_MAX_HP,
  MAX_METEORS,
  MAX_TORNADOES,
  MAX_CROWD_STONES,
  MAX_DRAGON_FIRES,
  FIELD_COLUMNS,
  GAME_WIDTH,
  Role,
  Strategy,
  ArrowKind,
  ARROW_MAGIC_ELEMENT,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  FlightPhase,
  gameToWorldX,
  worldToGameX,
  gameToWorldY,
  laneToWorldZ,
} from './constants.js';

const MAX_PARTICLES = 760;
const MAX_SPARKS = 960;
const MAX_SMOKE = 480;
const MAX_BLAST_LIGHTS = 3;
const MAX_RAIN = 520;
const MAX_SNOW = 420;
const MAX_TORNADO_PLUMES = 420;
const MAX_TORNADO_DEBRIS = 100;
const MAX_WIND = 84;
const MAX_BLASTS = 28;
const MAX_WARD_RINGS = 28;
const MAX_CRATERS = 24;
const MAX_SWOOP_CUBES = 180;
const MAX_SLAYER_CUBES = 240;
const DRAGON_SLAYER_DURATION = 90;
const MAX_ICON_SPRITES = 80;
const MAX_POPUPS = 48;
const MAX_MAGE_BEAMS = 24;
const MAX_SOULS = 32;
const MAX_TRAIL_CUBES = 480;
const MAX_CROWD_TRAIL_SEGMENTS = 12;
const CROWD_PEBBLE_RADIUS = 0.064;
const CROWD_PEBBLE_COLORS = [0x8c3043, 0x394f96, 0x226b51, 0x633b86, 0x855518, 0x206475];
const CROWD_TRAIL_SECONDS = 0.85;
const MAGE_ARC_CUBES = 10;
const MAGE_TRAIL_SEGMENTS = 20;
const THUNDER_SEGS = 16;

function sampleCrowdStone(out, start, end, peak, progress) {
  out.lerpVectors(start, end, progress);
  out.y += 4 * peak * progress * (1 - progress);
}

const SPARK_COLORS = Object.freeze({
  metal: [0xffffff, 0xfde68a, 0xa16207],
  critical: [0xfffff0, 0xfbbf24, 0xdc2626],
  arcane: [0xf5f3ff, 0xc084fc, 0x6d28d9],
  shield: [0xffffff, 0xbae6fd, 0x64748b],
  flame: [0xfffbeb, 0xfb923c, 0x9a3412],
  ice: [0xf0f9ff, 0x7dd3fc, 0x0369a1],
  poison: [0xecfccb, 0x84cc16, 0x15803d],
  earth: [0xfed7aa, 0xa16207, 0x57534e],
  wind: [0xf0fdfa, 0x5eead4, 0x0f766e],
  thunder: [0xf5f3ff, 0xa78bfa, 0x6d28d9],
  dragon: [0xfdf4ff, 0xe879f9, 0x7e22ce],
});

const MAGE_VISUALS = Object.freeze({
  [MagicElement.Fire]: { colors: SPARK_COLORS.flame, arc: 0.25, trail: 0.34, icon: 'flame' },
  [MagicElement.Poison]: { colors: SPARK_COLORS.poison, arc: 0.15, trail: 0.45, icon: 'poison' },
  [MagicElement.Ice]: { colors: SPARK_COLORS.ice, arc: 0.12, trail: 0.28, icon: 'ice' },
  [MagicElement.Earth]: { colors: SPARK_COLORS.earth, arc: 0.22, trail: 0.22, icon: 'earth' },
  [MagicElement.Wind]: { colors: SPARK_COLORS.wind, arc: 0.08, trail: 0.55, icon: 'wind' },
  [MagicElement.Thunder]: { colors: SPARK_COLORS.thunder, arc: 0.08, trail: 0.46, icon: 'enchant' },
});

const MAGE_ORB_PALETTES = Object.freeze({
  [MagicElement.Fire]:    [0xfef08a, 0xf97316, 0xdc2626],
  [MagicElement.Poison]:  [0xd9f99d, 0x4ade80, 0x16a34a],
  [MagicElement.Ice]:     [0xe0f2fe, 0x38bdf8, 0x0284c7],
  [MagicElement.Earth]:   [0xfde68a, 0xd97706, 0x92400e],
  [MagicElement.Wind]:    [0x99f6e4, 0x14b8a6, 0x0f766e],
  [MagicElement.Thunder]: [0xddd6fe, 0xa78bfa, 0x6d28d9],
});

function buildOrbGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.58, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPixelTexture(size, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawPixelGrid(ctx, rows, palette) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function buildHealTexture() {
  // 16x16 Minecraft green heart / potion plus cross
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '.....OOOOOO.....',
      '.....OLLLLLO....',
      '.....OLGGGLO....',
      '.....OLGGGO.....',
      '.OOOOOLGGGOOOOO.',
      '.OLLLLGGGGGGGGO.',
      '.OLGGGGGGGGGGGO.',
      '.OLGGGGGGGGGGGO.',
      '.OOGGGGGGGGGGOO.',
      '.....OGGGGO.....',
      '.....OGGGGO.....',
      '.....OGGGGO.....',
      '.....OOOOOO.....',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      O: '#14532d',
      G: '#4ade80',
      L: '#bbf7d0',
    });
  });
}

function buildEnchantTexture() {
  // 16x16 white-tinted Minecraft enchantment sparkle / rune (tinted via SpriteMaterial.color)
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '.......OO.......',
      '.......WW.......',
      '......OWWO......',
      '......WWWW......',
      '.....OWWWWO.....',
      '....OWWWWWWO....',
      '..OOWWWWWWWWO...',
      '.OWWWWWWWWWWWWO.',
      '.OWWWWWWWWWWWWO.',
      '..OOWWWWWWWWO...',
      '....OWWWWWWO....',
      '.....OWWWWO.....',
      '......WWWW......',
      '......OWWO......',
      '.......WW.......',
      '.......OO.......',
    ];
    drawPixelGrid(ctx, rows, {
      O: 'rgba(255,255,255,0.45)',
      W: '#ffffff',
    });
  });
}

function buildFlameTexture() {
  // 16x16 Minecraft pixel torch/fire flame
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '.......RR.......',
      '......RRO.......',
      '......ROOR......',
      '.....ROOOOR.....',
      '.....ROYYOR.....',
      '....ROOYYOOR....',
      '....ROYYYYOR....',
      '...ROOYWWYOOR...',
      '...ROYYWWYYOR...',
      '...ROYYWWYYOR...',
      '....ROYYYYOR....',
      '....RROYYORR....',
      '.....RROORR.....',
      '......RRRR......',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      R: '#dc2626',
      O: '#f97316',
      Y: '#fde047',
      W: '#fffbeb',
    });
  });
}

function buildDragonBreathTexture() {
  // 16x16 Minecraft Ender Dragon's Breath purple pixel swirl
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '.....DD..DD.....',
      '....DPPPPPP.....',
      '...DPPMMMMPD....',
      '..DPMMLLLMPPD...',
      '..DPMLWWLMPPD...',
      '.DPMMLWWLMMPD...',
      '.DPMMLLLLMMMPD..',
      '.DPPMMMMMMMPD...',
      '..DPPMMMMPPPD...',
      '..DDPPPPPPPD....',
      '...DDPPPPDD.....',
      '.....DDDD.......',
      '....DD..DD......',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      D: '#581c87',
      P: '#a855f7',
      M: '#d946ef',
      L: '#f0abfc',
      W: '#fdf4ff',
    });
  });
}

function buildCraterTexture() {
  // 16x16 blocky Minecraft scorch/crater decal (no smooth radial gradients)
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '....GG..GGG.....',
      '...GDDGGDDDG....',
      '..GDDCCCDDDDG...',
      '.GDDCCCCCDDDDG..',
      '.GDCCBBBCCCDDG..',
      '.GDCBBBBBCCDDG..',
      '.GDCBBBBBCCDDG..',
      '.GDCBBBBBCCDDG..',
      '.GDCCBBBCCCDDG..',
      '.GDDCCCCCDDDDG..',
      '..GDDCCCDDDDG...',
      '...GDDDDDDDG....',
      '....GG..GGG.....',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      B: 'rgba(18, 16, 15, 0.92)',
      C: 'rgba(38, 34, 32, 0.85)',
      D: 'rgba(68, 64, 60, 0.72)',
      G: 'rgba(107, 107, 107, 0.45)',
    });
  });
}

function buildScorchBurnTexture() {
  // 16x16 blocky charred ground decal with glowing orange-yellow ember cracks
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '....AA..AAA.....',
      '...ACCAACCCA....',
      '..ACCCCCCCCCA...',
      '.ACCEEECECECCA..',
      '.ACCEYECYEECCA..',
      '.ACCEECCCCECCA..',
      '.ACCEYEEYEECCA..',
      '.ACCEECEEYECCA..',
      '.ACCECEEYEECCA..',
      '.ACCEEECECECCA..',
      '..ACCCCCCCCCA...',
      '...ACCAACCCA....',
      '....AA..AAA.....',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      A: 'rgba(28, 22, 20, 0.48)',
      C: 'rgba(24, 18, 16, 0.88)',
      E: 'rgba(234, 88, 12, 0.90)',
      Y: 'rgba(253, 224, 71, 0.96)',
    });
  });
}

function buildFrostGroundTexture() {
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '....AA..AAA.....',
      '...ABBAABBBA....',
      '..ABBCCBCCBBA...',
      '.ABBCWWCBWCBB...',
      '.ABCCWCBCWCCBA..',
      '.ABBCBCCWBCCBA..',
      '.ABWWBCCWWCCBA..',
      '.ABCBCCWCWCBBA..',
      '.ABBCCWWCBCCBA..',
      '.ABBCBWCCBWCBA..',
      '..ABBCCBCCBBA...',
      '...ABBAABBBA....',
      '....AA..AAA.....',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      A: 'rgba(14, 116, 144, 0.42)',
      B: 'rgba(56, 189, 248, 0.72)',
      C: 'rgba(186, 230, 253, 0.86)',
      W: 'rgba(240, 249, 255, 0.96)',
    });
  });
}

function buildPoisonGroundTexture() {
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '....AA..AAA.....',
      '...ADDADDDDA....',
      '..ADGGDDGGDDA...',
      '.ADDGLLGDGLGDA..',
      '.ADGGGDGGGGLDA..',
      '.ADDGDLLGDGGDA..',
      '.ADGGLGGGLGGDA..',
      '.ADGGDGGGLGGDA..',
      '.ADDGLGGDGLGDA..',
      '.ADGGGDLLGGGDA..',
      '..ADDGDDGGDDA...',
      '...ADDADDDDA....',
      '....AA..AAA.....',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      A: 'rgba(46, 16, 101, 0.45)',
      D: 'rgba(20, 83, 45, 0.86)',
      G: 'rgba(74, 222, 128, 0.88)',
      L: 'rgba(190, 242, 100, 0.96)',
    });
  });
}

function buildThunderGroundTexture() {
  return createPixelTexture(16, (ctx) => {
    const rows = [
      '................',
      '....AA..AAA.....',
      '...ACCAACCCA....',
      '..ACCPCCPCCCA...',
      '.ACCPWWCPCPCCA..',
      '.ACCPCWCWPCCCA..',
      '.ACCPCCWPWCPCA..',
      '.ACCWWCPCWCCCA..',
      '.ACCPCWCCWPCCA..',
      '.ACCPCWWCPCCCA..',
      '.ACCPCPWCWPCCA..',
      '..ACCPCCPCCCA...',
      '...ACCAACCCA....',
      '....AA..AAA.....',
      '................',
      '................',
    ];
    drawPixelGrid(ctx, rows, {
      A: 'rgba(30, 27, 75, 0.48)',
      C: 'rgba(28, 25, 42, 0.88)',
      P: 'rgba(167, 139, 250, 0.92)',
      W: 'rgba(255, 255, 255, 0.98)',
    });
  });
}

function buildSpellTexture(kind) {
  // Each icon uses the existing nearest-filtered sprite pool, with a silhouette
  // that remains recognizable even when the camera is far from the battlefield.
  const patterns = {
    ice: ['.......O........', '......OWL.......', '.....OWLL.......', '....OWLLLO......', '...OWLLLLLO.....', '...OWLLLLO......', '..OWLLLLO.......', '..OWLLLO........', '.OWLLLO.........', '.OWLO...........', '.OO.............'],
    poison: ['.....OOOOOO.....', '....OLLLLLLO....', '...OLLLLLLLLO...', '...OLWLLWLLLO...', '...OLWLLWLLLO...', '...OLLLLLLLLO...', '....OLLOOLLO....', '.....OLLLLO.....', '.....OLOOLO.....', '.....OOOOOO.....'],
    earth: ['.....OOOOOO.....', '....OLLLLLLO....', '...OLWWLLLLLO...', '...OLWWLLLLOO...', '...OLLLLLLOLO...', '..OLLOOLLLOLO...', '..OLLOOLLOLOO...', '...OLLLLLOOO....', '....OOOOOO......'],
    wind: ['...OOOOOOO......', '..OLLLLLLLLO....', '.OWWWWWWLLLLO...', '......OLLLLLO...', '....OOLLOOOO....', '...OLLOOO.......', '..OLLLLO........', '...OWWWWLO......', '....OOOOOOOO....'],
  };
  const palettes = {
    ice: { O: '#0369a1', L: '#7dd3fc', W: '#f0f9ff' },
    poison: { O: '#166534', L: '#84cc16', W: '#ecfccb' },
    earth: { O: '#713f12', L: '#a16207', W: '#fed7aa' },
    wind: { O: '#0f766e', L: '#5eead4', W: '#f0fdfa' },
  };
  return createPixelTexture(16, (ctx) => {
    const rows = ['................', '................', ...patterns[kind]];
    drawPixelGrid(ctx, rows, palettes[kind]);
  });
}

function _swapPop(arr, idx) {
  const last = arr.length - 1;
  if (idx !== last) {
    const tmp = arr[idx];
    arr[idx] = arr[last];
    arr[last] = tmp;
  }
  arr.length = last;
}

function createAlphaInstancedMesh(baseGeo, maxCount, blending = THREE.NormalBlending) {
  const geo = baseGeo.clone();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aAlpha;\nvarying float vAlpha;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAlpha = aAlpha;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vAlpha;'
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a *= vAlpha;'
      );
  };
  const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
  const alphas = new Float32Array(maxCount);
  alphas.fill(1);
  const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAlpha', alphaAttr);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh._alphas = alphas;
  mesh._alphaAttr = alphaAttr;
  return mesh;
}

function createSquareFrame(barGeo, mat, halfSize = 1) {
  const g = new THREE.Group();
  const len = halfSize * 2;
  const top = new THREE.Mesh(barGeo, mat);
  top.position.set(0, 0, -halfSize);
  top.scale.set(len, 1, 1);

  const bottom = new THREE.Mesh(barGeo, mat);
  bottom.position.set(0, 0, halfSize);
  bottom.scale.set(len, 1, 1);

  const left = new THREE.Mesh(barGeo, mat);
  left.position.set(-halfSize, 0, 0);
  left.rotation.y = Math.PI * 0.5;
  left.scale.set(len, 1, 1);

  const right = new THREE.Mesh(barGeo, mat);
  right.position.set(halfSize, 0, 0);
  right.rotation.y = Math.PI * 0.5;
  right.scale.set(len, 1, 1);

  g.add(top, bottom, left, right);
  return g;
}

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

    // Track per-slot blast TTLs so pooled sim.blasts always trigger cleanly
    this._prevBlastTtls = new Float32Array(16);
    this._lastThunderFlash = [0, 0];
    this._lastLightningTimer = 0;

    // Shared Minecraft voxel geometries (strictly BoxGeometry + PlaneGeometry for pixel decals)
    this._unitCubeGeo = new THREE.BoxGeometry(1, 1, 1);
    this._squareBarGeo = new THREE.BoxGeometry(1, 0.16, 0.16);
    this._thinBarGeo = new THREE.BoxGeometry(1, 0.08, 0.08);
    this._craterPlaneGeo = new THREE.PlaneGeometry(1, 1);

    // Shared 16x16 pixel-art NearestFilter textures
    this._texHeal = buildHealTexture();
    this._texEnchant = buildEnchantTexture();
    this._texFlame = buildFlameTexture();
    this._texDragonBreath = buildDragonBreathTexture();
    this._texCrater = buildCraterTexture();
    this._texScorchBurn = buildScorchBurnTexture();
    this._texFrostGround = buildFrostGroundTexture();
    this._texPoisonGround = buildPoisonGroundTexture();
    this._texThunderGround = buildThunderGroundTexture();
    this._spellTextures = Object.fromEntries(['ice', 'poison', 'earth', 'wind'].map((kind) => [kind, buildSpellTexture(kind)]));

    // 1. Pooled instanced voxel debris & sim particles (strictly cubes)
    const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.group.add(this.particleMesh);
    this.localParticles = [];

    // 1b. Blocky pixel sparks, flames & End-purple breath cubes
    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.group.add(this.sparkMesh);
    this.sparks = [];

    // 1c. Chunky Minecraft TNT explosion smoke & fire cubes
    const smokeGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;
    this.group.add(this.smokeMesh);
    this.smokePuffs = [];

    // 2. Layered expanding Minecraft TNT / Blast voxel cube pool (batched into 2 InstancedMeshes)
    this._blastCubeMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_BLASTS * 4);
    this._blastBarMesh = createAlphaInstancedMesh(this._squareBarGeo, MAX_BLASTS * 8);
    this.group.add(this._blastCubeMesh, this._blastBarMesh);
    this.blasts = [];
    for (let i = 0; i < MAX_BLASTS; i++) {
      this.blasts.push({
        x: 0,
        y: 0,
        z: 0,
        colFlash: 0xffffff,
        colCore: 0xfde047,
        colOuter: 0xf97316,
        colPlume: 0x52525b,
        colRing: 0xfef08a,
        colRing2: 0xf97316,
        age: 0,
        duration: 0.72,
        maxRadius: 4,
        baseColor: 0xf97316,
        isElectric: false,
        isDragon: false,
        active: false,
      });
    }

    // 2b. Pooled dynamic point lights for bright explosion flashes (dynamically toggled by qualityScale)
    this.blastLights = [];
    this._activeLightCap = MAX_BLAST_LIGHTS;
    for (let i = 0; i < MAX_BLAST_LIGHTS; i++) {
      const light = new THREE.PointLight(0xffaa33, 0, 32, 1.5);
      this.group.add(light);
      this.blastLights.push({ light, age: 0, duration: 0.38, peakIntensity: 50, active: false });
    }

    // 2c. Blocky pixelated crater decals + batched voxel rubble overlays on terrain
    this._craterRubbleMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_CRATERS * 4);
    this.group.add(this._craterRubbleMesh);
    this.craters = [];
    for (let i = 0; i < MAX_CRATERS; i++) {
      const decalMat = new THREE.MeshBasicMaterial({
        map: this._texCrater,
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const decal = new THREE.Mesh(this._craterPlaneGeo, decalMat);
      decal.rotation.x = -Math.PI * 0.5;
      decal.visible = false;
      this.group.add(decal);

      const rubble = [];
      for (let r = 0; r < 4; r++) {
        rubble.push({ dx: 0, dy: 0, dz: 0, sx: 0.3, sy: 0.2, sz: 0.3, ry: 0, color: 0x57534e });
      }
      this.craters.push({
        x: 0,
        y: 0,
        z: 0,
        decal,
        decalMat,
        rubble,
        age: 0,
        duration: 14.0,
        active: false,
      });
    }

    // 2d. Persistent Boss Dragon ground fire decals + batched 3D voxel flame tongues
    this._dragonFireMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_DRAGON_FIRES * 36);
    this.group.add(this._dragonFireMesh);
    this._dragonFireAmbientAccum = 0;
    this._dragonFireDecals = [];
    for (let i = 0; i < MAX_DRAGON_FIRES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this._texScorchBurn,
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const decal = new THREE.Mesh(this._craterPlaneGeo, mat);
      decal.rotation.x = -Math.PI * 0.5;
      decal.visible = false;
      this.group.add(decal);
      this._dragonFireDecals.push({ decal, mat });
    }

    // 2e. Boss swoop telegraph rings, ground shockwaves, and rising spiral wind ribbons
    this._swoopCubeMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_SWOOP_CUBES);
    this.group.add(this._swoopCubeMesh);
    this._swoopWaves = [];
    this._swoopTrailAccum = 0;
    this._swoopVictimCursor = 0;

    // 2f. Dragon slayer reward burst, soul orbs, and persistent golden-violet army/castle auras
    this._slayerAuraMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_SLAYER_CUBES);
    this.group.add(this._slayerAuraMesh);
    this._slayerBurst = null;
    this._slayerOrbs = [];
    this._slayerAmbientAccum = 0;
    this._slayerUnitCursor = 0;

    // 3. Expanding square voxel ward / heal / buff frames (batched into 1 InstancedMesh)
    this._wardBarMesh = createAlphaInstancedMesh(this._squareBarGeo, MAX_WARD_RINGS * 4);
    this.group.add(this._wardBarMesh);
    this.wardRings = [];
    for (let i = 0; i < MAX_WARD_RINGS; i++) {
      this.wardRings.push({
        x: 0,
        y: 0,
        z: 0,
        color: 0x38bdf8,
        age: 0,
        duration: 0.72,
        maxRadius: 3.5,
        spin: 0,
        startAngle: 0,
        vertical: false,
        active: false,
      });
    }

    // 3b. Floating 16x16 pixel-art Minecraft potion / enchantment / flame / dragon breath sprites
    this.iconSprites = [];
    for (let i = 0; i < MAX_ICON_SPRITES; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this._texEnchant,
        color: 0xffffff,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.iconSprites.push({
        sprite,
        mat,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        duration: 1.0,
        baseScale: 0.75,
        phase: 0,
        active: false,
      });
    }

    // 4. Mage Attack VFX (glowing firework magic orb + smooth trajectory line + ember beads + bloom impact)
    this._texOrbGlow = buildOrbGlowTexture();
    this.mageBeamPool = [];
    for (let i = 0; i < MAX_MAGE_BEAMS; i++) {
      const g = new THREE.Group();

      const arcMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const arcCubes = [];
      for (let c = 0; c < MAGE_ARC_CUBES; c++) {
        const cube = new THREE.Mesh(this._unitCubeGeo, arcMat);
        g.add(cube);
        arcCubes.push(cube);
      }

      // Glowing magic orb core + outer halo + spinning energy ring + radial billboard glow
      const fireCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const fireCore = new THREE.Mesh(this._unitCubeGeo, fireCoreMat);
      const fireHaloMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const fireHalo = new THREE.Mesh(this._unitCubeGeo, fireHaloMat);
      const orbRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const orbRing = createSquareFrame(this._squareBarGeo, orbRingMat, 1);
      const orbGlowMat = new THREE.SpriteMaterial({
        map: this._texOrbGlow,
        color: 0xf97316,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const orbGlow = new THREE.Sprite(orbGlowMat);
      orbGlow.renderOrder = 6;

      // Cast flare voxel cube at staff tip
      const flareMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const castFlare = new THREE.Mesh(this._unitCubeGeo, flareMat);

      // Impact voxel flash cube + expanding square frame at target
      const starMat = new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const star = new THREE.Mesh(this._unitCubeGeo, starMat);
      const impRingMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const impRing = createSquareFrame(this._squareBarGeo, impRingMat, 1);

      g.add(fireCore, fireHalo, orbRing, orbGlow, castFlare, star, impRing);
      g.visible = false;
      this.group.add(g);
      this.mageBeamPool.push({
        g,
        arcCubes,
        arcMat,
        fireCore,
        fireCoreMat,
        fireHalo,
        fireHaloMat,
        orbRing,
        orbRingMat,
        orbGlow,
        orbGlowMat,
        castFlare,
        flareMat,
        star,
        starMat,
        impRing,
        impRingMat,
        active: false,
        age: 0,
        flightDuration: 0.42,
        fadeDuration: 0.52,
        impacted: false,
        element: MagicElement.Fire,
        side: 0,
        attack: true,
        sx: 0,
        sy: 0,
        sz: 0,
        midX: 0,
        midY: 0,
        midZ: 0,
        ex: 0,
        ey: 0,
        ez: 0,
        sparkAccum: 0,
        smokeAccum: 0,
        seed: 0,
        swirlAmp: 0,
      });
    }

    // Batched glowing firework trajectory lines for all active mage orbs
    const mageTrailVertexCapacity = MAX_MAGE_BEAMS * MAGE_TRAIL_SEGMENTS * 2;
    const mageTrailGeo = new THREE.BufferGeometry();
    mageTrailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(mageTrailVertexCapacity * 3), 3).setUsage(THREE.DynamicDrawUsage)
    );
    mageTrailGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array(mageTrailVertexCapacity * 4), 4).setUsage(THREE.DynamicDrawUsage)
    );
    mageTrailGeo.setDrawRange(0, 0);
    const mageTrailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.mageTrailLines = new THREE.LineSegments(mageTrailGeo, mageTrailMat);
    this.mageTrailLines.frustumCulled = false;
    this.group.add(this.mageTrailLines);
    this._lastTerrainSampler = null;
    this._lastSpectatorSampler = null;
    this._magePtA = new THREE.Vector3();
    this._magePtB = new THREE.Vector3();
    this._mageColorA = new THREE.Color();
    this._mageColorB = new THREE.Color();

    // 6. Sky-to-ground right-angle voxel thunderbolts (pool of 4, batched into 1 InstancedMesh)
    this._thunderCubeMesh = createAlphaInstancedMesh(this._unitCubeGeo, 4 * (THUNDER_SEGS * 2 + 1));
    this.group.add(this._thunderCubeMesh);
    this.thunderPool = [];
    for (let i = 0; i < 4; i++) {
      const coreSegs = [];
      const glowSegs = [];
      for (let s = 0; s < THUNDER_SEGS; s++) {
        coreSegs.push({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1, visible: false });
        glowSegs.push({ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1, visible: false });
      }
      this.thunderPool.push({
        x: 0,
        z: 0,
        coreSegs,
        glowSegs,
        coreColor: 0xe0f2fe,
        glowColor: 0x38bdf8,
        flashColor: 0xe0f2fe,
        strikeY: 0,
        life: 0,
        maxLife: 0.38,
      });
    }

    // 7. Crisp vertical blue pixel rain streaks (InstancedMesh of thin vertical boxes)
    const rainGeo = new THREE.BoxGeometry(0.08, 1.45, 0.08);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, this.rainMat, MAX_RAIN);
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.group.add(this.rainMesh);
    this.rainSeeds = [];
    for (let i = 0; i < MAX_RAIN; i++) {
      this.rainSeeds.push({
        x: (Math.random() - 0.5) * 96,
        y: Math.random() * 52,
        z: (Math.random() - 0.5) * 32,
        speed: 36 + Math.random() * 18,
      });
    }

    // 8. Blocky white/cyan pixel wind particles (InstancedMesh of horizontal voxel bars)
    const windGeo = new THREE.BoxGeometry(1.15, 0.14, 0.14);
    this.windMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.windMesh = new THREE.InstancedMesh(windGeo, this.windMat, MAX_WIND);
    this.windMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.windMesh.frustumCulled = false;
    this.windMesh.visible = false;
    this.group.add(this.windMesh);
    this.windSeeds = [];
    for (let i = 0; i < MAX_WIND; i++) {
      this.windSeeds.push({
        x: (Math.random() - 0.5) * 92,
        y: 3 + Math.random() * 34,
        z: (Math.random() - 0.5) * 24,
        len: 0.7 + Math.random() * 1.4,
        speed: 0.7 + Math.random() * 0.7,
        isCyan: i % 3 === 0,
      });
    }

    // 8b. Voxel Snowflakes (InstancedMesh of small white pixel cubes)
    const snowGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    this.snowMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.snowMesh = new THREE.InstancedMesh(snowGeo, this.snowMat, MAX_SNOW);
    this.snowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    this.group.add(this.snowMesh);
    this.snowSeeds = [];
    for (let i = 0; i < MAX_SNOW; i++) {
      this.snowSeeds.push({
        x: (Math.random() - 0.5) * 98,
        y: Math.random() * 52,
        z: (Math.random() - 0.5) * 34,
        speed: 5.5 + Math.random() * 4.5,
        sway: Math.random() * Math.PI * 2,
        scale: 0.7 + Math.random() * 0.9,
      });
    }

    // 8c. Falling Voxel Meteors pool
    this.meteorPool = [];
    const meteorCoreGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    const meteorChunkGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    this._meteorCoreMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    this._meteorRockMat = new THREE.MeshBasicMaterial({ color: 0x3b2f2f });
    this._meteorGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < MAX_METEORS; i++) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(meteorCoreGeo, this._meteorCoreMat);
      const glow = new THREE.Mesh(meteorCoreGeo, this._meteorGlowMat);
      glow.scale.setScalar(1.38);
      g.add(core, glow);
      for (let k = 0; k < 4; k++) {
        const chunk = new THREE.Mesh(meteorChunkGeo, this._meteorRockMat);
        chunk.position.set(
          (k % 2 === 0 ? 1 : -1) * 0.65,
          (k < 2 ? 1 : -1) * 0.55,
          ((k === 1 || k === 2) ? 1 : -1) * 0.5
        );
        g.add(chunk);
      }
      g.visible = false;
      this.group.add(g);
      this.meteorPool.push({ g, glow, spin: Math.random() * 6.28 });
    }

    // Reuse two instance batches per funnel: rising wind bands and scouring ground debris.
    this._tornadoGeometry = new THREE.BoxGeometry(1, 1, 1);
    this._tornadoWindMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false });
    this._tornadoDebrisMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false });
    this.tornadoPool = Array.from({ length: MAX_TORNADOES }, () => {
      const wind = new THREE.InstancedMesh(this._tornadoGeometry, this._tornadoWindMaterial, MAX_TORNADO_PLUMES);
      const debris = new THREE.InstancedMesh(this._tornadoGeometry, this._tornadoDebrisMaterial, MAX_TORNADO_DEBRIS);
      for (const mesh of [wind, debris]) {
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.group.add(mesh);
      }
      const shades = [0x97aeba, 0xc6d8dd, 0x6d8796, 0xe0e8df, 0x7894a6];
      const ground = [0xae936b, 0xc9b38c, 0x7e6d51, 0x89926c, 0x6c7978];
      for (let i = 0; i < MAX_TORNADO_PLUMES; i++) wind.setColorAt(i, this._color.setHex(shades[i % shades.length]));
      for (let i = 0; i < MAX_TORNADO_DEBRIS; i++) debris.setColorAt(i, this._color.setHex(ground[i % ground.length]));
      return { wind, debris };
    });

    // 9. Floating pixel-style damage / headshot popup billboard sprites with shared CanvasTexture cache
    this.popupPool = [];
    this._popupTexCache = new Map();
    this.combatNumbers = [];
    this._roundGeneration = null;
    for (let i = 0; i < MAX_POPUPS; i++) {
      const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 20;
      this.group.add(sprite);
      this.popupPool.push({ sprite, mat, lastKey: '' });
    }
    document.fonts?.ready.then(() => {
      for (const tex of this._popupTexCache.values()) tex.dispose();
      this._popupTexCache.clear();
      for (const slot of this.popupPool) slot.lastKey = '';
    }).catch(() => {});

    // 10. Rising blocky Minecraft voxel ghost/angel souls (batched into 3 InstancedMeshes)
    this._soulCubeMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_SOULS * 13);
    this._soulBarMesh = createAlphaInstancedMesh(this._thinBarGeo, MAX_SOULS * 4);
    this._soulBeamMesh = createAlphaInstancedMesh(this._unitCubeGeo, MAX_SOULS, THREE.AdditiveBlending);
    this.group.add(this._soulCubeMesh, this._soulBarMesh, this._soulBeamMesh);
    this.souls = [];
    for (let i = 0; i < MAX_SOULS; i++) {
      this.souls.push({
        bodyColor: 0xe0f7ff,
        innerColor: 0x7dd3fc,
        age: 0,
        duration: 2.25,
        active: false,
        baseX: 0,
        baseY: 0,
        baseZ: 0,
        baseScale: 1.0,
        phase: 0,
      });
    }

    // 11. Blocky projectile trail voxel cubes (arrow pixel dots / rising flame cubes / boulder smoke cubes)
    const trailGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, MAX_TRAIL_CUBES);
    this.trailMesh.count = 0;
    this.trailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trailMesh.frustumCulled = false;
    this.group.add(this.trailMesh);

    const pebbleGeo = new THREE.IcosahedronGeometry(CROWD_PEBBLE_RADIUS, 0);
    const pebbleMat = new THREE.MeshLambertMaterial();
    this.crowdPebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, MAX_CROWD_STONES);
    this.crowdPebbleMesh.count = 0;
    this.crowdPebbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.crowdPebbleMesh.frustumCulled = false;
    this.group.add(this.crowdPebbleMesh);

    // Keep the flying pebble visible at a distance without scaling up its 3D model.
    const markerGeo = new THREE.BufferGeometry();
    for (const attribute of ['position', 'color']) {
      markerGeo.setAttribute(attribute, new THREE.BufferAttribute(new Float32Array(MAX_CROWD_STONES * 3), 3)
        .setUsage(THREE.DynamicDrawUsage));
    }
    markerGeo.setDrawRange(0, 0);
    const markerMat = new THREE.PointsMaterial({
      size: 5,
      sizeAttenuation: false,
      vertexColors: true,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.crowdPebbleMarkers = new THREE.Points(markerGeo, markerMat);
    this.crowdPebbleMarkers.frustumCulled = false;
    this.group.add(this.crowdPebbleMarkers);

    const trailVertexCapacity = MAX_CROWD_STONES * MAX_CROWD_TRAIL_SEGMENTS * 2;
    const pebbleTrailGeo = new THREE.BufferGeometry();
    pebbleTrailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailVertexCapacity * 3), 3)
      .setUsage(THREE.DynamicDrawUsage));
    pebbleTrailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(trailVertexCapacity * 4), 4)
      .setUsage(THREE.DynamicDrawUsage));
    pebbleTrailGeo.setDrawRange(0, 0);
    const pebbleTrailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.crowdPebbleTrail = new THREE.LineSegments(pebbleTrailGeo, pebbleTrailMat);
    this.crowdPebbleTrail.frustumCulled = false;
    this.group.add(this.crowdPebbleTrail);
    this._crowdArcStart = new THREE.Vector3();
    this._crowdArcEnd = new THREE.Vector3();
    this._crowdArcPoint = new THREE.Vector3();

    // Hurricane wind burst timer, castle collapse wave queue & ambient accumulators
    this.hurricaneTimer = 0;
    this._trailSpawnAccum = 0;
    this._crumbleSmokeAccum = 0;
    this._collapseWaves = [];
    this._lastBreathEmission = 0;
    this._elementalAmbientTimer = 0;
    this._localCursor = 0;
    this._sparkCursor = 0;
    this._smokeCursor = 0;
  }

  _flushInstanced(mesh, count, hasColor = false, hasAlpha = false) {
    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (hasColor && mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, count * 3);
        mesh.instanceColor.needsUpdate = true;
      }
      if (hasAlpha && mesh._alphaAttr) {
        mesh._alphaAttr.clearUpdateRanges();
        mesh._alphaAttr.addUpdateRange(0, count);
        mesh._alphaAttr.needsUpdate = true;
      }
    }
  }

  _allocParticleSlot(arr, maxLen, cursorKey) {
    if (arr.length < maxLen) {
      const slot = {};
      arr.push(slot);
      return slot;
    }
    const idx = this[cursorKey] % maxLen;
    this[cursorKey] = idx + 1;
    return arr[idx];
  }

  _syncBlastLightCap() {
    const cap = this.qualityScale < 0.5 ? 0 : this.qualityScale < 0.85 ? 1 : MAX_BLAST_LIGHTS;
    if (cap === this._activeLightCap) return cap;
    this._activeLightCap = cap;
    for (let i = 0; i < this.blastLights.length; i++) {
      const entry = this.blastLights[i];
      if (i < cap) {
        if (!entry.light.parent) this.group.add(entry.light);
      } else {
        entry.active = false;
        entry.light.intensity = 0;
        if (entry.light.parent) this.group.remove(entry.light);
      }
    }
    return cap;
  }

  _getPopupTexture(text, color) {
    const key = `${text}|${color}`;
    const cached = this._popupTexCache.get(key);
    if (cached) return { key, tex: cached };
    if (this._popupTexCache.size >= 64) {
      const oldestKey = this._popupTexCache.keys().next().value;
      const oldTex = this._popupTexCache.get(oldestKey);
      if (oldTex) oldTex.dispose();
      this._popupTexCache.delete(oldestKey);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.shadowBlur = 0;
    ctx.font = '700 30px "Silkscreen", "LocalNotoSansSC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#15273bb3';
    ctx.strokeText(text, 128, 32, 248);
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 32, 248);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this._popupTexCache.set(key, tex);
    return { key, tex };
  }

  _populateRightAngleBolt(segs, topX, topY, topZ, botX, botY, botZ, jitterX, jitterZ, thickness, glowSegs = null, jitterY = 0) {
    const count = segs.length;
    const steps = Math.floor(count / 2);
    let curX = topX;
    let curY = topY;
    let curZ = topZ;
    let idx = 0;

    for (let s = 0; s < steps; s++) {
      const nextT = (s + 1) / steps;
      const nextY = s === steps - 1 ? botY : topY + (botY - topY) * nextT + (Math.random() - 0.5) * jitterY;
      const targetX = s === steps - 1
        ? botX
        : topX + (botX - topX) * nextT + (Math.random() - 0.5) * jitterX;
      const targetZ = s === steps - 1
        ? botZ
        : topZ + (botZ - topZ) * nextT + (Math.random() - 0.5) * jitterZ;

      // Vertical voxel segment
      const vLen = Math.max(0.15, Math.abs(curY - nextY) + thickness * 0.5);
      const midY = (curY + nextY) * 0.5;
      const vSeg = segs[idx];
      vSeg.x = curX; vSeg.y = midY; vSeg.z = curZ;
      vSeg.sx = thickness; vSeg.sy = vLen; vSeg.sz = thickness;
      vSeg.visible = true;
      if (glowSegs) {
        const gSeg = glowSegs[idx];
        gSeg.x = curX; gSeg.y = midY; gSeg.z = curZ;
        gSeg.sx = thickness * 2.3; gSeg.sy = vLen + 0.1; gSeg.sz = thickness * 2.3;
        gSeg.visible = true;
      }
      idx++;

      // Horizontal right-angle voxel jog segment
      const dx = targetX - curX;
      const dz = targetZ - curZ;
      const hSeg = segs[idx];
      hSeg.x = curX + dx * 0.5; hSeg.y = nextY; hSeg.z = curZ + dz * 0.5;
      hSeg.sx = Math.max(thickness, Math.abs(dx) + thickness);
      hSeg.sy = thickness;
      hSeg.sz = Math.max(thickness, Math.abs(dz) + thickness);
      hSeg.visible = true;
      if (glowSegs) {
        const gSeg = glowSegs[idx];
        gSeg.x = curX + dx * 0.5; gSeg.y = nextY; gSeg.z = curZ + dz * 0.5;
        gSeg.sx = Math.max(thickness * 2.2, Math.abs(dx) + thickness * 2.2);
        gSeg.sy = thickness * 2.2;
        gSeg.sz = Math.max(thickness * 2.2, Math.abs(dz) + thickness * 2.2);
        gSeg.visible = true;
      }
      idx++;

      curX = targetX;
      curY = nextY;
      curZ = targetZ;
    }

    for (let i = idx; i < count; i++) {
      segs[i].visible = false;
      if (glowSegs) glowSegs[i].visible = false;
    }
  }

  spawnIconParticles(wx, wy, wz = 0, kind = 'enchant', count = 6, opts = {}) {
    const tex = kind === 'heal'
      ? this._texHeal
      : kind === 'flame'
        ? this._texFlame
        : kind === 'dragon'
          ? this._texDragonBreath
          : this._spellTextures[kind] || this._texEnchant;
    const tint = opts.colorHex ?? (kind === 'enchant' ? 0x38bdf8 : 0xffffff);
    const spread = opts.spread ?? 2.2;
    const baseScale = opts.scale ?? 0.72;

    const scaledCount = Math.max(1, Math.round(count * (this.qualityScale ?? 1.0)));
    for (let i = 0; i < scaledCount; i++) {
      const slot = this.iconSprites.find((s) => !s.active) || this.iconSprites[0];
      slot.active = true;
      slot.age = 0;
      slot.duration = (opts.duration ?? 0.95) * (0.75 + Math.random() * 0.5);
      slot.x = wx + (Math.random() - 0.5) * spread;
      slot.y = wy + Math.random() * 0.8;
      slot.z = wz + (Math.random() - 0.5) * spread * 0.65;
      slot.vx = (Math.random() - 0.5) * (opts.vxSpread ?? 1.4);
      slot.vy = (opts.vyBase ?? 2.6) + Math.random() * 1.8;
      slot.vz = (Math.random() - 0.5) * (opts.vxSpread ?? 1.0);
      slot.baseScale = baseScale * (0.8 + Math.random() * 0.45);
      slot.phase = Math.random() * Math.PI * 2;
      if (slot.mat.map !== tex) {
        slot.mat.map = tex;
        slot.mat.needsUpdate = true;
      }
      slot.mat.color.setHex(tint);
      slot.mat.opacity = 1;
      slot.sprite.position.set(slot.x, slot.y, slot.z);
      slot.sprite.scale.setScalar(slot.baseScale);
      slot.sprite.visible = true;
    }
  }

  spawnCrater(wx, wy, wz = 0, radius = 3.2, isDragon = false) {
    const slot = this.craters.find((c) => !c.active) || this.craters[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = 14.0;
    slot.x = wx;
    slot.y = wy;
    slot.z = wz;

    const size = Math.max(2.2, Math.min(7.5, radius * 1.35));
    slot.decal.position.set(wx, wy + 0.08, wz);
    slot.decal.scale.set(size, size * 0.72, 1);
    slot.decal.visible = true;
    slot.decalMat.color.setHex(isDragon ? 0x581c87 : 0xffffff);
    slot.decalMat.opacity = 0.9;

    const rubblePalette = isDragon
      ? [0x2e1065, 0x581c87, 0x1e1b4b, 0x3b0764]
      : [0x57534e, 0x44403c, 0x292524, 0x6b6b6b];
    for (let r = 0; r < slot.rubble.length; r++) {
      const ang = (r / slot.rubble.length) * Math.PI * 2 + Math.random() * 0.7;
      const dist = size * (0.28 + Math.random() * 0.22);
      const sx = 0.28 + Math.random() * 0.28;
      const sy = 0.18 + Math.random() * 0.22;
      const sz = 0.28 + Math.random() * 0.28;
      const rb = slot.rubble[r];
      rb.dx = Math.cos(ang) * dist;
      rb.dy = sy * 0.5;
      rb.dz = Math.sin(ang) * dist * 0.7;
      rb.sx = sx;
      rb.sy = sy;
      rb.sz = sz;
      rb.ry = Math.floor(Math.random() * 4) * (Math.PI * 0.5);
      rb.color = rubblePalette[r % rubblePalette.length];
    }
  }

  spawnSoulWisp(wx, wy, wz = 0, side = 0, opts = {}) {
    let slot = this.souls.find((s) => !s.active);
    if (!slot) {
      slot = this.souls[0];
      let oldestRatio = -1;
      for (let i = 0; i < this.souls.length; i++) {
        const s = this.souls[i];
        const ratio = s.duration > 0 ? s.age / s.duration : 1;
        if (ratio > oldestRatio) {
          oldestRatio = ratio;
          slot = s;
        }
      }
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = 2.25;
    slot.baseX = wx;
    slot.baseY = wy;
    slot.baseZ = wz;
    slot.baseScale = opts.isTroll
      ? 1.65
      : opts.role === Role.Cavalry || opts.role === Role.DragonRider
        ? 1.15
        : 1.0;
    slot.phase = Math.random() * Math.PI * 2;
    slot.bodyColor = side === 0 ? 0xe0f7ff : 0xffe8ee;
    slot.innerColor = side === 0 ? 0x38bdf8 : 0xfb7185;
    this.spawnBurst(wx, Math.max(0.5, wy - 0.3), wz, side === 0 ? 0xbae6fd : 0xfecdd3, 6, 4.2);
  }

  spawnExplosionParticles(wx, wy, wz = 0, radius = 3.8, colorHex = 0xf97316, opts = {}) {
    const scale = Math.max(0.75, Math.min(2.2, radius / 3.2));
    const density = this.qualityScale;
    const isElectric = !!opts.isElectric;
    const isBoulder = !!opts.isBoulder;
    const isDragon = !!opts.isDragon;

    // Pixel spark / flame / End-breath cubes
    const sparkCount = Math.round(22 * scale * density);
    for (let i = 0; i < sparkCount; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const angle = Math.random() * Math.PI * 2;
      const elev = Math.random() * Math.PI * 0.65;
      const speed = (9 + Math.random() * 14) * Math.sqrt(scale);
      const life = 0.35 + Math.random() * 0.5;
      this.sparks.push({
        x: wx,
        y: wy + 0.25,
        z: wz,
        vx: Math.cos(angle) * Math.cos(elev) * speed,
        vy: Math.sin(elev) * speed + 3.5,
        vz: Math.sin(angle) * Math.cos(elev) * speed * 0.65,
        life,
        maxLife: life,
        size: 0.75 + Math.random() * 0.75,
        stretch: 1.35 + Math.random() * 0.85,
        gravity: isDragon ? 7 : 22,
        drag: 1.8,
        colorStart: isDragon ? 0xf5d0fe : isElectric ? 0xe0f2fe : 0xfffbeb,
        colorMid: isDragon ? 0xd946ef : isElectric ? 0x38bdf8 : 0xfde047,
        colorEnd: isDragon ? 0x7e22ce : isElectric ? colorHex : 0xdc2626,
      });
    }

    // Rising pixelated flame / End-purple Dragon's Breath voxel cubes
    const emberCount = Math.round((isDragon ? 20 : 12) * scale * density);
    for (let i = 0; i < emberCount; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 4.8;
      const life = 0.75 + Math.random() * 0.7;
      this.sparks.push({
        x: wx + (Math.random() - 0.5) * radius * 0.45,
        y: wy + 0.35 + Math.random() * 0.4,
        z: wz + (Math.random() - 0.5) * radius * 0.3,
        vx: Math.cos(angle) * speed,
        vy: 2.8 + Math.random() * 5.2,
        vz: Math.sin(angle) * speed * 0.6,
        life,
        maxLife: life,
        size: 0.65 + Math.random() * 0.55,
        stretch: 1.0,
        gravity: isDragon ? 1.5 : 3.2,
        drag: 1.2,
        colorStart: isDragon ? 0xf0abfc : isElectric ? 0xe0f2fe : 0xfef08a,
        colorMid: isDragon ? 0xd946ef : colorHex,
        colorEnd: isDragon ? 0x581c87 : isElectric ? 0x38bdf8 : 0x991b1b,
      });
    }

    // Layered Minecraft TNT explosion smoke & fire cubes (white -> light gray -> dark gray)
    const smokeCount = Math.round(12 * scale * density);
    for (let i = 0; i < smokeCount; i++) {
      if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
      const life = 0.8 + Math.random() * 0.75;
      const isFireCube = !isElectric && !isDragon && i % 3 === 0;
      this.smokePuffs.push({
        x: wx + (Math.random() - 0.5) * radius * 0.6,
        y: wy + 0.35 + Math.random() * 0.6,
        z: wz + (Math.random() - 0.5) * radius * 0.45,
        vx: (Math.random() - 0.5) * 4.5 * scale,
        vy: 2.6 + Math.random() * 5.2 * scale,
        vz: (Math.random() - 0.5) * 3.2 * scale,
        life,
        maxLife: life,
        startSize: (0.6 + Math.random() * 0.55) * scale,
        endSize: (1.25 + Math.random() * 0.95) * scale,
        colorStart: isDragon
          ? 0xd946ef
          : isElectric
            ? 0xe0f2fe
            : isFireCube
              ? 0xfde047
              : 0xf8fafc,
        colorEnd: isDragon
          ? 0x4c1d95
          : isElectric
            ? 0x38bdf8
            : isFireCube
              ? 0xf97316
              : 0x3f3f46,
        rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
        spin: (Math.random() - 0.5) * 2.2,
      });
    }

    // Flying Minecraft debris voxel blocks (dirt, cobblestone, oak wood, stone)
    const debrisPalette = isDragon
      ? [0x2e1065, 0x581c87, 0x3f3f46, 0xa855f7]
      : [0x866043, 0x6b6b6b, 0x7d7d7d, 0x6b5130];
    const debrisCount = Math.round((isBoulder ? 20 : 12) * scale * density);
    for (let i = 0; i < debrisCount; i++) {
      if (this.localParticles.length >= 480) this.localParticles.shift();
      const angle = Math.random() * Math.PI * 2;
      const horiz = (2.8 + Math.random() * 7.8) * Math.sqrt(scale);
      const life = 0.55 + Math.random() * 0.6;
      this.localParticles.push({
        x: wx + (Math.random() - 0.5) * 0.65,
        y: wy + 0.3,
        z: wz + (Math.random() - 0.5) * 0.65,
        vx: Math.cos(angle) * horiz,
        vy: 6.5 + Math.random() * 11 * Math.sqrt(scale),
        vz: Math.sin(angle) * horiz * 0.7,
        life,
        maxLife: life,
        color: debrisPalette[i % debrisPalette.length],
        size: 0.7 + Math.random() * 0.75,
      });
    }

    if (isDragon) {
      this.spawnIconParticles(wx, wy + 0.6, wz, 'dragon', Math.round(6 * scale), {
        spread: radius * 0.9,
        scale: 0.85,
        vyBase: 2.2,
      });
    } else if (!isElectric) {
      this.spawnIconParticles(wx, wy + 0.5, wz, 'flame', Math.round(4 * scale), {
        spread: radius * 0.7,
        scale: 0.75,
        vyBase: 2.6,
      });
    }
  }

  spawnExplosion(wx, wy, wz = 0, radius = 3.8, colorHex = 0xf97316, opts = {}) {
    const slot = this.blasts.find((b) => !b.active) || this.blasts[0];
    const isElectric = !!opts.isElectric;
    const isDragon = !!opts.isDragon;
    const mainColor = isDragon ? 0xd946ef : colorHex;

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.68 + Math.min(0.28, radius * 0.04);
    slot.maxRadius = radius;
    slot.baseColor = mainColor;
    slot.isElectric = isElectric;
    slot.isDragon = isDragon;
    slot.x = wx;
    slot.y = wy;
    slot.z = wz;

    slot.colFlash = isDragon ? 0xf5d0fe : isElectric ? 0xe0f2fe : 0xffffff;
    slot.colCore = isDragon ? 0xd946ef : isElectric ? 0x7dd3fc : 0xfde047;
    slot.colOuter = isDragon ? 0xa855f7 : isElectric ? 0x38bdf8 : mainColor;
    slot.colPlume = isDragon ? 0x581c87 : isElectric ? 0x94a3b8 : 0x52525b;
    slot.colRing = isDragon ? 0xf0abfc : isElectric ? 0xe0f2fe : 0xfef08a;
    slot.colRing2 = isDragon ? 0xa855f7 : mainColor;

    const lightCap = this._syncBlastLightCap();
    if (lightCap > 0) {
      let lSlot = this.blastLights[0];
      for (let i = 0; i < lightCap; i++) {
        if (!this.blastLights[i].active) {
          lSlot = this.blastLights[i];
          break;
        }
      }
      lSlot.active = true;
      lSlot.age = 0;
      lSlot.duration = 0.32;
      lSlot.peakIntensity = Math.min(55, 20 + radius * 6);
      lSlot.light.color.setHex(mainColor);
      lSlot.light.position.set(wx, wy + 1.5, wz);
      lSlot.light.intensity = lSlot.peakIntensity;
    }

    this.spawnExplosionParticles(wx, wy, wz, radius, mainColor, opts);
  }

  spawnWardRing(wx, wy, wz = 0, colorHex = 0x38bdf8, radius = 3.6, opts = {}) {
    const slot = this.wardRings.find((r) => !r.active) || this.wardRings[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = opts.duration ?? 0.72;
    slot.maxRadius = radius;
    slot.spin = opts.spin ?? 0;
    slot.x = wx;
    slot.y = wy;
    slot.z = wz;
    slot.startAngle = opts.angle ?? 0;
    slot.vertical = !!opts.vertical;
    slot.color = colorHex;
  }

  _spawnSparks(wx, wy, wz, colors, opts = {}) {
    const count = Math.max(1, Math.round((opts.count ?? 8) * this.qualityScale));
    const heading = opts.direction === undefined ? 0 : opts.direction >= 0 ? 0 : Math.PI;
    const spread = opts.spread ?? (opts.direction === undefined ? Math.PI * 2 : Math.PI * 0.9);
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const angle = heading + (Math.random() - 0.5) * spread;
      const speed = (opts.speed ?? 8) * (0.6 + Math.random() * 0.65);
      const life = (opts.life ?? 0.38) * (0.8 + Math.random() * 0.4);
      this.sparks.push({
        x: wx + (Math.random() - 0.5) * 0.24,
        y: wy + (Math.random() - 0.5) * 0.24,
        z: wz + (Math.random() - 0.5) * 0.24,
        vx: Math.cos(angle) * speed,
        vy: (opts.lift ?? 4.5) * (0.7 + Math.random() * 0.6),
        vz: Math.sin(angle) * speed * 0.75,
        life,
        maxLife: life,
        size: (opts.size ?? 0.8) * (0.7 + Math.random() * 0.6),
        stretch: (opts.stretch ?? 2.1) * (0.85 + Math.random() * 0.3),
        gravity: opts.gravity ?? 17,
        drag: opts.drag ?? 2.1,
        colorStart: colors[0],
        colorMid: colors[1],
        colorEnd: colors[2],
      });
    }
  }

  _spawnChargeDust(wx, wy, wz, direction, charging) {
    const count = Math.max(1, Math.round((charging ? 5 : 3) * this.qualityScale));
    for (let i = 0; i < count; i++) {
      if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
      const life = 0.4 + Math.random() * 0.28;
      this.smokePuffs.push({
        x: wx - direction * (0.6 + Math.random() * 0.8),
        y: wy + 0.12,
        z: wz + (Math.random() - 0.5) * 1.1,
        vx: -direction * (charging ? 4.5 : 2) * (0.8 + Math.random() * 0.4),
        vy: 0.8 + Math.random() * 1.8,
        vz: (Math.random() - 0.5) * 2.2,
        life,
        maxLife: life,
        startSize: 0.22 + Math.random() * 0.2,
        endSize: 0.75 + Math.random() * 0.38,
        colorStart: 0xc4a484,
        colorEnd: 0x78716c,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 1.4,
      });
    }
  }

  _spawnMagicImpact(wx, wy, wz, element, side, terrain = false) {
    const visual = MAGE_VISUALS[element] || MAGE_VISUALS[MagicElement.Fire];
    const colors = visual.colors;
    switch (element) {
      case MagicElement.Fire:
        this._spawnSparks(wx, wy, wz, colors, { count: 15, speed: 6, lift: 8, stretch: 2.2, gravity: -1.2, life: 0.66, size: 1.35 });
        this.spawnWardRing(wx, wy, wz, colors[1], 3.4, { duration: 0.46 });
        break;
      case MagicElement.Ice:
        this._spawnSparks(wx, wy, wz, colors, { count: 14, speed: 5.8, lift: 6.2, stretch: 3.8, life: 0.58, size: 1.22 });
        this.spawnWardRing(wx, wy + 0.15, wz, colors[1], 3.2, { duration: 0.6, angle: Math.PI / 4 });
        break;
      case MagicElement.Poison:
        this._spawnSparks(wx, wy, wz, colors, { count: 13, speed: 2.5, lift: 2.4, gravity: -1.4, life: 1.0, size: 1.45 });
        this.spawnWardRing(wx, wy - 0.45, wz, colors[1], 3.0, { duration: 0.9, angle: Math.PI / 4, spin: 0.75 });
        break;
      case MagicElement.Earth:
        this.spawnWardRing(wx, wy - 0.35, wz, colors[0], 4.2, { duration: 0.54 });
        this._spawnSparks(wx, wy, wz, colors, { count: 16, speed: 6, lift: 6.5, gravity: 17, size: 1.8, life: 0.64 });
        break;
      case MagicElement.Wind:
        this._spawnSparks(wx, wy, wz, colors, { count: 15, direction: side === 1 ? -1 : 1, spread: 0.85, speed: 13, lift: 1.4, stretch: 5.5, gravity: 1.5, life: 0.48 });
        this.spawnWardRing(wx, wy + 0.15, wz, colors[1], terrain ? 5.5 : 3.7, { duration: 0.58, vertical: !terrain, spin: 3.2 });
        break;
      case MagicElement.Thunder:
        if (terrain) {
          this.spawnThunderbolt(wx, wy, wz, colors[1], true);
          return;
        }
        this._spawnSparks(wx, wy, wz, colors, { count: 10, speed: 6, lift: 5, stretch: 3.8, life: 0.32 });
        this.spawnWardRing(wx, wy + 0.2, wz, colors[1], 3.0, { duration: 0.4, vertical: true, angle: Math.PI / 4 });
        break;
    }
    this.spawnIconParticles(wx, wy + 0.3, wz, visual.icon, 4, { spread: 1.5, scale: 0.95, vyBase: 1.6, duration: 0.85 });
  }

  spawnBurst(wx, wy, wz = 0, colorHex = 0xfbbf24, count = 10, speed = 8) {
    const scaledCount = Math.max(1, Math.round(count * (this.qualityScale ?? 1.0)));
    for (let i = 0; i < scaledCount; i++) {
      if (this.localParticles.length >= 480) this.localParticles.shift();
      const angle = Math.random() * Math.PI * 2;
      const elev = Math.random() * Math.PI * 0.75;
      const v = speed * (0.45 + Math.random() * 0.7);
      this.localParticles.push({
        x: wx,
        y: wy,
        z: wz,
        vx: Math.cos(angle) * Math.cos(elev) * v,
        vy: Math.sin(elev) * v + 2.5,
        vz: Math.sin(angle) * Math.cos(elev) * v * 0.6,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: colorHex,
        size: 0.55 + Math.random() * 0.55,
      });
    }
  }

  spawnThunderbolt(wx, wy = 0, wz = 0, colorHex = 0x38bdf8, compact = false) {
    const slot = this.thunderPool.find((t) => t.life <= 0) || this.thunderPool[0];
    slot.x = wx;
    slot.z = wz;
    slot.life = slot.maxLife;
    slot.strikeY = wy;
    slot.coreColor = 0xe0f2fe;
    slot.glowColor = colorHex;
    slot.flashColor = 0xe0f2fe;

    this._populateRightAngleBolt(
      slot.coreSegs,
      0,
      compact ? wy + 13 : 58,
      0,
      0,
      wy,
      0,
      compact ? 2.8 : 5.0,
      compact ? 1.6 : 2.4,
      0.34,
      slot.glowSegs
    );

    if (!compact) this.spawnExplosion(wx, wy + 0.6, wz, 5.2, colorHex, { isElectric: true });
    this.spawnWardRing(wx, wy + 0.35, wz, colorHex, compact ? 3.2 : 6.2);
    this.spawnIconParticles(wx, wy + 1.2, wz, 'enchant', 6, {
      colorHex: 0xe0f2fe,
      spread: 3.2,
      scale: 0.85,
    });
  }

  _spawnCastleCollapseWave(wx, groundY, wz, side = 0, scale = 1.0) {
    const teamWool = side === 0 ? 0x2b6cb0 : 0xc53030;
    const masonryPalette = [0x7a7a7a, 0x5c5c5c, 0x3f3f3f, 0xa88450, 0x6b6b6b, teamWool];
    const debrisCount = Math.round(22 * scale);

    for (let i = 0; i < debrisCount; i++) {
      if (this.localParticles.length >= 480) this.localParticles.shift();
      const angle = Math.random() * Math.PI * 2;
      const horiz = (2.2 + Math.random() * 8.5) * Math.sqrt(scale);
      const life = 0.85 + Math.random() * 0.75;
      this.localParticles.push({
        x: wx + (Math.random() - 0.5) * 6.0,
        y: groundY + 1.0 + Math.random() * 5.2,
        z: wz + (Math.random() - 0.5) * 4.8,
        vx: Math.cos(angle) * horiz,
        vy: (6.5 + Math.random() * 11.5) * Math.sqrt(scale),
        vz: Math.sin(angle) * horiz * 0.85,
        life,
        maxLife: life,
        color: masonryPalette[i % masonryPalette.length],
        size: 0.85 + Math.random() * 0.95,
      });
    }

    // Thick rising Minecraft voxel dust & smoke clouds
    const smokeCount = Math.round(12 * scale);
    for (let i = 0; i < smokeCount; i++) {
      if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
      const life = 1.05 + Math.random() * 0.85;
      const isDust = i % 3 !== 0;
      this.smokePuffs.push({
        x: wx + (Math.random() - 0.5) * 6.2,
        y: groundY + 0.8 + Math.random() * 3.8,
        z: wz + (Math.random() - 0.5) * 4.4,
        vx: (Math.random() - 0.5) * 3.6 * scale,
        vy: 2.4 + Math.random() * 4.8 * scale,
        vz: (Math.random() - 0.5) * 2.8 * scale,
        life,
        maxLife: life,
        startSize: (0.85 + Math.random() * 0.65) * scale,
        endSize: (2.1 + Math.random() * 1.4) * scale,
        colorStart: isDust ? 0xe5e7eb : 0x71717a,
        colorEnd: isDust ? 0x52525b : 0x27272a,
        rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
        spin: (Math.random() - 0.5) * 1.8,
      });
    }

    // Expanding square voxel shockwave frames
    this.spawnWardRing(wx, groundY + 0.35, wz, 0xd4d4d8, 6.8 * scale);
    if (scale >= 0.9) {
      this.spawnWardRing(wx, groundY + 0.65, wz, 0xf97316, 5.2 * scale);
    }
  }

  spawnCastleHit(wx, wy, wz = 0, payload = {}, groundY = null) {
    const side = payload.side ?? 0;
    const damage = Math.max(4, payload.damage ?? 12);
    const hp = payload.hp ?? 100;
    const destroyed = !!payload.destroyed || hp <= 0;
    const gY = groundY ?? Math.max(0.2, wy - 2.2);

    // Spray fragments outward from the front wall face toward the battlefield
    const outDir = side === 0 ? 1 : -1;
    const hitX = wx + outDir * 1.6;
    const hitY = Math.max(gY + 1.2, wy);
    const intensity = Math.max(0.75, Math.min(2.6, damage / 14));
    const teamWool = side === 0 ? 0x2b6cb0 : 0xc53030;
    const masonryPalette = [0x7a7a7a, 0x5c5c5c, 0x3f3f3f, 0xa88450, 0x7a7a7a, 0x5c5c5c, teamWool];

    // 1. Tumbling voxel masonry fragments bursting off the wall
    const fragCount = Math.round(12 * intensity);
    for (let i = 0; i < fragCount; i++) {
      if (this.localParticles.length >= 480) this.localParticles.shift();
      const life = 0.6 + Math.random() * 0.65;
      const spreadX = (Math.random() - 0.25) * 8.5 * Math.sqrt(intensity);
      const speedOut = (3.2 + Math.random() * 7.8) * Math.sqrt(intensity);
      this.localParticles.push({
        x: hitX + (Math.random() - 0.5) * 2.2,
        y: hitY + (Math.random() - 0.5) * 2.6,
        z: wz + (Math.random() - 0.5) * 3.4,
        vx: outDir * speedOut + spreadX * 0.45,
        vy: (4.8 + Math.random() * 8.8) * Math.sqrt(intensity),
        vz: (Math.random() - 0.5) * 9.5 * Math.sqrt(intensity),
        life,
        maxLife: life,
        color: masonryPalette[i % masonryPalette.length],
        size: 0.72 + Math.random() * 0.8,
      });
    }

    // 2. Crisp blocky gray/white masonry dust & smoke cubes
    const dustCount = Math.round(5 * intensity);
    for (let i = 0; i < dustCount; i++) {
      if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
      const life = 0.65 + Math.random() * 0.6;
      this.smokePuffs.push({
        x: hitX + (Math.random() - 0.5) * 2.6,
        y: hitY + (Math.random() - 0.4) * 2.2,
        z: wz + (Math.random() - 0.5) * 3.2,
        vx: outDir * (1.2 + Math.random() * 2.6),
        vy: 1.8 + Math.random() * 3.4,
        vz: (Math.random() - 0.5) * 2.4,
        life,
        maxLife: life,
        startSize: (0.48 + Math.random() * 0.4) * Math.sqrt(intensity),
        endSize: (1.25 + Math.random() * 0.85) * Math.sqrt(intensity),
        colorStart: i % 2 === 0 ? 0xf3f4f6 : 0xd4d4d8,
        colorEnd: 0x52525b,
        rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
        spin: (Math.random() - 0.5) * 2.0,
      });
    }

    // 3. Fast stone-chip impact sparks
    const chipCount = Math.round(6 * intensity);
    for (let i = 0; i < chipCount; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const life = 0.25 + Math.random() * 0.3;
      this.sparks.push({
        x: hitX + (Math.random() - 0.5) * 1.4,
        y: hitY + (Math.random() - 0.5) * 1.8,
        z: wz + (Math.random() - 0.5) * 2.2,
        vx: outDir * (6 + Math.random() * 10) + (Math.random() - 0.5) * 4,
        vy: 3.5 + Math.random() * 7.5,
        vz: (Math.random() - 0.5) * 8,
        life,
        maxLife: life,
        size: 0.65 + Math.random() * 0.45,
        stretch: 1.25,
        gravity: 22,
        drag: 1.6,
        colorStart: 0xfef08a,
        colorMid: 0xd4d4d8,
        colorEnd: 0x52525b,
      });
    }

    if (damage >= 20 && !destroyed) {
      this.spawnWardRing(hitX, gY + 0.4, wz, 0xd4d4d8, 3.6 + intensity * 0.9);
    }

    // 4. Dramatic staggered structural collapse wave on castle destruction
    if (destroyed) {
      this._spawnCastleCollapseWave(wx, gY, wz, side, 1.35);
      this.spawnCrater(wx, gY, wz, 5.2, false);
      const delays = [0.18, 0.42, 0.72, 1.05];
      const scales = [1.15, 0.95, 0.8, 0.65];
      for (let w = 0; w < delays.length; w++) {
        this._collapseWaves.push({
          delay: delays[w],
          wx: wx + (Math.random() - 0.5) * 2.4,
          groundY: gY,
          wz: wz + (Math.random() - 0.5) * 1.8,
          side,
          scale: scales[w],
        });
      }
    }
  }

  _syncRound(sim) {
    if (sim?.roundGeneration === undefined || this._roundGeneration === sim.roundGeneration) return;
    this._roundGeneration = sim.roundGeneration;
    this.combatNumbers.length = 0;
    this.localParticles.length = 0;
    this.sparks.length = 0;
    this.smokePuffs.length = 0;
    this._collapseWaves.length = 0;
    this.hurricaneTimer = 0;
    this._prevBlastTtls.fill(0);
    this._lastThunderFlash.fill(0);
    this._lastLightningTimer = 0;
    this._lastBreathEmission = 0;
    this._elementalAmbientTimer = 0;
    for (const blast of this.blasts) {
      blast.active = false;
    }
    this._blastCubeMesh.count = 0;
    this._blastBarMesh.count = 0;
    for (const light of this.blastLights) {
      light.active = false;
      light.light.intensity = 0;
    }
    for (const crater of this.craters) {
      crater.active = false;
      crater.decal.visible = false;
    }
    this._craterRubbleMesh.count = 0;
    for (const entry of this._dragonFireDecals) {
      entry.decal.visible = false;
    }
    this._dragonFireMesh.count = 0;
    this._dragonFireAmbientAccum = 0;
    this._swoopWaves.length = 0;
    this._swoopCubeMesh.count = 0;
    this._swoopTrailAccum = 0;
    this._swoopVictimCursor = 0;
    this._slayerBurst = null;
    this._slayerOrbs.length = 0;
    this._slayerAuraMesh.count = 0;
    this._slayerAmbientAccum = 0;
    this._slayerUnitCursor = 0;
    for (const ward of this.wardRings) {
      ward.active = false;
    }
    this._wardBarMesh.count = 0;
    for (const icon of this.iconSprites) {
      icon.active = false;
      icon.sprite.visible = false;
    }
    for (const soul of this.souls) {
      soul.active = false;
    }
    for (const b of this.mageBeamPool) {
      b.active = false;
      b.g.visible = false;
    }
    this.mageTrailLines.geometry.setDrawRange(0, 0);
    this._soulCubeMesh.count = 0;
    this._soulBarMesh.count = 0;
    this._soulBeamMesh.count = 0;
    for (const thunder of this.thunderPool) {
      thunder.life = 0;
    }
    this._thunderCubeMesh.count = 0;
  }

  _eventUnit(sim, payload, roles = null, includeDead = false) {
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

  handleEvent(type, payload = {}, sim = null) {
    this._syncRound(sim);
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
    const eventUnit = anchorActor && payload.laneOffset === undefined ? this._eventUnit(sim, payload, actorRoles, type === 'unit_die') : null;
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
      const capacity = this.qualityScale < 0.3 ? 10 : this.qualityScale < 0.8 ? 20 : 36;
      const y = Number.isFinite(payload.y) ? payload.y : 282 - wy / 0.2;
      const laneOffset = payload.laneOffset ?? 0;
      // Combine rapid strikes at the same spot, keeping the battlefield readable at high speed.
      let entry = this.combatNumbers.find((number) => number.kind === kind && number.timer > 0.62 &&
        Math.abs(number.x - payload.x) < 2 && Math.abs(number.y - y) < 3 && Math.abs(number.laneOffset - laneOffset) < 1);
      if (entry) {
        entry.amount += amount;
        entry.timer = 0.85;
      } else {
        if (this.combatNumbers.length >= capacity) this.combatNumbers.shift();
        entry = { active: true, x: payload.x, y, laneOffset, amount, kind, timer: 0.85, color, combat: true };
        this.combatNumbers.push(entry);
      }
      entry.text = kind === 'heal' ? `+${entry.amount}` : kind === 'shield' ? `[${entry.amount}]` :
        kind === 'critical' ? `-${entry.amount}!` : `-${entry.amount}`;
      return;
    }

    if (type === 'castle_hit') {
      this.spawnCastleHit(wx, wy, wz, payload, getGroundY(wx, wz));
    } else if (type === 'hit' || type === 'headshot') {
      const critical = type === 'headshot';
      const colors = critical ? SPARK_COLORS.critical : payload.magic ? SPARK_COLORS.arcane : SPARK_COLORS.metal;
      this._spawnSparks(wx, wy, wz, colors, {
        count: critical ? 13 : payload.arrow ? 6 : 8,
        speed: critical ? 10 : 7.2,
        lift: critical ? 6.2 : 3.5,
        stretch: payload.arrow ? 3.1 : 2.4,
        life: critical ? 0.46 : 0.3,
      });
      if (critical) {
        this.spawnIconParticles(wx, wy + 0.3, wz, 'enchant', 2, { colorHex: colors[1], spread: 0.75, scale: 0.82, duration: 0.4 });
        this.spawnWardRing(wx, wy, wz, colors[1], 1.4, { duration: 0.28, vertical: true });
      }
    } else if (type === 'arrow_release' && Number.isFinite(payload.x)) {
      const visual = MAGE_VISUALS[ARROW_MAGIC_ELEMENT[payload.kind]];
      this._spawnSparks(wx, wy, wz, visual?.colors ?? SPARK_COLORS.metal, {
        count: visual ? 7 : 4, direction: payload.side === 1 ? -1 : 1, speed: 5.5,
        spread: 1.3, lift: 2.8, gravity: 9, life: 0.3, size: visual ? 1.1 : 0.62,
      });
    } else if (type === 'arrow_draw' && Number.isFinite(payload.x)) {
      this.spawnIconParticles(wx, wy + 0.05, wz, 'enchant', 1, { colorHex: 0xfef3c7, spread: 0.15, scale: 0.42, vyBase: 0.5, duration: 0.38 });
    } else if (type === 'catapult_fire' && Number.isFinite(payload.x)) {
      const direction = payload.side === 1 ? -1 : 1;
      this._spawnSparks(wx, wy, wz, SPARK_COLORS.earth, { count: 8, direction, speed: 7, lift: 6, stretch: 1.2, life: 0.38 });
      this._spawnChargeDust(wx - direction * 0.8, getGroundY(wx, wz), wz, direction, true);
      this.spawnWardRing(wx - direction * 0.65, getGroundY(wx, wz) + 0.1, wz, 0xb6a38f, 1.9, { duration: 0.32 });
    } else if (type === 'hoofbeat' && Number.isFinite(payload.x)) {
      const direction = payload.facing ?? Math.sign(eventUnit?.vx || (payload.side === 1 ? -1 : 1));
      const groundY = getGroundY(wx, wz);
      this._spawnChargeDust(wx, groundY, wz, direction, payload.charging);
      if (payload.charging) {
        this._spawnSparks(wx - direction * 0.55, groundY + 0.2, wz, SPARK_COLORS.earth,
          { count: 4, direction: -direction, speed: 5, lift: 1.4, life: 0.3, stretch: 2.5 });
      }
    } else if (type === 'charge_shout') {
      const direction = Math.sign(eventUnit?.vx || (payload.side === 1 ? -1 : 1));
      const groundY = getGroundY(wx, wz);
      this._spawnChargeDust(wx, groundY, wz, direction, true);
      this._spawnSparks(wx, groundY + 0.6, wz, SPARK_COLORS.wind, { count: payload.mass ? 9 : 5, direction: -direction, spread: 1.25, speed: 8.5, lift: 1.2, stretch: 3.6, life: 0.45, gravity: 1 });
      this.spawnWardRing(wx, groundY + 0.14, wz, payload.side === 1 ? 0xfda4af : 0x93c5fd, payload.mass ? 5 : 1.8, { duration: 0.46 });
    } else if (type === 'heal') {
      this.spawnWardRing(wx, wy + 0.4, wz, 0x4ade80, 4.2);
      this.spawnBurst(wx, wy + 1.5, wz, 0x86efac, 8, 6);
      this.spawnIconParticles(wx, wy + 1.4, wz, 'heal', 5, { spread: 2.4, scale: 0.72 });
    } else if (type === 'shield_block') {
      const direction = payload.facing ?? eventUnit?.facing ?? (eventUnit?.leftSide === false ? -1 : 1);
      const hitX = wx + direction * 0.45;
      const strong = payload.ironWall || payload.brace;
      this.spawnWardRing(hitX, wy + 0.2, wz, strong ? 0xfef08a : 0xbae6fd, strong ? 2.1 : 1.3, { vertical: true, duration: 0.38, angle: Math.PI / 4 });
      this._spawnSparks(hitX, wy + 0.2, wz, strong ? SPARK_COLORS.critical : SPARK_COLORS.shield, { count: strong ? 12 : 7, direction, speed: strong ? 9 : 7, spread: 2.5, stretch: 3, life: 0.37 });
      this.spawnIconParticles(hitX, wy + 0.14, wz, 'enchant', 1, { colorHex: strong ? 0xfef3c7 : 0xe0f2fe, spread: 0.1, scale: 0.62, vyBase: 0, duration: 0.24 });
    } else if (type === 'unit_die') {
      this.spawnBurst(wx, wy + 0.6, wz, 0xd6d3d1, 8, 5);
    } else if (type === 'crater') {
      const r = Math.max(2.6, (payload.radius ?? 24) * 0.18);
      this.spawnCrater(wx, getGroundY(wx, wz), wz, r, false);
    } else if (type === 'earthquake') {
      if (payload.phase === 'start' || payload.phase === 'wave') {
        const count = payload.phase === 'start' ? 6 : 3;
        for (let i = 0; i < count; i++) {
          const ex = (Math.random() - 0.5) * 84;
          const ez = (Math.random() - 0.5) * 14;
          const gy = getGroundY(ex, ez);
          if (payload.phase === 'start') {
            this.spawnExplosion(ex, gy + 0.35, ez, 3.2, 0x92703c, {});
          } else {
            this.spawnBurst(ex, gy + 0.3, ez, i % 2 === 0 ? 0x92703c : 0xa17c52, 9, 5.5);
          }
        }
      }
    } else if (type === 'dragon_slayer') {
      // 屠龙觉醒：陨落紫金超新星 + 圣光柱 + 龙魂飞球灌注城堡与全军
      const groundY = getGroundY(wx, wz);
      this.spawnWardRing(wx, wy, wz, 0xfbbf24, 11.5, { duration: 0.95, angle: Math.PI / 4, spin: 1.1 });
      this.spawnWardRing(wx, wy + 0.3, wz, 0xe879f9, 9.5, { duration: 0.85, spin: -1.3 });
      this.spawnWardRing(wx, wy, wz, 0xfef08a, 7.5, { duration: 0.72, vertical: true });
      this._spawnSparks(wx, wy, wz, SPARK_COLORS.critical, { count: 36, speed: 12, lift: 7, life: 0.95, gravity: 2.2 });
      this._spawnSparks(wx, wy, wz, SPARK_COLORS.dragon, { count: 22, speed: 9.5, lift: 5.5, life: 0.88, gravity: 2.0 });
      this.spawnIconParticles(wx, wy + 0.6, wz, 'enchant', 8, { colorHex: 0xfef08a, spread: 4.5, scale: 0.95, vyBase: 2.6, duration: 1.1 });
      this.spawnIconParticles(wx, wy + 0.4, wz, 'dragon', 6, { spread: 4.0, scale: 1.0, vyBase: 2.0, duration: 1.0 });

      const lightSlot = this.blastLights.find((l) => !l.active) || this.blastLights[0];
      if (lightSlot) {
        lightSlot.active = true;
        lightSlot.age = 0;
        lightSlot.duration = 0.65;
        lightSlot.peakIntensity = 55;
        lightSlot.light.color.setHex(0xfde047);
        lightSlot.light.position.set(wx, wy + 2.0, wz);
        lightSlot.light.intensity = 55;
      }

      this._slayerBurst = { x: wx, y: wy, z: wz, groundY, age: 0, duration: 1.6 };

      const side = payload.side;
      const castleX = payload.castleX ?? (side === 0 ? 30 : 370);
      const castleWx = gameToWorldX(castleX);
      const castleGroundY = getGroundY(castleWx, 0);
      this._slayerOrbs.push({
        sx: wx, sy: wy, sz: wz,
        tx: castleWx, ty: castleGroundY + 18.5, tz: 0,
        arc: 10.5,
        age: 0,
        duration: 0.85,
        isCastle: true,
        trailAccum: 0,
      });

      const targets = Array.isArray(payload.targets) ? payload.targets : [];
      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        if (!tgt || !Number.isFinite(tgt.x)) continue;
        const tx = gameToWorldX(tgt.x);
        const tz = laneToWorldZ(tgt.laneOffset ?? 0);
        const ty = Number.isFinite(tgt.y) ? gameToWorldY(tgt.y) + 1.2 : getGroundY(tx, tz) + 1.2;
        this._slayerOrbs.push({
          sx: wx, sy: wy, sz: wz,
          tx, ty, tz,
          arc: 6.5 + (i % 3) * 2.2,
          age: 0,
          duration: 0.52 + i * 0.038,
          isCastle: false,
          trailAccum: 0,
        });
      }
    } else if (type === 'dragon_swoop') {
      const groundY = getGroundY(wx, wz);
      const rx = (payload.radius ?? 72) * (FIELD_COLUMNS / GAME_WIDTH);
      const rz = laneToWorldZ(payload.laneRadius ?? 24);
      if (this._swoopWaves.length >= 3) this._swoopWaves.shift();
      this._swoopWaves.push({ x: wx, z: wz, rx, rz, dir: payload.dir ?? 1, age: 0, duration: 1.45 });

      this.spawnWardRing(wx, groundY + 0.16, wz, 0xe879f9, rx * 0.78, { duration: 0.72, angle: Math.PI / 4, spin: 1.1 });
      this._spawnSparks(wx, groundY + 0.4, wz, SPARK_COLORS.dragon, { count: 30, speed: 10.5, lift: 6.2, life: 0.85, gravity: 2.8 });
      this.spawnIconParticles(wx, groundY + 0.4, wz, 'dragon', 8, { spread: rx * 0.45, scale: 1.0, vyBase: 2.1, duration: 1.05 });
      this.spawnCrater(wx, groundY, wz, 6.2, true);

      const lightSlot = this.blastLights.find((l) => !l.active) || this.blastLights[0];
      if (lightSlot) {
        lightSlot.active = true;
        lightSlot.age = 0;
        lightSlot.duration = 0.45;
        lightSlot.peakIntensity = 46;
        lightSlot.light.color.setHex(0xe879f9);
        lightSlot.light.position.set(wx, groundY + 3.0, wz);
        lightSlot.light.intensity = 46;
      }

      const debrisPalette = [0x6b5130, 0x57534e, 0x7e22ce, 0xa855f7];
      for (let i = 0; i < 28; i++) {
        if (this.localParticles.length >= 480) this.localParticles.shift();
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * 0.85;
        const px = wx + Math.cos(ang) * rx * dist;
        const pz = wz + Math.sin(ang) * rz * dist;
        const py = getGroundY(px, pz);
        const horiz = 3.0 + Math.random() * 6.5;
        const life = 0.65 + Math.random() * 0.65;
        this.localParticles.push({
          x: px, y: py + 0.2, z: pz,
          vx: Math.cos(ang) * horiz,
          vy: 7.5 + Math.random() * 10.5,
          vz: Math.sin(ang) * horiz * 0.65,
          life, maxLife: life,
          color: debrisPalette[i % debrisPalette.length],
          size: 0.65 + Math.random() * 0.65,
        });
      }

      for (let k = 0; k < 12; k++) {
        if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
        const ang = (k / 12) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 0.25 + Math.random() * 0.65;
        const px = wx + Math.cos(ang) * rx * dist;
        const pz = wz + Math.sin(ang) * rz * dist;
        const py = getGroundY(px, pz);
        const life = 0.95 + Math.random() * 0.55;
        this.smokePuffs.push({
          x: px, y: py + 0.35, z: pz,
          vx: Math.cos(ang) * (2.5 + Math.random() * 2.5),
          vy: 2.8 + Math.random() * 3.4,
          vz: Math.sin(ang) * (1.8 + Math.random() * 1.8),
          life, maxLife: life,
          startSize: 0.6 + Math.random() * 0.45,
          endSize: 1.45 + Math.random() * 0.85,
          colorStart: k % 3 === 0 ? 0xd8b4fe : 0xd6c7b2,
          colorEnd: k % 3 === 0 ? 0x581c87 : 0x78716c,
          rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
          spin: (Math.random() - 0.5) * 2.2,
        });
      }
    } else if (type === 'dragon_fire') {
      if (payload.boss) {
        // Boss breath stream is now rendered directly anchored to the dragon mouth in models3d.js.
      } else if (payload.air) {
        this._spawnSparks(wx, wy, wz, SPARK_COLORS.dragon, { count: 12, speed: 6.8, lift: 2.2, life: 0.56, gravity: 2.5 });
        this.spawnIconParticles(wx, wy, wz, 'dragon', 5, { spread: 1.8, scale: 0.78, vyBase: 0.8, duration: 0.72 });
        this.spawnWardRing(wx, wy, wz, 0xe879f9, 2.2, { duration: 0.42, vertical: true, angle: Math.PI / 4, spin: 1.2 });
      } else {
        const r = Math.max(3.0, (payload.radius ?? 28) * 0.2);
        // Rider impacts already emit their generic blast immediately beforehand.
        // Add the characteristic violet ground burst without duplicating a large flash.
        this._spawnSparks(wx, wy + 0.35, wz, SPARK_COLORS.dragon, { count: 14, speed: 7.2, lift: 4.8, life: 0.72, gravity: 3 });
        this.spawnIconParticles(wx, wy + 0.3, wz, 'dragon', 6, { spread: r * 0.55, scale: 0.82, vyBase: 1.5, duration: 1.0 });
        const groundY = getGroundY(wx, wz);
        this.spawnWardRing(wx, groundY + 0.12, wz, 0xe879f9, r * 0.72, { duration: 0.62, angle: Math.PI / 4, spin: 0.72 });
        this.spawnCrater(wx, groundY, wz, r * 0.75, true);
      }
    } else if (type === 'dragon_fire_impact') {
      const elem = payload.element || 'fire';
      const groundY = getGroundY(wx, wz);
      const radiusX = (payload.radius ?? 32) * (FIELD_COLUMNS / GAME_WIDTH);
      const ringCol = elem === 'ice' ? 0x38bdf8 : elem === 'poison' ? 0x4ade80 : elem === 'thunder' ? 0xa78bfa : 0xf97316;
      const sparkPalette = elem === 'ice'
        ? SPARK_COLORS.ice
        : elem === 'poison'
          ? SPARK_COLORS.poison
          : elem === 'thunder'
            ? SPARK_COLORS.thunder
            : SPARK_COLORS.flame;
      const lightCol = elem === 'ice' ? 0x38bdf8 : elem === 'poison' ? 0x4ade80 : elem === 'thunder' ? 0xc084fc : 0xff7722;
      this.spawnWardRing(wx, groundY + 0.16, wz, ringCol, Math.max(3.5, radiusX * 0.85), { duration: 0.55, spin: 0.85 });
      this._spawnSparks(wx, groundY + 0.35, wz, sparkPalette, { count: 24, speed: 9, lift: 5, life: 0.65 });
      if (elem === 'ice') {
        this.spawnIconParticles(wx, groundY + 0.5, wz, 'ice', 6, { spread: radiusX * 0.6, scale: 0.85, vyBase: 1.6, duration: 0.85 });
      } else if (elem === 'poison') {
        this.spawnIconParticles(wx, groundY + 0.5, wz, 'poison', 6, { spread: radiusX * 0.6, scale: 0.85, vyBase: 1.2, duration: 0.9 });
      } else if (elem === 'thunder') {
        this.spawnIconParticles(wx, groundY + 0.6, wz, 'enchant', 6, { colorHex: 0xe9d5ff, spread: radiusX * 0.6, scale: 0.85, vyBase: 2.2, duration: 0.72 });
      }
      const lightSlot = this.blastLights.find((l) => !l.active) || this.blastLights[0];
      if (lightSlot) {
        lightSlot.active = true;
        lightSlot.age = 0;
        lightSlot.duration = 0.42;
        lightSlot.peakIntensity = elem === 'thunder' ? 42 : 32;
        lightSlot.light.color.setHex(lightCol);
        lightSlot.light.position.set(wx, groundY + 2.2, wz);
        lightSlot.light.intensity = lightSlot.peakIntensity;
      }
      for (let k = 0; k < 5; k++) {
        if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
        const life = 0.85 + Math.random() * 0.55;
        const cStart = elem === 'ice'
          ? (k < 2 ? 0xe0f2fe : 0x7dd3fc)
          : elem === 'poison'
            ? (k < 2 ? 0xbef264 : 0x16a34a)
            : elem === 'thunder'
              ? (k < 2 ? 0xe9d5ff : 0x6d28d9)
              : (k < 2 ? 0xf97316 : 0x52525b);
        const cEnd = elem === 'ice' ? 0x0284c7 : elem === 'poison' ? 0x14532d : elem === 'thunder' ? 0x1e1b4b : 0x27272a;
        this.smokePuffs.push({
          x: wx + (Math.random() - 0.5) * radiusX * 0.9,
          y: groundY + 0.35 + Math.random() * 0.4,
          z: wz + (Math.random() - 0.5) * 3.5,
          vx: (Math.random() - 0.5) * 2.8,
          vy: 2.8 + Math.random() * 3.2,
          vz: (Math.random() - 0.5) * 2.2,
          life,
          maxLife: life,
          startSize: 0.55 + Math.random() * 0.4,
          endSize: 1.2 + Math.random() * 0.7,
          colorStart: cStart,
          colorEnd: cEnd,
          rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
          spin: (Math.random() - 0.5) * 2.0,
        });
      }
    } else if (type === 'dragon_grab' || type === 'dragon_land' || type === 'stand_land') {
      const landing = type !== 'dragon_grab';
      if (payload.swoop) {
        if (landing) {
          this.spawnBurst(wx, wy + 0.2, wz, 0xd3b092, 6, 4.5);
          this.spawnWardRing(wx, wy + 0.12, wz, 0xd3b092, 1.5, { duration: 0.30 });
        } else {
          this.spawnBurst(wx, wy + 0.2, wz, 0xd8b4fe, 3, 2.8);
        }
      } else {
        this.spawnBurst(wx, wy + 0.25, wz, 0xd3b092, landing ? 16 : 7, landing ? 7 : 3);
        if (landing) this.spawnWardRing(wx, wy + 0.14, wz, 0xd3b092, 2.1, { duration: 0.35 });
      }
    } else if (type === 'ward') {
      const col = payload.side === 1 ? 0xf43f5e : 0x38bdf8;
      this.spawnWardRing(wx, wy + 0.7, wz, col, 4.8);
      this.spawnBurst(wx, wy + 1.2, wz, col, 7, 7);
      this.spawnIconParticles(wx, wy + 1.3, wz, 'enchant', 5, { colorHex: col, spread: 2.2, scale: 0.68 });
    } else if (type === 'volley_boost') {
      const side = payload.side ?? 0;
      const sx = side === 0 ? gameToWorldX(70) : gameToWorldX(330);
      const sy = getGroundY(sx, 0);
      this.spawnWardRing(sx, sy + 0.7, 0, 0xfde047, 10);
      this.spawnIconParticles(sx, sy + 2.0, 0, 'enchant', 8, { colorHex: 0xfde047, spread: 6.0, scale: 0.8 });
    } else if (type === 'castle_fire_rain') {
      this.spawnWardRing(wx, wy + 1.0, 0, 0xf97316, 12);
      this.spawnBurst(wx, wy + 1.5, 0, 0xfb923c, 16, 9);
      this.spawnIconParticles(wx, wy + 1.8, 0, 'flame', 14, { spread: 6.5, scale: 0.9 });
    } else if (type === 'thunder') {
      const col = payload.color ?? (payload.side === 1 ? 0xfb7185 : 0x38bdf8);
      if (payload.side === 0 || payload.side === 1) this._lastThunderFlash[payload.side] = sim?.thunderFlash?.[payload.side] ?? 0.35;
      this.spawnThunderbolt(wx, getGroundY(wx, wz), wz, col);
    } else if (type === 'lightning') {
      this._lastLightningTimer = sim?.lightningTimer ?? 0.25;
      this.spawnThunderbolt(wx, getGroundY(wx, wz), wz, 0x38bdf8);
    } else if (type === 'explosion') {
      const r = Math.max(3.2, (payload.radius ?? 28) * 0.22);
      this.spawnExplosion(wx, wy + 0.35, wz, r, payload.boulder ? 0xf97316 : 0xfb923c, { isBoulder: !!payload.boulder });
      if (payload.boulder || r >= 4.2) {
        this.spawnCrater(wx, getGroundY(wx, wz), wz, r * 0.8, false);
      }
    } else if (type === 'strategy') {
      const side = payload.side ?? 0;
      const sx = side === 0 ? gameToWorldX(70) : gameToWorldX(330);
      const sy = getGroundY(sx, 0);
      if (payload.strategyId === Strategy.HolyHeal || payload.strategyId === Strategy.Recover) {
        this.spawnWardRing(sx, sy + 0.7, 0, 0x4ade80, 14);
        this.spawnBurst(sx, sy + 2.0, 0, 0x86efac, 18, 9);
        this.spawnIconParticles(sx, sy + 2.2, 0, 'heal', 12, { spread: 10.0, scale: 0.9 });
      } else if (payload.strategyId === Strategy.MagicShield || payload.strategyId === Strategy.IronWall || payload.strategyId === Strategy.Fortify) {
        const col = side === 0 ? 0x38bdf8 : 0xf43f5e;
        this.spawnWardRing(sx, sy + 0.7, 0, col, 16);
        this.spawnBurst(sx, sy + 2.2, 0, side === 0 ? 0xbae6fd : 0xfda4af, 16, 8);
        this.spawnIconParticles(sx, sy + 2.2, 0, 'enchant', 12, { colorHex: col, spread: 10.0, scale: 0.88 });
      } else if (payload.strategyId === Strategy.Thunder) {
        const tx = gameToWorldX(sim?.thunderX?.[side] ?? (side === 0 ? 290 : 110));
        this.spawnThunderbolt(tx, getGroundY(tx, 0), 0, side === 0 ? 0x38bdf8 : 0xfb7185);
      } else if (payload.strategyId === Strategy.Hurricane) {
        this.hurricaneTimer = 3.5;
      } else if (payload.strategyId === Strategy.FireArrow) {
        this.spawnWardRing(sx, sy + 0.7, 0, 0xf97316, 12);
        this.spawnIconParticles(sx, sy + 2.0, 0, 'flame', 10, { spread: 8.5, scale: 0.85 });
      } else if (payload.strategyId === Strategy.IceArrow) {
        this.spawnWardRing(sx, sy + 0.7, 0, 0x38bdf8, 12);
        this.spawnIconParticles(sx, sy + 2.0, 0, 'enchant', 10, { colorHex: 0x7dd3fc, spread: 8.5, scale: 0.85 });
      } else if (payload.strategyId === Strategy.PoisonArrow) {
        this.spawnWardRing(sx, sy + 0.7, 0, 0x22c55e, 12);
        this.spawnIconParticles(sx, sy + 2.0, 0, 'enchant', 10, { colorHex: 0x4ade80, spread: 8.5, scale: 0.85 });
      } else if (payload.strategyId === Strategy.SummonTroll) {
        this.spawnWardRing(sx, sy + 0.7, 0, 0x4ade80, 15);
        this.spawnBurst(sx, sy + 1.8, 0, 0xd97706, 20, 10);
        this.spawnIconParticles(sx, sy + 2.2, 0, 'enchant', 10, { colorHex: 0x4ade80, spread: 8.0, scale: 0.9 });
        this.spawnIconParticles(sx, sy + 2.4, 0, 'flame', 8, { spread: 6.5, scale: 0.82 });
      } else if (payload.strategyId === Strategy.DragonRage) {
        this.spawnWardRing(sx, sy + 0.7, 0, 0xd946ef, 13);
        this.spawnIconParticles(sx, sy + 2.2, 0, 'dragon', 10, { spread: 8.5, scale: 0.9 });
      } else {
        this.spawnWardRing(sx, sy + 0.7, 0, 0xfde047, 12);
        this.spawnIconParticles(sx, sy + 2.0, 0, 'enchant', 9, { colorHex: 0xfde047, spread: 8.0, scale: 0.82 });
      }
    } else if (type === 'magic_cast' || type === 'element_impact') {
      if (type === 'magic_cast' && !payload.terrain && Number.isFinite(payload.fromX)) {
        this._spawnMageOrb(payload, sim, getGroundY);
      } else {
        this._spawnMagicImpact(wx, wy + 0.35, wz, payload.element ?? MagicElement.Fire, payload.side, payload.terrain);
      }
    } else if (type === 'ice_thaw') {
      this._spawnSparks(wx, wy, wz, SPARK_COLORS.ice, { count: 12, speed: 5.5, lift: 2.8, gravity: 13, stretch: 2.5, size: 1.4, life: 0.55 });
    } else if (type === 'cleanse') {
      this.spawnWardRing(wx, wy + 0.6, wz, 0xfef9c3, 4.6);
      this.spawnBurst(wx, wy + 1.3, wz, 0xe0f2fe, 9, 6.5);
      this.spawnIconParticles(wx, wy + 1.6, wz, 'enchant', 6, {
        colorHex: 0xfef08a,
        spread: 2.6,
        scale: 0.76,
      });
    } else if (type === 'commander_skill') {
      const colHex = this._normalizeColor(payload.color) || (payload.side === 1 ? 0xf87171 : 0x38bdf8);
      const rWorld = Math.max(2.6, Math.min(18, (payload.radius ?? 55) * 0.16));
      const gy = Math.max(0.25, getGroundY(wx, wz));
      const kind = payload.kind || 'shield';
      this.spawnWardRing(wx, gy + 0.45, wz, colHex, rWorld, { duration: 0.88, spin: 0.85 });
      if (payload.cast) {
        const teamColor = payload.side === 1 ? 0xfda4af : 0x93c5fd;
        this.spawnWardRing(wx, gy + 0.2, wz, teamColor, rWorld * 1.12, { duration: 1.12, spin: -0.65 });
      }
      if (kind === 'sanctuary' || kind === 'awaken') {
        this.spawnIconParticles(wx, gy + 1.2, wz, kind === 'sanctuary' ? 'heal' : 'enchant', 10, {
          colorHex: colHex,
          spread: rWorld * 0.75,
          scale: 0.88,
        });
        this.spawnBurst(wx, gy + 1.0, wz, colHex, 12, 6.5);
      } else if (kind === 'fire_wall' || kind === 'dragon_dive' || kind === 'blood_rage') {
        const sparkY = kind === 'dragon_dive' ? Math.max(gy + 0.6, wy) : gy + 0.6;
        this._spawnSparks(wx, sparkY, wz, kind === 'dragon_dive' ? SPARK_COLORS.dragon : SPARK_COLORS.flame, {
          count: 16,
          speed: 8.5,
          lift: 5.5,
          life: 0.6,
        });
        this.spawnIconParticles(wx, sparkY + 0.5, wz, kind === 'dragon_dive' ? 'dragon' : 'flame', 10, {
          spread: rWorld * 0.7,
          scale: 0.9,
        });
      } else if (kind === 'freeze') {
        this._spawnSparks(wx, gy + 0.5, wz, SPARK_COLORS.ice, { count: 14, speed: 7.2, lift: 4.5, life: 0.58 });
        this.spawnIconParticles(wx, gy + 1.1, wz, 'ice', 8, { spread: rWorld * 0.65, scale: 0.82 });
      } else if (kind === 'poison_cloud') {
        this._spawnSparks(wx, gy + 0.5, wz, SPARK_COLORS.poison, { count: 12, speed: 5.0, lift: 3.2, life: 0.75 });
        this.spawnIconParticles(wx, gy + 1.0, wz, 'poison', 8, { spread: rWorld * 0.7, scale: 0.85 });
      } else if (kind === 'wind' || kind === 'blitz' || kind === 'charge') {
        const dir = payload.side === 1 ? -1 : 1;
        this._spawnSparks(wx, gy + 0.8, wz, SPARK_COLORS.wind, {
          count: 14,
          direction: dir,
          spread: 1.5,
          speed: 10.5,
          lift: 2.0,
          stretch: 3.8,
          life: 0.48,
        });
        this.spawnIconParticles(wx, gy + 1.3, wz, 'enchant', 7, { colorHex: colHex, spread: rWorld * 0.6, scale: 0.8 });
      } else if (kind === 'thunder') {
        this._spawnSparks(wx, gy + 0.8, wz, SPARK_COLORS.arcane, { count: 16, speed: 9.0, lift: 6.5, life: 0.52 });
        this.spawnWardRing(wx, gy + 0.8, wz, 0xe0f2fe, rWorld * 0.75, { duration: 0.5, vertical: true });
      } else if (kind === 'shield' || kind === 'fortify' || kind === 'phalanx' || kind === 'arcane_curtain') {
        this.spawnWardRing(wx, gy + 2.2, wz, colHex, rWorld * 0.72, { duration: 0.96, vertical: true });
        this._spawnSparks(wx, gy + 1.0, wz, SPARK_COLORS.shield, { count: 12, speed: 6.5, lift: 4, life: 0.6 });
      } else if (kind === 'star_circle' || kind === 'mirror' || kind === 'dice' || kind === 'snipe') {
        this.spawnWardRing(wx, gy + 1.0, wz, colHex, rWorld * 0.62, { duration: 1.05, angle: Math.PI / 4, spin: -1.5 });
        this.spawnIconParticles(wx, gy + 2.2, wz, 'enchant', 11, {
          colorHex: colHex, spread: rWorld * 0.65, scale: 1.02, vyBase: 3,
        });
      } else {
        this.spawnBurst(wx, gy + 1.2, wz, colHex, 14, 7.2);
        this.spawnIconParticles(wx, gy + 1.3, wz, 'enchant', 8, {
          colorHex: colHex,
          spread: rWorld * 0.65,
          scale: 0.84,
        });
      }
    } else if (type === 'chain_lightning') {
      const colHex = this._normalizeColorHex(payload.color ?? 0x7dd3fc);
      const x1 = gameToWorldX(payload.x1 ?? 200);
      const y1 = gameToWorldY(payload.y1 ?? 220);
      const x2 = gameToWorldX(payload.x2 ?? 200);
      const y2 = gameToWorldY(payload.y2 ?? 220);
      const z1 = laneToWorldZ(payload.lane1 ?? 0);
      const z2 = laneToWorldZ(payload.lane2 ?? 0);
      const slot = this.thunderPool.find(t => t.life <= 0) || this.thunderPool.reduce((oldest, t) => t.life < oldest.life ? t : oldest);
      slot.x = x2;
      slot.z = z2;
      slot.life = slot.maxLife;
      slot.strikeY = y2 - 1.1;
      slot.coreColor = 0xf5f3ff;
      slot.glowColor = colHex;
      slot.flashColor = colHex;
      this._populateRightAngleBolt(slot.coreSegs, x1 - x2, y1, z1 - z2, 0, y2, 0, 1.6, 1.2, 0.2, slot.glowSegs, 1.6);
      this._spawnSparks(x2, y2, z2, SPARK_COLORS.thunder, { count: 7, speed: 5, lift: 4, stretch: 3, life: 0.38 });
    }
  }

  _sampleMageOrbArc(out, slot, t) {
    const omt = 1 - t;
    const x = omt * omt * slot.sx + 2 * omt * t * slot.midX + t * t * slot.ex;
    let y = omt * omt * slot.sy + 2 * omt * t * slot.midY + t * t * slot.ey;
    let z = omt * omt * slot.sz + 2 * omt * t * slot.midZ + t * t * slot.ez;
    const env = Math.sin(t * Math.PI) * slot.swirlAmp;
    y += Math.sin(t * 14 + slot.seed) * env * 0.45;
    z += Math.cos(t * 12 + slot.seed * 1.3) * env * 0.65;
    out.set(x, y, z);
  }

  _spawnMageOrb(payload, sim, getGroundY) {
    const limit = Math.max(4, Math.round(MAX_MAGE_BEAMS * this.qualityScale));
    let slot = null;
    for (let i = 0; i < limit; i++) {
      if (!this.mageBeamPool[i].active) {
        slot = this.mageBeamPool[i];
        break;
      }
    }
    if (!slot) {
      slot = this.mageBeamPool[0];
      for (let i = 1; i < limit; i++) {
        if (this.mageBeamPool[i].age > slot.age) slot = this.mageBeamPool[i];
      }
    }

    const element = payload.element ?? MagicElement.Fire;
    const appearance = MAGE_VISUALS[element] || MAGE_VISUALS[MagicElement.Fire];
    const colors = MAGE_ORB_PALETTES[element] || MAGE_ORB_PALETTES[MagicElement.Fire];
    const facing = payload.facing || (payload.side === 1 ? -1 : 1);
    const mx = gameToWorldX(payload.fromX);
    const mz = laneToWorldZ(payload.fromLaneOffset ?? 0);
    let baseY;
    if (payload.spectating && this._lastSpectatorSampler && sim?.fieldSpectators) {
      const spec = sim.fieldSpectators.find((u) => u?.alive && Math.abs(u.x - payload.fromX) < 1.5);
      baseY = spec ? this._lastSpectatorSampler(spec) : undefined;
    }
    if (baseY === undefined && this._lastTerrainSampler) {
      baseY = this._lastTerrainSampler(sim, mx, mz);
    }
    if (baseY === undefined) {
      baseY = payload.fromY !== undefined ? gameToWorldY(payload.fromY) : getGroundY(mx, mz);
    }

    const sx = mx + facing * 0.65;
    const sy = baseY + 2.75;
    const sz = mz;
    const ez = laneToWorldZ(payload.laneOffset ?? 0);
    const ex = gameToWorldX(payload.x ?? payload.fromX);
    const ey = (payload.y !== undefined ? gameToWorldY(payload.y) : getGroundY(ex, ez)) + 0.45;
    const dist = Math.hypot(ex - sx, ez - sz);
    const isAttack = payload.attack !== false;
    const arcFactor = isAttack ? Math.max(0.32, appearance.arc * 1.65) : Math.max(0.22, appearance.arc);
    const arcLift = Math.max(2.6, dist * arcFactor) + (Math.random() - 0.5) * 1.1;

    slot.active = true;
    slot.age = 0;
    slot.flightDuration = Math.max(0.46, Math.min(0.72, 0.34 + dist * 0.015));
    slot.fadeDuration = 0.52;
    slot.impacted = false;
    slot.element = element;
    slot.side = payload.side ?? 0;
    slot.attack = isAttack;
    slot.sx = sx;
    slot.sy = sy;
    slot.sz = sz;
    slot.midX = (sx + ex) * 0.5;
    slot.midY = Math.max(sy, ey) + arcLift;
    slot.midZ = (sz + ez) * 0.5 + (Math.random() - 0.5) * 1.1;
    slot.ex = ex;
    slot.ey = ey;
    slot.ez = ez;
    slot.sparkAccum = 0;
    slot.smokeAccum = 0;
    slot.seed = Math.random() * Math.PI * 2;
    slot.swirlAmp = isAttack ? 0.38 : 0.18;
    slot.g.visible = true;

    this._spawnSparks(sx, sy, sz, colors, {
      count: 6,
      direction: facing,
      spread: 1.1,
      speed: 6.2,
      lift: 4.5,
      stretch: 2.2,
      gravity: 7,
      life: 0.34,
      size: 0.9,
    });
    if (this.qualityScale >= 0.5) {
      for (let i = 0; i < 2; i++) {
        if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
        const life = 0.36 + Math.random() * 0.2;
        this.smokePuffs.push({
          x: sx + (Math.random() - 0.5) * 0.25,
          y: sy + (Math.random() - 0.5) * 0.25,
          z: sz + (Math.random() - 0.5) * 0.25,
          vx: facing * (1.2 + Math.random() * 1.2) + (Math.random() - 0.5) * 0.8,
          vy: 0.8 + Math.random() * 1.4,
          vz: (Math.random() - 0.5) * 1.0,
          life,
          maxLife: life,
          startSize: 0.18,
          endSize: 0.58,
          colorStart: colors[1],
          colorEnd: 0x94a3b8,
          rot: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 1.5,
        });
      }
    }
  }

  _spawnFireworkBurst(wx, wy, wz, colors, isAttack) {
    const count = Math.max(6, Math.round((isAttack ? 20 : 10) * this.qualityScale));
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 7.5 + Math.random() * 5.0;
      const sinP = Math.sin(phi);
      const life = 0.55 + Math.random() * 0.3;
      this.sparks.push({
        x: wx,
        y: wy,
        z: wz,
        vx: Math.cos(theta) * sinP * speed,
        vy: Math.cos(phi) * speed + 1.4,
        vz: Math.sin(theta) * sinP * speed,
        life,
        maxLife: life,
        size: (isAttack ? 1.15 : 0.85) * (0.75 + Math.random() * 0.5),
        stretch: 2.6 + Math.random() * 1.0,
        gravity: 8.5,
        drag: 3.2 + Math.random() * 1.0,
        colorStart: colors[0],
        colorMid: colors[1],
        colorEnd: colors[2],
      });
    }
    this.spawnWardRing(wx, wy, wz, colors[0], isAttack ? 2.6 : 1.8, { duration: 0.38, vertical: true });
  }

  _updateMageOrbs(dt, sim, getTerrainWorldY, getSpectatorY) {
    this._lastTerrainSampler = getTerrainWorldY;
    this._lastSpectatorSampler = getSpectatorY;

    const trailGeo = this.mageTrailLines.geometry;
    const posAttr = trailGeo.getAttribute('position');
    const colAttr = trailGeo.getAttribute('color');
    const positions = posAttr.array;
    const vColors = colAttr.array;
    const lowVfx = this.qualityScale < 0.3;
    const medVfx = this.qualityScale < 0.8;
    const segCount = lowVfx ? 8 : medVfx ? 14 : MAGE_TRAIL_SEGMENTS;
    const trailCount = Math.max(4, Math.round(MAGE_ARC_CUBES * this.qualityScale));
    const ptA = this._magePtA;
    const ptB = this._magePtB;
    const cStart = this._mageColorA;
    const cEnd = this._mageColorB;
    let vertIdx = 0;
    const maxVerts = MAX_MAGE_BEAMS * MAGE_TRAIL_SEGMENTS * 2;
    const sparkStep = 0.028 / Math.max(0.35, this.qualityScale);

    for (let i = 0; i < MAX_MAGE_BEAMS; i++) {
      const slot = this.mageBeamPool[i];
      if (!slot.active) {
        slot.g.visible = false;
        continue;
      }

      slot.age += dt;
      if (slot.age >= slot.flightDuration + slot.fadeDuration) {
        slot.active = false;
        slot.g.visible = false;
        continue;
      }

      const colors = MAGE_ORB_PALETTES[slot.element] || MAGE_ORB_PALETTES[MagicElement.Fire];
      const [coreColor, glowColor, tailColor] = colors;
      const inFlight = slot.age < slot.flightDuration;
      const progress = Math.min(1, slot.age / slot.flightDuration);
      const fadeP = inFlight ? 0 : Math.min(1, (slot.age - slot.flightDuration) / slot.fadeDuration);
      const earth = slot.element === MagicElement.Earth;
      const poison = slot.element === MagicElement.Poison;
      const ice = slot.element === MagicElement.Ice;
      const wind = slot.element === MagicElement.Wind;

      if (!slot.impacted && !inFlight) {
        slot.impacted = true;
        this._spawnMagicImpact(slot.ex, slot.ey, slot.ez, slot.element, slot.side, false);
        this._spawnFireworkBurst(slot.ex, slot.ey, slot.ez, colors, slot.attack);
      }

      if (inFlight) {
        const castFade = Math.max(0, 1 - progress / 0.35);
        slot.castFlare.position.set(slot.sx, slot.sy, slot.sz);
        slot.castFlare.rotation.set(this.time * 5.0, this.time * 6.5, 0);
        slot.castFlare.scale.setScalar(0.5 + castFade * 0.75);
        slot.flareMat.color.setHex(glowColor);
        slot.flareMat.opacity = castFade * 0.95;
        slot.castFlare.visible = castFade > 0.02;

        this._sampleMageOrbArc(ptA, slot, progress);
        const pulse = (earth ? 1.25 : poison ? 1.05 : 1.15) + Math.sin(this.time * 18 + i) * 0.14;
        slot.fireCore.position.copy(ptA);
        slot.fireCore.rotation.set(this.time * 7, this.time * 9, this.time * 5);
        slot.fireCore.scale.set(pulse * (wind || ice ? 1.5 : 1), pulse * (wind ? 0.65 : 1), pulse);
        slot.fireCoreMat.color.setHex(coreColor);
        slot.fireCoreMat.opacity = 1.0;
        slot.fireCore.visible = true;

        slot.fireHalo.position.copy(ptA);
        slot.fireHalo.rotation.set(-this.time * 4, this.time * 5, 0);
        slot.fireHalo.scale.copy(slot.fireCore.scale).multiplyScalar(1.72);
        slot.fireHaloMat.color.setHex(glowColor);
        slot.fireHaloMat.opacity = 0.72;
        slot.fireHalo.visible = true;

        slot.orbRing.position.copy(ptA);
        slot.orbRing.rotation.set(this.time * 6 + slot.seed, this.time * 8, this.time * 5);
        const ringSz = 1.55 + Math.sin(this.time * 16 + i) * 0.2;
        slot.orbRing.scale.set(ringSz, ringSz, ringSz);
        slot.orbRingMat.color.setHex(glowColor);
        slot.orbRingMat.opacity = 0.96;
        slot.orbRing.visible = true;

        const glowSz = 3.4 + Math.sin(this.time * 18 + i) * 0.45;
        slot.orbGlow.position.copy(ptA);
        slot.orbGlow.scale.set(glowSz, glowSz, 1);
        slot.orbGlowMat.color.setHex(glowColor);
        slot.orbGlowMat.opacity = 0.92;
        slot.orbGlow.visible = true;

        slot.arcMat.color.setHex(glowColor);
        slot.arcMat.opacity = 0.92;
        const beadStart = Math.max(0, progress - 0.32);
        for (let c = 0; c < slot.arcCubes.length; c++) {
          const cube = slot.arcCubes[c];
          cube.visible = c < trailCount;
          if (!cube.visible) continue;
          const frac = c / Math.max(1, trailCount - 1);
          this._sampleMageOrbArc(cube.position, slot, beadStart + (progress - beadStart) * frac);
          const sz = 0.18 + frac * 0.28;
          cube.rotation.set(this.time * 4 + c, this.time * 5 + c, c);
          cube.scale.setScalar(sz);
        }

        slot.star.visible = false;
        slot.impRing.visible = false;

        slot.sparkAccum += dt;
        while (slot.sparkAccum >= sparkStep) {
          slot.sparkAccum -= sparkStep;
          if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
          const life = 0.36 + Math.random() * 0.26;
          this.sparks.push({
            x: ptA.x + (Math.random() - 0.5) * 0.2,
            y: ptA.y + (Math.random() - 0.5) * 0.2,
            z: ptA.z + (Math.random() - 0.5) * 0.2,
            vx: (Math.random() - 0.5) * 2.6,
            vy: -0.6 + (Math.random() - 0.5) * 2.4,
            vz: (Math.random() - 0.5) * 2.6,
            life,
            maxLife: life,
            size: 0.72 + Math.random() * 0.45,
            stretch: 1.8 + Math.random() * 0.8,
            gravity: 6.5,
            drag: 2.2,
            colorStart: coreColor,
            colorMid: glowColor,
            colorEnd: tailColor,
          });
        }

        if (this.qualityScale >= 0.5) {
          slot.smokeAccum += dt;
          if (slot.smokeAccum >= 0.075) {
            slot.smokeAccum -= 0.075;
            if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
            const life = 0.42 + Math.random() * 0.2;
            this.smokePuffs.push({
              x: ptA.x,
              y: ptA.y,
              z: ptA.z,
              vx: (Math.random() - 0.5) * 0.7,
              vy: 0.5 + Math.random() * 0.8,
              vz: (Math.random() - 0.5) * 0.7,
              life,
              maxLife: life,
              startSize: 0.14,
              endSize: 0.48,
              colorStart: glowColor,
              colorEnd: 0x64748b,
              rot: Math.random() * Math.PI,
              spin: (Math.random() - 0.5) * 1.2,
            });
          }
        }
      } else {
        slot.castFlare.visible = false;
        slot.fireCore.visible = false;
        slot.fireHalo.visible = false;
        slot.orbRing.visible = false;
        for (let c = 0; c < slot.arcCubes.length; c++) slot.arcCubes[c].visible = false;

        const flashP = Math.min(1, fadeP / 0.45);
        const flashAlpha = (1 - flashP) * (1 - flashP);
        const flashSz = 2.6 + flashP * 3.4;
        slot.orbGlow.position.set(slot.ex, slot.ey, slot.ez);
        slot.orbGlow.scale.set(flashSz, flashSz, 1);
        slot.orbGlowMat.color.setHex(glowColor);
        slot.orbGlowMat.opacity = flashAlpha * 0.9;
        slot.orbGlow.visible = flashAlpha > 0.02;

        const impP = Math.min(1, fadeP / 0.55);
        const impAlpha = Math.max(0, 1 - impP);
        slot.star.position.set(slot.ex, slot.ey, slot.ez);
        slot.star.rotation.set(this.time * 5.2, this.time * 3.6, 0);
        slot.star.scale.setScalar(0.38 + impP * (earth ? 1.15 : 0.95));
        slot.starMat.color.setHex(coreColor);
        slot.starMat.opacity = impAlpha * 0.9;
        slot.star.visible = impAlpha > 0.02;

        slot.impRing.position.set(slot.ex, slot.ey - 0.15, slot.ez);
        const ringScale = 0.42 + impP * 2.1;
        slot.impRing.scale.set(ringScale, 1, ringScale);
        slot.impRingMat.color.setHex(glowColor);
        slot.impRingMat.opacity = impAlpha * 0.78;
        slot.impRing.visible = impAlpha > 0.02;
      }

      slot.g.visible = true;

      // Append glowing shooting trajectory line segments
      const tStart = inFlight ? Math.max(0, progress - 0.88) : Math.min(0.98, 0.12 + fadeP * 0.88);
      const tEnd = inFlight ? progress : 1.0;
      const lineAlpha = inFlight ? 0.95 : (1 - fadeP) * (1 - fadeP) * 0.85;
      if (tEnd > tStart + 0.005 && lineAlpha > 0.01 && vertIdx + segCount * 2 <= maxVerts) {
        cStart.setHex(tailColor);
        cEnd.setHex(glowColor);
        for (let s = 0; s < segCount; s++) {
          const f0 = s / segCount;
          const f1 = (s + 1) / segCount;
          this._sampleMageOrbArc(ptA, slot, tStart + (tEnd - tStart) * f0);
          this._sampleMageOrbArc(ptB, slot, tStart + (tEnd - tStart) * f1);
          const a0 = f0 * f0 * lineAlpha;
          const a1 = f1 * f1 * lineAlpha;

          const p0 = vertIdx * 3;
          positions[p0] = ptA.x;
          positions[p0 + 1] = ptA.y;
          positions[p0 + 2] = ptA.z;
          const p1 = (vertIdx + 1) * 3;
          positions[p1] = ptB.x;
          positions[p1 + 1] = ptB.y;
          positions[p1 + 2] = ptB.z;

          const k0 = vertIdx * 4;
          if (f0 < 0.78) {
            const m = f0 / 0.78;
            vColors[k0] = cStart.r + (cEnd.r - cStart.r) * m;
            vColors[k0 + 1] = cStart.g + (cEnd.g - cStart.g) * m;
            vColors[k0 + 2] = cStart.b + (cEnd.b - cStart.b) * m;
          } else {
            const m = (f0 - 0.78) / 0.22;
            const headCol = this._color.setHex(coreColor);
            vColors[k0] = cEnd.r + (headCol.r - cEnd.r) * m;
            vColors[k0 + 1] = cEnd.g + (headCol.g - cEnd.g) * m;
            vColors[k0 + 2] = cEnd.b + (headCol.b - cEnd.b) * m;
          }
          vColors[k0 + 3] = a0;

          const k1 = (vertIdx + 1) * 4;
          if (f1 < 0.78) {
            const m = f1 / 0.78;
            vColors[k1] = cStart.r + (cEnd.r - cStart.r) * m;
            vColors[k1 + 1] = cStart.g + (cEnd.g - cStart.g) * m;
            vColors[k1 + 2] = cStart.b + (cEnd.b - cStart.b) * m;
          } else {
            const m = (f1 - 0.78) / 0.22;
            const headCol = this._color.setHex(coreColor);
            vColors[k1] = cEnd.r + (headCol.r - cEnd.r) * m;
            vColors[k1 + 1] = cEnd.g + (headCol.g - cEnd.g) * m;
            vColors[k1 + 2] = cEnd.b + (headCol.b - cEnd.b) * m;
          }
          vColors[k1 + 3] = a1;

          vertIdx += 2;
        }
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    trailGeo.setDrawRange(0, vertIdx);
  }

  _spawnElementalTerrainAmbient(sim, getTerrainWorldY) {
    const radius = gameToWorldX(ELEMENTAL_TERRAIN_RADIUS) - gameToWorldX(0);
    const ground = (x, z) => getTerrainWorldY?.(sim, x, z) ?? gameToWorldY(sim.terrainY[Math.round(worldToGameX(x))]);
    for (let side = 0; side < 2; side++) {
      const element = sim.elementalTerrain?.[side];
      const visual = MAGE_VISUALS[element];
      if (!visual || element === MagicElement.Earth) continue;
      const worldX = gameToWorldX(ELEMENTAL_TERRAIN_CENTERS[side]);
      const { colors, icon } = visual;
      if (element === MagicElement.Wind) {
        const y = ground(worldX, 0);
        this.spawnWardRing(worldX, y + 0.65, 0, colors[1], radius, { duration: 0.72, spin: 2.5 });
        this.spawnWardRing(worldX, y + 2.5, 0, colors[0], radius * 0.7, { duration: 0.68, spin: 3.2, angle: Math.PI / 4 });
        continue;
      }
      for (const offset of [-0.7, 0, 0.7]) {
        const x = worldX + radius * offset;
        const z = (Math.random() - 0.5) * 12;
        const y = ground(x, z);
        if (element === MagicElement.Ice) {
          this.spawnIconParticles(x, y + 3.5, z, icon, 2, { colorHex: colors[0], scale: 0.85, vyBase: -1.9, duration: 1.35, spread: 1.0 });
        } else if (element === MagicElement.Poison) {
          this.spawnIconParticles(x, y + 0.4, z, icon, 2, { colorHex: colors[1], scale: 1.6, vyBase: 0.55, duration: 1.25, spread: 1.3 });
        } else {
          this._spawnSparks(x, y + 0.2, z, colors, { count: 3, speed: 1.5, lift: 2.8, stretch: 3, life: 0.4, size: 1.1 });
        }
      }
    }
  }

  _updateDragonFires(sim, dt, getTerrainWorldY, wind) {
    const fires = sim?.dragonFires;
    const mesh = this._dragonFireMesh;
    const decals = this._dragonFireDecals;
    if (!mesh || !decals) return;
    if (!Array.isArray(fires)) {
      for (const entry of decals) entry.decal.visible = false;
      mesh.count = 0;
      return;
    }

    const lowVfx = this.qualityScale < 0.3;
    const medVfx = this.qualityScale < 0.8;
    const clusterCount = lowVfx ? 8 : medVfx ? 12 : 18;
    const dummy = this._dummy;
    const col = this._color;
    let dfIdx = 0;
    const emitAmbient = (this._dragonFireAmbientAccum += dt) >= 0.14;
    if (emitAmbient) this._dragonFireAmbientAccum = 0;
    const breathingOnTarget = Boolean(
      sim.dragon?.alive && sim.dragon.firePhase === 'breath' && sim.dragon.fireIgnited
    );

    for (let i = 0; i < decals.length; i++) {
      const z = fires[i];
      const d = decals[i];
      if (!z || !z.active || z.timer <= 0) {
        d.decal.visible = false;
        continue;
      }
      const maxDur = z.maxDuration || 6.0;
      const age = Math.max(0, maxDur - z.timer);
      const fadeIn = Math.min(1, age / 0.22);
      const fadeOut = Math.min(1, z.timer / 1.2);
      const intensity = fadeIn * fadeOut;

      const wx = gameToWorldX(z.x);
      const wz = laneToWorldZ(z.laneOffset);
      const rx = z.radius * (FIELD_COLUMNS / GAME_WIDTH);
      const rz = laneToWorldZ(z.laneRadius);
      const centerGroundY = getTerrainWorldY ? getTerrainWorldY(sim, wx, wz) : 0.2;

      const elem = z.element || 'fire';
      const targetTex = elem === 'ice'
        ? this._texFrostGround
        : elem === 'poison'
          ? this._texPoisonGround
          : elem === 'thunder'
            ? this._texThunderGround
            : this._texScorchBurn;
      if (d.mat.map !== targetTex) {
        d.mat.map = targetTex;
        d.mat.needsUpdate = true;
      }

      d.decal.visible = true;
      d.decal.position.set(wx, centerGroundY + 0.10, wz);
      d.decal.scale.set(rx * 2.02, rz * 2.02, 1);
      d.mat.opacity = intensity * (0.78 + 0.14 * Math.sin(this.time * (elem === 'thunder' ? 18 : 7) + i * 1.7));

      const leanX = Math.max(-0.35, Math.min(0.35, wind * 0.08));
      const thunderStep = Math.floor(this.time * 16);
      for (let k = 0; k < clusterCount && dfIdx + 2 <= MAX_DRAGON_FIRES * 36; k++) {
        const frac = (k + 0.5) / clusterCount;
        const rNorm = Math.sqrt(frac) * 0.88;
        const ang = k * 2.39996 + i * 1.3;
        const px = wx + Math.cos(ang) * rx * rNorm;
        const pz = wz + Math.sin(ang) * rz * rNorm;
        const py = getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : centerGroundY;
        const edgeScale = 1.0 - rNorm * 0.35;

        if (elem === 'ice') {
          // Jagged 3D crystal ice spikes emerging from the frost patch
          const h = (0.75 + (k % 4) * 0.32) * edgeScale * intensity;
          const w = (0.34 + (k % 2) * 0.16) * edgeScale * (0.65 + 0.35 * intensity);
          const tilt = Math.sin(k * 2.1) * 0.22;
          dummy.position.set(px, py + h * 0.44, pz);
          dummy.rotation.set(tilt, ang, tilt * 0.7);
          dummy.scale.set(w, Math.max(0.08, h), w);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 2 === 0 ? 0x38bdf8 : 0x7dd3fc);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = Math.min(0.92, 0.82 * intensity);
          dfIdx++;

          const ih = h * 1.24;
          const iw = w * 0.52;
          dummy.position.set(px, py + ih * 0.46, pz);
          dummy.rotation.set(tilt, ang + 0.785, tilt * 0.7);
          dummy.scale.set(iw, Math.max(0.06, ih), iw);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(0xe0f2fe);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = Math.min(0.96, 0.90 * intensity);
          dfIdx++;
        } else if (elem === 'poison') {
          // Pulsating poison bubbles + rising toxic acid mist cubes
          const pulse = 0.78 + 0.32 * Math.sin(this.time * (5.2 + (k % 4)) + k * 1.9 + i);
          const bSize = (0.42 + (k % 3) * 0.16) * pulse * edgeScale * intensity;
          dummy.position.set(px, py + bSize * 0.35, pz);
          dummy.rotation.set(0, ang, 0);
          dummy.scale.set(bSize, Math.max(0.08, bSize * 0.75), bSize);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 2 === 0 ? 0x16a34a : 0x22c55e);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = Math.min(0.92, 0.82 * intensity);
          dfIdx++;

          const rise = ((this.time * 0.7 + k * 0.37) % 1);
          const mSize = (0.36 + (k % 2) * 0.18) * (1 - rise * 0.35) * intensity;
          dummy.position.set(px + leanX * rise * 1.2, py + 0.35 + rise * 1.85, pz);
          dummy.rotation.set(rise * 0.8, ang + rise, 0);
          dummy.scale.set(Math.max(0.06, mSize), Math.max(0.06, mSize * 0.85), Math.max(0.06, mSize));
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 2 === 0 ? 0xbef264 : 0x4ade80);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = Math.sin(rise * Math.PI) * 0.65 * intensity;
          dfIdx++;
        } else if (elem === 'thunder') {
          // Flickering high-voltage violet-white arcs snapping across the ground
          const activeArc = ((k + thunderStep) % 3) !== 0;
          if (!activeArc) continue;
          const jx = Math.sin(k * 4.7 + thunderStep * 2.3) * 0.45;
          const jz = Math.cos(k * 3.9 + thunderStep * 1.9) * 0.45;
          const h = (0.85 + Math.abs(Math.sin(k * 2.1 + thunderStep)) * 1.35) * edgeScale * intensity;
          const tiltZ = Math.sin(k * 5.3 + thunderStep) * 0.42;
          dummy.position.set(px + jx, py + h * 0.45, pz + jz);
          dummy.rotation.set(0.18, ang + thunderStep * 0.35, tiltZ);
          dummy.scale.set(0.16, Math.max(0.1, h), 0.16);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 2 === 0 ? 0x7c3aed : 0xa78bfa);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = 0.88 * intensity;
          dfIdx++;

          dummy.position.set(px + jx * 0.6, py + h * 0.52, pz + jz * 0.6);
          dummy.rotation.set(-0.15, ang - thunderStep * 0.4, -tiltZ * 0.7);
          dummy.scale.set(0.09, Math.max(0.08, h * 0.78), 0.09);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 2 === 0 ? 0xffffff : 0xe9d5ff);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = 0.96 * intensity;
          dfIdx++;
        } else {
          // 'fire': layered flickering voxel flames
          const flicker = 0.72 + 0.45 * Math.abs(Math.sin(this.time * (9.5 + (k % 5) * 1.4) + k * 2.1 + i));
          const h = (0.95 + (k % 3) * 0.38) * flicker * edgeScale * intensity;
          const w = (0.48 + (k % 2) * 0.18) * edgeScale * (0.65 + 0.35 * intensity);

          dummy.position.set(px + leanX * h * 0.4, py + h * 0.45, pz);
          dummy.rotation.set(0, ang, -leanX * 0.45);
          dummy.scale.set(w, Math.max(0.08, h), w);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 3 === 0 ? 0xea580c : 0xf97316);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = Math.min(0.95, 0.85 * intensity);
          dfIdx++;

          const ih = h * 0.58;
          const iw = w * 0.55;
          dummy.position.set(px + leanX * ih * 0.25, py + ih * 0.42, pz);
          dummy.rotation.set(0, ang + 0.785, -leanX * 0.25);
          dummy.scale.set(iw, Math.max(0.06, ih), iw);
          dummy.updateMatrix();
          mesh.setMatrixAt(dfIdx, dummy.matrix);
          col.setHex(k % 2 === 0 ? 0xfef08a : 0xfde047);
          mesh.setColorAt(dfIdx, col);
          mesh._alphas[dfIdx] = Math.min(0.98, 0.92 * intensity);
          dfIdx++;
        }
      }

      if (emitAmbient && intensity > 0.25) {
        const ra = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * 0.82;
        const sx = wx + Math.cos(ra) * rx * rr;
        const sz = wz + Math.sin(ra) * rz * rr;
        const sy = getTerrainWorldY ? getTerrainWorldY(sim, sx, sz) : centerGroundY;
        const spCol = elem === 'ice'
          ? SPARK_COLORS.ice
          : elem === 'poison'
            ? SPARK_COLORS.poison
            : elem === 'thunder'
              ? SPARK_COLORS.thunder
              : SPARK_COLORS.flame;
        this._spawnSparks(sx, sy + 0.25, sz, spCol, {
          count: 1,
          speed: elem === 'thunder' ? 4.2 : 2.2,
          lift: elem === 'ice' ? 1.8 : 3.6,
          gravity: elem === 'thunder' ? 2.4 : 1.5,
          life: elem === 'thunder' ? 0.3 : 0.45,
        });
        if (elem !== 'thunder' && Math.random() < 0.35 && this.smokePuffs.length < MAX_SMOKE) {
          const life = 0.9 + Math.random() * 0.5;
          this.smokePuffs.push({
            x: sx,
            y: sy + 0.65,
            z: sz,
            vx: wind * 0.35 + (Math.random() - 0.5) * 0.8,
            vy: elem === 'ice' ? 1.0 + Math.random() * 0.9 : 2.0 + Math.random() * 1.6,
            vz: (Math.random() - 0.5) * 0.8,
            life,
            maxLife: life,
            startSize: 0.32,
            endSize: 0.78,
            colorStart: elem === 'ice' ? 0xe0f2fe : elem === 'poison' ? 0x22c55e : 0x3f3f46,
            colorEnd: elem === 'ice' ? 0x7dd3fc : elem === 'poison' ? 0x14532d : 0x18181b,
            rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
            spin: (Math.random() - 0.5) * 1.2,
          });
        }
      }
    }

    if (emitAmbient && breathingOnTarget && !lowVfx) {
      const tx = gameToWorldX(sim.dragon.fireX);
      const tz = laneToWorldZ(sim.dragon.fireLane);
      const ty = getTerrainWorldY ? getTerrainWorldY(sim, tx, tz) : 0.2;
      const bElem = sim.dragon.fireElement || 'fire';
      const bCol = bElem === 'ice'
        ? SPARK_COLORS.ice
        : bElem === 'poison'
          ? SPARK_COLORS.poison
          : bElem === 'thunder'
            ? SPARK_COLORS.thunder
            : SPARK_COLORS.flame;
      this._spawnSparks(tx, ty + 0.35, tz, bCol, {
        count: 5,
        speed: 6.5,
        lift: 4.5,
        life: 0.35,
      });
    }

    this._flushInstanced(mesh, dfIdx, true, true);
  }

  _updateDragonSlayerVfx(sim, dt, getTerrainWorldY) {
    const mesh = this._slayerAuraMesh;
    if (!mesh) return;
    const dummy = this._dummy;
    const col = this._color;
    const lowVfx = this.qualityScale < 0.3;
    let idx = 0;

    // 1. Dragon death golden-violet pillar of light + rising square rings
    if (this._slayerBurst) {
      const b = this._slayerBurst;
      b.age += dt;
      if (b.age >= b.duration) {
        this._slayerBurst = null;
      } else {
        const p = b.age / b.duration;
        const fade = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.86);
        const h = 8 + Math.min(1, p * 2.4) * 32;
        const baseY = b.groundY;

        if (idx + 2 <= MAX_SLAYER_CUBES) {
          // Golden core beam
          const coreW = (1.6 + (1 - p) * 1.1) * fade;
          dummy.position.set(b.x, baseY + h * 0.5, b.z);
          dummy.rotation.set(0, this.time * 1.2, 0);
          dummy.scale.set(Math.max(0.08, coreW), h, Math.max(0.08, coreW));
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(0xfef08a);
          mesh.setColorAt(idx, col);
          mesh._alphas[idx] = fade * 0.62;
          idx++;

          // Outer violet halo beam
          const outerW = coreW * 1.75;
          dummy.position.set(b.x, baseY + h * 0.45, b.z);
          dummy.rotation.set(0, -this.time * 0.9, 0);
          dummy.scale.set(Math.max(0.1, outerW), h * 0.88, Math.max(0.1, outerW));
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(0xe879f9);
          mesh.setColorAt(idx, col);
          mesh._alphas[idx] = fade * 0.28;
          idx++;
        }

        // 3 rising expanding square golden rings around the pillar
        for (let r = 0; r < 3; r++) {
          const rp = (p + r * 0.22) % 1;
          const ry = baseY + rp * 26;
          const rad = 2.6 + rp * 6.4;
          const rAlpha = Math.sin(rp * Math.PI) * fade * 0.85;
          if (rAlpha <= 0.04) continue;
          const angle = this.time * (r % 2 === 0 ? 1.8 : -1.8) + r;
          for (let s = 0; s < 4 && idx < MAX_SLAYER_CUBES; s++) {
            const a = angle + s * Math.PI * 0.5;
            dummy.position.set(b.x + Math.cos(a) * rad, ry, b.z + Math.sin(a) * rad);
            dummy.rotation.set(0, -a, 0);
            dummy.scale.set(0.26, 0.22, rad * 2.0);
            dummy.updateMatrix();
            mesh.setMatrixAt(idx, dummy.matrix);
            col.setHex(r === 1 ? 0xf0abfc : 0xfbbf24);
            mesh.setColorAt(idx, col);
            mesh._alphas[idx] = rAlpha;
            idx++;
          }
        }
      }
    }

    // 2. Flying dragon-blood soul orbs infusing castle & army
    for (let i = this._slayerOrbs.length - 1; i >= 0; i--) {
      const orb = this._slayerOrbs[i];
      orb.age += dt;
      const p = Math.min(1, orb.age / orb.duration);
      const x = THREE.MathUtils.lerp(orb.sx, orb.tx, p);
      const z = THREE.MathUtils.lerp(orb.sz, orb.tz, p);
      const y = THREE.MathUtils.lerp(orb.sy, orb.ty, p) + 4 * orb.arc * p * (1 - p);

      if (p >= 1) {
        if (orb.isCastle) {
          this.spawnWardRing(orb.tx, orb.ty, orb.tz, 0xfbbf24, 8.5, { duration: 0.9, angle: Math.PI / 4, spin: 1.0 });
          this._spawnSparks(orb.tx, orb.ty, orb.tz, SPARK_COLORS.critical, { count: 18, speed: 8.5, lift: 5.5, life: 0.85 });
          this.spawnIconParticles(orb.tx, orb.ty + 0.5, orb.tz, 'enchant', 6, { colorHex: 0xfef08a, spread: 3.0, scale: 0.9, vyBase: 2.2 });
        } else {
          this.spawnWardRing(orb.tx, orb.ty - 0.6, orb.tz, 0xfbbf24, 2.6, { duration: 0.55, spin: 1.2 });
          this._spawnSparks(orb.tx, orb.ty, orb.tz, SPARK_COLORS.critical, { count: 6, speed: 5.5, lift: 3.0, life: 0.55 });
          this.spawnIconParticles(orb.tx, orb.ty, orb.tz, 'enchant', 2, { colorHex: 0xfef08a, spread: 1.0, scale: 0.65, vyBase: 1.4, duration: 0.65 });
        }
        this._slayerOrbs.splice(i, 1);
        continue;
      }

      if (idx + 2 <= MAX_SLAYER_CUBES) {
        const coreSize = orb.isCastle ? 1.15 : 0.62;
        dummy.position.set(x, y, z);
        dummy.rotation.set(this.time * 6 + i, this.time * 5, 0);
        dummy.scale.setScalar(coreSize);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xfef08a);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.95;
        idx++;

        dummy.position.set(x, y, z);
        dummy.rotation.set(-this.time * 4, this.time * 3.5 + i, 0.785);
        dummy.scale.setScalar(coreSize * 1.55);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(orb.isCastle ? 0xe879f9 : 0xfbbf24);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.45;
        idx++;
      }

      orb.trailAccum += dt;
      if (!lowVfx && orb.trailAccum >= 0.06 && this.sparks.length < MAX_SPARKS - 10) {
        orb.trailAccum = 0;
        this._spawnSparks(x, y, z, SPARK_COLORS.critical, { count: 1, speed: 1.2, lift: 0.8, life: 0.3, gravity: 0.4 });
      }
    }

    // 3. Persistent 90s golden-violet ground auras on buffed army + castle crown
    const buff = sim?.dragonSlayerBuff;
    const side = buff?.side;
    const timer = buff?.timer ?? 0;
    if (timer > 0 && (side === 0 || side === 1)) {
      let fade = Math.min(1, timer / 1.5);
      if (timer < 8) fade *= 0.55 + 0.45 * Math.sin(this.time * 10);

      // Castle crown above winning side's keep
      const castleX = typeof sim.getCastleX === 'function' ? sim.getCastleX(side === 0) : (side === 0 ? 30 : 370);
      const castleWx = gameToWorldX(castleX);
      const castleTopY = (getTerrainWorldY ? getTerrainWorldY(sim, castleWx, 0) : 5.5) + 18.5;
      const crownRad = 4.6;
      const crownSpin = this.time * 1.3;
      for (let s = 0; s < 8 && idx < MAX_SLAYER_CUBES; s++) {
        const a = crownSpin + (s / 8) * Math.PI * 2;
        const yOff = (s % 2 === 0 ? 0.35 : -0.35) + Math.sin(this.time * 3.5 + s) * 0.25;
        dummy.position.set(castleWx + Math.cos(a) * crownRad, castleTopY + yOff, Math.sin(a) * crownRad);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.32, 0.24, 2.8);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(s % 2 === 0 ? 0xfbbf24 : 0xe879f9);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.78 * fade;
        idx++;
      }
      for (let k = 0; k < 4 && idx < MAX_SLAYER_CUBES; k++) {
        const a = -this.time * 1.9 + k * Math.PI * 0.5;
        dummy.position.set(castleWx + Math.cos(a) * (crownRad * 0.85), castleTopY + 1.4 + Math.sin(this.time * 4.2 + k) * 0.45, Math.sin(a) * (crownRad * 0.85));
        dummy.rotation.set(0.785, a, 0.785);
        dummy.scale.setScalar(0.55);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xfef08a);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.92 * fade;
        idx++;
      }

      // Ground halo beneath every alive buffed unit (including newly recruited units)
      const team = side === 0 ? (sim.leftTeam || []) : (sim.rightTeam || []);
      const segs = lowVfx ? 2 : 4;
      const emitAmbient = (this._slayerAmbientAccum += dt) >= 0.11 && !lowVfx && this.sparks.length < MAX_SPARKS - 12;
      if (emitAmbient) this._slayerAmbientAccum = 0;
      let ambientEmitted = 0;

      for (let i = 0; i < team.length; i++) {
        const u = team[i];
        if (!u?.alive || u.garrisonSlot >= 0 || u.spectating) continue;
        const ux = gameToWorldX(u.x);
        const uz = laneToWorldZ(u.laneOffset + (u.tornado?.drift ?? 0));
        const isRider = u.role === Role.DragonRider;
        const uy = isRider
          ? gameToWorldY(u.flightY ?? 120) - 0.6
          : (getTerrainWorldY ? getTerrainWorldY(sim, ux, uz) : 0.2) + 0.14 + (u.tornado?.lift ?? 0) * 0.2;
        const rad = u.isTroll ? 1.85 : isRider ? 1.65 : u.role === Role.Cavalry ? 1.30 : 0.95;
        const spin = this.time * 2.1 + (u.spawnSerial ?? i) * 0.7;

        for (let s = 0; s < segs && idx < MAX_SLAYER_CUBES; s++) {
          const a = spin + (s / segs) * Math.PI * 2;
          dummy.position.set(ux + Math.cos(a) * rad, uy, uz + Math.sin(a) * rad);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(0.18, 0.10, rad * 1.15);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(s === 3 ? 0xe879f9 : s % 2 === 0 ? 0xfbbf24 : 0xfef08a);
          mesh.setColorAt(idx, col);
          mesh._alphas[idx] = 0.72 * fade;
          idx++;
        }

        if (emitAmbient && ambientEmitted < 5 && ((i + this._slayerUnitCursor) % Math.max(1, Math.floor(team.length / 6)) === 0)) {
          this._spawnSparks(ux + (Math.random() - 0.5) * rad, uy + 0.2, uz + (Math.random() - 0.5) * rad * 0.7, SPARK_COLORS.critical, {
            count: 1, speed: 0.9, lift: 2.2, life: 0.42, gravity: -0.4,
          });
          ambientEmitted++;
        }
      }
      if (emitAmbient) {
        this._slayerUnitCursor = (this._slayerUnitCursor + 3) % Math.max(1, team.length);
      }
    }

    this._flushInstanced(mesh, idx, true, true);
  }

  _updateDragonSwoopVfx(sim, dt, getTerrainWorldY) {
    const mesh = this._swoopCubeMesh;
    if (!mesh) return;
    const dummy = this._dummy;
    const col = this._color;
    const lowVfx = this.qualityScale < 0.3;
    let idx = 0;

    const dragon = sim?.dragon;
    const swoopPhase = dragon?.alive ? (dragon.swoopPhase ?? 'idle') : 'idle';
    const isTelegraph = swoopPhase === 'telegraph';
    const isDive = swoopPhase === 'dive';
    const isPullout = swoopPhase === 'pullout';

    this._swoopTrailAccum += dt;
    const emitTrail = this._swoopTrailAccum >= 0.045;
    if (emitTrail) this._swoopTrailAccum = 0;

    // 1. Telegraph / dive ground lock-on ellipse matching actual swoop radius
    if (isTelegraph || isDive) {
      const cx = gameToWorldX(dragon.swoopX ?? 200);
      const cz = laneToWorldZ(dragon.swoopLane ?? 0);
      const rx = (dragon.swoopRadius ?? 72) * (FIELD_COLUMNS / GAME_WIDTH);
      const rz = laneToWorldZ(dragon.swoopLaneRadius ?? 24);
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 16);

      const outerSegs = 20;
      for (let i = 0; i < outerSegs && idx < MAX_SWOOP_CUBES; i++) {
        const a = (i / outerSegs) * Math.PI * 2 + this.time * 0.45;
        const px = cx + Math.cos(a) * rx;
        const pz = cz + Math.sin(a) * rz;
        const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.14;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.28, 0.18, Math.max(0.9, rx * 0.18));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(i % 2 === 0 ? 0xe879f9 : 0xf0abfc);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = (isDive ? 0.85 : 0.58) * pulse;
        idx++;
      }

      const shrink = isDive
        ? 0.22 + 0.22 * (Math.sin(this.time * 22) * 0.5 + 0.5)
        : 0.35 + 0.65 * Math.min(1, (dragon.swoopPhaseTimer ?? 0) / 0.55);
      const innerSegs = 14;
      for (let i = 0; i < innerSegs && idx < MAX_SWOOP_CUBES; i++) {
        const a = (i / innerSegs) * Math.PI * 2 - this.time * 1.1;
        const px = cx + Math.cos(a) * rx * shrink;
        const pz = cz + Math.sin(a) * rz * shrink;
        const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.2;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, -a, 0);
        dummy.scale.set(0.24, 0.16, Math.max(0.65, rx * shrink * 0.24));
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xfdf4ff);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.72 * pulse;
        idx++;
      }

      // Center cross marker
      const cy = (getTerrainWorldY ? getTerrainWorldY(sim, cx, cz) : 0.2) + 0.22;
      for (let k = 0; k < 2 && idx < MAX_SWOOP_CUBES; k++) {
        dummy.position.set(cx, cy, cz);
        dummy.rotation.set(0, k * Math.PI * 0.5 + this.time * 1.5, 0);
        dummy.scale.set(2.4 * pulse, 0.18, 0.28);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(0xf5d0fe);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = 0.85;
        idx++;
      }

      if (emitTrail && isDive && !lowVfx) {
        const dx = gameToWorldX(dragon.x);
        const dy = gameToWorldY(dragon.y);
        const dz = laneToWorldZ(dragon.laneOffset);
        const dir = dragon.swoopDir || 1;
        for (const side of [-1, 1]) {
          this._spawnSparks(dx, dy, dz + side * 6.5, SPARK_COLORS.dragon, {
            count: 2, direction: -dir, speed: 5.5, spread: 0.45, lift: 0.8, stretch: 3.4, life: 0.34, gravity: 0.6,
          });
        }
        const ga = Math.random() * Math.PI * 2;
        const gr = Math.sqrt(Math.random()) * 0.75;
        const gx = cx + Math.cos(ga) * rx * gr;
        const gz = cz + Math.sin(ga) * rz * gr;
        const gy = getTerrainWorldY ? getTerrainWorldY(sim, gx, gz) : 0.2;
        this._spawnSparks(gx, gy + 0.25, gz, SPARK_COLORS.wind, {
          count: 1, speed: 2.0, lift: 2.6, life: 0.3, gravity: 1.0,
        });
      }
    } else if (emitTrail && isPullout && !lowVfx) {
      const dx = gameToWorldX(dragon.x);
      const dy = gameToWorldY(dragon.y);
      const dz = laneToWorldZ(dragon.laneOffset);
      const dir = dragon.swoopDir || 1;
      for (const side of [-1, 1]) {
        this._spawnSparks(dx - dir * 1.5, dy - 1.0, dz + side * 5.0, SPARK_COLORS.dragon, {
          count: 1, direction: -dir, speed: 4.5, spread: 0.6, lift: -1.8, stretch: 2.8, life: 0.28, gravity: 0.5,
        });
      }
    }

    // 2. Ground shockwaves + rising 3D spiral wind ribbons for active swoop waves
    for (let w = this._swoopWaves.length - 1; w >= 0; w--) {
      const wave = this._swoopWaves[w];
      wave.age += dt;
      if (wave.age >= wave.duration) {
        this._swoopWaves.splice(w, 1);
        continue;
      }
      const p = wave.age / wave.duration;

      // Primary expanding shockwave ring
      if (p < 0.65) {
        const sp = p / 0.65;
        const exp = 0.14 + 0.92 * (1 - (1 - sp) ** 2);
        const segs = 22;
        const alpha = (1 - sp) * 0.9;
        for (let i = 0; i < segs && idx < MAX_SWOOP_CUBES; i++) {
          const a = (i / segs) * Math.PI * 2;
          const px = wave.x + Math.cos(a) * wave.rx * exp;
          const pz = wave.z + Math.sin(a) * wave.rz * exp;
          const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.35 + sp * 0.9;
          dummy.position.set(px, py, pz);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(0.38, 0.35 * (1 - sp * 0.5), Math.max(0.9, wave.rx * exp * 0.22));
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(i % 2 === 0 ? 0xf5f3ff : 0xe879f9);
          mesh.setColorAt(idx, col);
          mesh._alphas[idx] = alpha;
          idx++;
        }
      }

      // Secondary delayed dust wind wave
      const dp = (wave.age - 0.08) / (wave.duration * 0.55);
      if (dp > 0 && dp < 1) {
        const exp = 0.12 + 0.85 * (1 - (1 - dp) ** 2);
        const segs = 16;
        const alpha = (1 - dp) * 0.62;
        for (let i = 0; i < segs && idx < MAX_SWOOP_CUBES; i++) {
          const a = (i / segs) * Math.PI * 2 + 0.2;
          const px = wave.x + Math.cos(a) * wave.rx * exp;
          const pz = wave.z + Math.sin(a) * wave.rz * exp;
          const py = (getTerrainWorldY ? getTerrainWorldY(sim, px, pz) : 0.2) + 0.24 + dp * 0.6;
          dummy.position.set(px, py, pz);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(0.55, 0.42 * (1 - dp * 0.4), Math.max(1.0, wave.rx * exp * 0.26));
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(0xd6c7b2);
          mesh.setColorAt(idx, col);
          mesh._alphas[idx] = alpha;
          idx++;
        }
      }

      // 3D spiral rising wind ribbons up to ~24 world units
      const ribbons = lowVfx ? 22 : 44;
      const baseGroundY = getTerrainWorldY ? getTerrainWorldY(sim, wave.x, wave.z) : 0.2;
      for (let i = 0; i < ribbons && idx < MAX_SWOOP_CUBES; i++) {
        const phase = i / ribbons;
        const heightNorm = Math.min(1, p * 1.18 + phase * 0.32 - 0.12);
        if (heightNorm <= 0 || heightNorm >= 1) continue;
        const a = phase * Math.PI * 2 * 3 + wave.age * 5.2 * wave.dir;
        const rScale = 0.28 + 0.66 * (0.35 + 0.65 * Math.sin(heightNorm * Math.PI * 0.85));
        const px = wave.x + Math.cos(a) * wave.rx * rScale;
        const pz = wave.z + Math.sin(a) * wave.rz * rScale;
        const py = baseGroundY + 0.8 + heightNorm * 24;
        const fade = Math.sin(heightNorm * Math.PI) * (1 - p * 0.72);
        if (fade <= 0.04) continue;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0.18, -a, 0.22 * wave.dir);
        dummy.scale.set(0.28 + fade * 0.24, 0.22 + fade * 0.18, 1.55 + heightNorm * 1.8);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        col.setHex(i % 3 === 0 ? 0xf5f3ff : i % 3 === 1 ? 0xddd6fe : 0xe879f9);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = Math.min(0.88, fade * 0.88);
        idx++;
      }
    }

    // 3. Throttled wind-streak trails beneath airborne swooped victims
    if (emitTrail && !lowVfx && this.sparks.length < MAX_SPARKS - 12) {
      const left = sim?.leftTeam || [];
      const right = sim?.rightTeam || [];
      const total = left.length + right.length;
      if (total > 0) {
        let emitted = 0;
        for (let step = 0; step < total && emitted < 6; step++) {
          const pos = (this._swoopVictimCursor + step) % total;
          const unit = pos < left.length ? left[pos] : right[pos - left.length];
          if (!unit?.alive || !(unit.tornado?.bossSwoop > 0) || unit.tornado.lift <= 3) continue;
          const ux = gameToWorldX(unit.x);
          const uy = gameToWorldY(unit.groundY) + unit.tornado.lift * 0.2;
          const uz = laneToWorldZ(unit.laneOffset + unit.tornado.drift);
          this._spawnSparks(ux, uy - 0.35, uz, pos % 2 === 0 ? SPARK_COLORS.wind : SPARK_COLORS.dragon, {
            count: 1, speed: 1.8, lift: -1.5, stretch: 2.2, life: 0.28, gravity: 0.4,
          });
          emitted++;
        }
        this._swoopVictimCursor = (this._swoopVictimCursor + 7) % total;
      }
    }

    this._flushInstanced(mesh, idx, true, true);
  }

  _updateTornadoParticles(sim, getTerrainWorldY) {
    const along = (index, step) => (index * step) % 1;
    const tau = Math.PI * 2;
    const dummy = this._dummy;
    for (const [index, { wind, debris }] of this.tornadoPool.entries()) {
      const vortex = sim.tornadoes?.[index];
      if (!vortex?.active) {
        wind.count = debris.count = 0;
        continue;
      }
      const x = gameToWorldX(vortex.x);
      const groundY = getTerrainWorldY ? getTerrainWorldY(sim, x, 0) : 5.5;
      const strength = THREE.MathUtils.clamp(Math.min((vortex.maxLife - vortex.life) * 2.3, vortex.life / 0.85), 0.06, 1);
      const phase = vortex.phase;
      wind.count = Math.round(MAX_TORNADO_PLUMES * this.qualityScale);
      debris.count = Math.round(MAX_TORNADO_DEBRIS * this.qualityScale);
      for (let i = 0; i < wind.count; i++) {
        const height = (along(i, 0.61803399) + phase * (0.031 + along(i, 0.413543) * 0.017)) % 1;
        const a = phase * 0.86 - height * 12 + (i % 5) * tau / 5 + along(i, 0.75487766) * 1.25;
        const radius = (1.65 + 8.4 * height ** 1.55) * (0.72 + 0.44 * along(i, 0.56984029));
        const lean = height ** 1.3;
        const curl = Math.sin(phase * 0.26 + height * 3.4) * lean;
        const size = (0.45 + along(i, 0.381966) * 0.7) * Math.min(1, height * 15, (1 - height) * 9) * strength;
        dummy.position.set(x + Math.cos(a) * radius + vortex.vx * 0.15 * lean + curl * 2.5,
          groundY + height * 31 * (0.65 + 0.35 * strength), Math.sin(a) * radius + curl * 1.7);
        dummy.rotation.set(0.09, -a - Math.PI / 2, 0.16);
        dummy.scale.set(size * (2.1 + height * 2.8), size * (0.6 + height), size * (0.55 + height));
        dummy.updateMatrix();
        wind.setMatrixAt(i, dummy.matrix);
      }
      for (let i = 0; i < debris.count; i++) {
        const age = (along(i, 0.61803399) + phase * (0.067 + along(i, 0.381966) * 0.037)) % 1;
        const a = along(i, 0.75487766) * tau + phase * 1.44 - age * 3;
        const sweep = i % 3 === 0;
        const radius = sweep ? 3.3 + age * 5.2 : (5.8 - age * 3.4) * (0.5 + along(i, 0.56984029) * 0.65);
        const dx = Math.cos(a) * radius;
        const z = Math.sin(a) * radius;
        const y = sweep && getTerrainWorldY ? getTerrainWorldY(sim, x + dx, z) : groundY;
        const size = (0.18 + along(i, 0.46557123) * 0.58) * Math.sin(age * Math.PI) * strength;
        dummy.position.set(x + dx, y + 0.12 + (sweep ? Math.sin(age * Math.PI) * 1.1 : age * 18), z);
        dummy.rotation.set(sweep ? 0 : a * 0.64, -a - Math.PI / 2, sweep ? 0 : a * 0.38);
        dummy.scale.set(size * (sweep ? 4.9 : 1.35), size * (sweep ? 0.52 : 0.85), size);
        dummy.updateMatrix();
        debris.setMatrixAt(i, dummy.matrix);
      }
      this._flushInstanced(wind, wind.count);
      this._flushInstanced(debris, debris.count);
    }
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

    // 1. Update pooled voxel particles (sim.particles + local debris bursts)
    let pIdx = 0;
    const simParticles = sim.particles || [];
    for (let i = 0; i < simParticles.length && pIdx < MAX_PARTICLES; i++) {
      const p = simParticles[i];
      if (!p || !p.active || (p.ttl ?? 0) <= 0) continue;
      const wx = gameToWorldX(p.x ?? 200);
      const wy = gameToWorldY(p.y ?? 250);
      const wz = laneToWorldZ(p.laneOffset ?? 0);
      const ratio = Math.max(0.2, Math.min(1, p.ttl / 0.55));
      const sc = 0.85 * ratio;
      this._dummy.position.set(wx, wy, wz);
      this._dummy.rotation.set(this.time * 4 + i, this.time * 3, 0);
      this._dummy.scale.setScalar(sc);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(pIdx, this._dummy.matrix);
      this._color.set(this._normalizeColor(p.color));
      this.particleMesh.setColorAt(pIdx, this._color);
      pIdx++;
    }

    for (let i = this.localParticles.length - 1; i >= 0; i--) {
      const lp = this.localParticles[i];
      lp.life -= dt;
      if (lp.life <= 0) {
        _swapPop(this.localParticles, i);
        continue;
      }
      lp.vy -= 18 * dt;
      lp.x += lp.vx * dt;
      lp.y += lp.vy * dt;
      lp.z += lp.vz * dt;
      const groundY = getTerrainWorldY ? getTerrainWorldY(sim, lp.x, lp.z) : 0.1;
      if (lp.y < groundY) {
        lp.y = groundY;
        lp.vy *= -0.35;
        lp.vx *= 0.72;
        lp.vz *= 0.72;
      }
      if (pIdx < MAX_PARTICLES) {
        const sc = lp.size * Math.max(0.15, lp.life / lp.maxLife);
        this._dummy.position.set(lp.x, lp.y, lp.z);
        this._dummy.rotation.set(lp.life * 5, lp.life * 4, 0);
        this._dummy.scale.setScalar(sc);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(pIdx, this._dummy.matrix);
        this._color.setHex(lp.color);
        this.particleMesh.setColorAt(pIdx, this._color);
        pIdx++;
      }
    }

    this._flushInstanced(this.particleMesh, pIdx, true);

    // 1b. Animate blocky pixel sparks, flames & End-purple breath cubes
    let sIdx = 0;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        _swapPop(this.sparks, i);
        continue;
      }
      const dragFactor = Math.max(0, 1 - sp.drag * dt);
      sp.vx *= dragFactor;
      sp.vz *= dragFactor;
      sp.vy = sp.vy * dragFactor - sp.gravity * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      const groundY = getTerrainWorldY ? getTerrainWorldY(sim, sp.x, sp.z) : 0.1;
      if (sp.y < groundY) {
        sp.y = groundY;
        sp.vy *= -0.35;
        sp.vx *= 0.72;
        sp.vz *= 0.72;
      }
      if (sIdx < MAX_SPARKS) {
        const p = 1 - sp.life / sp.maxLife;
        const sc = sp.size * Math.max(0.12, 1 - p * 0.8);
        this._dummy.position.set(sp.x, sp.y, sp.z);
        if (sp.stretch > 1.1) {
          this._velDir.set(sp.vx, sp.vy, sp.vz);
          if (this._velDir.lengthSq() > 0.0001) {
            this._velDir.normalize();
            this._quat.setFromUnitVectors(this._up, this._velDir);
            this._dummy.quaternion.copy(this._quat);
          } else {
            this._dummy.quaternion.identity();
          }
          this._dummy.scale.set(sc, sc * sp.stretch, sc);
        } else {
          this._dummy.rotation.set(0, sp.life * 3, 0);
          this._dummy.scale.setScalar(sc);
        }
        this._dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(sIdx, this._dummy.matrix);
        if (p < 0.45) {
          this._color.setHex(sp.colorStart);
          this._tmpColor.setHex(sp.colorMid);
          this._color.lerp(this._tmpColor, p / 0.45);
        } else {
          this._color.setHex(sp.colorMid);
          this._tmpColor2.setHex(sp.colorEnd);
          this._color.lerp(this._tmpColor2, (p - 0.45) / 0.55);
        }
        this.sparkMesh.setColorAt(sIdx, this._color);
        sIdx++;
      }
    }
    this._flushInstanced(this.sparkMesh, sIdx, true);

    // 1c. Animate chunky Minecraft TNT smoke & fire cubes
    let mIdx = 0;
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sm = this.smokePuffs[i];
      sm.life -= dt;
      if (sm.life <= 0) {
        _swapPop(this.smokePuffs, i);
        continue;
      }
      const p = 1 - sm.life / sm.maxLife;
      const damp = Math.max(0, 1 - 1.1 * dt);
      sm.vx *= damp;
      sm.vy *= Math.max(0, 1 - 0.65 * dt);
      sm.vz *= damp;
      sm.x += (sm.vx + wind * 0.65) * dt;
      sm.y += sm.vy * dt;
      sm.z += sm.vz * dt;
      sm.rot += sm.spin * dt;
      if (mIdx < MAX_SMOKE) {
        const taper = p > 0.72 ? Math.max(0.08, 1 - (p - 0.72) / 0.28) : 1;
        const sc = (sm.startSize + (sm.endSize - sm.startSize) * p) * taper;
        this._dummy.position.set(sm.x, sm.y, sm.z);
        this._dummy.rotation.set(sm.rot, sm.rot * 0.7, 0);
        this._dummy.scale.setScalar(sc);
        this._dummy.updateMatrix();
        this.smokeMesh.setMatrixAt(mIdx, this._dummy.matrix);
        this._color.setHex(sm.colorStart);
        this._tmpColor.setHex(sm.colorEnd);
        this._color.lerp(this._tmpColor, Math.min(1, p * 1.4));
        this.smokeMesh.setColorAt(mIdx, this._color);
        mIdx++;
      }
    }
    this._flushInstanced(this.smokeMesh, mIdx, true);

    // 2. Track sim.blasts TTLs (events already emitted by _spawnBlast in simulation.js)
    if (Array.isArray(sim.blasts)) {
      for (let i = 0; i < sim.blasts.length && i < this._prevBlastTtls.length; i++) {
        this._prevBlastTtls[i] = sim.blasts[i]?.ttl ?? 0;
      }
    }

    // Animate layered expanding voxel cube blasts (batched InstancedMesh)
    const dummy = this._dummy;
    const col = this._color;
    const blastCubes = this._blastCubeMesh;
    const blastBars = this._blastBarMesh;
    let bcIdx = 0;
    let bbIdx = 0;
    const pushBlastCube = (x, y, z, ry, sx, sy, sz, hex, alpha) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      blastCubes.setMatrixAt(bcIdx, dummy.matrix);
      col.setHex(hex);
      blastCubes.setColorAt(bcIdx, col);
      blastCubes._alphas[bcIdx] = alpha;
      bcIdx++;
    };
    const pushSquareBars = (mesh, startIdx, cx, cy, cz, rx, ry, rz, sx, sy, sz, hex, alpha) => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const lenX = sx * 2;
      const lenZ = sz * 2;
      let idx = startIdx;
      col.setHex(hex);
      // 4 bars: top(-z), bottom(+z), left(-x), right(+x) in local space, rotated by ry
      const defs = [
        [0, -sz, lenX, 0],
        [0, sz, lenX, 0],
        [-sx, 0, lenZ, Math.PI * 0.5],
        [sx, 0, lenZ, Math.PI * 0.5],
      ];
      for (let d = 0; d < 4; d++) {
        const lx = defs[d][0];
        const lz = defs[d][1];
        const barLen = defs[d][2];
        const barRotY = defs[d][3];
        if (rz === 0) {
          const wx = cx + lx * cosY + lz * sinY;
          const wz = cz - lx * sinY + lz * cosY;
          dummy.position.set(wx, cy, wz);
          dummy.rotation.set(rx, ry + barRotY, 0);
          dummy.scale.set(barLen, sy, 1);
        } else {
          dummy.position.set(cx, cy + lx, cz + lz);
          dummy.rotation.set(rx, ry + barRotY, rz);
          dummy.scale.set(barLen, sy, 1);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        mesh.setColorAt(idx, col);
        mesh._alphas[idx] = alpha;
        idx++;
      }
      return idx;
    };

    for (let i = 0; i < this.blasts.length; i++) {
      const b = this.blasts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.duration) {
        b.active = false;
        continue;
      }
      const p = b.age / b.duration;
      const ease = 1 - Math.pow(1 - p, 3);
      if (p < 0.32) {
        const fp = p / 0.32;
        const fs = Math.max(0.2, b.maxRadius * 1.15 * Math.min(1, fp * 2.4));
        pushBlastCube(b.x, b.y, b.z, 0, fs, fs, fs, b.colFlash, Math.pow(1 - fp, 2));
      }

      const cs = Math.max(0.2, b.maxRadius * 1.05 * ease);
      pushBlastCube(b.x, b.y + b.maxRadius * 0.25 * p, b.z, Math.PI * 0.25, cs, cs, cs, b.colCore, Math.pow(1 - p, 1.45) * 0.92);

      const os = Math.max(0.2, b.maxRadius * 1.42 * ease);
      pushBlastCube(b.x, b.y + b.maxRadius * 0.32 * p, b.z, 0, os, os, os, b.colOuter, Math.pow(1 - p, 1.15) * 0.75);

      const pw = Math.max(0.2, b.maxRadius * 0.68 * ease);
      const ph = Math.max(0.2, b.maxRadius * 1.35 * ease);
      pushBlastCube(b.x, b.y + b.maxRadius * 0.65 * ease, b.z, 0, pw, ph, pw, b.colPlume, Math.pow(1 - p, 1.3) * 0.72);

      const r1 = Math.max(0.2, b.maxRadius * 1.45 * ease);
      bbIdx = pushSquareBars(blastBars, bbIdx, b.x, b.y, b.z, 0, 0, 0, r1, 1, r1, b.colRing, (1 - p) * 0.9);

      const r2 = Math.max(0.2, b.maxRadius * 1.18 * ease);
      bbIdx = pushSquareBars(blastBars, bbIdx, b.x, b.y, b.z, 0, Math.PI * 0.25, 0, r2, 1, r2, b.colRing2, Math.pow(1 - p, 1.2) * 0.75);
    }
    this._flushInstanced(blastCubes, bcIdx, true, true);
    this._flushInstanced(blastBars, bbIdx, true, true);

    // Animate dynamic explosion point lights
    const lightCap = this._syncBlastLightCap();
    for (let i = 0; i < lightCap; i++) {
      const l = this.blastLights[i];
      if (!l.active) continue;
      l.age += dt;
      if (l.age >= l.duration) {
        l.active = false;
        l.light.intensity = 0;
        continue;
      }
      const p = l.age / l.duration;
      l.light.intensity = l.peakIntensity * Math.pow(1 - p, 2);
    }

    // Animate blocky craters + batched rubble cubes
    const rubbleMesh = this._craterRubbleMesh;
    let crIdx = 0;
    for (let i = 0; i < this.craters.length; i++) {
      const c = this.craters[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.duration) {
        c.active = false;
        c.decal.visible = false;
        continue;
      }
      const remain = c.duration - c.age;
      const fade = remain < 2.5 ? Math.max(0, remain / 2.5) : 1;
      if (remain < 2.5) {
        c.decalMat.opacity = 0.9 * fade;
      }
      if (getTerrainWorldY) {
        const gy = getTerrainWorldY(sim, c.x, c.z);
        c.y = gy;
        c.decal.position.y = gy + 0.08;
      }
      const rAlpha = 0.95 * fade;
      for (let r = 0; r < c.rubble.length; r++) {
        const rb = c.rubble[r];
        dummy.position.set(c.x + rb.dx, c.y + rb.dy, c.z + rb.dz);
        dummy.rotation.set(0, rb.ry, 0);
        dummy.scale.set(rb.sx, rb.sy, rb.sz);
        dummy.updateMatrix();
        rubbleMesh.setMatrixAt(crIdx, dummy.matrix);
        col.setHex(rb.color);
        rubbleMesh.setColorAt(crIdx, col);
        rubbleMesh._alphas[crIdx] = rAlpha;
        crIdx++;
      }
    }
    this._flushInstanced(rubbleMesh, crIdx, true, true);

    // Animate expanding square voxel ward / heal frames (batched InstancedMesh)
    const wardMesh = this._wardBarMesh;
    let wbIdx = 0;
    for (let i = 0; i < this.wardRings.length; i++) {
      const w = this.wardRings[i];
      if (!w.active) continue;
      w.age += dt;
      if (w.age >= w.duration) {
        w.active = false;
        continue;
      }
      const p = w.age / w.duration;
      const expansion = 1 - (1 - p) ** 2;
      const sc = THREE.MathUtils.lerp(0.35, w.maxRadius, expansion);
      const ry = w.startAngle + p * w.spin;
      const rz = w.vertical ? Math.PI * 0.5 : 0;
      const alpha = (1 - p) ** 1.5 * 0.82;
      wbIdx = pushSquareBars(wardMesh, wbIdx, w.x, w.y, w.z, 0, ry, rz, sc, 1 - p * 0.75, sc, w.color, alpha);
    }
    this._flushInstanced(wardMesh, wbIdx, true, true);

    // Animate floating 16x16 pixel-art Minecraft potion / enchantment / flame / dragon breath sprites
    for (let i = 0; i < this.iconSprites.length; i++) {
      const sp = this.iconSprites[i];
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.duration) {
        sp.active = false;
        sp.sprite.visible = false;
        continue;
      }
      const p = sp.age / sp.duration;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      sp.sprite.position.set(
        sp.x + Math.sin(this.time * 6 + sp.phase) * 0.14,
        sp.y,
        sp.z
      );
      const sc = sp.baseScale * (p < 0.2 ? 0.6 + p * 2.0 : Math.max(0.2, 1.0 - (p - 0.2) * 0.7));
      sp.sprite.scale.setScalar(sc);
      sp.mat.opacity = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
    }

    // Process staggered castle collapse aftershock waves
    for (let i = this._collapseWaves.length - 1; i >= 0; i--) {
      const wave = this._collapseWaves[i];
      // Cancel pending collapse waves if a new round restored castle HP
      if (sim.castleHp && (sim.castleHp[wave.side] ?? 0) > 0) {
        this._collapseWaves.splice(i, 1);
        continue;
      }
      wave.delay -= dt;
      if (wave.delay <= 0) {
        this._spawnCastleCollapseWave(wave.wx, wave.groundY, wave.wz, wave.side, wave.scale);
        this._collapseWaves.splice(i, 1);
      }
    }

    // Lightweight ongoing crumble dust & smoke cubes rising from damaged/collapsed castles
    this._crumbleSmokeAccum += dt;
    if (this._crumbleSmokeAccum >= 0.28) {
      this._crumbleSmokeAccum = 0;
      if (Array.isArray(sim.castleHp)) {
        for (let side = 0; side < 2; side++) {
          const hp = sim.castleHp[side];
          const maxHp = sim.castleMaxHp?.[side] ?? CASTLE_MAX_HP;
          if (hp === undefined || hp >= maxHp * 0.5) continue;
          const cx = typeof sim.getCastleX === 'function'
            ? gameToWorldX(sim.getCastleX(side === 0))
            : gameToWorldX(side === 0 ? 30 : 370);
          const cy = getTerrainWorldY ? getTerrainWorldY(sim, cx, 0) : 5.5;
          const isRuined = hp <= 0;
          const count = isRuined ? 2 : 1;
          for (let k = 0; k < count; k++) {
            if (this.smokePuffs.length >= MAX_SMOKE) this.smokePuffs.shift();
            const life = 1.1 + Math.random() * 0.7;
            this.smokePuffs.push({
              x: cx + (Math.random() - 0.5) * 5.0,
              y: cy + (isRuined ? 0.8 + Math.random() * 1.4 : 2.8 + Math.random() * 3.0),
              z: (Math.random() - 0.5) * 3.8,
              vx: (Math.random() - 0.5) * 1.1,
              vy: 1.8 + Math.random() * 2.2,
              vz: (Math.random() - 0.5) * 0.9,
              life,
              maxLife: life,
              startSize: isRuined ? 0.65 + Math.random() * 0.35 : 0.45 + Math.random() * 0.3,
              endSize: isRuined ? 1.55 + Math.random() * 0.65 : 1.1 + Math.random() * 0.5,
              colorStart: isRuined ? 0x52525b : 0xa1a1aa,
              colorEnd: 0x27272a,
              rot: Math.floor(Math.random() * 4) * (Math.PI * 0.5),
              spin: (Math.random() - 0.5) * 1.2,
            });
          }
          // Occasional tiny falling rubble pebble from heavily cracked walls
          if (!isRuined && hp < maxHp * 0.35 && Math.random() < 0.45 && this.localParticles.length < 480) {
            const outDir = side === 0 ? 1 : -1;
            this.localParticles.push({
              x: cx + outDir * (1.4 + Math.random() * 0.8),
              y: cy + 3.2 + Math.random() * 2.8,
              z: (Math.random() - 0.5) * 3.2,
              vx: outDir * (1.2 + Math.random() * 2.2),
              vy: 0.8 + Math.random() * 1.8,
              vz: (Math.random() - 0.5) * 1.8,
              life: 0.75,
              maxLife: 0.75,
              color: Math.random() < 0.5 ? 0x7a7a7a : 0x5c5c5c,
              size: 0.55 + Math.random() * 0.35,
            });
          }
        }
      }
    }

    // Detached ground-level embers continue after a rider's model-local breath animation.
    if (this.time >= this._lastBreathEmission + 0.12) {
      this._lastBreathEmission = this.time;
      let emitters = 0;
      for (const team of [sim.leftTeam || [], sim.rightTeam || []]) {
        for (const unit of team) {
          if (emitters >= 4) break;
          if (!unit?.alive || unit.role !== Role.DragonRider || unit.flightPhase !== FlightPhase.Breath || unit.freezeTimer > 0) continue;
          const tx = gameToWorldX(unit.effectX ?? unit.x);
          const tz = laneToWorldZ(unit.laneOffset ?? 0) * 0.5;
          const ty = getTerrainWorldY ? getTerrainWorldY(sim, tx, tz) : gameToWorldY(unit.groundY ?? 240);
          this._spawnSparks(tx, ty + 0.35, tz, SPARK_COLORS.dragon, { count: 2, speed: 2.2, lift: 2.6, gravity: -0.6, stretch: 1.2, life: 0.55 });
          emitters++;
        }
      }
    }

    // 3. Mage Firework Orbs & Glowing Trajectory Lines
    this._updateMageOrbs(dt, sim, getTerrainWorldY, getSpectatorY);

    // 4. Right-angle voxel thunderbolts from sim.thunderFlash [left, right] + sim.lightningTimer
    if (Array.isArray(sim.thunderFlash)) {
      for (let side = 0; side < 2; side++) {
        const tf = sim.thunderFlash[side] ?? 0;
        if (tf > this._lastThunderFlash[side] + 0.05) {
          const tx = gameToWorldX(sim.thunderX?.[side] ?? (side === 0 ? 290 : 110));
          const ty = getTerrainWorldY ? getTerrainWorldY(sim, tx, 0) : 5.5;
          this.spawnThunderbolt(tx, ty, 0, side === 0 ? 0x38bdf8 : 0xfb7185);
        }
        this._lastThunderFlash[side] = tf;
      }
    }
    const lt = sim.lightningTimer ?? 0;
    if (lt > this._lastLightningTimer + 0.05) {
      const lx = gameToWorldX(sim.lightningX ?? 200);
      const ly = getTerrainWorldY ? getTerrainWorldY(sim, lx, 0) : 5.5;
      this.spawnThunderbolt(lx, ly, 0, 0x38bdf8);
    }
    this._lastLightningTimer = lt;

    const thunderMesh = this._thunderCubeMesh;
    let thIdx = 0;
    for (let i = 0; i < this.thunderPool.length; i++) {
      const slot = this.thunderPool[i];
      if (slot.life > 0) {
        slot.life -= dt;
        const alpha = Math.max(0, slot.life / slot.maxLife);
        if (alpha > 0.01) {
          for (let s = 0; s < slot.coreSegs.length; s++) {
            const cs = slot.coreSegs[s];
            if (!cs.visible) continue;
            dummy.position.set(slot.x + cs.x, cs.y, slot.z + cs.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(cs.sx, cs.sy, cs.sz);
            dummy.updateMatrix();
            thunderMesh.setMatrixAt(thIdx, dummy.matrix);
            col.setHex(slot.coreColor);
            thunderMesh.setColorAt(thIdx, col);
            thunderMesh._alphas[thIdx] = alpha;
            thIdx++;

            const gs = slot.glowSegs[s];
            if (!gs.visible) continue;
            dummy.position.set(slot.x + gs.x, gs.y, slot.z + gs.z);
            dummy.scale.set(gs.sx, gs.sy, gs.sz);
            dummy.updateMatrix();
            thunderMesh.setMatrixAt(thIdx, dummy.matrix);
            col.setHex(slot.glowColor);
            thunderMesh.setColorAt(thIdx, col);
            thunderMesh._alphas[thIdx] = alpha * 0.48;
            thIdx++;
          }
          const fs = 1.2 + (1 - alpha) * 2.8;
          dummy.position.set(slot.x, slot.strikeY + 1.1, slot.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(fs, fs, fs);
          dummy.updateMatrix();
          thunderMesh.setMatrixAt(thIdx, dummy.matrix);
          col.setHex(slot.flashColor);
          thunderMesh.setColorAt(thIdx, col);
          thunderMesh._alphas[thIdx] = alpha * alpha;
          thIdx++;
        }
      }
    }
    this._flushInstanced(thunderMesh, thIdx, true, true);

    // 5. Crisp vertical blue pixel rain streaks (#60a5fa)
    const weather = sim.weather ?? WeatherKind.Clear;
    const isRaining = weather === WeatherKind.Rain || weather === WeatherKind.Storm;
    this.rainMesh.visible = isRaining;
    if (isRaining) {
      const activeCount = Math.max(1, Math.floor(MAX_RAIN * this.qualityScale * (weather === WeatherKind.Storm ? 1 : 0.58)));
      const slantX = wind * 0.4;
      const tiltZ = -Math.atan2(slantX, 42);
      for (let i = 0; i < activeCount; i++) {
        const s = this.rainSeeds[i];
        s.y -= s.speed * dt;
        s.x += slantX * dt;
        if (s.y < 0) {
          s.y = 50 + Math.random() * 8;
          s.x = (Math.random() - 0.5) * 96;
        }
        if (s.x > 48) s.x -= 96;
        if (s.x < -48) s.x += 96;
        this._dummy.position.set(s.x, s.y, s.z);
        this._dummy.rotation.set(0, 0, tiltZ);
        this._dummy.scale.set(1, weather === WeatherKind.Storm ? 1.25 : 1.0, 1);
        this._dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this._flushInstanced(this.rainMesh, activeCount);
      this.rainMat.color.setHex(weather === WeatherKind.Storm ? 0x93c5fd : 0x60a5fa);
      this.rainMat.opacity = weather === WeatherKind.Storm ? 0.72 : 0.56;
    }

    // 6. Blocky white/cyan pixel wind particles (intensified during Hurricane / Tornado)
    if (this.hurricaneTimer > 0) this.hurricaneTimer = Math.max(0, this.hurricaneTimer - dt);
    const windAbs = Math.abs(wind);
    const isTornado = weather === WeatherKind.Tornado;
    const showWind = windAbs > 0.6 || weather === WeatherKind.Storm || isTornado || this.hurricaneTimer > 0;
    this.windMesh.visible = showWind;
    if (showWind) {
      const dir = wind >= 0 ? 1 : -1;
      const boost = this.hurricaneTimer > 0 ? 2.4 : (isTornado ? 2.0 : 1.0);
      const speedMul = Math.max(8, windAbs * 5.5) * boost;
      const activeWind = Math.max(1, Math.floor(MAX_WIND * this.qualityScale * (this.hurricaneTimer > 0 || isTornado ? 1 : 0.65)));
      for (let i = 0; i < activeWind; i++) {
        const s = this.windSeeds[i];
        s.x += dir * speedMul * s.speed * dt;
        if (s.x > 48) s.x = -48;
        if (s.x < -48) s.x = 48;
        const bobY = Math.round(Math.sin(this.time * 2.2 + i) * 2) * 0.12;
        this._dummy.position.set(s.x, s.y + bobY, s.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(
          s.len * ((this.hurricaneTimer > 0 || isTornado) ? 1.8 : 1.0),
          1,
          1
        );
        this._dummy.updateMatrix();
        this.windMesh.setMatrixAt(i, this._dummy.matrix);
        this._color.setHex(s.isCyan ? 0xbae6fd : 0xf8fafc);
        this.windMesh.setColorAt(i, this._color);
      }
      this._flushInstanced(this.windMesh, activeWind, true);
      this.windMat.opacity = (this.hurricaneTimer > 0 || isTornado) ? 0.72 : Math.min(0.5, 0.14 + windAbs * 0.055);
    }

    // 6a. Voxel Snowfall during WeatherKind.Snow
    const isSnowing = weather === WeatherKind.Snow;
    this.snowMesh.visible = isSnowing;
    if (isSnowing) {
      const snowCount = Math.max(1, Math.floor(MAX_SNOW * this.qualityScale));
      this.snowMesh.count = snowCount;
      for (let i = 0; i < snowCount; i++) {
        const s = this.snowSeeds[i];
        s.y -= s.speed * dt;
        s.x += (wind * 1.4 + Math.sin(this.time * 1.8 + s.sway) * 2.2) * dt;
        if (s.y < 0) {
          s.y = 50 + Math.random() * 8;
          s.x = (Math.random() - 0.5) * 98;
        }
        if (s.x > 49) s.x -= 98;
        if (s.x < -49) s.x += 98;
        this._dummy.position.set(s.x, s.y, s.z);
        this._dummy.rotation.set(0, this.time + s.sway, 0);
        this._dummy.scale.setScalar(s.scale);
        this._dummy.updateMatrix();
        this.snowMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this._flushInstanced(this.snowMesh, snowCount);
    }

    // 6b. Ambient dust & rubble bursts during WeatherKind.Earthquake
    this._quakeDustTimer = (this._quakeDustTimer ?? 0) - dt;
    if (weather === WeatherKind.Earthquake && sim.state === RunState.Fighting && this._quakeDustTimer <= 0) {
      this._quakeDustTimer = this.qualityScale < 0.3 ? 0.34 : 0.16;
      for (let i = 0; i < 2; i++) {
        const ex = (Math.random() - 0.5) * 84;
        const ez = (Math.random() - 0.5) * 14;
        const gy = getTerrainWorldY ? getTerrainWorldY(sim, ex, ez) : 5.5;
        this.spawnBurst(ex, gy + 0.25, ez, i % 2 === 0 ? 0x785a3c : 0xa17c52, 4, 4.2);
      }
    }

    // Falling Voxel Meteors synced to sim.meteors
    const meteors = sim.meteors || [];
    for (let i = 0; i < this.meteorPool.length; i++) {
      const slot = this.meteorPool[i];
      const m = meteors[i];
      if (m && m.active) {
        const mx = gameToWorldX(m.x);
        const my = gameToWorldY(m.y);
        slot.g.visible = true;
        slot.g.position.set(mx, my, 0);
        slot.spin += dt * 7.5;
        slot.g.rotation.set(slot.spin * 0.7, slot.spin, slot.spin * 0.4);
        slot.glow.scale.setScalar(1.3 + Math.sin(this.time * 24 + i) * 0.16);
        if (this.qualityScale >= 0.3 && this._trailSpawnAccum >= 0.05) {
          this.spawnBurst(mx, my + 0.5, 0, i % 2 === 0 ? 0xf97316 : 0xfde047, 1, 2.2);
        }
      } else {
        slot.g.visible = false;
      }
    }

    this._updateTornadoParticles(sim, getTerrainWorldY);
    this._updateDragonFires(sim, dt, getTerrainWorldY, wind);
    this._updateDragonSwoopVfx(sim, dt, getTerrainWorldY);
    this._updateDragonSlayerVfx(sim, dt, getTerrainWorldY);

    this._elementalAmbientTimer = (this._elementalAmbientTimer ?? 0) - dt;
    if (this._elementalAmbientTimer <= 0 && sim.state === RunState.Fighting) {
      this._elementalAmbientTimer = this.qualityScale < 0.3 ? 0.55 : 0.36;
      this._spawnElementalTerrainAmbient(sim, getTerrainWorldY);
    }

    // 6a. Ambient ground & commander zone particles (throttled, defensive optional chaining)
    this._zoneAmbientAccum = (this._zoneAmbientAccum ?? 0) + dt;
    if (this._zoneAmbientAccum >= 0.24 && this.qualityScale >= 0.3) {
      this._zoneAmbientAccum = 0;
      const zones = sim?.groundZones;
      if (Array.isArray(zones)) {
        for (let i = 0; i < zones.length; i++) {
          const z = zones[i];
          if (!z || !z.active || (z.timer ?? z.ttl ?? 0) <= 0) continue;
          const zx = gameToWorldX(z.x ?? 200);
          const zy = getTerrainWorldY ? getTerrainWorldY(sim, zx, 0) : 0.25;
          const isPoison = z.kind === 'poison' || z.kind === 'poisonMud' || z.kind === 'poison_mud';
          this.spawnIconParticles(zx + (Math.random() - 0.5) * 3.2, zy + 0.25, (Math.random() - 0.5) * 3.0, isPoison ? 'poison' : 'flame', 1, {
            spread: 1.4,
            scale: 0.62,
            vyBase: 1.1,
            duration: 0.65,
          });
        }
      }
      const cStates = sim?.commanderState;
      if (Array.isArray(cStates)) {
        for (let side = 0; side < cStates.length; side++) {
          const st = cStates[side];
          if (!st) continue;
          const activeZones = [
            { active: st.sanctuaryTimer > 0, x: st.sanctuaryX ?? 200, radius: 56, kind: 'heal', color: 0x4ade80 },
            { active: st.fireWallTimer > 0, x: 200, radius: 42, kind: 'flame', color: 0xf97316 },
            { active: (sim.fireWallTimer?.[side] ?? 0) > 0, x: 200, radius: 36, kind: 'flame', color: 0xfb923c },
            { active: st.poisonCloudTimer > 0, x: st.poisonCloudX ?? 200, radius: 48, kind: 'poison', color: 0x84cc16 },
            { active: st.starZoneTimer > 0, x: st.starZoneX ?? 200, radius: 52, kind: 'enchant', color: 0xc084fc },
          ];
          for (const entry of activeZones) {
            if (!entry.active) continue;
            const zx = gameToWorldX(entry.x);
            const zy = getTerrainWorldY ? getTerrainWorldY(sim, zx, 0) : 0.35;
            const rad = Math.max(2.2, Math.min(14, entry.radius * 0.14));
            this.spawnWardRing(zx, zy + 0.2, 0, entry.color, rad, { duration: 0.42, spin: 0.5 });
            this.spawnIconParticles(zx, zy + 0.6, 0, entry.kind, 2, {
              colorHex: entry.color,
              spread: rad * 0.65,
              scale: 0.65,
              vyBase: 1.2,
              duration: 0.65,
            });
          }
        }
      }
    }

    // 6b. Blocky projectile trail voxel cubes (arrow pixels / rising flame cubes / boulder smoke cubes)
    const arrows = sim.arrows || [];
    let tIdx = 0;
    const emitTrailSparks = this._trailSpawnAccum >= 0.06;
    if (emitTrailSparks) this._trailSpawnAccum = 0;

    const lowVfx = this.qualityScale < 0.3;
    const medVfx = this.qualityScale < 0.8;
    const maxTrailCubes = Math.floor(MAX_TRAIL_CUBES * this.qualityScale * (lowVfx ? 0.5 : 1));
    for (let i = 0; i < arrows.length && tIdx < maxTrailCubes; i++) {
      const a = arrows[i];
      if (!a || !a.active) continue;
      const wx = gameToWorldX(a.x ?? 200);
      const wy = gameToWorldY(a.y ?? 200);
      const wz = laneToWorldZ(a.laneOffset ?? 0);
      const vx = (a.vx ?? 1) * 0.011;
      const vy = -(a.vy ?? 0) * 0.011;
      const vz = a.fromSpectator ? laneToWorldZ(a.laneSpeed) * 0.044 : 0;

      const isFire = a.kind === ArrowKind.Fire;
      const isIce = a.kind === ArrowKind.Ice;
      const isPoison = a.kind === ArrowKind.Poison;
      const isThunder = a.kind === ArrowKind.Thunder;
      const isEarth = a.kind === ArrowKind.Earth;
      const isWind = a.kind === ArrowKind.Wind;
      const isBoulder = a.kind === ArrowKind.Boulder;
      const visual = MAGE_VISUALS[ARROW_MAGIC_ELEMENT[a.kind]];
      const isElemental = Boolean(visual);
      const isSpecial = isBoulder || isElemental;
      const stepCount = lowVfx ? (isSpecial ? 1 : 0) : medVfx ? (isSpecial ? 2 : 1) : (isSpecial ? 3 : 2);

      for (let s = 0; s < stepCount && tIdx < maxTrailCubes; s++) {
        const dist = (s + 1) * (isBoulder ? 1.2 : isWind ? 1.45 : isElemental ? 1.0 : 0.9);
        const sc = (isBoulder ? 1.65 : isElemental ? 1.05 : 0.65) * (1 - s * 0.24);
        this._dummy.position.set(wx - vx * dist, wy - vy * dist, wz - vz * dist);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(sc, isWind ? sc * 0.4 : sc, sc);
        this._dummy.updateMatrix();
        this.trailMesh.setMatrixAt(tIdx, this._dummy.matrix);

        if (isFire) {
          this._color.setHex(s === 0 ? 0xfef08a : s === 1 ? 0xf97316 : 0xdc2626);
        } else if (isIce) {
          this._color.setHex(s === 0 ? 0xe0f2fe : s === 1 ? 0x38bdf8 : 0x0284c7);
        } else if (isPoison) {
          this._color.setHex(s === 0 ? 0xd9f99d : s === 1 ? 0x4ade80 : 0x16a34a);
        } else if (visual) {
          this._color.setHex(visual.colors[s]);
        } else if (isBoulder) {
          this._color.setHex(s === 0 ? 0x78716c : s === 1 ? 0x57534e : 0x292524);
        } else {
          this._color.setHex(s === 0 ? 0xf8fafc : 0xcbd5e1);
        }
        this.trailMesh.setColorAt(tIdx, this._color);
        tIdx++;
      }

      // Spawn pixelated sparks off elemental arrows
      if (visual && emitTrailSparks && this.sparks.length < MAX_SPARKS) {
        const { colors } = visual;
        this.sparks.push({
          x: wx,
          y: wy,
          z: wz,
          vx: isWind ? -vx * 2.5 : (Math.random() - 0.5) * 1.2,
          vy: isIce || isEarth ? -1.4 : 2.2 + Math.random() * 2.0,
          vz: (Math.random() - 0.5) * 0.8,
          life: 0.32,
          maxLife: 0.32,
          size: 0.95,
          stretch: isThunder || isWind ? 2.8 : 1.0,
          gravity: isEarth ? 10 : isIce ? 2.5 : -1.2,
          drag: 1.5,
          colorStart: colors[0],
          colorMid: colors[1],
          colorEnd: colors[2],
        });
      }
    }
    this._flushInstanced(this.trailMesh, tIdx, true);

    const start = this._crowdArcStart;
    const end = this._crowdArcEnd;
    const point = this._crowdArcPoint;
    const markers = this.crowdPebbleMarkers.geometry;
    const markerPositions = markers.getAttribute('position');
    const markerColors = markers.getAttribute('color');
    const pebbleTrail = this.crowdPebbleTrail.geometry;
    const trailPositions = pebbleTrail.getAttribute('position');
    const trailColors = pebbleTrail.getAttribute('color');
    const segmentCount = lowVfx ? 6 : medVfx ? 9 : MAX_CROWD_TRAIL_SEGMENTS;
    let pebbleCount = 0;
    let markerCount = 0;
    let trailVertexCount = 0;
    for (const s of sim.crowdStones ?? []) {
      if (!s.active && !(s.restTime > 0)) continue;
      // On low quality the spectators are hidden; keep the stand origin fixed once visible.
      s.releasePoint ??= new THREE.Vector3(gameToWorldX(s.startX), gameToWorldY(s.startY), s.startZ);
      start.copy(s.releasePoint);
      const targetX = gameToWorldX(s.targetX);
      const groundY = getTerrainWorldY?.(sim, targetX, 0) ?? gameToWorldY(s.targetY);
      end.set(targetX, groundY + CROWD_PEBBLE_RADIUS, 0);
      const peak = gameToWorldY(-s.peak) - gameToWorldY(0);
      sampleCrowdStone(point, start, end, peak, s.t);

      this._dummy.position.copy(point);
      this._dummy.rotation.set(s.t * 8, s.t * 11, 0);
      this._dummy.scale.set(1, 0.76, 0.88);
      this._dummy.updateMatrix();
      s.tint ??= CROWD_PEBBLE_COLORS[Math.floor(Math.random() * CROWD_PEBBLE_COLORS.length)];
      this._color.setHex(s.tint);
      this.crowdPebbleMesh.setColorAt(pebbleCount, this._color);
      this.crowdPebbleMesh.setMatrixAt(pebbleCount++, this._dummy.matrix);
      if (!s.active) continue;

      markerPositions.setXYZ(markerCount, point.x, point.y, point.z);
      markerColors.setXYZ(markerCount++, this._color.r, this._color.g, this._color.b);
      const segmentProgress = CROWD_TRAIL_SECONDS / (s.duration * segmentCount);
      const trailStart = Math.max(0, s.t - segmentProgress * 0.25);
      if (trailStart === 0) continue;
      sampleCrowdStone(point, start, end, peak, trailStart);
      let alpha = 1;
      for (let step = 1; step <= segmentCount; step++) {
        trailPositions.setXYZ(trailVertexCount, point.x, point.y, point.z);
        trailColors.setXYZW(trailVertexCount++, 1, 1, 1, alpha);
        const progress = Math.max(0, s.t - step * segmentProgress);
        sampleCrowdStone(point, start, end, peak, progress);
        alpha = progress === 0 ? 0 : 1 - step / segmentCount;
        trailPositions.setXYZ(trailVertexCount, point.x, point.y, point.z);
        trailColors.setXYZW(trailVertexCount++, 1, 1, 1, alpha);
        if (progress === 0) break;
      }
    }

    this._flushInstanced(this.crowdPebbleMesh, pebbleCount, true);
    markers.setDrawRange(0, markerCount);
    if (markerCount > 0) {
      for (const attribute of [markerPositions, markerColors]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, markerCount * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
    pebbleTrail.setDrawRange(0, trailVertexCount);
    if (trailVertexCount > 0) {
      for (const attribute of [trailPositions, trailColors]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, trailVertexCount * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }

    // 6c. Animate rising blocky Minecraft voxel ghost/angel souls (batched InstancedMeshes)
    const soulCubes = this._soulCubeMesh;
    const soulBars = this._soulBarMesh;
    const soulBeams = this._soulBeamMesh;
    let scIdx = 0;
    let sbIdx = 0;
    let smIdx = 0;
    const pushSoulCube = (x, y, z, rx, ry, rz, sx, sy, sz, hex, alpha) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      soulCubes.setMatrixAt(scIdx, dummy.matrix);
      col.setHex(hex);
      soulCubes.setColorAt(scIdx, col);
      soulCubes._alphas[scIdx] = alpha;
      scIdx++;
    };
    for (let i = 0; i < this.souls.length; i++) {
      const s = this.souls[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.duration) {
        s.active = false;
        continue;
      }
      const p = s.age / s.duration;
      const climb = (p * 0.42 + p * p * 0.58) * 11.5 * s.baseScale;
      const swayX = Math.sin(s.age * 3.8 + s.phase) * 0.72 * (0.25 + p * 0.75) * s.baseScale;
      const swayZ = Math.cos(s.age * 3.1 + s.phase) * 0.25 * s.baseScale;
      const popScale = Math.min(1, p / 0.16);
      const pop = 0.35 + 0.65 * (1 - (1 - popScale) * (1 - popScale));
      const fadeT = Math.max(0, (p - 0.72) / 0.28);
      const alpha = (1 - fadeT) * (1 - fadeT);
      const bsx = s.baseScale * pop * (1 - fadeT * 0.22);
      const bsy = s.baseScale * pop * (1 + fadeT * 0.2);
      const bsz = s.baseScale * pop * (1 - fadeT * 0.22);
      const bx = s.baseX + swayX;
      const by = s.baseY + climb;
      const bz = s.baseZ + swayZ;
      const bodyRotY = Math.sin(s.age * 2.6 + s.phase) * 0.24;
      const bodyRotZ = -Math.cos(s.age * 3.8 + s.phase) * 0.14;
      const bodyA = alpha * 0.85;
      const innerA = alpha * 0.55;
      const eyeA = alpha * 0.92;
      const wingA = alpha * 0.88;
      const haloA = alpha * 0.95;

      pushSoulCube(bx, by + 0.62 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.74 * bsx, 0.74 * bsy, 0.74 * bsz, s.bodyColor, bodyA);
      pushSoulCube(bx - 0.17 * bsx, by + 0.64 * bsy, bz + 0.37 * bsz, 0, bodyRotY, bodyRotZ, 0.13 * bsx, 0.16 * bsy, 0.06 * bsz, 0x1e293b, eyeA);
      pushSoulCube(bx + 0.17 * bsx, by + 0.64 * bsy, bz + 0.37 * bsz, 0, bodyRotY, bodyRotZ, 0.13 * bsx, 0.16 * bsy, 0.06 * bsz, 0x1e293b, eyeA);
      pushSoulCube(bx, by - 0.1 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.66 * bsx, 0.78 * bsy, 0.46 * bsz, s.bodyColor, bodyA);
      pushSoulCube(bx, by - 0.04 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.44 * bsx, 0.52 * bsy, 0.3 * bsz, s.innerColor, innerA);
      const t1x = Math.sin(s.age * 5.5 + s.phase - 0.6) * 0.09 * bsx;
      const t2x = Math.sin(s.age * 5.5 + s.phase - 1.3) * 0.17 * bsx;
      pushSoulCube(bx + t1x, by - 0.6 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.42 * bsx, 0.3 * bsy, 0.3 * bsz, s.bodyColor, bodyA);
      pushSoulCube(bx + t2x, by - 0.92 * bsy, bz, 0, bodyRotY, bodyRotZ, 0.24 * bsx, 0.24 * bsy, 0.22 * bsz, s.innerColor, innerA);

      // Flapping angel wings (2 stepped cubes per wing)
      const flapSin = Math.sin(s.age * 16 + s.phase);
      const flap = flapSin * 0.55 + 0.15;
      pushSoulCube(bx - 0.56 * bsx, by + (0.12 + flapSin * 0.12) * bsy, bz - 0.06 * bsz, 0, bodyRotY, flap, 0.42 * bsx, 0.28 * bsy, 0.08 * bsz, 0xffffff, wingA);
      pushSoulCube(bx - 0.86 * bsx, by + (0.22 + flapSin * 0.28) * bsy, bz - 0.06 * bsz, 0, bodyRotY, flap, 0.36 * bsx, 0.2 * bsy, 0.08 * bsz, 0xffffff, wingA);
      pushSoulCube(bx + 0.56 * bsx, by + (0.12 + flapSin * 0.12) * bsy, bz - 0.06 * bsz, 0, bodyRotY, -flap, 0.42 * bsx, 0.28 * bsy, 0.08 * bsz, 0xffffff, wingA);
      pushSoulCube(bx + 0.86 * bsx, by + (0.22 + flapSin * 0.28) * bsy, bz - 0.06 * bsz, 0, bodyRotY, -flap, 0.36 * bsx, 0.2 * bsy, 0.08 * bsz, 0xffffff, wingA);

      // Orbiting golden motes
      const mAng1 = s.age * 4.2 + s.phase;
      const mAng2 = mAng1 + Math.PI;
      pushSoulCube(bx + Math.cos(mAng1) * 0.78 * bsx, by + (0.15 + Math.sin(s.age * 5.0 + s.phase) * 0.32) * bsy, bz + Math.sin(mAng1) * 0.78 * bsz, 0, 0, 0, 0.14 * bsx, 0.14 * bsy, 0.14 * bsz, 0xfde047, haloA);
      pushSoulCube(bx + Math.cos(mAng2) * 0.78 * bsx, by + (0.15 + Math.sin(s.age * 5.0 + s.phase + Math.PI) * 0.32) * bsy, bz + Math.sin(mAng2) * 0.78 * bsz, 0, 0, 0, 0.14 * bsx, 0.14 * bsy, 0.14 * bsz, 0xfde047, haloA);

      // Square halo (4 thin bars)
      const haloY = by + (1.26 + Math.sin(s.age * 6.0 + s.phase) * 0.06) * bsy;
      const haloRotY = s.age * 3.2 + s.phase;
      sbIdx = pushSquareBars(soulBars, sbIdx, bx, haloY, bz, 0, haloRotY, 0, 0.46 * bsx, bsy, 0.46 * bsz, 0xfde047, haloA);

      // Separation light beam at death spot
      if (p < 0.45) {
        const beamP = p / 0.45;
        const beamAlpha = Math.sin(beamP * Math.PI) * 0.34;
        const bw = 0.52 * s.baseScale * (1 - beamP * 0.4);
        const bh = (2.4 + beamP * 3.8) * s.baseScale;
        dummy.position.set(s.baseX, s.baseY + bh * 0.5, s.baseZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bw, bh, bw);
        dummy.updateMatrix();
        soulBeams.setMatrixAt(smIdx, dummy.matrix);
        col.setHex(0xfef9c3);
        soulBeams.setColorAt(smIdx, col);
        soulBeams._alphas[smIdx] = beamAlpha;
        smIdx++;
      }
    }
    this._flushInstanced(soulCubes, scIdx, true, true);
    this._flushInstanced(soulBars, sbIdx, true, true);
    this._flushInstanced(soulBeams, smIdx, true, true);

    // 7. Crisp pixel-style floating damage / headshot popups (hard drop shadow, no soft blur)
    const popups = sim.popups || [];
    let uCount = 0;
    // Preserve the existing status banners and use the remaining billboard slots for combat numbers.
    for (let i = 0; i < popups.length + this.combatNumbers.length && uCount < MAX_POPUPS; i++) {
      const pop = i < popups.length ? popups[i] : this.combatNumbers[i - popups.length];
      if (!pop || !pop.active || (pop.timer ?? 0) <= 0) continue;
      const slot = this.popupPool[uCount++];
      const text = String(pop.text ?? '');
      const color = this._cssColor(pop.color);
      const key = `${text}|${color}`;
      if (slot.lastKey !== key) {
        slot.lastKey = key;
        const { tex } = this._getPopupTexture(text, color);
        if (slot.mat.map !== tex) {
          slot.mat.map = tex;
          slot.mat.needsUpdate = true;
        }
      }
      const wx = gameToWorldX(pop.x ?? 200);
      const rise = pop.combat ? (0.85 - pop.timer) * 2.8 : 0;
      const wy = gameToWorldY(pop.y ?? 220) + 2.2 + rise;
      const wz = laneToWorldZ(pop.laneOffset ?? 0);
      slot.sprite.position.set(wx, wy, wz);
      const alpha = Math.max(0, Math.min(1, pop.timer / 0.8));
      slot.mat.opacity = alpha;
      if (pop.combat) slot.sprite.scale.set(pop.kind === 'critical' ? 5.2 : 4.1, pop.kind === 'critical' ? 1.3 : 1.03, 1);
      else slot.sprite.scale.set(5.2, 1.3, 1);
      slot.sprite.visible = true;
    }
    for (let i = uCount; i < MAX_POPUPS; i++) {
      this.popupPool[i].sprite.visible = false;
    }
  }

  _normalizeColor(c) {
    if (typeof c === 'number') return c;
    if (typeof c === 'string') return c;
    return 0xfbbf24;
  }

  _normalizeColorHex(c) {
    if (typeof c === 'number') return c;
    if (typeof c === 'string') {
      try {
        return new THREE.Color(c).getHex();
      } catch {
        return 0xf97316;
      }
    }
    return 0xf97316;
  }

  _cssColor(c) {
    if (typeof c === 'string' && c.length > 0) return c;
    if (typeof c === 'number') return `#${c.toString(16).padStart(6, '0')}`;
    return '#fef08a';
  }

  dispose() {
    this._unitCubeGeo.dispose();
    this._squareBarGeo.dispose();
    this._thinBarGeo.dispose();
    this._craterPlaneGeo.dispose();

    this._texHeal.dispose();
    this._texEnchant.dispose();
    this._texFlame.dispose();
    this._texDragonBreath.dispose();
    this._texCrater.dispose();
    this._texScorchBurn.dispose();
    this._texFrostGround.dispose();
    this._texPoisonGround.dispose();
    this._texThunderGround.dispose();
    Object.values(this._spellTextures).forEach((texture) => texture.dispose());

    this.particleMesh.geometry.dispose();
    this.particleMesh.material.dispose();
    this.sparkMesh.geometry.dispose();
    this.sparkMesh.material.dispose();
    this.smokeMesh.geometry.dispose();
    this.smokeMesh.material.dispose();
    this.rainMesh.geometry.dispose();
    this.rainMat.dispose();
    this.windMesh.geometry.dispose();
    this.windMat.dispose();
    this.snowMesh.geometry.dispose();
    this.snowMat.dispose();
    this._meteorCoreMat.dispose();
    this._meteorRockMat.dispose();
    this._meteorGlowMat.dispose();
    this._tornadoGeometry.dispose();
    this._tornadoWindMaterial.dispose();
    this._tornadoDebrisMaterial.dispose();
    for (const { wind, debris } of this.tornadoPool) {
      wind.dispose();
      debris.dispose();
    }
    this.trailMesh.geometry.dispose();
    this.trailMesh.material.dispose();
    this.crowdPebbleMesh.geometry.dispose();
    this.crowdPebbleMesh.material.dispose();
    this.crowdPebbleMesh.dispose();
    this.crowdPebbleMarkers.geometry.dispose();
    this.crowdPebbleMarkers.material.dispose();
    this.crowdPebbleTrail.geometry.dispose();
    this.crowdPebbleTrail.material.dispose();

    this._blastCubeMesh.geometry.dispose();
    this._blastCubeMesh.material.dispose();
    this._blastBarMesh.geometry.dispose();
    this._blastBarMesh.material.dispose();
    this._craterRubbleMesh.geometry.dispose();
    this._craterRubbleMesh.material.dispose();
    this.craters.forEach((c) => {
      c.decalMat.dispose();
    });
    this._dragonFireMesh.geometry.dispose();
    this._dragonFireMesh.material.dispose();
    this._dragonFireDecals.forEach((d) => {
      d.mat.dispose();
    });
    this._swoopCubeMesh.geometry.dispose();
    this._swoopCubeMesh.material.dispose();
    this._slayerAuraMesh.geometry.dispose();
    this._slayerAuraMesh.material.dispose();
    this._wardBarMesh.geometry.dispose();
    this._wardBarMesh.material.dispose();
    this.iconSprites.forEach((s) => {
      s.mat.dispose();
    });
    this._soulCubeMesh.geometry.dispose();
    this._soulCubeMesh.material.dispose();
    this._soulBarMesh.geometry.dispose();
    this._soulBarMesh.material.dispose();
    this._soulBeamMesh.geometry.dispose();
    this._soulBeamMesh.material.dispose();
    this._texOrbGlow?.dispose();
    this.mageBeamPool.forEach((b) => {
      b.arcMat.dispose();
      b.fireCoreMat.dispose();
      b.fireHaloMat.dispose();
      b.orbRingMat.dispose();
      b.orbGlowMat.dispose();
      b.flareMat.dispose();
      b.starMat.dispose();
      b.impRingMat.dispose();
    });
    this.mageTrailLines.geometry.dispose();
    this.mageTrailLines.material.dispose();
    this._thunderCubeMesh.geometry.dispose();
    this._thunderCubeMesh.material.dispose();
    for (const tex of this._popupTexCache.values()) tex.dispose();
    this._popupTexCache.clear();
    this.popupPool.forEach((p) => {
      p.mat.dispose();
    });
    this.scene.remove(this.group);
  }
}
