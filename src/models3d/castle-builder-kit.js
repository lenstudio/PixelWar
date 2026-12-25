import * as THREE from '../../assets/vendor/three/three.module.min.js';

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

export function getVoxelBlockTexture(pattern, hexColor) {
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

export function createBuilderContext(castleObj, profile = null) {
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

