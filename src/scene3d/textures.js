import * as THREE from 'three';
import { createPixelTexture, makePrng } from './constants.js';

export function buildMinecraftTextures() {
  const textures = {};

  // 1. Grass Top (vibrant sunlit emerald/lime voxel palette)
  textures.grassTop = createPixelTexture(16, (ctx) => {
    const rand = makePrng(101);
    const palette = ['#82aa49', '#91b951', '#9fc05a', '#78a344', '#8fb749'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 2. Grass Side (hanging pixel grass fringe over dirt)
  textures.grassSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(202);
    const dirtPal = ['#866043', '#78543a', '#966d4e', '#6d4b33'];
    const grassPal = ['#5d9b37', '#7cbd48', '#4f882e', '#68aa3e'];
    const fringe = [3, 4, 3, 5, 4, 3, 4, 6, 4, 3, 5, 4, 3, 4, 5, 3];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (y < fringe[x]) {
          ctx.fillStyle = grassPal[Math.floor(rand() * grassPal.length)];
        } else if (y === fringe[x] && rand() < 0.45) {
          ctx.fillStyle = '#477a29';
        } else {
          ctx.fillStyle = rand() < 0.06 ? '#7d7d7d' : dirtPal[Math.floor(rand() * dirtPal.length)];
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 3. Dirt (#866043)
  textures.dirt = createPixelTexture(16, (ctx) => {
    const rand = makePrng(303);
    const palette = ['#866043', '#775339', '#976e4f', '#6b4931', '#8e6748'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = rand() < 0.05 ? '#7d7d7d' : palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 4. Dirt Path / Village Road Top
  textures.dirtPath = createPixelTexture(16, (ctx) => {
    const rand = makePrng(404);
    const palette = ['#ccb28d', '#c1a381', '#d0b692', '#bc9f7b', '#c7a986'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = rand() < 0.025 ? '#967e62' : palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 5. Cobblestone (#6b6b6b)
  textures.cobblestone = createPixelTexture(16, (ctx) => {
    const rand = makePrng(505);
    ctx.fillStyle = '#505050';
    ctx.fillRect(0, 0, 16, 16);
    const stones = [
      [1, 1, 6, 4], [8, 1, 7, 3], [1, 6, 4, 4], [6, 5, 5, 5],
      [12, 5, 3, 5], [1, 11, 7, 4], [9, 11, 6, 4],
    ];
    const shades = ['#7d7d7d', '#6b6b6b', '#8c8c8c', '#737373', '#626262'];
    stones.forEach(([sx, sy, sw, sh], idx) => {
      const base = shades[idx % shades.length];
      ctx.fillStyle = base;
      ctx.fillRect(sx, sy, sw, sh);
      // Top-left pixel highlight & bottom-right pixel shade
      ctx.fillStyle = '#999999';
      ctx.fillRect(sx, sy, sw, 1);
      ctx.fillStyle = '#555555';
      ctx.fillRect(sx, sy + sh - 1, sw, 1);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = rand() < 0.5 ? '#878787' : '#5e5e5e';
        ctx.fillRect(sx + Math.floor(rand() * sw), sy + Math.floor(rand() * sh), 1, 1);
      }
    });
  });

  // 6. Smooth Stone (#7d7d7d)
  textures.stone = createPixelTexture(16, (ctx) => {
    const rand = makePrng(606);
    const palette = ['#7d7d7d', '#747474', '#868686', '#6d6d6d', '#8e8e8e'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Classic subtle horizontal stone strata streaks
    ctx.fillStyle = '#656565';
    ctx.fillRect(2, 4, 5, 1);
    ctx.fillRect(9, 10, 6, 1);
    ctx.fillStyle = '#929292';
    ctx.fillRect(3, 13, 4, 1);
  });

  // 7. Oak Log Side (#6b5130)
  textures.oakLogSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(707);
    const palette = ['#6b5130', '#5c4528', '#785c37', '#4e3a21'];
    for (let x = 0; x < 16; x++) {
      const colShade = palette[x % palette.length];
      for (let y = 0; y < 16; y++) {
        ctx.fillStyle = rand() < 0.35 ? palette[Math.floor(rand() * palette.length)] : colShade;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 8. Birch Log Side
  textures.birchLogSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(808);
    const palette = ['#e4e0d5', '#dad5c8', '#edeae0', '#cfc9bb'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Iconic horizontal dark birch bark dashes
    const knots = [[2, 3, 4], [10, 5, 3], [5, 9, 5], [1, 13, 3], [11, 12, 4]];
    knots.forEach(([kx, ky, kw]) => {
      ctx.fillStyle = '#363636';
      ctx.fillRect(kx, ky, kw, 1);
      ctx.fillStyle = '#636363';
      ctx.fillRect(kx + 1, ky + 1, Math.max(1, kw - 2), 1);
    });
  });

  // 9. Spruce Log Side
  textures.spruceLogSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(909);
    const palette = ['#3d2914', '#31200f', '#4b331a', '#26180b'];
    for (let x = 0; x < 16; x++) {
      const base = palette[x % palette.length];
      for (let y = 0; y < 16; y++) {
        ctx.fillStyle = rand() < 0.3 ? palette[Math.floor(rand() * palette.length)] : base;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 10. Oak Leaves (#4a7c2c)
  textures.oakLeaves = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1010);
    const palette = ['#4a7c2c', '#3c6821', '#5a9038', '#2f5418', '#528532'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 11. Birch Leaves
  textures.birchLeaves = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1111);
    const palette = ['#6a9a3f', '#5a8733', '#7aad4d', '#4c7329'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 12. Spruce Leaves
  textures.spruceLeaves = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1212);
    const palette = ['#2d5333', '#224228', '#38643e', '#1a341f'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 13. Oak Planks (for fences / bridge accents)
  textures.oakPlanks = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1313);
    const palette = ['#a6824e', '#997644', '#b38e58', '#8d6b3d'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#6e522d';
    for (const row of [0, 4, 8, 12]) {
      ctx.fillRect(0, row, 16, 1);
    }
    ctx.fillRect(7, 0, 1, 4);
    ctx.fillRect(12, 4, 1, 4);
    ctx.fillRect(4, 8, 1, 4);
    ctx.fillRect(10, 12, 1, 4);
  });

  // 14. Water (crisp cerulean coastal blue)
  textures.water = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1414);
    const palette = ['#3b7dd8', '#4688e3', '#336ec4', '#5c9ced', '#3d82dc'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Crisp horizontal pixel ripple highlights
    ctx.fillStyle = '#7bb4f7';
    ctx.fillRect(2, 3, 5, 1);
    ctx.fillRect(9, 8, 5, 1);
    ctx.fillRect(4, 13, 6, 1);
  }, { repeatX: 48, repeatY: 16 });

  // 15. Sand (riverbank accent)
  textures.sand = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1515);
    const palette = ['#dbd3a0', '#d0c792', '#e4dca9', '#c5bc87'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 16. Snow (high voxel peaks)
  textures.snow = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1616);
    const palette = ['#f4f9fa', '#e8f1f4', '#ffffff', '#dde9ed'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 17. Tiled Valley Grass (vibrant sunlit repeating 16x16 grid)
  textures.valleyGrass = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1717);
    const palette = ['#5da832', '#6ab83b', '#78c744', '#52962b'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, { repeatX: 110, repeatY: 85 });

  // 20. Medieval Limestone / Andesite Stone Bricks
  textures.stoneBricks = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2020);
    const palette = ['#9aa0a8', '#8c929b', '#a5abb3', '#7e848d'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Clean dark mortar seams
    ctx.fillStyle = '#5c626b';
    for (let x = 0; x < 16; x++) {
      ctx.fillRect(x, 0, 1, 1);
      ctx.fillRect(x, 8, 1, 1);
    }
    for (let y = 0; y < 8; y++) ctx.fillRect(7, y, 1, 1);
    for (let y = 8; y < 16; y++) ctx.fillRect(15, y, 1, 1);
    // Crisp top-edge pixel highlight
    ctx.fillStyle = '#bcc2ca';
    for (let x = 0; x < 16; x++) {
      if (x !== 7) ctx.fillRect(x, 1, 1, 1);
      if (x !== 15) ctx.fillRect(x, 9, 1, 1);
    }
  });

  // 21. Warm Medieval Cream Plaster Wall (with dark oak border strips)
  textures.plasterWall = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2121);
    const palette = ['#ede6d6', '#e4dcc9', '#f3ede0', '#dfd6c1'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#432c19';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  // 22. Rich Dark Oak Log (half-timber framing)
  textures.darkOakLog = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2222);
    const palette = ['#432c19', '#372313', '#4f3520', '#2e1d10'];
    for (let x = 0; x < 16; x++) {
      const col = palette[x % palette.length];
      for (let y = 0; y < 16; y++) {
        ctx.fillStyle = rand() < 0.3 ? palette[Math.floor(rand() * palette.length)] : col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 23. Warm Chestnut / Honey Spruce Planks (cottage roofs)
  textures.sprucePlanks = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2323);
    const palette = ['#8c5a2b', '#7d4e23', '#9b6633', '#6f441e'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#533216';
    for (const row of [0, 4, 8, 12]) {
      ctx.fillRect(0, row, 16, 1);
    }
    ctx.fillRect(6, 0, 1, 4);
    ctx.fillRect(11, 4, 1, 4);
    ctx.fillRect(3, 8, 1, 4);
    ctx.fillRect(13, 12, 1, 4);
  });

  // 24. Blue-Slate Keep Roof Tiles
  textures.blueSlate = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2424);
    const palette = ['#3b5998', '#2f4980', '#4b6cb0', '#283f70'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#1f3159';
    for (const row of [0, 4, 8, 12]) {
      ctx.fillRect(0, row, 16, 1);
    }
    ctx.fillStyle = '#6082c8';
    ctx.fillRect(1, 1, 6, 1);
    ctx.fillRect(9, 5, 5, 1);
    ctx.fillRect(2, 9, 6, 1);
  });

  // 25. Cultivated Crop Greens (emerald/chartreuse rows)
  textures.cropGreens = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2525);
    const palette = ['#65a30d', '#84cc16', '#a3e635', '#4d7c0f'];
    for (let y = 0; y < 16; y++) {
      const isFurrow = y % 4 === 0;
      for (let x = 0; x < 16; x++) {
        if (isFurrow && rand() < 0.72) {
          ctx.fillStyle = '#5c3d24';
        } else {
          ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 26. Tilled Farmland Soil
  textures.farmland = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2626);
    const palette = ['#5c3d24', '#4f331d', '#68462a', '#462c18'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = y % 4 === 0 ? '#3f2715' : palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 27. Hay Bale (golden straw + red twine bands)
  textures.hayBale = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2727);
    const palette = ['#d4b43a', '#c2a32e', '#e5c74d', '#b39526'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 3, 16, 2);
    ctx.fillRect(0, 11, 16, 2);
  });

  // 28. Warm Amber Lantern Glass
  textures.lanternGlow = createPixelTexture(16, (ctx) => {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(2, 7, 12, 1);
    ctx.fillRect(7, 2, 1, 12);
  });

  // 29. Two-Tone Striped Pennants (Blue/White & Red/White)
  textures.pennantBlue = createPixelTexture(16, (ctx) => {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = Math.floor(x / 4) % 2 === 0 ? '#2563eb' : '#f8fafc';
      ctx.fillRect(x, 0, 1, 16);
    }
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
  });

  textures.pennantRed = createPixelTexture(16, (ctx) => {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = Math.floor(x / 4) % 2 === 0 ? '#dc2626' : '#f8fafc';
      ctx.fillRect(x, 0, 1, 16);
    }
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
  });

  // 18. Square Minecraft Sun (16x16 pixel art)
  textures.sun = createPixelTexture(16, (ctx) => {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, 5, 6, 6);
  });

  // 19. Square Minecraft Moon (16x16 pixel art)
  textures.moon = createPixelTexture(16, (ctx) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, 2, 12, 12);
    // Blocky craters
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(3, 4, 3, 3);
    ctx.fillRect(9, 8, 4, 3);
    ctx.fillRect(5, 11, 2, 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(10, 3, 2, 2);
  });

  return textures;
}


export function buildMaterials(s) {
  const matte = (map, extra = {}) =>
    new THREE.MeshLambertMaterial({
      map,
      ...extra,
    });

  s.mcMats = {
    grassTop: matte(s.mcTex.grassTop),
    grassSide: matte(s.mcTex.grassSide),
    dirt: matte(s.mcTex.dirt),
    dirtPath: matte(s.mcTex.dirtPath),
    cobblestone: matte(s.mcTex.cobblestone),
    stone: matte(s.mcTex.stone),
    stoneBricks: matte(s.mcTex.stoneBricks),
    plasterWall: matte(s.mcTex.plasterWall),
    darkOakLog: matte(s.mcTex.darkOakLog),
    sprucePlanks: matte(s.mcTex.sprucePlanks),
    blueSlate: new THREE.MeshStandardMaterial({
      map: s.mcTex.blueSlate,
      roughness: 0.78,
      metalness: 0.0,
    }),
    cropGreens: matte(s.mcTex.cropGreens),
    farmland: matte(s.mcTex.farmland),
    hayBale: matte(s.mcTex.hayBale),
    lantern: new THREE.MeshStandardMaterial({
      map: s.mcTex.lanternGlow,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.35,
    }),
    pennantBlue: new THREE.MeshLambertMaterial({
      map: s.mcTex.pennantBlue,
      side: THREE.DoubleSide,
    }),
    pennantRed: new THREE.MeshLambertMaterial({
      map: s.mcTex.pennantRed,
      side: THREE.DoubleSide,
    }),
    oakLog: matte(s.mcTex.oakLogSide),
    birchLog: matte(s.mcTex.birchLogSide),
    spruceLog: matte(s.mcTex.spruceLogSide),
    oakLeaves: matte(s.mcTex.oakLeaves),
    birchLeaves: matte(s.mcTex.birchLeaves),
    spruceLeaves: matte(s.mcTex.spruceLeaves),
    oakPlanks: matte(s.mcTex.oakPlanks),
    sand: matte(s.mcTex.sand),
    snow: matte(s.mcTex.snow),
    snowmanCoal: matte(null, { color: 0x262d3b }),
    snowmanCarrot: matte(null, { color: 0xf79732 }),
    valleyGrass: matte(s.mcTex.valleyGrass),
    water: new THREE.MeshStandardMaterial({
      map: s.mcTex.water,
      roughness: 0.32,
      metalness: 0.04,
      transparent: true,
      opacity: 0.86,
    }),
  };

  // Multi-material array for authentic Minecraft Grass Blocks (+X, -X, +Y, -Y, +Z, -Z)
  s.mcMats.grassBlock = [
    s.mcMats.grassSide,
    s.mcMats.grassSide,
    s.mcMats.grassTop,
    s.mcMats.dirt,
    s.mcMats.grassSide,
    s.mcMats.grassSide,
  ];

}
