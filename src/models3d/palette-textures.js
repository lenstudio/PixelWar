import * as THREE from 'three';
import { renderCommanderEmblemSvg } from '../commanders.js';
import {
  _matCache,
  _sharedMaterials,
  mulberry32,
  getBoxGeo,
  enableShadow,
  getPlaneGeo,
  getBasicMat,
} from './voxel-primitives.js';

// ============================================================================
// Minecraft Voxel Palette & Procedural 16x16 Pixel-Art Texture System
// ============================================================================

export const PALETTE = {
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

export const _sidePalettes = [makeDefaultSidePalette(0), makeDefaultSidePalette(1)];

const SIDE_TEX_KINDS = [
  new Set(['woolBlue', 'bannerBlue', 'diamondArmor', 'heavyPlateBlue', 'greatshieldBlue', 'mageRobeBlue', 'mageHatBlue', 'spellbookCoverBlue', 'drakeBlue']),
  new Set(['woolRed', 'bannerRed', 'netheriteGold', 'heavyPlateRed', 'greatshieldRed', 'mageRobeRed', 'mageHatRed', 'spellbookCoverRed', 'drakeRed']),
];

export function registerSideColorMat(side, mat, slot, emissive = false) {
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

export function getCommanderFlagTexture(commander, wide = false, pal = null) {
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


export function makePixelTexture(key, drawFn, size = 16, repeatX = 1, repeatY = 1) {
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

export function getBlockTexture(kind, repeatX = 1, repeatY = 1) {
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

export function voxelMat(color, opts = {}) {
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


export function teamColors(side) {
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

export function createMinecraftHead(faceTexKey, hairColor, size = 0.62) {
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
export function createVoxelTorch(scale = 1.0, outerMat = null, innerMat = null) {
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
