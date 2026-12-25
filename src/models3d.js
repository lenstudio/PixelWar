// ============================================================================
// 3D Voxel Models, Castles, Units, Boss & Projectiles (Entrypoint)
// ============================================================================

export {
  applyCommanderPalette,
  voxelProp,
  createHealthBar,
  setHealthBarRatio,
} from './models3d/palette-textures.js';

export {
  applyCastleCommanderStyle,
  createCastle,
} from './models3d/castle-base.js';

export {
  updateCastle,
} from './models3d/castle-update.js';

export {
  disposeUnit,
  createUnit,
} from './models3d/unit-factory.js';

export {
  updateUnit,
} from './models3d/unit-update.js';

export {
  createCatapult,
  updateCatapult,
  createCover,
  updateCover,
} from './models3d/props-siege.js';

export {
  createDragonBoss,
  updateDragonBoss,
} from './models3d/dragon-boss.js';

export {
  createProjectileMesh,
  createStuckArrowMesh,
  createProjectileBatches,
  updateProjectileBatches,
} from './models3d/projectiles.js';
