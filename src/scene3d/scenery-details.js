import * as THREE from 'three';
import {
  FOREST_POND,
  MOAT_BANK_Z,
  MOAT_BACK_BANK_Z,
  MOAT_HALF_WIDTH,
  TERRAIN_HALF_Z,
  inForestClearing,
  makePrng,
  batchSceneryBoxes,
  standGroundOffset,
} from './constants.js';

export function buildSceneryDetails(s, ctx) {
  const {
    terraceY,
    getGeo,
    makeBox,
    flowerRedMat,
    flowerYellowMat,
    stemMat,
    grassBladeMat,
    torchFlameMat,
    torchCoreMat,
    cottages,
    landscapeStart,
  } = ctx;
  // 7. Authentic Minecraft Voxel Trees (Oak, Birch, Spruce)
  const buildVoxelTree = (type) => {
    const tree = new THREE.Group();
    if (type === 'spruce') {
      const trunk = makeBox(1, 5, 1, s.mcMats.spruceLog, { cast: true });
      trunk.position.y = 2.5;
      tree.add(trunk);
      for (const [w, h, d, y] of [[5, 1, 5, 3.5], [3, 1, 3, 4.5], [5, 1, 5, 5.5], [3, 1, 3, 6.5], [1, 1, 1, 7.5]]) {
        const leaf = makeBox(w, h, d, s.mcMats.spruceLeaves, { cast: true });
        leaf.position.y = y;
        tree.add(leaf);
      }
    } else if (type === 'birch') {
      const trunk = makeBox(1, 4.5, 1, s.mcMats.birchLog, { cast: true });
      trunk.position.y = 2.25;
      const lower = makeBox(5, 2, 5, s.mcMats.birchLeaves, { cast: true });
      lower.position.y = 4.2;
      const upper = makeBox(3, 2, 3, s.mcMats.birchLeaves, { cast: true });
      upper.position.y = 6.2;
      tree.add(trunk, lower, upper);
    } else {
      const trunk = makeBox(1, 3.6, 1, s.mcMats.oakLog, { cast: true });
      trunk.position.y = 1.8;
      const lower = makeBox(5, 2, 5, s.mcMats.oakLeaves, { cast: true });
      lower.position.y = 3.8;
      const upper = makeBox(3, 2, 3, s.mcMats.oakLeaves, { cast: true });
      upper.position.y = 5.8;
      tree.add(trunk, lower, upper);
    }
    return tree;
  };

  // Flanking trees outside the fortress walls & courtyard accent trees
  const treePlacements = [
    // Left exterior grove
    [-70, -28, 'oak', 1.05], [-74, -18, 'spruce', 1.1], [-71, -6, 'birch', 0.95],
    [-76, 8, 'oak', 1.0],
    // Right exterior grove
    [70, -28, 'oak', 1.05], [74, -18, 'spruce', 1.1], [71, -6, 'birch', 0.95],
    [76, 8, 'oak', 1.0],
    // Courtyard accent trees
    [-55, -17.8, 'oak', 0.72], [55, -17.8, 'oak', 0.72], [-16.5, -17.8, 'birch', 0.65], [16.5, -17.8, 'birch', 0.65],
  ];
  for (const [tx, tz, type, scale] of treePlacements) {
    const tree = buildVoxelTree(type);
    const isCourtyard = Math.abs(tx) < 60 && tz < -10 && tz > -36;
    tree.position.set(tx, isCourtyard ? terraceY : 0.0, tz);
    tree.scale.setScalar(scale);
    s.farSceneryGroup.add(tree);
  }

  // Dense wall-to-wall instanced foreground forest on raised terrace (X: -82..+82, Z: 11.5..54)
  const { x: pondX, z: pondZ, width: pondW, depth: pondD } = FOREST_POND;
  const west = pondX - pondW / 2, east = pondX + pondW / 2;
  const far = pondZ - pondD / 2, near = pondZ + pondD / 2;
  for (const [x1, x2, z1, z2] of [
    [-90, west, MOAT_BANK_Z, 58.5], [east, 90, MOAT_BANK_Z, 58.5],
    [west, east, MOAT_BANK_Z, far], [west, east, near, 58.5],
    [-90, -MOAT_HALF_WIDTH, MOAT_BACK_BANK_Z, MOAT_BANK_Z], [MOAT_HALF_WIDTH, 90, MOAT_BACK_BANK_Z, MOAT_BANK_Z],
  ]) {
    const ground = makeBox(x2 - x1, terraceY, z2 - z1, s.mcMats.grassBlock);
    ground.position.set((x1 + x2) / 2, terraceY / 2, (z1 + z2) / 2);
    s.farSceneryGroup.add(ground);
  }
  s._buildArenaMoat(terraceY, makeBox);

  const fgRand = makePrng(7788);
  const oakTrunks = [];
  const birchTrunks = [];
  const spruceTrunks = [];
  const oakLeaves = [];
  const birchLeaves = [];
  const spruceLeaves = [];

  const pushBox = (arr, x, y, z, sx, sy, sz) => {
    arr.push(x, y, z, sx, sy, sz);
  };

  const fgBaseY = terraceY;
  for (let gx = -82; gx <= 82; gx += 3.8) {
    for (let gz = 11.5; gz <= 54.0; gz += 3.6) {
      const tx = gx + (fgRand() - 0.5) * 2.4;
      const tz = Math.max(11.0, gz + (fgRand() - 0.5) * 2.2);
      // Open a shallow clearing along the road for low and orbiting cameras.
      if (tz > 50 && Math.abs(tx) < 12) continue;
      if (tz < 18 + 3 * Math.cos(tx * 0.16) && Math.abs(tx) < 49) continue;

      let scale;
      if (Math.abs(tx) < 51) {
        scale = THREE.MathUtils.clamp(0.36 + (tz - 13) * 0.022, 0.38, 1.22) * (0.81 + fgRand() * 0.3);
      } else {
        // Tall lush framing wings on left and right sides
        scale = 1.15 + fgRand() * 0.5;
      }

      const r = fgRand();
      if (tz < MOAT_BANK_Z + 1.6 && Math.abs(tx) < MOAT_HALF_WIDTH + 1.5) continue;
      if (inForestClearing(tx, tz, 1.2)) continue;
      if (r < 0.45) {
        // Oak
        pushBox(oakTrunks, tx, fgBaseY + 1.8 * scale, tz, scale, 3.6 * scale, scale);
        pushBox(oakLeaves, tx, fgBaseY + 3.8 * scale, tz, 5.0 * scale, 2.0 * scale, 5.0 * scale);
        pushBox(oakLeaves, tx, fgBaseY + 5.8 * scale, tz, 3.0 * scale, 2.0 * scale, 3.0 * scale);
      } else if (r < 0.75) {
        // Spruce
        pushBox(spruceTrunks, tx, fgBaseY + 2.3 * scale, tz, scale, 4.6 * scale, scale);
        pushBox(spruceLeaves, tx, fgBaseY + 3.2 * scale, tz, 4.8 * scale, 1.1 * scale, 4.8 * scale);
        pushBox(spruceLeaves, tx, fgBaseY + 4.3 * scale, tz, 3.4 * scale, 1.1 * scale, 3.4 * scale);
        pushBox(spruceLeaves, tx, fgBaseY + 5.4 * scale, tz, 4.0 * scale, 1.0 * scale, 4.0 * scale);
        pushBox(spruceLeaves, tx, fgBaseY + 6.4 * scale, tz, 2.2 * scale, 1.1 * scale, 2.2 * scale);
      } else {
        // Birch
        pushBox(birchTrunks, tx, fgBaseY + 2.15 * scale, tz, scale, 4.3 * scale, scale);
        pushBox(birchLeaves, tx, fgBaseY + 4.0 * scale, tz, 4.8 * scale, 2.0 * scale, 4.8 * scale);
        pushBox(birchLeaves, tx, fgBaseY + 5.9 * scale, tz, 3.0 * scale, 1.9 * scale, 3.0 * scale);
      }
    }
  }

  // Extra dense low canopy undergrowth filling gaps between foreground trunks
  for (let i = 0; i < 160; i++) {
    const bx = -80 + fgRand() * 160;
    const bz = 11.2 + fgRand() * 40.0;
    const bs = 0.8 + fgRand() * 0.75;
    const offsetX = (fgRand() - 0.5) * 0.8;
    const offsetZ = (fgRand() - 0.5) * 0.8;
    if (bz < MOAT_BANK_Z + 1.1 && Math.abs(bx) < MOAT_HALF_WIDTH + 1.5) continue;
    if (inForestClearing(bx, bz)) continue;
    const arr = i % 3 === 0 ? spruceLeaves : (i % 2 === 0 ? oakLeaves : birchLeaves);
    pushBox(arr, bx, fgBaseY + 0.85 * bs, bz, 2.8 * bs, 1.7 * bs, 2.8 * bs);
    pushBox(arr, bx + offsetX, fgBaseY + 1.75 * bs, bz + offsetZ, 1.8 * bs, 1.1 * bs, 1.8 * bs);
  }

  const buildFgInst = (data, mat) => {
    const count = data.length / 6;
    if (count <= 0) return;
    const im = new THREE.InstancedMesh(getGeo(1, 1, 1), mat, count);
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    const dummy = s._dummyObj;
    // Forest silhouettes stay fixed when auto quality changes during play.
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      dummy.position.set(data[o], data[o + 1], data[o + 2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(data[o + 3], data[o + 4], data[o + 5]);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    s.farSceneryGroup.add(im);
  };

  buildFgInst(oakTrunks, s.mcMats.oakLog);
  buildFgInst(birchTrunks, s.mcMats.birchLog);
  buildFgInst(spruceTrunks, s.mcMats.spruceLog);
  buildFgInst(oakLeaves, s.mcMats.oakLeaves);
  buildFgInst(birchLeaves, s.mcMats.birchLeaves);
  buildFgInst(spruceLeaves, s.mcMats.spruceLeaves);
  s._buildForestSign(terraceY, makeBox);
  s._buildForestVisitors(terraceY, makeBox);

  // Foreground woodland undergrowth: stepped grass mounds, leafy bushes, fallen logs & boulders
  const fgMounds = [
    [-46, 25, 13, 8], [-22, 28, 10, 7], [2, 29, 12, 7],
    [26, 27, 11, 7], [48, 26, 13, 8], [-12, 41, 10, 6], [14, 41, 10, 6],
  ];
  for (const [mx, mz, mw, md] of fgMounds) {
    const mound = makeBox(mw, 1.0, md, s.mcMats.grassBlock, { receive: true });
    mound.position.set(mx, 0.5, mz);
    s.farSceneryGroup.add(mound);
  }

  const bushRand = makePrng(4049);
  for (let i = 0; i < 28; i++) {
    const bx = -58 + bushRand() * 116;
    const bz = 12.6 + bushRand() * 26;
    const bMat = i % 2 === 0 ? s.mcMats.oakLeaves : s.mcMats.birchLeaves;
    const bush = new THREE.Group();
    const b1 = makeBox(2.0, 1.2, 2.0, bMat, { cast: true });
    b1.position.y = 0.6;
    const b2 = makeBox(1.2, 0.8, 1.2, bMat, { cast: true });
    b2.position.set((bushRand() - 0.5) * 0.6, 1.35, (bushRand() - 0.5) * 0.6);
    if (bz < MOAT_BANK_Z + 0.85 && Math.abs(bx) < MOAT_HALF_WIDTH + 1) continue;
    bush.add(b1, b2);
    bush.position.set(bx, 0.0, bz);
    s.farSceneryGroup.add(bush);
  }

  for (const [lx, lz, rot] of [[-41, 22, 0.4], [-14, 26, -0.6], [16, 25, 0.8], [42, 24, -0.35], [-29, 34, 0.2], [31, 35, -0.5]]) {
    const log = makeBox(3.4, 0.85, 0.85, s.mcMats.oakLog, { cast: true });
    log.position.set(lx, 0.425, lz);
    log.rotation.y = rot;
    s.farSceneryGroup.add(log);
    const rock = makeBox(1.0, 0.8, 1.0, s.mcMats.cobblestone, { cast: true });
    rock.position.set(lx + 1.8, 0.4, lz + 0.9);
    s.farSceneryGroup.add(rock);
  }

  batchSceneryBoxes(s, s.farSceneryGroup.children.slice(landscapeStart), s.farSceneryGroup);

  // 8. Battlefield Edge Voxel Props (Torches, Fence Posts, Boulders, Flowers & Grass Tufts)
  for (let i = 0; i < 10; i++) {
    const px = -30 + i * 6.6;
    const pz = (i % 2 === 0 ? 1 : -1) * (TERRAIN_HALF_Z - 1.1);
    const isTorch = i % 2 === 0;
    const prop = new THREE.Group();

    if (isTorch) {
      const stick = makeBox(0.22, 0.85, 0.22, s.mcMats.oakPlanks);
      stick.position.y = 0.425;
      const ember = makeBox(0.26, 0.24, 0.26, torchCoreMat);
      ember.position.y = 0.92;
      const flame = makeBox(0.18, 0.22, 0.18, torchFlameMat);
      flame.position.y = 1.1;
      prop.add(stick, ember, flame);
      s.torchFlames.push({ flame, ember, phase: i * 1.7 });
    } else {
      const post1 = makeBox(0.3, 1.0, 0.3, s.mcMats.oakPlanks);
      post1.position.set(-0.6, 0.5, 0);
      const post2 = makeBox(0.3, 1.0, 0.3, s.mcMats.oakPlanks);
      post2.position.set(0.6, 0.5, 0);
      const rail1 = makeBox(1.2, 0.18, 0.16, s.mcMats.oakPlanks);
      rail1.position.set(0, 0.72, 0);
      const rail2 = makeBox(1.2, 0.18, 0.16, s.mcMats.oakPlanks);
      rail2.position.set(0, 0.36, 0);
      prop.add(post1, post2, rail1, rail2);
    }

    prop.position.set(px, 5.5, pz);
    s.scene.add(prop);
    s.ridgeProps.push({ mesh: prop, px, pz, yOff: 0.0 });
    s.arenaEdgeProps.push(prop);
  }

  for (let i = 0; i < 24; i++) {
    const px = -33 + i * 2.85 + Math.sin(i * 3.7) * 0.6;
    const pz = (i % 2 === 0 ? 1 : -1) * (TERRAIN_HALF_Z - 2.3 - (i % 3) * 0.55);
    const kind = i % 4;
    const prop = new THREE.Group();

    if (kind === 0) {
      const b1 = makeBox(0.75, 0.65, 0.75, s.mcMats.cobblestone);
      b1.position.y = 0.325;
      const b2 = makeBox(0.45, 0.4, 0.45, s.mcMats.stone);
      b2.position.set(0.42, 0.2, 0.2);
      prop.add(b1, b2);
    } else if (kind === 1 || kind === 2) {
      const stem = makeBox(0.12, 0.42, 0.12, stemMat);
      stem.position.y = 0.21;
      const bloom = makeBox(0.28, 0.24, 0.28, kind === 1 ? flowerRedMat : flowerYellowMat);
      bloom.position.y = 0.5;
      prop.add(stem, bloom);
    } else {
      const g1 = makeBox(0.14, 0.58, 0.14, grassBladeMat);
      g1.position.set(-0.14, 0.29, 0.08);
      const g2 = makeBox(0.14, 0.44, 0.14, grassBladeMat);
      g2.position.set(0.14, 0.22, -0.06);
      const g3 = makeBox(0.14, 0.5, 0.14, stemMat);
      g3.position.set(0.02, 0.25, -0.14);
      prop.add(g1, g2, g3);
    }

    prop.position.set(px, 5.5, pz);
    s.scene.add(prop);
    s.ridgeProps.push({ mesh: prop, px, pz, yOff: 0.0 });
    s.sceneryDetail.push(prop);
    s.highOnlyDetail.push(prop);
  }

  // 9. Random Voxel Fireworks Pool Behind the Background Castle
  const MAX_FW_PARTICLES = 420;
  const fwMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  s.fireworkInst = new THREE.InstancedMesh(getGeo(0.45, 0.45, 0.45), fwMat, MAX_FW_PARTICLES);
  s.fireworkInst.count = 0;
  s.fireworkInst.frustumCulled = false;
  s._fwColor = new THREE.Color(0xffffff);
  s.fireworkInst.setColorAt(0, s._fwColor);
  s.fireworkInst.instanceColor.needsUpdate = true;
  s.farSceneryGroup.add(s.fireworkInst);

  s._fwParticles = [];
  for (let i = 0; i < MAX_FW_PARTICLES; i++) {
    s._fwParticles.push({
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      age: 0, maxLife: 1,
      size: 1,
      colorHex: 0xffffff,
      twinkle: false,
      drag: 0.96,
      gravity: 4.5,
    });
  }
  s._fwCursor = 0;
  s._fwRockets = [];
  s._fwTimer = 0.6;

  // 10. Rich Medieval Background Atmosphere
  // 10a. Rotating Medieval Windmill (left courtyard rise)
  const windmill = new THREE.Group();
  windmill.position.set(-54, terraceY, -30);
  const wmBase = makeBox(4.2, 2.8, 4.2, s.mcMats.stoneBricks, { cast: true });
  wmBase.position.y = 1.4;
  const wmBody = makeBox(3.4, 5.4, 3.4, s.mcMats.plasterWall, { cast: true });
  wmBody.position.y = 5.5;
  const wmCap = makeBox(3.8, 1.4, 3.8, s.mcMats.sprucePlanks, { cast: true });
  wmCap.position.y = 8.9;
  const wmCapTop = makeBox(2.2, 0.9, 2.2, s.mcMats.sprucePlanks, { cast: true });
  wmCapTop.position.y = 10.0;
  windmill.add(wmBase, wmBody, wmCap, wmCapTop);

  const bladeHub = new THREE.Group();
  bladeHub.position.set(0, 7.2, 2.05);
  const hubCap = makeBox(0.9, 0.9, 0.7, s.mcMats.darkOakLog);
  bladeHub.add(hubCap);
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92, side: THREE.DoubleSide });
  for (let b = 0; b < 4; b++) {
    const armGroup = new THREE.Group();
    armGroup.rotation.z = b * (Math.PI * 0.5);
    const spar = makeBox(0.32, 5.6, 0.24, s.mcMats.darkOakLog, { cast: true });
    spar.position.y = 2.8;
    const sail = makeBox(1.35, 4.2, 0.1, sailMat, { cast: true });
    sail.position.set(0.75, 3.3, 0.08);
    armGroup.add(spar, sail);
    bladeHub.add(armGroup);
  }
  windmill.add(bladeHub);
  s.windmillBlades = bladeHub;
  s.farSceneryGroup.add(windmill);

  // 10b. Coastal Lighthouse (right distant coastal island)
  const lh = new THREE.Group();
  lh.position.set(110, 4.5, -106);
  const lhRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 });
  const lhWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  for (let t = 0; t < 6; t++) {
    const w = 4.0 - t * 0.22;
    const seg = makeBox(w, 2.4, w, t % 2 === 0 ? lhWhiteMat : lhRedMat);
    seg.position.y = 1.2 + t * 2.4;
    lh.add(seg);
  }
  const lhBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const lhBeacon = makeBox(2.2, 2.0, 2.2, lhBeaconMat, { receive: false });
  lhBeacon.position.y = 15.4;
  const lhRoof = makeBox(3.0, 0.9, 3.0, lhRedMat);
  lhRoof.position.y = 16.85;
  lh.add(lhBeacon, lhRoof);
  s.lighthouseBeacon = lhBeaconMat;
  s.farSceneryGroup.add(lh);

  // 10c. 2 Voxel Medieval Sailing Ships cruising across the coastal sea
  s.seaShips = [];
  const buildShip = (sailHex) => {
    const ship = new THREE.Group();
    const hull = makeBox(8.2, 1.4, 2.8, s.mcMats.darkOakLog);
    hull.position.y = 0.7;
    const deck = makeBox(6.8, 0.45, 2.4, s.mcMats.oakPlanks);
    deck.position.y = 1.5;
    const stern = makeBox(2.2, 1.6, 2.6, s.mcMats.sprucePlanks);
    stern.position.set(-2.9, 2.1, 0);
    const mast = makeBox(0.32, 6.2, 0.32, s.mcMats.darkOakLog);
    mast.position.set(0.3, 4.5, 0);
    const sMat = new THREE.MeshStandardMaterial({ color: sailHex, roughness: 0.9, side: THREE.DoubleSide });
    const sail = makeBox(0.24, 3.8, 4.2, sMat);
    sail.position.set(0.75, 4.9, 0);
    const topFlag = makeBox(1.5, 0.55, 0.12, sailHex === 0x2563eb ? s.mcMats.pennantBlue : s.mcMats.pennantRed);
    topFlag.position.set(-0.4, 7.35, 0);
    ship.add(hull, deck, stern, mast, sail, topFlag);
    return ship;
  };
  const ship1 = buildShip(0xf8fafc);
  ship1.position.set(-68, 0.25, -62);
  const ship2 = buildShip(0xfef3c7);
  ship2.position.set(54, 0.25, -84);
  ship2.rotation.y = Math.PI;
  s.farSceneryGroup.add(ship1, ship2);
  s.sceneryDetail.push(ship1, ship2);
  s.seaShips.push(
    { group: ship1, speed: 3.4, dir: 1, baseY: 0.25, phase: 0.2 },
    { group: ship2, speed: 2.6, dir: -1, baseY: 0.25, phase: 2.4 }
  );

  // 10d. 3 Festival Hot-Air Balloons drifting in the distant sky
  s.skyBalloons = [];
  const buildBalloon = (primaryHex, stripeHex) => {
    const b = new THREE.Group();
    const pMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.85 });
    const sMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.85 });
    const basket = makeBox(1.2, 1.0, 1.2, s.mcMats.oakPlanks);
    basket.position.y = 0;
    const burner = makeBox(0.45, 0.45, 0.45, torchFlameMat, { receive: false });
    burner.position.y = 1.2;
    const ropeL = makeBox(0.1, 1.5, 0.1, s.mcMats.darkOakLog);
    ropeL.position.set(-0.45, 1.15, 0);
    const ropeR = ropeL.clone();
    ropeR.position.x = 0.45;
    const e1 = makeBox(2.8, 1.3, 2.8, pMat);
    e1.position.y = 2.6;
    const e2 = makeBox(4.0, 2.2, 4.0, sMat);
    e2.position.y = 4.35;
    const e3 = makeBox(3.4, 1.4, 3.4, pMat);
    e3.position.y = 6.15;
    const e4 = makeBox(2.0, 0.8, 2.0, sMat);
    e4.position.y = 7.2;
    b.add(basket, burner, ropeL, ropeR, e1, e2, e3, e4);
    return b;
  };
  const bSpecs = [
    { x: -48, y: 31, z: -80, c1: 0x2563eb, c2: 0xfacc15, phase: 0.5 },
    { x: 42, y: 35, z: -90, c1: 0xdc2626, c2: 0xf8fafc, phase: 1.9 },
    { x: -12, y: 39, z: -96, c1: 0x10b981, c2: 0xfacc15, phase: 3.4 },
  ];
  for (const bs of bSpecs) {
    const b = buildBalloon(bs.c1, bs.c2);
    b.position.set(bs.x, bs.y, bs.z);
    s.farSceneryGroup.add(b);
    s.sceneryDetail.push(b);
    s.skyBalloons.push({ group: b, baseY: bs.y, baseX: bs.x, phase: bs.phase });
  }

  // 10e. Festival Pennant Bunting Strings across the town avenue
  const buntingColors = [0x3b82f6, 0xef4444, 0xfacc15, 0xf8fafc];
  const buntingMats = buntingColors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  const buntingStart = s.farSceneryGroup.children.length;
  for (const bx of [-35.5, -18, 0, 18, 35.5]) {
    const rope = makeBox(11.0, 0.08, 0.08, s.mcMats.darkOakLog);
    rope.position.set(bx, terraceY + 4.3, -18.5);
    s.farSceneryGroup.add(rope);
    for (let p = -4; p <= 4; p++) {
      const sag = (1 - Math.abs(p) / 5) * 0.45;
      const pMat = buntingMats[(p + 4 + Math.abs(Math.round(bx))) % buntingColors.length];
      const flag = makeBox(0.45, 0.55, 0.1, pMat);
      flag.position.set(bx + p * 1.15, terraceY + 3.98 - sag, -18.5);
      s.farSceneryGroup.add(flag);
    }
  }

  batchSceneryBoxes(s, s.farSceneryGroup.children.slice(buntingStart), s.farSceneryGroup);

  // 10f. Instanced Cottage Chimney Smoke Puffs
  s._chimneySources = cottages.map((c) => ({
    x: c.x + c.w * 0.28 * Math.cos(c.rotateY || 0),
    y: terraceY + 0.7 + c.wallH + 2.9,
    z: c.z - c.d * 0.18 * Math.cos(c.rotateY || 0),
  }));
  const MAX_SMOKE = 50;
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
  s.chimneySmokeInst = new THREE.InstancedMesh(getGeo(0.55, 0.55, 0.55), smokeMat, MAX_SMOKE);
  s.chimneySmokeInst.frustumCulled = false;
  s._smokePuffs = [];
  for (let i = 0; i < MAX_SMOKE; i++) {
    const src = s._chimneySources[i % s._chimneySources.length];
    s._smokePuffs.push({
      sx: src.x, sy: src.y, sz: src.z,
      age: (i / MAX_SMOKE) * 3.8,
      maxLife: 3.4 + (i % 4) * 0.45,
      wobble: i * 1.7,
    });
  }
  s.farSceneryGroup.add(s.chimneySmokeInst);

  // 10g. Instanced Circling Voxel Seabirds / Doves above the castle
  const BIRD_COUNT = 16;
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  s.birdLeftWingInst = new THREE.InstancedMesh(getGeo(0.65, 0.1, 0.28), birdMat, BIRD_COUNT);
  s.birdRightWingInst = new THREE.InstancedMesh(getGeo(0.65, 0.1, 0.28), birdMat, BIRD_COUNT);
  s.birdLeftWingInst.frustumCulled = false;
  s.birdRightWingInst.frustumCulled = false;
  s._birds = [];
  for (let i = 0; i < BIRD_COUNT; i++) {
    s._birds.push({
      cx: (i % 2 === 0 ? -18 : 18) + (Math.random() - 0.5) * 18,
      cz: -46 - Math.random() * 28,
      baseY: 23 + Math.random() * 11,
      rx: 12 + Math.random() * 16,
      rz: 7 + Math.random() * 9,
      speed: 0.28 + Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
    });
  }
  s.farSceneryGroup.add(s.birdLeftWingInst, s.birdRightWingInst);

  // 10h. Instanced Floating Golden Sky Lanterns / Fireflies
  const GLOW_COUNT = 42;
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047, fog: false });
  s.ambientGlowInst = new THREE.InstancedMesh(getGeo(0.28, 0.34, 0.28), glowMat, GLOW_COUNT);
  s.ambientGlowInst.frustumCulled = false;
  s._glowMotes = [];
  for (let i = 0; i < GLOW_COUNT; i++) {
    s._glowMotes.push({
      x: (Math.random() * 2 - 1) * 58,
      y: terraceY + 3 + Math.random() * 22,
      z: -12 - Math.random() * 52,
      speed: 0.6 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
    });
  }
  s.farSceneryGroup.add(s.ambientGlowInst);
  s._buildFestival(terraceY);
}
