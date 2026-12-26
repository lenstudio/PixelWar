import { CommanderAvatarRenderer3D } from './commander-avatars3d.js';
import { createCommanderCodex } from './ui/codex.js';

let avatarRenderer = null;
try {
  avatarRenderer = new CommanderAvatarRenderer3D();
  avatarRenderer.start();
} catch (err) {
  console.warn('3D commander avatars unavailable, falling back to pixel SVG:', err);
  avatarRenderer = null;
}

const codex = createCommanderCodex({
  mode: 'page',
  mountEl: document.querySelector('.codex-shell'),
  profileDialog: document.getElementById('commander-profile'),
  getAvatarRenderer: () => avatarRenderer,
  syncHash: true,
});

const initialId = location.hash.slice(1);
if (initialId) codex.openProfile(initialId);
