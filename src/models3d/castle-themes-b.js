import * as THREE from '../../assets/vendor/three/three.module.min.js';

// ============================================================================
// Commander Castle Builders (Part B: Tesla .. Gabriel)
// ============================================================================

export function buildTeslaCastle(ctx) {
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
export function buildDracoCastle(ctx) {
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
export function buildFreyaCastle(ctx) {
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
export function buildMerlinCastle(ctx) {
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
export function buildUgCastle(ctx) {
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
export function buildJackCastle(ctx) {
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
export function buildZeroCastle(ctx) {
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
export function buildAresCastle(ctx) {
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
export function buildBrokkCastle(ctx) {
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
export function buildHuoquCastle(ctx) {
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
export function buildLiguangCastle(ctx) {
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
export function buildGabrielCastle(ctx) {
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

