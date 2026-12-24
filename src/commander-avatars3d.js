import * as THREE from '../assets/vendor/three/three.module.min.js';

const _texCache = new Map();

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
  ];
}

function clampByte(n) {
  return Math.max(0, Math.min(255, n | 0));
}

function makeVoxelNoiseTexture(hexColor, seedKey = 'base', variance = 22) {
  const key = `${hexColor}_${seedKey}_${variance}`;
  if (_texCache.has(key)) return _texCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const [r, g, b] = hexToRgb(hexColor);
  const rand = mulberry32(hashString(key));

  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const n = (rand() - 0.5) * variance;
      const edgeDark = x === 0 || y === 0 || x === 15 || y === 15 ? -10 : 0;
      const cr = clampByte(r + n + edgeDark);
      const cg = clampByte(g + n + edgeDark);
      const cb = clampByte(b + n + edgeDark);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set(key, tex);
  return tex;
}

function voxelMat(hexColor, opts = {}) {
  const {
    seed = 'm',
    variance = 20,
    roughness = 0.85,
    metalness = 0.08,
    emissive = 0x000000,
    emissiveIntensity = 0,
    textured = true,
  } = opts;
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    userData: { voxelColor: hexColor },
    map: textured ? makeVoxelNoiseTexture(hexColor, seed, variance) : null,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    ...(textured ? {} : { color: hexColor }),
  });
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function addHeadgear(headGroup, a, mats) {
  const { trimMat, hairMat, glowMat } = mats;
  switch (a.headgear) {
    case 'ironHelm': {
      const steel = voxelMat('#94a3b8', { seed: 'helm', roughness: 0.42, metalness: 0.4 });
      const darkSteel = voxelMat('#64748b', { seed: 'helm_d', roughness: 0.5, metalness: 0.35 });
      headGroup.add(box(1.06, 0.42, 1.06, steel, 0, 0.34, 0));
      headGroup.add(box(1.12, 0.16, 1.12, darkSteel, 0, 0.18, 0.02));
      headGroup.add(box(0.16, 0.46, 0.14, trimMat, 0, 0.24, 0.52));
      headGroup.add(box(0.2, 0.2, 0.9, trimMat, 0, 0.58, 0));
      break;
    }
    case 'wimple': {
      const cloth = voxelMat('#f8fafc', { seed: 'wimple', roughness: 0.95 });
      const clothDim = voxelMat('#e2e8f0', { seed: 'wimple_d', roughness: 0.95 });
      headGroup.add(box(1.08, 0.4, 1.06, cloth, 0, 0.34, -0.02));
      headGroup.add(box(0.2, 0.72, 0.96, clothDim, -0.5, -0.02, -0.04));
      headGroup.add(box(0.2, 0.72, 0.96, clothDim, 0.5, -0.02, -0.04));
      headGroup.add(box(0.92, 0.12, 0.92, trimMat, 0, 0.56, 0));
      break;
    }
    case 'architectCap': {
      const cap = voxelMat('#334155', { seed: 'cap' });
      headGroup.add(box(1.12, 0.28, 1.12, cap, 0, 0.36, 0));
      headGroup.add(box(0.84, 0.22, 0.84, trimMat, 0, 0.54, 0));
      headGroup.add(box(1.22, 0.08, 0.42, voxelMat('#94a3b8', { seed: 'visor' }), 0, 0.24, 0.5));
      break;
    }
    case 'stoneHorns': {
      const horn = voxelMat('#d6d3d1', { seed: 'horn', variance: 28 });
      headGroup.add(box(1.02, 0.34, 1.02, hairMat, 0, 0.34, 0));
      headGroup.add(box(0.22, 0.48, 0.22, horn, -0.58, 0.46, 0.05));
      headGroup.add(box(0.18, 0.22, 0.18, horn, -0.66, 0.72, 0.05));
      headGroup.add(box(0.22, 0.48, 0.22, horn, 0.58, 0.46, 0.05));
      headGroup.add(box(0.18, 0.22, 0.18, horn, 0.66, 0.72, 0.05));
      headGroup.add(box(1.06, 0.12, 1.06, trimMat, 0, 0.22, 0));
      break;
    }
    case 'rangerHood': {
      const hood = voxelMat('#14532d', { seed: 'hood' });
      const hoodL = voxelMat('#166534', { seed: 'hood_l' });
      headGroup.add(box(1.1, 0.42, 1.12, hood, 0, 0.34, -0.02));
      headGroup.add(box(0.18, 0.62, 0.96, hoodL, -0.5, 0.0, -0.04));
      headGroup.add(box(0.18, 0.62, 0.96, hoodL, 0.5, 0.0, -0.04));
      headGroup.add(box(0.82, 0.18, 0.86, hoodL, 0, 0.56, -0.1));
      break;
    }
    case 'flameHair': {
      const f1 = voxelMat('#dc2626', { seed: 'f1', emissive: 0x7f1d1d, emissiveIntensity: 0.4 });
      const f2 = voxelMat('#f97316', { seed: 'f2', emissive: 0xea580c, emissiveIntensity: 0.55 });
      const f3 = voxelMat('#fde047', { seed: 'f3', emissive: 0xfacc15, emissiveIntensity: 0.7 });
      headGroup.add(box(1.02, 0.3, 1.02, f1, 0, 0.36, 0));
      headGroup.add(box(0.32, 0.36, 0.34, f2, -0.32, 0.62, 0));
      headGroup.add(box(0.32, 0.48, 0.34, f3, 0, 0.68, 0.02));
      headGroup.add(box(0.3, 0.34, 0.34, f2, 0.34, 0.6, -0.02));
      break;
    }
    case 'iceCrown': {
      const ice1 = voxelMat('#e0f2fe', { seed: 'ice1', emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.25 });
      const ice2 = voxelMat('#7dd3fc', { seed: 'ice2', emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.25 });
      headGroup.add(box(1.02, 0.28, 1.02, hairMat, 0, 0.34, 0));
      headGroup.add(box(0.18, 0.62, 0.94, hairMat, -0.5, -0.02, -0.04));
      headGroup.add(box(0.18, 0.62, 0.94, hairMat, 0.5, -0.02, -0.04));
      headGroup.add(box(0.18, 0.34, 0.18, ice2, -0.34, 0.6, 0.34));
      headGroup.add(box(0.22, 0.5, 0.2, ice1, 0, 0.68, 0.36));
      headGroup.add(box(0.18, 0.34, 0.18, ice2, 0.34, 0.6, 0.34));
      break;
    }
    case 'plagueHood': {
      const hood = voxelMat('#14532d', { seed: 'phood' });
      headGroup.add(box(1.12, 0.46, 1.12, hood, 0, 0.32, 0));
      headGroup.add(box(0.18, 0.72, 1.02, hood, -0.52, -0.04, -0.02));
      headGroup.add(box(0.18, 0.72, 1.02, hood, 0.52, -0.04, -0.02));
      headGroup.add(box(1.06, 0.12, 1.06, trimMat, 0, 0.58, 0));
      break;
    }
    case 'plumeHelm': {
      const steel = voxelMat('#991b1b', { seed: 'phelm', roughness: 0.4, metalness: 0.35 });
      const plume = voxelMat('#ef4444', { seed: 'plume' });
      headGroup.add(box(1.06, 0.42, 1.06, steel, 0, 0.34, 0));
      headGroup.add(box(1.1, 0.12, 1.1, trimMat, 0, 0.2, 0));
      headGroup.add(box(0.22, 0.34, 0.9, plume, 0, 0.66, -0.08));
      headGroup.add(box(0.2, 0.28, 0.42, voxelMat('#fca5a5', { seed: 'plume2' }), 0, 0.76, -0.45));
      break;
    }
    case 'ironCrown': {
      const brass = voxelMat('#b45309', { seed: 'crown', roughness: 0.4, metalness: 0.45 });
      headGroup.add(box(1.02, 0.24, 1.02, hairMat, 0, 0.34, 0));
      headGroup.add(box(1.08, 0.24, 1.08, brass, 0, 0.48, 0));
      headGroup.add(box(0.2, 0.2, 0.2, trimMat, -0.36, 0.66, 0.36));
      headGroup.add(box(0.2, 0.22, 0.2, trimMat, 0, 0.68, 0.36));
      headGroup.add(box(0.2, 0.2, 0.2, trimMat, 0.36, 0.66, 0.36));
      break;
    }
    case 'boltBand': {
      headGroup.add(box(1.02, 0.32, 1.02, hairMat, 0, 0.34, 0));
      headGroup.add(box(0.18, 0.52, 0.86, hairMat, -0.48, -0.02, -0.06));
      headGroup.add(box(0.18, 0.52, 0.86, hairMat, 0.48, -0.02, -0.06));
      headGroup.add(box(1.08, 0.12, 1.08, trimMat, 0, 0.24, 0));
      headGroup.add(box(0.16, 0.28, 0.12, glowMat, 0, 0.32, 0.56));
      break;
    }
    case 'wolfHelm': {
      const fur = voxelMat('#334155', { seed: 'wolf' });
      const ear = voxelMat('#94a3b8', { seed: 'wolf_e' });
      headGroup.add(box(1.08, 0.38, 1.08, fur, 0, 0.34, 0));
      headGroup.add(box(0.24, 0.28, 0.24, ear, -0.38, 0.62, 0.1));
      headGroup.add(box(0.24, 0.28, 0.24, ear, 0.38, 0.62, 0.1));
      headGroup.add(box(1.12, 0.1, 1.12, trimMat, 0, 0.18, 0));
      break;
    }
    case 'teslaCoils': {
      const metal = voxelMat('#94a3b8', { seed: 'coil', metalness: 0.6, roughness: 0.3 });
      const orb = voxelMat('#67e8f9', { seed: 'coil_orb', emissive: 0x06b6d4, emissiveIntensity: 0.9 });
      headGroup.add(box(1.02, 0.32, 1.02, hairMat, 0, 0.36, 0));
      headGroup.add(box(0.12, 0.72, 0.12, metal, -0.6, 0.4, 0));
      headGroup.add(box(0.12, 0.72, 0.12, metal, 0.6, 0.4, 0));
      headGroup.add(box(0.22, 0.22, 0.22, orb, -0.6, 0.82, 0));
      headGroup.add(box(0.22, 0.22, 0.22, orb, 0.6, 0.82, 0));
      break;
    }
    case 'dragonCrown': {
      const horn = voxelMat('#e879f9', { seed: 'dh', emissive: 0xa21caf, emissiveIntensity: 0.4 });
      const band = voxelMat('#a21caf', { seed: 'db' });
      headGroup.add(box(1.02, 0.28, 1.02, hairMat, 0, 0.34, 0));
      headGroup.add(box(1.1, 0.2, 1.1, band, 0, 0.46, 0));
      headGroup.add(box(0.2, 0.56, 0.2, horn, -0.52, 0.64, -0.05));
      headGroup.add(box(0.2, 0.56, 0.2, horn, 0.52, 0.64, -0.05));
      headGroup.add(box(0.2, 0.28, 0.18, voxelMat('#fde047', { seed: 'dgem', emissive: 0xfacc15, emissiveIntensity: 0.6 }), 0, 0.6, 0.46));
      break;
    }
    case 'valkyrieWings': {
      const wing = voxelMat('#fdf2f8', { seed: 'vw' });
      const tip = voxelMat('#fbcfe8', { seed: 'vt' });
      headGroup.add(box(1.02, 0.32, 1.02, hairMat, 0, 0.34, 0));
      headGroup.add(box(0.38, 0.22, 0.14, wing, -0.66, 0.38, 0));
      headGroup.add(box(0.28, 0.2, 0.12, tip, -0.78, 0.54, -0.04));
      headGroup.add(box(0.38, 0.22, 0.14, wing, 0.66, 0.38, 0));
      headGroup.add(box(0.28, 0.2, 0.12, tip, 0.78, 0.54, -0.04));
      headGroup.add(box(1.08, 0.12, 1.08, trimMat, 0, 0.2, 0));
      break;
    }
    case 'wizardHat': {
      const hat1 = voxelMat('#312e81', { seed: 'wh1' });
      const hat2 = voxelMat('#3730a3', { seed: 'wh2' });
      const hat3 = voxelMat('#4f46e5', { seed: 'wh3' });
      headGroup.add(box(1.56, 0.12, 1.56, hat1, 0, 0.42, 0));
      headGroup.add(box(0.92, 0.36, 0.92, hat2, 0, 0.62, 0));
      headGroup.add(box(0.56, 0.38, 0.56, hat3, 0, 0.92, -0.06));
      headGroup.add(box(0.28, 0.28, 0.28, hat3, 0, 1.18, -0.14));
      headGroup.add(box(0.22, 0.14, 0.12, voxelMat('#fde047', { seed: 'wstar', emissive: 0xfacc15, emissiveIntensity: 0.6 }), 0, 0.58, 0.48));
      break;
    }
    case 'boneHorns': {
      const bone = voxelMat('#fef3c7', { seed: 'bone' });
      headGroup.add(box(1.04, 0.34, 1.04, hairMat, 0, 0.34, 0));
      headGroup.add(box(0.42, 0.18, 0.18, bone, -0.66, 0.38, 0.04));
      headGroup.add(box(0.18, 0.28, 0.18, bone, -0.82, 0.54, 0.04));
      headGroup.add(box(0.42, 0.18, 0.18, bone, 0.66, 0.38, 0.04));
      headGroup.add(box(0.18, 0.28, 0.18, bone, 0.82, 0.54, 0.04));
      break;
    }
    case 'tricorn': {
      const hat = voxelMat('#0f172a', { seed: 'tri' });
      headGroup.add(box(1.48, 0.18, 1.12, hat, 0, 0.42, 0));
      headGroup.add(box(0.92, 0.32, 0.82, voxelMat('#1e293b', { seed: 'tri2' }), 0, 0.62, 0));
      headGroup.add(box(0.96, 0.1, 0.12, trimMat, 0, 0.48, 0.52));
      break;
    }
    case 'hoodMask': {
      const hood = voxelMat('#1e293b', { seed: 'mhood' });
      const dark = voxelMat('#0f172a', { seed: 'mhood2' });
      headGroup.add(box(1.1, 0.42, 1.1, hood, 0, 0.34, 0));
      headGroup.add(box(0.18, 0.72, 1.02, dark, -0.5, -0.02, -0.02));
      headGroup.add(box(0.18, 0.72, 1.02, dark, 0.5, -0.02, -0.02));
      headGroup.add(box(0.44, 0.78, 0.12, voxelMat('#e2e8f0', { seed: 'maskL' }), -0.22, -0.06, 0.47));
      headGroup.add(box(0.44, 0.78, 0.12, voxelMat('#475569', { seed: 'maskR' }), 0.22, -0.06, 0.47));
      break;
    }
    case 'warHorns': {
      const band = voxelMat('#450a0a', { seed: 'whband' });
      const horn = voxelMat('#f5f5f4', { seed: 'whorn' });
      headGroup.add(box(1.06, 0.32, 1.06, band, 0, 0.34, 0));
      headGroup.add(box(0.22, 0.56, 0.22, horn, -0.58, 0.58, 0.04));
      headGroup.add(box(0.22, 0.56, 0.22, horn, 0.58, 0.58, 0.04));
      headGroup.add(box(1.1, 0.12, 1.1, trimMat, 0, 0.2, 0));
      break;
    }
    case 'trollMask': {
      const mask = voxelMat('#57534e', { seed: 'tmask' });
      const tusk = voxelMat('#e7e5e4', { seed: 'ttusk' });
      headGroup.add(box(1.08, 0.4, 1.08, mask, 0, 0.34, 0));
      headGroup.add(box(0.2, 0.44, 0.2, tusk, -0.58, 0.48, 0.1));
      headGroup.add(box(0.2, 0.44, 0.2, tusk, 0.58, 0.48, 0.1));
      headGroup.add(box(1.1, 0.12, 1.1, trimMat, 0, 0.2, 0));
      break;
    }
    case 'nomadHelm': {
      const bronze = voxelMat('#b45309', { seed: 'nhelm', metalness: 0.45, roughness: 0.38 });
      headGroup.add(box(1.06, 0.36, 1.06, bronze, 0, 0.34, 0));
      headGroup.add(box(0.62, 0.26, 0.62, trimMat, 0, 0.58, 0));
      headGroup.add(box(1.12, 0.1, 1.12, trimMat, 0, 0.2, 0));
      break;
    }
    case 'phalanxHelm': {
      const helm = voxelMat('#047857', { seed: 'phhelm', roughness: 0.45, metalness: 0.3 });
      headGroup.add(box(1.06, 0.4, 1.06, helm, 0, 0.34, 0));
      headGroup.add(box(1.1, 0.16, 1.1, voxelMat('#065f46', { seed: 'phhelm2' }), 0, 0.18, 0));
      headGroup.add(box(0.18, 0.48, 0.14, trimMat, 0, 0.26, 0.52));
      break;
    }
    case 'paladinHelm': {
      const helm = voxelMat('#1d4ed8', { seed: 'palhelm', roughness: 0.38, metalness: 0.4 });
      headGroup.add(box(1.06, 0.4, 1.06, helm, 0, 0.34, 0));
      headGroup.add(box(1.12, 0.12, 1.12, trimMat, 0, 0.2, 0));
      headGroup.add(box(0.22, 0.38, 0.72, voxelMat('#dbeafe', { seed: 'palcrest', emissive: 0x60a5fa, emissiveIntensity: 0.4 }), 0, 0.62, 0));
      break;
    }
    default:
      headGroup.add(box(1.02, 0.3, 1.02, hairMat, 0, 0.34, 0));
  }
}

function addBeardAndAccents(headGroup, a, mats) {
  const { hairMat, glowMat } = mats;
  if (a.beard === 'fullBeard') {
    headGroup.add(box(0.94, 0.38, 0.22, hairMat, 0, -0.32, 0.42));
    headGroup.add(box(0.66, 0.24, 0.2, hairMat, 0, -0.54, 0.4));
  } else if (a.beard === 'longBeard') {
    headGroup.add(box(0.9, 0.48, 0.22, hairMat, 0, -0.36, 0.42));
    headGroup.add(box(0.62, 0.44, 0.2, hairMat, 0, -0.74, 0.4));
  } else if (a.beard === 'mossBeard') {
    headGroup.add(box(0.94, 0.36, 0.22, voxelMat('#4d5d33', { seed: 'mossb' }), 0, -0.32, 0.42));
    headGroup.add(box(0.32, 0.26, 0.18, voxelMat('#84cc16', { seed: 'mossg' }), 0.06, -0.52, 0.44));
  } else if (a.beard === 'wildBeard') {
    headGroup.add(box(1.06, 0.42, 0.26, hairMat, 0, -0.34, 0.42));
    headGroup.add(box(0.76, 0.26, 0.22, hairMat, 0, -0.58, 0.42));
  } else if (a.beard === 'mustache') {
    headGroup.add(box(0.68, 0.14, 0.14, hairMat, 0, -0.18, 0.48));
    headGroup.add(box(0.18, 0.14, 0.14, hairMat, -0.3, -0.26, 0.48));
    headGroup.add(box(0.18, 0.14, 0.14, hairMat, 0.3, -0.26, 0.48));
  } else if (a.beard === 'mask') {
    headGroup.add(box(0.86, 0.36, 0.2, voxelMat('#e2e8f0', { seed: 'pmask' }), 0, -0.28, 0.44));
    headGroup.add(box(0.28, 0.22, 0.42, voxelMat('#cbd5e1', { seed: 'pbeak' }), 0, -0.26, 0.62));
  }

  if (a.accentItem === 'goggles') {
    const frame = voxelMat('#1e293b', { seed: 'gframe' });
    headGroup.add(box(1.04, 0.12, 1.04, frame, 0, 0.1, 0.02));
    headGroup.add(box(0.32, 0.24, 0.14, glowMat, -0.24, 0.06, 0.48));
    headGroup.add(box(0.32, 0.24, 0.14, glowMat, 0.24, 0.06, 0.48));
  } else if (a.accentItem === 'eyepatch') {
    const patch = voxelMat('#0f172a', { seed: 'patch' });
    headGroup.add(box(1.02, 0.08, 1.02, patch, 0, 0.12, 0.02));
    headGroup.add(box(0.32, 0.24, 0.12, patch, 0.22, 0.04, 0.48));
  } else if (a.accentItem === 'monocle') {
    const gold = voxelMat('#fde047', { seed: 'mono', metalness: 0.6, roughness: 0.3 });
    headGroup.add(box(0.32, 0.06, 0.08, gold, 0.24, 0.16, 0.5));
    headGroup.add(box(0.32, 0.06, 0.08, gold, 0.24, -0.08, 0.5));
    headGroup.add(box(0.06, 0.3, 0.08, gold, 0.38, 0.04, 0.5));
    headGroup.add(box(0.06, 0.3, 0.08, gold, 0.1, 0.04, 0.5));
  } else if (a.accentItem === 'feather') {
    headGroup.add(box(0.14, 0.44, 0.12, voxelMat('#86efac', { seed: 'feath' }), 0.52, 0.58, -0.06));
    headGroup.add(box(0.12, 0.2, 0.1, voxelMat('#ffffff', { seed: 'feath2' }), 0.56, 0.8, -0.08));
  } else if (a.accentItem === 'scar') {
    headGroup.add(box(0.08, 0.42, 0.06, voxelMat('#ef4444', { seed: 'scar', textured: false }), -0.22, 0.0, 0.48));
  } else if (a.accentItem === 'halo') {
    const halo = new THREE.Group();
    const hMat = voxelMat('#fef08a', { seed: 'halo', emissive: 0xfacc15, emissiveIntensity: 0.85, textured: false });
    halo.add(box(0.86, 0.08, 0.08, hMat, 0, 0, 0.38));
    halo.add(box(0.86, 0.08, 0.08, hMat, 0, 0, -0.38));
    halo.add(box(0.08, 0.08, 0.72, hMat, -0.4, 0, 0));
    halo.add(box(0.08, 0.08, 0.72, hMat, 0.4, 0, 0));
    halo.position.y = 0.82;
    headGroup.add(halo);
    return { halo };
  } else if (a.accentItem === 'frost') {
    const iceMat = voxelMat('#e0f2fe', { seed: 'frost_dot', emissive: 0x38bdf8, emissiveIntensity: 0.85, textured: false });
    headGroup.add(box(0.14, 0.14, 0.14, iceMat, -0.68, 0.12, 0.2));
    headGroup.add(box(0.12, 0.12, 0.12, iceMat, 0.68, -0.06, 0.26));
  } else if (a.accentItem === 'rivets') {
    const rivetMat = voxelMat('#cbd5e1', { seed: 'rivet', metalness: 0.6, roughness: 0.3 });
    headGroup.add(box(0.08, 0.08, 0.06, rivetMat, -0.34, 0.2, 0.56));
    headGroup.add(box(0.08, 0.08, 0.06, rivetMat, 0.34, 0.2, 0.56));
  }
  return {};
}

function addPropsAndWeapons(bodyRoot, leftArm, rightArm, commander, mats) {
  const { trimMat, glowMat } = mats;
  const wood = voxelMat('#78350f', { seed: 'wood' });
  const steel = voxelMat('#cbd5e1', { seed: 'steel', metalness: 0.45, roughness: 0.38 });
  const darkMetal = voxelMat('#475569', { seed: 'dmetal', metalness: 0.4, roughness: 0.45 });
  const primaryMat = voxelMat(commander.color, { seed: `p_${commander.id}` });
  const id = commander.id;
  const extras = { leftWing: null, rightWing: null, floatingFx: null };

  // Wings for airborne/dragon specialists
  if (id === 'draco' || id === 'freya') {
    const wingMat = id === 'draco'
      ? voxelMat('#701a75', { seed: 'w_draco', emissive: 0x4a044e, emissiveIntensity: 0.3 })
      : voxelMat('#fdf2f8', { seed: 'w_freya' });
    const boneMat = id === 'draco' ? voxelMat('#e879f9', { seed: 'wb_d' }) : trimMat;
    const leftWing = new THREE.Group();
    leftWing.position.set(-0.48, 0.25, -0.36);
    leftWing.add(box(1.15, 0.56, 0.08, wingMat, -0.58, 0.14, 0));
    leftWing.add(box(1.2, 0.12, 0.12, boneMat, -0.6, 0.42, 0.02));
    const rightWing = new THREE.Group();
    rightWing.position.set(0.48, 0.25, -0.36);
    rightWing.add(box(1.15, 0.56, 0.08, wingMat, 0.58, 0.14, 0));
    rightWing.add(box(1.2, 0.12, 0.12, boneMat, 0.6, 0.42, 0.02));
    bodyRoot.add(leftWing, rightWing);
    extras.leftWing = leftWing;
    extras.rightWing = rightWing;
  }

  // Hand props
  if (id === 'barton' || id === 'hawke' || id === 'grom') {
    // Tower shield on left arm
    const shield = new THREE.Group();
    shield.add(box(0.16, 1.38, 0.96, primaryMat, -0.26, -0.22, 0.22));
    shield.add(box(0.2, 0.16, 1.0, trimMat, -0.26, 0.42, 0.22));
    shield.add(box(0.2, 0.16, 1.0, trimMat, -0.26, -0.84, 0.22));
    shield.add(box(0.22, 0.3, 0.3, steel, -0.28, -0.2, 0.22));
    leftArm.add(shield);
    // Hammer / mace on right arm
    rightArm.add(box(0.14, 1.1, 0.14, wood, 0.04, -0.1, 0.38));
    rightArm.add(box(0.46, 0.34, 0.34, id === 'grom' ? darkMetal : steel, 0.04, 0.42, 0.38));
  } else if (id === 'clara' || id === 'tesla' || id === 'merlin') {
    // Glowing staff on right arm
    const staff = new THREE.Group();
    staff.add(box(0.12, 1.8, 0.12, wood, 0.04, 0.08, 0.36));
    const orbColor = id === 'clara' ? '#fef08a' : id === 'tesla' ? '#67e8f9' : '#c7d2fe';
    const orbMat = voxelMat(orbColor, { seed: `orb_${id}`, emissive: new THREE.Color(orbColor), emissiveIntensity: 0.9, textured: false });
    staff.add(box(0.32, 0.32, 0.32, orbMat, 0.04, 1.06, 0.36));
    rightArm.add(staff);
  } else if (id === 'robin' || id === 'ignis' || id === 'elsa' || id === 'vick') {
    // Recurve bow on left arm
    const bow = new THREE.Group();
    bow.position.set(-0.08, -0.12, 0.42);
    bow.add(box(0.12, 1.1, 0.12, wood, 0, 0, 0));
    bow.add(box(0.12, 0.22, 0.24, wood, 0, 0.52, -0.12));
    bow.add(box(0.12, 0.22, 0.24, wood, 0, -0.52, -0.12));
    bow.add(box(0.04, 1.18, 0.04, voxelMat('#e5e7eb', { seed: 'str', textured: false }), 0, 0, -0.22));
    leftArm.add(bow);
    // Element arrow or flask in right arm
    if (id === 'vick') {
      rightArm.add(box(0.28, 0.34, 0.28, voxelMat('#22c55e', { seed: 'flask3d', emissive: 0x16a34a, emissiveIntensity: 0.65, textured: false }), 0.04, -0.28, 0.38));
    } else {
      const tipMat = id === 'ignis' ? voxelMat('#f97316', { emissive: 0xf97316, emissiveIntensity: 0.8, textured: false })
        : id === 'elsa' ? voxelMat('#7dd3fc', { emissive: 0x38bdf8, emissiveIntensity: 0.75, textured: false })
          : voxelMat('#4ade80', { emissive: 0x22c55e, emissiveIntensity: 0.5, textured: false });
      rightArm.add(box(0.08, 0.08, 0.96, wood, 0.04, -0.2, 0.45));
      rightArm.add(box(0.16, 0.16, 0.22, tipMat, 0.04, -0.2, 0.96));
    }
  } else if (id === 'lance') {
    // Long jousting lance
    rightArm.add(box(0.12, 0.12, 2.1, steel, 0.06, -0.15, 0.86));
    rightArm.add(box(0.28, 0.28, 0.26, trimMat, 0.06, -0.15, 0.18));
    rightArm.add(box(0.22, 0.22, 0.42, primaryMat, 0.06, -0.15, 1.8));
  } else if (id === 'kahn') {
    // War banner
    rightArm.add(box(0.1, 2.1, 0.1, wood, 0.06, 0.26, 0.34));
    rightArm.add(box(0.06, 0.66, 0.78, primaryMat, 0.06, 0.96, 0.72));
    rightArm.add(box(0.08, 0.22, 0.38, trimMat, 0.06, 0.96, 0.72));
  } else if (id === 'leah') {
    // Twin lightning blades
    const blade = voxelMat('#fef08a', { emissive: 0xeab308, emissiveIntensity: 0.65, textured: false });
    rightArm.add(box(0.08, 0.14, 1.05, blade, 0.04, -0.18, 0.56));
    leftArm.add(box(0.08, 0.14, 1.05, blade, -0.04, -0.18, 0.56));
  } else if (id === 'temur') {
    // Curved saber + bow
    rightArm.add(box(0.1, 0.18, 1.15, steel, 0.06, -0.18, 0.58));
    leftArm.add(box(0.12, 0.96, 0.12, wood, -0.08, -0.12, 0.38));
  } else if (id === 'ug') {
    // Giant spiked troll club
    rightArm.add(box(0.32, 1.48, 0.32, wood, 0.08, 0.28, 0.42));
    rightArm.add(box(0.48, 0.48, 0.48, darkMetal, 0.08, 0.78, 0.42));
  } else if (id === 'ares') {
    // Twin berserk axes
    const axeMat = voxelMat('#fca5a5', { seed: 'axe3d', metalness: 0.4, roughness: 0.35 });
    rightArm.add(box(0.12, 1.35, 0.12, wood, 0.04, 0.05, 0.38));
    rightArm.add(box(0.14, 0.52, 0.48, axeMat, 0.04, 0.56, 0.56));
    leftArm.add(box(0.12, 1.35, 0.12, wood, -0.04, 0.05, 0.38));
    leftArm.add(box(0.14, 0.52, 0.48, axeMat, -0.04, 0.56, 0.56));
  } else if (id === 'jack') {
    // Floating golden dice handled in floatingFx
    rightArm.add(box(0.12, 0.16, 1.0, steel, 0.04, -0.2, 0.5));
  } else if (id === 'draco' || id === 'freya') {
    rightArm.add(box(0.12, 1.75, 0.12, trimMat, 0.06, 0.12, 0.36));
    rightArm.add(box(0.24, 0.42, 0.14, glowMat, 0.06, 1.08, 0.36));
  } else if (id === 'brokk') {
    const shield = new THREE.Group();
    shield.add(box(0.18, 1.44, 1.02, primaryMat, -0.26, -0.22, 0.22));
    shield.add(box(0.22, 0.18, 1.06, trimMat, -0.26, 0.44, 0.22));
    shield.add(box(0.24, 0.34, 0.34, darkMetal, -0.28, -0.18, 0.22));
    leftArm.add(shield);
    rightArm.add(box(0.24, 1.38, 0.24, wood, 0.06, 0.2, 0.4));
    rightArm.add(box(0.46, 0.46, 0.46, darkMetal, 0.06, 0.72, 0.4));
  } else if (id === 'huoqu') {
    const bow = new THREE.Group();
    bow.position.set(-0.08, -0.12, 0.42);
    bow.add(box(0.12, 1.04, 0.12, wood, 0, 0, 0));
    bow.add(box(0.12, 0.2, 0.22, wood, 0, 0.48, -0.12));
    bow.add(box(0.12, 0.2, 0.22, wood, 0, -0.48, -0.12));
    bow.add(box(0.04, 1.12, 0.04, voxelMat('#fde68a', { seed: 'hstr', textured: false }), 0, 0, -0.22));
    leftArm.add(bow);
    rightArm.add(box(0.1, 0.18, 1.25, steel, 0.06, -0.18, 0.62));
  } else if (id === 'liguang') {
    const shield = new THREE.Group();
    shield.add(box(0.16, 1.36, 0.94, primaryMat, -0.26, -0.22, 0.22));
    shield.add(box(0.2, 0.16, 0.98, trimMat, -0.26, 0.4, 0.22));
    leftArm.add(shield);
    const bow = new THREE.Group();
    bow.position.set(0.08, -0.06, 0.42);
    bow.add(box(0.12, 1.08, 0.12, wood, 0, 0, 0));
    bow.add(box(0.04, 1.16, 0.04, voxelMat('#e5e7eb', { seed: 'lstr', textured: false }), 0, 0, -0.2));
    rightArm.add(bow);
  } else if (id === 'gabriel') {
    const shield = new THREE.Group();
    shield.add(box(0.16, 1.4, 0.96, primaryMat, -0.26, -0.22, 0.22));
    shield.add(box(0.2, 0.2, 1.0, trimMat, -0.26, 0.42, 0.22));
    shield.add(box(0.22, 0.34, 0.34, voxelMat('#dbeafe', { emissive: 0x3b82f6, emissiveIntensity: 0.7, textured: false }), -0.28, -0.18, 0.22));
    leftArm.add(shield);
    const staff = new THREE.Group();
    staff.add(box(0.12, 1.78, 0.12, wood, 0.04, 0.08, 0.36));
    staff.add(box(0.3, 0.3, 0.3, voxelMat('#93c5fd', { emissive: 0x3b82f6, emissiveIntensity: 0.9, textured: false }), 0.04, 1.04, 0.36));
    rightArm.add(staff);
  }

  // Orbiting ambient voxel FX for high-personality commanders
  if (['ignis', 'elsa', 'vick', 'tesla', 'merlin', 'jack', 'zero', 'ares', 'gabriel'].includes(id)) {
    const fx = new THREE.Group();
    fx.position.y = 1.45;
    if (id === 'jack') {
      const die = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), voxelMat('#f8fafc', { seed: 'die3d', roughness: 0.3 }));
      die.position.set(1.05, 0.35, 0.2);
      fx.add(die);
    } else if (id === 'zero') {
      const s1 = box(0.14, 0.44, 0.28, voxelMat('#0ea5e9', { emissive: 0x0ea5e9, emissiveIntensity: 0.7, textured: false }), -1.05, 0.2, 0);
      const s2 = box(0.14, 0.44, 0.28, voxelMat('#f43f5e', { emissive: 0xf43f5e, emissiveIntensity: 0.7, textured: false }), 1.05, -0.1, 0);
      fx.add(s1, s2);
    } else {
      const count = 4;
      const fxMat = voxelMat(commander.accent, { seed: `fx_${id}`, emissive: new THREE.Color(commander.color), emissiveIntensity: 0.9, textured: false });
      for (let i = 0; i < count; i += 1) {
        const ang = (i / count) * Math.PI * 2;
        const p = box(0.14, 0.14, 0.14, fxMat, Math.cos(ang) * 1.12, (i % 2) * 0.38 - 0.1, Math.sin(ang) * 1.12);
        fx.add(p);
      }
    }
    bodyRoot.add(fx);
    extras.floatingFx = fx;
  }

  return extras;
}

export function createCommanderRig(commander, opts = {}) {
  const {
    includePedestal = true,
    includeAuraRing = false,
    castShadow = false,
  } = opts;
  const a = commander.avatar;
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  // Pedestal disc (used in codex cards/modal; optional on castle balcony)
  if (includePedestal) {
    const baseDisc = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.18, 2.1),
      voxelMat(commander.darkColor, { seed: `base_${commander.id}`, roughness: 0.85 }),
    );
    baseDisc.position.y = -0.09;
    const baseRim = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 0.08, 2.26),
      voxelMat(commander.color, { seed: `rim_${commander.id}`, emissive: new THREE.Color(commander.color), emissiveIntensity: 0.2 }),
    );
    baseRim.position.y = -0.16;
    root.add(baseDisc, baseRim);
  }

  // Optional voxel aura ring around feet (for castle-mounted commanders & skill pulse)
  let auraRing = null;
  let auraMat = null;
  if (includeAuraRing) {
    auraRing = new THREE.Group();
    auraRing.position.y = 0.05;
    auraMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(commander.accent || commander.color),
      emissive: new THREE.Color(commander.color),
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.82,
    });
    const rSpan = 1.62;
    const rHalf = rSpan * 0.5;
    const barThick = 0.12;
    const barHeight = 0.08;
    auraRing.add(
      box(rSpan, barHeight, barThick, auraMat, 0, 0, rHalf),
      box(rSpan, barHeight, barThick, auraMat, 0, 0, -rHalf),
      box(barThick, barHeight, rSpan - barThick, auraMat, -rHalf, 0, 0),
      box(barThick, barHeight, rSpan - barThick, auraMat, rHalf, 0, 0),
    );
    root.add(auraRing);
  }

  const skinMat = voxelMat(a.skin, { seed: `skin_${commander.id}`, variance: 14 });
  const armorMat = voxelMat(a.armor, { seed: `arm_${commander.id}`, variance: 22, roughness: 0.58, metalness: 0.22 });
  const trimMat = voxelMat(a.trim, { seed: `trim_${commander.id}`, roughness: 0.45, metalness: 0.28 });
  const hairMat = voxelMat(a.hair, { seed: `hair_${commander.id}`, variance: 18 });
  const glowMat = voxelMat(a.glow, { seed: `glow_${commander.id}`, emissive: new THREE.Color(a.glow), emissiveIntensity: 0.7, textured: false });
  const bootsMat = voxelMat('#1e293b', { seed: `boot_${commander.id}`, roughness: 0.85 });

  // Legs
  const leftLeg = box(0.38, 0.68, 0.4, bootsMat, -0.22, 0.34, 0);
  const rightLeg = box(0.38, 0.68, 0.4, bootsMat, 0.22, 0.34, 0);
  bodyRoot.add(leftLeg, rightLeg);

  // Torso
  const torso = box(0.94, 1.06, 0.52, armorMat, 0, 1.2, 0);
  const chestTrim = box(0.98, 0.16, 0.56, trimMat, 0, 1.56, 0);
  const belt = box(0.98, 0.16, 0.56, trimMat, 0, 0.74, 0);
  const sash = box(0.24, 0.96, 0.55, trimMat, 0, 1.18, 0);
  bodyRoot.add(torso, chestTrim, belt, sash);

  // Cape
  const cape = new THREE.Group();
  cape.position.set(0, 1.66, -0.3);
  cape.add(box(0.88, 1.18, 0.08, voxelMat(commander.color, { seed: `cape_${commander.id}`, roughness: 0.95 }), 0, -0.58, 0));
  bodyRoot.add(cape);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.66, 1.58, 0);
  leftArm.add(box(0.36, 0.86, 0.36, armorMat, 0, -0.34, 0));
  leftArm.add(box(0.32, 0.24, 0.32, skinMat, 0, -0.78, 0));
  bodyRoot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.66, 1.58, 0);
  rightArm.add(box(0.36, 0.86, 0.36, armorMat, 0, -0.34, 0));
  rightArm.add(box(0.32, 0.24, 0.32, skinMat, 0, -0.78, 0));
  bodyRoot.add(rightArm);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.24, 0);
  headGroup.add(box(0.94, 0.94, 0.94, skinMat, 0, 0, 0));

  // Eyes (skip if hoodMask covers them cleanly with twinEye)
  const eyeColorLeft = a.accentItem === 'twinEye' ? 0x0ea5e9 : new THREE.Color(a.eye);
  const eyeColorRight = a.accentItem === 'twinEye' ? 0xf43f5e : new THREE.Color(a.eye);
  const eyeDepthZ = a.headgear === 'hoodMask' ? 0.54 : 0.48;
  const eyeBackMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeLMat = new THREE.MeshBasicMaterial({ color: eyeColorLeft });
  const eyeRMat = new THREE.MeshBasicMaterial({ color: eyeColorRight });
  headGroup.add(box(0.2, 0.2, 0.04, eyeBackMat, -0.22, 0.04, eyeDepthZ - 0.01));
  headGroup.add(box(0.2, 0.2, 0.04, eyeBackMat, 0.22, 0.04, eyeDepthZ - 0.01));
  headGroup.add(box(0.11, 0.11, 0.05, eyeLMat, -0.2, 0.06, eyeDepthZ));
  headGroup.add(box(0.11, 0.11, 0.05, eyeRMat, 0.2, 0.06, eyeDepthZ));

  const mats = { trimMat, hairMat, glowMat };
  addHeadgear(headGroup, a, mats);
  const accentExtras = addBeardAndAccents(headGroup, a, mats);
  bodyRoot.add(headGroup);

  const propExtras = addPropsAndWeapons(bodyRoot, leftArm, rightArm, commander, mats);

  if (castShadow) {
    root.traverse((obj) => {
      if (obj.isMesh && obj.parent !== auraRing) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  // Subtle idle facing toward camera-right
  root.rotation.y = -0.22;

  return {
    root,
    bodyRoot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cape,
    halo: accentExtras.halo || null,
    leftWing: propExtras.leftWing || null,
    rightWing: propExtras.rightWing || null,
    floatingFx: propExtras.floatingFx || null,
    auraRing,
    auraMat,
    seed: (hashString(commander.id) % 1000) / 100,
  };
}

/**
 * Build a complete standing full-body 3D voxel THREE.Group of the given commander
 * matching their codex appearance, ready to be mounted in the 3D battle scene.
 * The returned group faces +Z in local space and exposes `group.userData.commanderRig`
 * for idle/skill animations via `animateCommanderRig`.
 */
export function buildCommanderStanding3D(commander, opts = {}) {
  const rig = createCommanderRig(commander, {
    includePedestal: opts.includePedestal ?? false,
    includeAuraRing: opts.includeAuraRing ?? true,
    castShadow: opts.castShadow ?? true,
  });
  rig.root.rotation.set(0, 0, 0);
  rig.root.userData.commanderRig = rig;
  rig.root.userData.commanderId = commander.id;
  rig.root.userData.commander = commander;
  return rig.root;
}

/**
 * Safely dispose geometries and materials owned by a standing commander 3D group
 * without disposing shared module-level voxel noise textures in `_texCache`.
 */
export function disposeCommanderObject3D(group) {
  if (!group) return;
  const cachedTextures = new Set(_texCache.values());
  const geometries = new Set();
  const materials = new Set();
  group.traverse((obj) => {
    if (!obj.isMesh && !obj.isLineSegments) return;
    if (obj.geometry) geometries.add(obj.geometry);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat) materials.add(mat);
    }
  });
  for (const geo of geometries) geo.dispose();
  for (const mat of materials) {
    if (mat.map && !cachedTextures.has(mat.map)) {
      mat.map.dispose();
    }
    mat.dispose();
  }
}

export function animateCommanderRig(rig, time, hover = 0, userYaw = null, userPitch = null, facing = 0) {
  const t = time + rig.seed;
  const speed = 1 + hover * 0.9;

  rig.bodyRoot.position.y = Math.sin(t * 2.2 * speed) * 0.06;
  rig.headGroup.rotation.y = Math.sin(t * 1.15) * 0.14;
  rig.headGroup.rotation.x = Math.sin(t * 1.6) * 0.05;

  rig.leftArm.rotation.x = Math.sin(t * 2.0 * speed) * 0.12 - hover * 0.25;
  rig.rightArm.rotation.x = -Math.sin(t * 2.0 * speed) * 0.14 - 0.15 - hover * 0.35;
  rig.leftArm.rotation.z = 0.06 + Math.sin(t * 1.5) * 0.04;
  rig.rightArm.rotation.z = -0.06 - Math.sin(t * 1.5) * 0.04;

  rig.cape.rotation.x = 0.14 + Math.sin(t * 2.6 * speed) * 0.08 + hover * 0.12;

  if (rig.leftWing && rig.rightWing) {
    const flap = Math.sin(t * 4.2 * speed) * 0.28;
    rig.leftWing.rotation.y = -0.35 - flap;
    rig.rightWing.rotation.y = 0.35 + flap;
  }

  if (rig.halo) {
    rig.halo.position.y = 0.82 + Math.sin(t * 3.0) * 0.05;
    rig.halo.rotation.y = t * 0.6;
  }

  if (rig.floatingFx) {
    rig.floatingFx.rotation.y = t * (1.2 + hover * 0.8);
    rig.floatingFx.position.y = 1.45 + Math.sin(t * 2.4) * 0.08;
  }

  if (userYaw !== null) {
    rig.root.rotation.y = userYaw;
    rig.root.rotation.x = userPitch || 0;
  } else if (facing !== 0) {
    rig.root.rotation.y = facing * 0.34 + Math.sin(t * 0.9) * 0.16 * facing + hover * 0.18 * facing;
    rig.root.rotation.x = 0;
  } else {
    rig.root.rotation.y = -0.22 + Math.sin(t * 0.85) * 0.18 + hover * 0.28;
    rig.root.rotation.x = 0;
  }
}

export class CommanderAvatarRenderer3D {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(168, 168, false);

    this.sceneCache = new Map();
    this.portraitCache = new Map();
    this.cards = [];
    this.modalEntry = null;
    this.rafId = null;
    this.startTime = performance.now();

    this.observer = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const item = this.cards.find((c) => c.canvas === entry.target);
          if (item) item.visible = entry.isIntersecting;
        }
      }, { rootMargin: '120px' })
      : null;
  }

  getOrCreateEntry(commander) {
    if (this.sceneCache.has(commander.id)) {
      return this.sceneCache.get(commander.id);
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(commander.avatar.bg);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 1.95, 5.2);
    camera.lookAt(0, 1.48, 0);

    const hemi = new THREE.HemisphereLight(0xf8fafc, new THREE.Color(commander.darkColor), 1.35);
    const key = new THREE.DirectionalLight(0xfff7ed, 1.85);
    key.position.set(3.5, 5.5, 4.5);
    const rim = new THREE.DirectionalLight(new THREE.Color(commander.accent), 1.2);
    rim.position.set(-4, 2.8, -3.5);
    scene.add(hemi, key, rim);

    const rig = createCommanderRig(commander);
    scene.add(rig.root);

    const portraitCamera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    portraitCamera.position.set(0, 2.38, 3.8);
    portraitCamera.lookAt(0, 2.32, 0);

    const entry = { scene, camera, portraitCamera, rig };
    this.sceneCache.set(commander.id, entry);
    return entry;
  }

  attachCardCanvas(canvas, commander, { headshot = false, facing = 0 } = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const cardEl = canvas.closest('.commander-card') || canvas;
    const item = {
      canvas,
      ctx,
      commander,
      headshot,
      facing,
      boost: 0,
      visible: true,
      hovered: false,
      hoverAmount: 0,
      onEnter: () => { item.hovered = true; },
      onLeave: () => { item.hovered = false; },
      cardEl,
    };
    cardEl.addEventListener('pointerenter', item.onEnter);
    cardEl.addEventListener('pointerleave', item.onLeave);
    if (this.observer) this.observer.observe(canvas);
    this.cards.push(item);

    // Render an immediate first frame so cards never flash blank.
    this.renderCard(item, (performance.now() - this.startTime) * 0.001);
    return true;
  }

  setCardCommander(canvas, commander, { boost = 0 } = {}) {
    if (!commander) return false;
    const item = this.cards.find((c) => c.canvas === canvas);
    if (!item) return false;
    item.commander = commander;
    item.boost = Math.max(item.boost || 0, boost);
    this.renderCard(item, (performance.now() - this.startTime) * 0.001);
    return true;
  }

  renderCard(item, time) {
    const { commander, headshot, hoverAmount, ctx, canvas, facing = 0, boost = 0 } = item;
    const entry = this.getOrCreateEntry(commander);
    animateCommanderRig(entry.rig, time, Math.min(1, hoverAmount + boost), null, null, facing);
    this.renderToCanvas(entry, canvas.width, canvas.height, ctx, canvas, headshot ? entry.portraitCamera : entry.camera);
  }

  drawPortrait(canvas, commander, { headshot = false } = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const cacheKey = `${commander.id}:${headshot ? 'h' : 'f'}`;
    let portrait = this.portraitCache.get(cacheKey);
    if (!portrait) {
      const entry = this.getOrCreateEntry(commander);
      portrait = document.createElement('canvas');
      portrait.width = 168;
      portrait.height = 168;
      const portraitCtx = portrait.getContext('2d');
      if (!portraitCtx) return false;
      animateCommanderRig(entry.rig, 0, 0.25, -0.22, 0.04);
      this.renderToCanvas(entry, portrait.width, portrait.height, portraitCtx, portrait, headshot ? entry.portraitCamera : entry.camera);
      this.portraitCache.set(cacheKey, portrait);
    }

    ctx.drawImage(portrait, 0, 0, canvas.width, canvas.height);
    return true;
  }

  detachAllCards() {
    for (const item of this.cards) this.unobserveCard(item);
    this.cards = [];
  }

  detachCardCanvas(canvas) {
    const index = this.cards.findIndex((item) => item.canvas === canvas);
    if (index === -1) return;
    const [item] = this.cards.splice(index, 1);
    this.unobserveCard(item);
  }

  unobserveCard(item) {
    item.cardEl.removeEventListener('pointerenter', item.onEnter);
    item.cardEl.removeEventListener('pointerleave', item.onLeave);
    this.observer?.unobserve(item.canvas);
  }

  attachModalCanvas(canvas, commander) {
    this.detachModalCanvas();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const state = {
      canvas,
      ctx,
      commander,
      dragging: false,
      lastX: 0,
      lastY: 0,
      yaw: -0.22,
      pitch: 0.04,
      userControlled: false,
    };

    const onDown = (e) => {
      state.dragging = true;
      state.userControlled = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.yaw += dx * 0.015;
      state.pitch = THREE.MathUtils.clamp(state.pitch + dy * 0.008, -0.35, 0.35);
    };
    const onUp = () => {
      state.dragging = false;
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    state.cleanup = () => {
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    this.modalEntry = state;

    // Render an immediate first frame for the modal 3D preview.
    const entry = this.getOrCreateEntry(commander);
    animateCommanderRig(entry.rig, (performance.now() - this.startTime) * 0.001, 0.35, state.yaw, state.pitch);
    this.renderToCanvas(entry, 336, 336, ctx, canvas);
  }

  detachModalCanvas() {
    if (!this.modalEntry) return;
    this.modalEntry.cleanup();
    this.modalEntry = null;
  }

  renderToCanvas(entry, width, height, destCtx, destCanvas, camera = entry.camera) {
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height) {
      this.renderer.setSize(width, height, false);
    }
    this.renderer.render(entry.scene, camera);
    destCtx.drawImage(this.renderer.domElement, 0, 0, width, height, 0, 0, destCanvas.width, destCanvas.height);
  }

  start({ frameInterval = 0, reducedMotion } = {}) {
    if (this.rafId !== null) return;
    let lastFrame = -Infinity;
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      if (reducedMotion?.matches || now - lastFrame < frameInterval) return;
      lastFrame = now;
      const time = (now - this.startTime) * 0.001;

      if (this.modalEntry) {
        const m = this.modalEntry;
        const entry = this.getOrCreateEntry(m.commander);
        const yaw = m.userControlled ? m.yaw : -0.22 + Math.sin(time * 0.7) * 0.35;
        const pitch = m.userControlled ? m.pitch : 0.04;
        animateCommanderRig(entry.rig, time, 0.35, yaw, pitch);
        this.renderToCanvas(entry, 336, 336, m.ctx, m.canvas);
        return;
      }

      for (const item of this.cards) {
        if (!item.visible || (!this.observer && item.canvas.getClientRects().length === 0)) continue;
        item.hoverAmount += ((item.hovered ? 1 : 0) - item.hoverAmount) * 0.14;
        if (item.boost > 0.005) item.boost *= 0.9;
        else item.boost = 0;
        this.renderCard(item, time);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.detachAllCards();
    this.detachModalCanvas();
    this.observer?.disconnect();
    this.portraitCache.clear();
    this.renderer.dispose();
  }
}
