import * as THREE from 'three';
import {
  CASTLE_MAX_HP,
  CASTLE_HEIGHT,
  CASTLE_HALF_WIDTH,
  FIELD_COLUMNS,
  FIELD_ROWS,
  FRONT_STANDS,
  GAME_WIDTH,
  EARTH_WALL_HALF_WIDTH,
  EARTH_WALL_HEIGHT,
  Role,
  ArrowKind,
  ARROW_MAGIC_ELEMENT,
  MagicElement,
  MAGIC_ELEMENT_META,
  FlightPhase,
  Posture,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from './constants.js';
import { renderCommanderEmblemSvg } from './commanders.js';
import { applyCommanderCastleArchitecture } from './commander-castles3d.js';

// ============================================================================
// Minecraft Voxel Palette & Procedural 16x16 Pixel-Art Texture System
// ============================================================================

const PALETTE = {
  // Blue team (player, side 0): Lapis / Diamond Blue
  leftPrimary: 0x2b6cb0,
  leftSecondary: 0x1e40af,
  leftAccent: 0x38bdf8,
  leftTrim: 0x7dd3fc,
  leftCloth: 0x2b6cb0,
  leftArmor: 0x38bdf8,

  // Red team (enemy, side 1): Redstone / Crimson
  rightPrimary: 0xc53030,
  rightSecondary: 0x7f1d1d,
  rightAccent: 0xef4444,
  rightTrim: 0xf59e0b,
  rightCloth: 0xc53030,
  rightArmor: 0x3b2a33,

  // Shared Minecraft block tones
  stoneLight: 0x8c8c8c,
  stoneMid: 0x747474,
  stoneDark: 0x525252,
  cobble: 0x6e6e6e,
  oakPlank: 0xa48350,
  oakLog: 0x5c4327,
  leather: 0x6b4423,
  skin: 0xc69c6d,
  iron: 0xd4d4d8,
  steel: 0xe5e7eb,
  gold: 0xf59e0b,
  diamond: 0x38bdf8,
  netherite: 0x362c34,
  hay: 0xd4b43a,
  horseWhite: 0xe5e5e5,
  horseDark: 0x3b2b23,
  magicBlue: 0x38bdf8,
  magicRed: 0xe879f9,
  fireCore: 0xfef08a,
  fireOuter: 0xf97316,

  // Iconic Ender Dragon palette
  enderBody: 0x18141e,
  enderBodyAlt: 0x2a2235,
  enderSpine: 0x4a4458,
  enderWing: 0x211b2b,
  enderEye: 0xe879f9,
};

const _texCache = new Map();
const _texEntries = new Map(); // fullKey -> { tex, kind, size }
const _emblemTexCache = new Map(); // cacheKey -> THREE.CanvasTexture
const _matCache = new Map();
const _geoCache = new Map();
const _sharedMaterials = new Set();
const _sharedGeometries = new Set();
const _sideColorBindings = [new Map(), new Map()]; // side -> Map<material, { slot, emissive }>

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpHslA = { h: 0, s: 0, l: 0 };
const _tmpHslB = { h: 0, s: 0, l: 0 };

function hexNumToCss(hex) {
  return `#${(hex >>> 0).toString(16).padStart(6, '0')}`;
}

function shiftCssColor(cssOrHex, deltaL = 0, deltaS = 0, deltaH = 0) {
  _tmpColorA.set(cssOrHex);
  _tmpColorA.getHSL(_tmpHslA);
  _tmpColorA.setHSL(
    (_tmpHslA.h + deltaH + 1) % 1,
    THREE.MathUtils.clamp(_tmpHslA.s + deltaS, 0.08, 0.96),
    THREE.MathUtils.clamp(_tmpHslA.l + deltaL, 0.08, 0.92),
  );
  return `#${_tmpColorA.getHexString()}`;
}

function colorsTooSimilar(hexA, hexB) {
  if (!hexA || !hexB) return false;
  _tmpColorA.set(hexA);
  _tmpColorB.set(hexB);
  _tmpColorA.getHSL(_tmpHslA);
  _tmpColorB.getHSL(_tmpHslB);
  const dh = Math.min(Math.abs(_tmpHslA.h - _tmpHslB.h), 1 - Math.abs(_tmpHslA.h - _tmpHslB.h));
  const dl = Math.abs(_tmpHslA.l - _tmpHslB.l);
  return dh < 0.085 && dl < 0.22;
}

function makeDefaultSidePalette(side) {
  if (side === 0) {
    return {
      commander: null,
      primary: PALETTE.leftPrimary,
      secondary: PALETTE.leftSecondary,
      accent: PALETTE.leftAccent,
      dark: 0x153b90,
      trim: PALETTE.leftTrim,
      primaryCss: '#2b6cb0',
      secondaryCss: '#1e40af',
      accentCss: '#38bdf8',
      darkCss: '#153b90',
      trimCss: '#7dd3fc',
    };
  }
  return {
    commander: null,
    primary: PALETTE.rightPrimary,
    secondary: PALETTE.rightSecondary,
    accent: PALETTE.rightAccent,
    dark: 0x7f1d1d,
    trim: PALETTE.rightTrim,
    primaryCss: '#c53030',
    secondaryCss: '#7f1d1d',
    accentCss: '#ef4444',
    darkCss: '#7f1d1d',
    trimCss: '#f59e0b',
  };
}

const _sidePalettes = [makeDefaultSidePalette(0), makeDefaultSidePalette(1)];

const SIDE_TEX_KINDS = [
  new Set(['woolBlue', 'bannerBlue', 'diamondArmor', 'heavyPlateBlue', 'greatshieldBlue', 'mageRobeBlue', 'mageHatBlue', 'spellbookCoverBlue', 'drakeBlue']),
  new Set(['woolRed', 'bannerRed', 'netheriteGold', 'heavyPlateRed', 'greatshieldRed', 'mageRobeRed', 'mageHatRed', 'spellbookCoverRed', 'drakeRed']),
];

function registerSideColorMat(side, mat, slot, emissive = false) {
  if (!mat) return mat;
  _sideColorBindings[side].set(mat, { slot, emissive });
  const pal = _sidePalettes[side];
  if (pal && pal[slot] !== undefined) {
    mat.color.setHex(pal[slot]);
    if (emissive && mat.emissive) mat.emissive.setHex(pal[slot]);
  }
  return mat;
}

function drawEmblemSvgRects(ctx, svgStr, ox, oy, scale) {
  if (!svgStr) return;
  const re = /<rect\s+[^>]*x="([^"]+)"[^>]*y="([^"]+)"[^>]*width="([^"]+)"[^>]*height="([^"]+)"[^>]*fill="([^"]+)"/g;
  let m;
  while ((m = re.exec(svgStr)) !== null) {
    const x = parseFloat(m[1]);
    const y = parseFloat(m[2]);
    const w = parseFloat(m[3]);
    const h = parseFloat(m[4]);
    ctx.fillStyle = m[5];
    ctx.fillRect(
      Math.round(ox + x * scale),
      Math.round(oy + y * scale),
      Math.max(1, Math.round(w * scale)),
      Math.max(1, Math.round(h * scale)),
    );
  }
}

function getCommanderFlagTexture(commander, wide = false, pal = null) {
  if (typeof document === 'undefined' || !commander) return null;
  const primaryCss = pal?.primaryCss || commander.color || '#2b6cb0';
  const darkCss = pal?.darkCss || commander.darkColor || '#1e3a8a';
  const accentCss = pal?.accentCss || commander.accent || '#bae6fd';
  const cacheKey = `${commander.id}_${wide ? 'wide' : 'sq'}_${primaryCss}_${darkCss}_${accentCss}`;
  if (_emblemTexCache.has(cacheKey)) return _emblemTexCache.get(cacheKey);

  const w = wide ? 128 : 64;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Outer dark heraldic border
  ctx.fillStyle = darkCss;
  ctx.fillRect(0, 0, w, h);

  // Inner primary banner field with subtle woven pixel texture
  const pad = wide ? 4 : 3;
  ctx.fillStyle = primaryCss;
  ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

  const shadeA = shiftCssColor(primaryCss, 0.04, 0);
  const shadeB = shiftCssColor(primaryCss, -0.05, 0);
  const rand = mulberry32(
    cacheKey.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 4242),
  );
  for (let y = pad; y < h - pad; y += 2) {
    for (let x = pad; x < w - pad; x += 2) {
      const r = rand();
      if (r < 0.25) {
        ctx.fillStyle = shadeA;
        ctx.fillRect(x, y, 2, 2);
      } else if (r > 0.78) {
        ctx.fillStyle = shadeB;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  // Top & bottom accent trim stripes
  ctx.fillStyle = accentCss;
  ctx.fillRect(0, 0, w, 3);
  ctx.fillRect(0, h - 3, w, 3);
  if (wide) {
    // Decorative vertical chevron/hoist stripes on wide waving flag
    ctx.fillStyle = darkCss;
    ctx.fillRect(0, 3, 6, h - 6);
    ctx.fillStyle = accentCss;
    ctx.fillRect(6, 3, 3, h - 6);
    ctx.fillRect(w - 5, 3, 2, h - 6);
  }

  // Draw crisp 16x16 commander emblem SVG centered on the flag
  const svgStr = renderCommanderEmblemSvg(commander);
  const emblemScale = 3; // 16 * 3 = 48px
  const emblemSize = 16 * emblemScale;
  const ox = Math.floor((w - emblemSize) * 0.5);
  const oy = Math.floor((h - emblemSize) * 0.5);
  drawEmblemSvgRects(ctx, svgStr, ox, oy, emblemScale);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _emblemTexCache.set(cacheKey, tex);
  return tex;
}

function getBasicMat(key, opts) {
  if (_matCache.has(key)) return _matCache.get(key);
  const mat = new THREE.MeshBasicMaterial(opts);
  _matCache.set(key, mat);
  _sharedMaterials.add(mat);
  return mat;
}

function getLineBasicMat(key, opts) {
  if (_matCache.has(key)) return _matCache.get(key);
  const mat = new THREE.LineBasicMaterial(opts);
  _matCache.set(key, mat);
  _sharedMaterials.add(mat);
  return mat;
}

function getPlaneGeo(w, h) {
  const key = `plane_${w}_${h}`;
  if (!_geoCache.has(key)) {
    const geo = new THREE.PlaneGeometry(w, h);
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

function getCastleBrickGeo(w, h, d, bottom = 0) {
  const key = `castleBricks_${w}_${h}_${d}_${bottom}`;
  if (!_geoCache.has(key)) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.getAttribute('uv');
    // BoxGeometry has four vertices per face: ±X, ±Y, ±Z. Use world-sized
    // bricks on each face and keep vertical courses aligned across tiers.
    for (let face = 0; face < 6; face++) {
      const horizontal = face < 2 ? d : w;
      const vertical = face === 2 || face === 3 ? d : h;
      const verticalOffset = face === 2 || face === 3 ? 0 : bottom;
      for (let i = face * 4; i < face * 4 + 4; i++) {
        uv.setXY(i, uv.getX(i) * horizontal / 2.1, (uv.getY(i) * vertical + verticalOffset) / 1.05);
      }
    }
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

function getEdgesGeo(boxGeo, key) {
  if (!_geoCache.has(key)) {
    const geo = new THREE.EdgesGeometry(boxGeo);
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePixelTexture(key, drawFn, size = 16, repeatX = 1, repeatY = 1) {
  const fullKey = `${key}_${size}_${repeatX}_${repeatY}`;
  if (_texCache.has(fullKey)) return _texCache.get(fullKey);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  _texCache.set(fullKey, tex);
  _texEntries.set(fullKey, { tex, kind: key, drawFn, size });
  return tex;
}

function getBlockTexture(kind, repeatX = 1, repeatY = 1) {
  return makePixelTexture(
    kind,
    (ctx, s) => {
      const rand = mulberry32(
        kind.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 1337)
      );

      const fillNoise = (palette) => {
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      };

      if (kind === 'stoneBricks' || kind === 'crackedStoneBricks') {
        fillNoise(['#9aa0a8', '#8e949d', '#a6acb4', '#838992']);
        ctx.fillStyle = '#5c626b';
        for (let x = 0; x < s; x++) {
          ctx.fillRect(x, 0, 1, 1);
          ctx.fillRect(x, 8, 1, 1);
        }
        for (let y = 0; y < 8; y++) ctx.fillRect(7, y, 1, 1);
        for (let y = 8; y < 16; y++) ctx.fillRect(15, y, 1, 1);
        // Subtle top-edge highlight per brick row
        ctx.fillStyle = '#bcc2ca';
        for (let x = 0; x < s; x++) {
          if (x !== 7) ctx.fillRect(x, 1, 1, 1);
          if (x !== 15) ctx.fillRect(x, 9, 1, 1);
        }
        if (kind === 'crackedStoneBricks') {
          ctx.fillStyle = '#262626';
          const crack = [
            [3, 2], [4, 3], [4, 4], [5, 5], [6, 6],
            [11, 3], [10, 4], [10, 5], [9, 6],
            [2, 10], [3, 11], [4, 11], [5, 12], [6, 13], [6, 14],
            [11, 10], [12, 11], [11, 12], [12, 13],
          ];
          crack.forEach(([cx, cy]) => ctx.fillRect(cx, cy, 1, 1));
        }
      } else if (kind === 'cobblestone') {
        fillNoise(['#6e6e6e', '#7d7d7d', '#5c5c5c', '#8c8c8c', '#636363']);
        ctx.fillStyle = '#424242';
        const seams = [
          [0, 3, 7, 1], [7, 0, 1, 5], [7, 5, 9, 1], [12, 0, 1, 5],
          [3, 4, 1, 6], [0, 9, 9, 1], [9, 6, 1, 6], [9, 11, 7, 1],
          [5, 10, 1, 6], [13, 12, 1, 4],
        ];
        seams.forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h));
        ctx.fillStyle = '#9b9b9b';
        ctx.fillRect(1, 1, 3, 1);
        ctx.fillRect(9, 2, 2, 1);
        ctx.fillRect(5, 6, 3, 1);
        ctx.fillRect(11, 7, 3, 1);
        ctx.fillRect(1, 12, 3, 1);
      } else if (kind === 'oakPlanks') {
        const shades = ['#b4905a', '#a48350', '#967645', '#ab8954'];
        for (let row = 0; row < 4; row++) {
          const y0 = row * 4;
          for (let y = y0; y < y0 + 4; y++) {
            for (let x = 0; x < s; x++) {
              ctx.fillStyle = shades[Math.floor(rand() * shades.length)];
              ctx.fillRect(x, y, 1, 1);
            }
          }
          ctx.fillStyle = '#6c532e';
          ctx.fillRect(0, y0 + 3, s, 1);
          const seamX = (row * 5 + 3) % s;
          ctx.fillRect(seamX, y0, 1, 4);
        }
      } else if (kind === 'oakLog') {
        const bark = ['#5c4327', '#4e3820', '#6a4e2e', '#412e1a'];
        for (let x = 0; x < s; x++) {
          const colBase = bark[x % bark.length];
          for (let y = 0; y < s; y++) {
            ctx.fillStyle = rand() > 0.35 ? colBase : bark[Math.floor(rand() * bark.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      } else if (kind === 'woolNeutral') {
        fillNoise(['#f4f4f5', '#e4e4e7', '#d4d4d8', '#fafafa', '#ececef']);
      } else if (kind === 'woolBlue' || kind === 'woolRed') {
        const pal = _sidePalettes[kind === 'woolBlue' ? 0 : 1];
        fillNoise([
          pal.primaryCss,
          shiftCssColor(pal.primaryCss, -0.05, 0),
          pal.darkCss,
          shiftCssColor(pal.primaryCss, 0.06, 0),
          pal.primaryCss,
        ]);
      } else if (kind === 'bannerBlue' || kind === 'bannerRed') {
        const sideIdx = kind === 'bannerBlue' ? 0 : 1;
        const pal = _sidePalettes[sideIdx];
        ctx.fillStyle = pal.darkCss;
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = pal.primaryCss;
        ctx.fillRect(1, 1, 14, 14);
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(0, 0, 16, 1);
        ctx.fillRect(0, 15, 16, 1);
        if (pal.commander) {
          drawEmblemSvgRects(ctx, renderCommanderEmblemSvg(pal.commander), 0, 0, 1);
        } else {
          const isBlue = sideIdx === 0;
          const crest = isBlue
            ? ['.....##.....','....####....','##.######.##','####.##.####','.###.##.###.','..##.##.##..','....####....','.....##.....']
            : ['.....##.....','#...####...#','##..####..##','###.####.###','############','.##########.','............','.##########.'];
          crest.forEach((row, y) => {
            ctx.fillStyle = y < 4 ? (isBlue ? '#f6fdff' : '#fff3ae') : pal.accentCss;
            for (let x = 0; x < row.length; x++) if (row[x] === '#') ctx.fillRect(2 + x, 4 + y, 1, 1);
          });
        }
      } else if (kind === 'ironBlock') {
        fillNoise(['#d4d4d8', '#e4e4e7', '#c4c4cc']);
        ctx.fillStyle = '#a1a1aa';
        ctx.fillRect(0, 0, s, 1);
        ctx.fillRect(0, s - 1, s, 1);
        ctx.fillRect(0, 0, 1, s);
        ctx.fillRect(s - 1, 0, 1, s);
        ctx.fillStyle = '#f4f4f5';
        ctx.fillRect(1, 1, s - 2, 1);
        ctx.fillRect(1, 1, 1, s - 2);
      } else if (kind === 'diamondArmor' || kind === 'netheriteGold') {
        const pal = _sidePalettes[kind === 'diamondArmor' ? 0 : 1];
        const base = pal.commander ? pal.primaryCss : (kind === 'diamondArmor' ? '#38bdf8' : '#b63345');
        fillNoise([
          base,
          shiftCssColor(base, 0.05, 0),
          shiftCssColor(base, -0.05, 0),
          pal.accentCss,
        ]);
        ctx.fillStyle = pal.darkCss;
        ctx.fillRect(0, s - 1, s, 1);
        ctx.fillRect(s - 1, 0, 1, s);
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(0, 0, s, 1);
        ctx.fillRect(1, 1, 4, 1);
        ctx.fillRect(1, 2, 2, 1);
      } else if (kind === 'hayBale') {
        const straw = ['#d4b43a', '#c2a32e', '#e5c74d', '#b39526'];
        for (let y = 0; y < s; y++) {
          for (let x = 0; x < s; x++) {
            ctx.fillStyle = straw[(x + Math.floor(rand() * 3)) % straw.length];
            ctx.fillRect(x, y, 1, 1);
          }
        }
        // Iconic red twine bands
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, 3, s, 2);
        ctx.fillRect(0, 11, s, 2);
      } else if (kind === 'enderScales') {
        fillNoise(['#18141e', '#2a2235', '#130f18', '#221b2c', '#18141e']);
        ctx.fillStyle = '#3b304a';
        ctx.fillRect(2, 2, 3, 2);
        ctx.fillRect(10, 6, 3, 2);
        ctx.fillRect(4, 11, 3, 2);
      } else if (kind === 'drakeBlue' || kind === 'drakeRed') {
        const pal = _sidePalettes[kind === 'drakeBlue' ? 0 : 1];
        fillNoise([
          pal.primaryCss,
          shiftCssColor(pal.primaryCss, 0.05, 0),
          shiftCssColor(pal.primaryCss, -0.06, 0),
          pal.darkCss,
        ]);
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(2, 3, 2, 2);
        ctx.fillRect(10, 9, 2, 2);
      } else if (kind === 'horseWhite') {
        fillNoise(['#e5e7eb', '#d1d5db', '#f3f4f6', '#cbd5e1']);
      } else if (kind === 'horseDark') {
        fillNoise(['#714839', '#654035', '#805440', '#5c392f']);
      } else if (kind === 'steveFaceBlue' || kind === 'steveFaceRed') {
        const isBlue = kind === 'steveFaceBlue';
        // Skin base
        fillNoise(['#c69c6d', '#be9364', '#cfa576']);
        // Hair across top & temples
        ctx.fillStyle = isBlue ? '#3b2414' : '#1f171c';
        ctx.fillRect(0, 0, 16, 4);
        ctx.fillRect(0, 4, 2, 2);
        ctx.fillRect(14, 4, 2, 2);
        // Eyes (classic Steve 2x2 white + 2x2 colored iris)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, 8, 2, 2);
        ctx.fillRect(12, 8, 2, 2);
        ctx.fillStyle = isBlue ? '#2b6cb0' : '#ef4444';
        ctx.fillRect(4, 8, 2, 2);
        ctx.fillRect(10, 8, 2, 2);
        // Nose
        ctx.fillStyle = '#a4784d';
        ctx.fillRect(6, 10, 4, 2);
        // Beard/mouth
        ctx.fillStyle = isBlue ? '#6e4a2b' : '#4a2c24';
        ctx.fillRect(4, 12, 8, 2);
        ctx.fillRect(4, 14, 2, 2);
        ctx.fillRect(10, 14, 2, 2);
      } else if (kind === 'mageFaceBlue' || kind === 'mageFaceRed') {
        const isBlue = kind === 'mageFaceBlue';
        // Shaded skin base
        fillNoise(['#d2a679', '#c89b6e', '#d9ae82']);
        // Forehead hat shadow & temple hair
        ctx.fillStyle = isBlue ? '#1e293b' : '#261419';
        ctx.fillRect(0, 0, 16, 3);
        ctx.fillRect(0, 3, 2, 4);
        ctx.fillRect(14, 3, 2, 4);
        // Focused brows
        ctx.fillStyle = isBlue ? '#475569' : '#1f171c';
        ctx.fillRect(2, 5, 4, 1);
        ctx.fillRect(10, 5, 4, 1);
        // Subtle under-eye glow & crisp glowing enchanted eyes
        ctx.fillStyle = isBlue ? '#0284c7' : '#a21caf';
        ctx.fillRect(2, 6, 4, 3);
        ctx.fillRect(10, 6, 4, 3);
        ctx.fillStyle = isBlue ? '#7dd3fc' : '#f0abfc';
        ctx.fillRect(3, 7, 2, 2);
        ctx.fillRect(11, 7, 2, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(3, 7, 1, 1);
        ctx.fillRect(11, 7, 1, 1);
        // Subtle pixel nose bridge
        ctx.fillStyle = '#b48356';
        ctx.fillRect(7, 8, 2, 2);
        // Neat mystic wizard beard / goatee
        ctx.fillStyle = isBlue ? '#cbd5e1' : '#27272a';
        ctx.fillRect(3, 11, 10, 2);
        ctx.fillRect(4, 13, 8, 2);
        ctx.fillRect(6, 15, 4, 1);
        ctx.fillStyle = isBlue ? '#94a3b8' : '#3f3f46';
        ctx.fillRect(5, 12, 6, 1);
        // Beard gold clasp pixel
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(7, 14, 2, 1);
      } else if (kind === 'mageRobeBlue' || kind === 'mageRobeRed') {
        const pal = _sidePalettes[kind === 'mageRobeBlue' ? 0 : 1];
        fillNoise([
          pal.darkCss,
          pal.primaryCss,
          shiftCssColor(pal.darkCss, -0.05, 0),
          shiftCssColor(pal.primaryCss, -0.06, 0),
        ]);
        // Ornate vertical stole borders
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(5, 0, 1, 16);
        ctx.fillRect(10, 0, 1, 16);
        // Inner dark rune stole
        ctx.fillStyle = shiftCssColor(pal.darkCss, -0.1, 0);
        ctx.fillRect(6, 0, 4, 16);
        // Glowing pixel runes down stole
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(7, 2, 2, 2);
        ctx.fillRect(7, 6, 2, 2);
        ctx.fillRect(7, 11, 2, 2);
        // Waist sash & buckle
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(0, 9, 16, 2);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(6, 9, 4, 2);
        // Bottom hem
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(0, 14, 16, 2);
      } else if (kind === 'mageHatBlue' || kind === 'mageHatRed') {
        const pal = _sidePalettes[kind === 'mageHatBlue' ? 0 : 1];
        fillNoise([
          pal.darkCss,
          pal.primaryCss,
          shiftCssColor(pal.darkCss, -0.04, 0),
          shiftCssColor(pal.primaryCss, -0.08, 0),
        ]);
        // Subtle celestial/arcane pixel flecks
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(3, 4, 1, 1);
        ctx.fillRect(11, 7, 1, 1);
        ctx.fillRect(6, 11, 1, 1);
        // Lower trim
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(0, 15, 16, 1);
      } else if (kind === 'spellbookCoverBlue' || kind === 'spellbookCoverRed') {
        const pal = _sidePalettes[kind === 'spellbookCoverBlue' ? 0 : 1];
        fillNoise([pal.darkCss, shiftCssColor(pal.darkCss, -0.05, 0), shiftCssColor(pal.darkCss, 0.04, 0)]);
        // Corner brackets
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(0, 0, 3, 3);
        ctx.fillRect(13, 0, 3, 3);
        ctx.fillRect(0, 13, 3, 3);
        ctx.fillRect(13, 13, 3, 3);
        // Glowing center rune seal
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(6, 5, 4, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(7, 7, 2, 2);
      } else if (kind === 'spellbookPages') {
        fillNoise(['#fef3c7', '#fde68a', '#fef9c3']);
        ctx.fillStyle = '#78716c';
        ctx.fillRect(2, 3, 12, 1);
        ctx.fillRect(2, 6, 10, 1);
        ctx.fillRect(2, 9, 11, 1);
        ctx.fillRect(2, 12, 8, 1);
      } else if (kind === 'heavyPlateBlue' || kind === 'heavyPlateRed') {
        const isBlue = kind === 'heavyPlateBlue';
        const pal = _sidePalettes[isBlue ? 0 : 1];
        fillNoise([
          pal.primaryCss,
          shiftCssColor(pal.primaryCss, 0.06, 0),
          shiftCssColor(pal.primaryCss, -0.06, 0),
          pal.accentCss,
        ]);
        // Dark beveled bottom/right plate seams
        ctx.fillStyle = pal.darkCss;
        ctx.fillRect(0, s - 1, s, 1);
        ctx.fillRect(s - 1, 0, 1, s);
        ctx.fillRect(0, 7, s, 1);
        // Bright top/left specular highlight or trim
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(0, 0, s, 1);
        ctx.fillRect(0, 0, 1, s);
        // Corner iron rivets
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(2, 2, 1, 1);
        ctx.fillRect(13, 2, 1, 1);
        ctx.fillRect(2, 13, 1, 1);
        ctx.fillRect(13, 13, 1, 1);
        ctx.fillStyle = '#475569';
        ctx.fillRect(2, 3, 1, 1);
        ctx.fillRect(13, 3, 1, 1);
        // Centered chest crest motif
        ctx.fillStyle = pal.darkCss;
        ctx.fillRect(5, 4, 6, 6);
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(7, 5, 2, 4);
        ctx.fillRect(6, 6, 4, 2);
      } else if (kind === 'greatshieldBlue' || kind === 'greatshieldRed') {
        const pal = _sidePalettes[kind === 'greatshieldBlue' ? 0 : 1];
        // Inner heraldic field
        fillNoise([
          pal.darkCss,
          pal.primaryCss,
          shiftCssColor(pal.primaryCss, 0.04, 0),
        ]);
        // 1px dark outer border
        ctx.fillStyle = shiftCssColor(pal.darkCss, -0.1, 0);
        ctx.fillRect(0, 0, s, 1);
        ctx.fillRect(0, s - 1, s, 1);
        ctx.fillRect(0, 0, 1, s);
        ctx.fillRect(s - 1, 0, 1, s);
        // 1px metallic rim
        ctx.fillStyle = pal.trimCss;
        ctx.fillRect(1, 1, s - 2, 1);
        ctx.fillRect(1, s - 2, s - 2, 1);
        ctx.fillRect(1, 1, 1, s - 2);
        ctx.fillRect(s - 2, 1, 1, s - 2);
        // Horizontal reinforcement bands
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(2, 4, s - 4, 1);
        ctx.fillRect(2, 11, s - 4, 1);
        // Bold centered heraldic cross / aegis chevron emblem
        ctx.fillStyle = pal.accentCss;
        ctx.fillRect(7, 2, 2, 12);
        ctx.fillRect(4, 6, 8, 2);
        ctx.fillRect(5, 8, 6, 1);
        ctx.fillRect(6, 9, 4, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(7, 6, 2, 2);
        ctx.fillRect(7, 3, 2, 1);
        // 4 corner rivet dots
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(2, 2, 1, 1);
        ctx.fillRect(13, 2, 1, 1);
        ctx.fillRect(2, 13, 1, 1);
        ctx.fillRect(13, 13, 1, 1);
        // Subtle battle-scratch pixels
        ctx.fillStyle = shiftCssColor(pal.accentCss, 0.14, -0.05);
        ctx.fillRect(4, 10, 1, 1);
        ctx.fillRect(5, 10, 1, 1);
        ctx.fillRect(11, 3, 1, 1);
      } else if (kind === 'enchantGlow') {
        fillNoise(['#38bdf8', '#7dd3fc', '#0ea5e9', '#bae6fd']);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(6, 6, 4, 4);
      } else if (kind === 'hpBarFill') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#d4d4d8';
        ctx.fillRect(0, s - 3, s, 3);
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(0, 0, 1, s);
        ctx.fillRect(8, 0, 1, s);
      } else {
        fillNoise(['#808080', '#737373', '#8c8c8c']);
      }
    },
    16,
    repeatX,
    repeatY
  );
}

function voxelMat(color, opts = {}) {
  const texKey = opts.tex ? `${opts.tex}_${opts.rx ?? 1}_${opts.ry ?? 1}` : 'none';
  const roughness = opts.roughness ?? 0.92;
  const metalness = opts.metalness ?? 0.0;
  const key = `${color}_${texKey}_${roughness}_${metalness}_${opts.emissive ?? 0}_${opts.emissiveIntensity ?? 0}_${opts.side ?? 'f'}_${opts.transparent ?? false}_${opts.opacity ?? 1}_${opts.depthWrite ?? true}`;
  if (!opts.unique && _matCache.has(key)) return _matCache.get(key);

  const map = opts.tex ? getBlockTexture(opts.tex, opts.rx ?? 1, opts.ry ?? 1) : null;
  const isMatte = metalness === 0 && roughness >= 0.85;
  const common = {
    color: map ? (opts.tint ?? 0xffffff) : color,
    map,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side === 'd' ? THREE.DoubleSide : THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite ?? true,
  };
  const mat = isMatte
    ? new THREE.MeshLambertMaterial(common)
    : new THREE.MeshStandardMaterial({ ...common, roughness, metalness });
  if (!opts.unique) {
    _matCache.set(key, mat);
    _sharedMaterials.add(mat);
  }
  return mat;
}

function getBoxGeo(w, h, d, sx = 1, sy = 1, sz = 1) {
  const key = `box_${w}_${h}_${d}_${sx}_${sy}_${sz}`;
  if (!_geoCache.has(key)) {
    const geo = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

function enableShadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function teamColors(side) {
  return side === 0
    ? {
      primary: PALETTE.leftPrimary,
      secondary: PALETTE.leftSecondary,
      accent: PALETTE.leftAccent,
      trim: PALETTE.leftTrim,
      cloth: PALETTE.leftCloth,
      armorTex: 'diamondArmor',
      heavyPlateTex: 'heavyPlateBlue',
      greatshieldTex: 'greatshieldBlue',
      woolTex: 'woolBlue',
      bannerTex: 'bannerBlue',
      faceTex: 'steveFaceBlue',
      mageFaceTex: 'mageFaceBlue',
      mageRobeTex: 'mageRobeBlue',
      mageHatTex: 'mageHatBlue',
      bookCoverTex: 'spellbookCoverBlue',
      drakeTex: 'drakeBlue',
      horseTex: 'horseWhite',
      magic: PALETTE.magicBlue,
      hair: 0x3b2414,
    }
    : {
      primary: PALETTE.rightPrimary,
      secondary: PALETTE.rightSecondary,
      accent: PALETTE.rightAccent,
      trim: PALETTE.rightTrim,
      cloth: PALETTE.rightCloth,
      armorTex: 'netheriteGold',
      heavyPlateTex: 'heavyPlateRed',
      greatshieldTex: 'greatshieldRed',
      woolTex: 'woolRed',
      bannerTex: 'bannerRed',
      faceTex: 'steveFaceRed',
      mageFaceTex: 'mageFaceRed',
      mageRobeTex: 'mageRobeRed',
      mageHatTex: 'mageHatRed',
      bookCoverTex: 'spellbookCoverRed',
      drakeTex: 'drakeRed',
      horseTex: 'horseDark',
      magic: PALETTE.magicRed,
      hair: 0x1f171c,
    };
}

/**
 * Update a side's (0 = left, 1 = right) shared troop & castle materials and
 * procedural pixel textures in-place to match the active commander's palette.
 * If both sides share nearly identical colors (mirror match), side 1 shifts
 * darker with warmer contrast trim so armies remain readable in combat.
 */
export function applyCommanderPalette(side, commander, otherCommander = null) {
  if (side !== 0 && side !== 1) return;

  let next;
  if (!commander) {
    next = makeDefaultSidePalette(side);
  } else {
    const mirror = Boolean(otherCommander && colorsTooSimilar(commander.color, otherCommander.color));
    let primaryCss = commander.color || (side === 0 ? '#2b6cb0' : '#c53030');
    let darkCss = commander.darkColor || shiftCssColor(primaryCss, -0.18, 0.04);
    let accentCss = commander.accent || shiftCssColor(primaryCss, 0.24, -0.05);
    let trimCss = commander.avatar?.trim || accentCss;

    if (mirror && side === 1) {
      // Distinguish mirror-match right side with deeper armor & warm gold/crimson contrast trim
      primaryCss = shiftCssColor(primaryCss, -0.14, 0.08, 0.03);
      darkCss = shiftCssColor(darkCss, -0.1, 0.06, 0.02);
      accentCss = '#fbbf24';
      trimCss = '#fda4af';
    } else if (mirror && side === 0) {
      primaryCss = shiftCssColor(primaryCss, 0.07, 0.04, -0.02);
      trimCss = '#bae6fd';
    }

    const secondaryCss = darkCss;
    next = {
      commander,
      primary: _tmpColorA.set(primaryCss).getHex(),
      secondary: _tmpColorA.set(secondaryCss).getHex(),
      accent: _tmpColorA.set(accentCss).getHex(),
      dark: _tmpColorA.set(darkCss).getHex(),
      trim: _tmpColorA.set(trimCss).getHex(),
      primaryCss,
      secondaryCss,
      accentCss,
      darkCss,
      trimCss,
    };
  }

  _sidePalettes[side] = next;

  // 1. Repaint all cached pixel textures belonging to this side in-place
  const sideKinds = SIDE_TEX_KINDS[side];
  for (const entry of _texEntries.values()) {
    if (!sideKinds.has(entry.kind)) continue;
    const canvas = entry.tex.image;
    if (!canvas || typeof canvas.getContext !== 'function') continue;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = false;
    entry.drawFn(ctx, entry.size);
    entry.tex.needsUpdate = true;
  }

  // 2. Update all registered non-textured shared materials for this side
  for (const [mat, binding] of _sideColorBindings[side].entries()) {
    const hex = next[binding.slot];
    if (hex === undefined) continue;
    if (mat.color) mat.color.setHex(hex);
    if (binding.emissive && mat.emissive) mat.emissive.setHex(hex);
  }
}

/**
 * Apply the commander's emblem/logo (from `renderCommanderEmblemSvg`) and palette
 * to a castle's waving top flagpole banner, wall standards, and front hanging flags.
 */
export function applyCastleCommanderStyle(castleObj, commander) {
  if (!castleObj) return;
  const side = castleObj.side ?? 0;
  const pal = _sidePalettes[side];
  if (commander) {
    const wideTex = getCommanderFlagTexture(commander, true, pal);
    const sqTex = getCommanderFlagTexture(commander, false, pal);
    if (castleObj.topFlagMat && wideTex) {
      castleObj.topFlagMat.map = wideTex;
      castleObj.topFlagMat.color.setHex(0xffffff);
      castleObj.topFlagMat.needsUpdate = true;
    }
    if (castleObj.bannerMat && sqTex) {
      castleObj.bannerMat.map = sqTex;
      castleObj.bannerMat.color.setHex(0xffffff);
      castleObj.bannerMat.needsUpdate = true;
    }
    if (castleObj.roofWoolMat) {
      const neutralTex = getBlockTexture('woolNeutral');
      if (neutralTex && castleObj.roofWoolMat.map !== neutralTex) {
        castleObj.roofWoolMat.map = neutralTex;
        castleObj.roofWoolMat.needsUpdate = true;
      }
    }
  } else {
    const fallbackTex = getBlockTexture(side === 0 ? 'bannerBlue' : 'bannerRed');
    if (castleObj.topFlagMat && fallbackTex) {
      castleObj.topFlagMat.map = fallbackTex;
      castleObj.topFlagMat.needsUpdate = true;
    }
    if (castleObj.bannerMat && fallbackTex) {
      castleObj.bannerMat.map = fallbackTex;
      castleObj.bannerMat.needsUpdate = true;
    }
    if (castleObj.roofWoolMat) {
      const teamWoolTex = getBlockTexture(side === 0 ? 'woolBlue' : 'woolRed');
      if (teamWoolTex && castleObj.roofWoolMat.map !== teamWoolTex) {
        castleObj.roofWoolMat.map = teamWoolTex;
        castleObj.roofWoolMat.needsUpdate = true;
      }
    }
  }
  applyCommanderCastleArchitecture(castleObj, commander);
}

/**
 * Helper: Build a classic Minecraft 8x8x8 Steve/Villager head facing +X.
 */
function createMinecraftHead(faceTexKey, hairColor, size = 0.62) {
  const skinMat = voxelMat(PALETTE.skin, { roughness: 0.92 });
  const hairMat = voxelMat(hairColor, { roughness: 0.94 });
  const faceMat = voxelMat(0xffffff, { tex: faceTexKey, roughness: 0.9 });
  // BoxGeometry face order: +X (front), -X (back), +Y (top), -Y (bottom), +Z (right), -Z (left)
  const mats = [faceMat, hairMat, hairMat, skinMat, hairMat, hairMat];
  return enableShadow(new THREE.Mesh(getBoxGeo(size, size, size), mats));
}

/**
 * Helper: Build a glowing Minecraft voxel torch (wood stick + stacked flickering flame cubes).
 */
function createVoxelTorch(scale = 1.0, outerMat = null, innerMat = null) {
  const torchGroup = new THREE.Group();
  const stick = enableShadow(
    new THREE.Mesh(getBoxGeo(0.22 * scale, 0.95 * scale, 0.22 * scale), voxelMat(PALETTE.oakLog, { tex: 'oakLog' }))
  );
  stick.position.y = 0.45 * scale;
  const coalTip = new THREE.Mesh(
    getBoxGeo(0.24 * scale, 0.16 * scale, 0.24 * scale),
    voxelMat(0x262626, { roughness: 0.95 })
  );
  coalTip.position.y = 0.96 * scale;

  const outerFlame = new THREE.Mesh(
    getBoxGeo(0.36 * scale, 0.48 * scale, 0.36 * scale),
    outerMat || new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 })
  );
  outerFlame.position.y = 1.24 * scale;

  const innerFlame = new THREE.Mesh(
    getBoxGeo(0.22 * scale, 0.32 * scale, 0.22 * scale),
    innerMat || new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.98 })
  );
  innerFlame.position.y = 1.2 * scale;

  torchGroup.add(stick, coalTip, outerFlame, innerFlame);
  return { torchGroup, outerFlame, innerFlame };
}

// ============================================================================
// 1. Pixel-Bordered Minecraft Health Bars
// ============================================================================

export function createHealthBar(width = 1.6, height = 0.22, _fillColor = 0x22c55e) {
  const group = new THREE.Group();
  const borderPad = 0.08;
  const innerW = Math.max(0.1, width - borderPad);
  const innerH = Math.max(0.06, height - borderPad * 0.75);

  const unitPlane = getPlaneGeo(1, 1);

  // Crisp black outer pixel border (strictly rectangular, no rounded corners)
  const borderMat = getBasicMat('hp_border', {
    color: 0x090d16,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const border = new THREE.Mesh(unitPlane, borderMat);
  border.scale.set(width + 0.06, height + 0.06, 1);
  border.position.z = -0.008;

  // Inner dark slate trough
  const bgMat = getBasicMat('hp_bg', {
    color: 0x1e293b,
    transparent: true,
    opacity: 0.9,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const bg = new THREE.Mesh(unitPlane, bgMat);
  bg.scale.set(width, height, 1);

  // Segmented pixel health fill bar using 3 shared materials (green/amber/red)
  const hpTex = getBlockTexture('hpBarFill', 4, 1);
  const fgMatGreen = getBasicMat('hp_fg_green', { color: 0x22c55e, map: hpTex, depthTest: true, side: THREE.DoubleSide });
  const fgMatAmber = getBasicMat('hp_fg_amber', { color: 0xf59e0b, map: hpTex, depthTest: true, side: THREE.DoubleSide });
  const fgMatRed = getBasicMat('hp_fg_red', { color: 0xef4444, map: hpTex, depthTest: true, side: THREE.DoubleSide });

  // Pivot group anchored at the left edge so scaling X shrinks from right to left
  const fgPivot = new THREE.Group();
  fgPivot.position.set(-innerW * 0.5, 0, 0.01);
  const fg = new THREE.Mesh(unitPlane, fgMatGreen);
  fg.position.set(0.5, 0, 0);
  fgPivot.add(fg);
  fgPivot.scale.set(innerW, innerH, 1);

  group.add(border, bg, fgPivot);
  group.userData = { fg, fgPivot, fgMats: [fgMatGreen, fgMatAmber, fgMatRed], innerW, innerH };
  return group;
}

export function setHealthBarRatio(hpBar, ratio, camera) {
  if (!hpBar) return;
  const clamped = Math.max(0, Math.min(1, ratio));
  hpBar.visible = clamped > 0 && clamped < 0.999;
  if (!hpBar.visible) return;
  const { fg, fgPivot, fgMats, innerW, innerH } = hpBar.userData;
  fgPivot.scale.set(Math.max(0.01, clamped) * innerW, innerH, 1);
  const nextMat = clamped > 0.55 ? fgMats[0] : clamped > 0.28 ? fgMats[1] : fgMats[2];
  if (fg.material !== nextMat) fg.material = nextMat;
  if (camera) {
    hpBar.quaternion.copy(camera.quaternion);
  }
}

// ============================================================================
// 2. Minecraft Stone-Brick & Cobblestone Castles
// ============================================================================
// 2. Minecraft Stone-Brick & Cobblestone Castles (Hit Debris & Progressive Collapse)
// ============================================================================

const CASTLE_STAGE_THRESHOLDS = [0.85, 0.7, 0.55, 0.4, 0.25, 0.1, 0.0];

function spawnCastleDebris(
  castleObj,
  count,
  ox,
  oy,
  oz,
  spreadY = 2.6,
  spreadZ = 3.2,
  impulse = 1.0,
  matTypes = null
) {
  const { debrisPool, faceDir } = castleObj;
  let spawned = 0;
  for (let i = 0; i < debrisPool.length && spawned < count; i++) {
    const p = debrisPool[i];
    if (p.active) continue;
    p.active = true;
    p.age = 0;
    p.maxLife = 1.35 + Math.random() * 0.95;
    p.size = (0.34 + Math.random() * 0.44) * (0.85 + Math.min(0.45, impulse * 0.18));
    p.mesh.scale.setScalar(p.size);

    if (matTypes && matTypes.length > 0) {
      const pick = matTypes[Math.floor(Math.random() * matTypes.length)];
      p.mesh.material = castleObj.debrisMats[pick] || castleObj.debrisMats.stone;
    } else {
      const keys = ['stone', 'cobble', 'cracked', 'oak', 'wool'];
      p.mesh.material = castleObj.debrisMats[keys[Math.floor(Math.random() * keys.length)]];
    }

    p.mesh.position.set(
      ox + (Math.random() - 0.5) * 1.4,
      Math.max(0.6, oy + (Math.random() - 0.5) * spreadY),
      oz + (Math.random() - 0.5) * spreadZ
    );
    p.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);

    const outSpeed = (3.4 + Math.random() * 6.8) * impulse;
    p.vx = faceDir * outSpeed + (Math.random() - 0.35) * 2.8 * impulse;
    p.vy = (4.2 + Math.random() * 7.2) * impulse;
    p.vz = (Math.random() - 0.5) * 6.4 * impulse;
    p.rx = (Math.random() - 0.5) * 11;
    p.ry = (Math.random() - 0.5) * 11;
    p.rz = (Math.random() - 0.5) * 11;
    p.bounces = 0;
    p.mesh.visible = true;
    spawned++;
  }
}

// One draw per moving prop. Rows: colour, centre xyz, dimensions xyz.
export function voxelProp(rows, material = voxelMat(0xffffff)) {
  const mesh = new THREE.InstancedMesh(getBoxGeo(1, 1, 1), material, rows.length);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  rows.forEach(([color, x, y, z, w, h, d], i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, tint.setHex(color));
  });
  mesh.receiveShadow = true;
  return mesh;
}

function towerStoneRelief(width, height, splitY, outsideX, outsideZ, material) {
  const face = width / 2;
  const lower = [
    [0xd0d0d0, 0, 0.62, 0, width + 0.44, 0.48, width + 0.44],
    [0xfafafa, 0, 1.02, 0, width + 0.26, 0.24, width + 0.26],
    [0xf0f0f0, 0, splitY - 0.12, 0, width + 0.18, 0.24, width + 0.18],
  ];
  const upper = [[0xd4d4d4, 0, height - 0.48, 0, width + 0.24, 0.24, width + 0.24]];
  for (let y = 1.48, course = 0; y < height - 0.63; y += 0.58, course++) {
    if (Math.abs(y - splitY) < 0.31) continue;
    const rows = y < splitY ? lower : upper;
    const longX = course % 2 === 0 ? 0.42 : 0.64;
    const longZ = course % 2 === 0 ? 0.64 : 0.42;
    const tint = course % 3 === 0 ? 0xbec6d0 : 0xf1f5f9;
    rows.push(
      [tint, outsideX * (face - 0.2), y, outsideZ * face, longX, 0.47, 0.22],
      [tint, outsideX * face, y, outsideZ * (face - 0.18), 0.22, 0.47, longZ],
      [tint, -outsideX * (face - 0.18), y, outsideZ * face, longZ, 0.47, 0.22],
      [tint, outsideX * face, y, -outsideZ * (face - 0.18), 0.22, 0.47, longX],
    );
  }
  for (let i = -2; i <= 2; i++) {
    const along = i * width * 0.19;
    upper.push(
      [0xd6d6d6, along, height - 0.19, outsideZ * (face + 0.1), 0.26, 0.38, 0.4],
      [0xd6d6d6, outsideX * (face + 0.1), height - 0.19, along, 0.4, 0.38, 0.26],
    );
  }
  return [voxelProp(lower, material), voxelProp(upper, material)];
}

function createCastleCommander(colors, faceDir) {
  const unit = new THREE.Group();
  const gold = 0xf3c466, steel = 0xbac5d2, leather = 0x3e302d;
  const hipHeight = 0.9;
  const torso = new THREE.Group();
  torso.position.y = hipHeight;
  unit.add(torso);
  const armor = voxelProp([
    [colors.secondary, 0, 1.36, 0, 0.53, 0.94, 0.93],
    [colors.primary, 0.29, 1.45, 0, 0.09, 0.76, 0.82],
    [gold, 0.349, 1.55, 0, 0.047, 0.32, 0.24],
    [gold, 0.36, 1.58, 0, 0.04, 0.12, 0.41],
    [leather, 0, 0.97, 0, 0.61, 0.15, 0.95],
  ]);
  armor.position.y = -hipHeight;
  torso.add(armor);
  const legs = [-1, 1].map(side => {
    const leg = new THREE.Group();
    leg.position.set(0, hipHeight, side * 0.24);
    leg.add(voxelProp([
      [colors.secondary, 0, -0.37, 0, 0.43, 0.71, 0.36],
      [leather, 0.085, -0.77, 0, 0.64, 0.26, 0.39],
    ]));
    unit.add(leg);
    return leg;
  });
  const head = new THREE.Group();
  head.position.set(0, 2.13 - hipHeight, 0);
  head.add(createMinecraftHead(colors.faceTex, colors.hair, 0.76), voxelProp([
    [gold, 0.02, 0.29, 0, 0.83, 0.18, 0.84],
    [colors.primary, -0.03, 0.44, 0, 0.70, 0.18, 0.72],
    [gold, 0.39, 0.44, 0, 0.13, 0.2, 0.25],
    [colors.accent, 0.465, 0.45, 0, 0.04, 0.115, 0.13],
    [colors.cloth, -0.14, 0.62, 0, 0.54, 0.21, 0.26],
  ]));
  torso.add(head);

  const cape = new THREE.Group();
  cape.position.set(-0.29, 1.76 - hipHeight, 0);
  cape.add(voxelProp([
    [colors.cloth, -0.02, -0.62, 0, 0.13, 1.25, 0.96],
    [gold, -0.025, -1.2, 0, 0.155, 0.13, 0.98],
  ]));
  torso.add(cape);

  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group();
    arm.position.set(0, 1.69 - hipHeight, side * 0.59);
    const parts = [
      [gold, 0, -0.035, 0, 0.51, 0.24, 0.39],
      [colors.primary, 0, -0.32, 0, 0.31, 0.55, 0.28],
      [steel, 0.01, -0.63, 0, 0.30, 0.25, 0.29],
    ];
    if (side === faceDir) parts.push(
      [leather, 0.16, -0.69, 0, 0.135, 0.33, 0.16],
      [gold, 0.16, -0.86, 0, 0.45, 0.12, 0.21],
      [steel, 0.16, -1.28, 0, 0.155, 0.77, 0.14],
      [0xe5f0f3, 0.16, -1.72, 0, 0.09, 0.13, 0.1],
    );
    arm.add(voxelProp(parts));
    torso.add(arm);
    return arm;
  });
  const sword = arms[faceDir === 1 ? 1 : 0];
  const signal = arms[faceDir === 1 ? 0 : 1];
  return { unit, torso, legs, head, cape, sword, signal, mode: null, startedAt: 0 };
}

function poseCastleCommander(commander, faceDir, time, posture, rallying, wind) {
  const { unit, torso, legs, head, cape, sword, signal } = commander;
  const mode = rallying ? 'rally' : posture;
  if (commander.mode !== mode || time < commander.startedAt) {
    commander.mode = mode;
    commander.startedAt = time;
  }
  const age = (time - commander.startedAt) * (faceDir === 1 ? 1 : 0.94);
  const pulse = (phase, riseStart, riseEnd, fallStart, fallEnd) =>
    THREE.MathUtils.smoothstep(phase, riseStart, riseEnd) * (1 - THREE.MathUtils.smoothstep(phase, fallStart, fallEnd));
  const yaw = faceDir === 1 ? -0.33 : Math.PI + 0.33;
  const sway = Math.sin(age * 5);
  let step = 0, jump = 0, squash = 0, kick = 0;
  unit.rotation.y = yaw;
  torso.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  cape.rotation.set(0, 0, -0.17 - Math.abs(wind) * 0.21 + sway * 0.11);

  if (rallying) {
    const beat = age % 2.3;
    const first = pulse(beat, 0.14, 0.42, 0.43, 0.76);
    const second = pulse(beat, 0.82, 1.06, 1.07, 1.37);
    const cheer = Math.max(first, second);
    jump = first * 0.72 + second * 0.54;
    squash = 0.15 * (pulse(beat, 0, 0.13, 0.14, 0.29) + pulse(beat, 0.71, 0.77, 0.83, 0.93)
      + pulse(beat, 1.30, 1.39, 1.45, 1.64));
    kick = 0.56 * (first - second);
    torso.rotation.set(-faceDir * 0.21 * (first - second), 0, 0.2 * cheer);
    head.rotation.z = 0.16 + 0.27 * cheer;
    sword.rotation.set(-faceDir * (0.2 + cheer * 0.56), 0, 1.22 + cheer * 1.65);
    signal.rotation.set(faceDir * (0.36 + cheer * 0.67), 0, 0.91 + cheer * 1.52);
    cape.rotation.z -= 0.43 * cheer;
  } else if (posture === Posture.Attack) {
    const beat = age % 2.15;
    const windup = pulse(beat, 0, 0.53, 0.59, 0.79);
    const thrust = pulse(beat, 0.6, 0.79, 1.02, 1.63);
    step = -0.27 * windup + 0.52 * thrust;
    squash = 0.13 * windup - 0.055 * thrust;
    torso.rotation.set(0, -faceDir * 0.33 * windup, 0.36 * windup - 0.44 * thrust);
    head.rotation.z = -0.15 * windup + 0.2 * thrust;
    sword.rotation.set(-faceDir * (0.23 + 0.45 * windup), 0, 1.16 + 1.69 * windup + 0.69 * thrust);
    signal.rotation.set(faceDir * 0.52, 0, 0.36 + 0.52 * windup - 0.82 * thrust);
    cape.rotation.z -= 0.63 * thrust;
  } else if (posture === Posture.Retreat) {
    const beat = age % 2.45;
    const scurry = pulse(beat, 0, 0.25, 1.25, 2.22);
    const shuffle = Math.sin(beat * 23) * scurry;
    step = -0.55 * scurry;
    jump = Math.abs(shuffle) * 0.12;
    kick = shuffle * 0.45;
    squash = 0.1 * scurry;
    unit.rotation.y += -faceDir * 0.26 * scurry;
    torso.rotation.set(faceDir * shuffle * 0.19, 0, 0.23 * scurry);
    head.rotation.set(0, -faceDir * (0.95 * scurry + 0.29 * shuffle), 0.2 * scurry);
    sword.rotation.set(-faceDir * 0.58, 0, 1.02 + 0.23 * shuffle);
    signal.rotation.set(faceDir * (0.52 + 0.46 * scurry), 0, 1.07 + 0.83 * scurry + 0.45 * shuffle);
    cape.rotation.z += 0.23 * scurry;
  } else {
    const beat = age % 3.15;
    const duck = pulse(beat, 0.09, 0.49, 0.92, 1.36);
    const peek = pulse(beat, 0.92, 1.55, 2.08, 2.82);
    step = -0.22 * duck + 0.19 * peek;
    squash = 0.23 * duck - 0.06 * peek;
    torso.rotation.set(-faceDir * 0.31 * peek, 0, -0.37 * peek + 0.19 * duck);
    head.rotation.set(0, -faceDir * 0.49 * peek, -0.36 * duck + 0.38 * peek);
    sword.rotation.set(-faceDir * (0.35 + 0.39 * duck), 0, 0.98 + 0.49 * duck);
    signal.rotation.set(faceDir * 0.45, 0, 0.75 + 1.32 * peek);
  }

  // Keep the animated steps on the balcony and squash from the feet, not the hips.
  unit.position.set(faceDir * (step - 0.26), jump, 0);
  unit.scale.set(1.19 * (1 + squash * 0.35), 1.19 * (1 - squash), 1.19 * (1 + squash * 0.35));
  legs[0].rotation.z = kick;
  legs[1].rotation.z = -kick;
}

export function createCastle(side) {
  const c = teamColors(side);
  const group = new THREE.Group();
  const structureRoot = new THREE.Group();
  group.add(structureRoot);

  const faceDir = side === 0 ? 1 : -1;

  const w = CASTLE_HALF_WIDTH * 0.2 * 2; // 8.4
  const h = CASTLE_HEIGHT * 0.2; // 15.6
  const d = 11.5;
  const keepH = h * 0.68; // ~10.6

  // Cloned per-castle masonry materials so hit flash only affects the hit castle
  const stoneBrickMat = voxelMat(PALETTE.stoneLight, {
    tex: 'stoneBricks',
    roughness: 0.94,
    unique: true,
  });
  const stoneBrickSingleMat = voxelMat(PALETTE.stoneLight, {
    tex: 'stoneBricks',
    rx: 1,
    ry: 1,
    roughness: 0.94,
    unique: true,
  });
  const cobbleMat = voxelMat(PALETTE.cobble, {
    tex: 'cobblestone',
    rx: 3,
    ry: 2,
    roughness: 0.96,
    unique: true,
  });
  const cobbleSingleMat = voxelMat(PALETTE.cobble, {
    tex: 'cobblestone',
    rx: 1,
    ry: 1,
    roughness: 0.96,
    unique: true,
  });
  const crackedMat = voxelMat(PALETTE.stoneDark, {
    tex: 'crackedStoneBricks',
    rx: 1,
    ry: 1,
    roughness: 0.98,
    unique: true,
  });
  const oakPlankMat = voxelMat(PALETTE.oakPlank, {
    tex: 'oakPlanks',
    rx: 2,
    ry: 2,
    roughness: 0.92,
    unique: true,
  });
  const oakLogMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', rx: 1, ry: 2, roughness: 0.94, unique: true });
  const ironMat = voxelMat(PALETTE.iron, { tex: 'ironBlock', roughness: 0.45, metalness: 0.6, unique: true });
  const roofWoolMat = voxelMat(c.primary, {
    tex: c.woolTex,
    rx: 2,
    ry: 2,
    roughness: 0.95,
    unique: true,
  });
  const bannerMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9, side: 'd', unique: true });
  const topFlagMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9, side: 'd', unique: true });
  const trimMat = voxelMat(c.accent, {
    tex: 'ironBlock',
    roughness: 0.48,
    metalness: 0.32,
    unique: true,
  });
  const windowMat = voxelMat(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.35,
    unique: true,
  });
  const torchOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 });
  const torchInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.98 });

  const flashMats = [stoneBrickMat, stoneBrickSingleMat, cobbleMat, cobbleSingleMat, roofWoolMat];

  // Cobblestone foundation plinth extending below ground (stays anchored)
  const plinth = enableShadow(new THREE.Mesh(getBoxGeo(w + 1.2, 3.0, d + 1.2), cobbleMat));
  plinth.position.y = -1.1;
  group.add(plinth);

  // Modular 3-tier stone-brick keep body so upper tiers visibly break away
  const tierH = keepH / 3;
  const keepLower = enableShadow(new THREE.Mesh(getCastleBrickGeo(w, tierH + 0.04, d * 0.78), stoneBrickMat));
  keepLower.position.y = tierH * 0.5;
  const keepMid = enableShadow(new THREE.Mesh(getCastleBrickGeo(w, tierH + 0.04, d * 0.78, tierH), stoneBrickMat));
  keepMid.position.y = tierH * 1.5;
  const keepUpper = enableShadow(new THREE.Mesh(getCastleBrickGeo(w, tierH + 0.04, d * 0.78, tierH * 2), stoneBrickMat));
  keepUpper.position.y = tierH * 2.5;
  structureRoot.add(keepLower, keepMid, keepUpper);
  // Barred cellar recesses below the balcony, with separate stone and iron batches.
  const cellarStone = [];
  const cellarGrilles = [];
  for (const sideZ of [-1, 1]) {
    const wallZ = d * 0.39 * sideZ;
    cellarStone.push([0xc4c4c4, 0, 0.52 - tierH / 2, wallZ + sideZ * 0.08, w, 0.25, 0.23]);
    for (const x of [-1.36, 1.36]) {
      cellarStone.push(
        [0xe5e5e5, x, -0.34, wallZ + sideZ * 0.17, 0.92, 0.27, 0.36],
        [0xd2d2d2, x, 0.95, wallZ + sideZ * 0.14, 1.04, 0.23, 0.31],
        [0xdadada, x, 1.11, wallZ + sideZ * 0.13, 0.52, 0.16, 0.3],
      );
      cellarGrilles.push(
        [0x20232b, x, 0.3, wallZ + sideZ * 0.08, 0.78, 1.1, 0.18],
        [0x999eaa, x, 0.29, wallZ + sideZ * 0.19, 0.68, 0.11, 0.11],
      );
      for (const offset of [-0.18, 0, 0.18]) {
        cellarGrilles.push([0x8d98a6, x + offset, 0.3, wallZ + sideZ * 0.2, 0.065, 1.0, 0.13]);
      }
    }
  }
  keepLower.add(voxelProp(cellarStone, stoneBrickSingleMat), voxelProp(cellarGrilles));

  // Recessed balcony between the corner towers. Parent it to the breakable tier.
  const timber = 0x673b2b, brass = 0xffbf49, ink = 0x292439;
  const balcony = voxelProp([
    [ink,0,0,0, 3.4,2.85,0.25], [timber,0,-1.27,0.8, 3.85,0.35,2.1],
    ...[-1,1].flatMap(s => [
      [timber,s*1.64,0,1.43, 0.24,2.65,0.24], [brass,s*1.64,0.92,1.43, 0.34,0.27,0.34],
      [0xffc261,s*1.04,0.26,0.14, 0.65,1.55,0.12], [timber,s*1.04,0.33,0.22, 0.68,0.14,0.1],
      [0x93502f,s*1.22,-0.88,1.5, 0.7,0.47,0.65], [0x538640,s*1.22,-0.52,1.5, 0.82,0.34,0.72],
      [0xff829b,s*1.19,-0.27,1.5, 0.34,0.27,0.32],
    ]),
  ]);
  balcony.add(voxelProp([
    [0xffffff,0,1.42,0.7, 3.9,0.34,1.85],
    [0xd4d4d4,0,1.23,1.52, 3.94,0.15,0.26],
  ], roofWoolMat));
  balcony.position.z = d * 0.39;
  keepMid.add(balcony);
  const fur = side === 0 ? 0xffaa49 : 0xfff0d6;
  const cat = voxelProp([
    [fur,0,0.39,0, 0.76,0.76,0.64], [0xfff6de,0,0.34,0.32, 0.45,0.62,0.08],
    [fur,0,1,0, 1.05,0.75,0.8], [c.cloth,0,0.62,0, 0.83,0.17,0.79],
    [0xee7977,0,0.93,0.42, 0.16,0.11,0.12],
    ...[-1,1].flatMap(s => [[ink,s*0.26,1.09,0.41, 0.13,0.19,0.08],
      [side ? ink : fur,s*0.37,1.46,0, 0.3,0.29,0.45], [0xfff6de,s*0.26,0.1,0.38, 0.24,0.2,0.25]]),
  ]);
  cat.position.set(0,-1.09,1.31);
  balcony.add(cat);
  for (const s of [-1,1]) {
    const standard = new THREE.Mesh(getBoxGeo(3.25,2.45,0.16), bannerMat);
    standard.position.set(0,0,s*(d*0.39+0.12));
    keepUpper.add(standard);
  }

  // Jagged cobblestone ruin core revealed as upper tiers break off
  const ruinCore = new THREE.Group();
  const ruinChunks = [
    [-faceDir * 1.4, 2.2, -1.8, 3.4, 4.4, 3.2, crackedMat],
    [faceDir * 0.8, 1.5, 1.6, 3.2, 3.0, 3.4, cobbleSingleMat],
    [-faceDir * 0.4, 1.9, 0.2, 4.2, 3.8, 2.8, crackedMat],
    [faceDir * 2.1, 1.1, -2.1, 2.2, 2.2, 2.4, cobbleSingleMat],
    [-faceDir * 2.2, 2.6, 2.1, 2.6, 5.2, 2.5, cobbleSingleMat],
  ];
  ruinChunks.forEach(([rx, ry, rz, rw, rh, rd, mat]) => {
    const m = enableShadow(new THREE.Mesh(getBoxGeo(rw, rh, rd), mat));
    m.position.set(rx, ry, rz);
    ruinCore.add(m);
  });
  ruinCore.visible = false;
  group.add(ruinCore);

  // Cobblestone horizontal trim belt
  const belt = enableShadow(new THREE.Mesh(getBoxGeo(w + 0.45, 0.7, d * 0.78 + 0.45), cobbleMat));
  belt.position.y = h * 0.48;
  structureRoot.add(belt);

  // Voxel stepped cobblestone gatehouse arch + oak-plank double door
  const gateL = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 3.8, 0.75), cobbleSingleMat));
  gateL.position.set(faceDir * (w * 0.5 + 0.15), 1.9, -1.5);
  const gateR = gateL.clone();
  gateR.position.z = 1.5;
  structureRoot.add(gateL, gateR);

  const gateArchTop = new THREE.Group();
  const gateTop = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.85, 3.8), cobbleSingleMat));
  gateTop.position.set(faceDir * (w * 0.5 + 0.15), 4.05, 0);
  const gateStep = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 0.6, 2.5), stoneBrickSingleMat));
  gateStep.position.set(faceDir * (w * 0.5 + 0.15), 4.7, 0);
  gateArchTop.add(gateTop, gateStep);
  structureRoot.add(gateArchTop);

  const gateDoor = enableShadow(new THREE.Mesh(getBoxGeo(0.45, 3.55, 2.35), oakPlankMat));
  gateDoor.position.set(faceDir * (w * 0.5 + 0.2), 1.78, 0);
  structureRoot.add(gateDoor);

  // Layered gate hardware leaves the passage clear when the gate is breached.
  const gateFittings = voxelProp([
    [0xfafafa, faceDir * 0.23, 1.53, 0, 0.11, 0.18, 2.2],
    [0xd4d4d4, faceDir * 0.23, -1.5, 0, 0.11, 0.2, 2.2],
    ...[-1, 1].flatMap(s => [
      [0xa3a3a3, faceDir * 0.24, 0, s * 1.04, 0.13, 2.96, 0.16],
      [0xfafafa, faceDir * 0.255, 0.66, s * 0.59, 0.12, 0.15, 0.79],
      [0xfafafa, faceDir * 0.255, -0.68, s * 0.59, 0.12, 0.15, 0.79],
      [0xffffff, faceDir * 0.3, 0, s * 0.21, 0.15, 0.32, 0.12],
    ]),
  ], trimMat);
  gateDoor.add(gateFittings);
  gateDoor.add(voxelProp([-1, 1].flatMap(s => [
    ...[0.19, 0.49, 0.79].map(z => [0x554637, faceDir * 0.228, 0, s * z, 0.025, 3.04, 0.037]),
    ...[0.66, -0.68].flatMap(y => [0.32, 0.62, 0.91].map(z => [
      0xd6bf91, faceDir * 0.33, y, s * z, 0.11, 0.12, 0.12,
    ])),
  ])));

  const gateCrestX = faceDir * (w * 0.5 + 0.75);
  const archTrim = voxelProp([
    [0x9ca3af, gateCrestX, 4.24, 0, 0.2, 0.28, 3.76],
    [0xfafafa, gateCrestX, 4.6, 0, 0.2, 0.16, 2.55],
    [0xcbd5e1, gateCrestX, 4.53, 0, 0.24, 1.16, 1.16],
    ...[-1, 1].map(s => [0xfafafa, gateCrestX, 4.23, s * 1.57, 0.3, 0.4, 0.34]),
  ], trimMat);
  const gateCrest = new THREE.Mesh(getPlaneGeo(0.94, 0.94), bannerMat);
  gateCrest.position.set(gateCrestX + faceDir * 0.13, 4.53, 0);
  gateCrest.rotation.y = faceDir * Math.PI / 2;
  gateArchTop.add(archTrim, gateCrest);

  // The battered gate reveals a dark passage and individual splintered planks.
  const gateBreach = new THREE.Group();
  const passageMat = voxelMat(0x16120e, { roughness: 1 });
  const passage = new THREE.Mesh(getBoxGeo(0.13, 3.35, 2.32), passageMat);
  passage.position.set(faceDir * (w * 0.5 + 0.14), 1.69, 0);
  gateBreach.add(passage);
  const wreckage = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const plank = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 2.4 - i * 0.22, 0.38), oakPlankMat));
    plank.position.set(faceDir * (w * 0.5 + 0.48 + i * 0.12), 0.8 + (i % 2) * 0.25, -0.85 + i * 0.43);
    plank.rotation.set((i - 2) * 0.27, 0.3 * Math.sin(i), faceDir * (0.38 + i * 0.14));
    wreckage.add(plank);
  }
  gateBreach.add(wreckage);
  gateBreach.visible = false;
  structureRoot.add(gateBreach);

  const breachFlames = [];
  const ruinFireOuter = new THREE.MeshBasicMaterial({ color: 0xef6c12 });
  const ruinFireCore = new THREE.MeshBasicMaterial({ color: 0xffde69 });
  const fireGeo = getBoxGeo(0.62, 1.1, 0.62);
  for (let i = 0; i < 4; i++) {
    const flame = new THREE.Group();
    flame.position.set(faceDir * (w * 0.5 + 0.75 + (i % 2) * 0.5), 0.5 + (i % 2) * 0.25, -1.7 + i * 1.1);
    const outer = new THREE.Mesh(fireGeo, ruinFireOuter);
    const core = new THREE.Mesh(fireGeo, ruinFireCore);
    core.scale.set(0.55, 0.7, 0.55);
    core.position.y = -0.23;
    flame.add(outer, core);
    flame.visible = false;
    group.add(flame);
    breachFlames.push(flame);
  }

  // Iron bar portcullis grid (purely cubic bars)
  const portcullisGroup = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(getBoxGeo(0.14, 3.2, 0.12), ironMat);
    bar.position.set(faceDir * (w * 0.5 + 0.5), 1.85, i * 0.44);
    portcullisGroup.add(bar);
  }
  const crossBar = new THREE.Mesh(getBoxGeo(0.14, 0.14, 2.2), ironMat);
  crossBar.position.set(faceDir * (w * 0.5 + 0.5), 2.5, 0);
  portcullisGroup.add(crossBar);
  structureRoot.add(portcullisGroup);

  // Individual crenellation merlons so they snap off progressively
  const battlementGroup = new THREE.Group();
  const frontCrenels = [];
  const backCrenels = [];
  const crenelCount = 5;
  for (let i = 0; i < crenelCount; i++) {
    const cz = -d * 0.34 + (i / (crenelCount - 1)) * d * 0.68;
    const frontCrenel = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 1.15, 1.05), stoneBrickSingleMat));
    frontCrenel.position.set(faceDir * (w * 0.45), keepH + 0.58, cz);
    battlementGroup.add(frontCrenel);
    frontCrenels.push(frontCrenel);

    const backCrenel = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 1.15, 1.05), stoneBrickSingleMat));
    backCrenel.position.set(-faceDir * (w * 0.45), keepH + 0.58, cz);
    battlementGroup.add(backCrenel);
    backCrenels.push(backCrenel);
  }
  structureRoot.add(battlementGroup);

  // A raised command balcony projects from the arena-facing parapet.
  const commandDeck = new THREE.Group();
  commandDeck.position.set(faceDir * (w / 2 + 0.66), keepH + 1.44, 0.15);
  battlementGroup.add(commandDeck);
  const commandFloor = enableShadow(new THREE.Mesh(getBoxGeo(2.85, 0.28, 3.0), stoneBrickSingleMat));
  commandFloor.position.y = -0.14;
  commandDeck.add(commandFloor, voxelProp([
    [0x9ca3af, faceDir * 1.31, 0.31, 0, 0.17, 0.54, 2.82],
    [0xfafafa, faceDir * 1.37, 0.62, 0, 0.2, 0.1, 2.88],
    ...[-1, 1].flatMap(z => [
      [0xcbd5e1, 0, 0.37, z * 1.38, 2.67, 0.17, 0.14],
      [0x94a3b8, faceDir * 1.21, 0.37, z * 1.38, 0.25, 0.73, 0.25],
      [0x71717a, -faceDir * 0.98, -0.91, z * 1.06, 0.98, 1.52, 0.27],
      [0x9ca3af, -faceDir * 0.44, -0.49, z * 1.06, 0.55, 0.53, 0.27],
    ]),
  ], trimMat), voxelProp([-1, 1].map(z => [
    0xffffff, faceDir * 1.21, 0.78, z * 1.38, 0.24, 0.2, 0.24,
  ]), windowMat));
  // Covered passage from the keep onto the command balcony.
  commandDeck.add(voxelProp([
    [0x9ca3af, -faceDir * 2.08, -0.14, 0, 2.2, 0.28, 2.9],
    [0x9ca3af, -faceDir * 2.08, 2.15, -1.28, 2.2, 4.3, 0.34],
    [0x9ca3af, -faceDir * 2.08, 2.15, 1.28, 2.2, 4.3, 0.34],
    [0xcbd5e1, -faceDir * 2.08, 4.3, 0, 2.38, 0.35, 2.96],
  ], stoneBrickSingleMat), voxelProp([
    [0x16120e, -faceDir * 3.12, 2.15, 0, 0.16, 4.3, 2.24],
  ], passageMat));
  const deckStandard = new THREE.Mesh(getPlaneGeo(0.92, 0.92), bannerMat);
  deckStandard.position.set(faceDir * 1.5, 0.22, 0);
  deckStandard.rotation.y = faceDir * Math.PI / 2;
  commandDeck.add(deckStandard);
  const commander = createCastleCommander(c, faceDir);
  commandDeck.add(commander.unit);
  poseCastleCommander(commander, faceDir, 0, Posture.Guard, false, 0);

  // Glowing voxel torches on front battlements & flanking gate
  const braziers = [];
  [
    [faceDir * (w * 0.46), keepH + 1.15, -1.9, 1.25],
    [faceDir * (w * 0.46), keepH + 1.15, 1.9, 1.25],
    [faceDir * (w * 0.5 + 0.48), 2.8, -1.95, 0.85],
    [faceDir * (w * 0.5 + 0.48), 2.8, 1.95, 0.85],
  ].forEach(([tx, ty, tz, sc]) => {
    const t = createVoxelTorch(sc, torchOuterMat, torchInnerMat);
    t.torchGroup.position.set(tx, ty, tz);
    structureRoot.add(t.torchGroup);
    braziers.push({ group: t.torchGroup, outerFlame: t.outerFlame, innerFlame: t.innerFlame });
  });

  // 4 Modular Square Minecraft Corner Watchtowers (lower stub, upper shaft, collar, wool roof)
  const towers = [];
  const towerPositions = [
    [faceDir * (w * 0.42), -d * 0.4],
    [faceDir * (w * 0.42), d * 0.4],
    [-faceDir * (w * 0.42), -d * 0.42],
    [-faceDir * (w * 0.42), d * 0.42],
  ];
  towerPositions.forEach(([tx, tz], idx) => {
    const isRear = idx >= 2;
    const th = isRear ? h * 0.92 : h * 0.8;
    const tw = isRear ? 2.7 : 2.3;
    const splitH = th * 0.52;

    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);

    const lowerShaft = enableShadow(new THREE.Mesh(getCastleBrickGeo(tw, splitH, tw), stoneBrickMat));
    lowerShaft.position.y = splitH * 0.5;
    const [lowerDetail, upperDetail] = towerStoneRelief(
      tw, th, splitH, Math.sign(tx), Math.sign(tz), stoneBrickSingleMat,
    );
    tGroup.add(lowerShaft, lowerDetail);

    const upperGroup = new THREE.Group();
    const upperH = th - splitH;
    const upperShaft = enableShadow(new THREE.Mesh(getCastleBrickGeo(tw, upperH + 0.04, tw, splitH), stoneBrickMat));
    upperShaft.position.y = splitH + upperH * 0.5;
    const win = new THREE.Mesh(getBoxGeo(0.24, 1.0, 0.65), windowMat);
    win.position.set(faceDir * (tw * 0.5 + 0.02), th * 0.65, 0);
    upperGroup.add(upperShaft, upperDetail, win);
    const slit = voxelProp([
      [ink,0,0,0, 1.22,2.44,0.17], [ink,0,1.2,0, 0.82,0.36,0.17],
      [timber,0,0,0.18, 0.13,2.1,0.1], [timber,0,0.32,0.18, 0.9,0.15,0.1],
      [ink,0,1.31,0, 0.76,0.33,0.18], [brass,0,1.34,0.13, 0.42,0.29,0.16],
      [0x646274,0,-1.31,0, 1.72,0.28,0.6],
      [0x858599,0,-1.48,0.13, 1.38,0.12,0.55],
    ]);
    const slitLight = new THREE.Mesh(getBoxGeo(0.78, 2, 0.12), windowMat);
    slitLight.position.z = 0.1;
    slit.add(slitLight, voxelProp([
      [0xb3b3b3,0,-1.9,0, tw+0.12,0.5,0.18],
      [0xfafafa,0,-2.2,0, tw+0.14,0.13,0.21],
    ], trimMat));
    slit.position.set(0,th*0.79,Math.sign(tz)*tw/2);
    slit.rotation.y = tz < 0 ? Math.PI : 0;
    upperGroup.add(slit);
    tGroup.add(upperGroup);

    const collarGroup = new THREE.Group();
    const collar = enableShadow(new THREE.Mesh(getBoxGeo(tw + 0.55, 0.75, tw + 0.55), cobbleSingleMat));
    collar.position.y = th + 0.2;
    collarGroup.add(collar);

    const mOff = (tw + 0.55) * 0.5 - 0.35;
    [
      [-mOff, -mOff],
      [-mOff, mOff],
      [mOff, -mOff],
      [mOff, mOff],
    ].forEach(([mx, mz]) => {
      const m = enableShadow(new THREE.Mesh(getBoxGeo(0.7, 0.75, 0.7), stoneBrickSingleMat));
      m.position.set(mx, th + 0.92, mz);
      collarGroup.add(m);
    });
    tGroup.add(collarGroup);

    const roofGroup = new THREE.Group();
    for (let step = 0; step < 3; step++) {
      const rw = tw + 0.4 - step * 0.75;
      const tier = enableShadow(new THREE.Mesh(getBoxGeo(rw, 0.95, rw), roofWoolMat));
      tier.position.y = th + 1.0 + step * 0.95;
      roofGroup.add(tier);
    }
    const finial = new THREE.Mesh(getBoxGeo(0.55, 0.55, 0.55), trimMat);
    finial.position.y = th + 3.8;
    roofGroup.add(finial);
    tGroup.add(roofGroup);

    structureRoot.add(tGroup);
    towers.push({ group: tGroup, lowerShaft, upperGroup, collarGroup, roofGroup, tx, tz, th });
  });

  // Modular central voxel citadel keep + stepped wool roof + flagpole
  const citadel = new THREE.Group();
  const citadelBody = enableShadow(new THREE.Mesh(getCastleBrickGeo(3.8, 4.6, 4.0), stoneBrickMat));
  citadelBody.position.set(-faceDir * 0.8, keepH + 2.2, 0);
  citadel.add(citadelBody);

  const citadelRoof = new THREE.Group();
  for (let step = 0; step < 4; step++) {
    const cw = 4.3 - step * 0.9;
    const tier = enableShadow(new THREE.Mesh(getBoxGeo(cw, 0.95, cw), roofWoolMat));
    tier.position.set(-faceDir * 0.8, keepH + 4.95 + step * 0.95, 0);
    citadelRoof.add(tier);
  }
  citadel.add(citadelRoof);
  structureRoot.add(citadel);

  const flagpoleGroup = new THREE.Group();
  const pole = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 5.4, 0.24), oakLogMat));
  pole.position.set(-faceDir * 0.8, keepH + 10.6, 0);
  flagpoleGroup.add(pole);

  const bannerGeo = new THREE.BoxGeometry(3.8, 1.6, 0.14, 4, 1, 1);
  bannerGeo.translate(1.9 * faceDir, 0, 0);
  const banner = new THREE.Mesh(bannerGeo, topFlagMat);
  banner.position.set(-faceDir * 0.8, keepH + 12.1, 0);
  banner.castShadow = true;
  flagpoleGroup.add(banner);
  structureRoot.add(flagpoleGroup);

  // Hanging Minecraft wool banners on front parapet
  const frontFlags = [];
  const frontFlagGroups = [];
  [-2.9, 2.9].forEach((fz) => {
    const fg = new THREE.Group();
    const fPole = new THREE.Mesh(getBoxGeo(0.14, 2.8, 0.14), oakLogMat);
    fPole.position.set(faceDir * (w * 0.45), keepH + 2.0, fz);
    const fCloth = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 1.9, 0.95), bannerMat));
    fCloth.position.set(faceDir * (w * 0.45 + 0.14), keepH + 2.15, fz);
    fg.add(fPole, fCloth);
    structureRoot.add(fg);
    frontFlags.push(fCloth);
    frontFlagGroups.push(fg);
  });

  // Progressive cracked stone-brick damage patches
  const damageGroup = new THREE.Group();
  const scorchData = [
    [faceDir * (w * 0.5 + 0.06), h * 0.35, -1.8, 1.5, 1.6],
    [faceDir * (w * 0.5 + 0.06), h * 0.48, 2.1, 1.8, 1.4],
    [faceDir * (w * 0.5 + 0.06), h * 0.2, 0.7, 1.5, 1.3],
    [0, h * 0.38, d * 0.39 + 0.06, 2.0, 1.7],
    [faceDir * (w * 0.5 + 0.06), h * 0.15, -2.4, 1.4, 1.4],
  ];
  const scorches = scorchData.map(([rx, ry, rz, sw, sh]) => {
    const isSide = rz > d * 0.35;
    const m = new THREE.Mesh(getBoxGeo(isSide ? sw : 0.28, sh, isSide ? 0.28 : sw), crackedMat);
    m.position.set(rx, ry, rz);
    m.visible = false;
    damageGroup.add(m);
    return m;
  });
  structureRoot.add(damageGroup);

  // Growing pile of Minecraft cobblestone / stone-brick / wool rubble around castle base
  const rubblePile = new THREE.Group();
  const rubbleBlocks = [];
  for (let i = 0; i < 18; i++) {
    const sz = 0.65 + (i % 4) * 0.26;
    const mat =
      i % 5 === 0
        ? roofWoolMat
        : i % 3 === 0
          ? crackedMat
          : i % 2 === 0
            ? cobbleSingleMat
            : stoneBrickSingleMat;
    const r = enableShadow(new THREE.Mesh(getBoxGeo(sz, sz * 0.82, sz), mat));
    const ring = i < 9 ? 0 : 1;
    const rx = faceDir * (w * 0.48 + ring * 1.15 + ((i * 37) % 10) * 0.14);
    const rz = -4.2 + ((i * 1.37) % 8.4);
    const ry = sz * 0.4 + (ring === 0 && i % 3 === 0 ? 0.45 : 0);
    r.position.set(rx, ry, rz);
    r.rotation.set(i * 0.22, i * 0.75, i * 0.19);
    r.visible = false;
    rubblePile.add(r);
    rubbleBlocks.push(r);
  }
  group.add(rubblePile);

  // Pooled Minecraft voxel debris fragments for impact bursts & structural crumbling
  const debrisMats = {
    stone: stoneBrickSingleMat,
    cobble: cobbleSingleMat,
    cracked: crackedMat,
    oak: oakPlankMat,
    wool: roofWoolMat,
  };
  const debrisUnitGeo = getBoxGeo(1, 1, 1);
  const debrisPool = [];
  for (let i = 0; i < 80; i++) {
    const mesh = enableShadow(new THREE.Mesh(debrisUnitGeo, cobbleSingleMat), true, false);
    mesh.visible = false;
    group.add(mesh);
    debrisPool.push({
      mesh,
      active: false,
      age: 0,
      maxLife: 1.5,
      size: 0.5,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      bounces: 0,
    });
  }

  // Rising voxel smoke cubes for heavily damaged / collapsed ruin
  const ruinSmoke = [];
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x3f3f46, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 10; i++) {
    const sm = new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), smokeMat);
    sm.visible = false;
    group.add(sm);
    ruinSmoke.push({
      mesh: sm,
      phase: (i / 10) * Math.PI * 2,
      ox: (Math.random() - 0.5) * (w * 0.7),
      oz: (Math.random() - 0.5) * (d * 0.55),
    });
  }

  return {
    group,
    structureRoot,
    cat,
    side,
    faceDir,
    w,
    h,
    d,
    keepH,
    dims: { w, d, h, keepH, faceDir },
    themeMaterials: {
      stone: [stoneBrickMat, stoneBrickSingleMat],
      darkStone: [cobbleMat, cobbleSingleMat, crackedMat],
      roof: roofWoolMat,
      trim: trimMat,
      wood: [oakPlankMat, oakLogMat],
      iron: ironMat,
      windowGlow: windowMat,
      torchGlow: torchOuterMat,
      torchCore: torchInnerMat,
    },
    banner,
    bannerMat,
    topFlagMat,
    roofWoolMat,
    trimMat,
    bannerGeo,
    bannerBasePos: Float32Array.from(bannerGeo.attributes.position.array),
    frontFlags,
    frontFlagGroups,
    braziers,
    towers,
    battlementGroup,
    commandDeck,
    commander,
    frontCrenels,
    backCrenels,
    citadel,
    citadelBody,
    citadelRoof,
    flagpoleGroup,
    keep: keepLower,
    keepLower,
    keepMid,
    keepUpper,
    belt,
    gateArchTop,
    gateDoor,
    gateBreach,
    breachFlames,
    portcullisGroup,
    ruinCore,
    scorches,
    rubblePile,
    rubbleBlocks,
    debrisPool,
    debrisMats,
    ruinSmoke,
    flashMats,
    windowMat,
    lastHp: CASTLE_MAX_HP,
    prevHp: CASTLE_MAX_HP,
    hitFlash: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    collapseProgress: 0,
    stageTriggered: CASTLE_STAGE_THRESHOLDS.map(() => false),
    _hideDefaultRoofs: false,
    _hideDefaultCitadel: false,
    _hideCornerTowers: false,
    _hideCrenels: false,
    citadelVisibleByStage: true,
    citadelBodyVisibleByStage: true,
    citadelRoofVisibleByStage: true,
    setCastleStructureConfig(cfg = {}) {
      const c = cfg && typeof cfg === 'object' ? cfg : {};
      const hideRoofs = !!c.hideDefaultRoofs;
      const hideCitadel = !!c.hideDefaultCitadel;
      const hideTowers = c.hideCornerTowers || false; // false | 'all' | 'front' | 'rear'
      const hideCrenels = !!c.hideCrenels;
      const ts = c.towerScale;
      const sx = typeof ts === 'number' ? ts : (ts?.x ?? 1);
      const sy = typeof ts === 'number' ? ts : (ts?.y ?? 1);
      const sz = typeof ts === 'number' ? ts : (ts?.z ?? 1);

      this._hideDefaultRoofs = hideRoofs;
      this._hideDefaultCitadel = hideCitadel;
      this._hideCornerTowers = hideTowers;
      this._hideCrenels = hideCrenels;

      for (let i = 0; i < this.towers.length; i++) {
        const t = this.towers[i];
        if (!t) continue;
        const isFront = i === 0 || i === 1;
        const isRear = i === 2 || i === 3;
        const hiddenByCfg =
          hideTowers === 'all' ||
          (hideTowers === 'front' && isFront) ||
          (hideTowers === 'rear' && isRear);
        if (t.group) {
          t.group.visible = !hiddenByCfg;
          t.group.scale.set(sx, sy, sz);
        }
        const stageVis = t.roofVisibleByStage ?? true;
        if (t.roofGroup) t.roofGroup.visible = !hideRoofs && stageVis;
        if (t.roof) t.roof.visible = !hideRoofs && stageVis;
      }

      for (const cr of this.frontCrenels) {
        if (cr) cr.visible = !hideCrenels && (cr.userData.stageVisible ?? true);
      }
      for (const cr of this.backCrenels) {
        if (cr) cr.visible = !hideCrenels && (cr.userData.stageVisible ?? true);
      }

      const citVis = !hideCitadel && (this.citadelVisibleByStage ?? true);
      if (this.citadel) this.citadel.visible = citVis;
      if (this.citadelBody) this.citadelBody.visible = citVis && (this.citadelBodyVisibleByStage ?? true);
      if (this.citadelRoof) this.citadelRoof.visible = citVis && (this.citadelRoofVisibleByStage ?? true);
    },
    setDefaultRoofVisibility(showRoofs = true, showCitadel = true) {
      this.setCastleStructureConfig({
        hideDefaultRoofs: !showRoofs,
        hideDefaultCitadel: !showCitadel,
        hideCornerTowers: this._hideCornerTowers,
        hideCrenels: this._hideCrenels,
      });
    },
  };
}

export function updateCastle(castleObj, hp, time, wind = 0, dt = 0.016, maxHp = CASTLE_MAX_HP, newRound = false,
  { posture = Posture.Guard, rallying = false, battleTime = time } = {}) {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const {
    structureRoot,
    bannerGeo,
    bannerBasePos,
    faceDir,
    w,
    h,
    keepH,
    towers,
    frontCrenels,
    backCrenels,
    frontFlagGroups,
    braziers,
    citadel,
    citadelBody,
    citadelRoof,
    flagpoleGroup,
    keepLower,
    keepMid,
    keepUpper,
    belt,
    gateArchTop,
    gateDoor,
    gateBreach,
    breachFlames,
    portcullisGroup,
    ruinCore,
    scorches,
    rubbleBlocks,
    debrisPool,
    ruinSmoke,
    flashMats,
    stageTriggered,
  } = castleObj;

  // --- Clean Round Reset when HP increases (e.g. new round starts) ---
  if (newRound || hp > castleObj.prevHp + 0.5) {
    if (newRound) castleObj.prevHp = hp;
    castleObj.collapseProgress = 0;
    castleObj.hitFlash = 0;
    castleObj.shakeTimer = 0;
    castleObj.shakeIntensity = 0;
    structureRoot.position.set(0, 0, 0);
    structureRoot.rotation.set(0, 0, 0);
    citadel.position.set(0, 0, 0);
    citadel.rotation.set(0, 0, 0);
    castleObj.battlementGroup.position.set(0, 0, 0);
    castleObj.battlementGroup.rotation.set(0, 0, 0);

    keepLower.visible = true;
    keepMid.visible = true;
    keepUpper.visible = true;
    belt.visible = true;
    gateArchTop.visible = true;
    gateDoor.visible = true;
    portcullisGroup.visible = true;
    citadelBody.visible = !castleObj._hideDefaultCitadel;
    citadelRoof.visible = !castleObj._hideDefaultCitadel;
    if (citadel) citadel.visible = !castleObj._hideDefaultCitadel;
    castleObj.citadelVisibleByStage = true;
    castleObj.citadelBodyVisibleByStage = true;
    castleObj.citadelRoofVisibleByStage = true;
    flagpoleGroup.visible = true;
    ruinCore.visible = false;

    frontCrenels.forEach((c) => {
      c.userData.stageVisible = true;
      c.visible = !castleObj._hideCrenels;
    });
    backCrenels.forEach((c) => {
      c.userData.stageVisible = true;
      c.visible = !castleObj._hideCrenels;
    });
    frontFlagGroups.forEach((fg) => {
      fg.visible = true;
    });
    braziers.forEach((b) => {
      b.group.visible = true;
    });
    towers.forEach((t) => {
      t.group.rotation.set(0, 0, 0);
      t.group.position.y = 0;
      t.lowerShaft.visible = true;
      t.upperGroup.visible = true;
      t.collarGroup.visible = true;
      t.roofVisibleByStage = true;
      t.roofGroup.visible = !castleObj._hideDefaultRoofs;
      if (t.roof) t.roof.visible = !castleObj._hideDefaultRoofs;
    });
    for (let i = 0; i < stageTriggered.length; i++) {
      stageTriggered[i] = ratio <= CASTLE_STAGE_THRESHOLDS[i];
    }
    for (let i = 0; i < debrisPool.length; i++) {
      debrisPool[i].active = false;
      debrisPool[i].mesh.visible = false;
    }
    for (let i = 0; i < ruinSmoke.length; i++) {
      ruinSmoke[i].mesh.visible = false;
    }
    for (let i = 0; i < flashMats.length; i++) {
      flashMats[i].emissive.setHex(0x000000);
      flashMats[i].emissiveIntensity = 0;
    }
  }

  // --- Hit Detection: Shake, Flash & Impact Debris Burst ---
  const damageTaken = castleObj.prevHp - hp;
  if (damageTaken > 0.25) {
    castleObj.hitFlash = Math.min(0.32, 0.16 + damageTaken * 0.012);
    castleObj.shakeTimer = Math.min(0.36, 0.16 + damageTaken * 0.01);
    castleObj.shakeIntensity = Math.min(0.55, 0.14 + damageTaken * 0.018);

    // Burst voxel masonry fragments from castle front face
    const hitCount = Math.min(18, Math.max(4, Math.round(damageTaken * 0.65)));
    const hitImpulse = 0.85 + Math.min(0.8, damageTaken * 0.025);
    const burstY = 2.5 + Math.random() * Math.max(2.5, keepH * Math.max(0.3, ratio));
    spawnCastleDebris(
      castleObj,
      hitCount,
      faceDir * (w * 0.52),
      burstY,
      (Math.random() - 0.5) * 4.2,
      2.6,
      3.4,
      hitImpulse,
      ['stone', 'cobble', 'cracked', 'oak']
    );
  }
  castleObj.prevHp = hp;
  castleObj.lastHp = hp;

  // --- Progressive Structural Crumbling Stages (85%, 70%, 55%, 40%, 25%, 10%, 0%) ---
  // Stage 0 (< 85%): outer front merlons & top torch snap off
  if (ratio <= 0.85 && !stageTriggered[0]) {
    stageTriggered[0] = true;
    spawnCastleDebris(castleObj, 10, faceDir * (w * 0.45), keepH + 0.8, 0, 1.4, 7.2, 1.05, [
      'stone',
      'cobble',
      'cracked',
    ]);
  }
  // Stage 1 (< 70%): front corner tower wool roofs & center merlon break away
  if (ratio <= 0.7 && !stageTriggered[1]) {
    stageTriggered[1] = true;
    spawnCastleDebris(castleObj, 14, faceDir * (w * 0.42), towers[0].th + 2.0, -3.8, 2.2, 2.6, 1.25, [
      'wool',
      'wool',
      'stone',
      'cobble',
    ]);
    spawnCastleDebris(castleObj, 14, faceDir * (w * 0.42), towers[1].th + 2.0, 3.8, 2.2, 2.6, 1.25, [
      'wool',
      'wool',
      'stone',
      'cobble',
    ]);
  }
  // Stage 2 (< 55%): gatehouse lintel, portcullis, front banners & remaining front merlons crumble
  if (ratio <= 0.55 && !stageTriggered[2]) {
    stageTriggered[2] = true;
    spawnCastleDebris(castleObj, 16, faceDir * (w * 0.5), 4.4, 0, 3.2, 4.2, 1.2, [
      'cobble',
      'stone',
      'oak',
      'wool',
    ]);
  }
  // Stage 3 (< 40%): keep upper tier, front tower upper shafts & rear tower roofs collapse
  if (ratio <= 0.4 && !stageTriggered[3]) {
    stageTriggered[3] = true;
    spawnCastleDebris(castleObj, 22, faceDir * (w * 0.25), keepH * 0.88, 0, 3.4, 7.5, 1.35, [
      'stone',
      'cobble',
      'cracked',
      'wool',
    ]);
  }
  // Stage 4 (< 25%): central citadel roof, flagpole, gate door & rear merlons collapse
  if (ratio <= 0.25 && !stageTriggered[4]) {
    stageTriggered[4] = true;
    spawnCastleDebris(castleObj, 24, -faceDir * 0.6, keepH + 4.5, 0, 3.6, 5.5, 1.45, [
      'wool',
      'wool',
      'oak',
      'stone',
      'cracked',
    ]);
  }
  // Stage 5 (< 10%): citadel body, keep mid tier & rear tower upper shafts break away
  if (ratio <= 0.1 && !stageTriggered[5]) {
    stageTriggered[5] = true;
    spawnCastleDebris(castleObj, 26, 0, keepH * 0.65, 0, 3.8, 8.0, 1.5, [
      'stone',
      'cobble',
      'cracked',
    ]);
  }
  // Stage 6 (<= 0%): full collapse wave!
  if (hp <= 0 && !stageTriggered[6]) {
    stageTriggered[6] = true;
    castleObj.shakeTimer = 0.65;
    castleObj.shakeIntensity = 0.65;
    spawnCastleDebris(castleObj, 36, faceDir * 0.8, 4.5, 0, 4.8, 9.0, 1.75, [
      'stone',
      'cobble',
      'cracked',
      'oak',
      'wool',
    ]);
  }

  // Apply deterministic structural visibility for current HP ratio
  frontCrenels[0].userData.stageVisible = ratio > 0.85;
  frontCrenels[4].userData.stageVisible = ratio > 0.85;
  frontCrenels[0].visible = !castleObj._hideCrenels && ratio > 0.85;
  frontCrenels[4].visible = !castleObj._hideCrenels && ratio > 0.85;
  braziers[0].group.visible = ratio > 0.85;

  frontCrenels[2].userData.stageVisible = ratio > 0.7;
  frontCrenels[2].visible = !castleObj._hideCrenels && ratio > 0.7;
  towers[0].roofVisibleByStage = ratio > 0.7;
  towers[1].roofVisibleByStage = ratio > 0.7;
  towers[0].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[0].roofVisibleByStage;
  towers[1].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[1].roofVisibleByStage;
  if (towers[0].roof) towers[0].roof.visible = towers[0].roofGroup.visible;
  if (towers[1].roof) towers[1].roof.visible = towers[1].roofGroup.visible;

  frontCrenels[1].userData.stageVisible = ratio > 0.55;
  frontCrenels[3].userData.stageVisible = ratio > 0.55;
  frontCrenels[1].visible = !castleObj._hideCrenels && ratio > 0.55;
  frontCrenels[3].visible = !castleObj._hideCrenels && ratio > 0.55;
  braziers[1].group.visible = ratio > 0.55;
  gateArchTop.visible = ratio > 0.55;
  portcullisGroup.visible = ratio > 0.55;
  frontFlagGroups[0].visible = ratio > 0.55;
  frontFlagGroups[1].visible = ratio > 0.55;

  keepUpper.visible = ratio > 0.4;
  castleObj.commandDeck.visible = keepUpper.visible;
  if (castleObj.commandDeck.visible && castleObj.commander.unit.visible) {
    poseCastleCommander(castleObj.commander, faceDir, battleTime, posture, rallying, wind);
  }
  towers[0].collarGroup.visible = ratio > 0.4;
  towers[1].collarGroup.visible = ratio > 0.4;
  towers[0].upperGroup.visible = ratio > 0.4;
  towers[1].upperGroup.visible = ratio > 0.4;
  towers[2].roofVisibleByStage = ratio > 0.4;
  towers[3].roofVisibleByStage = ratio > 0.4;
  towers[2].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[2].roofVisibleByStage;
  towers[3].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[3].roofVisibleByStage;
  if (towers[2].roof) towers[2].roof.visible = towers[2].roofGroup.visible;
  if (towers[3].roof) towers[3].roof.visible = towers[3].roofGroup.visible;
  ruinCore.visible = ratio <= 0.4;

  castleObj.citadelRoofVisibleByStage = ratio > 0.25;
  citadelRoof.visible = !castleObj._hideDefaultCitadel && castleObj.citadelRoofVisibleByStage;
  flagpoleGroup.visible = ratio > 0.25;
  gateDoor.visible = ratio > 0.55;
  gateBreach.visible = ratio <= 0.55 && hp > 0;
  braziers[2].group.visible = ratio > 0.25;
  braziers[3].group.visible = ratio > 0.25;
  backCrenels.forEach((c) => {
    c.userData.stageVisible = ratio > 0.25;
    c.visible = !castleObj._hideCrenels && ratio > 0.25;
  });
  towers[2].collarGroup.visible = ratio > 0.25;
  towers[3].collarGroup.visible = ratio > 0.25;

  castleObj.citadelBodyVisibleByStage = ratio > 0.1;
  citadelBody.visible = !castleObj._hideDefaultCitadel && castleObj.citadelBodyVisibleByStage;
  keepMid.visible = ratio > 0.1;
  belt.visible = ratio > 0.1;
  towers[2].upperGroup.visible = ratio > 0.1;
  towers[3].upperGroup.visible = ratio > 0.1;

  // Cracked stone-brick patches & growing cobblestone rubble pile
  scorches[0].visible = ratio <= 0.85;
  scorches[1].visible = ratio <= 0.7;
  scorches[2].visible = ratio <= 0.55;
  scorches[3].visible = ratio <= 0.4;
  scorches[4].visible = ratio <= 0.25;

  const visibleRubbleCount =
    hp <= 0
      ? rubbleBlocks.length
      : Math.min(rubbleBlocks.length, Math.floor((1 - ratio) * (rubbleBlocks.length + 2)));
  for (let i = 0; i < rubbleBlocks.length; i++) {
    rubbleBlocks[i].visible = i < visibleRubbleCount;
  }

  // Slight structural tilt on surviving towers at low HP
  towers[0].group.rotation.z = ratio < 0.35 ? -faceDir * 0.08 : 0;
  towers[1].group.rotation.z = ratio < 0.25 ? faceDir * 0.1 : 0;
  towers[2].group.rotation.z = ratio < 0.18 ? -faceDir * 0.07 : 0;
  towers[3].group.rotation.z = ratio < 0.15 ? faceDir * 0.09 : 0;

  // --- Full Collapse Sink & Tilt when Destroyed (hp <= 0) ---
  if (hp <= 0) {
    castleObj.collapseProgress = Math.min(1, castleObj.collapseProgress + safeDt * 0.92);
  }
  const cp = castleObj.collapseProgress;
  const collapseEase = cp * cp;

  // --- Hit Shake & Masonry Flash Decay ---
  let sx = 0;
  let sy = 0;
  let sz = 0;
  if (castleObj.shakeTimer > 0) {
    castleObj.shakeTimer = Math.max(0, castleObj.shakeTimer - safeDt);
    const amp = castleObj.shakeIntensity * (castleObj.shakeTimer / 0.28);
    sx = (Math.random() - 0.5) * amp * 1.4 - faceDir * amp * 0.45;
    sy = (Math.random() - 0.5) * amp * 0.6;
    sz = (Math.random() - 0.5) * amp * 1.2;
  }
  structureRoot.position.set(sx, sy - collapseEase * 2.55, sz);
  const cat = castleObj.cat;
  const startled = Math.min(1, castleObj.hitFlash * 7);
  cat.scale.y = 1 + 0.035 * Math.sin(time * 3) - startled * 0.63;
  cat.rotation.y = faceDir * 0.5 + Math.sin(time * 1.55) * 0.48;
  cat.position.z = 1.31 - startled * 0.65;
  structureRoot.rotation.set(collapseEase * 0.06, 0, -faceDir * collapseEase * 0.14);

  if (castleObj.hitFlash > 0) {
    castleObj.hitFlash = Math.max(0, castleObj.hitFlash - safeDt);
    const fAmt = Math.min(1, castleObj.hitFlash * 4.0);
    for (let i = 0; i < flashMats.length; i++) {
      flashMats[i].emissive.setHex(0xdc2626);
      flashMats[i].emissiveIntensity = fAmt * 0.42;
    }
  } else {
    for (let i = 0; i < flashMats.length; i++) {
      if (flashMats[i].emissiveIntensity > 0) {
        flashMats[i].emissive.setHex(0x000000);
        flashMats[i].emissiveIntensity = 0;
      }
    }
  }

  // --- Update Pooled Voxel Debris Physics ---
  for (let i = 0; i < debrisPool.length; i++) {
    const p = debrisPool[i];
    if (!p.active) continue;
    p.age += safeDt;
    if (p.age >= p.maxLife) {
      p.active = false;
      p.mesh.visible = false;
      continue;
    }
    p.vy -= 26.0 * safeDt;
    p.mesh.position.x += p.vx * safeDt;
    p.mesh.position.y += p.vy * safeDt;
    p.mesh.position.z += p.vz * safeDt;

    const floorY = p.size * 0.5;
    if (p.mesh.position.y < floorY) {
      p.mesh.position.y = floorY;
      if (p.bounces < 2 && Math.abs(p.vy) > 1.8) {
        p.vy = -p.vy * 0.34;
        p.vx *= 0.62;
        p.vz *= 0.62;
        p.rx *= 0.5;
        p.ry *= 0.5;
        p.rz *= 0.5;
        p.bounces++;
      } else {
        p.vy = 0;
        p.vx *= 0.82;
        p.vz *= 0.82;
        p.rx *= 0.75;
        p.ry *= 0.75;
        p.rz *= 0.75;
      }
    }

    p.mesh.rotation.x += p.rx * safeDt;
    p.mesh.rotation.y += p.ry * safeDt;
    p.mesh.rotation.z += p.rz * safeDt;

    // Shrink cleanly in final 28% of lifetime
    const remain = 1 - p.age / p.maxLife;
    if (remain < 0.28) {
      p.mesh.scale.setScalar(Math.max(0.01, p.size * (remain / 0.28)));
    }
  }

  // Fires flicker as the breach grows. Sparse flames remain among the ruins.
  for (let i = 0; i < breachFlames.length; i++) {
    const flame = breachFlames[i];
    flame.visible = ratio <= 0.4 && (ratio <= 0.25 || i % 2 === 0);
    if (flame.visible) {
      const flicker = Math.sin(time * 14 + i * 2.3);
      flame.scale.set(0.86 + flicker * 0.1, 0.9 + Math.abs(flicker) * 0.6, 0.86 + flicker * 0.1);
      flame.rotation.y = Math.floor(time * 6 + i) * Math.PI / 2;
    }
  }

  // --- Rising Voxel Smoke from Ruined / Heavily Damaged Castle ---
  const showSmoke = ratio <= 0.25;
  for (let i = 0; i < ruinSmoke.length; i++) {
    const s = ruinSmoke[i];
    s.mesh.visible = showSmoke;
    if (!showSmoke) continue;
    const cycle = ((time * 0.45 + s.phase) % 1 + 1) % 1;
    s.mesh.position.set(
      s.ox + wind * cycle * 0.16,
      1.6 + cycle * 6.8,
      s.oz + Math.sin(time * 1.4 + i) * 0.4
    );
    const sc = (0.45 + cycle * 0.85) * (1 - cycle * 0.7);
    s.mesh.scale.setScalar(Math.max(0.05, sc));
    s.mesh.rotation.y = time * 0.6 + i;
  }

  // --- Banner Wave & Torch Flicker ---
  if (flagpoleGroup.visible) {
    const posAttr = bannerGeo.attributes.position;
    const windStrength = 0.26 + Math.min(1.0, Math.abs(wind) * 0.08);
    const waveSpeed = 4.2 + Math.abs(wind) * 0.5;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = bannerBasePos[i * 3];
      const by = bannerBasePos[i * 3 + 1];
      const bz = bannerBasePos[i * 3 + 2];
      const dist = Math.abs(bx) / 3.8;
      const wave = Math.sin(time * waveSpeed - dist * 4.5) * windStrength * dist;
      posAttr.setZ(i, bz + wave);
      posAttr.setY(i, by - (1 - ratio) * dist * 0.45);
    }
    posAttr.needsUpdate = true;
  }

  castleObj.frontFlags.forEach((f, idx) => {
    if (frontFlagGroups[idx].visible) {
      f.rotation.z = Math.sin(time * 4.6 + idx * 1.4) * 0.12;
    }
  });

  if (braziers) {
    braziers.forEach((b, idx) => {
      if (!b.group.visible) return;
      const f = 0.86 + Math.sin(time * 16 + idx * 2.1) * 0.2;
      b.outerFlame.scale.set(f, 0.85 + Math.cos(time * 19 + idx) * 0.26, f);
      b.innerFlame.scale.set(f * 0.9, 0.9 + Math.sin(time * 23 + idx) * 0.22, f * 0.9);
    });
  }

  if (ratio < 0.3) {
    castleObj.windowMat.emissiveIntensity = 0.3 + Math.abs(Math.sin(time * 9)) * 0.8;
  } else {
    castleObj.windowMat.emissiveIntensity = 0.75 + castleObj.hitFlash * 4.0;
  }
}

// ============================================================================
// 3. Minecraft Voxel Units (Steve / Villager / Horse / Voxel Drake)
// ============================================================================

// All plain box geometries have the same face topology and UVs. Batch differently
// sized opaque boxes by material, baking their dimensions into each instance matrix.
// Animated meshes explicitly referenced by the rig keep their own transforms.
function batchUnitParts(root, parts) {
  const animatedMeshes = new Set();
  const collect = (value) => {
    if (!value || typeof value !== 'object') return;
    if (value.isObject3D || value.isMaterial) {
      if (value.isMesh) animatedMeshes.add(value);
      return;
    }
    for (const child of Object.values(value)) collect(child);
  };
  collect(parts);

  const visit = (parent) => {
    const batches = new Map();
    for (const mesh of parent.children.slice()) {
      if (!mesh.isMesh) {
        visit(mesh);
        continue;
      }
      if (mesh.isInstancedMesh || animatedMeshes.has(mesh) || !mesh.visible || mesh.children.length || Array.isArray(mesh.material) || mesh.material.transparent) continue;
      const p = mesh.geometry.parameters;
      const plainBox = mesh.geometry.type === 'BoxGeometry' && p.widthSegments === 1 && p.heightSegments === 1 && p.depthSegments === 1;
      const key = `${plainBox ? 'box' : mesh.geometry.id}:${mesh.material.id}:${mesh.castShadow}:${mesh.receiveShadow}`;
      if (!batches.has(key)) batches.set(key, { plainBox, meshes: [] });
      batches.get(key).meshes.push(mesh);
    }
    const instanceMatrix = new THREE.Matrix4();
    const dimensions = new THREE.Vector3();
    for (const { plainBox, meshes } of batches.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0];
      const combined = new THREE.InstancedMesh(plainBox ? getBoxGeo(1, 1, 1) : first.geometry, first.material, meshes.length);
      combined.castShadow = first.castShadow;
      combined.receiveShadow = first.receiveShadow;
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].updateMatrix();
        instanceMatrix.copy(meshes[i].matrix);
        if (plainBox) {
          const p = meshes[i].geometry.parameters;
          instanceMatrix.scale(dimensions.set(p.width, p.height, p.depth));
        }
        combined.setMatrixAt(i, instanceMatrix);
        parent.remove(meshes[i]);
      }
      combined.instanceMatrix.needsUpdate = true;
      combined.computeBoundingSphere();
      parent.add(combined);
    }
  };
  visit(root);
}

// Small armor fittings and sculpted silhouette details share one cube geometry.
// [width, height, depth, x, y, z, pitch, yaw, roll]
function addVoxelDetails(parent, material, details, castShadow = false) {
  for (const [width, height, depth, x, y, z, pitch = 0, yaw = 0, roll = 0] of details) {
    const mesh = enableShadow(new THREE.Mesh(getBoxGeo(1, 1, 1), material), castShadow, true);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.set(pitch, yaw, roll);
    parent.add(mesh);
  }
}

// A stepped trailing edge gives the two wing joints a readable silhouette in flight.
function addWingWeb(parent, material, sign, chord, span, leadingX, height, steps) {
  const stripWidth = span / steps.length;
  addVoxelDetails(parent, material, steps.map((fraction, i) => {
    const width = chord * fraction;
    return [width, 0.08, stripWidth, leadingX - width / 2, height, sign * (i + 0.5) * stripWidth];
  }), true);
}

const TROT_OFFSETS = [0, Math.PI, Math.PI, 0];
const GALLOP_OFFSETS = [0, 0.75, 2.8, 3.55];
const DRAGON_BREATH_BLOCKS = 32;
const BOSS_BREATH_BLOCKS = 64;
const bossFirePalette = [0xfffbeb, 0xfde047, 0xf97316, 0xdc2626, 0x9a3412].map((color) => new THREE.Color(color));
const bossIcePalette = [0xf0f9ff, 0xbae6fd, 0x38bdf8, 0x0284c7, 0x1e3a8a].map((color) => new THREE.Color(color));
const bossPoisonPalette = [0xf7fee7, 0xbef264, 0x4ade80, 0x16a34a, 0x14532d].map((color) => new THREE.Color(color));
const bossThunderPalette = [0xffffff, 0xe9d5ff, 0xa78bfa, 0x7c3aed, 0x38bdf8].map((color) => new THREE.Color(color));
const BOSS_BREATH_PALETTES = {
  fire: bossFirePalette,
  ice: bossIcePalette,
  poison: bossPoisonPalette,
  thunder: bossThunderPalette,
};
const breathTransform = new THREE.Object3D();
const breathTarget = new THREE.Vector3();
const breathPalette = [0xfff3d2, 0xf9b0ff, 0xd85bfa, 0x852fcd].map((color) => new THREE.Color(color));
const forwardAxis = new THREE.Vector3(1, 0, 0);

function smoothStep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Attack timers start at impact. Render a readable follow-through and recovery
// rather than swinging repeatedly for the whole duration of the flash.
function impactPose(timer, duration = 0.24) {
  if (timer <= 0) return 0;
  return smoothStep(timer / duration);
}

// Per-unit geometry/materials can be disposed when an idle pool is full. Cached
// block geometry, textures and shared materials remain owned by the model module.
export function disposeUnit(unit) {
  const materials = new Set();
  const geometries = new Set();
  unit.group.traverse((mesh) => {
    if (!mesh.isMesh && !mesh.isLineSegments) return;
    if (mesh.isInstancedMesh) mesh.dispose();
    if (mesh.geometry && !_sharedGeometries.has(mesh.geometry)) geometries.add(mesh.geometry);
    for (const material of [].concat(mesh.material)) {
      if (material && !_sharedMaterials.has(material)) materials.add(material);
    }
  });
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

export function createUnit(side, role, isTroll = false) {
  const c = teamColors(side);
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const parts = { bodyRoot };

  // Shared materials; hurt/heal flash swaps flashable meshes to shared flash materials
  const primaryMat = voxelMat(c.primary, { tex: c.woolTex, roughness: 0.92 });
  const secondaryMat = registerSideColorMat(side, voxelMat(c.secondary, { roughness: 0.92 }), 'secondary');
  const armorMat = voxelMat(c.accent, { tex: c.armorTex, roughness: 0.46, metalness: 0.26 });
  const ironMat = voxelMat(PALETTE.iron, { tex: 'ironBlock', roughness: 0.42, metalness: 0.38 });
  const goldMat = voxelMat(PALETTE.gold, { roughness: 0.35, metalness: 0.36 });
  const crestMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9 });
  const trimMat = registerSideColorMat(side, voxelMat(side === 0 ? 0xb2eeff : 0xffcb56), 'trim');
  const oakMat = voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks', roughness: 0.92 });
  const darkWoodMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', roughness: 0.94 });
  const leatherMat = voxelMat(PALETTE.leather, { roughness: 0.95 });
  const skinMat = voxelMat(PALETTE.skin, { roughness: 0.92 });
  const bootsMat = voxelMat(side === 0 ? 0x334155 : 0x261b21, { roughness: 0.85, metalness: 0.25 });

  const feedbackMats = new Set([primaryMat, secondaryMat, armorMat]);

  // A stepped pixel decal stays legible over stone, grass and crater terrain.
  const shadowSize = isTroll
    ? 4.6
    : role === Role.DragonRider
      ? 2.4
      : role === Role.Cavalry
        ? 2.1
        : role === Role.Shield
          ? 1.38
          : 1.25;
  const shadowMap = makePixelTexture('unitContactShadow', (ctx) => {
    const layers = [[0.22, 1, 5, 14, 6], [0.35, 3, 3, 10, 10], [0.65, 4, 5, 8, 6]];
    for (const [opacity, x, y, width, height] of layers) {
      ctx.fillStyle = `rgba(255,255,255,${opacity})`;
      ctx.fillRect(x, y, width, height);
    }
  });
  const shadowMat = getBasicMat('unit_shadow_mat', {
    map: shadowMap, color: 0x090d16, transparent: true, opacity: 0.45, depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(getPlaneGeo(1, 1), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.scale.set(shadowSize, shadowSize * 0.72, 1);
  group.add(shadowDisc);
  parts.shadowDisc = shadowDisc;
  parts.shadowSize = shadowSize;

  // Subtle fixed left-blue / right-red voxel foot ring so mirror matches stay readable
  const teamRingMat = getBasicMat(`unit_team_ring_${side}`, {
    color: side === 0 ? 0x38bdf8 : 0xf43f5e,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const ringSpan = shadowSize * 0.72;
  const ringHalf = ringSpan * 0.5;
  const ringThick = Math.max(0.06, shadowSize * 0.045);
  const teamRing = new THREE.Group();
  teamRing.position.y = 0.035;
  const rN = new THREE.Mesh(getBoxGeo(ringSpan, 0.03, ringThick), teamRingMat);
  rN.position.z = ringHalf;
  const rS = rN.clone();
  rS.position.z = -ringHalf;
  const rE = new THREE.Mesh(getBoxGeo(ringThick, 0.03, Math.max(0.05, ringSpan - ringThick)), teamRingMat);
  rE.position.x = ringHalf;
  const rW = rE.clone();
  rW.position.x = -ringHalf;
  teamRing.add(rN, rS, rE, rW);
  if (role === Role.DragonRider) teamRing.visible = false;
  group.add(teamRing);
  parts.teamRing = teamRing;

  // Voxel arcane protective ward cage (strictly cubic, zero spheres/toruses)
  const bubbleSize = isTroll ? 5.8 : role === Role.DragonRider ? 4.4 : role === Role.Cavalry ? 2.9 : 2.1;
  const bubbleCenterY = isTroll ? 3.8 : role === Role.DragonRider ? 0.9 : role === Role.Cavalry ? 1.55 : 1.22;
  const wardGroup = new THREE.Group();
  wardGroup.position.y = bubbleCenterY;

  const wardBubbleMat = getBasicMat(`ward_bubble_${side}`, {
    color: c.magic,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wardBubbleGeo = getBoxGeo(bubbleSize, bubbleSize, bubbleSize);
  const wardBubble = new THREE.Mesh(wardBubbleGeo, wardBubbleMat);
  const wardWireMat = getLineBasicMat(`ward_wire_${side}`, {
    color: side === 0 ? 0xbae6fd : 0xfda4af,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const wardWire = new THREE.LineSegments(getEdgesGeo(wardBubbleGeo, `ward_edges_${bubbleSize}`), wardWireMat);
  wardWire.scale.setScalar(1.025);

  // Square voxel rune ring around waist
  const wardRing = new THREE.Group();
  const rHalf = bubbleSize * 0.56;
  const rBarMat = getBasicMat(`ward_rbar_${side}`, {
    color: side === 0 ? 0x7dd3fc : 0xfb7185,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const barN = new THREE.Mesh(getBoxGeo(bubbleSize * 1.16, 0.08, 0.08), rBarMat);
  barN.position.z = rHalf;
  const barS = barN.clone();
  barS.position.z = -rHalf;
  const barE = new THREE.Mesh(getBoxGeo(0.08, 0.08, bubbleSize * 1.16), rBarMat);
  barE.position.x = rHalf;
  const barW = barE.clone();
  barW.position.x = -rHalf;
  wardRing.add(barN, barS, barE, barW);
  wardRing.position.y = -0.25;

  wardGroup.add(wardBubble, wardWire, wardRing);
  wardGroup.visible = false;
  group.add(wardGroup);
  parts.wardGroup = wardGroup;
  parts.wardBubbleMat = wardBubbleMat;
  parts.wardWire = wardWire;
  parts.wardRing = wardRing;

  // Rising 3D voxel '+' healing cross
  const healCross = new THREE.Group();
  const healCrossMat = getBasicMat('heal_cross_mat', {
    color: 0x4ade80,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  healCross.add(
    new THREE.Mesh(getBoxGeo(0.2, 0.72, 0.16), healCrossMat),
    new THREE.Mesh(getBoxGeo(0.72, 0.2, 0.16), healCrossMat)
  );
  healCross.position.y = role === Role.Cavalry ? 3.65 : 3.0;
  healCross.visible = false;
  healCross.renderOrder = 15;
  group.add(healCross);
  parts.healCross = healCross;
  parts.healCrossMat = healCrossMat;

  // Stacked Minecraft voxel burn flame
  const burnFlame = new THREE.Group();
  const bOuter = new THREE.Mesh(
    getBoxGeo(0.55, 0.78, 0.55),
    getBasicMat('burn_outer_mat', { color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  bOuter.position.y = 0.2;
  const bInner = new THREE.Mesh(
    getBoxGeo(0.32, 0.52, 0.32),
    getBasicMat('burn_inner_mat', { color: 0xfef08a, transparent: true, opacity: 0.95 })
  );
  bInner.position.y = 0.12;
  burnFlame.add(bOuter, bInner);
  burnFlame.position.y = 1.6;
  burnFlame.visible = false;
  group.add(burnFlame);
  parts.burnFlame = burnFlame;

  const iceBlock = new THREE.Group();
  const iceMat = voxelMat(0x9de9ff, { transparent: true, opacity: 0.42, emissive: 0x0ea5e9, emissiveIntensity: 0.65, depthWrite: false });
  addVoxelDetails(iceBlock, iceMat, [
    [1.26, 1.75, 1.19, 0, 0.99, 0, 0, 0.16],
    [0.42, 1.62, 0.43, 0.51, 0.78, 0.46, 0.15, 0.25, 0.1],
    [0.40, 1.38, 0.45, -0.54, 0.75, -0.40, -0.18, -0.32],
    [0.48, 0.38, 0.53, 0.30, 1.94, -0.18, 0, 0.24],
  ]);
  addVoxelDetails(iceBlock, getBasicMat('ice_crystal_edges', { color: 0xe0f2fe }), [
    [0.14, 1.28, 0.14, -0.7, 0.76, 0.58, 0, 0, -0.2],
    [0.15, 1.08, 0.15, 0.71, 0.65, -0.5, 0, 0, 0.24],
  ]);
  iceBlock.scale.set(isTroll ? 2.3 : role === Role.Cavalry ? 1.65 : 1, isTroll ? 2.85 : role === Role.Cavalry ? 1.5 : 1, isTroll ? 2.3 : 1);
  if (role === Role.DragonRider) iceBlock.position.y = -0.9;
  iceBlock.visible = false;
  group.add(iceBlock);
  parts.iceBlock = iceBlock;

  // Floating lime/emerald voxel bubbles for Poison status
  const poisonBubbles = new THREE.Group();
  const poisonMatA = getBasicMat('poison_a_mat', { color: 0x4ade80, transparent: true, opacity: 0.9 });
  const poisonMatB = getBasicMat('poison_b_mat', { color: 0xa3e635, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(getBoxGeo(0.34, 0.34, 0.34), i % 2 === 0 ? poisonMatA : poisonMatB);
    poisonBubbles.add(b);
  }
  poisonBubbles.visible = false;
  group.add(poisonBubbles);
  parts.poisonBubbles = poisonBubbles;

  // Frost carried on the feet after thawing.
  const slowShackles = new THREE.Group();
  const shackleMat = getBasicMat('frost_shackles', { color: 0x7dd3fc });
  const shackleTopMat = getBasicMat('frost_shackles_light', { color: 0xe0f2fe });
  const shL = new THREE.Mesh(getBoxGeo(0.67, 0.36, 0.67), shackleMat);
  shL.position.set(0, 0.16, 0.22);
  const shR = new THREE.Mesh(getBoxGeo(0.67, 0.36, 0.67), shackleTopMat);
  shR.position.set(0, 0.16, -0.22);
  slowShackles.add(shL, shR);
  slowShackles.visible = false;
  group.add(slowShackles);
  parts.slowShackles = slowShackles;

  const earthDebris = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const material = getBasicMat(i % 2 === 0 ? 'earth_debris_light' : 'earth_debris_dark', { color: i % 2 === 0 ? 0xfbbf24 : 0xb45309 });
    earthDebris.add(new THREE.Mesh(getBoxGeo(0.31, 0.31, 0.31), material));
  }
  earthDebris.visible = false;
  group.add(earthDebris);
  parts.earthDebris = earthDebris;

  // Orbiting fiery-gold cubes for Fire Magic +攻击 buff
  const atkAura = new THREE.Group();
  const atkMatA = getBasicMat('atk_a_mat', { color: 0xf97316, transparent: true, opacity: 0.95 });
  const atkMatB = getBasicMat('atk_b_mat', { color: 0xfde047, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.22), i % 2 === 0 ? atkMatA : atkMatB);
    atkAura.add(c);
  }
  atkAura.visible = false;
  group.add(atkAura);
  parts.atkAura = atkAura;

  // Classic Minecraft Steve legs (4x12x4 proportion, bottom at y = 0)
  function addSteveLegs(pantsMat, bootMat = bootsMat) {
    const legL = new THREE.Group();
    legL.position.set(0, 0.78, 0.18);
    const upperL = enableShadow(new THREE.Mesh(getBoxGeo(0.32, 0.54, 0.32), pantsMat));
    upperL.position.y = -0.27;
    const bootL = enableShadow(new THREE.Mesh(getBoxGeo(0.35, 0.26, 0.35), bootMat));
    bootL.position.y = -0.65;
    legL.add(upperL, bootL);

    const legR = legL.clone();
    legR.position.z = -0.18;
    bodyRoot.add(legL, legR);
    return { legL, legR };
  }

  // Classic Minecraft Steve arm (4x12x4 proportion)
  function createSteveArm(sleeveMat, zPos, handMat = skinMat) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.5, zPos);
    const sleeve = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.46, 0.3), sleeveMat));
    sleeve.position.y = -0.23;
    const hand = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.32, 0.28), handMat));
    hand.position.y = -0.6;
    arm.add(sleeve, hand);
    return arm;
  }

  if (isTroll) {
    const trollSkinMat = voxelMat(0x4d7c0f, { roughness: 0.92 });
    const trollDarkMat = voxelMat(0x365314, { roughness: 0.95 });
    const browMat = voxelMat(0x1a2e05, { roughness: 0.96 });
    const tuskMat = voxelMat(0xf8fafc, { roughness: 0.45 });
    const eyeMat = getBasicMat('troll_eye_mat', { color: 0xf97316 });
    const stoneMat = voxelMat(0x64748b, { roughness: 0.85, metalness: 0.25 });
    const fracturedMat = voxelMat(0x64748b, { tex: 'crackedStoneBricks', roughness: 0.9 });
    const mossMat = voxelMat(0x8b9a38);
    const scarMat = voxelMat(0x9aba59);
    feedbackMats.add(trollSkinMat);

    // Heavy stomping legs (2x scale Troll rig so bodyRoot.scale stays 1)
    const trollRig = new THREE.Group();
    trollRig.scale.setScalar(2.0);
    bodyRoot.add(trollRig);

    const makeTrollLeg = (zPos) => {
      const leg = new THREE.Group();
      leg.position.set(0, 1.3, zPos);
      const thigh = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.9, 0.68), trollDarkMat));
      thigh.position.y = -0.45;
      const foot = enableShadow(new THREE.Mesh(getBoxGeo(0.92, 0.46, 0.74), stoneMat));
      foot.position.set(0.08, -1.07, 0);
      leg.add(thigh, foot);
      addVoxelDetails(leg, ironMat, [[0.15, 0.41, 0.56, 0.38, -0.7, 0], [0.16, 0.14, 0.76, 0.48, -1.12, 0]]);
      addVoxelDetails(leg, leatherMat, [[0.78, 0.12, 0.72, 0, -0.57, 0]]);
      return leg;
    };
    const legL = makeTrollLeg(0.46);
    const legR = makeTrollLeg(-0.46);
    trollRig.add(legL, legR);

    // Massive hunched torso + team sash/loincloth
    const torso = enableShadow(new THREE.Mesh(getBoxGeo(1.18, 1.72, 1.68), trollSkinMat));
    torso.position.set(0.08, 2.15, 0);
    torso.rotation.z = -0.1;
    const loin = enableShadow(new THREE.Mesh(getBoxGeo(1.26, 0.56, 1.76), primaryMat));
    loin.position.set(0.06, 1.48, 0);
    const belt = new THREE.Mesh(getBoxGeo(1.3, 0.18, 1.8), leatherMat);
    belt.position.set(0.06, 1.72, 0);
    const pauldronL = enableShadow(new THREE.Mesh(getBoxGeo(0.86, 0.56, 0.76), stoneMat));
    pauldronL.position.set(0.12, 2.86, 1.05);
    const pauldronR = pauldronL.clone();
    pauldronR.position.z = -1.05;
    trollRig.add(torso, loin, belt, pauldronL, pauldronR);
    addVoxelDetails(trollRig, crestMat, [1, -1].map(s => [0.78, 0.62, 0.08, 0.12, 2.81, s * 1.45]));
    addVoxelDetails(trollRig, trimMat, [1, -1].map(s => [0.88, 0.10, 0.82, 0.12, 3.14, s * 1.05]));
    addVoxelDetails(trollRig, fracturedMat, [
      [0.65, 0.33, 0.72, -0.35, 3.05, 0.96, 0.15, 0, -0.25],
      [0.67, 0.31, 0.51, -0.36, 2.94, -0.98, -0.15, 0, -0.2],
      [0.42, 0.36, 0.47, -0.39, 3.17, 0.52],
    ], true);
    addVoxelDetails(trollRig, mossMat, [
      [0.29, 0.12, 0.33, -0.46, 3.25, 0.98], [0.24, 0.09, 0.22, -0.32, 3.34, 0.61],
      [0.19, 0.14, 0.28, -0.62, 3.09, -0.98],
    ]);
    addVoxelDetails(trollRig, crestMat, [[0.08, 0.57, 0.55, 0.73, 1.38, 0]]);
    addVoxelDetails(trollRig, trimMat, [[0.11, 0.08, 0.6, 0.73, 1.12, 0]]);
    // The juggernaut wears a strapped stone harness with a bold team crest.
    addVoxelDetails(trollRig, leatherMat, [
      [0.14, 1.62, 0.3, 0.68, 2.26, 0.08, 0.48],
      [0.15, 1.50, 0.28, -0.51, 2.18, -0.1, -0.48],
    ]);
    addVoxelDetails(trollRig, ironMat, [
      [0.18, 0.4, 0.38, 0.72, 2.38, 0],
      [0.48, 0.25, 0.96, 0.05, 3.17, 1.05],
      [0.48, 0.25, 0.96, 0.05, 3.17, -1.05],
      [0.13, 0.26, 0.4, 0.72, 1.72, 0],
    ], true);
    addVoxelDetails(trollRig, stoneMat, [
      [0.44, 0.40, 0.33, -0.49, 2.88, 0],
      [0.38, 0.32, 0.31, -0.56, 2.57, 0],
      [0.29, 0.28, 0.23, -0.57, 2.29, 0],
    ], true);
    addVoxelDetails(trollRig, primaryMat, [[0.10, 0.30, 0.28, 0.83, 2.38, 0, Math.PI / 4]]);

    // Broad horned/tusked Troll head
    const head = new THREE.Group();
    head.position.set(0.32, 3.35, 0);
    const skull = enableShadow(new THREE.Mesh(getBoxGeo(1.06, 1.02, 1.12), trollSkinMat));
    const brow = enableShadow(new THREE.Mesh(getBoxGeo(1.14, 0.26, 1.18), browMat));
    brow.position.set(0.06, 0.34, 0);
    const eyeL = new THREE.Mesh(getBoxGeo(0.1, 0.18, 0.22), eyeMat);
    eyeL.position.set(0.54, 0.1, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.28;
    const jaw = enableShadow(new THREE.Mesh(getBoxGeo(0.98, 0.34, 1.04), trollDarkMat));
    jaw.position.set(0.12, -0.32, 0);
    const tuskL = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.38, 0.16), tuskMat));
    tuskL.position.set(0.58, -0.1, 0.3);
    tuskL.rotation.z = -0.22;
    const tuskR = tuskL.clone();
    tuskR.position.z = -0.3;
    head.add(skull, brow, eyeL, eyeR, jaw, tuskL, tuskR);
    addVoxelDetails(head, trollSkinMat, [[0.28, 0.28, 0.32, 0.55, 0.01, 0], [0.34, 0.29, 0.13, -0.09, 0.07, -0.61],
      [0.34, 0.29, 0.13, -0.09, 0.07, 0.61]]);
    addVoxelDetails(head, scarMat, [[0.052, 0.3, 0.075, 0.54, -0.08, 0.41, 0.29],
      [0.052, 0.17, 0.073, 0.54, -0.24, 0.35, 0.52]]);
    addVoxelDetails(head, goldMat, [[0.15, 0.22, 0.13, -0.14, -0.16, 0.69], [0.14, 0.08, 0.13, -0.24, -0.22, 0.69]]);
    addVoxelDetails(head, tuskMat, [
      [0.25, 0.24, 0.2, -0.22, 0.61, 0.42, 0.32],
      [0.25, 0.24, 0.2, -0.22, 0.61, -0.42, -0.32],
      [0.16, 0.25, 0.16, -0.32, 0.74, 0.45, 0.34],
      [0.16, 0.25, 0.16, -0.32, 0.74, -0.45, -0.34],
    ], true);
    addVoxelDetails(head, trollDarkMat, [
      [0.2, 0.34, 0.2, 0, 0.02, 0.62],
      [0.2, 0.34, 0.2, 0, 0.02, -0.62],
      [0.10, 0.13, 0.29, 0.57, -0.02, 0],
    ]);
    const chin = new THREE.Group();
    chin.position.set(0.02, -0.22, 0);
    for (const piece of [jaw, tuskL, tuskR]) {
      piece.position.sub(chin.position);
      chin.add(piece);
    }
    head.add(chin);
    trollRig.add(head);

    // Massive arms + giant spiked war club on right arm
    const armL = new THREE.Group();
    armL.position.set(0.14, 2.74, 1.16);
    const armLMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.64, 1.62, 0.62), trollSkinMat));
    armLMesh.position.y = -0.78;
    armL.add(armLMesh);

    const armR = new THREE.Group();
    armR.position.set(0.14, 2.74, -1.16);
    const armRMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.64, 1.62, 0.62), trollSkinMat));
    armRMesh.position.y = -0.78;
    const clubHandle = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 1.85, 0.24), oakMat));
    clubHandle.position.set(0.28, -1.25, 0);
    clubHandle.rotation.z = 0.55;
    const clubHead = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.96, 0.68), darkWoodMat));
    clubHead.position.set(0.76, -1.96, 0);
    clubHead.rotation.z = 0.55;
    const spike1 = new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.9), ironMat);
    spike1.position.set(0.76, -2.02, 0);
    spike1.rotation.z = 0.55;
    armR.add(armRMesh, clubHandle, clubHead, spike1);
    for (const arm of [armL, armR]) {
      addVoxelDetails(arm, leatherMat, [[0.72, 0.18, 0.7, 0, -1.04, 0], [0.72, 0.18, 0.7, 0, -1.28, 0]]);
      addVoxelDetails(arm, stoneMat, [[0.72, 0.38, 0.72, 0, -0.48, 0]], true);
      addVoxelDetails(arm, fracturedMat, [[0.19, 0.49, 0.51, 0.36, -0.7, 0]]);
      addVoxelDetails(arm, trimMat, [[0.12, 0.1, 0.21, 0.45, -0.65, 0]]);
    }
    addVoxelDetails(armR, ironMat, [
      [0.86, 0.16, 0.18, 0.78, -2.14, 0, 0, 0, 0.55],
      [0.18, 0.18, 0.84, 0.94, -1.72, 0, 0, 0, 0.55],
      [0.76, 0.14, 0.76, 0.99, -2.29, 0, 0, 0, 0.55],
    ], true);
    addVoxelDetails(armR, leatherMat, [[0.8, 0.12, 0.73, 0.74, -1.96, 0, 0, 0, 0.55]]);
    trollRig.add(armL, armR);

    parts.trollRig = trollRig;
    parts.legL = legL;
    parts.legR = legR;
    parts.armL = armL;
    parts.armR = armR;
    parts.head = head;
    parts.chin = chin;
  } else if (role === Role.Shield) {
    // MINECRAFT HEAVY VANGUARD / TOWER-SHIELD KNIGHT
    const heavyPlateMat = voxelMat(c.accent, {
      tex: c.heavyPlateTex,
      roughness: 0.44,
      metalness: 0.28,
    });
    const darkSteelMat = voxelMat(side === 0 ? 0x334155 : 0x1f171c, {
      roughness: 0.55,
      metalness: 0.65,
    });
    const shieldFaceMat = voxelMat(c.cloth, {
      tex: c.greatshieldTex,
      roughness: 0.72,
      metalness: 0.25,
    });
    const shieldBossMat = voxelMat(side === 0 ? 0x7dd3fc : 0xf59e0b, {
      roughness: 0.25,
      metalness: 0.8,
      emissive: 0x000000,
      emissiveIntensity: 0,
      unique: true,
    });
    feedbackMats.add(heavyPlateMat);

    // Heavy armored legs with cuisses, knee cops (poleyns), & sabaton boots
    function createHeavyLeg(zPos) {
      const leg = new THREE.Group();
      leg.position.set(0, 0.78, zPos);
      const core = enableShadow(new THREE.Mesh(getBoxGeo(0.33, 0.5, 0.33), darkSteelMat));
      core.position.y = -0.25;
      const cuisse = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.26, 0.35), heavyPlateMat));
      cuisse.position.set(0.16, -0.16, 0);
      const kneeCop = enableShadow(new THREE.Mesh(getBoxGeo(0.13, 0.16, 0.38), ironMat));
      kneeCop.position.set(0.18, -0.35, 0);
      const kneeRivet = new THREE.Mesh(getBoxGeo(0.05, 0.08, 0.1), goldMat);
      kneeRivet.position.set(0.24, -0.35, 0);
      const sabaton = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.26, 0.38), heavyPlateMat));
      sabaton.position.y = -0.65;
      const toeCap = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.14, 0.34), ironMat));
      toeCap.position.set(0.2, -0.71, 0);
      leg.add(core, cuisse, kneeCop, kneeRivet, sabaton, toeCap);
      return leg;
    }
    const legL = createHeavyLeg(0.19);
    const legR = createHeavyLeg(-0.19);
    bodyRoot.add(legL, legR);

    // Heavy Cuirass, Gorget, War-Belt, Tassets, Tabard & Knight Capelet
    const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.44, 0.84, 0.74), darkSteelMat));
    torso.position.y = 1.19;
    const breastplate = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.64, 0.84), heavyPlateMat));
    breastplate.position.y = 1.24;
    const sternum = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.44, 0.44), ironMat));
    sternum.position.set(0.26, 1.28, 0);
    const chestCrest = new THREE.Mesh(getBoxGeo(0.08, 0.18, 0.18), goldMat);
    chestCrest.position.set(0.3, 1.3, 0);
    const backRibL = new THREE.Mesh(getBoxGeo(0.08, 0.54, 0.12), ironMat);
    backRibL.position.set(-0.27, 1.24, 0.22);
    const backRibR = backRibL.clone();
    backRibR.position.z = -0.22;
    const gorget = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.14, 0.72), ironMat));
    gorget.position.y = 1.61;
    const belt = new THREE.Mesh(getBoxGeo(0.56, 0.14, 0.86), leatherMat);
    belt.position.y = 0.87;
    const beltBuckle = new THREE.Mesh(getBoxGeo(0.1, 0.16, 0.22), goldMat);
    beltBuckle.position.set(0.28, 0.87, 0);

    // Flared hip tassets
    const tassetL = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.32, 0.1), heavyPlateMat));
    tassetL.position.set(0, 0.7, 0.45);
    tassetL.rotation.x = -0.12;
    const tassetTrimL = new THREE.Mesh(getBoxGeo(0.44, 0.06, 0.12), goldMat);
    tassetTrimL.position.set(0, 0.56, 0.47);
    tassetTrimL.rotation.x = -0.12;
    const tassetR = tassetL.clone();
    tassetR.position.z = -0.45;
    tassetR.rotation.x = 0.12;
    const tassetTrimR = tassetTrimL.clone();
    tassetTrimR.position.z = -0.47;
    tassetTrimR.rotation.x = 0.12;

    // Front heraldic tabard flap
    const tabard = enableShadow(new THREE.Mesh(getBoxGeo(0.08, 0.44, 0.32), primaryMat));
    tabard.position.set(0.26, 0.62, 0);
    const tabardHem = new THREE.Mesh(getBoxGeo(0.1, 0.07, 0.34), goldMat);
    tabardHem.position.set(0.26, 0.42, 0);

    // Short rear knight capelet
    const capeBack = new THREE.Group();
    capeBack.position.set(-0.28, 1.54, 0);
    const capeCloth = enableShadow(new THREE.Mesh(getBoxGeo(0.08, 0.74, 0.62), primaryMat));
    capeCloth.position.set(-0.06, -0.37, 0);
    capeCloth.rotation.z = -0.14;
    const capeHem = new THREE.Mesh(getBoxGeo(0.1, 0.08, 0.64), goldMat);
    capeHem.position.set(-0.11, -0.72, 0);
    capeBack.add(capeCloth, capeHem);

    bodyRoot.add(
      torso,
      breastplate,
      sternum,
      chestCrest,
      backRibL,
      backRibR,
      gorget,
      belt,
      beltBuckle,
      tassetL,
      tassetTrimL,
      tassetR,
      tassetTrimR,
      tabard,
      tabardHem,
      capeBack
    );
    // Relief along the breastplate keeps the armor readable from the side.
    addVoxelDetails(bodyRoot, heavyPlateMat, [
      [0.10, 0.26, 0.52, -0.25, 1.13, 0],
      [0.12, 0.48, 0.30, 0.18, 1.31, 0.37, 0.10],
      [0.12, 0.48, 0.30, 0.18, 1.31, -0.37, -0.10],
    ], true);
    addVoxelDetails(capeBack, goldMat, [
      [0.09, 0.28, 0.08, -0.105, -0.26, 0],
      [0.09, 0.08, 0.30, -0.105, -0.26, 0],
      [0.10, 0.52, 0.055, -0.14, -0.41, 0.29],
      [0.10, 0.52, 0.055, -0.14, -0.41, -0.29],
    ]);

    // Massive Layered Pauldrons (Shoulder Guards)
    function createPauldron(zSign) {
      const pGroup = new THREE.Group();
      pGroup.position.set(0, 1.54, zSign * 0.56);
      const dome = enableShadow(new THREE.Mesh(getBoxGeo(0.52, 0.24, 0.44), heavyPlateMat));
      dome.rotation.x = zSign * 0.14;
      const lame = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 0.18, 0.36), ironMat));
      lame.position.set(0, -0.18, zSign * 0.04);
      const ridge = new THREE.Mesh(getBoxGeo(0.56, 0.08, 0.12), goldMat);
      ridge.position.set(0, 0.12, 0);
      const rivetF = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.07), goldMat);
      rivetF.position.set(0.24, -0.02, zSign * 0.14);
      const rivetB = rivetF.clone();
      rivetB.position.x = -0.24;
      pGroup.add(dome, lame, ridge, rivetF, rivetB);
      return pGroup;
    }
    bodyRoot.add(createPauldron(1), createPauldron(-1));

    // Detailed Heavy Greathelm & Stepped Crest Plume
    const head = createMinecraftHead(c.faceTex, c.hair, 0.6);
    head.position.y = 1.92;
    const helmet = new THREE.Group();
    helmet.position.y = 1.92;
    bodyRoot.add(helmet);

    const helmCrown = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.2, 0.72), heavyPlateMat));
    helmCrown.position.set(0, 2.18, 0);
    const helmRidge = enableShadow(new THREE.Mesh(getBoxGeo(0.58, 0.1, 0.56), ironMat));
    helmRidge.position.set(0, 2.3, 0);
    const helmBrow = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.76), ironMat));
    helmBrow.position.set(0.32, 2.13, 0);
    const helmBrowTrim = new THREE.Mesh(getBoxGeo(0.17, 0.05, 0.78), goldMat);
    helmBrowTrim.position.set(0.32, 2.08, 0);
    const helmNoseGuard = new THREE.Mesh(getBoxGeo(0.12, 0.28, 0.12), ironMat);
    helmNoseGuard.position.set(0.34, 1.97, 0);
    const cheekL = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.34, 0.12), heavyPlateMat));
    cheekL.position.set(0.16, 1.82, 0.32);
    const cheekR = cheekL.clone();
    cheekR.position.z = -0.32;
    const bevor = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.13, 0.56), ironMat));
    bevor.position.set(0.31, 1.69, 0);
    const aventail = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.58, 0.74), heavyPlateMat));
    aventail.position.set(-0.32, 1.9, 0);
    const templeRivetL = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), goldMat);
    templeRivetL.position.set(0.26, 2.08, 0.36);
    const templeRivetR = templeRivetL.clone();
    templeRivetR.position.z = -0.36;

    // Stepped knight plume crest
    const crestSocket = new THREE.Mesh(getBoxGeo(0.22, 0.1, 0.18), goldMat);
    crestSocket.position.set(0.02, 2.36, 0);
    const plume1 = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.18, 0.16), primaryMat));
    plume1.position.set(0.0, 2.46, 0);
    const plume2 = enableShadow(new THREE.Mesh(getBoxGeo(0.26, 0.18, 0.16), primaryMat));
    plume2.position.set(-0.22, 2.42, 0);
    const plume3 = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.2, 0.14), primaryMat));
    plume3.position.set(-0.4, 2.28, 0);

    const helmetParts = [
      head,
      helmCrown,
      helmRidge,
      helmBrow,
      helmBrowTrim,
      helmNoseGuard,
      cheekL,
      cheekR,
      bevor,
      aventail,
      templeRivetL,
      templeRivetR,
      crestSocket,
      plume1,
      plume2,
      plume3,
    ];
    for (const piece of helmetParts) {
      piece.position.y -= helmet.position.y;
      helmet.add(piece);
    }
    addVoxelDetails(helmet, darkSteelMat, [[0.045, 0.12, 0.58, 0.311, 0.09, 0]]);

    // Armored Gauntlet Arms helper
    function createArmoredArm(zPos) {
      const arm = new THREE.Group();
      arm.position.set(0, 1.5, zPos);
      const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.38, 0.3), darkSteelMat));
      upper.position.y = -0.19;
      const vambrace = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.34, 0.34), heavyPlateMat));
      vambrace.position.y = -0.44;
      const wristTrim = new THREE.Mesh(getBoxGeo(0.36, 0.06, 0.36), goldMat);
      wristTrim.position.y = -0.58;
      const gauntlet = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.24, 0.3), ironMat));
      gauntlet.position.y = -0.7;
      arm.add(upper, vambrace, wristTrim, gauntlet);
      return arm;
    }

    // Left arm gripping the Tower Greatshield
    const armL = createArmoredArm(0.54);
    armL.rotation.z = 0.58;
    bodyRoot.add(armL);

    // Imposing Multi-Layered Tower Greatshield
    const shieldPivot = new THREE.Group();
    shieldPivot.position.set(0.62, 1.16, 0.38);

    const shieldCore = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 1.46, 0.94), oakMat));
    const bastionTop = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.76), darkSteelMat));
    bastionTop.position.y = 0.78;
    const bastionBot = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.7), darkSteelMat));
    bastionBot.position.y = -0.78;

    const shieldFace = new THREE.Mesh(getBoxGeo(0.06, 1.36, 0.8), shieldFaceMat);
    shieldFace.position.x = 0.06;

    // Beveled iron perimeter frame
    const shieldRimTop = new THREE.Mesh(getBoxGeo(0.2, 0.12, 1.0), ironMat);
    shieldRimTop.position.y = 0.72;
    const shieldRimBot = shieldRimTop.clone();
    shieldRimBot.position.y = -0.72;
    const shieldRimL = new THREE.Mesh(getBoxGeo(0.2, 1.46, 0.12), ironMat);
    shieldRimL.position.z = 0.46;
    const shieldRimR = shieldRimL.clone();
    shieldRimR.position.z = -0.46;

    // Upper bastion corner plates & ground-plant steel spike/shoe
    const cornerPlateL = new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.22), ironMat);
    cornerPlateL.position.set(0, 0.68, 0.42);
    const cornerPlateR = cornerPlateL.clone();
    cornerPlateR.position.z = -0.42;
    const groundSpike = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.2, 0.28), ironMat));
    groundSpike.position.y = -0.88;

    // Horizontal steel cross-bands & vertical center reinforcement spine
    const bandTop = new THREE.Mesh(getBoxGeo(0.18, 0.09, 0.96), ironMat);
    bandTop.position.y = 0.42;
    const bandBot = bandTop.clone();
    bandBot.position.y = -0.42;
    const spine = new THREE.Mesh(getBoxGeo(0.16, 1.42, 0.1), ironMat);
    spine.position.x = 0.02;

    // 8 gold corner/edge rivets
    const rivetCoords = [
      [0.72, 0.34], [0.72, -0.34],
      [-0.72, 0.34], [-0.72, -0.34],
      [0.42, 0.46], [0.42, -0.46],
      [-0.42, 0.46], [-0.42, -0.46],
    ];
    for (let i = 0; i < rivetCoords.length; i++) {
      const rv = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), goldMat);
      rv.position.set(0.09, rivetCoords[i][0], rivetCoords[i][1]);
      shieldPivot.add(rv);
    }

    // Layered 3D central shield boss (umbo)
    const bossFrame = new THREE.Mesh(getBoxGeo(0.08, 0.36, 0.36), goldMat);
    bossFrame.position.set(0.1, 0.04, 0);
    const bossDome = new THREE.Mesh(getBoxGeo(0.11, 0.24, 0.24), heavyPlateMat);
    bossDome.position.set(0.1, 0.04, 0);
    const bossStud = new THREE.Mesh(getBoxGeo(0.14, 0.12, 0.12), shieldBossMat);
    bossStud.position.set(0.1, 0.04, 0);

    // Rear forearm strap & iron grip handle
    const rearStrap = new THREE.Mesh(getBoxGeo(0.1, 0.38, 0.1), leatherMat);
    rearStrap.position.set(-0.1, 0, 0.16);
    const rearGrip = new THREE.Mesh(getBoxGeo(0.1, 0.34, 0.08), ironMat);
    rearGrip.position.set(-0.12, 0, -0.14);

    shieldPivot.add(
      shieldCore,
      bastionTop,
      bastionBot,
      shieldFace,
      shieldRimTop,
      shieldRimBot,
      shieldRimL,
      shieldRimR,
      cornerPlateL,
      cornerPlateR,
      groundSpike,
      bandTop,
      bandBot,
      spine,
      bossFrame,
      bossDome,
      bossStud,
      rearStrap,
      rearGrip
    );
    addVoxelDetails(shieldPivot, shieldBossMat, [
      [0.10, 0.25, 0.075, 0.12, 0.34, 0.24],
      [0.10, 0.25, 0.075, 0.12, 0.34, -0.24],
      [0.10, 0.11, 0.24, 0.12, 0.61, 0],
      [0.10, 0.11, 0.24, 0.12, -0.59, 0],
    ]);
    // Raised rim profile reads from the side even when the shield faces away.
    addVoxelDetails(shieldPivot, trimMat, side === 0 ? [
      [0.16, 0.15, 0.7, 0, 0.85, 0], [0.16, 0.13, 0.34, 0, 0.98, 0],
    ] : [-1, 0, 1].map(i => [0.18, i ? 0.21 : 0.33, 0.18, 0, 0.88, i * 0.32]));
    bodyRoot.add(shieldPivot);

    // Right arm holding upgraded Broadsword (Blue) or Heavy War-Axe (Red)
    const weaponPivot = createArmoredArm(-0.54);
    const weaponGroup = new THREE.Group();
    weaponGroup.position.set(0.14, -0.68, 0);
    if (side === 0) {
      // Upgraded stepped Diamond Broadsword with pommel & wide crossguard
      const pommel = new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.16), goldMat);
      pommel.position.set(-0.04, -0.14, 0);
      const hilt = new THREE.Mesh(getBoxGeo(0.12, 0.32, 0.12), darkWoodMat);
      const guard = new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.48), goldMat);
      guard.position.set(0.14, 0.14, 0);
      const blade1 = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.12), armorMat));
      blade1.position.set(0.32, 0.28, 0);
      const blade2 = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.12), armorMat));
      blade2.position.set(0.5, 0.46, 0);
      const blade3 = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.1), armorMat));
      blade3.position.set(0.68, 0.64, 0);
      const fuller = new THREE.Mesh(getBoxGeo(0.36, 0.08, 0.14), ironMat);
      fuller.position.set(0.46, 0.42, 0);
      fuller.rotation.z = Math.PI * 0.25;
      const tip = enableShadow(new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.1), armorMat));
      tip.position.set(0.84, 0.8, 0);
      weaponGroup.add(pommel, hilt, guard, blade1, blade2, blade3, fuller, tip);
    } else {
      // Upgraded Heavy Netherite War-Axe with banded shaft, gold edge & rear spike
      const shaft = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 1.24, 0.12), darkWoodMat));
      shaft.rotation.z = -0.65;
      shaft.position.set(0.35, 0.32, 0);
      const shaftBand = new THREE.Mesh(getBoxGeo(0.15, 0.14, 0.15), goldMat);
      shaftBand.rotation.z = -0.65;
      shaftBand.position.set(0.18, 0.18, 0);
      const axeHead = enableShadow(new THREE.Mesh(getBoxGeo(0.48, 0.54, 0.14), heavyPlateMat));
      axeHead.position.set(0.72, 0.56, 0);
      axeHead.rotation.z = -0.65;
      const axeEdge = new THREE.Mesh(getBoxGeo(0.13, 0.58, 0.15), goldMat);
      axeEdge.position.set(0.93, 0.41, 0);
      axeEdge.rotation.z = -0.65;
      const rearSpike = new THREE.Mesh(getBoxGeo(0.24, 0.14, 0.1), ironMat);
      rearSpike.position.set(0.54, 0.69, 0);
      rearSpike.rotation.z = -0.65;
      weaponGroup.add(shaft, shaftBand, axeHead, axeEdge, rearSpike);
    }
    weaponPivot.add(weaponGroup);
    bodyRoot.add(weaponPivot);

    parts.legL = legL;
    parts.legR = legR;
    parts.armL = armL;
    parts.capeBack = capeBack;
    parts.shieldPivot = shieldPivot;
    parts.shieldBossMat = shieldBossMat;
    parts.weaponPivot = weaponPivot;
    parts.helmet = helmet;
  } else if (role === Role.Infantry) {
    // MINECRAFT LIGHT INFANTRY: Agile skirmisher, no tower shield, spear/halberd + crested steel cap
    const tunicMat = voxelMat(c.primary, { tex: c.clothTex, roughness: 0.88 });
    const lightPlateMat = voxelMat(c.accent, { tex: c.armorTex, roughness: 0.5, metalness: 0.3 });
    feedbackMats.add(tunicMat);
    feedbackMats.add(lightPlateMat);

    const { legL, legR } = addSteveLegs(leatherMat, bootsMat);

    // Lighter brigandine torso + leather belt + short sash
    const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.78, 0.66), tunicMat));
    torso.position.y = 1.18;
    const vest = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.48, 0.7), lightPlateMat));
    vest.position.y = 1.3;
    const belt = new THREE.Mesh(getBoxGeo(0.46, 0.12, 0.74), leatherMat);
    belt.position.y = 0.86;
    const buckle = new THREE.Mesh(getBoxGeo(0.08, 0.14, 0.16), goldMat);
    buckle.position.set(0.23, 0.86, 0);
    const sash = enableShadow(new THREE.Mesh(getBoxGeo(0.08, 0.34, 0.24), primaryMat));
    sash.position.set(0.22, 0.64, 0);
    bodyRoot.add(torso, vest, belt, buckle, sash);

    // Light shoulder guard on lead side only for unmistakable agile silhouette
    const pauldron = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.22, 0.28), ironMat));
    pauldron.position.set(0, 1.54, -0.44);
    const pauldronTrim = new THREE.Mesh(getBoxGeo(0.36, 0.06, 0.3), goldMat);
    pauldronTrim.position.set(0, 1.44, -0.44);
    bodyRoot.add(pauldron, pauldronTrim);

    // Open-face steel cap with crisp team plume crest
    const head = createMinecraftHead(c.faceTex, c.hair, 0.54);
    head.position.y = 1.9;
    const cap = enableShadow(new THREE.Mesh(getBoxGeo(0.62, 0.24, 0.62), ironMat));
    cap.position.set(0, 0.24, 0);
    const capRim = new THREE.Mesh(getBoxGeo(0.66, 0.06, 0.66), goldMat);
    capRim.position.set(0, 0.12, 0);
    const plume = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.24, 0.12), primaryMat));
    plume.position.set(-0.08, 0.44, 0);
    const plumeTail = new THREE.Mesh(getBoxGeo(0.22, 0.18, 0.1), trimMat);
    plumeTail.position.set(-0.32, 0.36, 0);
    head.add(cap, capRim, plume, plumeTail);
    bodyRoot.add(head);

    // Agile free left arm (no heavy shield)
    const armL = new THREE.Group();
    armL.position.set(0, 1.52, 0.46);
    const sleeveL = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.36, 0.22), tunicMat));
    sleeveL.position.y = -0.18;
    const handL = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.32, 0.2), skinMat));
    handL.position.y = -0.5;
    const bracerL = new THREE.Mesh(getBoxGeo(0.24, 0.18, 0.24), leatherMat);
    bracerL.position.y = -0.44;
    armL.add(sleeveL, handL, bracerL);
    bodyRoot.add(armL);

    // Right arm carrying long Spear / Halberd with small pennant
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0, 1.52, -0.46);
    const sleeveR = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.36, 0.22), tunicMat));
    sleeveR.position.y = -0.18;
    const handR = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.32, 0.2), skinMat));
    handR.position.y = -0.5;
    const bracerR = new THREE.Mesh(getBoxGeo(0.24, 0.18, 0.24), leatherMat);
    bracerR.position.y = -0.44;

    const spearGroup = new THREE.Group();
    spearGroup.position.set(0.18, -0.58, 0);
    spearGroup.rotation.z = -1.15;
    const shaft = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 2.3, 0.1), darkWoodMat));
    shaft.position.y = 0.55;
    const ferrule = new THREE.Mesh(getBoxGeo(0.13, 0.14, 0.13), goldMat);
    ferrule.position.y = 1.62;
    const blade = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.56, 0.08), ironMat));
    blade.position.y = 1.94;
    const bladeTip = new THREE.Mesh(getBoxGeo(0.14, 0.22, 0.07), armorMat);
    bladeTip.position.y = 2.26;
    const halberdWing = new THREE.Mesh(getBoxGeo(0.28, 0.22, 0.07), ironMat);
    halberdWing.position.set(0.16, 1.84, 0);
    const pennant = new THREE.Mesh(getBoxGeo(0.32, 0.18, 0.05), primaryMat);
    pennant.position.set(0.18, 1.44, 0);
    spearGroup.add(shaft, ferrule, blade, bladeTip, halberdWing, pennant);
    weaponPivot.add(sleeveR, handR, bracerR, spearGroup);
    bodyRoot.add(weaponPivot);

    parts.legL = legL;
    parts.legR = legR;
    parts.armL = armL;
    parts.weaponPivot = weaponPivot;
    parts.head = head;
    parts.pennant = pennant;
  } else if (role === Role.Bow) {
    // MINECRAFT ARCHER: Leather/team tunic, voxel hood, back quiver, pixel recurve bow
    const { legL, legR } = addSteveLegs(leatherMat, bootsMat);

    const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.8, 0.68), primaryMat));
    torso.position.y = 1.18;
    const strap = new THREE.Mesh(getBoxGeo(0.44, 0.72, 0.16), leatherMat);
    strap.position.set(0, 1.2, 0);
    strap.rotation.x = 0.55;
    bodyRoot.add(torso, strap);
    const archerTrimMat = registerSideColorMat(side, voxelMat(c.trim, { roughness: 0.85 }), 'trim');
    addVoxelDetails(bodyRoot, leatherMat, [
      [0.45, 0.13, 0.74, 0, 0.84, 0],
      [0.47, 0.22, 0.22, 0, 1.51, 0.35],
      [0.47, 0.22, 0.22, 0, 1.51, -0.35],
      [0.18, 0.28, 0.30, -0.29, 0.83, 0.23],
    ], true);
    addVoxelDetails(bodyRoot, archerTrimMat, [[0.10, 0.14, 0.18, 0.26, 0.84, 0], [0.10, 0.22, 0.08, 0.23, 1.36, 0]]);

    // Steve Head + blocky leather/team archer hood
    const head = createMinecraftHead(c.faceTex, c.hair, 0.6);
    head.position.y = 1.88;
    const hoodTop = enableShadow(new THREE.Mesh(getBoxGeo(0.7, 0.18, 0.7), primaryMat));
    hoodTop.position.set(-0.02, 2.17, 0);
    const hoodBack = enableShadow(new THREE.Mesh(getBoxGeo(0.18, 0.58, 0.7), primaryMat));
    hoodBack.position.set(-0.32, 1.88, 0);
    const hoodTrimL = new THREE.Mesh(getBoxGeo(0.56, 0.5, 0.09), leatherMat);
    hoodTrimL.position.set(-0.08, 1.9, 0.32);
    const hoodTrimR = hoodTrimL.clone();
    hoodTrimR.position.z = -0.32;
    const hood = new THREE.Group();
    hood.position.y = 1.88;
    addVoxelDetails(hood, trimMat, [
      [0.42, 0.11, 0.12, -0.26, 0.42, 0.22, 0, 0, -0.5],
      [0.31, 0.1, 0.09, -0.5, 0.57, 0.22, 0, 0, -0.63],
    ]);
    addVoxelDetails(hood, primaryMat, [
      [0.58, 0.18, 0.62, -0.13, 0.42, 0],
      [0.27, 0.16, 0.52, -0.42, 0.24, 0],
    ], true);
    addVoxelDetails(hood, archerTrimMat, [[0.05, 0.08, 0.57, 0.32, 0.2, 0]]);
    for (const piece of [head, hoodTop, hoodBack, hoodTrimL, hoodTrimR]) {
      piece.position.y -= hood.position.y;
      hood.add(piece);
    }
    bodyRoot.add(hood);

    // Blocky back quiver + protruding pixel arrows
    const quiver = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.72, 0.28), leatherMat));
    quiver.position.set(-0.34, 1.26, -0.14);
    quiver.rotation.z = 0.32;
    const qFletch1 = new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.14), voxelMat(0xf8fafc));
    qFletch1.position.set(-0.46, 1.66, -0.1);
    const qFletch2 = new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.14), registerSideColorMat(side, voxelMat(c.accent), 'accent'));
    qFletch2.position.set(-0.4, 1.72, -0.2);
    bodyRoot.add(quiver, qFletch1, qFletch2);
    addVoxelDetails(bodyRoot, darkWoodMat, [[0.32, 0.12, 0.35, -0.43, 1.6, -0.14, 0, 0, 0.32], [0.29, 0.08, 0.31, -0.32, 1.11, -0.14, 0, 0, 0.32]]);
    const scarf = new THREE.Group();
    scarf.position.set(-0.24, 1.55, 0);
    addVoxelDetails(scarf, secondaryMat, [[0.1, 0.46, 0.26, -0.06, -0.23, 0.16]], true);
    addVoxelDetails(scarf, archerTrimMat, [[0.11, 0.07, 0.26, -0.06, -0.46, 0.16]]);
    bodyRoot.add(scarf);

    // Aiming arms & stepped pixel Minecraft Bow
    const bowPivot = new THREE.Group();
    bowPivot.position.set(0.26, 1.44, 0);

    // Independent forearms keep the bow hand steady and let the pulling hand move with the string.
    const aimArmL = new THREE.Group();
    aimArmL.position.set(-0.05, -0.02, 0.34);
    addVoxelDetails(aimArmL, primaryMat, [[0.43, 0.25, 0.27, 0.18, 0, 0]], true);
    addVoxelDetails(aimArmL, leatherMat, [[0.28, 0.27, 0.29, 0.44, 0, 0]], true);
    addVoxelDetails(aimArmL, skinMat, [[0.18, 0.22, 0.22, 0.62, 0, 0]], true);
    aimArmL.rotation.y = 0.48;
    const aimArmR = new THREE.Group();
    aimArmR.position.set(0.08, -0.02, -0.35);
    addVoxelDetails(aimArmR, primaryMat, [[0.34, 0.25, 0.25, 0.08, 0, 0]], true);
    addVoxelDetails(aimArmR, leatherMat, [[0.25, 0.27, 0.28, 0.32, 0, 0]], true);
    addVoxelDetails(aimArmR, skinMat, [[0.18, 0.22, 0.22, 0.51, 0, 0]], true);
    aimArmR.rotation.y = -0.54;
    bowPivot.add(aimArmL, aimArmR);

    // Pixelated stepped Minecraft bow limbs
    const bowSteps = [
      [0.62, 0.0, 0.14, 0.36],
      [0.54, 0.28, 0.14, 0.24],
      [0.42, 0.48, 0.14, 0.22],
      [0.26, 0.64, 0.18, 0.14],
      [0.54, -0.28, 0.14, 0.24],
      [0.42, -0.48, 0.14, 0.22],
      [0.26, -0.64, 0.18, 0.14],
    ];
    bowSteps.forEach(([bx, by, bw, bh]) => {
      const seg = enableShadow(new THREE.Mesh(getBoxGeo(bw, bh, 0.12), oakMat));
      seg.position.set(bx, by, 0);
      bowPivot.add(seg);
    });
    const bowStringMat = voxelMat(0xf8fafc);
    const stringTop = new THREE.Mesh(getBoxGeo(0.032, 1, 0.032), bowStringMat);
    const stringBottom = stringTop.clone();
    addVoxelDetails(bowPivot, darkWoodMat, [[0.18, 0.20, 0.15, 0.64, 0, 0], [0.16, 0.14, 0.15, 0.26, 0.65, 0], [0.16, 0.14, 0.15, 0.26, -0.65, 0]]);
    const bowInlayMat = voxelMat(side === 0 ? 0xe5e7eb : 0xfbbf24, { roughness: 0.48, metalness: 0.35 });
    addVoxelDetails(bowPivot, bowInlayMat, [
      [0.18, 0.07, 0.16, 0.59, 0.15, 0], [0.18, 0.07, 0.16, 0.59, -0.15, 0],
      [0.19, 0.06, 0.15, 0.26, 0.66, 0], [0.19, 0.06, 0.15, 0.26, -0.66, 0],
    ]);

    // Nocked pixel arrow
    const nockedArrow = new THREE.Group();
    nockedArrow.position.set(0.56, 0, 0);
    const aShaft = new THREE.Mesh(getBoxGeo(1.05, 0.08, 0.08), oakMat);
    const aTip = new THREE.Mesh(getBoxGeo(0.2, 0.16, 0.16), ironMat);
    aTip.position.x = 0.56;
    const aFletch = new THREE.Mesh(getBoxGeo(0.22, 0.2, 0.06), voxelMat(0xf8fafc));
    aFletch.position.x = -0.46;
    nockedArrow.add(aShaft, aTip, aFletch);

    bowPivot.add(stringTop, stringBottom, nockedArrow);
    bodyRoot.add(bowPivot);

    parts.legL = legL;
    parts.legR = legR;
    parts.bowPivot = bowPivot;
    parts.nockedArrow = nockedArrow;
    parts.stringTop = stringTop;
    parts.stringBottom = stringBottom;
    parts.aimArmR = aimArmR;
    parts.scarf = scarf;
    parts.hood = hood;
  } else if (role === Role.Cavalry) {
    // MINECRAFT BLOCKY HORSE + VOXEL KNIGHT RIDER WITH LANCE
    const horseMat = voxelMat(0xffffff, { tex: c.horseTex, roughness: 0.94 });
    const maneMat = voxelMat(side === 0 ? 0x94a3b8 : 0x18181b, { roughness: 0.95 });
    const hoofMat = voxelMat(0x1f2937, { roughness: 0.9 });

    // Rectangular Minecraft horse torso
    const horseBody = enableShadow(new THREE.Mesh(getBoxGeo(1.85, 0.88, 0.92), horseMat));
    horseBody.position.set(0, 1.26, 0);
    const saddle = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.16, 0.98), leatherMat));
    saddle.position.set(-0.08, 1.72, 0);
    const barding = enableShadow(new THREE.Mesh(getBoxGeo(1.52, 0.54, 1.0), crestMat));
    barding.position.set(-0.05, 1.22, 0);
    const bardingTrim = new THREE.Mesh(getBoxGeo(1.56, 0.12, 1.03), trimMat);
    bardingTrim.position.set(-0.05, 0.94, 0);
    bodyRoot.add(horseBody, saddle, barding, bardingTrim);
    addVoxelDetails(bodyRoot, armorMat, [
      [0.20, 0.64, 1.02, 0.78, 1.21, 0],
      [0.31, 0.56, 1.08, -0.84, 1.27, 0],
      [0.76, 0.36, 0.10, -0.38, 1.0, 0.54],
      [0.76, 0.36, 0.10, -0.38, 1.0, -0.54],
    ], true);
    addVoxelDetails(bodyRoot, goldMat, [
      [0.84, 0.075, 0.12, -0.38, 0.78, 0.55],
      [0.84, 0.075, 0.12, -0.38, 0.78, -0.55],
      [0.1, 0.17, 0.17, 0.9, 1.23, 0],
    ]);

    // Blocky Minecraft horse neck, cubic head, snout, ears, pixel eyes, mane, tail
    const neck = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.95, 0.52), horseMat));
    neck.position.set(0.86, 1.82, 0);
    neck.rotation.z = -0.35;
    const hHead = enableShadow(new THREE.Mesh(getBoxGeo(0.66, 0.5, 0.54), horseMat));
    hHead.position.set(1.16, 2.26, 0);
    hHead.rotation.z = -0.22;
    const snout = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 0.36, 0.44), horseMat));
    snout.position.set(1.54, 2.12, 0);
    snout.rotation.z = -0.22;
    const earL = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.28, 0.14), horseMat));
    earL.position.set(0.96, 2.6, 0.18);
    const earR = earL.clone();
    earR.position.z = -0.18;
    const hEyeMat = getBasicMat('horse_eye_mat', { color: 0x0f172a });
    const hEyeL = new THREE.Mesh(getBoxGeo(0.12, 0.12, 0.04), hEyeMat);
    hEyeL.position.set(1.26, 2.34, 0.28);
    const hEyeR = hEyeL.clone();
    hEyeR.position.z = -0.28;
    const mane = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.92, 0.18), maneMat));
    mane.position.set(0.62, 1.98, 0);
    mane.rotation.z = -0.35;
    const tail = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.85, 0.22), maneMat));
    tail.position.set(-1.08, 1.28, 0);
    tail.rotation.z = -0.42;
    const headRig = new THREE.Group();
    headRig.position.set(0.68, 1.55, 0);
    for (const part of [neck, hHead, snout, earL, earR, hEyeL, hEyeR, mane]) {
      part.position.sub(headRig.position);
      headRig.add(part);
    }
    addVoxelDetails(headRig, leatherMat, [
      [0.20, 0.36, 0.51, 0.89, 0.51, 0, 0, 0, -0.22],
      [0.33, 0.09, 0.58, 0.49, 0.80, 0, 0, 0, -0.22],
      [0.075, 0.38, 0.075, 0.61, 0.65, 0.28, 0, 0, 0.22],
      [0.075, 0.38, 0.075, 0.61, 0.65, -0.28, 0, 0, 0.22],
    ]);
    addVoxelDetails(headRig, armorMat, [[0.40, 0.13, 0.51, 0.53, 0.96, 0, 0, 0, -0.22]], true);
    addVoxelDetails(headRig, armorMat, [[0.09, 0.28, 0.43, 0.99, 0.58, 0, 0, 0, -0.24]], true);
    addVoxelDetails(headRig, maneMat, [[0.39, 0.23, 0.23, 0.01, 0.87, 0, 0, 0, 0.64]], true);
    addVoxelDetails(headRig, hoofMat, [[0.06, 0.09, 0.09, 1.08, 0.50, 0.12], [0.06, 0.09, 0.09, 1.08, 0.50, -0.12]]);
    addVoxelDetails(headRig, ironMat, [[0.12, 0.13, 0.10, 0.92, 0.53, 0.27], [0.12, 0.13, 0.10, 0.92, 0.53, -0.27]]);
    const tailRig = new THREE.Group(); tailRig.position.set(-0.92, 1.4, 0);
    tail.position.set(-0.16, -0.12, 0);
    tailRig.add(tail);
    addVoxelDetails(tailRig, maneMat, [[0.35, 0.40, 0.24, -0.28, -0.52, 0, 0, 0, -0.48]], true);
    bodyRoot.add(headRig, tailRig);

    // 4 Blocky Minecraft Horse Legs anchored cleanly at y = 0
    const legs = [];
    const knees = [];
    [
      [0.68, 0.3],
      [0.68, -0.3],
      [-0.68, 0.3],
      [-0.68, -0.3],
    ].forEach(([lx, lz]) => {
      const hip = new THREE.Group();
      hip.position.set(lx, 0.86, lz);
      const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.30, 0.46, 0.30), horseMat));
      upper.position.y = -0.23;
      const knee = new THREE.Group();
      knee.position.y = -0.46;
      const lower = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.28, 0.24), horseMat));
      lower.position.y = -0.14;
      const hoof = enableShadow(new THREE.Mesh(getBoxGeo(0.30, 0.14, 0.31), hoofMat));
      hoof.position.set(0.035, -0.33, 0);
      knee.add(lower, hoof);
      hip.add(upper, knee);
      bodyRoot.add(hip);
      legs.push(hip);
      knees.push(knee);
    });

    // Voxel Knight Rider seated in saddle
    const rider = new THREE.Group();
    rider.position.set(-0.1, 1.72, 0);
    const rTorso = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.76, 0.66), primaryMat));
    rTorso.position.y = 0.42;
    const rChest = enableShadow(new THREE.Mesh(getBoxGeo(0.45, 0.56, 0.72), armorMat));
    rChest.position.y = 0.46;
    const rHead = createMinecraftHead(c.faceTex, c.hair, 0.58);
    rHead.position.y = 1.1;
    const rHelm = enableShadow(new THREE.Mesh(getBoxGeo(0.66, 0.24, 0.66), armorMat));
    rHelm.position.y = 1.36;
    const rPlume = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.24, 0.16), primaryMat));
    rPlume.position.set(-0.14, 1.56, 0);
    const cape = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.92, 0.58), secondaryMat));
    cape.position.set(-0.34, 0.44, 0);
    cape.rotation.z = 0.35;
    rider.add(rTorso, rChest, rHead, rHelm, rPlume, cape);
    for (const s of [-1, 1]) {
      addVoxelDetails(rider, armorMat, [
        [0.31, 0.35, 0.28, 0, 0.04, s * 0.46, s * 0.15, 0, -0.28],
        [0.36, 0.27, 0.24, 0.14, -0.21, s * 0.48, 0, 0, -0.15],
        [0.30, 0.23, 0.29, 0, 0.64, s * 0.42],
      ], true);
      addVoxelDetails(rider, bootsMat, [[0.32, 0.16, 0.26, 0.19, -0.38, s * 0.51]]);
      addVoxelDetails(rider, goldMat, [[0.34, 0.06, 0.27, 0.18, -0.46, s * 0.53]]);
    }
    addVoxelDetails(rider, ironMat, [[0.12, 0.12, 0.63, 0.29, 1.15, 0], [0.12, 0.18, 0.14, 0.30, 1.03, 0]]);
    addVoxelDetails(rider, primaryMat, [[0.34, 0.18, 0.15, -0.54, 1.47, 0, 0, 0, 0.32]], true);

    // Blocky jousting lance + wool pennant
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.16, 0.46, 0.46);
    const lance = enableShadow(new THREE.Mesh(getBoxGeo(3.2, 0.14, 0.14), oakMat));
    lance.position.x = 1.25;
    const guard = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.42, 0.42), armorMat));
    guard.position.x = 0.34;
    const tip = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.22, 0.22), ironMat));
    tip.position.x = 3.05;
    const pennant = new THREE.Mesh(
      getBoxGeo(0.88, 0.4, 0.06),
      voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9 })
    );
    pennant.position.set(2.2, -0.26, 0);
    weaponPivot.add(lance, guard, tip, pennant);
    addVoxelDetails(weaponPivot, armorMat, [[0.24, 0.25, 0.25, 0.63, 0, 0], [0.24, 0.20, 0.20, 2.66, 0, 0]]);
    addVoxelDetails(weaponPivot, skinMat, [[0.24, 0.24, 0.24, 0.02, 0, 0]]);
    rider.add(weaponPivot);

    bodyRoot.add(rider);
    parts.legs = legs;
    parts.knees = knees;
    parts.horseHead = headRig;
    parts.horseTail = tailRig;
    parts.rider = rider;
    parts.cape = cape;
    parts.weaponPivot = weaponPivot;
    parts.pennant = pennant;
  } else if (role === Role.Mage) {
    // MINECRAFT ARCH-MAGE / WIZARD: Ornate pixel-art robes, layered shoulder mantle,
    // flowing 2-segment cape, 4-tier crooked pointed wizard hat, cradled-crystal staff, & floating grimoire
    const robeMat = voxelMat(c.primary, { tex: c.mageRobeTex, roughness: 0.9 });
    const hatMat = voxelMat(c.secondary, { tex: c.mageHatTex, roughness: 0.92 });
    const innerTunicMat = voxelMat(side === 0 ? 0x0f172a : 0x260b10, { roughness: 0.94 });
    const bookCoverMat = voxelMat(c.secondary, { tex: c.bookCoverTex, roughness: 0.85 });
    const pageMat = voxelMat(0xfef3c7, { tex: 'spellbookPages', roughness: 0.92 });
    const crystalMat = voxelMat(c.magic, {
      tex: 'enchantGlow',
      emissive: c.magic,
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    const crystalCoreMat = getBasicMat('crystal_core_mat', { color: 0xffffff });
    const crystalShellMat = getBasicMat(`crystal_shell_${side}`, {
      color: c.magic,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    feedbackMats.add(robeMat);
    feedbackMats.add(hatMat);

    // Grounded legs tucked cleanly inside layered flared robe skirt
    const { legL, legR } = addSteveLegs(innerTunicMat, bootsMat);

    // Flared layered robe skirt panels (front split + sides + back with gold hem)
    const skirtGroup = new THREE.Group();
    const skirtBack = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.78, 0.78), robeMat));
    skirtBack.position.set(-0.22, 0.44, 0);
    skirtBack.rotation.z = -0.14;
    const skirtSideL = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.76, 0.12), robeMat));
    skirtSideL.position.set(0, 0.44, 0.36);
    skirtSideL.rotation.x = -0.1;
    const skirtSideR = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.76, 0.12), robeMat));
    skirtSideR.position.set(0, 0.44, -0.36);
    skirtSideR.rotation.x = 0.1;
    const skirtFrontL = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.74, 0.28), robeMat));
    skirtFrontL.position.set(0.22, 0.45, 0.22);
    skirtFrontL.rotation.z = 0.1;
    const skirtFrontR = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.74, 0.28), robeMat));
    skirtFrontR.position.set(0.22, 0.45, -0.22);
    skirtFrontR.rotation.z = 0.1;
    const hemL = new THREE.Mesh(getBoxGeo(0.6, 0.08, 0.14), goldMat);
    hemL.position.set(0, 0.09, 0.39);
    const hemR = hemL.clone();
    hemR.position.z = -0.39;
    skirtGroup.add(skirtBack, skirtSideL, skirtSideR, skirtFrontL, skirtFrontR, hemL, hemR);
    addVoxelDetails(skirtGroup, goldMat, [
      [0.04, 0.42, 0.05, 0.294, 0.48, 0.22], [0.04, 0.42, 0.05, 0.294, 0.48, -0.22],
      [0.05, 0.05, 0.25, 0.25, 0.13, 0.22], [0.05, 0.05, 0.25, 0.25, 0.13, -0.22],
    ]);
    bodyRoot.add(skirtGroup);

    // Ornate embroidered torso + waist sash + glowing gem buckle
    const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.82, 0.68), robeMat));
    torso.position.y = 1.22;
    const belt = new THREE.Mesh(getBoxGeo(0.48, 0.13, 0.74), goldMat);
    belt.position.y = 0.88;
    const beltGem = new THREE.Mesh(getBoxGeo(0.08, 0.14, 0.14), crystalMat);
    beltGem.position.set(0.24, 0.88, 0);
    bodyRoot.add(torso, belt, beltGem);
    addVoxelDetails(bodyRoot, hatMat, [[0.11, 0.6, 0.29, 0.24, 1.23, 0]], true);
    addVoxelDetails(bodyRoot, goldMat, [[0.055, 0.32, 0.06, 0.30, 1.26, 0], [0.055, 0.06, 0.25, 0.30, 1.26, 0], [0.055, 0.09, 0.09, 0.30, 1.45, 0]]);

    // Layered shoulder mantle / pauldron capelet + raised mystic collar
    const mantle = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.2, 0.9), hatMat));
    mantle.position.y = 1.56;
    const mantleTrim = new THREE.Mesh(getBoxGeo(0.58, 0.06, 0.94), goldMat);
    mantleTrim.position.y = 1.46;
    const collarBack = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.34, 0.68), hatMat));
    collarBack.position.set(-0.26, 1.76, 0);
    collarBack.rotation.z = -0.18;
    const collarGold = new THREE.Mesh(getBoxGeo(0.16, 0.06, 0.7), goldMat);
    collarGold.position.set(-0.29, 1.92, 0);
    bodyRoot.add(mantle, mantleTrim, collarBack, collarGold);

    // Swaying 2-segment back cape
    const capeTop = new THREE.Group();
    capeTop.position.set(-0.24, 1.56, 0);
    const capeUpperMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.72, 0.64), hatMat));
    capeUpperMesh.position.set(-0.08, -0.36, 0);
    capeUpperMesh.rotation.z = -0.14;
    const capeBot = new THREE.Group();
    capeBot.position.set(-0.14, -0.7, 0);
    const capeLowerMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.66, 0.72), hatMat));
    capeLowerMesh.position.set(-0.06, -0.33, 0);
    capeLowerMesh.rotation.z = -0.12;
    const capeHem = new THREE.Mesh(getBoxGeo(0.12, 0.09, 0.74), goldMat);
    capeHem.position.set(-0.1, -0.64, 0);
    capeBot.add(capeLowerMesh, capeHem);
    capeTop.add(capeUpperMesh, capeBot);
    addVoxelDetails(capeTop, goldMat, [[0.05, 0.34, 0.06, -0.13, -0.27, 0], [0.05, 0.06, 0.35, -0.13, -0.27, 0]]);
    addVoxelDetails(capeBot, goldMat, [[0.05, 0.40, 0.05, -0.12, -0.3, 0.28], [0.05, 0.40, 0.05, -0.12, -0.3, -0.28]]);
    bodyRoot.add(capeTop);

    // Refined Arch-Mage Head (crisp 16x16 shaded face, glowing eyes, trimmed wizard beard — no villager nose)
    const head = createMinecraftHead(c.mageFaceTex, c.hair, 0.58);
    head.position.y = 1.94;
    bodyRoot.add(head);

    // Iconic Multi-Tiered Crooked Pointed Wizard Hat (brim + gold trim + band/buckle + 4 tapering tiers)
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 2.22, 0);
    const hatBrim = enableShadow(new THREE.Mesh(getBoxGeo(1.12, 0.1, 1.12), hatMat));
    const hatBrimTrim = new THREE.Mesh(getBoxGeo(1.16, 0.05, 1.16), goldMat);
    hatBrimTrim.position.y = -0.02;
    const hatBand = enableShadow(new THREE.Mesh(getBoxGeo(0.73, 0.2, 0.73), primaryMat));
    hatBand.position.y = 0.12;
    const hatBuckle = new THREE.Mesh(getBoxGeo(0.08, 0.18, 0.22), goldMat);
    hatBuckle.position.set(0.35, 0.12, 0);
    const hatBuckleGem = new THREE.Mesh(getBoxGeo(0.1, 0.1, 0.1), crystalMat);
    hatBuckleGem.position.set(0.36, 0.12, 0);

    const tier1 = enableShadow(new THREE.Mesh(getBoxGeo(0.58, 0.34, 0.58), hatMat));
    tier1.position.set(-0.04, 0.34, 0);
    tier1.rotation.z = 0.1;
    const tier2 = enableShadow(new THREE.Mesh(getBoxGeo(0.44, 0.34, 0.44), hatMat));
    tier2.position.set(-0.13, 0.64, 0);
    tier2.rotation.z = 0.24;
    const tier3 = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.32, 0.3), hatMat));
    tier3.position.set(-0.26, 0.92, 0);
    tier3.rotation.z = 0.42;
    const tier4 = enableShadow(new THREE.Mesh(getBoxGeo(0.18, 0.26, 0.18), hatMat));
    tier4.position.set(-0.42, 1.12, 0);
    tier4.rotation.z = 0.68;
    const hatTipGem = new THREE.Mesh(getBoxGeo(0.19, 0.19, 0.19), crystalMat);
    hatTipGem.rotation.z = Math.PI / 4;
    hatTipGem.position.set(-0.54, 1.18, 0);

    hatGroup.add(hatBrim, hatBrimTrim, hatBand, hatBuckle, hatBuckleGem, tier1, tier2, tier3, tier4, hatTipGem);
    bodyRoot.add(hatGroup);
    addVoxelDetails(hatGroup, goldMat, [
      [0.16, 0.06, 0.07, -0.43, 0.12, 0.36], [0.07, 0.06, 0.16, -0.48, 0.12, 0.31],
      [0.16, 0.06, 0.07, -0.43, 0.12, -0.36], [0.07, 0.06, 0.16, -0.48, 0.12, -0.31],
    ]);

    // Wide cuffed wizard sleeves (Left: grimoire hand; Right: staff hand)
    function createWizardArm(zPos) {
      const arm = new THREE.Group();
      arm.position.set(0, 1.52, zPos);
      const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.38, 0.28), robeMat));
      upper.position.y = -0.19;
      const cuff = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.28, 0.34), robeMat));
      cuff.position.y = -0.48;
      const cuffTrim = new THREE.Mesh(getBoxGeo(0.36, 0.07, 0.36), goldMat);
      cuffTrim.position.y = -0.6;
      const hand = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.2, 0.22), skinMat));
      hand.position.y = -0.7;
      arm.add(upper, cuff, cuffTrim, hand);
      return arm;
    }

    const armL = createWizardArm(0.5);
    armL.rotation.z = 0.55;
    const armR = createWizardArm(-0.5);
    armR.rotation.z = 0.42;
    bodyRoot.add(armL, armR);

    // High-Detail Enchanted Staff (Right Hand: dark oak + gold ferrules + forked cradle + levitating crystal)
    const staffPivot = new THREE.Group();
    staffPivot.position.set(0.42, 1.16, -0.5);
    const staff = enableShadow(new THREE.Mesh(getBoxGeo(0.11, 2.55, 0.11), darkWoodMat));
    staff.position.y = 0.18;
    const ferruleBot = new THREE.Mesh(getBoxGeo(0.15, 0.12, 0.15), goldMat);
    ferruleBot.position.y = -1.04;
    const ferruleMid = new THREE.Mesh(getBoxGeo(0.15, 0.1, 0.15), goldMat);
    ferruleMid.position.y = 0.32;
    const ferruleTop = new THREE.Mesh(getBoxGeo(0.17, 0.14, 0.17), goldMat);
    ferruleTop.position.y = 1.38;

    // Forked / cradled golden staff head
    const cradleBase = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.54), goldMat));
    cradleBase.position.y = 1.5;
    const prongL = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.48, 0.12), goldMat));
    prongL.position.set(0, 1.78, 0.28);
    const prongR = prongL.clone();
    prongR.position.z = -0.28;
    const prongTipL = new THREE.Mesh(getBoxGeo(0.1, 0.12, 0.16), goldMat);
    prongTipL.position.set(0, 2.04, 0.22);
    const prongTipR = prongTipL.clone();
    prongTipR.position.z = -0.22;

    // Levitating rotating crystal cube (bright inner core + enchanted middle + translucent shell)
    const crystal = new THREE.Group();
    crystal.position.y = 1.82;
    const crystalCore = new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.18), crystalCoreMat);
    const crystalInner = new THREE.Mesh(getBoxGeo(0.28, 0.28, 0.28), crystalMat);
    const crystalShell = new THREE.Mesh(getBoxGeo(0.4, 0.4, 0.4), crystalShellMat);
    crystal.add(crystalCore, crystalInner, crystalShell);
    const runeHalo = new THREE.Group();
    runeHalo.position.y = 1.82;
    addVoxelDetails(runeHalo, crystalMat, [
      [0.32, 0.035, 0.045, 0, 0, 0.46], [0.32, 0.035, 0.045, 0, 0, -0.46],
      [0.045, 0.035, 0.32, 0.46, 0, 0], [0.045, 0.035, 0.32, -0.46, 0, 0],
    ]);
    runeHalo.visible = false;

    staffPivot.add(
      staff,
      ferruleBot,
      ferruleMid,
      ferruleTop,
      cradleBase,
      prongL,
      prongR,
      prongTipL,
      prongTipR,
      crystal,
      runeHalo
    );
    bodyRoot.add(staffPivot);

    // Off-Hand Floating Minecraft Enchanted Grimoire (Left Hand)
    const bookPivot = new THREE.Group();
    bookPivot.position.set(0.48, 1.24, 0.54);
    bookPivot.rotation.set(0.18, -0.35, -0.28);

    const bookSpine = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.08, 0.12), bookCoverMat));
    const coverL = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.06, 0.34), bookCoverMat));
    coverL.position.set(0, 0.06, 0.18);
    coverL.rotation.x = 0.32;
    const coverR = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.06, 0.34), bookCoverMat));
    coverR.position.set(0, 0.06, -0.18);
    coverR.rotation.x = -0.32;
    const pagesL = new THREE.Mesh(getBoxGeo(0.34, 0.06, 0.28), pageMat);
    pagesL.position.set(0, 0.1, 0.16);
    pagesL.rotation.x = 0.32;
    const pagesR = new THREE.Mesh(getBoxGeo(0.34, 0.06, 0.28), pageMat);
    pagesR.position.set(0, 0.1, -0.16);
    pagesR.rotation.x = -0.32;
    const bookRune = new THREE.Mesh(getBoxGeo(0.11, 0.11, 0.11), crystalMat);
    bookRune.position.set(0, 0.28, 0);

    const bookLeft = new THREE.Group();
    const bookRight = new THREE.Group();
    bookLeft.add(coverL, pagesL);
    bookRight.add(coverR, pagesR);
    addVoxelDetails(bookLeft, goldMat, [[0.20, 0.025, 0.035, 0, 0.14, 0.19], [0.035, 0.025, 0.12, 0, 0.14, 0.19]]);
    addVoxelDetails(bookRight, crystalMat, [[0.15, 0.025, 0.035, 0, 0.14, -0.19], [0.035, 0.025, 0.12, 0, 0.14, -0.19]]);
    bookPivot.add(bookSpine, bookLeft, bookRight, bookRune);
    bodyRoot.add(bookPivot);

    // 3 Delicate Orbiting Pixel Rune Motes
    const motes = [];
    for (let i = 0; i < 3; i++) {
      const mSize = i === 0 ? 0.13 : 0.1;
      const mote = new THREE.Mesh(getBoxGeo(mSize, mSize, mSize), crystalMat);
      bodyRoot.add(mote);
      motes.push(mote);
    }

    parts.legL = legL;
    parts.legR = legR;
    parts.armL = armL;
    parts.armR = armR;
    parts.capeTop = capeTop;
    parts.capeBot = capeBot;
    parts.hatGroup = hatGroup;
    parts.staffPivot = staffPivot;
    parts.crystal = crystal;
    parts.crystalShell = crystalShell;
    parts.crystalMat = crystalMat;
    parts.runeHalo = runeHalo;
    parts.bookPivot = bookPivot;
    parts.bookRune = bookRune;
    parts.bookLeft = bookLeft;
    parts.bookRight = bookRight;
    parts.skirtGroup = skirtGroup;
    parts.head = head;
    parts.motes = motes;
  } else if (role === Role.Priest) {
    // MINECRAFT HOLY PRIEST: Bright ivory/white & gold robe, radiant halo, golden holy staff
    const ivoryMat = voxelMat(0xf8fafc, { roughness: 0.86 });
    const whiteTrimMat = voxelMat(0xfef9c3, { roughness: 0.72, metalness: 0.15 });
    const holyGoldMat = voxelMat(0xfde047, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65,
    });
    const holyCrystalMat = voxelMat(0xfef9c3, {
      emissive: 0xfde047,
      emissiveIntensity: 1.9,
      roughness: 0.15,
      unique: true,
    });
    const haloMat = getBasicMat('priest_halo_mat', {
      color: 0xfde047,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    feedbackMats.add(ivoryMat);

    // Legs tucked neatly under flared ivory robe
    const { legL, legR } = addSteveLegs(ivoryMat, goldMat);

    // Flared white/gold clerical robe skirt
    const skirtGroup = new THREE.Group();
    const skirtCore = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.78, 0.72), ivoryMat));
    skirtCore.position.y = 0.44;
    const skirtHem = new THREE.Mesh(getBoxGeo(0.6, 0.09, 0.76), goldMat);
    skirtHem.position.y = 0.09;
    const stoleFront = new THREE.Mesh(getBoxGeo(0.06, 0.72, 0.2), primaryMat);
    stoleFront.position.set(0.28, 0.46, 0);
    const stoleTrim = new THREE.Mesh(getBoxGeo(0.07, 0.08, 0.22), goldMat);
    stoleTrim.position.set(0.28, 0.12, 0);
    skirtGroup.add(skirtCore, skirtHem, stoleFront, stoleTrim);
    bodyRoot.add(skirtGroup);

    // Ivory torso + gold shoulder mantle + team stole
    const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.82, 0.68), ivoryMat));
    torso.position.y = 1.22;
    const chestStole = new THREE.Mesh(getBoxGeo(0.46, 0.76, 0.2), primaryMat);
    chestStole.position.y = 1.22;
    const belt = new THREE.Mesh(getBoxGeo(0.48, 0.12, 0.74), goldMat);
    belt.position.y = 0.88;
    const mantle = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.2, 0.86), whiteTrimMat));
    mantle.position.y = 1.56;
    const mantleTrim = new THREE.Mesh(getBoxGeo(0.58, 0.06, 0.9), goldMat);
    mantleTrim.position.y = 1.46;
    bodyRoot.add(torso, chestStole, belt, mantle, mantleTrim);

    // Head with soft white hood/veil & radiant floating gold halo behind it
    const head = createMinecraftHead(c.faceTex, c.hair, 0.54);
    head.position.y = 1.92;
    const veil = enableShadow(new THREE.Mesh(getBoxGeo(0.58, 0.34, 0.6), ivoryMat));
    veil.position.set(-0.04, 0.18, 0);
    const circlet = new THREE.Mesh(getBoxGeo(0.62, 0.07, 0.62), goldMat);
    circlet.position.set(0, 0.18, 0);
    head.add(veil, circlet);
    bodyRoot.add(head);

    const haloGroup = new THREE.Group();
    haloGroup.position.set(-0.26, 2.08, 0);
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8;
      const seg = new THREE.Mesh(getBoxGeo(0.06, 0.12, 0.12), haloMat);
      seg.position.set(0, Math.sin(ang) * 0.42, Math.cos(ang) * 0.42);
      haloGroup.add(seg);
    }
    bodyRoot.add(haloGroup);

    // Arms with wide ivory sleeves
    function createPriestArm(zPos) {
      const arm = new THREE.Group();
      arm.position.set(0, 1.52, zPos);
      const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.26, 0.38, 0.26), ivoryMat));
      upper.position.y = -0.19;
      const cuff = enableShadow(new THREE.Mesh(getBoxGeo(0.32, 0.24, 0.32), whiteTrimMat));
      cuff.position.y = -0.46;
      const cuffTrim = new THREE.Mesh(getBoxGeo(0.34, 0.06, 0.34), goldMat);
      cuffTrim.position.y = -0.58;
      const hand = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.2, 0.2), skinMat));
      hand.position.y = -0.68;
      arm.add(upper, cuff, cuffTrim, hand);
      return arm;
    }
    const armL = createPriestArm(0.46);
    const armR = createPriestArm(-0.46);
    bodyRoot.add(armL, armR);

    // Golden Holy Staff with radiant cross/sunburst crystal
    const staffPivot = new THREE.Group();
    staffPivot.position.set(0.36, 1.16, -0.48);
    const staffShaft = enableShadow(new THREE.Mesh(getBoxGeo(0.11, 2.0, 0.11), ivoryMat));
    staffShaft.position.y = 0.25;
    const staffBandTop = new THREE.Mesh(getBoxGeo(0.15, 0.12, 0.15), holyGoldMat);
    staffBandTop.position.y = 1.24;
    const crossV = new THREE.Mesh(getBoxGeo(0.1, 0.62, 0.1), holyGoldMat);
    crossV.position.y = 1.62;
    const crossH = new THREE.Mesh(getBoxGeo(0.1, 0.1, 0.48), holyGoldMat);
    crossH.position.y = 1.68;
    const crystal = new THREE.Mesh(getBoxGeo(0.2, 0.2, 0.2), holyCrystalMat);
    crystal.rotation.set(Math.PI / 4, Math.PI / 4, 0);
    crystal.position.y = 1.68;
    staffPivot.add(staffShaft, staffBandTop, crossV, crossH, crystal);
    bodyRoot.add(staffPivot);

    parts.legL = legL;
    parts.legR = legR;
    parts.armL = armL;
    parts.armR = armR;
    parts.skirtGroup = skirtGroup;
    parts.head = head;
    parts.haloGroup = haloGroup;
    parts.staffPivot = staffPivot;
    parts.crystal = crystal;
    parts.crystalMat = holyCrystalMat;
  } else {
    // MINECRAFT VOXEL DRAGON RIDER: Blocky Team Drake + Voxel Dragon Knight
    const drakeGroup = new THREE.Group();
    drakeGroup.scale.setScalar(1.18);
    bodyRoot.add(drakeGroup);

    const drakeMat = voxelMat(c.primary, { tex: c.drakeTex, roughness: 0.88 });
    const drakeDarkMat = registerSideColorMat(side, voxelMat(c.secondary, { roughness: 0.92 }), 'secondary');
    const drakeBellyMat = registerSideColorMat(side, voxelMat(side === 0 ? 0x93c5fd : 0xf59e0b, { roughness: 0.85 }), 'accent');
    const membraneMat = registerSideColorMat(side, voxelMat(side === 0 ? 0x438fff : 0xe94235, {
      roughness: 0.88,
      side: 'd',
    }), 'primary');
    const spineMat = voxelMat(PALETTE.enderSpine, { roughness: 0.85 });
    const eyeMat = voxelMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 2.4, roughness: 0.2 });

    // Blocky drake torso + belly plates + dorsal spine cubes
    const torso = enableShadow(new THREE.Mesh(getBoxGeo(2.55, 1.05, 1.15), drakeMat));
    torso.position.set(-0.05, 0.24, 0);
    drakeGroup.add(torso);

    for (let i = 0; i < 5; i++) {
      const plate = new THREE.Mesh(getBoxGeo(0.42, 0.18, 0.86), drakeBellyMat);
      plate.position.set(0.84 - i * 0.44, -0.32, 0);
      drakeGroup.add(plate);
    }
    for (let i = 0; i < 5; i++) {
      const sp = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.34, 0.22), spineMat));
      sp.position.set(0.85 - i * 0.45, 0.92, 0);
      drakeGroup.add(sp);
    }
    for (const s of [-1, 1]) {
      addVoxelDetails(drakeGroup, drakeDarkMat, [[0.53, 0.52, 0.16, 0.83, 0.31, s * 0.58, 0, 0, 0.15], [0.52, 0.41, 0.15, -0.84, 0.25, s * 0.58, 0, 0, -0.17]], true);
    }

    // 2-segment blocky neck + cubic head + hinged jaw
    const neck1 = new THREE.Group();
    neck1.position.set(1.18, 0.45, 0);
    const n1Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.82, 0.62, 0.62), drakeMat));
    n1Mesh.position.set(0.38, 0.16, 0);
    const n1Spine = new THREE.Mesh(getBoxGeo(0.26, 0.24, 0.2), spineMat);
    n1Spine.position.set(0.38, 0.56, 0);
    neck1.add(n1Mesh, n1Spine);

    const neck2 = new THREE.Group();
    neck2.position.set(0.76, 0.3, 0);
    const n2Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.74, 0.54, 0.56), drakeMat));
    n2Mesh.position.set(0.34, 0.08, 0);
    neck2.add(n2Mesh);

    const head = new THREE.Group();
    head.position.set(0.7, 0.12, 0);
    const skull = enableShadow(new THREE.Mesh(getBoxGeo(0.84, 0.62, 0.68), drakeMat));
    skull.position.set(0.28, 0.08, 0);
    const snout = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.36, 0.52), drakeMat));
    snout.position.set(0.95, 0.06, 0);
    const nostrilL = new THREE.Mesh(getBoxGeo(0.14, 0.1, 0.12), drakeDarkMat);
    nostrilL.position.set(1.16, 0.28, 0.14);
    const nostrilR = nostrilL.clone();
    nostrilR.position.z = -0.14;
    const eyeL = new THREE.Mesh(getBoxGeo(0.2, 0.14, 0.06), eyeMat);
    eyeL.position.set(0.46, 0.2, 0.36);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.36;
    const hornL = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.16, 0.16), spineMat));
    hornL.position.set(-0.18, 0.44, 0.22);
    hornL.rotation.z = 0.35;
    const hornR = hornL.clone();
    hornR.position.z = -0.22;

    const jawPivot = new THREE.Group();
    jawPivot.position.set(0.24, -0.18, 0);
    const jawMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.98, 0.2, 0.48), drakeBellyMat));
    jawMesh.position.set(0.46, -0.04, 0);
    jawPivot.add(jawMesh);

    const breathGroup = new THREE.InstancedMesh(getBoxGeo(1, 1, 1), new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), DRAGON_BREATH_BLOCKS);
    breathGroup.position.set(1.30, -0.15, 0);
    breathGroup.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    breathGroup.frustumCulled = false;
    breathGroup.visible = false;

    head.add(skull, snout, nostrilL, nostrilR, eyeL, eyeR, hornL, hornR, jawPivot, breathGroup);
    const fangMat = voxelMat(0xe2e8f0, { roughness: 0.55 });
    for (const s of [-1, 1]) {
      addVoxelDetails(head, spineMat, [[0.28, 0.13, 0.20, 0.20, 0.31, 0.36 * s], [0.36, 0.17, 0.18, -0.02, 0.49, 0.28 * s, 0, 0, 0.48]], true);
      addVoxelDetails(head, fangMat, [[0.12, 0.18, 0.10, 0.91, -0.16, 0.23 * s], [0.12, 0.16, 0.10, 1.16, -0.13, 0.19 * s]]);
      addVoxelDetails(jawPivot, fangMat, [[0.11, 0.15, 0.10, 0.72, 0.08, 0.21 * s]]);
    }
    neck2.add(head);
    neck1.add(neck2);
    drakeGroup.add(neck1);

    // Hinged 2-joint blocky voxel wings
    function buildVoxelWing(sign) {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.42, 0.64, sign * 0.58);
      const innerBone = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.24, 1.65), drakeDarkMat));
      innerBone.position.set(0.12, 0.04, sign * 0.82);
      shoulder.add(innerBone);
      addWingWeb(shoulder, membraneMat, sign, 1.9, 1.65, 0.15, 0, [0.65, 0.82, 1, 0.91, 0.83]);
      addVoxelDetails(shoulder, drakeDarkMat, [[0.11, 0.10, 1.56, -0.52, 0.06, sign * 0.79, 0, sign * -0.55], [0.18, 0.12, 0.28, -1.13, 0.0, sign * 1.1]]);

      const outer = new THREE.Group();
      outer.position.set(0.12, 0.04, sign * 1.64);
      const outerBone = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.18, 2.35), drakeDarkMat));
      outerBone.position.set(0.06, 0, sign * 1.18);
      outer.add(outerBone);
      addVoxelDetails(outer, trimMat, [
        [0.24, 0.2, 0.36, 0.06, 0, sign * 1.92],
        [0.42, 0.12, 0.19, -0.23, -0.02, sign * 1.78, 0, sign * -0.48],
      ]);
      addWingWeb(outer, membraneMat, sign, 1.72, 2.38, 0.1, -0.02, [1, 0.94, 0.72, 0.77, 0.57, 0.35, 0.17]);
      addVoxelDetails(outer, drakeDarkMat, [[0.11, 0.11, 1.62, -0.55, 0.04, sign * 0.67, 0, sign * -0.58], [0.10, 0.10, 1.45, -0.28, 0.04, sign * 1.68, 0, sign * -0.38]]);
      addVoxelDetails(outer, spineMat, [[0.32, 0.16, 0.22, 0.12, 0.04, sign * 2.33, 0, sign * 0.7], [0.22, 0.14, 0.18, -1.08, 0.03, sign * 1.34]], true);
      shoulder.add(outer);
      return { shoulder, outer };
    }

    const wingL = buildVoxelWing(1);
    const wingR = buildVoxelWing(-1);
    drakeGroup.add(wingL.shoulder, wingR.shoulder);

    // 3-segment articulated blocky tail
    const tail1 = new THREE.Group();
    tail1.position.set(-1.32, 0.2, 0);
    const t1Mesh = enableShadow(new THREE.Mesh(getBoxGeo(1.0, 0.58, 0.62), drakeMat));
    t1Mesh.position.x = -0.48;
    tail1.add(t1Mesh);

    const tail2 = new THREE.Group();
    tail2.position.set(-0.98, 0, 0);
    const t2Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.44, 0.46), drakeMat));
    t2Mesh.position.x = -0.46;
    tail2.add(t2Mesh);

    const tail3 = new THREE.Group();
    tail3.position.set(-0.94, 0, 0);
    const t3Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.85, 0.3, 0.32), drakeMat));
    t3Mesh.position.x = -0.42;
    const spade = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.16, 0.68), drakeBellyMat));
    spade.position.x = -0.92;
    tail3.add(t3Mesh, spade);
    addVoxelDetails(tail1, spineMat, [[0.28, 0.28, 0.17, -0.47, 0.36, 0]], true);
    addVoxelDetails(tail2, spineMat, [[0.25, 0.24, 0.15, -0.43, 0.29, 0]], true);
    addVoxelDetails(tail3, drakeDarkMat, [[0.31, 0.15, 0.38, -1.18, 0.02, 0]], true);
    tail2.add(tail3);
    tail1.add(tail2);
    drakeGroup.add(tail1);

    // Tucked blocky hind legs
    const drakeLegs = [];
    [-1, 1].forEach((sz) => {
      const leg = new THREE.Group();
      leg.position.set(-0.78, -0.22, sz * 0.52);
      const thigh = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 0.52, 0.28), drakeDarkMat));
      thigh.rotation.z = 0.38;
      const shin = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.48, 0.24), drakeMat));
      shin.position.set(-0.18, -0.36, 0);
      shin.rotation.z = -0.45;
      leg.add(thigh, shin);
      addVoxelDetails(leg, fangMat, [[0.22, 0.08, 0.075, -0.08, -0.60, -0.09], [0.24, 0.08, 0.075, -0.07, -0.60, 0.09]]);
      drakeGroup.add(leg);
      drakeLegs.push(leg);
    });

    // Voxel Dragon Knight Rider
    const saddle = enableShadow(new THREE.Mesh(getBoxGeo(0.82, 0.18, 0.78), leatherMat));
    saddle.position.set(0.02, 0.82, 0);
    drakeGroup.add(saddle);

    const rider = new THREE.Group();
    rider.position.set(0.02, 0.92, 0);
    const rTorso = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.74, 0.66), primaryMat));
    rTorso.position.y = 0.4;
    const rChest = enableShadow(new THREE.Mesh(getBoxGeo(0.44, 0.54, 0.72), armorMat));
    rChest.position.y = 0.44;
    const rHead = createMinecraftHead(c.faceTex, c.hair, 0.56);
    rHead.position.y = 1.06;
    const rHelm = enableShadow(new THREE.Mesh(getBoxGeo(0.64, 0.22, 0.64), armorMat));
    rHelm.position.y = 1.32;
    const wingCrestL = new THREE.Mesh(getBoxGeo(0.16, 0.44, 0.12), goldMat);
    wingCrestL.position.set(-0.08, 1.48, 0.36);
    wingCrestL.rotation.x = 0.45;
    const wingCrestR = wingCrestL.clone();
    wingCrestR.position.z = -0.36;
    wingCrestR.rotation.x = -0.45;

    const cape1 = new THREE.Group();
    cape1.position.set(-0.24, 0.68, 0);
    const c1Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.08, 0.54), secondaryMat));
    c1Mesh.position.set(-0.34, -0.04, 0);
    const cape2 = new THREE.Group();
    cape2.position.set(-0.68, -0.06, 0);
    const c2Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.08, 0.56), secondaryMat));
    c2Mesh.position.set(-0.32, -0.04, 0);
    cape2.add(c2Mesh);
    cape1.add(c1Mesh, cape2);

    const lanceGroup = new THREE.Group();
    lanceGroup.position.set(0.2, 0.44, 0.44);
    const lance = enableShadow(new THREE.Mesh(getBoxGeo(2.7, 0.12, 0.12), oakMat));
    lance.position.x = 1.0;
    const lTip = new THREE.Mesh(getBoxGeo(0.48, 0.2, 0.2), eyeMat);
    lTip.position.x = 2.52;
    const lPennant = new THREE.Mesh(
      getBoxGeo(0.76, 0.32, 0.06),
      voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9 })
    );
    lPennant.position.set(1.9, -0.2, 0);
    lanceGroup.add(lance, lTip, lPennant);

    rider.add(rTorso, rChest, rHead, rHelm, wingCrestL, wingCrestR, cape1, lanceGroup);
    for (const s of [-1, 1]) {
      addVoxelDetails(rider, armorMat, [[0.36, 0.24, 0.30, 0, 0.63, s * 0.42], [0.29, 0.38, 0.26, 0.05, -0.09, s * 0.42, s * 0.2]], true);
      addVoxelDetails(rider, bootsMat, [[0.32, 0.16, 0.24, 0.16, -0.31, s * 0.43]]);
    }
    addVoxelDetails(rider, goldMat, [[0.08, 0.17, 0.62, 0.32, 1.14, 0], [0.10, 0.09, 0.25, 0.34, 1.02, 0]]);
    addVoxelDetails(lanceGroup, armorMat, [[0.28, 0.30, 0.30, 0.24, 0, 0], [0.20, 0.20, 0.20, 2.18, 0, 0]]);
    drakeGroup.add(rider);

    parts.drakeGroup = drakeGroup;
    parts.wingL = wingL;
    parts.wingR = wingR;
    parts.neck1 = neck1;
    parts.neck2 = neck2;
    parts.drakeLegs = drakeLegs;
    parts.lanceGroup = lanceGroup;
    parts.jawPivot = jawPivot;
    parts.breathGroup = breathGroup;
    parts.tail1 = tail1;
    parts.tail2 = tail2;
    parts.tail3 = tail3;
    parts.cape1 = cape1;
    parts.cape2 = cape2;
    parts.lPennant = lPennant;
    parts.rider = rider;
  }

  const hpBar = createHealthBar(
    isTroll ? 3.6 : role === Role.DragonRider ? 2.4 : role === Role.Cavalry ? 1.8 : 1.35,
    0.22,
    side === 0 ? 0x3b82f6 : 0xef4444
  );
  hpBar.position.y = isTroll
    ? 9.0
    : role === Role.DragonRider
      ? 4.2
      : role === Role.Cavalry
        ? 3.75
        : role === Role.Mage
          ? 3.95
          : role === Role.Shield
            ? 3.1
            : 2.95;
  group.add(hpBar);

  batchUnitParts(bodyRoot, parts);

  const flashMeshes = [];
  bodyRoot.traverse((mesh) => {
    if (mesh.isMesh && !Array.isArray(mesh.material) && feedbackMats.has(mesh.material)) {
      flashMeshes.push({ mesh, origMat: mesh.material });
    }
  });

  return {
    group,
    side,
    role,
    isTroll: Boolean(isTroll),
    parts,
    hpBar,
    flashMeshes,
    _flashState: 0,
    animPhase: Math.random() * Math.PI * 2,
    deathProgress: 0,
    deathSoulSpawned: false,
    prevX: null,
  };
}

const throwPivotOffset = new THREE.Vector3();
const TROLL_LANDING_TIME = 0.32;

export function updateUnit(uObj, simUnit, worldPos, time, dt, camera, slopeAngle = 0) {
  const { group, parts, role, side, hpBar, flashMeshes } = uObj;
  const wx = worldPos.x;
  const wy = worldPos.y;
  const wz = worldPos.z;

  group.position.set(wx, wy, wz);
  const groundY = worldPos.groundY ?? wy;
  const altitude = Math.max(0, wy - groundY);
  const sSize = parts.shadowSize ?? 1.25;
  const altScale = 1 / (1 + altitude * 0.04);
  parts.shadowDisc.position.y = groundY - wy + 0.034;
  parts.shadowDisc.scale.set((role === Role.Cavalry ? 1.3 : 1) * sSize * altScale, sSize * 0.72 * altScale, 1);

  const spectating = simUnit.spectating;
  const attackingFromOutside = spectating && (simUnit.drawing || simUnit.attackFlash > 0);
  const toss = simUnit.tornado?.standThrow;
  const trollStandThrow = toss?.active && toss.fromTroll;
  const facing = trollStandThrow ? Math.atan2(laneToWorldZ(toss.startLane) - FRONT_STANDS.z,
    gameToWorldX(toss.standX) - gameToWorldX(toss.startX)) : attackingFromOutside
    ? Math.atan2(wz - laneToWorldZ(simUnit.effectLaneOffset), gameToWorldX(simUnit.effectX) - wx)
    : spectating ? Math.atan2(wz, -wx) : (simUnit.facing ?? (side === 0 ? 1 : -1)) >= 0 ? 0 : Math.PI;
  const alive = simUnit.alive !== false && (simUnit.hp ?? 1) > 0;

  if (!alive) {
    // Keep the fallen silhouette on screen briefly before it shrinks away.
    uObj.deathProgress = Math.min(1, uObj.deathProgress + dt * 1.85);
    const p = uObj.deathProgress;
    const falling = smoothStep(p / 0.62);
    parts.bodyRoot.rotation.x = falling * (side === 0 ? 1.44 : -1.44);
    parts.bodyRoot.rotation.z = falling * -0.32;
    parts.bodyRoot.position.x = 0;
    parts.bodyRoot.position.z = 0;
    parts.bodyRoot.position.y = role === Role.DragonRider ? -2.4 * falling : 0.24 * falling - 0.28 * p;
    const fadeScale = Math.max(0.01, 1 - smoothStep((p - 0.48) / 0.52));
    parts.bodyRoot.scale.setScalar(fadeScale);
    parts.shadowDisc.scale.multiplyScalar(fadeScale);
    hpBar.visible = false;
    if (parts.wardGroup) parts.wardGroup.visible = false;
    if (parts.healCross) parts.healCross.visible = false;
    if (parts.breathGroup) parts.breathGroup.visible = false;
    parts.burnFlame.visible = false;
    if (parts.iceBlock) parts.iceBlock.visible = false;
    if (parts.poisonBubbles) parts.poisonBubbles.visible = false;
    if (parts.slowShackles) parts.slowShackles.visible = false;
    if (parts.earthDebris) parts.earthDebris.visible = false;
    if (parts.atkAura) parts.atkAura.visible = false;
    return;
  }

  // Alive reset
  uObj.deathProgress = 0;
  uObj.deathSoulSpawned = false;
  parts.bodyRoot.scale.setScalar(1);
  const justSpawned = uObj.prevX === null;
  const blend = 1 - Math.exp(-Math.max(0, dt) * 12);
  if (justSpawned) {
    uObj._moveBlend = 0;
    uObj._gaitPhase = uObj.animPhase;
    uObj._wasDrawing = false;
    uObj._drawProgress = 0;
    uObj._bowRecoil = 0;
    uObj._facingYaw = facing;
    uObj._wingPhase = uObj.animPhase;
    uObj._castPhase = uObj.animPhase;
    uObj._castBlend = 0;
    uObj._pitch = 0;
    uObj._trollAirborne = false;
    uObj._trollLanding = 0;
  }
  const turn = THREE.MathUtils.euclideanModulo(facing - uObj._facingYaw + Math.PI, Math.PI * 2) - Math.PI;
  uObj._facingYaw += turn * blend;

  const clampedSlope = Math.max(-0.35, Math.min(0.35, slopeAngle));
  const slopePitch = role === Role.DragonRider ? 0 : role === Role.Cavalry ? clampedSlope : clampedSlope * 0.35;
  const windborne = (simUnit.tornado?.lift ?? 0) > 0;
  const trollBlast = simUnit.blastLiftTimer > 0 && (simUnit.thrownToCastle || simUnit.trollRamLift);
  const tumbling = !uObj.isTroll && role !== Role.DragonRider && (trollStandThrow || trollBlast);
  const throwProgress = trollStandThrow ? toss.standBlend : trollBlast
    ? THREE.MathUtils.clamp(1 - simUnit.blastLiftTimer / (simUnit.blastLiftDuration || 0.42), 0, 1) : 0;
  uObj._trollLanding = uObj._trollAirborne && !tumbling && !windborne ? TROLL_LANDING_TIME :
    Math.max(0, uObj._trollLanding - dt);
  uObj._trollAirborne = tumbling;
  const landing = uObj._trollLanding / TROLL_LANDING_TIME;
  const bracing = landing > 0 ? Math.sin(Math.PI * landing) * landing : 0;
  const tuck = Math.sin(Math.PI * throwProgress);
  const airbornePose = Math.min(1, tuck + bracing);
  const body = parts.bodyRoot;
  if (simUnit.tornado?.dragonHeld) {
    body.rotation.set(Math.sin(time * 8) * 0.12, uObj._facingYaw, Math.sin(time * 6) * 0.18, 'XYZ');
  } else if (tumbling || landing > 0) {
    if (tumbling) {
      uObj._trollSpinDirection = trollStandThrow ? 1 : Math.sign(simUnit.knockbackVelocity * Math.cos(uObj._facingYaw)) || 1;
    }
    const turnover = trollStandThrow || simUnit.thrownToCastle
      ? 2 * Math.PI * smoothStep((throwProgress - 0.12) / 0.84) : 0;
    const pitch = turnover - 0.58 * Math.sin(2 * Math.PI * throwProgress) + bracing * 0.52;
    body.rotation.set(tuck * 0.31, uObj._facingYaw, -uObj._trollSpinDirection * pitch, 'YZX');
  } else if (windborne) {
    const tilt = Math.min(1, simUnit.tornado.lift / 24);
    if ((simUnit.tornado.bossSwoop ?? 0) > 0) {
      const spinRate = simUnit.tornado.swoopSpin || 6.5;
      const tumble = time * spinRate + uObj.animPhase;
      body.rotation.set(
        Math.sin(tumble * 0.65) * 1.05 * tilt,
        uObj._facingYaw + Math.sin(tumble * 0.45) * 1.6 * tilt,
        tumble * tilt,
        'XYZ',
      );
    } else {
      const spin = time * 4 + uObj.animPhase;
      body.rotation.set(Math.sin(spin) * 0.8 * tilt, uObj._facingYaw + Math.sin(spin * 0.7) * 1.1 * tilt,
        Math.cos(spin) * 1.2 * tilt, 'XYZ');
    }
  } else {
    body.rotation.set(0, uObj._facingYaw, Math.cos(uObj._facingYaw) * slopePitch, 'XYZ');
  }
  parts.bodyRoot.position.y = 0;

  const dx = uObj.prevX === null ? 0 : wx - uObj.prevX;
  uObj.prevX = wx;
  const moving = Math.abs(dx) > 0.004 || Math.abs(simUnit.vx ?? 0) > 0.1;

  const frozen = (simUnit.freezeTimer ?? 0) > 0;
  const poisoned = (simUnit.poisonTicks ?? 0) > 0;
  const slowed = (simUnit.slowTimer ?? 0) > 0 || (!frozen && (simUnit.iceSlowTimer ?? 0) > 0);
  const atkBuffed = (simUnit.atkBuffTimer ?? 0) > 0;

  const t = time + uObj.animPhase;
  const galloping = role === Role.Cavalry && (simUnit.chargeDistance ?? 0) >= 16;
  const speed = uObj.isTroll ? 5.4 : role === Role.Cavalry ? (galloping ? 13.5 : 9.4) : 8.2;
  const moveTarget = moving && !frozen && !windborne && !(simUnit.knockbackTimer > 0) && landing === 0 ? 1 : 0;
  uObj._moveBlend += (moveTarget - uObj._moveBlend) * blend;
  if (!frozen) {
    const moveSign = Math.sign((dx || simUnit.vx || 1) * (simUnit.facing ?? (side === 0 ? 1 : -1)));
    uObj._gaitPhase += dt * speed * uObj._moveBlend * moveSign * (slowed ? 0.63 : 1);
  }
  const gait = uObj._gaitPhase;
  const stride = frozen ? 0 : uObj._moveBlend;
  const swing = Math.sin(gait) * stride;
  const walkBob = role !== Role.DragonRider && role !== Role.Mage
    ? (1 - Math.cos(gait * 2)) * stride * (role === Role.Cavalry ? 0.12 : uObj.isTroll ? 0.08 : 0.055)
    : 0;
  parts.bodyRoot.position.y = walkBob;

  // Classic Minecraft red hurt flash / green heal flash
  const hurt = simUnit.hurtFlash ?? 0;
  const heal = simUnit.healFlash ?? 0;
  const recoil = Math.min(1, Math.max(0, hurt * 5));
  if (!tumbling && landing === 0 && role !== Role.DragonRider) {
    parts.bodyRoot.rotation.z += Math.cos(uObj._facingYaw) * recoil * 0.14;
    parts.bodyRoot.position.y += recoil * 0.06;
  }
  if (flashMeshes && flashMeshes.length > 0) {
    const nextState = hurt > 0.01 ? 1 : heal > 0.01 ? 2 : 0;
    if (nextState !== uObj._flashState) {
      uObj._flashState = nextState;
      const flashMat = nextState === 1
        ? getBasicMat('unit_hurt_flash', { color: 0xff5555 })
        : nextState === 2
          ? getBasicMat('unit_heal_flash', { color: 0x4ade80 })
          : null;
      for (let i = 0; i < flashMeshes.length; i++) {
        const entry = flashMeshes[i];
        entry.mesh.material = flashMat || entry.origMat;
      }
    }
  }

  // Voxel burn flame feedback
  const burning = (simUnit.burnTicks ?? 0) > 0;
  parts.burnFlame.visible = burning;
  if (burning) {
    const size = uObj.isTroll ? 1.8 : role === Role.Cavalry || role === Role.DragonRider ? 1.24 : 1;
    const fScale = (0.84 + Math.abs(Math.sin(t * 16)) * 0.38) * size;
    parts.burnFlame.position.set(Math.sin(t * 7) * 0.12 * size, role === Role.DragonRider ? 0.4 : size * 1.6, 0);
    parts.burnFlame.scale.set(fScale, (0.9 + Math.abs(Math.cos(t * 14)) * 0.45) * size, fScale);
    parts.burnFlame.rotation.y = Math.floor(t * 8) * (Math.PI * 0.5);
  }

  // Elemental status effect visuals
  if (parts.iceBlock) {
    parts.iceBlock.visible = frozen;
  }
  if (parts.poisonBubbles) {
    parts.poisonBubbles.visible = poisoned;
    if (poisoned) {
      const size = uObj.isTroll ? 2.45 : role === Role.Cavalry ? 1.4 : 1;
      for (let i = 0; i < parts.poisonBubbles.children.length; i++) {
        const b = parts.poisonBubbles.children[i];
        const phase = i / parts.poisonBubbles.children.length;
        const ang = t * 3.2 + phase * Math.PI * 2;
        const rise = (t * 1.4 + phase) % 1;
        b.position.set(Math.cos(ang) * 0.73 * size, (0.45 + rise * 2.1) * size, Math.sin(ang) * 0.73 * size);
        b.scale.setScalar(Math.sin(Math.PI * rise) * 0.83 + 0.17);
      }
    }
  }
  if (parts.slowShackles) {
    parts.slowShackles.visible = slowed;
  }
  parts.earthDebris.visible = simUnit.attackSlowTimer > 0;
  if (parts.earthDebris.visible) {
    const size = uObj.isTroll ? 2.4 : role === Role.Cavalry ? 1.5 : 1;
    for (let i = 0; i < parts.earthDebris.children.length; i++) {
      const rock = parts.earthDebris.children[i];
      const angle = t * 2.7 + i * Math.PI * 2 / 3;
      rock.position.set(Math.cos(angle) * size, (1.4 + 0.25 * Math.sin(angle)) * size, Math.sin(angle) * size);
      rock.rotation.set(angle, -angle, 0);
    }
  }
  if (parts.atkAura) {
    parts.atkAura.visible = atkBuffed;
    if (atkBuffed) {
      for (let i = 0; i < parts.atkAura.children.length; i++) {
        const c = parts.atkAura.children[i];
        const ang = t * 4.5 + (i * Math.PI * 2) / 3;
        c.position.set(Math.cos(ang) * 0.65, 1.35 + Math.sin(t * 6 + i) * 0.2, Math.sin(ang) * 0.65);
        c.rotation.set(t * 3, t * 4, 0);
      }
    }
  }

  if (uObj.isTroll) {
    parts.legL.rotation.z = swing * 0.48;
    parts.legR.rotation.z = -swing * 0.48;
    const attackFlash = frozen ? 0 : simUnit.attackFlash ?? 0;
    const strike = impactPose(attackFlash, 0.48);
    const smash = strike * 1.66;
    const lunge = -strike * 0.20 + recoil * 0.055;
    parts.armL.rotation.z = -swing * 0.42 + Math.sin(t * 2.0) * 0.08 + smash * 0.4;
    parts.armL.rotation.x = -strike * 0.24;
    parts.armR.rotation.z = (moving ? swing * 0.32 : 0.12) + smash;
    parts.armR.rotation.y = strike * 0.32;
    parts.chin.rotation.z = -strike * 0.23;
    if (parts.trollRig) parts.trollRig.rotation.z = lunge;
    if (parts.head) parts.head.rotation.z = Math.sin(t * 2.2) * 0.05 + strike * 0.16;
  } else if (role === Role.Shield) {
    parts.legL.rotation.z = swing * 0.58;
    parts.legR.rotation.z = -swing * 0.58;
    const blockFlash = frozen ? 0 : simUnit.blockFlash ?? 0;
    const blocking = impactPose(blockFlash, 0.2);
    const attackAnim = impactPose(frozen ? 0 : simUnit.attackFlash ?? 0) * 1.15;
    parts.helmet.rotation.z = 0.12 * recoil - 0.13 * attackAnim + swing * 0.065;
    parts.helmet.rotation.y = -blocking * 0.14;
    parts.weaponPivot.rotation.z = 0.35 + attackAnim + (moving ? swing * 0.25 : 0);
    parts.armL.rotation.z = 0.58 + blocking * 0.24 - swing * 0.08;
    parts.shieldPivot.position.x = 0.62 + blocking * 0.18;
    parts.shieldPivot.position.y = 1.16 + Math.abs(swing) * 0.04 + blocking * 0.12;
    parts.shieldPivot.rotation.y = -blocking * 0.14;
    parts.shieldPivot.rotation.z = -blocking * 0.12 + swing * 0.035;
    if (parts.capeBack) {
      parts.capeBack.rotation.z = -(moving ? 0.18 + Math.abs(swing) * 0.1 : 0.04) - (blocking ? 0.08 : 0);
    }
    if (parts.shieldBossMat) {
      if (blocking) {
        parts.shieldBossMat.emissive.setHex(side === 0 ? 0xe0f2fe : 0xfef08a);
        parts.shieldBossMat.emissiveIntensity = Math.min(2.0, blockFlash * 8.0);
      } else {
        parts.shieldBossMat.emissive.setHex(0x000000);
        parts.shieldBossMat.emissiveIntensity = 0;
      }
    }
  } else if (role === Role.Infantry) {
    parts.legL.rotation.z = swing * 0.72;
    parts.legR.rotation.z = -swing * 0.72;
    const attackAnim = impactPose(frozen ? 0 : simUnit.attackFlash ?? 0) * 1.1;
    parts.bodyRoot.rotation.z = -stride * 0.08 - attackAnim * 0.1;
    if (parts.armL) parts.armL.rotation.z = -swing * 0.65 + 0.18;
    if (parts.weaponPivot) {
      parts.weaponPivot.rotation.z = 0.28 + attackAnim * 0.85 + (moving ? swing * 0.2 : 0);
      parts.weaponPivot.position.x = attackAnim * 0.18;
    }
    if (parts.head) parts.head.rotation.z = stride * 0.06 - attackAnim * 0.08;
    if (parts.pennant) parts.pennant.rotation.y = Math.sin(t * (moving ? 11 : 6)) * (0.14 + stride * 0.24);
  } else if (role === Role.Cavalry) {
    const offsets = galloping ? GALLOP_OFFSETS : TROT_OFFSETS;
    for (let i = 0; i < parts.legs.length; i++) {
      const phase = gait + offsets[i];
      const lift = Math.max(0, Math.sin(phase + 0.8)) * stride;
      parts.legs[i].rotation.z = Math.sin(phase) * stride * (galloping ? 0.88 : 0.55);
      parts.knees[i].rotation.z = -lift * (galloping ? 0.95 : 0.56);
    }
    const strike = impactPose(frozen ? 0 : simUnit.attackFlash ?? 0);
    const charge = smoothStep((simUnit.chargeDistance ?? 0) / 28) * stride;
    parts.weaponPivot.rotation.z = 0.24 - charge * 0.26 - strike * 0.36 + swing * 0.075;
    parts.weaponPivot.position.x = 0.16 + strike * 0.22;
    parts.rider.rotation.z = -charge * 0.18 - strike * 0.14 + swing * 0.045;
    parts.rider.rotation.x = swing * 0.06 - strike * 0.08;
    parts.rider.position.y = 1.72 - walkBob * 0.37 - charge * 0.05;
    parts.horseHead.rotation.z = Math.cos(gait * 2) * stride * 0.10 - charge * 0.17 + recoil * 0.12;
    parts.horseTail.rotation.y = Math.sin(t * 4) * (0.10 + stride * 0.20);
    parts.horseTail.rotation.z = stride * -0.27;
    if (parts.cape) parts.cape.rotation.z = 0.32 + stride * 0.20 + Math.sin(gait - 0.8) * stride * 0.10;
    if (parts.pennant) parts.pennant.rotation.y = Math.sin(t * (galloping ? 14 : 8)) * (0.13 + stride * 0.27);
  } else if (role === Role.Bow) {
    parts.legL.rotation.z = swing * 0.58;
    parts.legR.rotation.z = -swing * 0.58;
    const draw = simUnit.drawing
      ? Math.min(1, (simUnit.drawTimer ?? 0) / Math.max(0.05, simUnit.drawDuration ?? 0.3))
      : 0;
    const tension = smoothStep(draw);
    if (uObj._wasDrawing && !simUnit.drawing && uObj._drawProgress > 0.7 && !frozen && !recoil) uObj._bowRecoil = 1;
    uObj._wasDrawing = Boolean(simUnit.drawing);
    uObj._drawProgress = draw;
    uObj._bowRecoil = Math.max(0, uObj._bowRecoil - dt * 7.5);
    const aimRad = ((simUnit.aimDeg ?? 32) * Math.PI) / 180;
    const goal = simUnit.drawing ? THREE.MathUtils.clamp(aimRad * 0.85, -0.5, 1.25) : -0.14 + Math.max(0, uObj._bowRecoil) * aimRad * 0.62;
    if (justSpawned) parts.bowPivot.rotation.z = goal;
    else parts.bowPivot.rotation.z += (goal - parts.bowPivot.rotation.z) * blend;
    parts.bowPivot.position.x = 0.26 - uObj._bowRecoil * 0.055;
    parts.nockedArrow.visible = simUnit.drawing;
    const nockX = 0.24 - tension * 0.28 + Math.sin(uObj._bowRecoil * 14) * uObj._bowRecoil * 0.095;
    parts.nockedArrow.position.x = nockX + 0.525;
    for (const [string, sign] of [[parts.stringTop, 1], [parts.stringBottom, -1]]) {
      const dx = 0.26 - nockX;
      string.position.set((0.26 + nockX) / 2, sign * 0.325, 0);
      string.rotation.z = Math.atan2(-sign * dx, 0.65);
      string.scale.y = Math.hypot(dx, 0.65);
    }
    parts.aimArmR.position.x = 0.08 - tension * 0.32;
    parts.aimArmR.rotation.y = -0.54 - tension * 0.55;
    parts.aimArmR.rotation.z = airbornePose * 0.61;
    parts.hood.rotation.z = (parts.bowPivot.rotation.z * 0.38 + swing * 0.045) * (1 - recoil * 0.7);
    parts.hood.rotation.y = -tension * 0.14;
    parts.scarf.rotation.z = -(stride * 0.4 + Math.sin(t * 4.1) * 0.09);
  } else if (role === Role.Mage) {
    const casting =
      (simUnit.attackFlash ?? 0) > 0 ||
      (simUnit.healFlash ?? 0) > 0 ||
      (simUnit.protectionTimer ?? 0) > 0;
    const targetCast = casting && !frozen ? 1 : 0;
    uObj._castBlend += (targetCast - uObj._castBlend) * blend;
    const cb = uObj._castBlend;
    uObj._castPhase += dt * (2.2 + cb * 2.4);
    parts.hatGroup.rotation.z = Math.sin(t * 2.8) * 0.035 - cb * 0.09 + swing * 0.055;
    parts.head.rotation.z = parts.hatGroup.rotation.z * 0.7;
    parts.skirtGroup.rotation.x = -swing * 0.13;

    // Subtle walk cycle inside split robe + cape sway
    if (parts.legL && parts.legR) {
      parts.legL.rotation.z = swing * 0.42;
      parts.legR.rotation.z = -swing * 0.42;
    }
    parts.bodyRoot.position.y += Math.abs(swing) * 0.075;
    if (parts.capeTop && parts.capeBot) {
      const capeBase = moving ? 0.2 : 0.04;
      parts.capeTop.rotation.z = -(capeBase + cb * 0.24 + Math.sin(t * 3.8) * 0.07);
      parts.capeBot.rotation.z = -(capeBase * 0.6 + cb * 0.18 + Math.sin(t * 3.8 - 0.9) * 0.11);
    }

    // Dramatic casting pose: staff raised, arm lifted, crystal spins & pulses
    if (parts.armR) {
      parts.armR.rotation.z = 0.42 + cb * 0.62 + (moving ? -swing * 0.18 : 0);
    }
    if (parts.armL) {
      parts.armL.rotation.z = 0.55 + cb * 0.48 + (moving ? swing * 0.16 : 0);
    }
    parts.staffPivot.position.y = 1.16 + cb * 0.34 + Math.sin(t * 2.8) * 0.04;
    parts.staffPivot.rotation.z = -cb * 0.22 + Math.sin(t * 2.4) * 0.06;

    const spinSpeed = 2.4 + cb * 4.2;
    parts.crystal.rotation.y += spinSpeed * dt;
    parts.crystal.rotation.x += spinSpeed * 0.55 * dt;
    parts.crystal.position.y = 1.82 + Math.sin(t * 4.2) * 0.06 + cb * 0.08;
    if (parts.crystalShell) {
      parts.crystalShell.rotation.y -= spinSpeed * 1.4 * dt;
      parts.crystalShell.scale.setScalar(1 + cb * 0.18 + Math.sin(t * 8) * 0.05);
    }
    parts.crystalMat.emissiveIntensity = 1.7 + cb * 1.9 + Math.sin(t * 5) * 0.25;

    // Tint mage crystal & runes to match active magic element
    const mElem = simUnit.activeMagicElement ?? simUnit.magicElement ?? MagicElement.Fire;
    const elemHex = (MAGIC_ELEMENT_META[mElem] ?? MAGIC_ELEMENT_META[MagicElement.Fire]).hex;
    if (uObj._lastElemHex !== elemHex) {
      uObj._lastElemHex = elemHex;
      parts.crystalMat.color.setHex(elemHex);
      parts.crystalMat.emissive.setHex(elemHex);
      if (parts.crystalShell?.material?.color) parts.crystalShell.material.color.setHex(elemHex);
      if (parts.bookRune?.material?.color) parts.bookRune.material.color.setHex(elemHex);
      if (parts.motes) {
        for (let i = 0; i < parts.motes.length; i++) {
          if (parts.motes[i].material?.color) parts.motes[i].material.color.setHex(elemHex);
        }
      }
    }
    parts.runeHalo.visible = cb > 0.22;
    parts.runeHalo.rotation.set(0.22, -uObj._castPhase * 1.45, 0.16);
    parts.runeHalo.scale.setScalar(0.58 + cb * 0.7);

    // Floating off-hand enchanted grimoire lifts & tilts open during cast
    if (parts.bookPivot) {
      parts.bookPivot.position.set(
        0.48 + cb * 0.16,
        1.24 + cb * 0.28 + Math.sin(t * 3.4) * 0.06,
        0.54
      );
      parts.bookPivot.rotation.z = -0.28 + cb * 0.36;
      parts.bookPivot.rotation.y = -0.35 + Math.sin(t * 2.0) * 0.08;
      const pageFlutter = Math.sin(t * 18) * cb * 0.055;
      parts.bookLeft.rotation.x = 0.42 - cb * 0.55 + pageFlutter;
      parts.bookRight.rotation.x = -0.42 + cb * 0.55 + pageFlutter;
      if (parts.bookRune) {
        parts.bookRune.rotation.y = uObj._castPhase * 1.45;
        parts.bookRune.position.y = 0.28 + Math.sin(t * 5.0) * 0.06 + cb * 0.08;
      }
    }

    // 3 orbiting pixel rune motes widen & accelerate when casting
    if (parts.motes) {
      const orbitR = 0.68 + cb * 0.26;
      const orbitW = uObj._castPhase;
      for (let i = 0; i < parts.motes.length; i++) {
        const ang = orbitW + (i * Math.PI * 2) / parts.motes.length;
        const m = parts.motes[i];
        m.position.set(
          Math.cos(ang) * orbitR,
          1.72 + i * 0.26 + Math.sin(t * 3.8 + i * 2.1) * 0.14 + cb * 0.16,
          Math.sin(ang) * orbitR
        );
        m.rotation.set(t * 2.5 + i, t * 3.2, 0);
      }
    }
  } else if (role === Role.Priest) {
    const casting = (simUnit.healFlash ?? 0) > 0 || (simUnit.attackFlash ?? 0) > 0;
    const targetCast = casting && !frozen ? 1 : 0;
    uObj._castBlend += (targetCast - uObj._castBlend) * blend;
    const cb = uObj._castBlend;
    if (parts.legL && parts.legR) {
      parts.legL.rotation.z = swing * 0.36;
      parts.legR.rotation.z = -swing * 0.36;
    }
    if (parts.skirtGroup) parts.skirtGroup.rotation.x = -swing * 0.09;
    if (parts.armR) parts.armR.rotation.z = 0.38 + cb * 0.65 + (moving ? -swing * 0.14 : 0);
    if (parts.armL) parts.armL.rotation.z = 0.22 + cb * 0.55 + (moving ? swing * 0.14 : 0);
    if (parts.staffPivot) {
      parts.staffPivot.position.y = 1.16 + cb * 0.32 + Math.sin(t * 2.2) * 0.03;
      parts.staffPivot.rotation.z = -cb * 0.18 + Math.sin(t * 2.0) * 0.04;
    }
    if (parts.haloGroup) {
      parts.haloGroup.rotation.x += dt * (0.9 + cb * 2.2);
      parts.haloGroup.scale.setScalar(1 + cb * 0.22 + Math.sin(t * 3.5) * 0.04);
    }
    if (parts.crystal) {
      parts.crystal.rotation.y += dt * (1.8 + cb * 3.5);
    }
    if (parts.crystalMat) {
      parts.crystalMat.emissiveIntensity = 1.6 + cb * 2.0 + Math.sin(t * 4) * 0.25;
    }
  } else if (role === Role.DragonRider) {
    const phase = simUnit.flightPhase ?? FlightPhase.Cruise;
    const isDive = phase === FlightPhase.Dive || phase === FlightPhase.GrabDive;
    const isBreath = phase === FlightPhase.Breath;
    const carrying = phase === FlightPhase.GrabCarry;
    const isClimb = phase === FlightPhase.Climb || carrying;
    const airBreathDuration = 0.55;
    const airBreathing = phase === FlightPhase.Cruise && !frozen && (simUnit.attackFlash ?? 0) > 0;
    const breathing = (isBreath || airBreathing) && !frozen;
    const breathDuration = isBreath ? 0.8 : airBreathDuration;
    const breathElapsed = isBreath
      ? THREE.MathUtils.clamp(0.8 - simUnit.flightTimer, 0, 0.8)
      : airBreathing
        ? THREE.MathUtils.clamp(airBreathDuration - (simUnit.attackFlash ?? 0), 0, airBreathDuration)
        : 0;
    const inhale = phase === FlightPhase.Dive && !frozen ? 1 - smoothStep(simUnit.flightTimer / 0.24) :
      breathing ? 1 - smoothStep(breathElapsed / 0.13) : 0;
    const release = breathing ? smoothStep(breathElapsed / 0.09) * (1 - smoothStep((breathElapsed - (breathDuration - 0.18)) / 0.18)) : 0;
    const breathRecoil = breathing ? Math.sin(Math.PI * smoothStep(breathElapsed / 0.2)) : 0;
    const airStrike = 0;

    const targetPitch = isDive ? -0.34 : isBreath ? -0.22 : isClimb ? 0.34 : Math.sin(t * 2.2) * 0.04;
    uObj._pitch += (targetPitch - uObj._pitch) * Math.min(1, dt * 8);
    parts.bodyRoot.rotation.z = uObj._pitch - airStrike * 0.12 + recoil * 0.14;
    parts.bodyRoot.rotation.x = THREE.MathUtils.clamp(-turn * 0.16, -0.32, 0.32);
    parts.bodyRoot.position.y = spectating ? 1.5 : Math.sin(uObj._wingPhase - 0.7) * (isDive ? 0.10 : 0.22);

    const wingFreq = isClimb ? 9.0 : isDive ? 4.2 : 6.6;
    if (!frozen) uObj._wingPhase += wingFreq * dt;
    const innerFlap = spectating ? 0 : isDive ? 0.26 + Math.sin(uObj._wingPhase) * 0.2 : Math.sin(uObj._wingPhase) * 0.56;
    const outerFlap = spectating ? 0 : Math.sin(uObj._wingPhase - 0.9) * 0.44;
    parts.wingL.shoulder.rotation.x = innerFlap;
    parts.wingL.outer.rotation.x = outerFlap;
    parts.wingR.shoulder.rotation.x = -innerFlap;
    parts.wingR.outer.rotation.x = -outerFlap;
    parts.wingL.shoulder.rotation.y += ((isDive ? -0.25 : -0.07) - parts.wingL.shoulder.rotation.y) * blend;
    parts.wingR.shoulder.rotation.y = -parts.wingL.shoulder.rotation.y;

    parts.neck1.rotation.z = Math.sin(t * 3.2) * 0.06 + inhale * 0.18 + breathRecoil * 0.13 - release * 0.14 + airStrike * 0.11;
    parts.neck2.rotation.z = Math.sin(t * 3.2 - 0.6) * 0.075 + inhale * 0.14 + breathRecoil * 0.18 - release * 0.18;
    parts.jawPivot.rotation.z = -0.06 - inhale * 0.30 - release * 0.58 - breathRecoil * 0.24 - airStrike * 0.48;
    parts.rider.rotation.z = uObj._pitch * 0.48 - airStrike * 0.26;
    parts.lanceGroup.rotation.z = 0.32 - airStrike * 0.45 - (isDive ? 0.3 : 0);
    for (let i = 0; i < parts.drakeLegs.length; i++) {
      parts.drakeLegs[i].rotation.z = spectating ? 0 : (carrying ? 0.04 : isDive ? -0.79 : -0.35) +
        Math.sin(uObj._wingPhase - i * 0.55) * 0.13;
    }

    const breath = parts.breathGroup;
    breath.visible = breathing;
    if (breathing) {
      breathTarget.set(gameToWorldX(simUnit.effectX ?? simUnit.x), gameToWorldY(simUnit.effectY ?? 240),
        laneToWorldZ(simUnit.effectLaneOffset ?? 0));
      breath.parent.worldToLocal(breathTarget).sub(breath.position);
      const length = breathTarget.length();
      if (length > 0.001) breath.quaternion.setFromUnitVectors(forwardAxis, breathTarget.normalize());
      const travelTime = THREE.MathUtils.clamp(length / 92, 0.13, 0.24);
      const emitStep = isBreath ? 0.018 : 0.012;
      let visibleBlocks = 0;
      for (let i = 0; i < DRAGON_BREATH_BLOCKS; i++) {
        const emittedAt = i * emitStep;
        const p = (breathElapsed - emittedAt) / travelTime;
        if (p <= 0 || p >= 1) continue;
        const core = i % 3 !== 2;
        const angle = i * 2.4 + p * 2.8;
        const spread = (0.10 + p * p * 1.8) * (core ? 0.38 : 1);
        const fade = smoothStep(p / 0.12) * (1 - smoothStep((p - 0.76) / 0.24));
        const size = (0.22 + p * 0.62) * fade * (core ? 1 : 0.65);
        breathTransform.position.set(p * length, Math.sin(angle) * spread, Math.cos(angle) * spread);
        breathTransform.rotation.set(angle, p * 0.19, -p * 0.17);
        breathTransform.scale.set((0.42 + length * (core ? 0.13 : 0.052)) * fade, size, size);
        breathTransform.updateMatrix();
        breath.setMatrixAt(visibleBlocks, breathTransform.matrix);
        breath.setColorAt(visibleBlocks++, breathPalette[core ? Math.floor(p * 3) : 3]);
      }
      breath.count = visibleBlocks;
      breath.instanceMatrix.needsUpdate = true;
      if (breath.instanceColor) breath.instanceColor.needsUpdate = true;
    }

    if (parts.tail1) {
      parts.tail1.rotation.y = Math.sin(t * 4.2) * 0.16;
      parts.tail2.rotation.y = Math.sin(t * 4.2 - 0.9) * 0.22;
      parts.tail3.rotation.y = Math.sin(t * 4.2 - 1.8) * 0.28;
    }
    if (parts.cape1) {
      parts.cape1.rotation.z = 0.18 + Math.sin(t * 10.5) * 0.14;
      parts.cape2.rotation.z = Math.sin(t * 10.5 - 1.1) * 0.24;
    }
    if (parts.lPennant) parts.lPennant.rotation.y = Math.sin(t * 13) * 0.28;
  }

  if (tumbling || landing > 0) {
    const pose = airbornePose;
    if (role === Role.Cavalry) {
      for (let i = 0; i < parts.legs.length; i++) {
        parts.legs[i].rotation.z *= 1 - pose;
        parts.knees[i].rotation.z -= pose * (i < 2 ? 0.95 : 0.58);
      }
      parts.rider.rotation.z -= pose * 0.48;
    } else {
      parts.legL.rotation.z -= pose * 0.60;
      parts.legR.rotation.z += pose * 0.36;
      const leadArm = parts.weaponPivot ?? parts.armR;
      if (leadArm) leadArm.rotation.z += pose * 0.61;
      if (parts.armL) parts.armL.rotation.z += pose * 0.42;
    }
    // Keep the torso on the flight arc; rotating around the feet makes the body swing wide.
    const pivotHeight = (role === Role.Cavalry ? 1.65 : 1.15) * smoothStep(throwProgress / 0.15) *
      (1 - smoothStep((throwProgress - 0.8) / 0.2));
    throwPivotOffset.set(0, pivotHeight, 0).applyQuaternion(body.quaternion);
    body.position.x = -throwPivotOffset.x;
    body.position.y += pivotHeight - throwPivotOffset.y - bracing * 0.27;
    body.position.z = -throwPivotOffset.z;
  } else {
    body.position.x = 0;
    body.position.z = 0;
  }

  // Voxel protective magic ward cage
  const warded = (simUnit.protectionTimer ?? 0) > 0 && (simUnit.protectionHp ?? 0) > 0;
  if (parts.wardGroup) {
    parts.wardGroup.visible = Boolean(warded);
    if (parts.wardGroup.visible) {
      parts.wardRing.rotation.y = t * 2.4;
      parts.wardWire.rotation.y = -t * 0.9;
      parts.wardGroup.scale.setScalar(1 + Math.sin(t * 6.0) * 0.04);
      const wardFade = smoothStep(simUnit.protectionTimer / 0.45);
      parts.wardWire.material.opacity = wardFade * (0.42 + recoil * 0.4);
      parts.wardRing.position.y = -0.25 + Math.sin(t * 2.5) * 0.22;
      parts.wardBubbleMat.opacity = wardFade * (0.065 + recoil * 0.11);
    }
  }

  // Rising 3D voxel '+' healing cross
  if (parts.healCross) {
    const showHeal = heal > 0.01;
    parts.healCross.visible = showHeal;
    if (showHeal) {
      parts.healCross.position.y = hpBar.position.y + (1 - Math.min(1, heal)) * 0.9 + Math.sin(t * 10) * 0.1;
      parts.healCrossMat.opacity = Math.min(1, heal * 2.5);
      if (camera) parts.healCross.quaternion.copy(camera.quaternion);
    }
  }

  const maxHp = simUnit.maxHp || 100;
  setHealthBarRatio(hpBar, spectating ? 1 : (simUnit.hp ?? maxHp) / maxHp, camera);
}

// ============================================================================
// 4. Minecraft Oak-Plank & Cobblestone Catapult / Trebuchet
// ============================================================================

export function createCatapult(side) {
  const c = teamColors(side);
  const group = new THREE.Group();
  const faceDir = side === 0 ? 1 : -1;

  const oakPlankMat = voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks', rx: 2, ry: 1, roughness: 0.92 });
  const oakLogMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', roughness: 0.94 });
  const cobbleMat = voxelMat(PALETTE.cobble, { tex: 'cobblestone', roughness: 0.96 });
  const ironMat = voxelMat(PALETTE.iron, { tex: 'ironBlock', roughness: 0.45, metalness: 0.65 });
  const teamWoolMat = voxelMat(c.primary, { tex: c.woolTex, roughness: 0.94 });
  const ropeMat = voxelMat(0xbca477, { roughness: 1 });
  const crestMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.87 });

  // Heavy oak timber chassis
  const baseL = enableShadow(new THREE.Mesh(getBoxGeo(4.8, 0.48, 0.48), oakPlankMat));
  baseL.position.set(0, 0.82, 1.15);
  const baseR = baseL.clone();
  baseR.position.z = -1.15;
  group.add(baseL, baseR);

  const crossF = enableShadow(new THREE.Mesh(getBoxGeo(0.52, 0.44, 2.75), oakLogMat));
  crossF.position.set(1.8, 0.8, 0);
  const crossB = crossF.clone();
  crossB.position.x = -1.8;
  group.add(crossF, crossB);

  // Cobblestone ballast block at base + team wool side trim
  const ballast = enableShadow(new THREE.Mesh(getBoxGeo(1.4, 0.62, 1.8), cobbleMat));
  ballast.position.set(1.25 * faceDir, 1.1, 0);
  group.add(ballast);

  const trimL = enableShadow(new THREE.Mesh(getBoxGeo(1.9, 0.54, 0.16), teamWoolMat));
  trimL.position.set(0, 0.85, 1.44);
  const trimR = trimL.clone();
  trimR.position.z = -1.44;
  group.add(trimL, trimR);

  // Upright oak-log A-frame posts & stepped braces
  [-1.15, 1.15].forEach((z) => {
    const post = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 2.35, 0.44), oakLogMat));
    post.position.set(0.55 * faceDir, 1.98, z);
    group.add(post);

    const braceF = enableShadow(new THREE.Mesh(getBoxGeo(0.36, 2.2, 0.36), oakPlankMat));
    braceF.position.set(1.35 * faceDir, 1.68, z);
    braceF.rotation.z = faceDir * 0.56;
    group.add(braceF);

    const braceB = enableShadow(new THREE.Mesh(getBoxGeo(0.36, 2.4, 0.36), oakPlankMat));
    braceB.position.set(-0.55 * faceDir, 1.68, z);
    braceB.rotation.z = -faceDir * 0.62;
    group.add(braceB);
    addVoxelDetails(group, ironMat, [
      [0.52, 0.18, 0.50, 0.55 * faceDir, 2.42, z],
      [0.44, 0.21, 0.48, 1.74 * faceDir, 0.98, z],
      [0.44, 0.21, 0.48, -1.37 * faceDir, 1.02, z],
    ]);
    addVoxelDetails(group, crestMat, [[0.72, 0.64, 0.12, 0.55 * faceDir, 1.62, z * 1.24]], true);
  });

  const stopBar = enableShadow(new THREE.Mesh(getBoxGeo(0.48, 0.48, 2.8), oakLogMat));
  stopBar.position.set(1.3 * faceDir, 2.96, 0);
  group.add(stopBar);

  // Open, iron-shod wheels keep the chassis lighter and the spokes readable.
  [
    [1.75, 1.54],
    [1.75, -1.54],
    [-1.75, 1.54],
    [-1.75, -1.54],
  ].forEach(([wx, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.72, wz);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      addVoxelDetails(wGroup, ironMat, [[0.54, 0.14, 0.31, Math.cos(angle) * 0.65, Math.sin(angle) * 0.65, 0, 0, 0, angle + Math.PI / 2]], true);
    }
    addVoxelDetails(wGroup, oakLogMat, [[1.26, 0.16, 0.24, 0, 0, 0], [0.16, 1.26, 0.24, 0, 0, 0]], true);
    const hub = new THREE.Mesh(getBoxGeo(0.4, 0.4, 0.38), ironMat);
    wGroup.add(hub);
    group.add(wGroup);
  });

  // Throwing arm + blocky bucket + cubic cobblestone boulder
  const armPivot = new THREE.Group();
  armPivot.position.set(0.55 * faceDir, 2.42, 0);
  const armBeam = enableShadow(new THREE.Mesh(getBoxGeo(4.2, 0.32, 0.36), oakPlankMat));
  armBeam.position.set(-1.9 * faceDir, 0, 0);
  armPivot.add(armBeam);
  addVoxelDetails(armPivot, ropeMat, [
    [0.13, 0.41, 0.42, faceDir * -0.18, 0, 0],
    [0.13, 0.41, 0.42, faceDir * -0.35, 0, 0],
    [0.13, 0.41, 0.42, faceDir * -0.52, 0, 0],
  ]);
  addVoxelDetails(group, oakLogMat, [[0.42, 0.42, 2.53, 0.55 * faceDir, 2.42, 0]]);

  // Blocky iron/oak throwing bucket
  const cupBase = enableShadow(new THREE.Mesh(getBoxGeo(1.05, 0.22, 1.05), ironMat));
  cupBase.position.set(-3.7 * faceDir, 0.16, 0);
  const cupWallF = new THREE.Mesh(getBoxGeo(0.16, 0.42, 1.05), ironMat);
  cupWallF.position.set(-4.15 * faceDir, 0.38, 0);
  const cupWallB = cupWallF.clone();
  cupWallB.position.x = -3.25 * faceDir;
  armPivot.add(cupBase, cupWallF, cupWallB);

  // Cubic cobblestone boulder
  const stone = enableShadow(new THREE.Mesh(getBoxGeo(0.84, 0.84, 0.84), cobbleMat));
  stone.position.set(-3.7 * faceDir, 0.68, 0);
  armPivot.add(stone);
  group.add(armPivot);

  batchUnitParts(group, { stone });
  return { group, faceDir, armPivot, stone };
}

export function updateCatapult(catObj, simCat, dt, groundYOverride = null) {
  if (!simCat || simCat.alive === false || (simCat.hp ?? 1) <= 0) {
    catObj.group.visible = false;
    return;
  }
  catObj.group.visible = true;
  const wx = gameToWorldX(simCat.x);
  const wy = groundYOverride !== null ? groundYOverride : gameToWorldY(simCat.groundY ?? simCat.y ?? 255);
  const wz = laneToWorldZ(simCat.laneOffset ?? 0);
  catObj.group.position.set(wx, wy, wz);

  const faceDir = catObj.faceDir;
  const fired = Math.max(0, Math.min(1, ((simCat.armAngle ?? 0.2) - 0.2) / 0.8));
  const windUp = smoothStep(1 - (simCat.reloadTimer ?? 4) / 1.2) * (1 - smoothStep(fired));
  const kick = smoothStep((fired - 0.67) / 0.33);
  catObj.armPivot.rotation.z = faceDir * (0.34 + windUp * 0.13 - smoothStep(fired) * 1.98);
  catObj.group.rotation.z = faceDir * (kick * 0.075 + impactPose(simCat.hurtFlash ?? 0) * 0.07);
  catObj.stone.visible = fired < 0.08;
  catObj.stone.scale.setScalar(smoothStep(1 - fired / 0.1));
}

// ============================================================================
// 5. Voxel Battlefield Covers (Cobblestone Walls & Oak/Hay Barricades)
// ============================================================================

export function createCover(kind = 0) {
  const group = new THREE.Group();
  const isStone = kind === 1;

  if (kind === 2) {
    const clay = voxelMat(0x9a5525, { tex: 'dirt', roughness: 0.96 });
    const stone = voxelMat(0xd99c58, { tex: 'sandstone', roughness: 0.94 });
    const width = EARTH_WALL_HALF_WIDTH * 2 * FIELD_COLUMNS / GAME_WIDTH;
    const height = EARTH_WALL_HEIGHT * 0.2;
    const base = enableShadow(new THREE.Mesh(getBoxGeo(width, height - 0.55, FIELD_ROWS), clay));
    base.position.y = (height - 0.55) / 2;
    group.add(base);
    for (let i = -4; i <= 4; i++) {
      const capHeight = i % 2 === 0 ? 0.55 : 0.25;
      const cap = enableShadow(new THREE.Mesh(getBoxGeo(width * 0.82, capHeight, FIELD_ROWS / 9), i % 2 === 0 ? stone : clay));
      cap.position.set(0, height - 0.55 + capHeight / 2, i * FIELD_ROWS / 9);
      group.add(cap);
    }
    return { group, base };
  }

  if (isStone) {
    // Voxel Cobblestone & Stone-Brick Wall
    const cobbleMat = voxelMat(PALETTE.cobble, { tex: 'cobblestone', rx: 2, ry: 1, roughness: 0.96 });
    const brickMat = voxelMat(PALETTE.stoneLight, { tex: 'stoneBricks', rx: 1, ry: 1, roughness: 0.94 });

    const base = enableShadow(new THREE.Mesh(getBoxGeo(1.35, 2.2, 4.8), cobbleMat));
    base.position.y = 1.1;
    group.add(base);

    for (let i = -1; i <= 1; i++) {
      const top = enableShadow(new THREE.Mesh(getBoxGeo(1.4, 0.72, 1.05), brickMat));
      top.position.set(0, 2.56, i * 1.55);
      group.add(top);
    }
    return { group, base };
  } else {
    // Voxel Oak-Plank Barricade + Hay Bale Cubes
    const oakPlankMat = voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks', rx: 2, ry: 1, roughness: 0.92 });
    const oakLogMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', roughness: 0.94 });
    const hayMat = voxelMat(PALETTE.hay, { tex: 'hayBale', roughness: 0.95 });

    const base = enableShadow(new THREE.Mesh(getBoxGeo(1.25, 2.0, 4.6), oakPlankMat));
    base.position.y = 1.0;
    group.add(base);

    // Upright oak log posts (purely cubic, zero cones)
    for (let i = -2; i <= 2; i++) {
      const post = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 2.75, 0.42), oakLogMat));
      post.position.set(0, 1.38, i * 1.05);
      group.add(post);
    }

    // Stacked Minecraft hay bales tucked behind the barricade
    const hay1 = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), hayMat));
    hay1.position.set(0.62, 0.48, -0.9);
    const hay2 = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), hayMat));
    hay2.position.set(0.62, 0.48, 0.95);
    group.add(hay1, hay2);

    return { group, base };
  }
}

export function updateCover(coverObj, simCover, terrainY, groundYOverride = null) {
  const alive = simCover && simCover.alive !== false && (simCover.hp ?? 0) > 0;
  coverObj.group.visible = alive;
  if (!alive) return;
  const cx = simCover.x ?? 200;
  const wx = gameToWorldX(cx);
  const groundGameY = terrainY
    ? terrainY[Math.max(0, Math.min(terrainY.length - 1, Math.round(cx)))]
    : simCover.y ?? 255;
  const wy = groundYOverride !== null ? groundYOverride : gameToWorldY(groundGameY);
  const wz = laneToWorldZ(simCover.laneOffset ?? 0);
  const hpRatio = Math.max(0.25, Math.min(1, (simCover.hp ?? 100) / (simCover.maxHp || 100)));
  let riseOffsetY = 0;
  let shakeX = 0;
  let shakeZ = 0;
  let riseScaleY = 1;
  if (simCover.isEarthWall && (simCover.riseTimer ?? 0) > 0) {
    const riseP = 1 - Math.max(0, Math.min(1, simCover.riseTimer / 0.48));
    const easeOut = 1 - (1 - riseP) ** 3;
    riseOffsetY = -(1 - easeOut) * 3.05;
    const shake = (1 - riseP) * (1 - riseP) * 0.12;
    shakeX = Math.sin(riseP * 44) * shake;
    shakeZ = Math.cos(riseP * 37) * shake;
    riseScaleY = 0.72 + 0.28 * easeOut + Math.sin(riseP * Math.PI) * 0.06;
  }
  coverObj.group.position.set(wx + shakeX, wy - (1 - hpRatio) * 1.1 + riseOffsetY, wz + shakeZ);
  coverObj.group.scale.y = (0.55 + hpRatio * 0.45) * riseScaleY;
}

// ============================================================================
// 6. Iconic Minecraft Ender Dragon Boss
// ============================================================================

export function createDragonBoss() {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);
  root.scale.setScalar(1.8); // boss 视觉放大 180%

  const bodyMat = voxelMat(PALETTE.enderBody, { tex: 'enderScales', rx: 2, ry: 2, roughness: 0.9 });
  const bodyAltMat = voxelMat(PALETTE.enderBodyAlt, { roughness: 0.92 });
  const spineMat = voxelMat(PALETTE.enderSpine, { roughness: 0.85 });
  const wingMat = voxelMat(PALETTE.enderWing, { roughness: 0.88, side: 'd' });
  const eyeOuterMat = new THREE.MeshBasicMaterial({ color: 0xf5d0fe });
  const eyeInnerMat = voxelMat(PALETTE.enderEye, {
    emissive: PALETTE.enderEye,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const fangMat = voxelMat(0xdcd2f0, { roughness: 0.65 });
  const seamMat = voxelMat(0x783d98, { emissive: 0x8611ae, emissiveIntensity: 0.44, unique: true });

  // Obsidian-black Ender Dragon Torso + Gray Dorsal Spine Plates
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(4.8, 1.9, 2.2), bodyMat));
  root.add(torso);

  const belly = new THREE.Mesh(getBoxGeo(4.2, 0.42, 1.8), bodyAltMat);
  belly.position.set(0, -0.88, 0);
  root.add(belly);
  for (const sign of [-1, 1]) {
    addVoxelDetails(root, bodyAltMat, [
      [0.86, 0.62, 0.22, 1.44, 0.33, sign * 1.12, 0, 0, -0.24],
      [0.80, 0.48, 0.24, 0.62, 0.09, sign * 1.09, 0, 0, -0.24],
      [0.80, 0.44, 0.22, -0.38, -0.04, sign * 1.08, 0, 0, -0.24],
    ], true);
    addVoxelDetails(root, seamMat, [[0.76, 0.08, 0.10, 1.38, 0.32, sign * 1.23, 0, 0, -0.24], [0.65, 0.07, 0.11, 0.60, 0.11, sign * 1.21, 0, 0, -0.24]]);
  }

  for (let i = -2; i <= 2; i++) {
    const plate = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.65, 0.36), spineMat));
    plate.position.set(i * 0.95, 1.24, 0);
    root.add(plate);
  }

  // Articulated 3-segment Voxel Neck
  const neckSegments = [];
  let neckParent = root;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(i === 0 ? 2.45 : 0.95, i === 0 ? 0.32 : 0.18, 0);
    const box = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), bodyMat));
    box.position.x = 0.45;
    const sp = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.38, 0.24), spineMat));
    sp.position.set(0.45, 0.64, 0);
    seg.add(box, sp);
    neckParent.add(seg);
    neckSegments.push(seg);
    neckParent = seg;
  }

  // Iconic Cubic Ender Dragon Head
  const head = new THREE.Group();
  head.position.set(1.02, 0.24, 0);
  const skull = enableShadow(new THREE.Mesh(getBoxGeo(1.65, 1.25, 1.45), bodyMat));
  skull.position.x = 0.62;
  const snout = enableShadow(new THREE.Mesh(getBoxGeo(1.35, 0.62, 1.05), bodyMat));
  snout.position.set(1.88, 0.08, 0);
  // Iconic Ender Dragon raised nostrils
  const nostrilL = enableShadow(new THREE.Mesh(getBoxGeo(0.32, 0.22, 0.22), bodyAltMat));
  nostrilL.position.set(2.3, 0.48, 0.28);
  const nostrilR = nostrilL.clone();
  nostrilR.position.z = -0.28;

  // Glowing magenta eyes (#e879f9) with light-lavender outer pixels
  const eyeLOuter = new THREE.Mesh(getBoxGeo(0.48, 0.24, 0.08), eyeOuterMat);
  eyeLOuter.position.set(1.08, 0.24, 0.74);
  const eyeLInner = new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.11), eyeInnerMat);
  eyeLInner.position.set(1.08, 0.24, 0.75);
  const eyeROuter = eyeLOuter.clone();
  eyeROuter.position.z = -0.74;
  const eyeRInner = eyeLInner.clone();
  eyeRInner.position.z = -0.75;

  // Gray ear/horn blocks
  const hornL = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.32, 0.24), spineMat));
  hornL.position.set(0.05, 0.76, 0.46);
  const hornR = hornL.clone();
  hornR.position.z = -0.46;

  // Hinged Lower Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0.85, -0.42, 0);
  const jawMesh = enableShadow(new THREE.Mesh(getBoxGeo(1.55, 0.36, 0.96), bodyAltMat));
  jawMesh.position.set(0.72, -0.1, 0);
  jaw.add(jawMesh);
  for (const sign of [-1, 1]) {
    addVoxelDetails(head, spineMat, [[0.54, 0.16, 0.22, 1.04, 0.43, sign * 0.73, 0, 0, -0.14], [0.43, 0.30, 0.20, -0.37, 0.91, sign * 0.45, 0, 0, -0.4]], true);
    addVoxelDetails(head, fangMat, [[0.18, 0.24, 0.15, 1.76, -0.31, sign * 0.38], [0.16, 0.20, 0.14, 2.15, -0.28, sign * 0.37]]);
    addVoxelDetails(jaw, fangMat, [[0.16, 0.22, 0.14, 1.1, 0.11, sign * 0.37]]);
  }
  addVoxelDetails(head, seamMat, [[0.19, 0.12, 0.71, 2.25, -0.29, 0]]);

  head.add(skull, snout, nostrilL, nostrilR, eyeLOuter, eyeLInner, eyeROuter, eyeRInner, hornL, hornR, jaw);
  neckParent.add(head);

  // Blocky Hinged Ender Dragon Wings (zero cones!)
  function buildWing(sideSign) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.45, 0.78, sideSign * 1.1);
    const innerArm = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.42, 3.85), bodyAltMat));
    innerArm.position.set(0.2, 0.08, sideSign * 1.9);
    shoulder.add(innerArm);
    addWingWeb(shoulder, wingMat, sideSign, 4.1, 3.82, 0.3, -0.02, [0.55, 0.68, 0.87, 1, 0.92, 0.86]);
    addVoxelDetails(shoulder, spineMat, [[0.22, 0.16, 3.95, -1.14, 0.01, sideSign * 1.65, 0, -sideSign * 0.63]], true);

    const tip = new THREE.Group();
    tip.position.set(0.2, 0.08, sideSign * 3.82);
    const outerArm = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.3, 4.4), bodyAltMat));
    outerArm.position.set(0.08, 0, sideSign * 2.18);
    tip.add(outerArm);
    addWingWeb(tip, wingMat, sideSign, 3.7, 4.43, 0.18, -0.04, [1, 0.92, 0.78, 0.83, 0.66, 0.50, 0.29, 0.15]);
    addVoxelDetails(tip, spineMat, [[0.18, 0.14, 2.75, -1.41, -0.03, sideSign * 0.93, 0, -sideSign * 0.76], [0.15, 0.13, 2.6, -0.66, -0.035, sideSign * 2.72, 0, -sideSign * 0.42]], true);
    shoulder.add(tip);
    return { shoulder, tip };
  }

  const leftWing = buildWing(1);
  const rightWing = buildWing(-1);
  root.add(leftWing.shoulder, rightWing.shoulder);

  // Articulated 5-segment Voxel Tail with Gray Dorsal Plates
  const tail = new THREE.Group();
  tail.position.set(-2.4, 0.12, 0);
  const tailSegments = [];
  let tailParent = tail;
  for (let i = 0; i < 5; i++) {
    const s = 1.0 - i * 0.12;
    const tSeg = new THREE.Group();
    tSeg.position.set(i === 0 ? 0 : -1.05 * (s + 0.12), 0, 0);
    const tBox = enableShadow(new THREE.Mesh(getBoxGeo(1.05 * s, 0.85 * s, 0.85 * s), bodyMat));
    tBox.position.x = -0.52 * s;
    const tSpine = enableShadow(new THREE.Mesh(getBoxGeo(0.42 * s, 0.36 * s, 0.24 * s), spineMat));
    tSpine.position.set(-0.52 * s, 0.56 * s, 0);
    tSeg.add(tBox, tSpine);
    tailParent.add(tSeg);
    tailSegments.push(tSeg);
    tailParent = tSeg;
  }
  root.add(tail);

  // 4 Blocky Tucked Ender Dragon Legs
  const legs = [
    [1.35, 0.95],
    [1.35, -0.95],
    [-1.45, 0.95],
    [-1.45, -0.95],
  ].map(([lx, lz]) => {
    const joint = new THREE.Group();
    joint.position.set(lx, -0.55, lz);
    const leg = enableShadow(new THREE.Mesh(getBoxGeo(0.75, 1.1, 0.55), bodyAltMat));
    leg.position.y = -0.33;
    leg.rotation.z = 0.45;
    const claw = new THREE.Mesh(getBoxGeo(0.62, 0.24, 0.52), spineMat);
    claw.position.set(-0.35, -0.87, 0);
    addVoxelDetails(claw, fangMat, [[0.24, 0.11, 0.09, 0.33, -0.06, 0.14], [0.24, 0.11, 0.09, 0.33, -0.06, -0.14]]);
    joint.add(leg, claw);
    root.add(joint);
    return joint;
  });

  const hpBar = createHealthBar(5.4, 0.44, 0xe879f9);
  hpBar.position.set(0, 5.55, 0);
  group.add(hpBar);

  batchUnitParts(root, {});

  const mouthGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mouthGlow = new THREE.Mesh(getBoxGeo(0.72, 0.58, 0.62), mouthGlowMat);
  mouthGlow.position.set(1.85, -0.26, 0);
  mouthGlow.visible = false;
  head.add(mouthGlow);

  const breathGroup = new THREE.InstancedMesh(getBoxGeo(1, 1, 1), new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  }), BOSS_BREATH_BLOCKS);
  breathGroup.position.set(2.05, -0.26, 0);
  breathGroup.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  breathGroup.frustumCulled = false;
  breathGroup.visible = false;
  head.add(breathGroup);

  return { group, root, leftWing, rightWing, head, jaw, neckSegments, tailSegments, legs, seamMat, hpBar, mouthGlow, breathGroup };
}

export function updateDragonBoss(dragonObj, simDragon, time, camera, dt = 1 / 60, newRound = false, fireGroundY = null) {
  const active = Boolean(simDragon && simDragon.alive === true && (simDragon.hp ?? 0) > 0);
  dragonObj.group.visible = active;
  if (!active) {
    dragonObj.yaw = undefined;
    if (dragonObj.breathGroup) dragonObj.breathGroup.visible = false;
    if (dragonObj.mouthGlow) dragonObj.mouthGlow.visible = false;
    return;
  }

  const wx = gameToWorldX(simDragon.x ?? 200);
  const wy = gameToWorldY(simDragon.y ?? 95);
  const wz = laneToWorldZ(simDragon.laneOffset ?? 0);
  dragonObj.group.position.set(wx, wy, wz);

  const firePhase = simDragon.firePhase ?? 'idle';
  const isWindup = firePhase === 'windup';
  const isBreathing = firePhase === 'breath';
  const swoopPhase = simDragon.swoopPhase ?? 'idle';
  const swoopTelegraph = swoopPhase === 'telegraph';
  const swoopDive = swoopPhase === 'dive';
  const swoopPullout = swoopPhase === 'pullout';
  const swoopActive = swoopPhase !== 'idle';
  const dir = (swoopActive
    ? (simDragon.swoopDir ?? simDragon.vx ?? 1)
    : firePhase !== 'idle'
      ? (simDragon.fireDir ?? simDragon.vx ?? 1)
      : (simDragon.vx ?? simDragon.dir ?? 1)) >= 0 ? 1 : -1;
  const facing = dir >= 0 ? 0 : Math.PI;
  if (newRound || dragonObj.yaw === undefined) {
    dragonObj.yaw = facing;
    dragonObj.root.rotation.z = 0;
  }
  const turn = THREE.MathUtils.euclideanModulo(facing - dragonObj.yaw + Math.PI, Math.PI * 2) - Math.PI;
  const yawSpeed = (firePhase !== 'idle' || swoopActive) ? 12 : 7;
  dragonObj.yaw += turn * (1 - Math.exp(-yawSpeed * dt));
  dragonObj.root.rotation.y = dragonObj.yaw;
  dragonObj.root.rotation.x = -turn * 0.16;

  const targetWx = gameToWorldX(simDragon.fireX ?? simDragon.x ?? 200);
  const targetWy = Number.isFinite(fireGroundY) ? fireGroundY : gameToWorldY(simDragon.fireY ?? 240);
  const targetWz = laneToWorldZ(simDragon.fireLane ?? 0);
  const aimPitch = -THREE.MathUtils.clamp(
    Math.atan2(Math.max(2, wy - targetWy), Math.max(4, Math.abs(targetWx - wx))),
    0.18,
    0.85,
  );

  const diving = simDragon.grabPhase === 'dive';
  const carrying = simDragon.grabPhase === 'carry';
  const pitch = swoopDive
    ? -0.58
    : swoopPullout
      ? 0.46
      : swoopTelegraph
        ? 0.26
        : diving
          ? -0.36
          : carrying
            ? 0.19
            : isBreathing
              ? aimPitch * 0.42
              : isWindup
                ? 0.08
                : 0;
  dragonObj.root.rotation.z += (pitch - dragonObj.root.rotation.z) * (1 - Math.exp(-(swoopActive ? 10 : 6) * dt));
  dragonObj.root.position.y = swoopDive ? 0 : Math.sin(time * 5.2 - 0.7) * 0.22;

  let flap;
  let tipFlap;
  let wingSweep = 0;
  if (swoopTelegraph) {
    flap = 0.72 + Math.sin(time * 8) * 0.14;
    tipFlap = 0.35;
    wingSweep = -0.15;
  } else if (swoopDive) {
    flap = 0.22 + Math.sin(time * 16) * 0.10;
    tipFlap = -0.25;
    wingSweep = -0.58;
  } else if (swoopPullout) {
    flap = Math.sin(time * 12) * 0.78;
    tipFlap = Math.sin(time * 12 - 0.85) * 0.52;
    wingSweep = -0.05;
  } else {
    flap = Math.sin(time * 5.2) * 0.55;
    tipFlap = Math.sin(time * 5.2 - 0.85) * 0.42;
  }
  const wingBlend = 1 - Math.exp(-Math.max(0, dt) * 12);
  dragonObj.leftWing.shoulder.rotation.x = flap;
  dragonObj.leftWing.tip.rotation.x = tipFlap;
  dragonObj.rightWing.shoulder.rotation.x = -flap;
  dragonObj.rightWing.tip.rotation.x = -tipFlap;
  dragonObj.leftWing.shoulder.rotation.y += (wingSweep - dragonObj.leftWing.shoulder.rotation.y) * wingBlend;
  dragonObj.rightWing.shoulder.rotation.y = -dragonObj.leftWing.shoulder.rotation.y;

  const fireDuration = simDragon.fireDuration || 0.95;
  const breathElapsed = isBreathing
    ? THREE.MathUtils.clamp(fireDuration - (simDragon.firePhaseTimer ?? 0), 0, fireDuration)
    : 0;
  const charge = isWindup
    ? smoothStep(1 - (simDragon.firePhaseTimer ?? 0) / 0.42)
    : 0;
  const release = isBreathing
    ? smoothStep(breathElapsed / 0.08) * (1 - smoothStep((breathElapsed - (fireDuration - 0.14)) / 0.14))
    : 0;
  const breathRecoil = isBreathing ? Math.sin(time * 28) * 0.025 : 0;

  dragonObj.head.rotation.z = swoopTelegraph
    ? 0.28
    : swoopDive
      ? -0.22
      : swoopPullout
        ? 0.18
        : isBreathing
          ? aimPitch * 0.4 + breathRecoil
          : charge * 0.24;
  dragonObj.jaw.rotation.z = swoopTelegraph
    ? -0.56
    : swoopDive
      ? -0.48
      : swoopPullout
        ? -0.34
        : -0.06 - charge * 0.62 - release * 0.56;
  dragonObj.seamMat.emissiveIntensity = swoopTelegraph
    ? 2.2 + 0.5 * Math.sin(time * 18)
    : swoopDive
      ? 3.0
      : swoopPullout
        ? 1.9
        : 0.4 + charge * 1.5 + release * 2.2 + (simDragon.hurtFlash ?? 0) * 3;
  for (let i = 0; i < dragonObj.legs.length; i++) {
    dragonObj.legs[i].rotation.z = (swoopDive ? -0.52 : carrying ? -0.42 : diving ? -0.2 : 0.14) +
      Math.sin(time * 5.2 - i * 0.45) * 0.10 - release * 0.32;
  }

  // Undulate articulated voxel neck & tail segments
  if (dragonObj.neckSegments) {
    dragonObj.neckSegments.forEach((seg, i) => {
      seg.rotation.z = Math.sin(time * 3.0 - i * 0.6) * 0.07 +
        (swoopDive ? -0.08 : swoopTelegraph ? 0.12 : swoopPullout ? 0.08 :
          isBreathing ? aimPitch * 0.14 + breathRecoil * 0.4 : charge * 0.10);
    });
  }
  if (dragonObj.tailSegments) {
    dragonObj.tailSegments.forEach((seg, i) => {
      seg.rotation.y = Math.sin(time * 3.8 - i * 0.55) * 0.14;
      seg.rotation.z = Math.cos(time * 2.6 - i * 0.5) * 0.05;
    });
  }

  // Throat/mouth glow during windup & breath
  const breathElem = simDragon.fireElement || 'fire';
  const palette = BOSS_BREATH_PALETTES[breathElem] || bossFirePalette;
  const mouthGlow = dragonObj.mouthGlow;
  if (mouthGlow) {
    const showGlow = isWindup || isBreathing;
    mouthGlow.visible = showGlow;
    if (showGlow) {
      const pulse = isBreathing
        ? 0.92 + Math.sin(time * 32) * 0.18
        : 0.45 + charge * 0.65 + Math.sin(time * 18) * 0.08 * charge;
      mouthGlow.scale.setScalar(pulse);
      if (isWindup) {
        mouthGlow.material.color.lerpColors(palette[2], palette[1], charge);
        mouthGlow.material.opacity = 0.5 + charge * 0.45;
      } else {
        mouthGlow.material.color.copy(palette[0]);
        mouthGlow.material.opacity = 0.72 + release * 0.25;
      }
    }
  }

  // Continuous 3D voxel breath stream anchored directly inside dragon's mouth
  const breath = dragonObj.breathGroup;
  if (breath) {
    breath.visible = isBreathing;
    if (isBreathing) {
      dragonObj.group.updateMatrixWorld(true);
      breathTarget.set(targetWx, targetWy + 0.35, targetWz);
      breath.parent.worldToLocal(breathTarget).sub(breath.position);
      const length = breathTarget.length();
      if (length > 0.001) breath.quaternion.setFromUnitVectors(forwardAxis, breathTarget.normalize());

      const travelTime = THREE.MathUtils.clamp(length / 58, 0.12, 0.22);
      const streamCutoff = Math.max(0.05, fireDuration - travelTime * 0.85);
      const isIce = breathElem === 'ice';
      const isPoison = breathElem === 'poison';
      const isThunder = breathElem === 'thunder';
      const thunderTick = isThunder ? Math.floor(time * 28) * 3.1 : 0;
      let visibleBlocks = 0;
      for (let i = 0; i < BOSS_BREATH_BLOCKS; i++) {
        const phase = ((breathElapsed / travelTime) - (i / BOSS_BREATH_BLOCKS));
        const emitAge = breathElapsed - (i / BOSS_BREATH_BLOCKS) * travelTime;
        if (emitAge < 0) continue;
        const cycle = Math.floor(phase);
        const emittedAt = cycle * travelTime + (i / BOSS_BREATH_BLOCKS) * travelTime;
        if (emittedAt > streamCutoff) continue;
        const p = phase - cycle;
        if (p <= 0 || p >= 1) continue;

        const core = i % 3 !== 2;
        const angle = i * 2.39996 + time * 14 + p * 3.4;
        let coneSpread = (0.14 + p * p * (1.25 + length * 0.05)) * (core ? 0.38 : 1.0);
        if (isPoison) coneSpread *= 1.12;
        const fade = smoothStep(p / 0.08) * (1 - smoothStep((p - 0.8) / 0.2));
        let baseSize = (0.28 + p * 0.58) * fade * (core ? 0.95 : 0.72);
        let stretch = (0.55 + length * (core ? 0.065 : 0.038)) * fade;
        let offY = Math.sin(angle) * coneSpread;
        let offZ = Math.cos(angle) * coneSpread;
        if (isIce) {
          stretch *= 1.25;
          baseSize *= 0.82;
        } else if (isPoison) {
          baseSize *= 1.15;
        } else if (isThunder) {
          stretch *= 1.45;
          baseSize *= 0.62;
          const jitter = Math.sin(i * 7.3 + thunderTick);
          const jitter2 = Math.cos(i * 5.1 + thunderTick * 1.3);
          offY = jitter * (0.35 + p * 0.95) * (core ? 0.55 : 1.15);
          offZ = jitter2 * (0.35 + p * 0.95) * (core ? 0.55 : 1.15);
        }
        breathTransform.position.set(p * length, offY, offZ);
        breathTransform.rotation.set(angle, p * 0.32, -p * 0.24);
        breathTransform.scale.set(stretch, baseSize, baseSize);
        breathTransform.updateMatrix();
        breath.setMatrixAt(visibleBlocks, breathTransform.matrix);
        const colorIdx = core
          ? Math.min(2, Math.floor(p * 3))
          : Math.min(4, 2 + Math.floor(p * 3));
        breath.setColorAt(visibleBlocks++, palette[colorIdx]);
      }
      breath.count = visibleBlocks;
      breath.instanceMatrix.needsUpdate = true;
      if (breath.instanceColor) breath.instanceColor.needsUpdate = true;
    }
  }

  const maxHp = simDragon.maxHp || 180;
  setHealthBarRatio(dragonObj.hpBar, (simDragon.hp ?? maxHp) / maxHp, camera);
}

// ============================================================================
// 7. Pixelated Minecraft Projectiles & Stuck Arrows
// ============================================================================

export function createProjectileMesh(kind) {
  const group = new THREE.Group();
  if (kind === ArrowKind.Boulder) {
    // Chunky Minecraft Cobblestone Boulder (clustered cubes, zero dodecahedrons)
    const cobbleMat = voxelMat(PALETTE.cobble, { tex: 'cobblestone', roughness: 0.96 });
    const darkStoneMat = voxelMat(PALETTE.stoneDark, { tex: 'crackedStoneBricks', roughness: 0.96 });
    const core = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), cobbleMat));
    const chunkA = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.55, 0.55), darkStoneMat));
    chunkA.position.set(0.32, 0.24, 0.22);
    const chunkB = enableShadow(new THREE.Mesh(getBoxGeo(0.48, 0.48, 0.48), cobbleMat));
    chunkB.position.set(-0.28, -0.22, -0.24);
    group.add(core, chunkA, chunkB);
  } else {
    const isFire = kind === ArrowKind.Fire;
    const isIce = kind === ArrowKind.Ice;
    const isPoison = kind === ArrowKind.Poison;
    const shaft = new THREE.Mesh(
      getBoxGeo(1.75, 0.09, 0.09),
      voxelMat(isFire ? PALETTE.oakLog : PALETTE.oakPlank, { tex: isFire ? 'oakLog' : 'oakPlanks' })
    );
    group.add(shaft);

    // Stepped voxel arrowhead (flint/iron, fire, ice, or poison)
    const tipMat = isFire
      ? voxelMat(PALETTE.fireCore, { emissive: PALETTE.fireOuter, emissiveIntensity: 2.4, roughness: 0.2 })
      : isIce
        ? voxelMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 2.0, roughness: 0.15 })
        : isPoison
          ? voxelMat(0xd9f99d, { emissive: 0x22c55e, emissiveIntensity: 2.0, roughness: 0.25 })
          : voxelMat(PALETTE.steel, { tex: 'ironBlock', metalness: 0.72, roughness: 0.35 });
    const tipBase = new THREE.Mesh(getBoxGeo(0.18, 0.22, 0.22), tipMat);
    tipBase.position.x = 0.86;
    const tipPoint = new THREE.Mesh(getBoxGeo(0.2, 0.12, 0.12), tipMat);
    tipPoint.position.x = 1.02;
    group.add(tipBase, tipPoint);

    // Crossed pixel feather fletching
    const fletchColor = isFire ? 0xf97316 : isIce ? 0x38bdf8 : isPoison ? 0x4ade80 : 0xf8fafc;
    const fletchEmissive = isFire ? 0xea580c : isIce ? 0x0ea5e9 : isPoison ? 0x16a34a : 0x000000;
    const fletchMat = voxelMat(fletchColor, {
      emissive: fletchEmissive,
      emissiveIntensity: (isFire || isIce || isPoison) ? 1.1 : 0,
      roughness: 0.9,
    });
    const fletchV = new THREE.Mesh(getBoxGeo(0.38, 0.26, 0.05), fletchMat);
    fletchV.position.x = -0.78;
    const fletchH = new THREE.Mesh(getBoxGeo(0.38, 0.05, 0.26), fletchMat);
    fletchH.position.x = -0.78;
    group.add(fletchV, fletchH);

    if (isFire || isIce || isPoison) {
      const auraColor = isFire ? 0xf97316 : isIce ? 0x7dd3fc : 0x4ade80;
      const auraMat = new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity: 0.72 });
      const aura1 = new THREE.Mesh(getBoxGeo(0.42, 0.34, 0.34), auraMat);
      aura1.position.x = 0.72;
      const aura2 = new THREE.Mesh(getBoxGeo(0.3, 0.24, 0.24), auraMat);
      aura2.position.x = 0.35;
      group.add(aura1, aura2);
    }
  }
  return group;
}

export function createStuckArrowMesh() {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(
    getBoxGeo(1.28, 0.08, 0.08),
    voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks' })
  );
  const fletchMat = voxelMat(0xf8fafc, { roughness: 0.9 });
  const fletchV = new THREE.Mesh(getBoxGeo(0.28, 0.2, 0.04), fletchMat);
  fletchV.position.x = -0.56;
  const fletchH = new THREE.Mesh(getBoxGeo(0.28, 0.04, 0.2), fletchMat);
  fletchH.position.x = -0.56;
  group.add(shaft, fletchV, fletchH);
  return group;
}

// ============================================================================
// 8. Instanced Projectile Batch Renderer
// ============================================================================

const _projMat4 = new THREE.Matrix4();
const _projPos = new THREE.Vector3();
const _projQuat = new THREE.Quaternion();
const _projEuler = new THREE.Euler();
const _projScale = new THREE.Vector3(1, 1, 1);

function mergeColoredBoxes(specs) {
  const positions = [];
  const normals = [];
  const colors = [];
  const c = new THREE.Color();

  for (let i = 0; i < specs.length; i++) {
    const [w, h, d, ox, oy, oz, hex] = specs[i];
    const box = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const posAttr = box.attributes.position;
    const normAttr = box.attributes.normal;
    c.setHex(hex);
    for (let v = 0; v < posAttr.count; v++) {
      positions.push(posAttr.getX(v) + ox, posAttr.getY(v) + oy, posAttr.getZ(v) + oz);
      normals.push(normAttr.getX(v), normAttr.getY(v), normAttr.getZ(v));
      colors.push(c.r, c.g, c.b);
    }
    box.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  _sharedGeometries.add(geo);
  return geo;
}

function buildArrowKindGeometry(kind) {
  if (kind === ArrowKind.Boulder) {
    return mergeColoredBoxes([
      [0.95, 0.95, 0.95, 0, 0, 0, PALETTE.cobble],
      [0.55, 0.55, 0.55, 0.32, 0.24, 0.22, PALETTE.stoneDark],
      [0.48, 0.48, 0.48, -0.28, -0.22, -0.24, PALETTE.cobble],
    ]);
  }
  const isFire = kind === ArrowKind.Fire;
  const isIce = kind === ArrowKind.Ice;
  const isPoison = kind === ArrowKind.Poison;
  const elementColor = isFire || isIce || isPoison ? undefined : MAGIC_ELEMENT_META[ARROW_MAGIC_ELEMENT[kind]]?.hex;
  const shaftHex = isFire ? PALETTE.oakLog : PALETTE.oakPlank;
  const tipHex = elementColor ?? (isFire ? PALETTE.fireCore : isIce ? 0xe0f2fe : isPoison ? 0xd9f99d : PALETTE.steel);
  const fletchHex = elementColor ?? (isFire ? 0xf97316 : isIce ? 0x38bdf8 : isPoison ? 0x4ade80 : 0xf8fafc);
  const specs = [
    [1.75, 0.09, 0.09, 0, 0, 0, shaftHex],
    [0.18, 0.22, 0.22, 0.86, 0, 0, tipHex],
    [0.2, 0.12, 0.12, 1.02, 0, 0, tipHex],
    [0.38, 0.26, 0.05, -0.78, 0, 0, fletchHex],
    [0.38, 0.05, 0.26, -0.78, 0, 0, fletchHex],
  ];
  if (isFire || isIce || isPoison || elementColor) {
    const auraHex = elementColor ?? (isFire ? 0xf97316 : isIce ? 0x7dd3fc : 0x4ade80);
    specs.push([0.36, 0.28, 0.28, 0.72, 0, 0, auraHex]);
    specs.push([0.24, 0.2, 0.2, 0.35, 0, 0, auraHex]);
  }
  return mergeColoredBoxes(specs);
}

export function createProjectileBatches(maxArrows = 256, maxStuckArrows = 160) {
  const group = new THREE.Group();
  const matMatteKey = 'proj_mat_lambert_vc';
  if (!_matCache.has(matMatteKey)) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    _matCache.set(matMatteKey, m);
    _sharedMaterials.add(m);
  }
  const matMatte = _matCache.get(matMatteKey);

  const matGlowKey = 'proj_mat_basic_vc';
  if (!_matCache.has(matGlowKey)) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true });
    _matCache.set(matGlowKey, m);
    _sharedMaterials.add(m);
  }
  const matGlow = _matCache.get(matGlowKey);

  const kinds = [
    [ArrowKind.Normal, false],
    [ArrowKind.Fire, true],
    [ArrowKind.Ice, true],
    [ArrowKind.Poison, true],
    [ArrowKind.Thunder, true],
    [ArrowKind.Earth, true],
    [ArrowKind.Wind, true],
    [ArrowKind.Boulder, false],
  ];

  const arrowBatches = {};
  for (const [kind, isGlow] of kinds) {
    const geo = buildArrowKindGeometry(kind);
    const mesh = new THREE.InstancedMesh(geo, isGlow ? matGlow : matMatte, maxArrows);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    arrowBatches[kind] = mesh;
  }

  const stuckGeo = mergeColoredBoxes([
    [1.28, 0.08, 0.08, 0, 0, 0, PALETTE.oakPlank],
    [0.28, 0.2, 0.04, -0.56, 0, 0, 0xf8fafc],
    [0.28, 0.04, 0.2, -0.56, 0, 0, 0xf8fafc],
  ]);
  const stuckBatch = new THREE.InstancedMesh(stuckGeo, matMatte, maxStuckArrows);
  stuckBatch.count = 0;
  stuckBatch.frustumCulled = false;
  stuckBatch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(stuckBatch);

  return { group, arrowBatches, stuckBatch, maxArrows, maxStuckArrows };
}

export function updateProjectileBatches(batches, sim) {
  if (!batches || !sim) return;
  const { arrowBatches, stuckBatch, maxArrows, maxStuckArrows } = batches;
  const counts = {
    [ArrowKind.Normal]: 0,
    [ArrowKind.Fire]: 0,
    [ArrowKind.Ice]: 0,
    [ArrowKind.Poison]: 0,
    [ArrowKind.Thunder]: 0,
    [ArrowKind.Earth]: 0,
    [ArrowKind.Wind]: 0,
    [ArrowKind.Boulder]: 0,
  };

  const arrows = sim.arrows;
  if (arrows) {
    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i];
      if (!a || a.active === false) continue;
      const kind = arrowBatches[a.kind] ? a.kind : ArrowKind.Normal;
      const idx = counts[kind];
      if (idx >= maxArrows) continue;
      const wx = gameToWorldX(a.x);
      const wy = gameToWorldY(a.y);
      const wz = laneToWorldZ(a.laneOffset ?? 0);
      _projPos.set(wx, wy, wz);
      if (kind === ArrowKind.Boulder) {
        const spin = (a.age ?? 0) * 6.5;
        _projEuler.set(spin * 0.7, spin * 0.5, -spin);
        _projScale.setScalar(a.scale ?? 1);
      } else {
        const vx = a.vx ?? 1;
        const vy = -(a.vy ?? 0);
        if (a.fromSpectator) {
          const dx = vx * FIELD_COLUMNS / GAME_WIDTH;
          const dz = laneToWorldZ(a.laneSpeed);
          _projEuler.set(0, Math.atan2(-dz, dx), Math.atan2(vy * 0.2, Math.hypot(dx, dz)), 'YZX');
        } else {
          _projEuler.set(0, 0, Math.atan2(vy, vx), 'XYZ');
        }
        _projScale.setScalar(1);
      }
      _projQuat.setFromEuler(_projEuler);
      _projMat4.compose(_projPos, _projQuat, _projScale);
      arrowBatches[kind].setMatrixAt(idx, _projMat4);
      counts[kind] = idx + 1;
    }
  }

  for (const kind in arrowBatches) {
    const mesh = arrowBatches[kind];
    const count = counts[kind] | 0;
    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const stuck = sim.stuckArrows;
  let stuckCount = 0;
  if (stuck) {
    for (let i = 0; i < stuck.length && stuckCount < maxStuckArrows; i++) {
      const s = stuck[i];
      if (!s) continue;
      const wx = gameToWorldX(s.x);
      const wy = gameToWorldY(s.y);
      const wz = laneToWorldZ(s.laneOffset ?? 0);
      _projPos.set(wx, wy, wz);
      _projEuler.set(0, 0, s.angle ?? 0);
      _projScale.setScalar(1);
      _projQuat.setFromEuler(_projEuler);
      _projMat4.compose(_projPos, _projQuat, _projScale);
      stuckBatch.setMatrixAt(stuckCount, _projMat4);
      stuckCount++;
    }
  }
  stuckBatch.count = stuckCount;
  if (stuckCount > 0) {
    stuckBatch.instanceMatrix.clearUpdateRanges();
    stuckBatch.instanceMatrix.addUpdateRange(0, stuckCount * 16);
    stuckBatch.instanceMatrix.needsUpdate = true;
  }
}
