import * as THREE from 'three';
import {
  FRONT_STANDS as FOREST_STANDS,
} from '../constants.js';
import { voxelProp } from '../models3d.js';
import {
  FOREST_CAMERA_X,
  createPixelTexture,
  makePrng,
  batchSceneryBoxes,
} from './constants.js';

export function buildLowBackdrop(s, terraceY = 2.0) {
  const group = new THREE.Group();
  group.name = 'lowBackdropGroup';

  // Crisp tiled voxel stone floor under the main battlefield and scoreboard piers
  const stoneFloorTex = s.mcTex.stoneBricks.clone();
  stoneFloorTex.needsUpdate = true;
  stoneFloorTex.repeat.set(36, 18);
  const stoneFloorMat = new THREE.MeshLambertMaterial({ map: stoneFloorTex, color: 0xcbd5e1 });

  const stoneFloor = new THREE.Mesh(new THREE.BoxGeometry(112, 1.0, 56), stoneFloorMat);
  stoneFloor.position.set(0, -0.5, -7);
  stoneFloor.receiveShadow = true;
  group.add(stoneFloor);

  // Lower cobblestone step rim framing the stone platform
  const rimTex = s.mcTex.cobblestone.clone();
  rimTex.needsUpdate = true;
  rimTex.repeat.set(38, 19);
  const rimMat = new THREE.MeshLambertMaterial({ map: rimTex, color: 0x94a3b8 });
  const stoneRim = new THREE.Mesh(new THREE.BoxGeometry(116, 0.8, 60), rimMat);
  stoneRim.position.set(0, -0.82, -7);
  stoneRim.receiveShadow = true;
  group.add(stoneRim);

  // Raised stone plinth so the scoreboard piers sit flush on the stone floor (Low view Z = -21.5 -> pier Z = -19.3)
  const plinthTex = s.mcTex.stoneBricks.clone();
  plinthTex.needsUpdate = true;
  plinthTex.repeat.set(11, 4);
  const plinthMat = new THREE.MeshLambertMaterial({ map: plinthTex, color: 0xdbe4ee });
  const screenPlinth = new THREE.Mesh(new THREE.BoxGeometry(36, terraceY, 12), plinthMat);
  screenPlinth.position.set(0, terraceY * 0.5, -19.3);
  screenPlinth.receiveShadow = true;
  group.add(screenPlinth);

  // Soft radial mist halo beneath the stone platform to blend edges into the sky fog
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(244, 248, 252, 0.92)');
  grad.addColorStop(0.58, 'rgba(232, 240, 248, 0.68)');
  grad.addColorStop(0.84, 'rgba(220, 232, 244, 0.22)');
  grad.addColorStop(1.0, 'rgba(216, 228, 240, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  s._lowBackdropMat = new THREE.MeshLambertMaterial({
    color: 0xdbe6f0,
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(210, 146), s._lowBackdropMat);
  plate.rotation.x = -Math.PI * 0.5;
  plate.position.set(0, -1.25, -7);
  plate.receiveShadow = true;
  group.add(plate);

  group.visible = false;
  s.lowBackdropGroup = group;
  s.sceneryGroup.add(group);
}

export function buildFestival(s, terraceY) {
  const dark = 0x252136, gold = 0xffb63d, cream = 0xfff1c4;
  const distant = new THREE.MeshLambertMaterial();

  // A flying postal whale with a mail gondola and a two-lobed tail.
  const blue = 0x207899, fin = 0x124969;
  s.whale = voxelProp([
    [blue,0,0,0, 10,4.3,4.6], [blue,0.8,2.45,0, 6.6,0.85,3.4],
    [blue,5.5,0,0, 1.1,3,3.9], [cream,1.1,-1.94,0, 8.4,1.05,4.72],
    [blue,-5.9,0,0, 2,2.6,3], [fin,-7.4,0.58,0, 1.2,1.7,1.7],
    [0xaa5931,0,-4.7,0, 4.4,1.65,2.15], [gold,0,-3.98,0, 4.8,0.38,2.5],
    [cream,0,-4.75,0, 1.72,1,2.24], [0xd53937,0,-4.75,0, 0.49,0.49,2.36],
    ...[-1,1].flatMap(side => [
      [dark,3.48,0.28,side*2.34, 0.91,1,0.18], [0xffffff,3.69,0.5,side*2.45, 0.32,0.32,0.1],
      [0xff8f79,2.61,-0.52,side*2.36, 1.1,0.38,0.22], [fin,-1.65,-0.94,side*2.88, 2.9,0.88,1.4],
      [dark,side*1.65,-3.22,0, 0.18,1.75,0.18],
    ]),
  ], distant);
  s.flukes = voxelProp([[fin,-0.75,0,0, 1.7,0.75,5.6],[blue,-1.9,0,0, 0.86,0.7,7.4]], distant);
  s.flukes.position.set(-7.73,0.68,0);
  s.whale.add(s.flukes);
  s.farSceneryGroup.add(s.whale);
  s.sceneryDetail.push(s.whale);

  s.flock = [];
  for (let i=0; i<4; i++) {
    const feathers = i ? 0xffd347 : 0xfff7e4;
    const hen = voxelProp([
      [feathers,0,0.55,0, 0.94,0.75,0.78], [feathers,0.34,1.02,0, 0.66,0.68,0.68],
      [gold,0.81,0.94,0, 0.32,0.21,0.37], [dark,0.46,1.14,0, 0.13,0.16,0.73],
      [feathers,-0.52,0.86,0, 0.32,0.47,0.49], [gold,0,0.12,0, 0.17,0.3,0.48],
      ...(i ? [] : [[0xe23629,0.31,1.48,0, 0.43,0.29,0.24],[0xd53026,0.64,0.72,0, 0.23,0.28,0.23]]),
    ]);
    hen.scale.setScalar(i ? 0.52 : 0.88);
    s.scene.add(hen);
    s.flock.push(hen);
    s.sceneryDetail.push(hen);
    s.highOnlyDetail.push(hen);
  }
  for (const px of [-24,-13,6,19,26]) {
    const pz = 7.8;
    const mushrooms = voxelProp([0,1,2].flatMap(i => {
      const x = (i-1)*0.67, h = [0.4,0.77,0.54][i];
      return [[cream,x,h/2,0, 0.22,h,0.24], [i===1 ? 0xd93532 : 0xe97a29,x,h,0, h,0.28,h],
        [cream,x+0.1,h+0.14,0.08, 0.16,0.08,0.17]];
    }));
    mushrooms.position.set(px,0,pz);
    s.ridgeProps.push({mesh:mushrooms,px,pz,yOff:0});
    s.scene.add(mushrooms);
    s.sceneryDetail.push(mushrooms);
    s.highOnlyDetail.push(mushrooms);
  }
}

export function buildSceneryArena(s) {
  s.sceneryGroup = new THREE.Group();
  s.sceneryGroup.position.y = s.terrainBaseY;
  s.scene.add(s.sceneryGroup);

  s.scoreboardGroup = new THREE.Group();
  s.scoreboardGroup.name = 'scoreboardGroup';
  s.arenaSceneryGroup = new THREE.Group();
  s.arenaSceneryGroup.name = 'arenaSceneryGroup';
  s.farSceneryGroup = new THREE.Group();
  s.farSceneryGroup.name = 'farSceneryGroup';
  s.sceneryGroup.add(s.scoreboardGroup, s.arenaSceneryGroup, s.farSceneryGroup);
  s._buildLowBackdrop();

  s.sceneryFlags = [];
  s.sceneryDetail = [];
  s.highOnlyDetail = [];
  s.arenaEdgeProps = [];
  s.ridgeProps = [];
  s.torchFlames = [];

  const boxGeoCache = new Map();
  s._sceneryBoxGeoCache = boxGeoCache;
  const getGeo = (w, h, d) => {
    const key = `${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
    let g = boxGeoCache.get(key);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      boxGeoCache.set(key, g);
    }
    return g;
  };
  const makeBox = (w, h, d, mat, { cast = false, receive = true } = {}) => {
    const m = new THREE.Mesh(getGeo(w, h, d), mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  };

  const terraceY = 2.0; // courtyard plateau height above valley floor (worldY ≈ 5.0)
  const wallH = 8.5;
  const arrowSlitMat = new THREE.MeshBasicMaterial({ color: 0x1e242c });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const chimneyMat = s.mcMats.cobblestone;
  const horseWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const horseBrownMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
  const horseManeMat = new THREE.MeshLambertMaterial({ color: 0x2d1b10 });
  const sheepWoolMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const flowerRedMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
  const flowerYellowMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const stemMat = new THREE.MeshLambertMaterial({ color: 0x4a7c2c });
  const grassBladeMat = new THREE.MeshLambertMaterial({ color: 0x5da832 });
  const torchFlameMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const torchCoreMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  // 1. Coastal Sea Backdrop & Lush Meadow Floor
  const seaWater = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 125),
    s.mcMats.water
  );
  seaWater.rotation.x = -Math.PI * 0.5;
  seaWater.position.set(0, 0.25, -104);
  s.farSceneryGroup.add(seaWater);
  s.riverWater = seaWater;

  // Compact meadow pad under the arena enclosure for Medium view distance
  const arenaMeadow = new THREE.Mesh(
    new THREE.PlaneGeometry(142, 68),
    s.mcMats.valleyGrass
  );
  arenaMeadow.rotation.x = -Math.PI * 0.5;
  arenaMeadow.position.set(0, 0.0, -10);
  arenaMeadow.receiveShadow = true;
  s.arenaSceneryGroup.add(arenaMeadow);

  const meadow = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 132),
    s.mcMats.valleyGrass
  );
  meadow.rotation.x = -Math.PI * 0.5;
  meadow.position.set(0, -0.02, 24);
  meadow.receiveShadow = true;
  s.farSceneryGroup.add(meadow);

  // Coastal sandy/stone seawall rim behind the rear curtain wall
  const seawallRim = makeBox(142, 1.4, 4.5, s.mcMats.cobblestone, { receive: true });
  seawallRim.position.set(0, 0.7, -40.5);
  s.farSceneryGroup.add(seawallRim);

  // Raised Town Courtyard Plateau (X: -62..+62, Z: -37..-10)
  const courtyard = makeBox(126, terraceY, 28, s.mcMats.grassBlock, { receive: true });
  courtyard.position.set(0, terraceY * 0.5, -24);
  s.arenaSceneryGroup.add(courtyard);

  // 2. Neat Medieval Stone-Brick Road Network & Town Plaza
  const roadY = terraceY + 0.08;
  const addRoad = (x, z, w, d) => {
    const strip = makeBox(w, 0.16, d, s.mcMats.stoneBricks, { receive: true });
    strip.position.set(x, roadY, z);
    s.farSceneryGroup.add(strip);
  };
  // Main East-West avenue
  addRoad(0, -16.5, 114, 3.2);
  // Secondary back lane inside the walls
  addRoad(0, -31.5, 112, 2.2);
  // Fit the connecting stones between the avenues so crossing faces don't compete for depth.
  for (const ax of [-35.5, -18, 0, 18, 35.5]) {
    for (const [from, to] of [[-33.5, -32.6], [-30.4, -18.1], [-14.9, -11.5]]) {
      addRoad(ax, (from + to) / 2, 2.8, to - from);
    }
  }
  // Central cobblestone plaza
  const plaza = makeBox(12, 0.18, 10, s.mcMats.cobblestone, { receive: true });
  plaza.position.set(0, roadY + 0.01, -24);
  s.farSceneryGroup.add(plaza);

  // Central Town Well / Fountain with timber canopy
  const well = new THREE.Group();
  well.position.set(0, terraceY + 0.18, -24);
  const wellBase = makeBox(3.0, 1.0, 3.0, s.mcMats.stoneBricks, { cast: true });
  wellBase.position.y = 0.5;
  const wellWater = new THREE.Mesh(getGeo(1.8, 0.85, 1.8), s.mcMats.water);
  wellWater.position.y = 0.65;
  well.add(wellBase, wellWater);
  for (const [px, pz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    const post = makeBox(0.28, 2.4, 0.28, s.mcMats.darkOakLog, { cast: true });
    post.position.set(px, 2.1, pz);
    well.add(post);
  }
  const wellRoof1 = makeBox(3.6, 0.55, 3.6, s.mcMats.sprucePlanks, { cast: true });
  wellRoof1.position.y = 3.45;
  const wellRoof2 = makeBox(2.2, 0.55, 2.2, s.mcMats.sprucePlanks, { cast: true });
  wellRoof2.position.y = 4.0;
  well.add(wellRoof1, wellRoof2);
  s.farSceneryGroup.add(well);

  // 3. Helper: Half-Timbered Medieval Voxel Cottage
  const buildHalfTimberCottage = ({ w = 5.4, d = 4.6, wallH = 3.2, roofMat = s.mcMats.sprucePlanks, rotateY = 0 }) => {
    const g = new THREE.Group();
    // Stone foundation
    const base = makeBox(w + 0.3, 0.7, d + 0.3, s.mcMats.stoneBricks, { cast: true });
    base.position.y = 0.35;
    g.add(base);
    // Cream plaster main body
    const body = makeBox(w, wallH, d, s.mcMats.plasterWall, { cast: true });
    body.position.y = 0.7 + wallH * 0.5;
    g.add(body);
    // Dark oak vertical corner timber beams
    for (const cx of [-w * 0.5, w * 0.5]) {
      for (const cz of [-d * 0.5, d * 0.5]) {
        const beam = makeBox(0.36, wallH + 0.1, 0.36, s.mcMats.darkOakLog);
        beam.position.set(cx, 0.7 + wallH * 0.5, cz);
        g.add(beam);
      }
    }
    // Horizontal oak cross-beam
    const cross = makeBox(w + 0.14, 0.28, d + 0.14, s.mcMats.darkOakLog);
    cross.position.y = 0.7 + wallH * 0.55;
    g.add(cross);
    // Wooden door & warm glowing windows
    const door = makeBox(0.95, 1.65, 0.2, s.mcMats.darkOakLog);
    door.position.set(0, 1.5, d * 0.5 + 0.06);
    const winL = makeBox(0.75, 0.75, 0.18, windowGlowMat, { receive: false });
    winL.position.set(-w * 0.28, 2.35, d * 0.5 + 0.05);
    const winR = makeBox(0.75, 0.75, 0.18, windowGlowMat, { receive: false });
    winR.position.set(w * 0.28, 2.35, d * 0.5 + 0.05);
    g.add(door, winL, winR);
    // Stepped voxel pitched gable roof with overhanging eaves
    const roofBaseY = 0.7 + wallH;
    const steps = 4;
    for (let stepIdx = 0; stepIdx < steps; stepIdx++) {
      const tierD = d + 1.0 - stepIdx * 1.15;
      if (tierD <= 0.4) break;
      const slab = makeBox(w + 1.0, 0.58, tierD, roofMat, { cast: true });
      slab.position.y = roofBaseY + 0.25 + stepIdx * 0.56;
      g.add(slab);
    }
    // Stone chimney
    const chimney = makeBox(0.85, 2.4, 0.85, chimneyMat);
    chimney.position.set(w * 0.28, roofBaseY + 1.6, -d * 0.18);
    g.add(chimney);

    g.rotation.y = rotateY;
    return g;
  };

  const cottages = [
    { x: -46, z: -24, w: 6.0, d: 4.8, wallH: 3.4, roofMat: s.mcMats.sprucePlanks, rotateY: 0 },
    { x: -46, z: -12.5, w: 5.2, d: 4.4, wallH: 3.0, roofMat: s.mcMats.oakPlanks, rotateY: Math.PI },
    { x: -27, z: -24.5, w: 5.6, d: 4.6, wallH: 3.3, roofMat: s.mcMats.sprucePlanks, rotateY: 0 },
    { x: -9.5, z: -24.5, w: 5.6, d: 4.8, wallH: 3.5, roofMat: s.mcMats.sprucePlanks, rotateY: 0 },
    { x: 9.5, z: -24.5, w: 5.6, d: 4.8, wallH: 3.5, roofMat: s.mcMats.oakPlanks, rotateY: 0 },
    { x: 27, z: -24.5, w: 5.6, d: 4.6, wallH: 3.3, roofMat: s.mcMats.oakPlanks, rotateY: 0 },
    { x: 46, z: -12.5, w: 5.2, d: 4.4, wallH: 3.0, roofMat: s.mcMats.sprucePlanks, rotateY: Math.PI },
    { x: 46, z: -24, w: 6.0, d: 4.8, wallH: 3.4, roofMat: s.mcMats.oakPlanks, rotateY: 0 },
  ];
  for (const c of cottages) {
    const mesh = buildHalfTimberCottage(c);
    mesh.position.set(c.x, terraceY, c.z);
    s.farSceneryGroup.add(mesh);
  }

  // 4. Cultivated Fenced Crop Gardens, Horse Paddocks & Village Props
  const buildCropPlot = (cx, cz, w, d) => {
    const g = new THREE.Group();
    g.position.set(cx, terraceY, cz);
    const soil = makeBox(w, 0.22, d, s.mcMats.farmland);
    soil.position.y = 0.11;
    g.add(soil);
    // Alternating bright green crop strips + irrigation channel
    const crop1 = makeBox(w * 0.36, 0.26, d - 0.6, s.mcMats.cropGreens);
    crop1.position.set(-w * 0.26, 0.22, 0);
    const crop2 = makeBox(w * 0.36, 0.26, d - 0.6, s.mcMats.cropGreens);
    crop2.position.set(w * 0.26, 0.22, 0);
    const channel = new THREE.Mesh(getGeo(0.55, 0.24, d - 0.6), s.mcMats.water);
    channel.position.set(0, 0.2, 0);
    g.add(crop1, crop2, channel);
    // Low oak perimeter fence rails
    for (const fz of [-d * 0.5, d * 0.5]) {
      const rail = makeBox(w + 0.15, 0.16, 0.14, s.mcMats.oakPlanks);
      rail.position.set(0, 0.58, fz);
      g.add(rail);
    }
    for (const fx of [-w * 0.5, w * 0.5]) {
      const rail = makeBox(0.14, 0.16, d + 0.15, s.mcMats.oakPlanks);
      rail.position.set(fx, 0.58, 0);
      g.add(rail);
    }
    for (const px of [-w * 0.5, 0, w * 0.5]) {
      for (const pz of [-d * 0.5, d * 0.5]) {
        const post = makeBox(0.22, 0.85, 0.22, s.mcMats.oakPlanks);
        post.position.set(px, 0.425, pz);
        g.add(post);
      }
    }
    s.farSceneryGroup.add(g);
  };

  buildCropPlot(-9.5, -12.8, 7.2, 3.6);
  buildCropPlot(9.5, -12.8, 7.2, 3.6);
  buildCropPlot(-54, -22, 5.2, 6.2);
  buildCropPlot(54, -22, 5.2, 6.2);

  // Blocky voxel horse & sheep helpers
  const buildVoxelHorse = (coatMat, x, z, rotY = 0) => {
    const h = new THREE.Group();
    h.position.set(x, terraceY, z);
    h.rotation.y = rotY;
    const body = makeBox(0.75, 0.72, 1.35, coatMat);
    body.position.y = 1.02;
    const neck = makeBox(0.45, 0.72, 0.45, coatMat);
    neck.position.set(0, 1.52, 0.56);
    const head = makeBox(0.42, 0.38, 0.66, coatMat);
    head.position.set(0, 1.72, 0.88);
    const mane = makeBox(0.16, 0.68, 0.18, horseManeMat);
    mane.position.set(0, 1.55, 0.36);
    h.add(body, neck, head, mane);
    for (const [lx, lz] of [[-0.24, -0.46], [0.24, -0.46], [-0.24, 0.46], [0.24, 0.46]]) {
      const leg = makeBox(0.22, 0.68, 0.22, coatMat);
      leg.position.set(lx, 0.34, lz);
      h.add(leg);
    }
    s.farSceneryGroup.add(h);
  };
  const buildVoxelSheep = (x, z, rotY = 0) => {
    const sheep = new THREE.Group();
    sheep.position.set(x, terraceY, z);
    sheep.rotation.y = rotY;
    const body = makeBox(0.68, 0.62, 0.92, sheepWoolMat);
    body.position.y = 0.62;
    const head = makeBox(0.4, 0.38, 0.44, horseBrownMat);
    head.position.set(0, 0.74, 0.58);
    sheep.add(body, head);
    s.farSceneryGroup.add(sheep);
  };

  buildVoxelHorse(horseWhiteMat, -39.5, -24.5, 0.5);
  buildVoxelHorse(horseBrownMat, -41.2, -21.5, -0.8);
  buildVoxelHorse(horseWhiteMat, 39.5, -24.5, -0.6);
  buildVoxelHorse(horseBrownMat, 41.2, -21.8, 0.9);
  buildVoxelSheep(-13.8, -28.5, 0.4);
  buildVoxelSheep(-12.2, -29.2, -1.1);
  buildVoxelSheep(13.2, -28.6, 1.3);

  // Golden Hay Bale stacks near cottages
  for (const [hx, hz] of [[-32, -27], [-31, -27], [32, -27], [31, -27], [-50, -14], [50, -14]]) {
    const hay = makeBox(1.0, 1.0, 1.0, s.mcMats.hayBale);
    hay.position.set(hx, terraceY + 0.5, hz);
    s.farSceneryGroup.add(hay);
  }

  // Warm Glowing Street Lanterns at town road intersections
  const addStreetLantern = (x, z, yBase = terraceY) => {
    const l = new THREE.Group();
    l.position.set(x, yBase, z);
    const post = makeBox(0.24, 2.3, 0.24, s.mcMats.darkOakLog);
    post.position.y = 1.15;
    const arm = makeBox(0.65, 0.18, 0.18, s.mcMats.darkOakLog);
    arm.position.set(0.22, 2.25, 0);
    const bulb = makeBox(0.38, 0.42, 0.38, s.mcMats.lantern, { receive: false });
    bulb.position.set(0.42, 1.98, 0);
    l.add(post, arm, bulb);
    s.farSceneryGroup.add(l);
  };
  for (const lx of [-37.5, -20, -2.5, 16, 33.5]) {
    addStreetLantern(lx, -18.5);
  }

  // 5. Grand Fortified Outer Curtain Wall, Crenellated Watchtowers & Pennants
  const merlonPositions = [];
  const corbelPositions = [];

  // Rear curtain wall (Z = -36, X = -62..+62)
  const rearWall = makeBox(124, wallH, 2.8, s.mcMats.stoneBricks, { cast: true });
  rearWall.position.set(0, terraceY + wallH * 0.5, -36);
  s.arenaSceneryGroup.add(rearWall);

  // Side flanking walls (X = ±62, Z = -36..-11)
  const sideWallLen = 25;
  for (const sx of [-62, 62]) {
    const sw = makeBox(2.8, wallH, sideWallLen, s.mcMats.stoneBricks, { cast: true });
    sw.position.set(sx, terraceY + wallH * 0.5, -23.5);
    s.arenaSceneryGroup.add(sw);
  }

  // Arrow slits along rear wall
  for (let sx = -54; sx <= 54; sx += 12) {
    if (Math.abs(sx) < 10) continue;
    const slit = new THREE.Mesh(getGeo(0.55, 2.1, 0.25), arrowSlitMat);
    slit.position.set(sx, terraceY + wallH * 0.55, -34.55);
    s.arenaSceneryGroup.add(slit);
  }

  // Collect merlons & corbels along rear wall and side walls for InstancedMesh
  for (let mx = -60; mx <= 60; mx += 2.4) {
    corbelPositions.push([mx, terraceY + wallH - 0.35, -34.55]);
    if (Math.round(mx / 2.4) % 2 === 0) {
      merlonPositions.push([mx, terraceY + wallH + 0.65, -34.95]);
      merlonPositions.push([mx, terraceY + wallH + 0.65, -37.05]);
    }
  }
  for (const sx of [-62, 62]) {
    for (let mz = -34; mz <= -12; mz += 2.4) {
      corbelPositions.push([sx + (sx < 0 ? 1.45 : -1.45), terraceY + wallH - 0.35, mz]);
      if (Math.round(mz / 2.4) % 2 === 0) {
        merlonPositions.push([sx - 1.05, terraceY + wallH + 0.65, mz]);
        merlonPositions.push([sx + 1.05, terraceY + wallH + 0.65, mz]);
      }
    }
  }

  // Instanced merlons & corbels (low draw call count)
  const merlonInst = new THREE.InstancedMesh(getGeo(1.15, 1.3, 0.85), s.mcMats.stoneBricks, merlonPositions.length);
  const corbelInst = new THREE.InstancedMesh(getGeo(1.0, 0.65, 0.65), s.mcMats.cobblestone, corbelPositions.length);
  merlonInst.castShadow = true;
  merlonInst.receiveShadow = true;
  const dummy = s._dummyObj;
  merlonPositions.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    merlonInst.setMatrixAt(idx, dummy.matrix);
  });
  corbelPositions.forEach(([x, y, z], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    corbelInst.setMatrixAt(idx, dummy.matrix);
  });
  merlonInst.instanceMatrix.needsUpdate = true;
  corbelInst.instanceMatrix.needsUpdate = true;
  s.arenaSceneryGroup.add(merlonInst, corbelInst);

  // Helper: Waving Two-Tone Pennant Flagpole
  const addPennantPole = (parent, x, y, z, side = 0, scale = 1.0) => {
    const pole = makeBox(0.24 * scale, 4.8 * scale, 0.24 * scale, s.mcMats.darkOakLog, { cast: true });
    pole.position.set(x, y + 2.4 * scale, z);
    parent.add(pole);

    const flagMat = side === 0 ? s.mcMats.pennantBlue : s.mcMats.pennantRed;
    const flagGeo = new THREE.BoxGeometry(3.4 * scale, 1.35 * scale, 0.12);
    flagGeo.translate(1.7 * scale, 0, 0);
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(x, y + 3.95 * scale, z);
    flag.castShadow = true;
    parent.add(flag);
    s.sceneryFlags.push({ mesh: flag, phase: x * 0.13 + z * 0.17 });
  };

  // Helper: Crenellated Stone-Brick Watchtower
  const addWatchtower = (x, z, tw = 5.4, th = 12.2, pennantSide = 0) => {
    const t = new THREE.Group();
    t.position.set(x, terraceY, z);
    const shaft = makeBox(tw, th, tw, s.mcMats.stoneBricks, { cast: true });
    shaft.position.y = th * 0.5;
    const collar = makeBox(tw + 1.0, 1.0, tw + 1.0, s.mcMats.cobblestone, { cast: true });
    collar.position.y = th + 0.35;
    const slitF = new THREE.Mesh(getGeo(0.55, 1.9, 0.22), arrowSlitMat);
    slitF.position.set(0, th * 0.65, tw * 0.5 + 0.04);
    t.add(shaft, collar, slitF);
    // Corner & side battlements on watchtower crown
    const half = (tw + 1.0) * 0.5 - 0.55;
    for (const bx of [-half, 0, half]) {
      for (const bz of [-half, 0, half]) {
        if (bx === 0 && bz === 0) continue;
        const m = makeBox(1.05, 1.25, 1.05, s.mcMats.stoneBricks, { cast: true });
        m.position.set(bx, th + 1.45, bz);
        t.add(m);
      }
    }
    addPennantPole(t, 0, th + 0.85, 0, pennantSide, 1.0);
    s.arenaSceneryGroup.add(t);
  };

  // 6 Rear curtain wall watchtowers + 2 front corner bastions
  addWatchtower(-62, -36, 5.8, 13.0, 0);
  addWatchtower(-38, -36, 5.2, 12.0, 0);
  addWatchtower(-16, -36, 5.2, 12.2, 0);
  addWatchtower(16, -36, 5.2, 12.2, 1);
  addWatchtower(38, -36, 5.2, 12.0, 1);
  addWatchtower(62, -36, 5.8, 13.0, 1);
  addWatchtower(-62, -11, 5.4, 11.4, 0);
  addWatchtower(62, -11, 5.4, 11.4, 1);

  // 6. Signature Tall Central Citadel Keep with Blue-Slate Stepped Gable Hall Roof
  s.backdropTerraceY = terraceY;
  s.backdropCommandersGroup = new THREE.Group();
  s.backdropCommandersGroup.name = 'backdropCommandersCastles';
  s.backdropCastles = [];
  s._backdropCastleKey = '';
  s.farSceneryGroup.add(s.backdropCommandersGroup);
  const keep = new THREE.Group();
  keep.position.set(0, terraceY, -37.5);
  const keepBase = makeBox(15, 13.5, 10.5, s.mcMats.stoneBricks, { cast: true });
  keepBase.position.y = 6.75;
  keep.add(keepBase);
  // Warm arched hall glow window
  const keepWin = makeBox(2.2, 3.0, 0.3, windowGlowMat, { receive: false });
  keepWin.position.set(0, 7.2, 5.3);
  keep.add(keepWin);
  // Blue-slate stepped gable hall roof
  for (let tierIdx = 0; tierIdx < 5; tierIdx++) {
    const rw = 16.2 - tierIdx * 2.1;
    const rd = 11.4 - tierIdx * 1.1;
    const tier = makeBox(rw, 0.95, rd, s.mcMats.blueSlate, { cast: true });
    tier.position.y = 13.8 + tierIdx * 0.92;
    keep.add(tier);
  }
  // Tall central upper watchtower rising behind the blue-slate hall
  const upperTower = makeBox(6.8, 12.5, 6.8, s.mcMats.stoneBricks, { cast: true });
  upperTower.position.set(0, 21.0, -0.8);
  const upperCollar = makeBox(8.0, 1.1, 8.0, s.mcMats.cobblestone, { cast: true });
  upperCollar.position.set(0, 27.6, -0.8);
  keep.add(upperTower, upperCollar);
  for (const bx of [-3.4, 0, 3.4]) {
    for (const bz of [-3.4, 0, 3.4]) {
      if (bx === 0 && bz === 0) continue;
      const m = makeBox(1.2, 1.4, 1.2, s.mcMats.stoneBricks, { cast: true });
      m.position.set(bx, 28.8, -0.8 + bz);
      keep.add(m);
    }
  }
  addPennantPole(keep, 0, 28.1, -0.8, 1, 1.35);

  // Front viewing balcony on central keep for cheering spectators
  const keepBalcony = makeBox(14.8, 0.9, 2.6, s.mcMats.stoneBricks, { cast: true });
  keepBalcony.position.set(0, wallH - 0.45, 5.9);
  const keepParapet = makeBox(14.8, 0.75, 0.55, s.mcMats.cobblestone, { cast: true });
  keepParapet.position.set(0, wallH + 0.35, 6.95);
  keep.add(keepBalcony, keepParapet);
  s.arenaSceneryGroup.add(keep);

  // Mount the scoreboard on its own group so Low view distance shows only the board + piers.
  s.scoreboardGroup.position.set(0, terraceY, -37.5);
  s._buildScoreboard(s.scoreboardGroup, makeBox);
  batchSceneryBoxes(s, s.scoreboardGroup.children.slice(), s.scoreboardGroup);
  batchSceneryBoxes(s, s.arenaSceneryGroup.children.slice(), s.arenaSceneryGroup);
  batchSceneryBoxes(s, s.farSceneryGroup.children.slice(), s.farSceneryGroup);

  // 6b. Cheering Voxel Spectator Crowd Packed Along Walls, Towers & Keep
  s.crowdMembers = [];
  s.cheerStart = [-Infinity, -Infinity];
  const crowdRand = makePrng(9001);
  const leftTunics = [0x2563eb, 0x3b82f6, 0x0ea5e9, 0xf8fafc, 0xfacc15, 0x1d4ed8];
  const rightTunics = [0xdc2626, 0xef4444, 0xf97316, 0xf8fafc, 0xfacc15, 0xb91c1c];
  const centerTunics = [0xf59e0b, 0x10b981, 0x8b5cf6, 0x2563eb, 0xdc2626, 0xf8fafc];
  const headTones = [0xe8be9e, 0xd9a77e, 0xc68e62, 0xf2cfb3, 0x6b4423, 0x3b2820];

  const addSpectator = (x, y, z, rotY = 0, sideHint = null, ringside = false) => {
    const side = sideHint !== null ? sideHint : (x < -5 ? 0 : (x > 5 ? 1 : 2));
    const pool = side === 0 ? leftTunics : (side === 1 ? rightTunics : centerTunics);
    const tunicHex = pool[Math.floor(crowdRand() * pool.length)];
    const headHex = headTones[Math.floor(crowdRand() * headTones.length)];
    const hasFlag = crowdRand() < (ringside ? 0.24 : 0.4);
    const flagHex = side === 0 ? 0x3b82f6 : (side === 1 ? 0xef4444 : (crowdRand() < 0.5 ? 0x3b82f6 : 0xef4444));
    const expression = Math.floor(crowdRand() * 4);
    const accessoryRoll = crowdRand();
    s.crowdMembers.push({
      x,
      y,
      z,
      rotY,
      side,
      ringside,
      phase: x * 0.19 + z * 0.11 + crowdRand() * 1.4,
      speed: 5.8 + crowdRand() * 2.8,
      hopAmp: 0.22 + crowdRand() * 0.2,
      hasFlag,
      tunicHex,
      headHex,
      armHex: tunicHex,
      flagHex,
      expression,
      hat: accessoryRoll < 0.12 ? 'crown' : accessoryRoll < 0.36 ? 'cap' : null,
      prop: hasFlag || !ringside ? null : accessoryRoll > 0.82 ? 'drum' : accessoryRoll > 0.63 ? 'snack' : null,
    });
  };

  const wallWalkY = terraceY + wallH;

  // Rear curtain wall walkway (two staggered rows facing the battlefield)
  for (let x = -58; x <= 58; x += 1.35) {
    if (Math.abs(x + 38) < 2.9 || Math.abs(x - 38) < 2.9) continue;
    if (Math.abs(x + 16) < 2.9 || Math.abs(x - 16) < 2.9) continue;
    if (Math.abs(x) < 7.6) continue;
    addSpectator(x, wallWalkY, -35.65, 0);
    if (Math.round(x * 10) % 2 === 0) {
      addSpectator(x + 0.45, wallWalkY, -36.45, 0);
    }
  }

  // Central keep front balcony
  for (let x = -6.4; x <= 6.4; x += 1.15) {
    addSpectator(x, wallWalkY, -31.5, 0, 2);
  }

  // Central upper tower crown
  const upperCrownY = terraceY + 28.15;
  for (const [tx, tz] of [[-2.2, -35.7], [0, -35.5], [2.2, -35.7], [-2.8, -37.2], [2.8, -37.2]]) {
    addSpectator(tx, upperCrownY, tz, 0, 2);
  }

  // Side flanking walls
  for (let z = -32; z <= -14.5; z += 1.7) {
    addSpectator(-61.5, wallWalkY, z, Math.PI * 0.5, 0);
    addSpectator(61.5, wallWalkY, z, -Math.PI * 0.5, 1);
  }

  // All 8 watchtower rooftops (6 spectators each)
  const towerSpecs = [
    [-62, -36, 13.0, 0], [-38, -36, 12.0, 0], [-16, -36, 12.2, 0],
    [16, -36, 12.2, 1], [38, -36, 12.0, 1], [62, -36, 13.0, 1],
    [-62, -11, 11.4, 0], [62, -11, 11.4, 1],
  ];
  for (const [tx, tz, th, side] of towerSpecs) {
    const ty = terraceY + th + 0.85;
    const rot = tz > -20 ? (tx < 0 ? Math.PI * 0.35 : -Math.PI * 0.35) : 0;
    const offsets = [
      [-1.6, 1.5], [0, 1.65], [1.6, 1.5],
      [-1.7, 0.2], [1.7, 0.2], [0, -1.35],
    ];
    for (const [ox, oz] of offsets) {
      addSpectator(tx + ox, ty, tz + oz, rot, side);
    }
  }

  // Keep the stands below the rear curtain wall, with a clear approach to the arena.
  const arenaStands = [];
  const forestStands = [];
  const frontRow = -28.4;
  const railZ = frontRow + 1.08;
  for (const side of [0,1]) {
    const sign = side ? 1 : -1;
    const team = side ? 0xc32a3a : 0x215ac7;
    const edge = side ? 0xffbb45 : 0x8ee5ff;
    for (const section of [0,1]) {
      const cx = sign * (14.7 + section*14.5);
      for (let row=0; row<3; row++) {
        const y = 8.4 + row*1.35;
        const z = frontRow - row*1.95;
        arenaStands.push([0x69412e,cx,y/2,z, 13.9,y,1.95], [0xb47748,cx,y-0.13,z, 14,0.26,2]);
        for (let seat=0; seat<9; seat++) {
          const x = cx + (seat-4)*1.49 + (row%2 ? 0.24 : -0.12);
          addSpectator(x,y,z,-x*0.015,side,true);
        }
      }
      arenaStands.push([team,cx,7.52,railZ, 13.9,1.78,0.2], [edge,cx,6.7,railZ+0.15, 13.9,0.18,0.16],
        [0x633728,cx,8.74,railZ, 14,0.22,0.28]);
      for (let k=-3;k<=3;k++) {
        const x = cx + 2*k;
        arenaStands.push([edge,x,7.58,railZ+0.13, 0.8,0.64,0.15],[edge,x,7.15,railZ+0.13, 0.4,0.24,0.15]);
      }
      for (const dx of [-6.8,0,6.8]) {
        arenaStands.push([0x543225,cx+dx,5.6,railZ+0.07, 0.34,6.9,0.34],[0xffce71,cx+dx,9.22,railZ+0.07, 0.48,0.48,0.48]);
      }
    }
  }
  for (const side of [-1, 1]) {
    const centerX = side * FOREST_STANDS.x;
    const team = side < 0 ? 0 : 1;
    for (let row = 0; row < 2; row++) {
      const z = FOREST_STANDS.z + row * 1.8;
      const height = FOREST_STANDS.firstStep + row * 0.85;
      forestStands.push([0x785036, centerX, terraceY + height / 2, z, 10.5, height, 1.8]);
      for (let seat = 0; seat < 6; seat++) {
        const x = centerX + (seat - 2.5) * 1.55;
        addSpectator(x, terraceY + height, z, Math.PI + side * 0.31, team, true);
      }
    }
  }
  s.arenaSceneryGroup.add(voxelProp(arenaStands, new THREE.MeshLambertMaterial()));
  s.farSceneryGroup.add(voxelProp(forestStands, new THREE.MeshLambertMaterial()));

  s.crowdThrowers = [0, 1].map((side) => s.crowdMembers.filter((m) =>
    m.ringside && m.side === side && !m.hasFlag && !m.prop));
  const crowdCount = s.crowdMembers.length;
  const flagMembers = s.crowdMembers.filter((m) => m.hasFlag);
  const crowdMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const flagMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });

  const tunic = createPixelTexture(16, ctx => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#bbb6a9'; ctx.fillRect(0, 2, 16, 2);
    ctx.fillStyle = '#615750'; ctx.fillRect(0, 12, 16, 2);
    ctx.fillStyle = '#fff0ad'; ctx.fillRect(7, 11, 3, 4);
  });
  s.crowdBodyInst = new THREE.InstancedMesh(getGeo(0.58, 0.86, 0.36),
    new THREE.MeshLambertMaterial({ map: tunic }), crowdCount);
  const faceCounts = [0, 0, 0, 0];
  for (const member of s.crowdMembers) member.headIndex = faceCounts[member.expression]++;
  const headGeo = getGeo(0.56, 0.56, 0.56).clone();
  const headUV = headGeo.attributes.uv;
  for (let face = 0; face < 6; face++) {
    if (face === 4) continue; // The spectators face +Z in local space.
    for (let vertex = 0; vertex < 4; vertex++) headUV.setXY(face * 4 + vertex, 0.5 / 16, face === 3 ? 0.5 / 16 : 15.5 / 16);
  }
  s.crowdHeads = faceCounts.map((count, expression) => {
    const map = createPixelTexture(16, ctx => {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = ['#593923', '#3c2926', '#be733d', '#6a5563'][expression];
      ctx.fillRect(0, 0, 16, 3 + expression % 2);
      ctx.fillRect(expression * 2, 3, 5, 3);
      ctx.fillStyle = '#211a22';
      ctx.fillRect(3, 7, 3, 2); ctx.fillRect(10, 7, 3, expression === 2 ? 1 : 2);
      ctx.fillRect(6, 11, 4, expression === 1 ? 4 : 2);
      if (expression === 0 || expression === 2) {
        ctx.fillRect(5, 10, 1, 2); ctx.fillRect(10, 10, 1, 2);
      }
      ctx.fillStyle = '#eea3a0'; ctx.fillRect(2, 10, 2, 1); ctx.fillRect(12, 10, 2, 1);
    });
    return new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ map }), count);
  });
  s.crowdLeftArmInst = new THREE.InstancedMesh(getGeo(0.2, 0.62, 0.2), crowdMat, crowdCount);
  s.crowdRightArmInst = new THREE.InstancedMesh(getGeo(0.2, 0.62, 0.2), crowdMat, crowdCount);
  s.crowdFlagInst = new THREE.InstancedMesh(getGeo(0.66, 0.43, 0.08), flagMat, Math.max(1, flagMembers.length));
  s.crowdPoles = new THREE.InstancedMesh(getGeo(0.06,0.85,0.06), new THREE.MeshLambertMaterial({color:0x623e27}),flagMembers.length);
  const costumeParts = {
    crown: [[0xe8aa40, 0, 0.29, 0, 0.63, 0.13, 0.6],
      [0xffdb73, -0.23, 0.39, 0.22, 0.13, 0.15, 0.13], [0xffdb73, 0.23, 0.39, 0.22, 0.13, 0.15, 0.13],
      [0xffdb73, 0, 0.41, 0.22, 0.15, 0.19, 0.13]],
    cap: [[0x454d6d, 0, 0.29, 0, 0.62, 0.17, 0.6], [0x8e9abd, 0, 0.24, 0.31, 0.59, 0.08, 0.25]],
    drum: [[0x8d482c, 0, 0.54, 0.34, 0.44, 0.31, 0.31],
      [0xf2ce92, 0, 0.71, 0.34, 0.47, 0.07, 0.35], [0xe4ad49, 0, 0.4, 0.34, 0.46, 0.08, 0.33]],
    snack: [[0xc67a34, 0, 0.49, 0, 0.22, 0.36, 0.2], [0xf5ce75, 0, 0.68, 0, 0.16, 0.15, 0.15]],
  };
  const parts = [];
  for (const m of s.crowdMembers) {
    for (const kind of [m.hat, m.prop].filter(Boolean)) {
      m[`${kind}Index`] = parts.length;
      parts.push(...costumeParts[kind]);
    }
  }
  s.crowdCostumeParts = costumeParts;
  s.crowdCostumes = voxelProp(parts, crowdMat);
  s.crowdCostumes.frustumCulled = false;
  s._crowdPartMatrix = new THREE.Matrix4();

  const tmpColor = new THREE.Color();
  let flagIdx = 0;
  for (let i = 0; i < crowdCount; i++) {
    const m = s.crowdMembers[i];
    tmpColor.setHex(m.tunicHex);
    s.crowdBodyInst.setColorAt(i, tmpColor);
    tmpColor.setHex(m.headHex);
    s.crowdHeads[m.expression].setColorAt(m.headIndex, tmpColor);
    tmpColor.setHex(m.armHex);
    s.crowdLeftArmInst.setColorAt(i, tmpColor);
    s.crowdRightArmInst.setColorAt(i, tmpColor);
    if (m.hasFlag) {
      m.flagIdx = flagIdx;
      tmpColor.setHex(m.flagHex);
      s.crowdFlagInst.setColorAt(flagIdx, tmpColor);
      flagIdx++;
    } else {
      m.flagIdx = -1;
    }
  }
  s.crowdFlagInst.count = flagIdx;
  s.crowdBodyInst.instanceColor.needsUpdate = true;
  for (const heads of s.crowdHeads) if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  s.crowdLeftArmInst.instanceColor.needsUpdate = true;
  s.crowdRightArmInst.instanceColor.needsUpdate = true;
  s.crowdFlagInst.instanceColor.needsUpdate = true;
  s.crowdMeshes = [
    s.crowdBodyInst,
    ...s.crowdHeads,
    s.crowdLeftArmInst,
    s.crowdRightArmInst,
    s.crowdPoles,
    s.crowdFlagInst,
    s.crowdCostumes,
  ];
  s.arenaSceneryGroup.add(...s.crowdMeshes);

  const landscapeStart = s.farSceneryGroup.children.length;
  // Subtle distant coastal cliff islands far left & right (keep horizon open!)
  const addCoastalIsland = (cx, cz, w, d, h) => {
    const isl = new THREE.Group();
    const b1 = makeBox(w, h * 0.55, d, s.mcMats.stone);
    b1.position.y = h * 0.275;
    const b2 = makeBox(w * 0.72, h * 0.45, d * 0.72, s.mcMats.grassBlock);
    b2.position.y = h * 0.775;
    isl.add(b1, b2);
    isl.position.set(cx, 0, cz);
    s.farSceneryGroup.add(isl);
  };
  addCoastalIsland(-118, -112, 34, 22, 8);
  addCoastalIsland(118, -114, 36, 24, 9);

  // Two staggered headlands frame the harbour. Keep the centre low behind the keep.
  const ridgeRandom = makePrng(8192);
  const cliff = new THREE.MeshLambertMaterial({ color: 0x7891b3 });
  const foothill = new THREE.MeshLambertMaterial({ color: 0x608c8c });
  const snowcap = new THREE.MeshLambertMaterial({ color: 0xeaf5ff });
  for (const sign of [-1, 1]) {
    for (let column = 0; column < 36; column++) {
      const x = 10 + column * 4;
      const peak = Math.max(0, 30 - Math.abs(x - (53 + sign * 7)) * 0.86,
        35 - Math.abs(x - (93 - sign * 6)) * 0.68, 24 - Math.abs(x - 137) * 0.76);
      const h = Math.round((8 + peak + ridgeRandom() * 5) / 2) * 2;
      const z = -139 + Math.round(ridgeRandom() * 3);
      const rock = makeBox(4, h, 13, cliff, { receive: false });
      rock.position.set(sign * x, h / 2, z);
      s.farSceneryGroup.add(rock);
      if (h >= 32) {
        const cap = makeBox(4, 2, 13, snowcap, { receive: false });
        cap.position.set(sign * x, h + 1, z);
        s.farSceneryGroup.add(cap);
      }
      const bankH = Math.round(h * 0.38 + 3 * Math.sin(column * 0.65 + sign));
      const bank = makeBox(4, bankH, 13, foothill, { receive: false });
      bank.position.set(sign * x, bankH / 2, z + 13);
      s.farSceneryGroup.add(bank);
    }
  }


  return {
    terraceY,
    wallH,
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
  };
}
