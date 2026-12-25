export function renderCommanderAvatarSvg(commander) {
  const a = commander.avatar;
  const parts = [];

  // Background + subtle frame glow
  parts.push(`<rect width="16" height="16" fill="${a.bg}"/>`);
  parts.push(`<rect x="1" y="1" width="14" height="14" fill="${a.glow}" opacity="0.14"/>`);
  parts.push(`<rect x="0" y="0" width="16" height="1" fill="${a.glow}" opacity="0.45"/>`);

  // Shoulders / Armor
  parts.push(`<rect x="2" y="12" width="12" height="4" fill="${a.armor}"/>`);
  parts.push(`<rect x="3" y="11" width="10" height="2" fill="${a.armor}"/>`);
  parts.push(`<rect x="5" y="12" width="6" height="1" fill="${a.trim}"/>`);
  parts.push(`<rect x="7" y="13" width="2" height="3" fill="${a.trim}"/>`);

  // Neck
  parts.push(`<rect x="6" y="10" width="4" height="2" fill="${a.skin}"/>`);

  // Head base
  parts.push(`<rect x="4" y="4" width="8" height="7" fill="${a.skin}"/>`);
  parts.push(`<rect x="5" y="3" width="6" height="1" fill="${a.skin}"/>`);

  // Headgear
  switch (a.headgear) {
    case 'ironHelm':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#64748b"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="2" fill="#94a3b8"/>`);
      parts.push(`<rect x="7" y="2" width="2" height="4" fill="${a.trim}"/>`);
      break;
    case 'wimple':
      parts.push(`<rect x="3" y="2" width="10" height="4" fill="#f8fafc"/>`);
      parts.push(`<rect x="2" y="5" width="2" height="6" fill="#e2e8f0"/>`);
      parts.push(`<rect x="12" y="5" width="2" height="6" fill="#e2e8f0"/>`);
      parts.push(`<rect x="5" y="1" width="6" height="1" fill="${a.trim}"/>`);
      break;
    case 'architectCap':
      parts.push(`<rect x="3" y="2" width="10" height="3" fill="#334155"/>`);
      parts.push(`<rect x="4" y="1" width="8" height="1" fill="${a.trim}"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="1" fill="#94a3b8"/>`);
      break;
    case 'stoneHorns':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="${a.hair}"/>`);
      parts.push(`<rect x="2" y="1" width="2" height="4" fill="#d6d3d1"/>`);
      parts.push(`<rect x="12" y="1" width="2" height="4" fill="#d6d3d1"/>`);
      parts.push(`<rect x="5" y="3" width="6" height="1" fill="${a.trim}"/>`);
      break;
    case 'rangerHood':
      parts.push(`<rect x="3" y="2" width="10" height="3" fill="#14532d"/>`);
      parts.push(`<rect x="2" y="4" width="2" height="6" fill="#166534"/>`);
      parts.push(`<rect x="12" y="4" width="2" height="6" fill="#166534"/>`);
      parts.push(`<rect x="5" y="1" width="6" height="1" fill="#15803d"/>`);
      break;
    case 'flameHair':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#dc2626"/>`);
      parts.push(`<rect x="3" y="1" width="2" height="2" fill="#f97316"/>`);
      parts.push(`<rect x="6" y="0" width="2" height="2" fill="#fde047"/>`);
      parts.push(`<rect x="9" y="1" width="3" height="2" fill="#f97316"/>`);
      break;
    case 'iceCrown':
      parts.push(`<rect x="3" y="3" width="10" height="2" fill="${a.hair}"/>`);
      parts.push(`<rect x="3" y="4" width="2" height="5" fill="${a.hair}"/>`);
      parts.push(`<rect x="11" y="4" width="2" height="5" fill="${a.hair}"/>`);
      parts.push(`<rect x="4" y="1" width="2" height="2" fill="#7dd3fc"/>`);
      parts.push(`<rect x="7" y="0" width="2" height="3" fill="#e0f2fe"/>`);
      parts.push(`<rect x="10" y="1" width="2" height="2" fill="#7dd3fc"/>`);
      break;
    case 'plagueHood':
      parts.push(`<rect x="3" y="2" width="10" height="4" fill="#14532d"/>`);
      parts.push(`<rect x="2" y="5" width="2" height="6" fill="#14532d"/>`);
      parts.push(`<rect x="12" y="5" width="2" height="6" fill="#14532d"/>`);
      parts.push(`<rect x="4" y="1" width="8" height="1" fill="#22c55e"/>`);
      break;
    case 'plumeHelm':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#991b1b"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="1" fill="${a.trim}"/>`);
      parts.push(`<rect x="6" y="0" width="4" height="2" fill="#ef4444"/>`);
      parts.push(`<rect x="9" y="1" width="3" height="1" fill="#fca5a5"/>`);
      break;
    case 'ironCrown':
      parts.push(`<rect x="4" y="3" width="8" height="2" fill="${a.hair}"/>`);
      parts.push(`<rect x="4" y="1" width="8" height="2" fill="#b45309"/>`);
      parts.push(`<rect x="4" y="0" width="2" height="1" fill="#fcd34d"/>`);
      parts.push(`<rect x="7" y="0" width="2" height="1" fill="#fcd34d"/>`);
      parts.push(`<rect x="10" y="0" width="2" height="1" fill="#fcd34d"/>`);
      break;
    case 'boltBand':
      parts.push(`<rect x="3" y="2" width="10" height="3" fill="${a.hair}"/>`);
      parts.push(`<rect x="3" y="5" width="1" height="4" fill="${a.hair}"/>`);
      parts.push(`<rect x="12" y="5" width="1" height="4" fill="${a.hair}"/>`);
      parts.push(`<rect x="4" y="3" width="8" height="1" fill="#eab308"/>`);
      parts.push(`<rect x="7" y="2" width="2" height="2" fill="#ffffff"/>`);
      break;
    case 'wolfHelm':
      parts.push(`<rect x="3" y="2" width="10" height="3" fill="#334155"/>`);
      parts.push(`<rect x="2" y="1" width="2" height="2" fill="#94a3b8"/>`);
      parts.push(`<rect x="12" y="1" width="2" height="2" fill="#94a3b8"/>`);
      parts.push(`<rect x="4" y="4" width="8" height="1" fill="${a.trim}"/>`);
      break;
    case 'teslaCoils':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="${a.hair}"/>`);
      parts.push(`<rect x="2" y="2" width="1" height="5" fill="#94a3b8"/>`);
      parts.push(`<rect x="13" y="2" width="1" height="5" fill="#94a3b8"/>`);
      parts.push(`<rect x="1" y="1" width="2" height="2" fill="#67e8f9"/>`);
      parts.push(`<rect x="13" y="1" width="2" height="2" fill="#67e8f9"/>`);
      break;
    case 'dragonCrown':
      parts.push(`<rect x="4" y="3" width="8" height="2" fill="${a.hair}"/>`);
      parts.push(`<rect x="2" y="1" width="2" height="3" fill="#e879f9"/>`);
      parts.push(`<rect x="12" y="1" width="2" height="3" fill="#e879f9"/>`);
      parts.push(`<rect x="4" y="1" width="8" height="2" fill="#a21caf"/>`);
      parts.push(`<rect x="7" y="0" width="2" height="2" fill="#fde047"/>`);
      break;
    case 'valkyrieWings':
      parts.push(`<rect x="3" y="2" width="10" height="3" fill="${a.hair}"/>`);
      parts.push(`<rect x="1" y="2" width="3" height="2" fill="#fdf2f8"/>`);
      parts.push(`<rect x="12" y="2" width="3" height="2" fill="#fdf2f8"/>`);
      parts.push(`<rect x="2" y="1" width="2" height="1" fill="#fbcfe8"/>`);
      parts.push(`<rect x="12" y="1" width="2" height="1" fill="#fbcfe8"/>`);
      parts.push(`<rect x="4" y="4" width="8" height="1" fill="#be185d"/>`);
      break;
    case 'wizardHat':
      parts.push(`<rect x="2" y="4" width="12" height="1" fill="#312e81"/>`);
      parts.push(`<rect x="4" y="2" width="8" height="2" fill="#3730a3"/>`);
      parts.push(`<rect x="6" y="0" width="4" height="2" fill="#4f46e5"/>`);
      parts.push(`<rect x="7" y="2" width="2" height="1" fill="#fde047"/>`);
      break;
    case 'boneHorns':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="${a.hair}"/>`);
      parts.push(`<rect x="1" y="2" width="3" height="2" fill="#fef3c7"/>`);
      parts.push(`<rect x="12" y="2" width="3" height="2" fill="#fef3c7"/>`);
      parts.push(`<rect x="1" y="1" width="1" height="1" fill="#fef3c7"/>`);
      parts.push(`<rect x="14" y="1" width="1" height="1" fill="#fef3c7"/>`);
      break;
    case 'tricorn':
      parts.push(`<rect x="2" y="3" width="12" height="2" fill="#0f172a"/>`);
      parts.push(`<rect x="4" y="1" width="8" height="2" fill="#1e293b"/>`);
      parts.push(`<rect x="4" y="4" width="8" height="1" fill="${a.trim}"/>`);
      break;
    case 'hoodMask':
      parts.push(`<rect x="3" y="2" width="10" height="4" fill="#1e293b"/>`);
      parts.push(`<rect x="2" y="4" width="2" height="7" fill="#0f172a"/>`);
      parts.push(`<rect x="12" y="4" width="2" height="7" fill="#0f172a"/>`);
      parts.push(`<rect x="4" y="5" width="4" height="5" fill="#e2e8f0"/>`);
      parts.push(`<rect x="8" y="5" width="4" height="5" fill="#475569"/>`);
      break;
    case 'warHorns':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#450a0a"/>`);
      parts.push(`<rect x="1" y="0" width="2" height="4" fill="#f5f5f4"/>`);
      parts.push(`<rect x="13" y="0" width="2" height="4" fill="#f5f5f4"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="1" fill="${a.trim}"/>`);
      break;
    case 'trollMask':
      parts.push(`<rect x="3" y="2" width="10" height="4" fill="#57534e"/>`);
      parts.push(`<rect x="2" y="1" width="2" height="3" fill="#d6d3d1"/>`);
      parts.push(`<rect x="12" y="1" width="2" height="3" fill="#d6d3d1"/>`);
      parts.push(`<rect x="4" y="4" width="8" height="1" fill="${a.trim}"/>`);
      break;
    case 'nomadHelm':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#b45309"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="1" fill="#fde68a"/>`);
      parts.push(`<rect x="6" y="1" width="4" height="1" fill="#f59e0b"/>`);
      break;
    case 'phalanxHelm':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#047857"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="2" fill="#065f46"/>`);
      parts.push(`<rect x="7" y="1" width="2" height="4" fill="${a.trim}"/>`);
      break;
    case 'paladinHelm':
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="#1d4ed8"/>`);
      parts.push(`<rect x="3" y="4" width="10" height="1" fill="#93c5fd"/>`);
      parts.push(`<rect x="7" y="1" width="2" height="3" fill="#dbeafe"/>`);
      break;
    default:
      parts.push(`<rect x="4" y="2" width="8" height="3" fill="${a.hair}"/>`);
  }

  // Eyes
  if (a.accentItem === 'twinEye') {
    parts.push(`<rect x="5" y="6" width="2" height="2" fill="#0ea5e9"/>`);
    parts.push(`<rect x="9" y="6" width="2" height="2" fill="#f43f5e"/>`);
  } else {
    parts.push(`<rect x="5" y="6" width="2" height="2" fill="#0f172a"/>`);
    parts.push(`<rect x="9" y="6" width="2" height="2" fill="#0f172a"/>`);
    parts.push(`<rect x="5" y="6" width="1" height="1" fill="${a.eye}"/>`);
    parts.push(`<rect x="9" y="6" width="1" height="1" fill="${a.eye}"/>`);
  }

  // Beard / Mask
  if (a.beard === 'fullBeard') {
    parts.push(`<rect x="4" y="8" width="8" height="3" fill="${a.hair}"/>`);
    parts.push(`<rect x="5" y="11" width="6" height="1" fill="${a.hair}"/>`);
  } else if (a.beard === 'longBeard') {
    parts.push(`<rect x="4" y="8" width="8" height="4" fill="${a.hair}"/>`);
    parts.push(`<rect x="5" y="12" width="6" height="2" fill="${a.hair}"/>`);
    parts.push(`<rect x="6" y="14" width="4" height="1" fill="${a.hair}"/>`);
  } else if (a.beard === 'mossBeard') {
    parts.push(`<rect x="4" y="8" width="8" height="3" fill="#4d5d33"/>`);
    parts.push(`<rect x="6" y="10" width="2" height="2" fill="#84cc16"/>`);
  } else if (a.beard === 'wildBeard') {
    parts.push(`<rect x="3" y="8" width="10" height="3" fill="${a.hair}"/>`);
    parts.push(`<rect x="4" y="11" width="8" height="1" fill="${a.hair}"/>`);
  } else if (a.beard === 'mustache') {
    parts.push(`<rect x="5" y="8" width="6" height="1" fill="${a.hair}"/>`);
    parts.push(`<rect x="4" y="9" width="2" height="1" fill="${a.hair}"/>`);
    parts.push(`<rect x="10" y="9" width="2" height="1" fill="${a.hair}"/>`);
  } else if (a.beard === 'mask') {
    parts.push(`<rect x="4" y="8" width="8" height="3" fill="#e2e8f0"/>`);
    parts.push(`<rect x="6" y="9" width="4" height="2" fill="#94a3b8"/>`);
    parts.push(`<rect x="7" y="10" width="2" height="2" fill="#cbd5e1"/>`);
  }

  // Accent details
  if (a.accentItem === 'goggles') {
    parts.push(`<rect x="4" y="5" width="8" height="1" fill="#1e293b"/>`);
    parts.push(`<rect x="4" y="6" width="3" height="2" fill="${a.glow}" opacity="0.55"/>`);
    parts.push(`<rect x="9" y="6" width="3" height="2" fill="${a.glow}" opacity="0.55"/>`);
  } else if (a.accentItem === 'eyepatch') {
    parts.push(`<rect x="4" y="5" width="8" height="1" fill="#0f172a"/>`);
    parts.push(`<rect x="9" y="6" width="3" height="2" fill="#0f172a"/>`);
  } else if (a.accentItem === 'monocle') {
    parts.push(`<rect x="9" y="5" width="3" height="3" fill="none" stroke="#fde047" stroke-width="1"/>`);
  } else if (a.accentItem === 'feather') {
    parts.push(`<rect x="12" y="1" width="2" height="3" fill="#86efac"/>`);
    parts.push(`<rect x="13" y="0" width="1" height="2" fill="#ffffff"/>`);
  } else if (a.accentItem === 'scar') {
    parts.push(`<rect x="5" y="5" width="1" height="4" fill="#ef4444" opacity="0.8"/>`);
  } else if (a.accentItem === 'halo') {
    parts.push(`<rect x="5" y="0" width="6" height="1" fill="#fef08a"/>`);
  } else if (a.accentItem === 'frost') {
    parts.push(`<rect x="1" y="7" width="1" height="1" fill="#e0f2fe"/>`);
    parts.push(`<rect x="14" y="9" width="1" height="1" fill="#7dd3fc"/>`);
  }

  return `<svg viewBox="0 0 16 16" width="100%" height="100%" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
}

export function renderCommanderEmblemSvg(commander) {
  const { color, accent, darkColor } = commander;
  const { shape, motif } = commander.emblem;
  const parts = [];

  // Outer heraldic badge silhouette
  if (shape === 'round') {
    parts.push(`<rect x="4" y="1" width="8" height="14" fill="${darkColor}"/>`);
    parts.push(`<rect x="2" y="3" width="12" height="10" fill="${darkColor}"/>`);
    parts.push(`<rect x="1" y="4" width="14" height="8" fill="${darkColor}"/>`);
    parts.push(`<rect x="4" y="2" width="8" height="12" fill="${color}"/>`);
    parts.push(`<rect x="2" y="4" width="12" height="8" fill="${color}"/>`);
    parts.push(`<rect x="4" y="2" width="8" height="1" fill="${accent}"/>`);
  } else if (shape === 'diamond') {
    parts.push(`<rect x="7" y="1" width="2" height="14" fill="${darkColor}"/>`);
    parts.push(`<rect x="5" y="3" width="6" height="10" fill="${darkColor}"/>`);
    parts.push(`<rect x="3" y="5" width="10" height="6" fill="${darkColor}"/>`);
    parts.push(`<rect x="1" y="7" width="14" height="2" fill="${darkColor}"/>`);
    parts.push(`<rect x="7" y="2" width="2" height="12" fill="${color}"/>`);
    parts.push(`<rect x="5" y="4" width="6" height="8" fill="${color}"/>`);
    parts.push(`<rect x="3" y="6" width="10" height="4" fill="${color}"/>`);
    parts.push(`<rect x="7" y="2" width="2" height="1" fill="${accent}"/>`);
  } else if (shape === 'square') {
    parts.push(`<rect x="2" y="2" width="12" height="12" fill="${darkColor}"/>`);
    parts.push(`<rect x="3" y="3" width="10" height="10" fill="${color}"/>`);
    parts.push(`<rect x="3" y="3" width="10" height="1" fill="${accent}"/>`);
    parts.push(`<rect x="3" y="12" width="10" height="1" fill="${darkColor}"/>`);
  } else {
    // kite shield
    parts.push(`<rect x="2" y="1" width="12" height="9" fill="${darkColor}"/>`);
    parts.push(`<rect x="3" y="10" width="10" height="2" fill="${darkColor}"/>`);
    parts.push(`<rect x="5" y="12" width="6" height="2" fill="${darkColor}"/>`);
    parts.push(`<rect x="7" y="14" width="2" height="1" fill="${darkColor}"/>`);
    parts.push(`<rect x="3" y="2" width="10" height="7" fill="${color}"/>`);
    parts.push(`<rect x="4" y="9" width="8" height="2" fill="${color}"/>`);
    parts.push(`<rect x="6" y="11" width="4" height="2" fill="${color}"/>`);
    parts.push(`<rect x="3" y="2" width="10" height="1" fill="${accent}"/>`);
  }

  // Unique inner motif
  switch (motif) {
    case 'anvil':
      parts.push(`<rect x="4" y="5" width="8" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="6" y="7" width="4" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="5" y="9" width="6" height="2" fill="#0f172a"/>`);
      break;
    case 'cross':
      parts.push(`<rect x="7" y="4" width="2" height="8" fill="#ffffff"/>`);
      parts.push(`<rect x="4" y="7" width="8" height="2" fill="#ffffff"/>`);
      break;
    case 'battlement':
      parts.push(`<rect x="4" y="5" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="5" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="10" y="5" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="4" y="7" width="8" height="4" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="9" width="2" height="2" fill="${darkColor}"/>`);
      break;
    case 'mountain':
      parts.push(`<rect x="7" y="5" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="6" y="7" width="4" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="4" y="9" width="8" height="2" fill="${accent}"/>`);
      break;
    case 'target':
      parts.push(`<rect x="5" y="5" width="6" height="6" fill="#0f172a"/>`);
      parts.push(`<rect x="6" y="6" width="4" height="4" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="7" width="2" height="2" fill="#ef4444"/>`);
      break;
    case 'flame':
      parts.push(`<rect x="7" y="4" width="2" height="2" fill="#fef08a"/>`);
      parts.push(`<rect x="6" y="6" width="4" height="3" fill="${accent}"/>`);
      parts.push(`<rect x="5" y="8" width="6" height="2" fill="#fef08a"/>`);
      parts.push(`<rect x="7" y="9" width="2" height="2" fill="#dc2626"/>`);
      break;
    case 'snowflake':
      parts.push(`<rect x="7" y="4" width="2" height="8" fill="#ffffff"/>`);
      parts.push(`<rect x="4" y="7" width="8" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="5" y="5" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="9" y="5" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="5" y="9" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="9" y="9" width="2" height="2" fill="${accent}"/>`);
      break;
    case 'flask':
      parts.push(`<rect x="7" y="4" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="6" y="6" width="4" height="1" fill="${accent}"/>`);
      parts.push(`<rect x="5" y="7" width="6" height="4" fill="#bbf7d0"/>`);
      parts.push(`<rect x="6" y="8" width="4" height="2" fill="#16a34a"/>`);
      break;
    case 'lance':
      parts.push(`<rect x="5" y="10" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="6" y="8" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="6" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="8" y="4" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="10" y="3" width="1" height="2" fill="#fef08a"/>`);
      break;
    case 'banner':
      parts.push(`<rect x="5" y="4" width="1" height="8" fill="#ffffff"/>`);
      parts.push(`<rect x="6" y="4" width="5" height="4" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="5" width="3" height="2" fill="${darkColor}"/>`);
      break;
    case 'bolt':
      parts.push(`<rect x="8" y="4" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="7" y="6" width="3" height="2" fill="#fef08a"/>`);
      parts.push(`<rect x="6" y="8" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="6" y="10" width="1" height="2" fill="#fef08a"/>`);
      break;
    case 'wolf':
      parts.push(`<rect x="5" y="5" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="9" y="5" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="5" y="7" width="6" height="3" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="9" width="2" height="2" fill="#0f172a"/>`);
      break;
    case 'coil':
      parts.push(`<rect x="7" y="4" width="2" height="8" fill="${accent}"/>`);
      parts.push(`<rect x="5" y="5" width="6" height="1" fill="#67e8f9"/>`);
      parts.push(`<rect x="5" y="7" width="6" height="1" fill="#67e8f9"/>`);
      parts.push(`<rect x="6" y="9" width="4" height="1" fill="#67e8f9"/>`);
      break;
    case 'dragonCrown':
      parts.push(`<rect x="4" y="8" width="8" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="4" y="6" width="2" height="2" fill="#fef08a"/>`);
      parts.push(`<rect x="7" y="5" width="2" height="3" fill="#fef08a"/>`);
      parts.push(`<rect x="10" y="6" width="2" height="2" fill="#fef08a"/>`);
      break;
    case 'wings':
      parts.push(`<rect x="4" y="5" width="3" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="9" y="5" width="3" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="5" y="7" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="9" y="7" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="6" width="2" height="4" fill="#fde047"/>`);
      break;
    case 'star':
      parts.push(`<rect x="7" y="4" width="2" height="8" fill="#fef08a"/>`);
      parts.push(`<rect x="4" y="7" width="8" height="2" fill="#fef08a"/>`);
      parts.push(`<rect x="6" y="6" width="4" height="4" fill="#ffffff"/>`);
      break;
    case 'club':
      parts.push(`<rect x="6" y="4" width="4" height="4" fill="${accent}"/>`);
      parts.push(`<rect x="7" y="8" width="2" height="4" fill="#451a03"/>`);
      parts.push(`<rect x="5" y="5" width="1" height="1" fill="#ffffff"/>`);
      parts.push(`<rect x="10" y="6" width="1" height="1" fill="#ffffff"/>`);
      break;
    case 'dice':
      parts.push(`<rect x="5" y="5" width="6" height="6" fill="#ffffff"/>`);
      parts.push(`<rect x="6" y="6" width="1" height="1" fill="#0f172a"/>`);
      parts.push(`<rect x="9" y="6" width="1" height="1" fill="#0f172a"/>`);
      parts.push(`<rect x="7" y="7" width="2" height="2" fill="#ef4444"/>`);
      parts.push(`<rect x="6" y="9" width="1" height="1" fill="#0f172a"/>`);
      parts.push(`<rect x="9" y="9" width="1" height="1" fill="#0f172a"/>`);
      break;
    case 'mask':
      parts.push(`<rect x="4" y="5" width="4" height="6" fill="#ffffff"/>`);
      parts.push(`<rect x="8" y="5" width="4" height="6" fill="#0f172a"/>`);
      parts.push(`<rect x="5" y="7" width="2" height="1" fill="#0ea5e9"/>`);
      parts.push(`<rect x="9" y="7" width="2" height="1" fill="#f43f5e"/>`);
      break;
    case 'axe':
      parts.push(`<rect x="7" y="4" width="2" height="8" fill="#fef2f2"/>`);
      parts.push(`<rect x="4" y="5" width="3" height="3" fill="${accent}"/>`);
      parts.push(`<rect x="9" y="5" width="3" height="3" fill="${accent}"/>`);
      break;
    case 'trollShield':
      parts.push(`<rect x="5" y="4" width="6" height="8" fill="${accent}"/>`);
      parts.push(`<rect x="6" y="5" width="4" height="3" fill="${darkColor}"/>`);
      parts.push(`<rect x="7" y="9" width="2" height="2" fill="${darkColor}"/>`);
      break;
    case 'bowLance':
      parts.push(`<rect x="4" y="10" width="2" height="2" fill="${accent}"/>`);
      parts.push(`<rect x="6" y="8" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="8" y="6" width="2" height="2" fill="#ffffff"/>`);
      parts.push(`<rect x="10" y="4" width="2" height="2" fill="#fef08a"/>`);
      parts.push(`<rect x="4" y="4" width="2" height="4" fill="${accent}"/>`);
      break;
    case 'shieldBow':
      parts.push(`<rect x="4" y="5" width="4" height="6" fill="${accent}"/>`);
      parts.push(`<rect x="9" y="5" width="2" height="6" fill="#ffffff"/>`);
      parts.push(`<rect x="8" y="7" width="4" height="2" fill="#fde047"/>`);
      break;
    case 'shieldStaff':
      parts.push(`<rect x="4" y="5" width="4" height="6" fill="${accent}"/>`);
      parts.push(`<rect x="10" y="4" width="2" height="8" fill="#dbeafe"/>`);
      parts.push(`<rect x="9" y="3" width="4" height="2" fill="#ffffff"/>`);
      break;
    default:
      parts.push(`<rect x="6" y="6" width="4" height="4" fill="${accent}"/>`);
  }

  return `<svg viewBox="0 0 16 16" width="100%" height="100%" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
}
