import * as THREE from '../assets/vendor/three/three.module.min.js';

// ============================================================================
// 24-Commander Custom Voxel Castle Architecture & Theme System (Overhaul)
// ============================================================================
// Coordinate conventions (aligned with createCastle in models3d.js):
//   w = 8.4 (x in [-4.2, +4.2]), d = 11.5 (z in [-5.75, +5.75]),
//   h = 15.6, keepH = 10.608, faceDir = +1 (left/player) or -1 (right/enemy).
//   Overview camera looks from +Z toward z = 0 (~50 units away).
//
// Protected clearances (NEVER obstructed):
//   - Front gate opening: x = faceDir * [4.1, 5.2], y in [0, 5.0], z in [-2.1, +2.1]
//   - Command deck (standing 3D commander): x = faceDir * [3.2, 6.4], y in [10.8, 16.0], z in [-1.6, +1.9]
//   - Wall archers & front parapet flags: x = faceDir * [3.4, 4.4], y in [10.6, 13.8], z in [-3.4, +3.4]
//   - Main flagpole & banner: x = -faceDir * 0.8, y in [18.5, 24.0], z in [-0.6, +0.6]
//   - Recessed cat balcony on +Z mid-wall: x in [-1.8, +1.8], y in [3.8, 6.8], z in [4.3, 6.2]
//
// When hideDefaultRoofs/hideDefaultCitadel are true, the default 4 pyramid tower roofs
// and central pyramid citadel are hidden via castleObj.setDefaultRoofVisibility(false, false),
// allowing each commander's skyline (y = 11..25) and +Z front facade (z = +4.6..+6.0)
// to define 100% of the castle's silhouette.

// ============================================================================
// Shared Cached Procedural 16x16 Minecraft Voxel Block Textures
// ============================================================================
const _blockTexCache = new Map();

function _texHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function _texRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function _clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function _hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r * 255, c.g * 255, c.b * 255];
}

function getVoxelBlockTexture(pattern, hexColor) {
  if (!pattern || pattern === 'none' || typeof document === 'undefined') return null;
  const key = `${pattern}_${hexColor}`;
  if (_blockTexCache.has(key)) return _blockTexCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const [r, g, b] = _hexToRgb(hexColor);
  const rand = _texRand(_texHash(key));
  const put = (x, y, dr, dg = dr, db = dr) => {
    ctx.fillStyle = `rgb(${_clampByte(r + dr)},${_clampByte(g + dg)},${_clampByte(b + db)})`;
    ctx.fillRect(x, y, 1, 1);
  };

  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const n = (rand() - 0.5) * 20;
      if (pattern === 'brick') {
        const isMortar = y % 4 === 0 || (x + ((y >> 2) % 2) * 4) % 8 === 0;
        put(x, y, isMortar ? -28 : n);
      } else if (pattern === 'slate') {
        const isLine = y % 3 === 0 || (x + ((y / 3) | 0) * 3) % 6 === 0;
        put(x, y, isLine ? -30 : n * 0.9 - (y % 3) * 4);
      } else if (pattern === 'timber') {
        const grain = Math.sin(x * 1.1 + rand() * 0.4) * 9;
        const seam = x === 0 || x === 8;
        put(x, y, seam ? -26 : grain + n * 0.55);
      } else if (pattern === 'iron') {
        const rim = x === 0 || y === 0 || x === 15 || y === 15;
        const rivet = (x === 2 || x === 13) && (y === 2 || y === 13);
        put(x, y, rivet ? 26 : rim ? -24 : n * 0.7);
      } else if (pattern === 'ice') {
        const diag = (x + y) % 7 === 0 || (x - y + 16) % 9 === 0;
        put(x, y, diag ? 30 : n * 0.55, diag ? 34 : n * 0.6, diag ? 38 : n * 0.7);
      } else if (pattern === 'sand') {
        const ripple = Math.sin((y + Math.sin(x * 0.5)) * 0.9) * 8;
        put(x, y, ripple + n * 0.65);
      } else if (pattern === 'magma') {
        const crack = (x + y * 2) % 11 === 0 || (x * 3 - y + 32) % 13 === 0;
        if (crack) {
          ctx.fillStyle = rand() > 0.35 ? '#f97316' : '#fef08a';
          ctx.fillRect(x, y, 1, 1);
        } else {
          put(x, y, n * 0.8);
        }
      } else if (pattern === 'stripes') {
        const red = (y >> 2) % 2 === 0;
        ctx.fillStyle = red
          ? `rgb(${_clampByte(198 + n * 0.7)},${_clampByte(42 + n * 0.4)},${_clampByte(42 + n * 0.4)})`
          : `rgb(${_clampByte(242 + n * 0.5)},${_clampByte(240 + n * 0.5)},${_clampByte(234 + n * 0.5)})`;
        ctx.fillRect(x, y, 1, 1);
      } else {
        put(x, y, n);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  _blockTexCache.set(key, tex);
  return tex;
}

function createBuilderContext(castleObj, profile = null) {
  const dims = castleObj?.dims || {};
  const w = dims.w ?? castleObj?.w ?? 8.4;
  const h = dims.h ?? castleObj?.h ?? 15.6;
  const d = dims.d ?? castleObj?.d ?? 11.5;
  const keepH = dims.keepH ?? castleObj?.keepH ?? h * 0.68;
  const faceDir = dims.faceDir ?? castleObj?.faceDir ?? (castleObj?.side === 0 ? 1 : -1);

  const rawScale = profile?.towerScale;
  const tsx = typeof rawScale === 'number' ? rawScale : (rawScale?.x ?? 1);
  const tsy = typeof rawScale === 'number' ? rawScale : (rawScale?.y ?? 1);
  const hideTowers = profile?.hideCornerTowers || false;

  const base = new THREE.Group();
  base.name = 'commanderCastleBaseDecor';

  const upper = new THREE.Group();
  upper.name = 'commanderCastleUpperDecor';
  const keepUpperY = castleObj?.keepUpper?.position?.y ?? keepH * (5 / 6);
  upper.position.y = -keepUpperY;

  const geoCache = new Map();
  const matCache = new Map();
  const anims = [];

  function getGeo(key, factory) {
    let g = geoCache.get(key);
    if (!g) {
      g = factory();
      geoCache.set(key, g);
    }
    return g;
  }

  function mat(color, opts = {}) {
    const {
      roughness = 0.86,
      metalness = 0.08,
      emissive = 0x000000,
      emissiveIntensity = 0,
      transparent = false,
      opacity = 1,
      basic = false,
      doubleSide = false,
      unique = false,
      tex = undefined,
    } = opts;
    const autoTex =
      tex !== undefined
        ? tex
        : !basic && !transparent && emissive === 0
          ? metalness >= 0.45
            ? 'iron'
            : 'brick'
          : 'none';
    const mapTex = autoTex && autoTex !== 'none' ? getVoxelBlockTexture(autoTex, color) : null;
    const key = unique
      ? `u_${matCache.size}_${color}_${autoTex}`
      : `${basic ? 'b' : 's'}_${color}_${autoTex}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}_${transparent ? 1 : 0}_${opacity}_${doubleSide ? 1 : 0}`;
    let m = matCache.get(key);
    if (!m) {
      const side = doubleSide ? THREE.DoubleSide : THREE.FrontSide;
      if (basic) {
        const params = { color: mapTex ? 0xffffff : color, transparent, opacity, side };
        if (mapTex) params.map = mapTex;
        m = new THREE.MeshBasicMaterial(params);
      } else {
        const params = {
          color: mapTex ? 0xffffff : color,
          roughness,
          // There is no reflection environment for the castle models. Keep a
          // diffuse component so steel roofs and trim remain readable in shade.
          metalness: Math.min(metalness, 0.55),
          emissive,
          emissiveIntensity,
          transparent,
          opacity,
          side,
        };
        if (mapTex) params.map = mapTex;
        m = new THREE.MeshStandardMaterial(params);
      }
      matCache.set(key, m);
    }
    return m;
  }

  function applyTransform(mesh, x, y, z, opts = {}) {
    mesh.position.set(x, y, z);
    if (opts.rx || opts.ry || opts.rz) {
      mesh.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    }
    if (opts.sx || opts.sy || opts.sz) {
      mesh.scale.set(opts.sx || 1, opts.sy || 1, opts.sz || 1);
    }
    if (opts.castShadow !== false) mesh.castShadow = true;
    if (opts.receiveShadow !== false) mesh.receiveShadow = true;
    return mesh;
  }

  function box(parent, x, y, z, sx, sy, sz, color, opts = {}) {
    const geo = getGeo(`box_${sx.toFixed(3)}_${sy.toFixed(3)}_${sz.toFixed(3)}`, () => new THREE.BoxGeometry(sx, sy, sz));
    const mesh = new THREE.Mesh(geo, mat(color, opts));
    applyTransform(mesh, x, y, z, opts);
    parent.add(mesh);
    return mesh;
  }

  function cyl(parent, x, y, z, rt, rb, ch, segs, color, opts = {}) {
    const geo = getGeo(
      `cyl_${rt.toFixed(3)}_${rb.toFixed(3)}_${ch.toFixed(3)}_${segs}`,
      () => new THREE.CylinderGeometry(rt, rb, ch, segs)
    );
    const mesh = new THREE.Mesh(geo, mat(color, opts));
    applyTransform(mesh, x, y, z, opts);
    parent.add(mesh);
    return mesh;
  }

  function sphere(parent, x, y, z, r, ws, hs, color, opts = {}) {
    const geo = getGeo(`sph_${r.toFixed(3)}_${ws}_${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
    const mesh = new THREE.Mesh(geo, mat(color, opts));
    applyTransform(mesh, x, y, z, opts);
    parent.add(mesh);
    return mesh;
  }

  function dome(parent, x, y, z, r, ws, hs, color, opts = {}) {
    const geo = getGeo(
      `dom_${r.toFixed(3)}_${ws}_${hs}`,
      () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, Math.PI * 0.55)
    );
    const mesh = new THREE.Mesh(geo, mat(color, opts));
    applyTransform(mesh, x, y, z, opts);
    parent.add(mesh);
    return mesh;
  }

  function torus(parent, x, y, z, r, tube, color, opts = {}) {
    const radSegs = opts.radSegs || 6;
    const tubSegs = opts.tubSegs || 18;
    const geo = getGeo(
      `tor_${r.toFixed(3)}_${tube.toFixed(3)}_${radSegs}_${tubSegs}`,
      () => new THREE.TorusGeometry(r, tube, radSegs, tubSegs)
    );
    const mesh = new THREE.Mesh(geo, mat(color, opts));
    applyTransform(mesh, x, y, z, opts);
    parent.add(mesh);
    return mesh;
  }

  function octa(parent, x, y, z, r, color, opts = {}) {
    const geo = getGeo(`oct_${r.toFixed(3)}`, () => new THREE.OctahedronGeometry(r, 0));
    const mesh = new THREE.Mesh(geo, mat(color, opts));
    applyTransform(mesh, x, y, z, opts);
    parent.add(mesh);
    return mesh;
  }

  function addAnim(entry) {
    anims.push(entry);
  }

  // ---- Reference-inspired Minecraft Voxel Architectural Helpers ----
  function machicolationRim(parent, x, y, z, sx, sz, stoneCol, darkCol = stoneCol) {
    box(parent, x, y - 0.18, z, sx + 0.18, 0.34, sz + 0.18, darkCol, { tex: 'brick' });
    box(parent, x, y + 0.16, z, sx + 0.44, 0.36, sz + 0.44, stoneCol, { tex: 'brick' });
    const cw = 0.56;
    const ch = 0.58;
    const cd = 0.46;
    const countX = Math.max(2, Math.floor((sx + 0.35) / 1.05));
    const countZ = Math.max(2, Math.floor((sz + 0.35) / 1.05));
    for (let i = 0; i < countX; i++) {
      const ox = (i / (countX - 1) - 0.5) * (sx + 0.04);
      box(parent, x + ox, y + 0.6, z + (sz + 0.02) * 0.5, cw, ch, cd, stoneCol, { tex: 'brick' });
      box(parent, x + ox, y + 0.6, z - (sz + 0.02) * 0.5, cw, ch, cd, stoneCol, { tex: 'brick' });
    }
    for (let i = 0; i < countZ; i++) {
      const oz = (i / (countZ - 1) - 0.5) * (sz + 0.04);
      box(parent, x + (sx + 0.02) * 0.5, y + 0.6, z + oz, cd, ch, cw, stoneCol, { tex: 'brick' });
      box(parent, x - (sx + 0.02) * 0.5, y + 0.6, z + oz, cd, ch, cw, stoneCol, { tex: 'brick' });
    }
  }

  function recessedWindow(parent, x, y, z, axis, ww, hh, frameCol, glowCol, bannerCol = null) {
    const isZ = axis === 'z';
    const sx = isZ ? ww + 0.32 : 0.24;
    const sz = isZ ? 0.24 : ww + 0.32;
    box(parent, x, y, z, sx, hh + 0.32, sz, frameCol, { tex: 'brick' });
    box(parent, x, y, z + (isZ ? 0.06 : 0), isZ ? ww : 0.22, hh, isZ ? 0.22 : ww, glowCol, {
      emissive: glowCol,
      emissiveIntensity: 0.95,
      tex: 'none',
    });
    // Dark iron crossbars
    box(parent, x, y, z + (isZ ? 0.14 : 0), isZ ? 0.12 : 0.24, hh + 0.08, isZ ? 0.24 : 0.12, 0x1e293b, {
      tex: 'iron',
      metalness: 0.5,
      roughness: 0.45,
    });
    box(parent, x, y, z + (isZ ? 0.14 : 0), isZ ? ww + 0.08 : 0.24, 0.12, isZ ? 0.24 : ww + 0.08, 0x1e293b, {
      tex: 'iron',
      metalness: 0.5,
      roughness: 0.45,
    });
    if (bannerCol != null) {
      box(parent, x, y - hh * 0.5 - 0.72, z + (isZ ? 0.14 : 0), isZ ? ww * 0.68 : 0.14, 1.15, isZ ? 0.14 : ww * 0.68, bannerCol, {
        tex: 'none',
        roughness: 0.92,
      });
    }
  }

  function steppedPyramidRoof(parent, x, y, z, baseW, baseD, height, roofCol, trimCol, steps = 5) {
    const sh = height / steps;
    for (let i = 0; i < steps; i++) {
      const k = 1 - (i / steps) * 0.86;
      box(
        parent,
        x,
        y + sh * (i + 0.5),
        z,
        Math.max(0.45, baseW * k),
        sh * 1.06,
        Math.max(0.45, baseD * k),
        i === 0 ? trimCol : roofCol,
        { tex: 'slate', roughness: 0.88 }
      );
    }
    box(parent, x, y + height + 0.75, z, 0.28, 1.5, 0.28, trimCol, { tex: 'iron', metalness: 0.55, roughness: 0.4 });
  }

  function pitchedGableRoof(parent, x, y, z, rw, rd, height, roofCol, timberCol, ridgeAxis = 'x') {
    const steps = 4;
    const sh = height / steps;
    for (let i = 0; i < steps; i++) {
      const k = 1 - (i / steps) * 0.8;
      const sx = ridgeAxis === 'x' ? rw + 0.35 : Math.max(0.45, rw * k);
      const sz = ridgeAxis === 'z' ? rd + 0.35 : Math.max(0.45, rd * k);
      box(parent, x, y + sh * (i + 0.5), z, sx, sh * 1.08, sz, i === 0 ? timberCol : roofCol, {
        tex: i === 0 ? 'timber' : 'slate',
      });
    }
  }

  function furnaceHearth(parent, x, y, z, scale, stoneCol, emberCol) {
    box(parent, x, y, z, 3.2 * scale, 2.8 * scale, 0.9 * scale, stoneCol, { tex: 'brick' });
    box(parent, x, y - 0.1 * scale, z + 0.32 * scale, 2.1 * scale, 1.8 * scale, 0.45 * scale, 0x1c1917, { tex: 'none' });
    const glow = box(parent, x, y - 0.25 * scale, z + 0.42 * scale, 1.75 * scale, 1.25 * scale, 0.35 * scale, emberCol, {
      emissive: emberCol,
      emissiveIntensity: 1.5,
      tex: 'none',
      unique: true,
    });
    addAnim({ type: 'pulse', mat: glow.material, base: 1.35, amp: 0.5, speed: 4.5, phase: 0.4 });
    // Iron grate bars
    for (const bx of [-0.55, 0, 0.55]) {
      box(parent, x + bx * scale, y - 0.1 * scale, z + 0.6 * scale, 0.16 * scale, 1.7 * scale, 0.16 * scale, 0x334155, {
        tex: 'iron',
        metalness: 0.55,
      });
    }
  }

  function timberWatchGallery(parent, x, y, z, sx, sz, woodCol, roofCol) {
    box(parent, x, y, z, sx + 0.5, 0.45, sz + 0.5, woodCol, { tex: 'timber' });
    for (const px of [-1, 1]) {
      for (const pz of [-1, 1]) {
        box(parent, x + px * (sx * 0.48), y + 0.95, z + pz * (sz * 0.48), 0.34, 1.8, 0.34, woodCol, { tex: 'timber' });
      }
    }
    box(parent, x, y + 0.55, z + sz * 0.5, sx + 0.2, 0.42, 0.22, woodCol, { tex: 'timber' });
    box(parent, x, y + 0.55, z - sz * 0.5, sx + 0.2, 0.42, 0.22, woodCol, { tex: 'timber' });
    box(parent, x + sx * 0.5, y + 0.55, z, 0.22, 0.42, sz + 0.2, woodCol, { tex: 'timber' });
    box(parent, x - sx * 0.5, y + 0.55, z, 0.22, 0.42, sz + 0.2, woodCol, { tex: 'timber' });
    if (roofCol != null) {
      steppedPyramidRoof(parent, x, y + 1.85, z, sx + 0.9, sz + 0.9, 2.5, roofCol, woodCol, 4);
    }
  }

  function voxelPineTree(parent, x, y, z, scale = 1, snowCapped = false) {
    const leaf = snowCapped ? 0x2d5a4c : 0x166534;
    box(parent, x, y + 0.7 * scale, z, 0.48 * scale, 1.4 * scale, 0.48 * scale, 0x5c3a21, { tex: 'timber' });
    box(parent, x, y + 1.55 * scale, z, 1.9 * scale, 0.85 * scale, 1.9 * scale, leaf, { tex: 'none' });
    box(parent, x, y + 2.35 * scale, z, 1.35 * scale, 0.85 * scale, 1.35 * scale, snowCapped ? 0x3b7260 : 0x15803d, { tex: 'none' });
    box(parent, x, y + 3.05 * scale, z, 0.75 * scale, 0.75 * scale, 0.75 * scale, snowCapped ? 0xe0f2fe : 0x22c55e, { tex: 'none' });
    if (snowCapped) {
      box(parent, x, y + 2.02 * scale, z, 1.95 * scale, 0.22 * scale, 1.95 * scale, 0xf1f5f9, { tex: 'none' });
      box(parent, x, y + 2.82 * scale, z, 1.4 * scale, 0.22 * scale, 1.4 * scale, 0xf1f5f9, { tex: 'none' });
    }
  }

  // Exact tower & keep coordinates matching createCastle in models3d.js (accounting for towerScale & hideCornerTowers)
  const hw = w * 0.5; // 4.2
  const hd = d * 0.39; // ~4.485 (keep +Z wall face)
  const frontTowerX = faceDir * (w * 0.42); // ±3.528
  const rearTowerX = -faceDir * (w * 0.42); // ∓3.528
  const frontTowerZ = d * 0.4; // 4.6
  const rearTowerZ = d * 0.42; // 4.83
  const frontTowerBase = (h * 0.8 + 0.65) * tsy; // scaled collar top
  const rearTowerBase = (h * 0.92 + 0.65) * tsy; // scaled collar top
  const citX = -faceDir * 0.8; // central citadel X center

  const rawTowers = [
    { x: frontTowerX, z: -frontTowerZ, baseY: frontTowerBase, tw: 2.3 * tsx, isRear: false, s: -1 },
    { x: frontTowerX, z: frontTowerZ, baseY: frontTowerBase, tw: 2.3 * tsx, isRear: false, s: 1 },
    { x: rearTowerX, z: -rearTowerZ, baseY: rearTowerBase, tw: 2.7 * tsx, isRear: true, s: -1 },
    { x: rearTowerX, z: rearTowerZ, baseY: rearTowerBase, tw: 2.7 * tsx, isRear: true, s: 1 },
  ];
  const allTowers = rawTowers.filter((t) => {
    if (hideTowers === 'all') return false;
    if (hideTowers === 'front' && !t.isRear) return false;
    if (hideTowers === 'rear' && t.isRear) return false;
    return true;
  });

  return {
    w,
    h,
    d,
    hw,
    hd,
    keepH,
    faceDir,
    citX,
    frontTowerX,
    rearTowerX,
    frontTowerZ,
    rearTowerZ,
    frontTowerBase,
    rearTowerBase,
    allTowers,
    base,
    upper,
    anims,
    geoCache,
    matCache,
    mat,
    box,
    cyl,
    sphere,
    dome,
    torus,
    octa,
    addAnim,
    machicolationRim,
    recessedWindow,
    steppedPyramidRoof,
    pitchedGableRoof,
    furnaceHearth,
    timberWatchGallery,
    voxelPineTree,
  };
}

// ============================================================================
// 24 Bespoke Commander Architecture Builders (Full Skyline + +Z Facade Overhaul)
// ============================================================================

// 1. Barton — 北境铁砧堡
// Heavy flat dark-steel bastion caps on all 4 towers, giant smoking forge chimney (y=11..23),
// colossal riveted steel anvil (4.8 wide!) crowning the keep, huge iron shield-plates on +Z wall.
function buildBartonCastle(ctx) {
  const { base, upper, faceDir, hd, keepH, citX, allTowers } = ctx;
  const darkSteel = 0x1e293b;
  const iron = 0x475569;
  const steel = 0x94a3b8;
  const rivet = 0xe2e8f0;
  const ember = 0xf97316;
  const fireMat = ctx.mat(ember, { emissive: 0xea580c, emissiveIntensity: 1.4, roughness: 0.3, unique: true });
  ctx.addAnim({ type: 'pulse', mat: fireMat, base: 1.0, amp: 0.55, speed: 2.8 });

  // Heavy flat dark-steel bastion caps on ALL 4 towers with corbelled machicolation rims (Image 7)
  for (const t of allTowers) {
    const capW = t.tw + 1.1;
    ctx.machicolationRim(upper, t.x, t.baseY + 0.55, t.z, capW, capW, iron, darkSteel);
    ctx.box(upper, t.x, t.baseY + 0.25, t.z, capW + 0.1, 0.7, capW + 0.1, darkSteel, { tex: 'iron', metalness: 0.65, roughness: 0.42 });
    ctx.recessedWindow(upper, t.x, t.baseY - 1.6, t.z + t.tw * 0.52, 'z', 0.7, 1.3, darkSteel, ember);
  }

  // Glowing forge-furnace hearth on the +Z front wall (Image 7 centerpiece!)
  ctx.furnaceHearth(base, -faceDir * 2.2, 2.5, hd + 0.55, 1.0, darkSteel, ember);
  // Piled stone & iron ore blocks at the fortress base
  ctx.box(base, faceDir * 2.4, 0.55, hd + 0.9, 1.1, 1.1, 1.0, steel, { tex: 'brick' });
  ctx.box(base, faceDir * 3.1, 0.45, hd + 0.75, 0.85, 0.9, 0.85, iron, { tex: 'iron', metalness: 0.55 });

  // Giant smoking forge chimney (y=11..23) rising on rear-left of keep
  const chimX = -faceDir * 2.4;
  const chimZ = -1.7;
  ctx.box(upper, chimX, keepH + 5.8, chimZ, 2.6, 11.6, 2.6, darkSteel, { roughness: 0.85, metalness: 0.45 });
  ctx.box(upper, chimX, keepH + 11.8, chimZ, 3.2, 0.8, 3.2, iron, { metalness: 0.75, roughness: 0.35 });
  const chimGlow = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 2.0), fireMat);
  ctx.geoCache.set(`barton_cg_${ctx.geoCache.size}`, chimGlow.geometry);
  chimGlow.position.set(chimX, keepH + 12.25, chimZ);
  upper.add(chimGlow);
  for (let i = 0; i < 4; i++) {
    const puff = ctx.box(upper, chimX, keepH + 13.4 + i * 1.4, chimZ, 1.4 + i * 0.35, 1.1, 1.4 + i * 0.35, 0x94a3b8, {
      transparent: true,
      opacity: 0.62 - i * 0.13,
      basic: true,
    });
    ctx.addAnim({ type: 'bob', obj: puff, baseY: puff.position.y, amp: 0.45, speed: 1.8, phase: i * 1.5 });
  }

  // Colossal riveted steel anvil (4.8 wide!) crowning the central keep (y=11..19)
  const aX = citX;
  const aY = keepH;
  ctx.box(upper, aX, aY + 1.8, 0.6, 4.4, 3.6, 4.2, darkSteel, { metalness: 0.6, roughness: 0.48 });
  const furn = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 0.35), fireMat);
  ctx.geoCache.set(`barton_f_${ctx.geoCache.size}`, furn.geometry);
  furn.position.set(aX, aY + 1.6, 2.78);
  upper.add(furn);
  // Leave the furnace light visible between the grate and its riveted frame.
  for (const x of [-1.34, -0.74, 0, 0.74, 1.34]) {
    ctx.box(upper, aX + x, aY + 1.6, 3.02, 0.16, 2.02, 0.23, darkSteel);
  }
  for (const y of [0.57, 2.62]) {
    ctx.box(upper, aX, aY + y, 3.04, 2.96, 0.19, 0.27, steel);
  }
  for (const y of [3.4, 7.4, 10.4]) {
    ctx.box(upper, chimX, keepH + y, chimZ, 2.83, 0.22, 2.83, iron);
  }
  // Anvil base, waist, and massive 4.8-wide top horn
  ctx.box(upper, aX, aY + 4.1, 0.6, 3.8, 1.0, 2.4, iron, { metalness: 0.78, roughness: 0.32 });
  ctx.box(upper, aX, aY + 5.2, 0.6, 2.4, 1.3, 1.8, iron, { metalness: 0.78, roughness: 0.32 });
  ctx.box(upper, aX, aY + 6.5, 0.6, 4.8, 1.4, 2.4, steel, { metalness: 0.85, roughness: 0.25 });
  ctx.box(upper, aX + faceDir * 2.9, aY + 6.7, 0.6, 1.6, 0.75, 1.4, steel, { metalness: 0.88, roughness: 0.22 });
  // Rivets along the anvil face
  for (let r = -2; r <= 2; r++) {
    ctx.box(upper, aX + r * 0.9, aY + 6.5, 1.85, 0.22, 0.22, 0.16, rivet, { metalness: 0.9, roughness: 0.2 });
  }
  // Colossal forge hammer upright beside anvil
  ctx.box(upper, aX - faceDir * 0.5, aY + 9.0, 1.1, 0.45, 4.4, 0.45, 0x78350f, { roughness: 0.9 });
  ctx.box(upper, aX - faceDir * 0.5, aY + 11.2, 1.1, 2.4, 1.4, 1.4, steel, { metalness: 0.85, roughness: 0.25 });

  // Huge iron shield-plates bolted onto camera-facing +Z wall (avoiding cat balcony [-1.8..1.8, 3.8..6.8])
  ctx.box(base, 0, 9.0, hd + 0.5, 6.2, 2.6, 0.75, darkSteel, { metalness: 0.75, roughness: 0.38 });
  ctx.box(base, 0, 9.0, hd + 0.92, 4.8, 1.6, 0.24, steel, { metalness: 0.82, roughness: 0.3 });
  for (const sx of [-2.85, 2.85]) {
    ctx.box(base, sx, 4.8, hd + 0.55, 1.75, 7.6, 0.8, iron, { metalness: 0.72, roughness: 0.4 });
    ctx.box(base, sx, 4.8, hd + 1.0, 1.15, 6.2, 0.24, steel, { metalness: 0.82, roughness: 0.3 });
    for (let k = 0; k < 4; k++) {
      ctx.box(base, sx, 1.8 + k * 2.0, hd + 1.16, 0.24, 0.24, 0.14, rivet, { metalness: 0.9 });
    }
  }
}

// 2. Clara — 圣辉修道院
// Tall alabaster-white Gothic cathedral needle spires (y=13..24) on all 4 towers,
// central golden cross spire, huge glowing golden stained-glass rose window (radius=2.2) on +Z wall.
function buildClaraCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const alabaster = 0xfaf7f0;
  const gold = 0xf59e0b;
  const haloGold = 0xfef08a;
  const roseMat = ctx.mat(haloGold, { emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.2, unique: true });
  ctx.addAnim({ type: 'pulse', mat: roseMat, base: 1.0, amp: 0.55, speed: 2.3 });

  // Tall Gothic alabaster needle spires on ALL 4 towers (y=13..24)
  for (const t of allTowers) {
    const spH = t.isRear ? 8.2 : 7.6;
    ctx.cyl(upper, t.x, t.baseY + 0.4, t.z, t.tw * 0.65, t.tw * 0.72, 0.9, 8, gold, { metalness: 0.78, roughness: 0.26 });
    ctx.cyl(upper, t.x, t.baseY + 0.8 + spH * 0.5, t.z, 0.12, t.tw * 0.62, spH, 6, alabaster, { roughness: 0.55 });
    // Golden needle cross finial
    const tipY = t.baseY + 0.8 + spH;
    ctx.box(upper, t.x, tipY + 0.9, t.z, 0.28, 2.0, 0.28, gold, { metalness: 0.82, roughness: 0.22 });
    ctx.box(upper, t.x, tipY + 1.2, t.z, 1.2, 0.28, 0.28, gold, { metalness: 0.82, roughness: 0.22 });
  }

  // Central Gothic Cathedral Lantern + Golden Cross Spire (y=11..24)
  ctx.box(upper, citX, keepH + 2.4, 0, 4.4, 4.8, 4.4, alabaster, { roughness: 0.58 });
  ctx.box(upper, citX, keepH + 4.9, 0, 4.8, 0.6, 4.8, gold, { metalness: 0.78, roughness: 0.25 });
  ctx.cyl(upper, citX, keepH + 8.4, 0, 0.16, 2.1, 6.8, 6, alabaster, { roughness: 0.52 });
  // Huge Golden Cross crowning the spire
  ctx.box(upper, citX, keepH + 12.6, 0, 0.48, 3.6, 0.48, gold, { metalness: 0.85, roughness: 0.2 });
  ctx.box(upper, citX, keepH + 13.1, 0, 2.4, 0.48, 0.48, gold, { metalness: 0.85, roughness: 0.2 });

  // HUGE glowing golden stained-glass rose window (radius=2.2) on +Z wall (y=9.5, above cat balcony)
  const roseY = 9.6;
  const roseZ = hd + 0.55;
  ctx.torus(upper, 0, roseY, roseZ + 0.15, 2.2, 0.28, gold, { metalness: 0.8, roughness: 0.24, tubSegs: 24 });
  const roseDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.22, 16), roseMat);
  ctx.geoCache.set(`clara_rose_${ctx.geoCache.size}`, roseDisc.geometry);
  roseDisc.rotation.x = Math.PI * 0.5;
  roseDisc.position.set(0, roseY, roseZ);
  upper.add(roseDisc);
  // Gothic spoke tracery over rose window
  for (let k = 0; k < 4; k++) {
    ctx.box(upper, 0, roseY, roseZ + 0.16, 4.1, 0.16, 0.16, alabaster, { rz: (k * Math.PI) / 4 });
  }
  for (let petal = 0; petal < 8; petal++) {
    const angle = (petal + 0.5) * Math.PI / 4;
    const x = Math.cos(angle);
    const y = roseY + Math.sin(angle);
    ctx.torus(upper, x, y, roseZ + 0.18, 0.4, 0.065, gold, { tubSegs: 10 });
    ctx.octa(upper, x, y, roseZ + 0.18, 0.2, petal % 2 === 0 ? 0xfbbf24 : 0xfda4af, {
      emissive: 0xffb86c, emissiveIntensity: 0.32,
    });
  }
  ctx.octa(upper, 0, roseY, roseZ + 0.28, 0.29, haloGold, { emissive: gold, emissiveIntensity: 0.5 });
  // Alabaster Gothic buttress columns flanking +Z wall
  for (const sx of [-2.8, 2.8]) {
    ctx.box(base, sx, 4.6, hd + 0.5, 1.2, 9.2, 1.0, alabaster, { roughness: 0.6 });
    ctx.box(base, sx, 9.3, hd + 0.5, 1.45, 0.6, 1.25, gold, { metalness: 0.78, roughness: 0.25 });
  }
}

// 3. Hawke — 鹰眼要塞
// Wide cantilevered double-deck timber-and-iron archer watch-galleries overhanging all 4 towers,
// reinforced battlements, giant gilded eagle crest on +Z wall.
function buildHawkeCastle(ctx) {
  const { base, upper, faceDir, hd, keepH, citX, allTowers } = ctx;
  const timber = 0x6b4423;
  const darkIron = 0x334155;
  const slate = 0x64748b;
  const gold = 0xfbbf24;
  const brass = 0xd97706;

  // Wide cantilevered timber watch-galleries + stepped slate pyramid roofs (Images 3 & 6)
  for (const t of allTowers) {
    ctx.machicolationRim(upper, t.x, t.baseY - 0.15, t.z, t.tw + 0.6, t.tw + 0.6, slate, darkIron);
    ctx.timberWatchGallery(upper, t.x, t.baseY + 0.55, t.z, t.tw + 1.1, t.tw + 1.1, timber, darkIron);
    ctx.recessedWindow(upper, t.x, t.baseY - 2.0, t.z + t.tw * 0.52, 'z', 0.75, 1.5, darkIron, gold, 0x0f766e);
  }

  // Central fortified eagle-eye watch-keep + rotating brass spyglass turret (y=11..21)
  ctx.box(upper, citX, keepH + 2.6, 0, 4.8, 5.2, 4.6, slate);
  ctx.box(upper, citX, keepH + 5.5, 0, 5.6, 0.7, 5.4, darkIron, { metalness: 0.68 });
  for (let i = -2; i <= 2; i++) {
    ctx.box(upper, citX + i * 1.15, keepH + 6.3, 2.5, 0.65, 0.95, 0.55, slate);
    ctx.box(upper, citX + i * 1.15, keepH + 6.3, -2.5, 0.65, 0.95, 0.55, slate);
  }
  const scope = new THREE.Group();
  scope.position.set(citX, keepH + 7.6, 0);
  upper.add(scope);
  ctx.cyl(scope, faceDir * 0.8, 0, 0, 0.32, 0.48, 3.6, 8, brass, { rz: -faceDir * Math.PI * 0.46, metalness: 0.8, roughness: 0.25 });
  ctx.cyl(scope, faceDir * 2.6, 0.22, 0, 0.4, 0.4, 0.22, 8, 0x7dd3fc, {
    rz: -faceDir * Math.PI * 0.46,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.0,
  });
  ctx.addAnim({ type: 'swayY', obj: scope, baseY: 0, amp: 0.45, speed: 0.9 });

  // GIANT gilded eagle crest across +Z wall (y=9.4, span=6.8!)
  const eY = 9.4;
  const eZ = hd + 0.65;
  ctx.box(upper, 0, eY, eZ, 1.4, 2.2, 0.6, gold, { metalness: 0.82, roughness: 0.25 });
  ctx.box(upper, 0, eY + 1.35, eZ + 0.15, 0.9, 0.9, 0.7, gold, { metalness: 0.85, roughness: 0.22 });
  for (const s of [-1, 1]) {
    ctx.box(upper, s * 1.6, eY + 0.4, eZ, 2.2, 1.3, 0.42, gold, { rz: s * 0.22, metalness: 0.82, roughness: 0.24 });
    ctx.box(upper, s * 3.1, eY + 1.0, eZ, 1.8, 0.85, 0.35, brass, { rz: s * 0.38, metalness: 0.8, roughness: 0.28 });
    // Armored iron ribs flanking +Z wall
    ctx.box(base, s * 2.9, 4.5, hd + 0.45, 0.9, 8.8, 0.75, darkIron, { metalness: 0.65 });
  }
}

// 4. Grom — 巨魔古石垒 (No corner towers: massive jagged mossy basalt Stonehenge monoliths rising from ground/keep)
function buildGromCastle(ctx) {
  const { base, upper, hd, hw, keepH, citX } = ctx;
  const basalt = 0x3f3d38;
  const darkRock = 0x292724;
  const moss = 0x4d7c0f;
  const tusk = 0xf5f5f4;
  const runeMat = ctx.mat(0xa3e635, { emissive: 0x84cc16, emissiveIntensity: 1.3, roughness: 0.3, unique: true });
  ctx.addAnim({ type: 'pulse', mat: runeMat, base: 0.95, amp: 0.55, speed: 1.8 });

  // Massive jagged Stonehenge basalt monoliths rising directly from the ground around all 4 corners!
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = sx * (hw * 0.9);
      const mz = sz * (hd * 1.02);
      const mh = sx < 0 ? 18.5 : 15.5;
      ctx.box(base, mx, mh * 0.45, mz, 2.6, mh, 2.4, basalt, { rz: sx * 0.14, rx: sz * 0.08 });
      ctx.box(base, mx - sx * 0.4, mh * 0.92, mz, 2.8, 1.1, 2.6, moss);
    }
  }

  // Central Stonehenge Trilithon Arch + Colossal Mossy Boulder Crag (y=11..22.5)
  ctx.box(upper, citX - 2.0, keepH + 4.4, 0, 1.8, 8.8, 2.4, basalt, { rz: 0.08 });
  ctx.box(upper, citX + 2.0, keepH + 4.4, 0, 1.8, 8.8, 2.4, basalt, { rz: -0.08 });
  ctx.box(upper, citX, keepH + 9.4, 0, 6.8, 2.4, 3.2, darkRock);
  ctx.box(upper, citX, keepH + 10.9, 0, 6.4, 1.0, 3.0, moss);
  // Glowing green stone-troll rune eyes on trilithon lintel facing +Z
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.3), runeMat);
    ctx.geoCache.set(`grom_eye_${ctx.geoCache.size}`, eye.geometry);
    eye.position.set(citX + s * 1.35, keepH + 9.4, 1.65);
    upper.add(eye);
  }

  // Colossal boulder & GIANT curving primal tusks on +Z wall
  ctx.box(upper, 0, 9.5, hd + 0.7, 5.4, 2.4, 1.6, basalt);
  ctx.box(upper, 0, 10.8, hd + 0.7, 5.6, 0.65, 1.7, moss);
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.9, 3.6, hd + 0.9, 2.1, 7.2, 1.8, darkRock, { rz: s * 0.1 });
    // Giant curving ivory primal tusks
    ctx.cyl(base, s * 2.9, 5.2, hd + 1.8, 0.12, 0.65, 6.2, 6, tusk, { rx: 0.28, rz: -s * 0.25 });
    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.24), runeMat);
    ctx.geoCache.set(`grom_r_${ctx.geoCache.size}`, rune.geometry);
    rune.position.set(s * 2.9, 4.0, hd + 1.85);
    base.add(rune);
  }
}

// 5. Robin — 舍伍德林堡
// Giant lush emerald oak treehouse canopy (big layered voxel foliage clusters span=11 crowning keep & towers!),
// timber beams, giant red-white archery target on +Z wall.
function buildRobinCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const oakBark = 0x5c3a21;
  const leafDark = 0x15803d;
  const leafMid = 0x16a34a;
  const leafBright = 0x4ade80;
  const targetWhite = 0xf8fafc;
  const targetRed = 0xef4444;
  const targetGold = 0xfacc15;

  // Thick timber treehouse canopy clusters crowning ALL 4 towers
  for (const t of allTowers) {
    ctx.box(upper, t.x, t.baseY + 0.7, t.z, t.tw + 0.8, 1.4, t.tw + 0.8, oakBark);
    ctx.box(upper, t.x, t.baseY + 2.6, t.z, 4.4, 2.8, 4.4, leafDark);
    ctx.box(upper, t.x + t.s * 0.5, t.baseY + 4.4, t.z, 3.4, 2.2, 3.4, leafMid);
    ctx.box(upper, t.x, t.baseY + 5.7, t.z, 2.2, 1.4, 2.2, leafBright);
  }

  // GIANT Oak Treehouse Trunk & Layered Emerald Canopy (span = 11!) crowning the keep (y=11..24)
  ctx.cyl(upper, citX, keepH + 3.2, 0, 1.8, 2.3, 6.4, 8, oakBark);
  // Massive layered voxel foliage clusters
  ctx.box(upper, citX, keepH + 7.2, 0, 10.6, 3.4, 8.4, leafDark);
  ctx.box(upper, citX - 2.4, keepH + 9.4, 1.0, 5.8, 3.0, 5.4, leafMid);
  ctx.box(upper, citX + 2.4, keepH + 9.6, -0.8, 5.6, 3.0, 5.4, leafMid);
  ctx.box(upper, citX, keepH + 11.4, 0, 6.2, 2.4, 5.0, leafBright);
  ctx.box(upper, citX, keepH + 12.8, 0, 3.4, 1.6, 3.0, leafBright);
  // A little timber lookout sits under the larger foliage instead of solid leaves all the way down.
  const lookoutY = keepH + 4.3;
  ctx.box(upper, citX, lookoutY, 2.55, 4.5, 0.27, 1.8, oakBark);
  for (const s of [-1, 1]) {
    ctx.box(upper, citX + s * 1.65, lookoutY - 0.62, 2.45, 0.24, 1.7, 0.24, oakBark, { rx: -0.55 });
    ctx.box(upper, citX + s * 2.12, lookoutY + 0.48, 3.38, 0.18, 1.05, 0.18, oakBark);
  }
  ctx.box(upper, citX, lookoutY + 0.96, 3.38, 4.45, 0.16, 0.16, 0x916440);
  for (let rung = 0; rung < 5; rung++) {
    ctx.box(upper, citX - 1.35, lookoutY - 0.26 - rung * 0.46, 3.42, 0.72, 0.14, 0.15, 0x916440);
  }
  for (const s of [-1, 1]) {
    ctx.box(upper, citX - 1.35 + s * 0.35, lookoutY - 1.08, 3.42, 0.12, 2.25, 0.14, oakBark);
  }
  // Swaying emerald ivy vines hanging from canopy
  for (let i = -2; i <= 2; i++) {
    const vine = ctx.box(upper, citX + i * 2.1, keepH + 4.2, 3.8, 0.35, 3.8, 0.35, leafMid);
    ctx.addAnim({ type: 'swayZ', obj: vine, baseZ: 0, amp: 0.1, speed: 1.9, phase: i * 1.1 });
  }

  // Asymmetric lookout gable turret & timber side porch (Image 2 cliffside keep)
  ctx.machicolationRim(upper, citX - ctx.faceDir * 2.2, keepH + 4.4, -1.6, 2.8, 2.8, 0x9ca3af, 0x6b7280);
  ctx.pitchedGableRoof(upper, citX - ctx.faceDir * 2.2, keepH + 5.1, -1.6, 3.2, 3.2, 2.6, 0x9a3412, oakBark, 'x');
  ctx.voxelPineTree(base, -ctx.faceDir * 2.5, 0.0, hd + 1.25, 1.05, false);
  ctx.voxelPineTree(base, ctx.faceDir * 2.6, 0.0, hd + 1.15, 0.85, false);
  // GIANT red-white-gold archery target (radius = 2.0) on +Z wall (y=9.5, above cat balcony)
  const ty = 9.5;
  const tz = hd + 0.55;
  ctx.cyl(upper, 0, ty, tz, 2.05, 2.05, 0.35, 16, targetWhite, { rx: Math.PI * 0.5 });
  ctx.cyl(upper, 0, ty, tz + 0.12, 1.5, 1.5, 0.25, 16, targetRed, { rx: Math.PI * 0.5 });
  ctx.cyl(upper, 0, ty, tz + 0.2, 0.95, 0.95, 0.2, 16, targetWhite, { rx: Math.PI * 0.5 });
  ctx.cyl(upper, 0, ty, tz + 0.28, 0.45, 0.45, 0.18, 12, targetGold, { rx: Math.PI * 0.5 });
  // Giant arrow stuck in bullseye
  ctx.cyl(upper, 0.2, ty + 0.1, tz + 1.1, 0.1, 0.1, 2.2, 6, oakBark, { rx: Math.PI * 0.5 + 0.12 });
  // Tudor timber frame beams on +Z flanks
  for (const sx of [-2.85, 2.85]) {
    ctx.box(base, sx, 4.8, hd + 0.4, 0.65, 9.6, 0.6, oakBark);
    ctx.box(base, sx, 4.8, hd + 0.55, 1.8, 0.5, 0.45, oakBark, { rz: sx > 0 ? 0.65 : -0.65 });
  }
}

// 6. Ignis — 焦炎黑曜塔
// Pitch-black obsidian walls, jagged obsidian volcanic caldera spikes (y=13..24),
// roaring molten magma core, bright glowing orange-red lava waterfall pouring down +Z wall.
function buildIgnisCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const obsidian = 0x18131d;
  const basalt = 0x2c2030;
  const magma = 0xff4d00;
  const coreFire = 0xfef08a;
  const magmaMat = ctx.mat(magma, { emissive: 0xff3d00, emissiveIntensity: 1.6, roughness: 0.22, unique: true });
  ctx.addAnim({ type: 'pulse', mat: magmaMat, base: 1.2, amp: 0.7, speed: 3.2 });

  // Jagged obsidian volcanic spikes on ALL 4 towers (y=13..24)
  for (const t of allTowers) {
    const spH = t.isRear ? 8.8 : 7.8;
    ctx.cyl(upper, t.x, t.baseY + spH * 0.48, t.z, 0.1, t.tw * 0.78, spH, 5, obsidian, {
      rz: t.s * 0.12,
      rx: (t.isRear ? -0.1 : 0.1),
    });
    ctx.cyl(upper, t.x + t.s * 0.8, t.baseY + 2.4, t.z, 0.08, 0.85, 5.0, 4, basalt, { rz: -t.s * 0.25 });
    const glowVein = new THREE.Mesh(new THREE.BoxGeometry(0.4, spH * 0.6, 0.4), magmaMat);
    ctx.geoCache.set(`ignis_v_${ctx.geoCache.size}`, glowVein.geometry);
    glowVein.position.set(t.x, t.baseY + spH * 0.35, t.z + 0.75);
    upper.add(glowVein);
  }

  // Roaring volcanic caldera crater crowning the keep (y=11..22)
  ctx.cyl(upper, citX, keepH + 3.4, 0, 2.8, 3.8, 6.8, 7, obsidian);
  // Jagged caldera rim teeth
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.cyl(upper, citX + Math.cos(a) * 2.5, keepH + 8.0, Math.sin(a) * 2.5, 0.1, 0.9, 3.6, 4, obsidian);
  }
  const magmaCore = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.8, 8), magmaMat);
  ctx.geoCache.set(`ignis_core_${ctx.geoCache.size}`, magmaCore.geometry);
  magmaCore.position.set(citX, keepH + 6.9, 0);
  upper.add(magmaCore);
  for (let i = 0; i < 3; i++) {
    const flare = ctx.box(upper, citX + (i - 1) * 1.0, keepH + 8.8 + i * 0.8, 0, 1.3, 2.4, 1.3, i === 1 ? coreFire : magma, {
      basic: true,
    });
    ctx.addAnim({ type: 'bob', obj: flare, baseY: flare.position.y, amp: 0.75, speed: 3.6 + i * 0.5, phase: i * 1.4 });
  }

  // BRIGHT glowing orange-red lava waterfalls pouring down +Z wall (at x = ±2.6, clear of cat balcony!)
  for (const sx of [-2.6, 2.6]) {
    const fall = new THREE.Mesh(new THREE.BoxGeometry(1.35, 10.8, 0.48), magmaMat);
    ctx.geoCache.set(`ignis_fall_${ctx.geoCache.size}`, fall.geometry);
    fall.position.set(sx, 5.6, hd + 0.42);
    base.add(fall);
    // Glowing lava pool at base of +Z wall
    const pool = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 1.8), magmaMat);
    ctx.geoCache.set(`ignis_pool_${ctx.geoCache.size}`, pool.geometry);
    pool.position.set(sx, 0.3, hd + 1.1);
    base.add(pool);
  }
  // Upper molten spillway bar across +Z parapet
  const spill = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.1, 0.55), magmaMat);
  ctx.geoCache.set(`ignis_spill_${ctx.geoCache.size}`, spill.geometry);
  spill.position.set(0, 10.5, hd + 0.48);
  upper.add(spill);
}

// 7. Elsa — 极霜冰晶宫
// Snow-white & ice-blue walls, giant jagged translucent cyan-white ice crystal spires (y=13..25)
// replacing all roofs + floating spinning frost prisms.
function buildElsaCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const snow = 0xf8fafc;
  const crystalCyan = 0x7dd3fc;
  const crystalWhite = 0xe0f2fe;
  const iceOpts = {
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.82,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
  };

  // Giant jagged translucent ice crystal spires replacing ALL 4 tower roofs (y=13..25)
  for (const t of allTowers) {
    const spH = t.isRear ? 9.4 : 8.4;
    ctx.cyl(upper, t.x, t.baseY + spH * 0.48, t.z, 0.08, t.tw * 0.72, spH, 6, crystalCyan, iceOpts);
    ctx.cyl(upper, t.x + t.s * 0.9, t.baseY + 3.0, t.z + 0.5, 0.06, 0.95, 6.2, 5, crystalWhite, {
      ...iceOpts,
      rz: -t.s * 0.22,
      rx: 0.15,
    });
    ctx.cyl(upper, t.x - t.s * 0.7, t.baseY + 2.2, t.z - 0.5, 0.06, 0.75, 4.8, 5, crystalCyan, {
      ...iceOpts,
      rz: t.s * 0.26,
    });
    ctx.box(upper, t.x, t.baseY - 0.03, t.z, t.tw + 0.58, 0.27, t.tw + 0.58, snow);
    for (let i = -1; i <= 1; i++) {
      const length = 0.64 + (i + 1) * 0.19;
      ctx.cyl(upper, t.x + i * t.tw * 0.31, t.baseY - length / 2,
        t.z + t.s * (t.tw * 0.5 + 0.22), 0.17, 0.025, length, 5, crystalWhite, iceOpts);
    }
  }

  // Towering Glacial Crystal Spire crowning the keep (y=11..25)
  ctx.cyl(upper, citX, keepH + 6.8, 0, 0.12, 2.8, 13.6, 6, crystalWhite, {
    ...iceOpts,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    ctx.cyl(upper, citX + Math.cos(a) * 2.2, keepH + 4.4, Math.sin(a) * 2.2, 0.08, 1.15, 8.6, 5, crystalCyan, {
      ...iceOpts,
      rz: -Math.cos(a) * 0.22,
      rx: Math.sin(a) * 0.22,
    });
  }

  // Snow-capped machicolations, warm alpine lanterns & voxel pine trees (Image 4)
  for (const t of allTowers) {
    ctx.machicolationRim(upper, t.x, t.baseY - 0.12, t.z, t.tw + 0.35, t.tw + 0.35, 0xe2e8f0, 0x94a3b8);
    ctx.recessedWindow(upper, t.x, t.baseY - 1.9, t.z + t.tw * 0.52, 'z', 0.65, 1.4, 0x475569, 0xfbbf24);
  }
  ctx.voxelPineTree(base, -ctx.faceDir * 2.7, 0.0, hd + 1.2, 1.1, true);
  ctx.voxelPineTree(base, ctx.faceDir * 2.7, 0.0, hd + 1.15, 0.9, true);
  // Floating spinning frost prisms orbiting the central spire!
  for (let i = 0; i < 5; i++) {
    const prism = ctx.octa(upper, citX, keepH + 10.5, 0, 0.95, crystalWhite, {
      ...iceOpts,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.95,
    });
    ctx.addAnim({
      type: 'orbit',
      obj: prism,
      cx: citX,
      cy: keepH + 10.5,
      cz: 0,
      radius: 4.1,
      speed: 1.0,
      phase: (i / 5) * Math.PI * 2,
      bobAmp: 0.5,
    });
  }

  // Snow-draped +Z cornice, giant icicles & glacial crystal star crest
  ctx.box(upper, 0, 10.4, hd + 0.55, 7.2, 0.8, 1.1, snow, { roughness: 0.85 });
  for (let k = -3; k <= 3; k++) {
    ctx.cyl(upper, k * 1.0, 9.2, hd + 0.85, 0.28, 0.04, 1.9, 5, crystalCyan, iceOpts);
  }
  const star = ctx.octa(upper, 0, 9.5, hd + 1.0, 1.35, crystalWhite, { ...iceOpts, emissive: 0x38bdf8, emissiveIntensity: 0.8 });
  ctx.addAnim({ type: 'spinZ', obj: star, speed: 0.8 });
}

// 8. Vick — 疫毒炼金堡
// Dark-purple crooked alchemical spires, giant glowing neon-green bubbling poison cauldron (radius=2.6)
// crowning the keep, glowing green ooze pipes & vats on +Z wall.
function buildVickCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const darkPurple = 0x3b1d5e;
  const iron = 0x2e2538;
  const copper = 0xb45309;
  const neonGreen = 0x22c55e;
  const limeBright = 0x86efac;
  const oozeMat = ctx.mat(neonGreen, { emissive: 0x16a34a, emissiveIntensity: 1.55, roughness: 0.18, unique: true });
  ctx.addAnim({ type: 'pulse', mat: oozeMat, base: 1.1, amp: 0.65, speed: 2.8 });

  // Dark-purple CROOKED alchemical spires on ALL 4 towers (y=13..23)
  for (const t of allTowers) {
    ctx.cyl(upper, t.x, t.baseY + 2.4, t.z, 1.0, t.tw * 0.72, 4.8, 6, darkPurple, { rz: t.s * 0.16 });
    ctx.cyl(upper, t.x - t.s * 0.5, t.baseY + 5.8, t.z, 0.12, 1.15, 3.8, 6, darkPurple, { rz: -t.s * 0.24 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), oozeMat);
    ctx.geoCache.set(`vick_orb_${ctx.geoCache.size}`, orb.geometry);
    orb.position.set(t.x - t.s * 0.9, t.baseY + 7.8, t.z);
    upper.add(orb);
  }

  // GIANT glowing neon-green bubbling poison cauldron (radius=2.6) crowning the keep (y=11..19.5)
  ctx.cyl(upper, citX, keepH + 1.0, 0, 2.2, 2.5, 2.0, 10, iron, { metalness: 0.55 });
  ctx.sphere(upper, citX, keepH + 3.4, 0, 2.7, 12, 10, iron, { metalness: 0.65, roughness: 0.4 });
  ctx.torus(upper, citX, keepH + 5.2, 0, 2.6, 0.38, darkPurple, { rx: Math.PI * 0.5, metalness: 0.5 });
  const brew = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.55, 12), oozeMat);
  ctx.geoCache.set(`vick_brew_${ctx.geoCache.size}`, brew.geometry);
  brew.position.set(citX, keepH + 5.3, 0);
  upper.add(brew);
  // Giant rising neon-green poison bubbles
  for (let i = 0; i < 5; i++) {
    const bx = citX + Math.cos(i * 1.3) * 1.3;
    const bz = Math.sin(i * 1.3) * 1.3;
    const bub = ctx.sphere(upper, bx, keepH + 6.4 + i * 0.9, bz, 0.62 - i * 0.06, 8, 8, limeBright, {
      emissive: neonGreen,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.88,
    });
    ctx.addAnim({ type: 'bob', obj: bub, baseY: bub.position.y, amp: 0.85, speed: 2.4 + i * 0.3, phase: i * 1.2 });
  }

  // Glowing green ooze pipes & bubbling alchemy vats on +Z wall
  for (const sx of [-2.75, 2.75]) {
    ctx.cyl(base, sx, 2.2, hd + 1.05, 1.2, 1.15, 4.0, 10, iron, { metalness: 0.5 });
    const vatLiq = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 3.6, 10), oozeMat);
    ctx.geoCache.set(`vick_vl_${ctx.geoCache.size}`, vatLiq.geometry);
    vatLiq.position.set(sx, 2.6, hd + 1.05);
    base.add(vatLiq);
    // Copper alchemy pipes climbing up +Z wall
    ctx.cyl(base, sx, 6.8, hd + 0.6, 0.32, 0.32, 6.4, 6, copper, { metalness: 0.72, roughness: 0.3 });
    ctx.cyl(base, sx * 0.55, 9.6, hd + 0.6, 0.28, 0.28, 2.8, 6, neonGreen, {
      rz: Math.PI * 0.5,
      emissive: 0x16a34a,
      emissiveIntensity: 1.1,
    });
  }
}

// 9. Lance — 赤焰圣骑堡
// Gleaming white-gold tall conical knight-lance spires (y=14..25) with fluttering crimson pennants,
// blazing fiery lance-arch across the keep.
function buildLanceCastle(ctx) {
  const { base, upper, faceDir, hd, keepH, citX, allTowers } = ctx;
  const ivory = 0xfefce8;
  const gold = 0xfbbf24;
  const crimson = 0xdc2626;
  const flame = 0xf97316;

  // Tall conical white-gold & crimson knight-lance spires on ALL 4 towers (y=13..25)
  for (const t of allTowers) {
    const spH = t.isRear ? 9.2 : 8.2;
    ctx.cyl(upper, t.x, t.baseY + 0.45, t.z, t.tw * 0.72, t.tw * 0.72, 0.85, 10, gold, { metalness: 0.82, roughness: 0.24 });
    ctx.cyl(upper, t.x, t.baseY + 0.85 + spH * 0.5, t.z, 0.1, t.tw * 0.65, spH, 10, crimson, { roughness: 0.45 });
    // Gold spiral rings on lance spire
    ctx.torus(upper, t.x, t.baseY + 3.2, t.z, t.tw * 0.46, 0.16, gold, { rx: Math.PI * 0.5, metalness: 0.82 });
    ctx.torus(upper, t.x, t.baseY + 5.8, t.z, t.tw * 0.28, 0.14, gold, { rx: Math.PI * 0.5, metalness: 0.82 });
    // Fluttering crimson pennant at spire tip
    const pen = ctx.box(upper, t.x + faceDir * 1.1, t.baseY + spH + 0.3, t.z, 2.2, 0.85, 0.12, crimson, {
      emissive: 0x991b1b,
      emissiveIntensity: 0.4,
      doubleSide: true,
    });
    ctx.addAnim({ type: 'swayY', obj: pen, baseY: 0, amp: 0.2, speed: 3.6, phase: t.s * 1.2 });
  }

  // Blazing Fiery Lance-Arch crowning the central keep (y=11..23)
  ctx.box(upper, citX, keepH + 2.2, 0, 4.4, 4.4, 4.0, ivory, { roughness: 0.5 });
  ctx.box(upper, citX, keepH + 4.5, 0, 4.8, 0.6, 4.4, gold, { metalness: 0.8 });
  // Giant crossed golden lances forming a fiery arch
  for (const s of [-1, 1]) {
    ctx.cyl(upper, citX + s * 1.2, keepH + 8.6, 0, 0.12, 0.42, 9.6, 8, gold, {
      rz: s * 0.48,
      metalness: 0.85,
      roughness: 0.2,
    });
  }
  const fireCrest = ctx.octa(upper, citX, keepH + 9.2, 0.6, 1.65, flame, {
    emissive: 0xea580c,
    emissiveIntensity: 1.35,
  });
  ctx.addAnim({ type: 'bob', obj: fireCrest, baseY: fireCrest.position.y, amp: 0.4, speed: 3.2 });

  // Crimson-gold tournament crest & crossed lances on +Z wall
  ctx.box(upper, 0, 9.4, hd + 0.55, 3.2, 2.4, 0.5, crimson);
  ctx.box(upper, 0, 9.4, hd + 0.85, 0.55, 2.0, 0.2, gold, { metalness: 0.82 });
  ctx.box(upper, 0, 9.4, hd + 0.85, 2.2, 0.5, 0.2, gold, { metalness: 0.82 });
  for (const s of [-1, 1]) {
    ctx.cyl(base, s * 2.75, 4.8, hd + 0.65, 0.08, 0.22, 8.6, 6, gold, { rz: -s * 0.12, metalness: 0.82 });
  }
}

// 10. Kahn — 狼骑汗帐垒 (No corner towers: low wooden steppe palisade + giant central Mongolian Yurt dome!)
function buildKahnCastle(ctx) {
  const { base, upper, hd, hw, keepH, citX } = ctx;
  const log = 0x5c3a21;
  const creamFelt = 0xf5ebd6;
  const ochre = 0xd97706;
  const crimson = 0xb91c1c;
  const gold = 0xfbbf24;
  const tail = 0xfef3c7;

  // Timber steppe palisade corner totems & horse-tail standards (Tug) planted directly on keep corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (hw * 0.85);
      const pz = sz * (hd * 0.88);
      ctx.cyl(upper, px, keepH + 3.2, pz, 0.16, 0.24, 6.4, 6, log);
      ctx.torus(upper, px, keepH + 5.6, pz, 0.72, 0.16, gold, { rx: Math.PI * 0.5, metalness: 0.78 });
      const tug = ctx.cyl(upper, px, keepH + 4.2, pz, 0.65, 0.22, 2.6, 6, tail);
      ctx.addAnim({ type: 'swayZ', obj: tug, baseZ: 0, amp: 0.16, speed: 2.9, phase: sx + sz });
    }
  }

  // GIANT Cream-and-Gold Mongolian War Yurt (汗帐) Dome (radius = 3.8!) crowning the keep (y=11..19.5)
  const yY = keepH;
  ctx.cyl(upper, citX, yY + 1.8, 0, 3.8, 3.9, 3.6, 14, creamFelt, { roughness: 0.9 });
  ctx.cyl(upper, citX, yY + 2.0, 0, 3.96, 3.96, 0.75, 14, crimson);
  ctx.cyl(upper, citX, yY + 3.4, 0, 3.98, 3.98, 0.45, 14, gold, { metalness: 0.72 });
  // Conical-domed yurt roof
  ctx.dome(upper, citX, yY + 3.4, 0, 3.85, 14, 10, creamFelt, { roughness: 0.88, sy: 0.85 });
  ctx.cyl(upper, citX, yY + 5.6, 0, 1.35, 3.5, 2.2, 14, ochre, { roughness: 0.82 });
  // Golden Toono (smoke crown) + central banner spear
  ctx.torus(upper, citX, yY + 6.9, 0, 1.3, 0.24, gold, { rx: Math.PI * 0.5, metalness: 0.8 });
  ctx.cyl(upper, citX, yY + 8.4, 0, 0.12, 0.2, 3.2, 6, gold, { metalness: 0.82 });

  // Tall spiked wooden war-palisade wall along +Z base & parapet
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) <= 1) {
      // Short lower spikes below cat balcony only
      ctx.cyl(base, i * 0.9, 1.6, hd + 0.9, 0.06, 0.34, 3.2, 6, log, { rx: 0.18 });
    } else {
      ctx.cyl(base, i * 1.05, 4.4, hd + 0.85, 0.08, 0.42, 8.8, 6, log, { rx: 0.14 });
    }
  }
  // Curved giant war-horns on upper +Z parapet
  for (const s of [-1, 1]) {
    ctx.cyl(upper, s * 2.1, 9.8, hd + 0.9, 0.12, 0.48, 3.4, 6, tail, { rz: -s * 0.65, rx: 0.25 });
  }
}

// 11. Leah — 疾风沙城寨
// Warm desert gold sandstone walls, Arabian/desert crimson-gold onion domes on towers & keep,
// large fluttering crimson desert wind-sails.
function buildLeahCastle(ctx) {
  const { base, upper, faceDir, hd, keepH, citX, allTowers } = ctx;
  const sandstone = 0xf5d0a9;
  const crimson = 0xdc2626;
  const gold = 0xfbbf24;
  const wood = 0x78350f;

  // Arabian crimson-gold ONION DOMES on ALL 4 towers + large fluttering crimson desert wind-sails!
  for (const t of allTowers) {
    ctx.cyl(upper, t.x, t.baseY + 0.4, t.z, t.tw * 0.62, t.tw * 0.68, 0.9, 10, gold, { metalness: 0.78 });
    // Bulging onion dome
    ctx.sphere(upper, t.x, t.baseY + 2.2, t.z, t.tw * 0.82, 12, 10, crimson, { roughness: 0.45, sy: 1.08 });
    ctx.cyl(upper, t.x, t.baseY + 4.4, t.z, 0.08, t.tw * 0.42, 2.2, 10, gold, { metalness: 0.82, roughness: 0.22 });
    // Large fluttering crimson wind-sails rigged on rear towers
    if (t.isRear) {
      ctx.cyl(upper, t.x, t.baseY + 4.6, t.z, 0.14, 0.18, 7.2, 6, wood, { rz: -faceDir * 0.24 });
      const sail = ctx.box(upper, t.x - faceDir * 1.1, t.baseY + 5.6, t.z, 3.4, 4.4, 0.16, crimson, {
        rz: -faceDir * 0.24,
        doubleSide: true,
      });
      ctx.box(sail, 0, 1.5, 0, 3.45, 0.55, 0.2, gold, { metalness: 0.75 });
      ctx.addAnim({ type: 'swayY', obj: sail, baseY: 0, amp: 0.22, speed: 3.4, phase: t.s });
    }
  }

  // GIANT Central Arabian Crimson-Gold Onion Dome crowning the keep (y=11..22.5)
  ctx.cyl(upper, citX, keepH + 1.6, 0, 3.1, 3.3, 3.2, 12, sandstone);
  ctx.cyl(upper, citX, keepH + 3.4, 0, 3.3, 3.3, 0.6, 12, gold, { metalness: 0.8 });
  ctx.sphere(upper, citX, keepH + 5.8, 0, 3.25, 14, 12, crimson, { roughness: 0.42, sy: 1.05 });
  ctx.cyl(upper, citX, keepH + 9.4, 0, 0.1, 1.35, 3.2, 10, gold, { metalness: 0.85, roughness: 0.2 });
  // Golden crescent finial
  ctx.torus(upper, citX, keepH + 11.4, 0, 0.95, 0.18, gold, { metalness: 0.85, roughness: 0.2 });

  // Desert crimson silk awning & golden crescent crest on +Z wall
  ctx.box(upper, 0, 9.6, hd + 0.7, 6.2, 1.5, 0.9, crimson, { rx: 0.35 });
  ctx.box(upper, 0, 8.9, hd + 1.15, 6.3, 0.35, 0.25, gold, { metalness: 0.8 });
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.8, 4.6, hd + 0.45, 1.1, 9.2, 0.8, sandstone);
    ctx.box(base, s * 2.8, 9.4, hd + 0.6, 1.3, 0.6, 1.0, gold, { metalness: 0.78 });
  }
}

// 12. Temur — 苍狼风雕堡
// Stepped steppe sandstone terrace, giant spinning eagle-wing wind-vane turbine (span=7) towering at y=21,
// fluttering turquoise wind-ribbons.
function buildTemurCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const sandstone = 0x7aa39e;
  const darkSlate = 0x3b5956;
  const turquoise = 0x14b8a6;
  const brightTeal = 0x5eead4;
  const bronze = 0xd97706;

  // Stepped steppe terrace caps + fluttering turquoise wind-ribbons on ALL 4 towers
  for (const t of allTowers) {
    ctx.box(upper, t.x, t.baseY + 0.6, t.z, t.tw + 0.9, 1.2, t.tw + 0.9, sandstone);
    ctx.box(upper, t.x, t.baseY + 1.6, t.z, t.tw * 0.78, 0.9, t.tw * 0.78, darkSlate);
    ctx.cyl(upper, t.x, t.baseY + 3.8, t.z, 0.14, 0.2, 4.2, 6, bronze, { metalness: 0.75 });
    for (let r = 0; r < 2; r++) {
      const rib = ctx.box(upper, t.x + (r === 0 ? 0.6 : -0.6), t.baseY + 3.6 - r * 0.4, t.z + 0.3, 0.22, 3.6, 0.75, r === 0 ? turquoise : brightTeal, {
        emissive: 0x0d9488,
        emissiveIntensity: 0.35,
        doubleSide: true,
      });
      ctx.addAnim({ type: 'swayZ', obj: rib, baseZ: 0, amp: 0.24, speed: 3.6 + r * 0.6, phase: t.s + r });
    }
  }

  // Stepped Steppe Sandstone Terrace crowning the keep (y=11..18)
  ctx.box(upper, citX, keepH + 1.4, 0, 5.6, 2.8, 5.4, sandstone);
  ctx.box(upper, citX, keepH + 3.6, 0, 4.2, 1.8, 4.0, darkSlate);
  ctx.box(upper, citX, keepH + 5.1, 0, 2.8, 1.2, 2.8, turquoise);
  // Tall bronze turbine mast rising to y = 21
  ctx.cyl(upper, citX, keepH + 7.8, 0, 0.32, 0.45, 5.2, 8, bronze, { metalness: 0.78, roughness: 0.28 });

  // GIANT spinning eagle-wing wind-vane turbine (span = 7.4!) towering at y = 21!
  const turbine = new THREE.Group();
  turbine.position.set(citX, keepH + 10.4, 0); // ~21.0
  upper.add(turbine);
  ctx.sphere(turbine, 0, 0, 0, 0.85, 8, 8, bronze, { metalness: 0.82 });
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = ang;
    turbine.add(arm);
    ctx.box(arm, 2.1, 0.2, 0, 3.7, 0.28, 1.35, b % 2 === 0 ? brightTeal : turquoise, {
      rx: 0.38,
      emissive: 0x0d9488,
      emissiveIntensity: 0.45,
    });
    ctx.box(arm, 3.4, 0.45, 0, 1.1, 0.24, 0.9, bronze, { rx: 0.38, metalness: 0.78 });
  }
  ctx.addAnim({ type: 'spinY', obj: turbine, speed: 1.8 });

  // Stepped steppe terrace buttresses & turquoise wing frieze on +Z wall
  ctx.box(upper, 0, 9.4, hd + 0.55, 6.2, 1.8, 0.75, turquoise, { emissive: 0x0d9488, emissiveIntensity: 0.3 });
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.85, 2.0, hd + 0.95, 2.0, 4.0, 1.5, sandstone);
    ctx.box(base, s * 2.85, 5.2, hd + 0.65, 1.4, 3.2, 0.9, darkSlate);
  }
}

// 13. Tesla — 雷霆线圈塔
// Copper-brass domed lab, TWO colossal towering Tesla coils (y=12..25) with bright glowing
// cyan-violet capacitor rings and crackling animated lightning bridge between them!
function buildTeslaCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const copper = 0xc2692b;
  const brass = 0xd97706;
  const darkIron = 0x262d42;
  const arcCyan = 0x67e8f9;
  const arcViolet = 0xa78bfa;
  const arcMat = ctx.mat(arcCyan, { emissive: 0x38bdf8, emissiveIntensity: 1.75, roughness: 0.12, unique: true });
  ctx.addAnim({ type: 'pulse', mat: arcMat, base: 1.2, amp: 0.9, speed: 8.5 });

  // Front towers: copper-brass domed capacitor labs; Rear towers: TWO COLOSSAL TESLA COILS (y=14..25)!
  const coilTips = [];
  for (const t of allTowers) {
    if (!t.isRear) {
      ctx.cyl(upper, t.x, t.baseY + 0.8, t.z, t.tw * 0.68, t.tw * 0.72, 1.6, 10, darkIron, { metalness: 0.65 });
      ctx.dome(upper, t.x, t.baseY + 1.5, t.z, t.tw * 0.68, 10, 8, copper, { metalness: 0.78, roughness: 0.28 });
      ctx.cyl(upper, t.x, t.baseY + 3.6, t.z, 0.15, 0.25, 2.2, 6, brass, { metalness: 0.82 });
    } else {
      const cBase = t.baseY;
      ctx.cyl(upper, t.x, cBase + 4.4, t.z, 0.55, 0.85, 8.8, 10, copper, { metalness: 0.82, roughness: 0.24 });
      for (let r = 0; r < 4; r++) {
        ctx.torus(upper, t.x, cBase + 1.8 + r * 1.9, t.z, 1.75 - r * 0.14, 0.24, r % 2 === 0 ? arcCyan : arcViolet, {
          emissive: r % 2 === 0 ? 0x0ea5e9 : 0x7c3aed,
          emissiveIntensity: 1.35,
          rx: Math.PI * 0.5,
        });
      }
      // Huge brass toroid discharge crown at y ~ 24.4
      ctx.torus(upper, t.x, cBase + 9.2, t.z, 1.35, 0.45, brass, { rx: Math.PI * 0.5, metalness: 0.88, roughness: 0.18 });
      coilTips.push({ x: t.x, y: cBase + 9.4, z: t.z });
    }
  }

  // Crackling animated lightning bridge arcing between the two colossal Tesla coils!
  if (coilTips.length === 2) {
    const [a, b] = coilTips;
    const span = Math.abs(b.z - a.z);
    for (let i = 0; i < 4; i++) {
      const segZ = a.z + ((i + 0.5) / 4) * (b.z - a.z);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, span / 4 + 0.45), arcMat);
      ctx.geoCache.set(`tesla_arc_${ctx.geoCache.size}`, seg.geometry);
      seg.position.set(a.x, a.y + (i % 2 === 0 ? 0.6 : -0.35), segZ);
      seg.rotation.x = i % 2 === 0 ? 0.22 : -0.22;
      upper.add(seg);
      ctx.addAnim({ type: 'bob', obj: seg, baseY: seg.position.y, amp: 0.42, speed: 13.0, phase: i * 1.8 });
    }
  }

  // Central Copper-Brass Domed Laboratory (y=11..18)
  ctx.cyl(upper, citX, keepH + 1.8, 0, 3.1, 3.3, 3.6, 12, darkIron, { metalness: 0.6 });
  ctx.dome(upper, citX, keepH + 3.5, 0, 3.15, 12, 10, copper, { metalness: 0.8, roughness: 0.25 });
  ctx.torus(upper, citX, keepH + 3.6, 0, 3.25, 0.26, brass, { rx: Math.PI * 0.5, metalness: 0.85 });
  const plasma = ctx.octa(upper, citX, keepH + 7.6, 0, 1.0, arcCyan, { emissive: 0x38bdf8, emissiveIntensity: 1.5 });
  ctx.addAnim({ type: 'spinY', obj: plasma, speed: 2.2 });

  // Glowing cyan capacitor coils & copper power conduits on +Z wall
  for (const s of [-1, 1]) {
    ctx.cyl(base, s * 2.8, 4.8, hd + 0.65, 0.42, 0.42, 8.8, 8, copper, { metalness: 0.8 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 6.2, 8), arcMat);
    ctx.geoCache.set(`tesla_t_${ctx.geoCache.size}`, tube.geometry);
    tube.position.set(s * 2.8, 4.8, hd + 1.05);
    base.add(tube);
    for (const y of [2.05, 4.8, 7.55]) {
      ctx.torus(base, s * 2.8, y, hd + 1.05, 0.38, 0.12, 0xe2e8f0, { rx: Math.PI * 0.5, tubSegs: 10 });
      ctx.box(base, s * 2.8, y, hd + 0.35, 0.7, 0.29, 1.15, darkIron);
    }
  }
  ctx.box(upper, 0, 9.5, hd + 0.6, 5.6, 1.4, 0.7, brass, { metalness: 0.78 });
  ctx.box(upper, 0, 9.5, hd + 0.99, 3.8, 0.75, 0.14, darkIron);
  for (let contact = -2; contact <= 2; contact++) {
    ctx.box(upper, contact * 0.64, 9.5, hd + 1.09, 0.28, 0.38, 0.14, contact % 2 === 0 ? arcCyan : arcViolet, {
      emissive: contact % 2 === 0 ? 0x0ea5e9 : 0x7c3aed, emissiveIntensity: 0.9,
    });
  }
}

// 14. Draco — 龙脊熔岩堡
// Dark volcanic basalt fortress crowned by massive spread obsidian-and-lava dragon wings (span=13!)
// & giant curved dragon horns framing the keep.
function buildDracoCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const obsidian = 0x1c1221;
  const basalt = 0x36223d;
  const horn = 0xf5d0fe;
  const lavaMagenta = 0xe879f9;
  const lavaOrange = 0xff5500;
  const lavaMat = ctx.mat(lavaOrange, { emissive: 0xea580c, emissiveIntensity: 1.5, roughness: 0.22, unique: true });
  ctx.addAnim({ type: 'pulse', mat: lavaMat, base: 1.1, amp: 0.65, speed: 2.9 });

  // Giant curved dragon horns on ALL 4 towers (y=13..23)
  for (const t of allTowers) {
    ctx.cyl(upper, t.x, t.baseY + 2.4, t.z, 0.45, t.tw * 0.68, 5.0, 5, obsidian, { rz: t.s * 0.18 });
    ctx.cyl(upper, t.x - t.s * 0.7, t.baseY + 6.0, t.z, 0.08, 0.5, 4.0, 5, horn, { rz: -t.s * 0.28 });
  }

  // Central Volcanic Dragon Roost + MASSIVE SPREAD OBSIDIAN-AND-LAVA DRAGON WINGS (span = 13!)
  ctx.cyl(upper, citX, keepH + 2.4, 0, 2.8, 3.5, 4.8, 7, basalt);
  const roostCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 0), lavaMat);
  ctx.geoCache.set(`draco_c_${ctx.geoCache.size}`, roostCore.geometry);
  roostCore.position.set(citX, keepH + 6.4, 0);
  upper.add(roostCore);
  ctx.addAnim({ type: 'spinY', obj: roostCore, speed: 1.2 });
  ctx.addAnim({ type: 'bob', obj: roostCore, baseY: roostCore.position.y, amp: 0.45, speed: 2.6 });

  // Colossal Dragon Wings spreading left/right along X (facing +Z camera!) span = 13!
  for (const s of [-1, 1]) {
    const wG = new THREE.Group();
    wG.position.set(citX + s * 1.4, keepH + 5.2, -0.4);
    upper.add(wG);
    // Wing bone arm
    ctx.box(wG, s * 2.4, 2.8, 0, 5.2, 0.75, 0.75, obsidian, { rz: s * 0.55 });
    ctx.box(wG, s * 4.8, 4.4, 0, 3.6, 0.55, 0.55, horn, { rz: s * 0.25 });
    // Obsidian & glowing lava wing membranes
    ctx.box(wG, s * 2.5, 1.4, 0, 4.8, 4.2, 0.35, obsidian, { rz: s * 0.38 });
    ctx.box(wG, s * 4.6, 2.2, 0, 3.4, 3.8, 0.3, 0x86198f, { rz: s * 0.18, emissive: 0xa21caf, emissiveIntensity: 0.55 });
    ctx.box(wG, s * 3.2, 2.0, 0.22, 4.6, 0.45, 0.2, lavaOrange, { rz: s * 0.38, emissive: 0xff4500, emissiveIntensity: 1.2 });
    ctx.addAnim({ type: 'swayZ', obj: wG, baseZ: 0, amp: 0.06, speed: 2.0, phase: s });
  }

  // Lava-veined dragon ribs & fang crest on +Z wall
  ctx.box(upper, 0, 9.4, hd + 0.6, 5.8, 1.8, 0.8, obsidian);
  for (const s of [-1, 1]) {
    ctx.cyl(base, s * 2.75, 4.4, hd + 0.9, 0.12, 0.75, 8.4, 5, obsidian, { rz: -s * 0.12 });
    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.2, 0.3), lavaMat);
    ctx.geoCache.set(`draco_v_${ctx.geoCache.size}`, vein.geometry);
    vein.position.set(s * 2.75, 4.4, hd + 1.35);
    base.add(vein);
    void lavaMagenta;
  }
}

// 15. Freya — 女武神翼殿
// Nordic dark-timber pitched longhouse gable roof, colossal gilded Valkyrie feathered wings (span=12)
// spreading outward from both sides of the keep.
function buildFreyaCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const timber = 0x4a2c38;
  const gold = 0xfbbf24;
  const featherWhite = 0xfdf2f8;
  const rose = 0xec4899;
  const lanternMat = ctx.mat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.35, roughness: 0.2, unique: true });
  ctx.addAnim({ type: 'pulse', mat: lanternMat, base: 0.95, amp: 0.45, speed: 2.4 });

  // Nordic dark-timber pitched gable caps with golden dragon-prow finials on ALL 4 towers
  for (const t of allTowers) {
    ctx.cyl(upper, t.x, t.baseY + 2.2, t.z, 0.15, t.tw * 0.78, 4.4, 4, timber, { ry: Math.PI * 0.25 });
    ctx.box(upper, t.x, t.baseY + 4.8, t.z, 0.35, 2.2, 0.35, gold, { metalness: 0.85, roughness: 0.2 });
    ctx.box(upper, t.x, t.baseY + 3.4, t.z, 0.3, 1.4, 1.6, rose);
  }

  // Nordic Dark-Timber Pitched Longhouse Gable Roof crowning the keep (y=11..19)
  ctx.box(upper, citX, keepH + 1.8, 0, 5.2, 3.6, 5.4, timber);
  for (let step = 0; step < 4; step++) {
    ctx.box(upper, citX, keepH + 4.0 + step * 0.95, 0, 5.8 - step * 1.15, 0.98, 5.8, timber);
  }
  ctx.box(upper, citX, keepH + 8.0, 0, 0.85, 0.9, 6.4, gold, { metalness: 0.85, roughness: 0.22 });

  // COLOSSAL Gilded Valkyrie Feathered Wings (span = 12!) spreading outward from BOTH sides of the keep!
  for (const s of [-1, 1]) {
    for (let f = 0; f < 5; f++) {
      const len = 5.6 - f * 0.65;
      ctx.box(
        upper,
        citX + s * (2.6 + len * 0.38),
        keepH + 7.6 - f * 1.15,
        0.5,
        len,
        0.85,
        0.42,
        f % 2 === 0 ? featherWhite : gold,
        {
          rz: s * (0.52 - f * 0.11),
          metalness: f % 2 === 0 ? 0.22 : 0.85,
          roughness: 0.24,
        }
      );
    }
  }

  // Gilded Valkyrie shield-crest & runic frost-gold lanterns on +Z wall
  ctx.cyl(upper, 0, 9.4, hd + 0.6, 1.7, 1.7, 0.4, 12, gold, { rx: Math.PI * 0.5, metalness: 0.82 });
  ctx.cyl(upper, 0, 9.4, hd + 0.78, 1.15, 1.15, 0.25, 12, rose, { rx: Math.PI * 0.5 });
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.8, 4.6, hd + 0.5, 0.6, 9.0, 0.6, timber);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.95), lanternMat);
    ctx.geoCache.set(`freya_l_${ctx.geoCache.size}`, lan.geometry);
    lan.position.set(s * 2.8, 9.5, hd + 0.7);
    base.add(lan);
  }
}

// 16. Merlin — 星穹观星塔 (No corner towers: massive single-dome astral observatory + huge spinning golden armillary rings!)
function buildMerlinCastle(ctx) {
  const { base, upper, hd, hw, keepH, citX } = ctx;
  const indigo = 0x2e2766;
  const deepSky = 0x1a1540;
  const gold = 0xfde047;
  const arcane = 0x818cf8;

  // Floating golden astral corner beacons hovering above the open observatory terrace
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bx = sx * (hw * 0.85);
      const bz = sz * (hd * 0.88);
      ctx.cyl(upper, bx, keepH + 1.4, bz, 0.45, 0.65, 2.8, 8, indigo);
      const star = ctx.octa(upper, bx, keepH + 4.2, bz, 0.78, gold, {
        emissive: 0xfacc15,
        emissiveIntensity: 1.35,
      });
      ctx.addAnim({ type: 'spinY', obj: star, speed: 1.6 });
      ctx.addAnim({ type: 'bob', obj: star, baseY: keepH + 4.2, amp: 0.45, speed: 2.2, phase: sx + sz });
    }
  }

  // GIANT Hemispherical Astral Observatory Dome (radius = 3.8!) crowning the keep (y=11..18.5)
  ctx.cyl(upper, citX, keepH + 1.5, 0, 3.7, 3.9, 3.0, 14, deepSky);
  ctx.dome(upper, citX, keepH + 2.9, 0, 3.8, 16, 12, indigo, { roughness: 0.42, metalness: 0.35 });
  ctx.torus(upper, citX, keepH + 3.0, 0, 3.9, 0.24, gold, { rx: Math.PI * 0.5, metalness: 0.85 });

  // HUGE Spinning Golden Armillary Star-Rings (radius = 5.2!) encircling the dome!
  const armY = keepH + 5.8;
  const ring1 = ctx.torus(upper, citX, armY, 0, 5.2, 0.24, gold, {
    emissive: 0xca8a04,
    emissiveIntensity: 0.85,
    metalness: 0.85,
    roughness: 0.2,
    tubSegs: 28,
  });
  const ring2 = ctx.torus(upper, citX, armY, 0, 4.4, 0.2, arcane, {
    emissive: 0x6366f1,
    emissiveIntensity: 1.1,
    rx: 0.9,
    tubSegs: 24,
  });
  const ring3 = ctx.torus(upper, citX, armY, 0, 3.5, 0.18, gold, {
    emissive: 0xeab308,
    emissiveIntensity: 0.9,
    ry: 0.7,
    tubSegs: 22,
  });
  ctx.addAnim({ type: 'spinY', obj: ring1, speed: 0.7 });
  ctx.addAnim({ type: 'spinXYZ', obj: ring2, sx: 0.55, sy: -0.85, sz: 0.35 });
  ctx.addAnim({ type: 'spinXYZ', obj: ring3, sx: -0.4, sy: 0.65, sz: 0.5 });

  // Golden zodiac star-dial & glowing indigo rune pillars on +Z wall
  ctx.torus(upper, 0, 9.5, hd + 0.65, 1.85, 0.22, gold, { metalness: 0.82 });
  const dial = ctx.octa(upper, 0, 9.5, hd + 0.7, 1.05, arcane, { emissive: 0x818cf8, emissiveIntensity: 1.25 });
  ctx.addAnim({ type: 'spinZ', obj: dial, speed: 0.9 });
  for (const s of [-1, 1]) {
    ctx.cyl(base, s * 2.8, 4.6, hd + 0.55, 0.52, 0.6, 9.2, 8, indigo);
    ctx.octa(base, s * 2.8, 9.8, hd + 0.55, 0.68, gold, { emissive: 0xfde047, emissiveIntensity: 1.0 });
  }
}

// 17. Ug — 毒泥巨魔巢 (No corner towers: organic mud-and-rib-bone troll pit fortress!)
function buildUgCastle(ctx) {
  const { base, upper, faceDir, hd, hw, keepH, citX } = ctx;
  const mud = 0x6b4c24;
  const bone = 0xfef9c3;
  const wood = 0x5c3a21;
  const ooze = 0x84cc16;
  const oozeMat = ctx.mat(ooze, { emissive: 0x65a30d, emissiveIntensity: 1.3, roughness: 0.22, unique: true });
  ctx.addAnim({ type: 'pulse', mat: oozeMat, base: 0.95, amp: 0.55, speed: 2.2 });

  // Organic mud-mound corner ramparts bristling with giant bone spikes planted directly on keep corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = sx * (hw * 0.88);
      const mz = sz * (hd * 0.92);
      ctx.box(upper, mx, keepH + 1.0, mz, 2.4, 2.2, 2.4, mud);
      ctx.cyl(upper, mx, keepH + 3.8, mz, 0.12, 0.52, 4.6, 5, bone, { rz: -sx * 0.28, rx: sz * 0.25 });
    }
  }

  // GIANT curving white rib-bone cage arches (y=11..21) overarching the central keep!
  for (let i = -2; i <= 2; i++) {
    const rz = i * 1.25;
    for (const s of [-1, 1]) {
      ctx.box(upper, citX + s * 2.5, keepH + 3.6, rz, 0.55, 6.2, 0.55, bone, { rz: -s * 0.25 });
      ctx.box(upper, citX + s * 1.3, keepH + 7.6, rz, 0.5, 4.2, 0.5, bone, { rz: -s * 0.78 });
    }
  }

  // Oversized animated wooden boulder-sling inside/above the rib-bone cage!
  ctx.box(upper, citX, keepH + 1.4, 0, 3.6, 2.6, 3.6, mud);
  const armPivot = new THREE.Group();
  armPivot.position.set(citX, keepH + 2.6, 0);
  upper.add(armPivot);
  ctx.box(armPivot, -faceDir * 0.8, 3.8, 0, 0.75, 8.0, 0.75, wood, { rz: faceDir * 0.28 });
  ctx.box(armPivot, -faceDir * 2.0, 7.6, 0, 2.4, 1.8, 2.4, wood);
  ctx.sphere(armPivot, -faceDir * 2.0, 8.6, 0, 1.25, 8, 8, ooze, { emissive: 0x65a30d, emissiveIntensity: 1.0 });
  ctx.addAnim({ type: 'swayZ', obj: armPivot, baseZ: 0, amp: 0.16, speed: 1.6 });

  // Bubbling neon-green toxic mud pool on +Z base & huge white rib-bones framing +Z
  const pool = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.55, 2.6), oozeMat);
  ctx.geoCache.set(`ug_pool_${ctx.geoCache.size}`, pool.geometry);
  pool.position.set(0, 0.3, hd + 1.5);
  base.add(pool);
  for (let i = -2; i <= 2; i++) {
    const bub = ctx.sphere(base, i * 1.5, 0.85, hd + 1.6, 0.45, 7, 7, 0xbef264, { basic: true });
    ctx.addAnim({ type: 'bob', obj: bub, baseY: 0.85, amp: 0.45, speed: 2.4, phase: i * 1.1 });
  }
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.85, 4.6, hd + 0.85, 0.55, 8.8, 0.55, bone, { rz: -s * 0.18, rx: 0.15 });
  }
}

// 18. Jack — 命运骰子楼
// Wild festive red-gold-purple jester-striped towers, HUGE glowing rotating 3D casino die
// (3.8×3.8×3.8 with dark pips!) levitating high above the castle (y=21.5)!
function buildJackCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const purple = 0x7c3aed;
  const red = 0xe11d48;
  const gold = 0xfde047;
  const ivory = 0xfefce8;
  const ink = 0x0f172a;

  // Wild festive red-gold-purple jester-striped crooked spires on ALL 4 towers (y=13..22)
  for (const t of allTowers) {
    const tilt = t.s * (t.isRear ? 0.22 : -0.2);
    ctx.cyl(upper, t.x, t.baseY + 1.4, t.z, 1.35, t.tw * 0.72, 2.8, 8, purple, { rz: tilt });
    ctx.cyl(upper, t.x - tilt * 2.6, t.baseY + 3.8, t.z, 0.85, 1.3, 2.4, 8, red, { rz: -tilt * 0.8 });
    ctx.cyl(upper, t.x - tilt * 1.4, t.baseY + 6.0, t.z, 0.12, 0.85, 2.4, 8, gold, { rz: tilt * 1.1, metalness: 0.75 });
    const bell = ctx.sphere(upper, t.x - tilt * 2.8, t.baseY + 7.4, t.z, 0.62, 8, 8, gold, {
      emissive: 0xeab308,
      emissiveIntensity: 1.0,
      metalness: 0.82,
    });
    ctx.addAnim({ type: 'bob', obj: bell, baseY: bell.position.y, amp: 0.25, speed: 3.2, phase: t.s });
  }

  // Striped red-and-white lighthouse column, glass lantern room & side cabin (Image 8)
  ctx.box(upper, citX, keepH + 4.2, 0, 3.4, 5.2, 3.4, 0xffffff, { tex: 'stripes' });
  ctx.timberWatchGallery(upper, citX, keepH + 6.8, 0, 3.9, 3.9, 0x5c3a21, null);
  const beaconGlass = ctx.box(upper, citX, keepH + 8.3, 0, 2.2, 1.8, 2.2, 0x5eead4, {
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.85,
    tex: 'none',
    unique: true,
  });
  ctx.addAnim({ type: 'pulse', mat: beaconGlass.material, base: 1.1, amp: 0.55, speed: 3.1 });
  // Pitched-roof timber side cabin at base (Image 8)
  ctx.box(base, -ctx.faceDir * 2.6, 1.2, hd + 1.1, 2.6, 2.4, 2.2, 0x7c4a21, { tex: 'timber' });
  ctx.pitchedGableRoof(base, -ctx.faceDir * 2.6, 2.4, hd + 1.1, 2.9, 2.5, 1.5, 0xf8fafc, 0x5c3a21, 'x');
  // Festive casino roulette pedestal on keep (y=11..15)
  ctx.cyl(upper, citX, keepH + 1.4, 0, 3.6, 3.8, 2.8, 12, red);
  ctx.cyl(upper, citX, keepH + 3.0, 0, 4.0, 4.0, 0.7, 12, gold, { metalness: 0.8 });

  // HUGE glowing rotating 3D casino die (3.8 × 3.8 × 3.8 with dark pips!) levitating at y = 21.5!
  const dieY = 21.5;
  const die = new THREE.Group();
  die.position.set(citX, dieY, 0);
  upper.add(die);
  ctx.box(die, 0, 0, 0, 3.8, 3.8, 3.8, ivory, {
    roughness: 0.25,
    metalness: 0.1,
    emissive: 0xfef08a,
    emissiveIntensity: 0.32,
  });
  // Golden edge bands
  ctx.box(die, 0, 0, 0, 3.92, 0.36, 3.92, gold, { metalness: 0.82, roughness: 0.2 });
  ctx.box(die, 0, 0, 0, 0.36, 3.92, 3.92, gold, { metalness: 0.82, roughness: 0.2 });
  // Crisp large dark & red pips on all 6 faces
  ctx.box(die, 1.94, 0, 0, 0.12, 0.95, 0.95, red, { emissive: red, emissiveIntensity: 0.65 });
  ctx.box(die, -1.94, 0, 0, 0.12, 0.95, 0.95, red, { emissive: red, emissiveIntensity: 0.65 });
  for (const [p1, p2] of [[-0.95, -0.95], [0.95, 0.95], [-0.95, 0.95], [0.95, -0.95], [0, 0]]) {
    ctx.box(die, p1, p2, 1.94, 0.52, 0.52, 0.12, ink);
    ctx.box(die, p1, p2, -1.94, 0.52, 0.52, 0.12, ink);
    ctx.box(die, p1, 1.94, p2, 0.52, 0.12, 0.52, ink);
    ctx.box(die, p1, -1.94, p2, 0.52, 0.12, 0.52, ink);
  }
  ctx.addAnim({ type: 'spinXYZ', obj: die, sx: 0.6, sy: 1.05, sz: 0.45 });
  ctx.addAnim({ type: 'bob', obj: die, baseY: dieY, amp: 0.6, speed: 2.1 });

  // Oversized casino chips & neon golden diamond on +Z wall
  ctx.octa(upper, 0, 9.5, hd + 0.7, 1.55, gold, { emissive: 0xeab308, emissiveIntensity: 0.95 });
  for (const s of [-1, 1]) {
    ctx.cyl(base, s * 2.8, 4.6, hd + 0.65, 1.25, 1.25, 0.45, 12, s > 0 ? red : purple, { rx: Math.PI * 0.5 });
    ctx.cyl(base, s * 2.8, 4.6, hd + 0.85, 0.75, 0.75, 0.2, 12, gold, { rx: Math.PI * 0.5 });
  }
}

// 19. Zero — 镜像棱镜堡 (No corner towers: sleek jet-black sci-fi prism monolith + floating holographic rings!)
function buildZeroCastle(ctx) {
  const { base, upper, hd, hw, keepH, citX } = ctx;
  const obsidian = 0x111622;
  const silver = 0xe2e8f0;
  const cyan = 0x38bdf8;
  const rose = 0xf43f5e;
  const cyanMat = ctx.mat(cyan, { emissive: 0x0ea5e9, emissiveIntensity: 1.55, roughness: 0.12, unique: true });
  const roseMat = ctx.mat(rose, { emissive: 0xe11d48, emissiveIntensity: 1.55, roughness: 0.12, unique: true });
  ctx.addAnim({ type: 'pulse', mat: cyanMat, base: 1.05, amp: 0.7, speed: 3.4 });
  ctx.addAnim({ type: 'pulse', mat: roseMat, base: 1.05, amp: 0.7, speed: 3.4, phase: Math.PI });

  // Sleek cyber-bevel obsidian corner fins wrapping the monolith keep (no medieval towers!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * (hw * 0.92);
      const fz = sz * (hd * 0.95);
      ctx.box(base, fx, 6.2, fz, 1.4, 12.4, 1.4, obsidian, { metalness: 0.7, roughness: 0.18 });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 10.6, 0.28), sz > 0 ? cyanMat : roseMat);
      ctx.geoCache.set(`zero_b_${ctx.geoCache.size}`, strip.geometry);
      strip.position.set(fx, 6.2, fz + sz * 0.76);
      base.add(strip);
    }
  }

  // Flat obsidian cyber-pedestal + GIANT levitating glowing holographic mirror-rings & spinning diamond prism (y=19..24)
  ctx.box(upper, citX, keepH + 1.8, 0, 5.2, 3.6, 4.8, obsidian, { metalness: 0.65, roughness: 0.22 });
  ctx.box(upper, citX, keepH + 3.8, 0, 4.4, 0.45, 4.0, cyan, { emissive: 0x0ea5e9, emissiveIntensity: 1.1 });

  const prismY = 21.4;
  const diamond = ctx.octa(upper, citX, prismY, 0, 2.35, silver, {
    metalness: 0.95,
    roughness: 0.06,
    emissive: cyan,
    emissiveIntensity: 0.7,
    sy: 1.35,
  });
  ctx.addAnim({ type: 'spinY', obj: diamond, speed: 1.4 });
  ctx.addAnim({ type: 'bob', obj: diamond, baseY: prismY, amp: 0.55, speed: 2.2 });

  const hRing1 = ctx.torus(upper, citX, prismY, 0, 4.2, 0.2, cyan, {
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    tubSegs: 24,
  });
  const hRing2 = ctx.torus(upper, citX, prismY, 0, 3.3, 0.16, silver, {
    emissive: rose,
    emissiveIntensity: 0.85,
    rx: 0.85,
    tubSegs: 20,
  });
  ctx.addAnim({ type: 'spinXYZ', obj: hRing1, sx: 0.45, sy: 0.95, sz: 0.25 });
  ctx.addAnim({ type: 'spinXYZ', obj: hRing2, sx: -0.65, sy: -0.7, sz: 0.4 });

  // Sleek glowing cyan/rose cyber-scanner bars on +Z wall
  const scanBar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.45, 0.3), cyanMat);
  ctx.geoCache.set(`zero_sb_${ctx.geoCache.size}`, scanBar.geometry);
  scanBar.position.set(0, 9.6, hd + 0.55);
  upper.add(scanBar);
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.85, 4.8, hd + 0.55, 1.1, 9.4, 0.8, obsidian, { metalness: 0.65, roughness: 0.2 });
    const vStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 7.6, 0.24), s > 0 ? cyanMat : roseMat);
    ctx.geoCache.set(`zero_vs_${ctx.geoCache.size}`, vStrip.geometry);
    vStrip.position.set(s * 2.85, 4.8, hd + 1.0);
    base.add(vStrip);
  }
}

// 20. Ares — 血铁战神垒
// Pitch-black spiked blood-iron citadel, giant crossed glowing blood-red battle-blades (height=9)
// crowning the keep, roaring crimson skull braziers.
function buildAresCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const bloodIron = 0x241014;
  const steel = 0x94a3b8;
  const crimson = 0xdc2626;
  const bone = 0xf5f5f4;
  const fireMat = ctx.mat(0xff2424, { emissive: 0xdc2626, emissiveIntensity: 1.65, roughness: 0.2, unique: true });
  ctx.addAnim({ type: 'pulse', mat: fireMat, base: 1.15, amp: 0.75, speed: 3.8 });

  // Spiked iron crowns + roaring crimson skull braziers on ALL 4 towers (y=13..22)
  for (const t of allTowers) {
    ctx.box(upper, t.x, t.baseY + 0.8, t.z, t.tw + 0.9, 1.6, t.tw + 0.9, bloodIron, { metalness: 0.7 });
    // Corner iron spikes
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        ctx.cyl(upper, t.x + cx * 1.4, t.baseY + 2.4, t.z + cz * 1.4, 0.05, 0.3, 2.2, 4, steel, { metalness: 0.85 });
      }
    }
    // Skull brazier + roaring crimson flame
    ctx.box(upper, t.x, t.baseY + 2.3, t.z, 1.6, 1.5, 1.6, bone);
    ctx.box(upper, t.x - 0.4, t.baseY + 2.4, t.z + 0.82, 0.35, 0.35, 0.14, 0x0f172a);
    ctx.box(upper, t.x + 0.4, t.baseY + 2.4, t.z + 0.82, 0.35, 0.35, 0.14, 0x0f172a);
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.6, 1.35), fireMat);
    ctx.geoCache.set(`ares_b_${ctx.geoCache.size}`, blaze.geometry);
    blaze.position.set(t.x, t.baseY + 4.3, t.z);
    upper.add(blaze);
    ctx.addAnim({ type: 'bob', obj: blaze, baseY: blaze.position.y, amp: 0.4, speed: 4.4, phase: t.s });
  }

  // GIANT crossed glowing blood-red battle-blades (height = 9.5!) crowning the keep (y=11..23.5)
  ctx.box(upper, citX, keepH + 1.8, 0, 4.8, 3.6, 4.4, bloodIron, { metalness: 0.7 });
  for (const s of [-1, 1]) {
    const bladeG = new THREE.Group();
    bladeG.position.set(citX, keepH + 7.4, 0);
    bladeG.rotation.z = s * 0.48;
    upper.add(bladeG);
    ctx.box(bladeG, 0, -2.4, 0, 0.45, 3.2, 0.45, bloodIron, { metalness: 0.75 });
    ctx.box(bladeG, 0, -0.6, 0, 2.6, 0.55, 0.65, steel, { metalness: 0.85 });
    ctx.box(bladeG, 0, 2.6, 0, 1.55, 6.4, 0.38, steel, { metalness: 0.88, roughness: 0.2 });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.75, 5.8, 0.2), fireMat);
    ctx.geoCache.set(`ares_e_${ctx.geoCache.size}`, edge.geometry);
    edge.position.set(0, 2.6, 0);
    bladeG.add(edge);
  }

  // Bristling steel war-spikes & glowing blood-red war-sigil on +Z wall
  const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), fireMat);
  ctx.geoCache.set(`ares_s_${ctx.geoCache.size}`, sigil.geometry);
  sigil.position.set(0, 9.5, hd + 0.75);
  upper.add(sigil);
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.85, 4.6, hd + 0.55, 1.1, 9.2, 0.8, bloodIron, { metalness: 0.7 });
    for (let k = 0; k < 4; k++) {
      ctx.cyl(base, s * 2.85, 1.6 + k * 2.1, hd + 1.35, 0.05, 0.32, 1.7, 4, steel, { rx: 1.25, metalness: 0.85 });
    }
    void crimson;
  }
}

// 21. Brokk — 矮人符文锻堡
// Heavy flat-topped stepped dwarven granite ziggurat, giant glowing amber runes carved boldly
// across +Z wall, twin colossal forged-hammer obelisks (y=12..23).
function buildBrokkCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const granite = 0x78716c;
  const darkRock = 0x3f3b37;
  const bronze = 0xb45309;
  const amber = 0xfbbf24;
  const runeMat = ctx.mat(amber, { emissive: 0xd97706, emissiveIntensity: 1.5, roughness: 0.22, unique: true });
  ctx.addAnim({ type: 'pulse', mat: runeMat, base: 1.05, amp: 0.55, speed: 2.1 });

  // Front towers: heavy stepped flat granite caps; Rear towers: TWIN COLOSSAL FORGED-HAMMER OBELISKS (y=14..24)!
  for (const t of allTowers) {
    ctx.box(upper, t.x, t.baseY + 0.8, t.z, t.tw + 1.0, 1.6, t.tw + 1.0, darkRock);
    ctx.box(upper, t.x, t.baseY + 2.0, t.z, t.tw + 0.2, 1.0, t.tw + 0.2, granite);
    if (t.isRear) {
      // Colossal forged-hammer obelisk rising to y ~ 23.8
      ctx.box(upper, t.x, t.baseY + 4.8, t.z, 1.15, 5.2, 1.15, bronze, { metalness: 0.78, roughness: 0.3 });
      ctx.box(upper, t.x, t.baseY + 7.8, t.z, 3.4, 2.1, 2.0, granite);
      const hRune = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.55, 2.15), runeMat);
      ctx.geoCache.set(`brokk_hr_${ctx.geoCache.size}`, hRune.geometry);
      hRune.position.set(t.x, t.baseY + 7.8, t.z);
      upper.add(hRune);
    }
  }

  // Heavy Flat-Topped Stepped Dwarven Granite Ziggurat crowning the keep (y=11..20.5)
  ctx.box(upper, citX, keepH + 1.6, 0, 6.2, 3.2, 5.8, darkRock);
  ctx.box(upper, citX, keepH + 4.4, 0, 4.8, 2.6, 4.6, granite);
  ctx.box(upper, citX, keepH + 6.9, 0, 3.4, 2.4, 3.4, darkRock);
  ctx.box(upper, citX, keepH + 8.5, 0, 3.8, 0.85, 3.8, bronze, { metalness: 0.75 });
  const zigRune = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.28), runeMat);
  ctx.geoCache.set(`brokk_zr_${ctx.geoCache.size}`, zigRune.geometry);
  zigRune.position.set(citX, keepH + 4.4, 2.38);
  upper.add(zigRune);

  // GIANT glowing amber runes carved boldly across +Z wall!
  ctx.box(upper, 0, 9.5, hd + 0.55, 6.8, 2.2, 0.75, darkRock);
  const topRune = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.85, 0.25), runeMat);
  ctx.geoCache.set(`brokk_tr_${ctx.geoCache.size}`, topRune.geometry);
  topRune.position.set(0, 9.5, hd + 0.98);
  upper.add(topRune);
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.85, 4.6, hd + 0.6, 1.6, 9.2, 1.0, darkRock);
    const pRune = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.4, 0.25), runeMat);
    ctx.geoCache.set(`brokk_pr_${ctx.geoCache.size}`, pRune.geometry);
    pRune.position.set(s * 2.85, 4.6, hd + 1.15);
    base.add(pRune);
  }
}

// 22. Huoqu — 冠军侯汉阙
// Warm vermilion-and-stone walls, HUGE Han Dynasty dark-jade upturned curved pagoda eaves
// replacing all 4 tower roofs & central twin-tier que roof, red lacquered pillars & giant bronze war-drum on +Z.
function buildHuoquCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const vermilion = 0xb91c1c;
  const jadeTile = 0x134e4a;
  const darkJade = 0x0f3b38;
  const gold = 0xf59e0b;
  const drumSkin = 0xfef3c7;

  // HUGE Han Dynasty dark-jade upturned curved pagoda eaves replacing ALL 4 tower roofs!
  for (const t of allTowers) {
    const eW = t.tw + 2.4;
    // Red lacquered dougong bracket base
    ctx.box(upper, t.x, t.baseY + 0.5, t.z, t.tw + 0.6, 1.0, t.tw + 0.6, vermilion);
    // Wide overhanging dark-jade eave + upturned corner tips
    ctx.box(upper, t.x, t.baseY + 1.25, t.z, eW, 0.55, eW, jadeTile);
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        ctx.box(upper, t.x + cx * (eW * 0.48), t.baseY + 1.7, t.z + cz * (eW * 0.48), 0.85, 0.55, 0.85, gold, { metalness: 0.78 });
      }
    }
    // Second-tier Han pagoda roof
    ctx.box(upper, t.x, t.baseY + 2.5, t.z, t.tw * 0.85, 1.6, t.tw * 0.85, vermilion);
    ctx.box(upper, t.x, t.baseY + 3.6, t.z, eW - 1.0, 0.55, eW - 1.0, darkJade);
    ctx.box(upper, t.x, t.baseY + 4.3, t.z, eW - 2.2, 0.8, eW - 2.2, jadeTile);
    ctx.box(upper, t.x, t.baseY + 5.0, t.z, eW - 2.4, 0.55, 0.55, gold, { metalness: 0.82 });
  }

  // Central Twin-Tier Han Que (汉阙) Pagoda Roof (y=11..23)
  ctx.box(upper, citX, keepH + 2.0, 0, 4.8, 4.0, 4.6, vermilion);
  ctx.box(upper, citX, keepH + 4.4, 0, 7.2, 0.7, 6.8, jadeTile);
  for (const cx of [-1, 1]) {
    for (const cz of [-1, 1]) {
      ctx.box(upper, citX + cx * 3.5, keepH + 4.95, cz * 3.3, 1.0, 0.6, 1.0, gold, { metalness: 0.8 });
    }
  }
  ctx.box(upper, citX, keepH + 6.4, 0, 3.6, 2.8, 3.6, vermilion);
  ctx.box(upper, citX, keepH + 8.2, 0, 5.8, 0.7, 5.4, darkJade);
  ctx.box(upper, citX, keepH + 9.2, 0, 4.0, 1.1, 3.8, jadeTile);
  // Golden roof ridge & upturned chiwei (鸱尾) finials
  ctx.box(upper, citX, keepH + 10.1, 0, 4.6, 0.65, 0.65, gold, { metalness: 0.82 });
  for (const s of [-1, 1]) {
    ctx.box(upper, citX + s * 2.25, keepH + 10.85, 0, 0.65, 1.25, 0.65, gold, { metalness: 0.85 });
  }

  // Red lacquered pillars & GIANT bronze-and-vermilion war-drum (radius = 1.8) on +Z wall!
  ctx.cyl(upper, 0, 9.5, hd + 0.85, 1.8, 1.8, 1.2, 16, vermilion, { rx: Math.PI * 0.5 });
  ctx.cyl(upper, 0, 9.5, hd + 0.92, 1.55, 1.55, 1.26, 16, drumSkin, { rx: Math.PI * 0.5 });
  ctx.torus(upper, 0, 9.5, hd + 1.48, 1.65, 0.16, gold, { metalness: 0.82 });
  for (let stud = 0; stud < 12; stud++) {
    const angle = stud * Math.PI / 6;
    ctx.box(upper, 1.66 * Math.cos(angle), 9.5 + 1.66 * Math.sin(angle), hd + 1.63,
      0.14, 0.14, 0.1, gold);
  }
  for (const s of [-1, 1]) {
    ctx.cyl(base, s * 2.85, 4.8, hd + 0.6, 0.52, 0.56, 9.6, 10, vermilion);
    ctx.box(base, s * 2.85, 9.7, hd + 0.6, 1.3, 0.6, 1.3, jadeTile);
    for (let step = 0; step < 3; step++) {
      ctx.box(upper, citX + s * 2.08, keepH + 3.3 + step * 0.28, 2.23 + step * 0.27,
        0.47 + step * 0.28, 0.25, 0.7 + step * 0.27, step === 2 ? gold : vermilion);
    }
  }
}

// 23. Liguang — 飞将烽火台 (No corner towers: pure square Great Wall flat-top beacon fortress + towering signal fire!)
function buildLiguangCastle(ctx) {
  const { base, upper, hd, hw, keepH, citX } = ctx;
  const wallBrick = 0x9c9480;
  const darkBrick = 0x575246;
  const bronze = 0x0f766e;
  const goldTrim = 0xd97706;
  const beaconFire = 0xff6b00;
  const fireMat = ctx.mat(beaconFire, { emissive: 0xea580c, emissiveIntensity: 1.65, roughness: 0.2, unique: true });
  ctx.addAnim({ type: 'pulse', mat: fireMat, base: 1.2, amp: 0.7, speed: 3.4 });

  // Pure square Great Wall flat-top brick corner bastions (NO corner towers, NO pointed roofs!)
  ctx.box(upper, 0, keepH + 0.55, 0, hw * 2 + 0.4, 1.1, hd * 2 + 0.4, wallBrick);
  ctx.box(upper, 0, keepH + 1.25, 0, hw * 2 + 0.6, 0.35, hd * 2 + 0.6, darkBrick);

  // MASSIVE elevated square stone Signal-Beacon Tower with timber watch gallery (Image 5)
  ctx.box(upper, citX, keepH + 4.8, 0, 4.8, 9.6, 4.8, wallBrick, { tex: 'brick' });
  // Vertical dark-oak corner reinforcement beams
  for (const cx of [-1, 1]) {
    for (const cz of [-1, 1]) {
      ctx.box(upper, citX + cx * 2.45, keepH + 4.8, cz * 2.45, 0.55, 9.6, 0.55, 0x5c3a21, { tex: 'timber' });
    }
  }
  ctx.recessedWindow(upper, citX, keepH + 3.8, 2.45, 'z', 1.1, 1.7, darkBrick, 0xfbbf24, bronze);
  ctx.timberWatchGallery(upper, citX, keepH + 7.2, 0, 5.1, 5.1, 0x5c3a21, null);
  ctx.machicolationRim(upper, citX, keepH + 9.75, 0, 5.2, 5.2, wallBrick, darkBrick);
  // Roaring orange signal-beacon fire (y=21..23.5)
  const fire = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.6), fireMat);
  ctx.geoCache.set(`liguang_f_${ctx.geoCache.size}`, fire.geometry);
  fire.position.set(citX, keepH + 11.4, 0);
  upper.add(fire);
  const innerFlame = ctx.box(upper, citX, keepH + 12.6, 0, 1.5, 1.8, 1.5, 0xfef08a, { basic: true });
  ctx.addAnim({ type: 'bob', obj: innerFlame, baseY: innerFlame.position.y, amp: 0.45, speed: 4.0 });

  // Tall rising wolf-smoke (狼烟) voxel plume (y=23.5..29)
  for (let i = 0; i < 5; i++) {
    const sm = ctx.box(upper, citX + (i % 2 === 0 ? 0.25 : -0.25), keepH + 13.8 + i * 1.35, 0, 1.6 + i * 0.32, 1.2, 1.6 + i * 0.32, 0x9ca3af, {
      transparent: true,
      opacity: 0.65 - i * 0.11,
      basic: true,
    });
    ctx.addAnim({ type: 'bob', obj: sm, baseY: sm.position.y, amp: 0.48, speed: 2.0, phase: i * 1.3 });
  }

  // Great Wall brick parapet crenellations & arrayed bronze arrow-shields on +Z wall
  ctx.box(upper, 0, 9.7, hd + 0.5, 6.8, 1.4, 0.75, wallBrick);
  for (let i = -3; i <= 3; i++) {
    ctx.box(upper, i * 1.0, 10.8, hd + 0.65, 0.58, 0.9, 0.45, darkBrick);
  }
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.85, 4.4, hd + 0.65, 1.5, 7.6, 0.65, bronze, { metalness: 0.65, roughness: 0.38 });
    ctx.box(base, s * 2.85, 4.4, hd + 1.0, 0.32, 6.6, 0.18, goldTrim, { metalness: 0.78 });
  }
}

// 24. Gabriel — 炽天使圣殿
// Pure alabaster-white walls, soaring white-gold celestial spire (y=13..25),
// HUGE radiant concentric golden-blue arcane shield halo (radius=4.8) behind the spire!
function buildGabrielCastle(ctx) {
  const { base, upper, hd, keepH, citX, allTowers } = ctx;
  const alabaster = 0xf8fafc;
  const gold = 0xfbbf24;
  const arcaneBlue = 0x60a5fa;
  const crystalCyan = 0xbae6fd;
  const haloMat = ctx.mat(arcaneBlue, { emissive: 0x3b82f6, emissiveIntensity: 1.5, roughness: 0.16, unique: true });
  ctx.addAnim({ type: 'pulse', mat: haloMat, base: 1.05, amp: 0.6, speed: 2.6 });

  // Soaring alabaster-gold seraphic needle spires on ALL 4 towers (y=13..23)
  for (const t of allTowers) {
    const spH = t.isRear ? 7.8 : 7.0;
    ctx.cyl(upper, t.x, t.baseY + spH * 0.5, t.z, 0.1, t.tw * 0.6, spH, 8, alabaster, { roughness: 0.4 });
    ctx.torus(upper, t.x, t.baseY + 2.4, t.z, t.tw * 0.55, 0.15, gold, { rx: Math.PI * 0.5, metalness: 0.85 });
    ctx.octa(upper, t.x, t.baseY + spH + 0.65, t.z, 0.62, gold, { emissive: 0xfde047, emissiveIntensity: 1.1 });
  }

  // Soaring White-Gold Celestial Spire crowning the keep (y=11..25)
  ctx.cyl(upper, citX, keepH + 7.2, 0, 0.18, 2.3, 14.4, 8, alabaster, { roughness: 0.38 });
  ctx.octa(upper, citX, keepH + 14.8, 0, 1.1, gold, { emissive: 0xfde047, emissiveIntensity: 1.35 });

  // HUGE Radiant Concentric Golden-Blue Arcane Shield Halo (radius = 4.8!) facing +Z camera!
  const haloY = keepH + 9.2;
  const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.26, 8, 32), haloMat);
  ctx.geoCache.set(`gab_h1_${ctx.geoCache.size}`, outerHalo.geometry);
  outerHalo.position.set(citX, haloY, -0.5);
  upper.add(outerHalo);

  const midHalo = ctx.torus(upper, citX, haloY, -0.5, 3.5, 0.22, gold, {
    emissive: 0xf59e0b,
    emissiveIntensity: 1.0,
    metalness: 0.82,
    tubSegs: 24,
  });
  const innerHalo = ctx.torus(upper, citX, haloY, -0.5, 2.2, 0.16, crystalCyan, {
    emissive: 0x38bdf8,
    emissiveIntensity: 1.15,
    tubSegs: 20,
  });
  ctx.addAnim({ type: 'spinZ', obj: outerHalo, speed: 0.55 });
  ctx.addAnim({ type: 'spinZ', obj: midHalo, speed: -0.85 });
  ctx.addAnim({ type: 'spinZ', obj: innerHalo, speed: 1.1 });

  // Orbiting Seraphic Crystal Feathers
  for (let i = 0; i < 4; i++) {
    const feather = ctx.octa(upper, citX, haloY, 0, 0.72, crystalCyan, {
      transparent: true,
      opacity: 0.88,
      emissive: 0x60a5fa,
      emissiveIntensity: 1.15,
    });
    ctx.addAnim({
      type: 'orbit',
      obj: feather,
      cx: citX,
      cy: haloY,
      cz: 0,
      radius: 5.2,
      speed: 0.85,
      phase: (i / 4) * Math.PI * 2,
      bobAmp: 0.4,
    });
  }

  // Radiant alabaster & translucent blue crystal wing-buttresses on +Z wall
  ctx.torus(upper, 0, 9.5, hd + 0.65, 1.65, 0.2, gold, { metalness: 0.85 });
  for (const s of [-1, 1]) {
    ctx.box(base, s * 2.8, 4.8, hd + 0.55, 1.2, 9.4, 0.85, alabaster, { roughness: 0.45 });
    ctx.box(base, s * 3.1, 6.2, hd + 1.0, 0.65, 5.8, 1.35, crystalCyan, {
      transparent: true,
      opacity: 0.84,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.85,
      rz: -s * 0.24,
    });
  }
}

// ============================================================================
// 24 Commander Castle Profiles Registry
// All 24 profiles hide default pyramid tower roofs & central citadel and apply
// bold, vivid wall tints so every commander's fortress is unmistakably distinct.
// ============================================================================

const SLENDER_TALL_TOWERS = Object.freeze({ x: 0.72, y: 1.24, z: 0.72 });
const SQUAT_BASTION_TOWERS = Object.freeze({ x: 1.32, y: 0.84, z: 1.32 });

export const COMMANDER_CASTLE_PROFILES = Object.freeze({
  barton: Object.freeze({
    id: 'barton',
    name: '北境铁砧堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: false,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x64748b,
    darkStoneTint: 0x334155,
    roofTint: 0x1e293b,
    trimTint: 0x94a3b8,
    windowGlow: 0xf97316,
    torchColor: 0xf97316,
    build: buildBartonCastle,
  }),
  clara: Object.freeze({
    id: 'clara',
    name: '圣辉修道院',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xfaf6ee,
    darkStoneTint: 0xd9cbb0,
    roofTint: 0xf59e0b,
    trimTint: 0xfef08a,
    windowGlow: 0xfef08a,
    torchColor: 0xfde047,
    build: buildClaraCastle,
  }),
  hawke: Object.freeze({
    id: 'hawke',
    name: '鹰眼要塞',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: false,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x6c8299,
    darkStoneTint: 0x3b4c5e,
    roofTint: 0x475569,
    trimTint: 0xfbbf24,
    windowGlow: 0xfde68a,
    torchColor: 0xf59e0b,
    build: buildHawkeCastle,
  }),
  grom: Object.freeze({
    id: 'grom',
    name: '巨魔古石垒',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x5c6b52,
    darkStoneTint: 0x2f3829,
    roofTint: 0x4d7c0f,
    trimTint: 0xa3e635,
    windowGlow: 0xa3e635,
    torchColor: 0x84cc16,
    build: buildGromCastle,
  }),
  robin: Object.freeze({
    id: 'robin',
    name: '舍伍德林堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: false,
    stoneTint: 0x7c9a68,
    darkStoneTint: 0x4a3b2c,
    roofTint: 0x15803d,
    trimTint: 0x4ade80,
    windowGlow: 0xfef08a,
    torchColor: 0x4ade80,
    build: buildRobinCastle,
  }),
  ignis: Object.freeze({
    id: 'ignis',
    name: '焦炎黑曜塔',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0x26202b,
    darkStoneTint: 0x141018,
    roofTint: 0xea580c,
    trimTint: 0xff5500,
    windowGlow: 0xff5500,
    torchColor: 0xff4500,
    build: buildIgnisCastle,
  }),
  elsa: Object.freeze({
    id: 'elsa',
    name: '极霜冰晶宫',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xe0f2fe,
    darkStoneTint: 0x7dd3fc,
    roofTint: 0x38bdf8,
    trimTint: 0xf0f9ff,
    windowGlow: 0x7dd3fc,
    torchColor: 0x38bdf8,
    build: buildElsaCastle,
  }),
  vick: Object.freeze({
    id: 'vick',
    name: '疫毒炼金堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0x4c3d63,
    darkStoneTint: 0x261e36,
    roofTint: 0x16a34a,
    trimTint: 0x4ade80,
    windowGlow: 0x22c55e,
    torchColor: 0x22c55e,
    build: buildVickCastle,
  }),
  lance: Object.freeze({
    id: 'lance',
    name: '赤焰圣骑堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xfaf0e6,
    darkStoneTint: 0xc2a88d,
    roofTint: 0xdc2626,
    trimTint: 0xfbbf24,
    windowGlow: 0xfca5a5,
    torchColor: 0xef4444,
    build: buildLanceCastle,
  }),
  kahn: Object.freeze({
    id: 'kahn',
    name: '狼骑汗帐垒',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0xc49a6c,
    darkStoneTint: 0x6b4423,
    roofTint: 0xd97706,
    trimTint: 0xfde68a,
    windowGlow: 0xf59e0b,
    torchColor: 0xf97316,
    build: buildKahnCastle,
  }),
  leah: Object.freeze({
    id: 'leah',
    name: '疾风沙城寨',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0xf5d0a9,
    darkStoneTint: 0xc2854c,
    roofTint: 0xdc2626,
    trimTint: 0xfbbf24,
    windowGlow: 0xfacc15,
    torchColor: 0xfbbf24,
    build: buildLeahCastle,
  }),
  temur: Object.freeze({
    id: 'temur',
    name: '苍狼风雕堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x7aa39e,
    darkStoneTint: 0x3b5956,
    roofTint: 0x14b8a6,
    trimTint: 0x5eead4,
    windowGlow: 0x2dd4bf,
    torchColor: 0x14b8a6,
    build: buildTemurCastle,
  }),
  tesla: Object.freeze({
    id: 'tesla',
    name: '雷霆线圈塔',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0x5c6482,
    darkStoneTint: 0x2c3047,
    roofTint: 0x7c3aed,
    trimTint: 0xd97706,
    windowGlow: 0x67e8f9,
    torchColor: 0x8b5cf6,
    build: buildTeslaCastle,
  }),
  draco: Object.freeze({
    id: 'draco',
    name: '龙脊熔岩堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0x3b2c3d,
    darkStoneTint: 0x1c1221,
    roofTint: 0xc026d3,
    trimTint: 0xff5500,
    windowGlow: 0xff5500,
    torchColor: 0xd946ef,
    build: buildDracoCastle,
  }),
  freya: Object.freeze({
    id: 'freya',
    name: '女武神翼殿',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0xc8b5c2,
    darkStoneTint: 0x5c3a4d,
    roofTint: 0xec4899,
    trimTint: 0xfbbf24,
    windowGlow: 0xfde68a,
    torchColor: 0xf472b6,
    build: buildFreyaCastle,
  }),
  merlin: Object.freeze({
    id: 'merlin',
    name: '星穹观星塔',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x3b3570,
    darkStoneTint: 0x1e1a42,
    roofTint: 0x4f46e5,
    trimTint: 0xfde047,
    windowGlow: 0x818cf8,
    torchColor: 0x6366f1,
    build: buildMerlinCastle,
  }),
  ug: Object.freeze({
    id: 'ug',
    name: '毒泥巨魔巢',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x7a623c,
    darkStoneTint: 0x3d2e19,
    roofTint: 0x65a30d,
    trimTint: 0xfef9c3,
    windowGlow: 0x84cc16,
    torchColor: 0x84cc16,
    build: buildUgCastle,
  }),
  jack: Object.freeze({
    id: 'jack',
    name: '命运骰子楼',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0x8b5cf6,
    darkStoneTint: 0x4c1d95,
    roofTint: 0xe11d48,
    trimTint: 0xfde047,
    windowGlow: 0xfde047,
    torchColor: 0xe11d48,
    build: buildJackCastle,
  }),
  zero: Object.freeze({
    id: 'zero',
    name: '镜像棱镜堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x1e2430,
    darkStoneTint: 0x0f131a,
    roofTint: 0x38bdf8,
    trimTint: 0xe2e8f0,
    windowGlow: 0x38bdf8,
    torchColor: 0x38bdf8,
    build: buildZeroCastle,
  }),
  ares: Object.freeze({
    id: 'ares',
    name: '血铁战神垒',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: false,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x2b1d22,
    darkStoneTint: 0x170d10,
    roofTint: 0xdc2626,
    trimTint: 0xff2424,
    windowGlow: 0xff2424,
    torchColor: 0xef4444,
    build: buildAresCastle,
  }),
  brokk: Object.freeze({
    id: 'brokk',
    name: '矮人符文锻堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x8a8178,
    darkStoneTint: 0x423d38,
    roofTint: 0x78716c,
    trimTint: 0xfbbf24,
    windowGlow: 0xfbbf24,
    torchColor: 0xf59e0b,
    build: buildBrokkCastle,
  }),
  huoqu: Object.freeze({
    id: 'huoqu',
    name: '冠军侯汉阙',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0xb85a46,
    darkStoneTint: 0x5c231a,
    roofTint: 0x134e4a,
    trimTint: 0xf59e0b,
    windowGlow: 0xf59e0b,
    torchColor: 0xf97316,
    build: buildHuoquCastle,
  }),
  liguang: Object.freeze({
    id: 'liguang',
    name: '飞将烽火台',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x9e9580,
    darkStoneTint: 0x575246,
    roofTint: 0x575246,
    trimTint: 0xd97706,
    windowGlow: 0xff6b00,
    torchColor: 0xff6b00,
    build: buildLiguangCastle,
  }),
  gabriel: Object.freeze({
    id: 'gabriel',
    name: '炽天使圣殿',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xf8fafc,
    darkStoneTint: 0xcbd5e1,
    roofTint: 0x3b82f6,
    trimTint: 0xfbbf24,
    windowGlow: 0x60a5fa,
    torchColor: 0x60a5fa,
    build: buildGabrielCastle,
  }),
});

export function getCommanderCastleProfile(commanderId) {
  if (!commanderId) return null;
  return COMMANDER_CASTLE_PROFILES[commanderId] || null;
}

// ============================================================================
// Material Tinting & Lifecycle API
// ============================================================================

function tintMaterials(target, colorHex, setEmissive = false) {
  if (!target || colorHex == null) return;
  const list = Array.isArray(target) ? target : [target];
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m) continue;
    if (m.color) m.color.setHex(colorHex);
    if (setEmissive && m.emissive) m.emissive.setHex(colorHex);
  }
}

function applyThemeTints(castleObj, profile) {
  const tm = castleObj?.themeMaterials;
  const side = castleObj?.side ?? 0;

  if (!profile) {
    if (tm) {
      tintMaterials(tm.stone, 0xd4d0c8);
      tintMaterials(tm.darkStone, 0xa8a49c);
      tintMaterials(tm.roof, side === 0 ? 0x2563eb : 0xdc2626);
      tintMaterials(tm.trim, side === 0 ? 0x93c5fd : 0xfca5a5);
      tintMaterials(tm.windowGlow, 0xfef08a, true);
      tintMaterials(tm.torchGlow, 0xf97316);
    }
    return;
  }

  if (tm) {
    // The masonry texture already darkens the tint. Leave enough contrast to
    // read the blocks on obsidian, iron, and other dark styles at battle zoom.
    const light = new THREE.Color(0xffffff);
    tintMaterials(tm.stone, new THREE.Color(profile.stoneTint).lerp(light, 0.09).getHex());
    tintMaterials(tm.darkStone, new THREE.Color(profile.darkStoneTint).lerp(light, 0.05).getHex());
    tintMaterials(tm.roof, profile.roofTint);
    tintMaterials(tm.trim, profile.trimTint);
    tintMaterials(tm.windowGlow, profile.windowGlow, true);
    tintMaterials(tm.torchGlow, profile.torchColor);
  } else {
    tintMaterials(castleObj.roofWoolMat, profile.roofTint);
    tintMaterials(castleObj.trimMat, profile.trimTint);
    tintMaterials(castleObj.windowMat, profile.windowGlow, true);
    if (Array.isArray(castleObj.braziers)) {
      for (const b of castleObj.braziers) {
        if (b?.outerFlame?.material?.color) {
          b.outerFlame.material.color.setHex(profile.torchColor);
        }
      }
    }
  }
}

export function disposeCommanderCastleDecor(castleObj) {
  if (!castleObj) return;
  if (typeof castleObj.setCastleStructureConfig === 'function') {
    castleObj.setCastleStructureConfig(null);
  } else {
    castleObj.setDefaultRoofVisibility?.(true, true);
  }

  const prev = castleObj._commanderCastleDecor;
  if (prev) {
    if (prev.baseGroup && prev.baseGroup.parent) {
      prev.baseGroup.parent.remove(prev.baseGroup);
    }
    if (prev.upperGroup && prev.upperGroup.parent) {
      prev.upperGroup.parent.remove(prev.upperGroup);
    }
    if (prev.geometries) {
      for (const g of prev.geometries) {
        if (g && typeof g.dispose === 'function') g.dispose();
      }
    }
    if (prev.materials) {
      for (const m of prev.materials) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    }
  }
  castleObj._commanderCastleDecor = null;
  castleObj._commanderCastleAnim = null;
  castleObj._commanderCastleProfile = null;
}

export function applyCommanderCastleArchitecture(castleObj, commander) {
  if (!castleObj) return null;
  const commanderId = typeof commander === 'string' ? commander : commander?.id;
  const profile = getCommanderCastleProfile(commanderId);
  if (profile && castleObj._commanderCastleProfile === profile) return profile;

  disposeCommanderCastleDecor(castleObj);
  applyThemeTints(castleObj, profile);
  if (!profile) {
    if (typeof castleObj.setCastleStructureConfig === 'function') {
      castleObj.setCastleStructureConfig(null);
    } else {
      castleObj.setDefaultRoofVisibility?.(true, true);
    }
    return null;
  }

  if (typeof castleObj.setCastleStructureConfig === 'function') {
    castleObj.setCastleStructureConfig({
      hideDefaultRoofs: !!profile.hideDefaultRoofs,
      hideDefaultCitadel: !!profile.hideDefaultCitadel,
      hideCornerTowers: profile.hideCornerTowers || false,
      hideCrenels: !!profile.hideCrenels,
      towerScale: profile.towerScale || { x: 1, y: 1, z: 1 },
    });
  } else {
    castleObj.setDefaultRoofVisibility?.(!profile.hideDefaultRoofs, !profile.hideDefaultCitadel);
  }

  const ctx = createBuilderContext(castleObj, profile);
  profile.build(ctx);

  const baseHost = castleObj.structureRoot || castleObj.group;
  const upperHost = castleObj.keepUpper || castleObj.group;
  if (baseHost) baseHost.add(ctx.base);
  if (upperHost) {
    if (upperHost === castleObj.group) {
      ctx.upper.position.y = 0;
    }
    upperHost.add(ctx.upper);
  }

  castleObj._commanderCastleDecor = {
    commanderId: profile.id,
    baseGroup: ctx.base,
    upperGroup: ctx.upper,
    geometries: Array.from(ctx.geoCache.values()),
    materials: Array.from(ctx.matCache.values()),
  };
  castleObj._commanderCastleAnim = ctx.anims;
  castleObj._commanderCastleProfile = profile;
  return profile;
}

export function updateCommanderCastleDecor(castleObj, t = 0, dt = 0.016) {
  const anims = castleObj?._commanderCastleAnim;
  if (!anims || anims.length === 0) return;
  const safeDt = Math.min(0.05, Math.max(0, dt || 0.016));

  for (let i = 0; i < anims.length; i++) {
    const a = anims[i];
    switch (a.type) {
      case 'spinY':
        if (a.obj) a.obj.rotation.y += a.speed * safeDt;
        break;
      case 'spinX':
        if (a.obj) a.obj.rotation.x += a.speed * safeDt;
        break;
      case 'spinZ':
        if (a.obj) a.obj.rotation.z += a.speed * safeDt;
        break;
      case 'spinXYZ':
        if (a.obj) {
          a.obj.rotation.x += (a.sx || 0) * safeDt;
          a.obj.rotation.y += (a.sy || 0) * safeDt;
          a.obj.rotation.z += (a.sz || 0) * safeDt;
        }
        break;
      case 'bob':
        if (a.obj) {
          a.obj.position.y = a.baseY + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      case 'orbit':
        if (a.obj) {
          const ang = t * a.speed + (a.phase || 0);
          a.obj.position.x = a.cx + Math.cos(ang) * a.radius;
          a.obj.position.z = a.cz + Math.sin(ang) * a.radius;
          a.obj.position.y = a.cy + Math.sin(ang * 1.7) * (a.bobAmp || 0.3);
          a.obj.rotation.y = -ang;
        }
        break;
      case 'pulse':
        if (a.mat && 'emissiveIntensity' in a.mat) {
          a.mat.emissiveIntensity = a.base + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      case 'swayY':
        if (a.obj) {
          a.obj.rotation.y = (a.baseY || 0) + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      case 'swayZ':
        if (a.obj) {
          a.obj.rotation.z = (a.baseZ || 0) + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      default:
        break;
    }
  }
}
