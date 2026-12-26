import { Role, Strategy } from './constants.js';

function svg(body) {
  return `<svg viewBox="0 0 16 16" width="100%" height="100%" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}

export function createIcon(svgMarkup, className = 'mc-icon') {
  const span = document.createElement('span');
  span.className = className;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svgMarkup || '';
  return span;
}

export const ROLE_ICONS = Object.freeze({
  [Role.Shield]: svg(
    '<rect x="3" y="2" width="10" height="8" fill="#1e293b"/>' +
    '<rect x="4" y="10" width="8" height="2" fill="#1e293b"/>' +
    '<rect x="5" y="12" width="6" height="1" fill="#1e293b"/>' +
    '<rect x="6" y="13" width="4" height="1" fill="#1e293b"/>' +
    '<rect x="7" y="14" width="2" height="1" fill="#1e293b"/>' +
    '<rect x="4" y="3" width="8" height="6" fill="#cbd5e1"/>' +
    '<rect x="5" y="9" width="6" height="2" fill="#94a3b8"/>' +
    '<rect x="6" y="11" width="4" height="1" fill="#94a3b8"/>' +
    '<rect x="7" y="12" width="2" height="1" fill="#64748b"/>' +
    '<rect x="4" y="3" width="3" height="5" fill="#f1f5f9"/>' +
    '<rect x="7" y="3" width="2" height="8" fill="#64748b"/>' +
    '<rect x="4" y="6" width="8" height="2" fill="#64748b"/>' +
    '<rect x="7" y="6" width="2" height="2" fill="#e2e8f0"/>',
  ),
  [Role.Cavalry]: svg(
    '<rect x="2" y="12" width="3" height="2" fill="#78350f"/>' +
    '<rect x="4" y="10" width="3" height="2" fill="#b45309"/>' +
    '<rect x="6" y="8" width="3" height="2" fill="#d97706"/>' +
    '<rect x="8" y="6" width="3" height="2" fill="#facc15"/>' +
    '<rect x="10" y="4" width="3" height="2" fill="#fef08a"/>' +
    '<rect x="12" y="2" width="2" height="2" fill="#ffffff"/>' +
    '<rect x="3" y="8" width="4" height="2" fill="#92400e"/>' +
    '<rect x="6" y="11" width="2" height="3" fill="#92400e"/>' +
    '<rect x="5" y="9" width="4" height="2" fill="#f59e0b"/>' +
    '<rect x="2" y="3" width="4" height="2" fill="#facc15"/>' +
    '<rect x="3" y="5" width="3" height="1" fill="#ca8a04"/>' +
    '<rect x="4" y="2" width="2" height="1" fill="#fef08a"/>',
  ),
  [Role.Bow]: svg(
    '<rect x="5" y="2" width="2" height="2" fill="#78350f"/>' +
    '<rect x="4" y="4" width="2" height="2" fill="#92400e"/>' +
    '<rect x="3" y="6" width="2" height="4" fill="#b45309"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#92400e"/>' +
    '<rect x="5" y="12" width="2" height="2" fill="#78350f"/>' +
    '<rect x="7" y="3" width="1" height="10" fill="#e5e7eb"/>' +
    '<rect x="5" y="7" width="8" height="2" fill="#a16207"/>' +
    '<rect x="12" y="6" width="2" height="4" fill="#94a3b8"/>' +
    '<rect x="14" y="7" width="1" height="2" fill="#e2e8f0"/>' +
    '<rect x="2" y="6" width="2" height="1" fill="#4ade80"/>' +
    '<rect x="2" y="9" width="2" height="1" fill="#4ade80"/>',
  ),
  [Role.Mage]: svg(
    '<rect x="3" y="12" width="2" height="2" fill="#581c87"/>' +
    '<rect x="5" y="10" width="2" height="2" fill="#6b21a8"/>' +
    '<rect x="7" y="8" width="2" height="2" fill="#581c87"/>' +
    '<rect x="9" y="6" width="2" height="2" fill="#7e22ce"/>' +
    '<rect x="10" y="2" width="4" height="4" fill="#9333ea"/>' +
    '<rect x="11" y="3" width="2" height="2" fill="#e879f9"/>' +
    '<rect x="9" y="3" width="1" height="2" fill="#c084fc"/>' +
    '<rect x="11" y="1" width="2" height="1" fill="#f5d0fe"/>' +
    '<rect x="14" y="3" width="1" height="2" fill="#c084fc"/>' +
    '<rect x="5" y="4" width="1" height="1" fill="#f472b6"/>' +
    '<rect x="12" y="9" width="1" height="1" fill="#d8b4fe"/>',
  ),
  [Role.Infantry]: svg(
    '<rect x="2" y="12" width="2" height="2" fill="#78350f"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#92400e"/>' +
    '<rect x="6" y="8" width="2" height="2" fill="#b45309"/>' +
    '<rect x="8" y="6" width="2" height="2" fill="#78350f"/>' +
    '<rect x="10" y="4" width="2" height="2" fill="#0284c7"/>' +
    '<rect x="11" y="2" width="3" height="3" fill="#38bdf8"/>' +
    '<rect x="13" y="1" width="2" height="2" fill="#e0f2fe"/>' +
    '<rect x="9" y="3" width="2" height="1" fill="#7dd3fc"/>' +
    '<rect x="4" y="11" width="1" height="1" fill="#facc15"/>',
  ),
  [Role.Priest]: svg(
    '<rect x="7" y="6" width="2" height="9" fill="#92400e"/>' +
    '<rect x="6" y="13" width="4" height="2" fill="#ca8a04"/>' +
    '<rect x="7" y="1" width="2" height="6" fill="#fde047"/>' +
    '<rect x="4" y="3" width="8" height="2" fill="#fde047"/>' +
    '<rect x="7" y="3" width="2" height="2" fill="#fef9c3"/>' +
    '<rect x="6" y="2" width="1" height="1" fill="#ffffff"/>' +
    '<rect x="9" y="2" width="1" height="1" fill="#ffffff"/>' +
    '<rect x="3" y="3" width="1" height="2" fill="#facc15"/>' +
    '<rect x="12" y="3" width="1" height="2" fill="#facc15"/>',
  ),
  [Role.DragonRider]: svg(
    '<rect x="2" y="5" width="3" height="2" fill="#86198f"/>' +
    '<rect x="3" y="7" width="4" height="2" fill="#a21caf"/>' +
    '<rect x="5" y="9" width="6" height="3" fill="#c026d3"/>' +
    '<rect x="7" y="6" width="5" height="3" fill="#d946ef"/>' +
    '<rect x="10" y="4" width="4" height="3" fill="#e879f9"/>' +
    '<rect x="12" y="5" width="2" height="1" fill="#fef08a"/>' +
    '<rect x="11" y="2" width="1" height="2" fill="#f5d0fe"/>' +
    '<rect x="13" y="2" width="1" height="2" fill="#f5d0fe"/>' +
    '<rect x="4" y="12" width="2" height="2" fill="#701a75"/>' +
    '<rect x="10" y="12" width="2" height="2" fill="#701a75"/>' +
    '<rect x="1" y="4" width="2" height="2" fill="#f0abfc"/>',
  ),
});

export const STRATEGY_ICONS = Object.freeze({
  [Strategy.StrongBow]: svg(
    '<rect x="2" y="6" width="3" height="4" fill="#92400e"/>' +
    '<rect x="4" y="4" width="3" height="2" fill="#b45309"/>' +
    '<rect x="4" y="10" width="3" height="2" fill="#b45309"/>' +
    '<rect x="6" y="2" width="2" height="3" fill="#94a3b8"/>' +
    '<rect x="6" y="11" width="2" height="3" fill="#94a3b8"/>' +
    '<rect x="8" y="3" width="1" height="10" fill="#fef08a"/>' +
    '<rect x="4" y="7" width="9" height="2" fill="#cbd5e1"/>' +
    '<rect x="12" y="6" width="2" height="4" fill="#f8fafc"/>' +
    '<rect x="14" y="7" width="1" height="2" fill="#38bdf8"/>',
  ),
  [Strategy.FireArrow]: svg(
    '<rect x="2" y="12" width="2" height="2" fill="#dc2626"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#92400e"/>' +
    '<rect x="6" y="8" width="2" height="2" fill="#b45309"/>' +
    '<rect x="8" y="6" width="2" height="2" fill="#d97706"/>' +
    '<rect x="9" y="2" width="5" height="5" fill="#ea580c"/>' +
    '<rect x="10" y="3" width="3" height="3" fill="#facc15"/>' +
    '<rect x="11" y="4" width="2" height="2" fill="#fef9c3"/>' +
    '<rect x="12" y="1" width="2" height="2" fill="#ef4444"/>' +
    '<rect x="8" y="3" width="2" height="2" fill="#f97316"/>' +
    '<rect x="13" y="5" width="2" height="2" fill="#ef4444"/>',
  ),
  [Strategy.IronWall]: svg(
    '<rect x="2" y="2" width="12" height="12" fill="#1e293b"/>' +
    '<rect x="3" y="3" width="10" height="10" fill="#64748b"/>' +
    '<rect x="3" y="3" width="4" height="3" fill="#cbd5e1"/>' +
    '<rect x="8" y="3" width="5" height="3" fill="#94a3b8"/>' +
    '<rect x="3" y="7" width="6" height="3" fill="#94a3b8"/>' +
    '<rect x="10" y="7" width="3" height="3" fill="#cbd5e1"/>' +
    '<rect x="3" y="11" width="4" height="2" fill="#94a3b8"/>' +
    '<rect x="8" y="11" width="5" height="2" fill="#475569"/>',
  ),
  [Strategy.IronCavalry]: svg(
    '<rect x="1" y="6" width="3" height="1" fill="#fef08a"/>' +
    '<rect x="2" y="9" width="3" height="1" fill="#facc15"/>' +
    '<rect x="1" y="11" width="2" height="1" fill="#fbbf24"/>' +
    '<rect x="4" y="11" width="3" height="2" fill="#92400e"/>' +
    '<rect x="6" y="9" width="3" height="2" fill="#d97706"/>' +
    '<rect x="8" y="7" width="3" height="2" fill="#facc15"/>' +
    '<rect x="10" y="5" width="3" height="2" fill="#fef08a"/>' +
    '<rect x="12" y="3" width="2" height="2" fill="#ffffff"/>' +
    '<rect x="5" y="6" width="3" height="2" fill="#fbbf24"/>' +
    '<rect x="8" y="10" width="2" height="2" fill="#ca8a04"/>',
  ),
  [Strategy.HolyHeal]: svg(
    '<rect x="6" y="2" width="4" height="12" fill="#15803d"/>' +
    '<rect x="2" y="6" width="12" height="4" fill="#15803d"/>' +
    '<rect x="7" y="3" width="2" height="10" fill="#4ade80"/>' +
    '<rect x="3" y="7" width="10" height="2" fill="#4ade80"/>' +
    '<rect x="7" y="6" width="2" height="4" fill="#dcfce7"/>' +
    '<rect x="6" y="7" width="4" height="2" fill="#dcfce7"/>' +
    '<rect x="3" y="3" width="1" height="1" fill="#fef08a"/>' +
    '<rect x="12" y="3" width="1" height="1" fill="#fef08a"/>' +
    '<rect x="12" y="12" width="1" height="1" fill="#fef08a"/>',
  ),
  [Strategy.MagicShield]: svg(
    '<rect x="6" y="2" width="4" height="1" fill="#0891b2"/>' +
    '<rect x="4" y="3" width="8" height="2" fill="#06b6d4"/>' +
    '<rect x="2" y="5" width="12" height="6" fill="#0e7490"/>' +
    '<rect x="4" y="11" width="8" height="2" fill="#06b6d4"/>' +
    '<rect x="6" y="13" width="4" height="1" fill="#0891b2"/>' +
    '<rect x="5" y="4" width="6" height="8" fill="#22d3ee"/>' +
    '<rect x="4" y="6" width="8" height="4" fill="#67e8f9"/>' +
    '<rect x="6" y="5" width="2" height="3" fill="#ecfeff"/>' +
    '<rect x="7" y="7" width="2" height="2" fill="#a5f3fc"/>',
  ),
  [Strategy.DragonRage]: svg(
    '<rect x="5" y="2" width="6" height="2" fill="#9333ea"/>' +
    '<rect x="3" y="4" width="10" height="8" fill="#c026d3"/>' +
    '<rect x="5" y="12" width="6" height="2" fill="#7e22ce"/>' +
    '<rect x="4" y="5" width="8" height="6" fill="#f97316"/>' +
    '<rect x="5" y="6" width="6" height="4" fill="#facc15"/>' +
    '<rect x="6" y="7" width="3" height="2" fill="#fef9c3"/>' +
    '<rect x="2" y="6" width="2" height="2" fill="#ea580c"/>' +
    '<rect x="12" y="5" width="2" height="2" fill="#a855f7"/>' +
    '<rect x="7" y="1" width="2" height="2" fill="#ef4444"/>',
  ),
  [Strategy.AirControl]: svg(
    '<rect x="1" y="4" width="4" height="2" fill="#06b6d4"/>' +
    '<rect x="2" y="6" width="5" height="2" fill="#22d3ee"/>' +
    '<rect x="4" y="8" width="3" height="2" fill="#67e8f9"/>' +
    '<rect x="11" y="4" width="4" height="2" fill="#a855f7"/>' +
    '<rect x="9" y="6" width="5" height="2" fill="#c084fc"/>' +
    '<rect x="9" y="8" width="3" height="2" fill="#e879f9"/>' +
    '<rect x="7" y="5" width="2" height="7" fill="#e2e8f0"/>' +
    '<rect x="7" y="3" width="2" height="2" fill="#fef08a"/>' +
    '<rect x="6" y="11" width="4" height="2" fill="#94a3b8"/>',
  ),
  [Strategy.Recruit]: svg(
    '<rect x="3" y="3" width="2" height="11" fill="#78350f"/>' +
    '<rect x="5" y="3" width="8" height="6" fill="#eab308"/>' +
    '<rect x="6" y="4" width="6" height="4" fill="#fef08a"/>' +
    '<rect x="8" y="4" width="2" height="4" fill="#ef4444"/>' +
    '<rect x="6" y="5" width="6" height="2" fill="#ef4444"/>' +
    '<rect x="5" y="9" width="2" height="1" fill="#ca8a04"/>' +
    '<rect x="11" y="9" width="2" height="1" fill="#ca8a04"/>' +
    '<rect x="3" y="2" width="2" height="1" fill="#facc15"/>',
  ),
  [Strategy.Fortify]: svg(
    '<rect x="2" y="3" width="2" height="2" fill="#cbd5e1"/>' +
    '<rect x="6" y="3" width="4" height="2" fill="#cbd5e1"/>' +
    '<rect x="12" y="3" width="2" height="2" fill="#cbd5e1"/>' +
    '<rect x="2" y="5" width="12" height="9" fill="#64748b"/>' +
    '<rect x="3" y="6" width="10" height="7" fill="#94a3b8"/>' +
    '<rect x="6" y="9" width="4" height="5" fill="#1e293b"/>' +
    '<rect x="7" y="10" width="2" height="4" fill="#334155"/>' +
    '<rect x="4" y="7" width="2" height="2" fill="#e2e8f0"/>' +
    '<rect x="10" y="7" width="2" height="2" fill="#e2e8f0"/>',
  ),
  [Strategy.Recover]: svg(
    '<rect x="3" y="4" width="4" height="3" fill="#ef4444"/>' +
    '<rect x="9" y="4" width="4" height="3" fill="#ef4444"/>' +
    '<rect x="2" y="6" width="12" height="3" fill="#dc2626"/>' +
    '<rect x="3" y="9" width="10" height="2" fill="#dc2626"/>' +
    '<rect x="5" y="11" width="6" height="2" fill="#b91c1c"/>' +
    '<rect x="7" y="13" width="2" height="1" fill="#991b1b"/>' +
    '<rect x="4" y="5" width="2" height="2" fill="#fca5a5"/>' +
    '<rect x="11" y="10" width="2" height="4" fill="#4ade80"/>' +
    '<rect x="10" y="11" width="4" height="2" fill="#4ade80"/>',
  ),
  [Strategy.AllAttack]: svg(
    '<rect x="2" y="2" width="2" height="2" fill="#38bdf8"/>' +
    '<rect x="4" y="4" width="2" height="2" fill="#7dd3fc"/>' +
    '<rect x="6" y="6" width="2" height="2" fill="#e0f2fe"/>' +
    '<rect x="8" y="8" width="2" height="2" fill="#7dd3fc"/>' +
    '<rect x="10" y="10" width="2" height="2" fill="#78350f"/>' +
    '<rect x="12" y="12" width="2" height="2" fill="#92400e"/>' +
    '<rect x="12" y="2" width="2" height="2" fill="#facc15"/>' +
    '<rect x="10" y="4" width="2" height="2" fill="#fef08a"/>' +
    '<rect x="8" y="6" width="2" height="2" fill="#fef9c3"/>' +
    '<rect x="6" y="8" width="2" height="2" fill="#facc15"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#78350f"/>' +
    '<rect x="2" y="12" width="2" height="2" fill="#92400e"/>',
  ),
  [Strategy.Hurricane]: svg(
    '<rect x="2" y="3" width="12" height="2" fill="#22d3ee"/>' +
    '<rect x="4" y="4" width="8" height="1" fill="#cffafe"/>' +
    '<rect x="3" y="6" width="9" height="2" fill="#06b6d4"/>' +
    '<rect x="5" y="7" width="5" height="1" fill="#a5f3fc"/>' +
    '<rect x="5" y="9" width="7" height="2" fill="#0891b2"/>' +
    '<rect x="6" y="11" width="4" height="2" fill="#0e7490"/>' +
    '<rect x="7" y="13" width="2" height="1" fill="#67e8f9"/>',
  ),
  [Strategy.ArrowRain]: svg(
    '<rect x="3" y="2" width="2" height="2" fill="#4ade80"/>' +
    '<rect x="4" y="4" width="2" height="2" fill="#a16207"/>' +
    '<rect x="5" y="6" width="2" height="2" fill="#cbd5e1"/>' +
    '<rect x="8" y="2" width="2" height="2" fill="#4ade80"/>' +
    '<rect x="9" y="4" width="2" height="2" fill="#a16207"/>' +
    '<rect x="10" y="6" width="2" height="2" fill="#cbd5e1"/>' +
    '<rect x="5" y="8" width="2" height="2" fill="#4ade80"/>' +
    '<rect x="6" y="10" width="2" height="2" fill="#a16207"/>' +
    '<rect x="7" y="12" width="2" height="2" fill="#e2e8f0"/>',
  ),
  [Strategy.Thunder]: svg(
    '<rect x="7" y="1" width="5" height="3" fill="#facc15"/>' +
    '<rect x="5" y="4" width="6" height="3" fill="#fef08a"/>' +
    '<rect x="4" y="7" width="8" height="2" fill="#ffffff"/>' +
    '<rect x="6" y="9" width="5" height="3" fill="#fef08a"/>' +
    '<rect x="5" y="12" width="4" height="2" fill="#facc15"/>' +
    '<rect x="4" y="14" width="2" height="1" fill="#eab308"/>',
  ),
  [Strategy.IceArrow]: svg(
    '<rect x="2" y="12" width="2" height="2" fill="#0ea5e9"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#7dd3fc"/>' +
    '<rect x="6" y="8" width="2" height="2" fill="#bae6fd"/>' +
    '<rect x="8" y="6" width="2" height="2" fill="#38bdf8"/>' +
    '<rect x="9" y="2" width="5" height="5" fill="#0284c7"/>' +
    '<rect x="10" y="3" width="3" height="3" fill="#7dd3fc"/>' +
    '<rect x="11" y="4" width="2" height="2" fill="#f0f9ff"/>' +
    '<rect x="12" y="1" width="2" height="2" fill="#bae6fd"/>' +
    '<rect x="8" y="3" width="2" height="2" fill="#38bdf8"/>',
  ),
  [Strategy.PoisonArrow]: svg(
    '<rect x="2" y="12" width="2" height="2" fill="#15803d"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#7e22ce"/>' +
    '<rect x="6" y="8" width="2" height="2" fill="#86efac"/>' +
    '<rect x="8" y="6" width="2" height="2" fill="#22c55e"/>' +
    '<rect x="9" y="2" width="5" height="5" fill="#16a34a"/>' +
    '<rect x="10" y="3" width="3" height="3" fill="#84cc16"/>' +
    '<rect x="11" y="4" width="2" height="2" fill="#ecfccb"/>' +
    '<rect x="12" y="1" width="2" height="2" fill="#4ade80"/>' +
    '<rect x="8" y="3" width="2" height="2" fill="#a3e635"/>',
  ),
  [Strategy.SummonTroll]: svg(
    '<rect x="2" y="3" width="12" height="10" fill="#3f6212"/>' +
    '<rect x="3" y="4" width="10" height="8" fill="#4d7c0f"/>' +
    '<rect x="2" y="3" width="12" height="3" fill="#1a2e05"/>' +
    '<rect x="4" y="6" width="3" height="2" fill="#f97316"/>' +
    '<rect x="9" y="6" width="3" height="2" fill="#f97316"/>' +
    '<rect x="5" y="6" width="1" height="1" fill="#fef08a"/>' +
    '<rect x="10" y="6" width="1" height="1" fill="#fef08a"/>' +
    '<rect x="6" y="8" width="4" height="2" fill="#365314"/>' +
    '<rect x="4" y="10" width="8" height="2" fill="#1c1917"/>' +
    '<rect x="4" y="9" width="2" height="3" fill="#f8fafc"/>' +
    '<rect x="10" y="9" width="2" height="3" fill="#f8fafc"/>',
  ),
  [Strategy.Repair]: svg(
    '<rect x="9" y="2" width="6" height="3" fill="#94a3b8"/>' +
    '<rect x="10" y="4" width="4" height="2" fill="#cbd5e1"/>' +
    '<rect x="8" y="5" width="3" height="3" fill="#92400e"/>' +
    '<rect x="7" y="7" width="3" height="3" fill="#b45309"/>' +
    '<rect x="6" y="9" width="3" height="3" fill="#92400e"/>' +
    '<rect x="3" y="11" width="4" height="4" fill="#64748b"/>' +
    '<rect x="3" y="11" width="4" height="1" fill="#e2e8f0"/>' +
    '<rect x="8" y="12" width="6" height="3" fill="#475569"/>' +
    '<rect x="9" y="13" width="2" height="1" fill="#facc15"/>',
  ),
  [Strategy.RainDance]: svg(
    '<rect x="2" y="1" width="12" height="5" fill="#64748b"/>' +
    '<rect x="3" y="2" width="10" height="3" fill="#94a3b8"/>' +
    '<rect x="4" y="7" width="1" height="3" fill="#38bdf8"/>' +
    '<rect x="3" y="10" width="1" height="3" fill="#7dd3fc"/>' +
    '<rect x="8" y="7" width="1" height="3" fill="#38bdf8"/>' +
    '<rect x="7" y="10" width="1" height="3" fill="#7dd3fc"/>' +
    '<rect x="12" y="7" width="1" height="3" fill="#38bdf8"/>' +
    '<rect x="11" y="10" width="1" height="3" fill="#7dd3fc"/>',
  ),
  [Strategy.Ambush]: svg(
    '<rect x="3" y="2" width="7" height="7" fill="#1c1917"/>' +
    '<rect x="4" y="3" width="5" height="3" fill="#fde68a"/>' +
    '<rect x="5" y="4" width="1" height="1" fill="#1c1917"/>' +
    '<rect x="7" y="4" width="1" height="1" fill="#1c1917"/>' +
    '<rect x="4" y="7" width="5" height="1" fill="#78350f"/>' +
    '<rect x="9" y="9" width="4" height="4" fill="#065f46"/>' +
    '<rect x="3" y="9" width="4" height="4" fill="#059669"/>' +
    '<rect x="3" y="9" width="4" height="1" fill="#34d399"/>' +
    '<rect x="10" y="9" width="2" height="1" fill="#10b981"/>',
  ),
  [Strategy.Stakes]: svg(
    '<rect x="2" y="11" width="12" height="2" fill="#78350f"/>' +
    '<rect x="3" y="4" width="2" height="8" fill="#a16207"/>' +
    '<rect x="3" y="4" width="1" height="8" fill="#ca8a04"/>' +
    '<rect x="7" y="6" width="2" height="6" fill="#a16207"/>' +
    '<rect x="7" y="6" width="1" height="6" fill="#ca8a04"/>' +
    '<rect x="11" y="4" width="2" height="8" fill="#a16207"/>' +
    '<rect x="11" y="4" width="1" height="8" fill="#ca8a04"/>' +
    '<rect x="2" y="3" width="2" height="1" fill="#fef3c7"/>' +
    '<rect x="6" y="5" width="2" height="1" fill="#fef3c7"/>' +
    '<rect x="10" y="3" width="2" height="1" fill="#fef3c7"/>',
  ),
  [Strategy.DragonHarpoon]: svg(
    '<rect x="2" y="12" width="12" height="2" fill="#7f1d1d"/>' +
    '<rect x="3" y="13" width="12" height="2" fill="#1c1917"/>' +
    '<rect x="7" y="3" width="2" height="10" fill="#94a3b8"/>' +
    '<rect x="7" y="3" width="1" height="10" fill="#e2e8f0"/>' +
    '<rect x="6" y="1" width="4" height="3" fill="#ef4444"/>' +
    '<rect x="7" y="0" width="2" height="1" fill="#f87171"/>' +
    '<rect x="5" y="10" width="2" height="2" fill="#64748b"/>' +
    '<rect x="9" y="10" width="2" height="2" fill="#64748b"/>' +
    '<rect x="4" y="2" width="2" height="2" fill="#f97316"/>' +
    '<rect x="10" y="2" width="2" height="2" fill="#f97316"/>',
  ),
  [Strategy.EarthShift]: svg(
    '<rect x="1" y="3" width="6" height="4" fill="#a16207"/>' +
    '<rect x="1" y="3" width="6" height="1" fill="#ca8a04"/>' +
    '<rect x="9" y="3" width="6" height="4" fill="#a16207"/>' +
    '<rect x="9" y="3" width="6" height="1" fill="#ca8a04"/>' +
    '<rect x="7" y="7" width="2" height="2" fill="#1c1917"/>' +
    '<rect x="5" y="9" width="6" height="2" fill="#44403c"/>' +
    '<rect x="1" y="7" width="4" height="3" fill="#78350f"/>' +
    '<rect x="11" y="7" width="4" height="3" fill="#78350f"/>' +
    '<rect x="3" y="11" width="10" height="3" fill="#292524"/>' +
    '<rect x="6" y="1" width="1" height="2" fill="#fef3c7"/>' +
    '<rect x="9" y="1" width="1" height="2" fill="#fef3c7"/>',
  ),
  [Strategy.SkyPunish]: svg(
    '<rect x="9" y="1" width="3" height="3" fill="#fde047"/>' +
    '<rect x="6" y="4" width="4" height="4" fill="#f97316"/>' +
    '<rect x="7" y="5" width="2" height="2" fill="#fef08a"/>' +
    '<rect x="4" y="7" width="3" height="3" fill="#78350f"/>' +
    '<rect x="2" y="9" width="2" height="2" fill="#ea580c"/>' +
    '<rect x="1" y="11" width="2" height="1" fill="#fdba74"/>' +
    '<rect x="8" y="9" width="6" height="2" fill="#ef4444"/>' +
    '<rect x="3" y="13" width="10" height="2" fill="#ea580c"/>' +
    '<rect x="5" y="12" width="2" height="1" fill="#fde047"/>' +
    '<rect x="10" y="12" width="2" height="1" fill="#fde047"/>',
  ),
  [Strategy.FireWall]: svg(
    '<rect x="2" y="13" width="12" height="2" fill="#1c1917"/>' +
    '<rect x="3" y="6" width="2" height="7" fill="#ea580c"/>' +
    '<rect x="6" y="4" width="2" height="9" fill="#f97316"/>' +
    '<rect x="9" y="5" width="2" height="8" fill="#ea580c"/>' +
    '<rect x="12" y="7" width="2" height="6" fill="#c2410c"/>' +
    '<rect x="3" y="6" width="1" height="3" fill="#fdba74"/>' +
    '<rect x="6" y="4" width="1" height="4" fill="#fed7aa"/>' +
    '<rect x="9" y="5" width="1" height="3" fill="#fdba74"/>' +
    '<rect x="12" y="7" width="1" height="2" fill="#fdba74"/>',
  ),
});

export const UI_ICONS = Object.freeze({
  tornado: svg(
    '<path fill="#97aaba" d="M1 2h14v3H11v3H9v3H7v2H5v-3h1V7H4V5H1z"/>' +
    '<path fill="#e5edf4" d="M2 2h11v1H2zm3 4h6v1H5zm2 3h3v1H7z"/>' +
    '<path fill="#c39162" d="M2 12h2v1H2zm7 1h3v1H9zm-5 1h4v1H4z"/>',
  ),
  castleBlue: svg(
    '<rect x="2" y="3" width="2" height="2" fill="#7cc4ff"/>' +
    '<rect x="6" y="3" width="4" height="2" fill="#7cc4ff"/>' +
    '<rect x="12" y="3" width="2" height="2" fill="#7cc4ff"/>' +
    '<rect x="2" y="5" width="12" height="9" fill="#1d4ed8"/>' +
    '<rect x="3" y="6" width="10" height="7" fill="#3b9eff"/>' +
    '<rect x="6" y="9" width="4" height="5" fill="#172554"/>' +
    '<rect x="4" y="7" width="2" height="2" fill="#bae6fd"/>' +
    '<rect x="10" y="7" width="2" height="2" fill="#bae6fd"/>',
  ),
  castleRed: svg(
    '<rect x="2" y="3" width="2" height="2" fill="#ff9e9e"/>' +
    '<rect x="6" y="3" width="4" height="2" fill="#ff9e9e"/>' +
    '<rect x="12" y="3" width="2" height="2" fill="#ff9e9e"/>' +
    '<rect x="2" y="5" width="12" height="9" fill="#991b1b"/>' +
    '<rect x="3" y="6" width="10" height="7" fill="#ff5555"/>' +
    '<rect x="6" y="9" width="4" height="5" fill="#450a0a"/>' +
    '<rect x="4" y="7" width="2" height="2" fill="#fecaca"/>' +
    '<rect x="10" y="7" width="2" height="2" fill="#fecaca"/>',
  ),
  strategy: svg(
    '<rect x="3" y="2" width="10" height="12" fill="#78350f"/>' +
    '<rect x="4" y="3" width="8" height="10" fill="#fef3c7"/>' +
    '<rect x="5" y="5" width="6" height="1" fill="#92400e"/>' +
    '<rect x="5" y="7" width="6" height="1" fill="#b45309"/>' +
    '<rect x="5" y="9" width="4" height="1" fill="#b45309"/>' +
    '<rect x="10" y="10" width="2" height="2" fill="#eab308"/>',
  ),
  pause: svg(
    '<rect x="3" y="2" width="4" height="12" fill="#e2e8f0"/>' +
    '<rect x="9" y="2" width="4" height="12" fill="#e2e8f0"/>' +
    '<rect x="4" y="3" width="2" height="10" fill="#ffffff"/>' +
    '<rect x="10" y="3" width="2" height="10" fill="#ffffff"/>',
  ),
  victory: svg(
    '<rect x="2" y="4" width="2" height="6" fill="#eab308"/>' +
    '<rect x="7" y="2" width="2" height="8" fill="#fef08a"/>' +
    '<rect x="12" y="4" width="2" height="6" fill="#eab308"/>' +
    '<rect x="2" y="8" width="12" height="5" fill="#facc15"/>' +
    '<rect x="3" y="9" width="10" height="3" fill="#ca8a04"/>' +
    '<rect x="4" y="10" width="2" height="1" fill="#38bdf8"/>' +
    '<rect x="7" y="10" width="2" height="1" fill="#ef4444"/>' +
    '<rect x="10" y="10" width="2" height="1" fill="#4ade80"/>',
  ),
  defeat: svg(
    '<rect x="3" y="2" width="10" height="8" fill="#e2e8f0"/>' +
    '<rect x="5" y="10" width="6" height="3" fill="#cbd5e1"/>' +
    '<rect x="4" y="5" width="3" height="3" fill="#0f172a"/>' +
    '<rect x="9" y="5" width="3" height="3" fill="#0f172a"/>' +
    '<rect x="7" y="8" width="2" height="2" fill="#334155"/>' +
    '<rect x="6" y="11" width="1" height="2" fill="#0f172a"/>' +
    '<rect x="9" y="11" width="1" height="2" fill="#0f172a"/>',
  ),
  draw: svg(
    '<rect x="2" y="2" width="2" height="2" fill="#cbd5e1"/>' +
    '<rect x="4" y="4" width="2" height="2" fill="#e2e8f0"/>' +
    '<rect x="6" y="6" width="2" height="2" fill="#94a3b8"/>' +
    '<rect x="8" y="8" width="2" height="2" fill="#e2e8f0"/>' +
    '<rect x="10" y="10" width="2" height="2" fill="#78350f"/>' +
    '<rect x="12" y="2" width="2" height="2" fill="#cbd5e1"/>' +
    '<rect x="10" y="4" width="2" height="2" fill="#e2e8f0"/>' +
    '<rect x="8" y="6" width="2" height="2" fill="#94a3b8"/>' +
    '<rect x="6" y="8" width="2" height="2" fill="#e2e8f0"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#78350f"/>',
  ),
  round: svg(
    '<rect x="3" y="2" width="2" height="12" fill="#94a3b8"/>' +
    '<rect x="5" y="2" width="8" height="6" fill="#3b82f6"/>' +
    '<rect x="6" y="3" width="6" height="4" fill="#60a5fa"/>' +
    '<rect x="7" y="4" width="4" height="2" fill="#dbeafe"/>',
  ),
  score: svg(
    '<rect x="6" y="2" width="4" height="2" fill="#4ade80"/>' +
    '<rect x="4" y="4" width="8" height="8" fill="#16a34a"/>' +
    '<rect x="5" y="5" width="6" height="6" fill="#4ade80"/>' +
    '<rect x="6" y="6" width="2" height="2" fill="#dcfce7"/>' +
    '<rect x="6" y="12" width="4" height="2" fill="#15803d"/>',
  ),
  best: svg(
    '<rect x="4" y="2" width="8" height="6" fill="#facc15"/>' +
    '<rect x="5" y="3" width="6" height="4" fill="#fef08a"/>' +
    '<rect x="2" y="3" width="2" height="3" fill="#ca8a04"/>' +
    '<rect x="12" y="3" width="2" height="3" fill="#ca8a04"/>' +
    '<rect x="7" y="8" width="2" height="4" fill="#eab308"/>' +
    '<rect x="4" y="12" width="8" height="2" fill="#a16207"/>',
  ),
  minimize: svg(
    '<rect x="2" y="9" width="12" height="4" fill="#1e293b"/>' +
    '<rect x="3" y="10" width="10" height="2" fill="#e2e8f0"/>' +
    '<rect x="3" y="10" width="10" height="1" fill="#ffffff"/>',
  ),
  restore: svg(
    '<rect x="2" y="3" width="12" height="10" fill="#1e293b"/>' +
    '<rect x="3" y="4" width="10" height="8" fill="#cbd5e1"/>' +
    '<rect x="4" y="6" width="8" height="5" fill="#1e293b"/>' +
    '<rect x="4" y="4" width="8" height="1" fill="#ffffff"/>' +
    '<rect x="7" y="7" width="2" height="1" fill="#e2e8f0"/>' +
    '<rect x="6" y="8" width="4" height="1" fill="#e2e8f0"/>' +
    '<rect x="7" y="9" width="2" height="1" fill="#94a3b8"/>',
  ),
});

