import * as THREE from '../../assets/vendor/three/three.module.min.js';

// ============================================================================
// Commander Castle Builders (Part A: Barton .. Temur)
// ============================================================================

export function buildBartonCastle(ctx) {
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
export function buildClaraCastle(ctx) {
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
export function buildHawkeCastle(ctx) {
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
export function buildGromCastle(ctx) {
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
export function buildRobinCastle(ctx) {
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
export function buildIgnisCastle(ctx) {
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
export function buildElsaCastle(ctx) {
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
export function buildVickCastle(ctx) {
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
export function buildLanceCastle(ctx) {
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
export function buildKahnCastle(ctx) {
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
export function buildLeahCastle(ctx) {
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
export function buildTemurCastle(ctx) {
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
