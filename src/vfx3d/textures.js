import * as THREE from 'three';

export function buildOrbGlowTexture() {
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

export function createPixelTexture(size, drawFn) {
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

export function drawPixelGrid(ctx, rows, palette) {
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

export function buildHealTexture() {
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

export function buildEnchantTexture() {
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

export function buildFlameTexture() {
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

export function buildDragonBreathTexture() {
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

export function buildCraterTexture() {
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

export function buildScorchBurnTexture() {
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

export function buildFrostGroundTexture() {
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

export function buildPoisonGroundTexture() {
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

export function buildThunderGroundTexture() {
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

export function buildSpellTexture(kind) {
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

export function initVfxTextures(vfx) {
  vfx._texHeal = buildHealTexture();
  vfx._texEnchant = buildEnchantTexture();
  vfx._texFlame = buildFlameTexture();
  vfx._texDragonBreath = buildDragonBreathTexture();
  vfx._texCrater = buildCraterTexture();
  vfx._texScorchBurn = buildScorchBurnTexture();
  vfx._texFrostGround = buildFrostGroundTexture();
  vfx._texPoisonGround = buildPoisonGroundTexture();
  vfx._texThunderGround = buildThunderGroundTexture();
  vfx._spellTextures = Object.fromEntries(
    ['ice', 'poison', 'earth', 'wind'].map((kind) => [kind, buildSpellTexture(kind)])
  );
}

export function disposeVfxTextures(vfx) {
  vfx._texHeal.dispose();
  vfx._texEnchant.dispose();
  vfx._texFlame.dispose();
  vfx._texDragonBreath.dispose();
  vfx._texCrater.dispose();
  vfx._texScorchBurn.dispose();
  vfx._texFrostGround.dispose();
  vfx._texPoisonGround.dispose();
  vfx._texThunderGround.dispose();
  Object.values(vfx._spellTextures).forEach((texture) => texture.dispose());
}

export function getPopupTexture(cache, text, color) {
  const key = `${text}|${color}`;
  const cached = cache.get(key);
  if (cached) return { key, tex: cached };
  if (cache.size >= 64) {
    const oldestKey = cache.keys().next().value;
    const oldTex = cache.get(oldestKey);
    if (oldTex) oldTex.dispose();
    cache.delete(oldestKey);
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
  cache.set(key, tex);
  return { key, tex };
}
