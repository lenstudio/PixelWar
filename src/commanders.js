import { MARTIAL_COMMANDERS } from './commanders/roster-martial.js';
import { ARCANE_COMMANDERS } from './commanders/roster-arcane.js';
export { renderCommanderAvatarSvg, renderCommanderEmblemSvg } from './commanders/svg.js';

export const COMMANDER_FACTIONS = Object.freeze([
  Object.freeze({
    id: 'fortress',
    name: '铁壁固守与消耗系',
    shortName: '铁壁固守',
    en: 'IRON BASTION',
    color: '#4ea8de',
    desc: '偏重盾兵、城防与续航治疗，擅长把战场拖入阵地消耗战并等待反打时机。',
  }),
  Object.freeze({
    id: 'volley',
    name: '远程火力与元素箭雨系',
    shortName: '远程箭雨',
    en: 'ELEMENTAL VOLLEY',
    color: '#52b788',
    desc: '以弓手为核心，结合火、冰、毒元素箭矢与风向弹道实施精准压制与风筝。',
  }),
  Object.freeze({
    id: 'blitz',
    name: '骑兵突击与快攻压制系',
    shortName: '骑兵快攻',
    en: 'BLITZ VANGUARD',
    color: '#f4a261',
    desc: '高机动、高爆发、快节奏，信奉冲锋与爆兵速推，力求在狂热期前终结对局。',
  }),
  Object.freeze({
    id: 'arcane',
    name: '奥术法阵与龙骑制空系',
    shortName: '奥术制空',
    en: 'ARCANE SKYWARD',
    color: '#9b5de5',
    desc: '依赖法师集群与龙骑空优，利用法术爆发、护盾与俯冲吐息掌控立体战场。',
  }),
  Object.freeze({
    id: 'wildcard',
    name: '奇招怪杰与极端博弈系',
    shortName: '奇招怪杰',
    en: 'WILDCARD GAMBIT',
    color: '#e63946',
    desc: '不按常理出牌的整活大师、镜像模仿者与残血战神，每局都充满戏剧性变量。',
  }),
]);


export const COMMANDERS = Object.freeze([
  ...MARTIAL_COMMANDERS,
  ...ARCANE_COMMANDERS,
]);

export function getFactionById(id) {
  return COMMANDER_FACTIONS.find((f) => f.id === id) || COMMANDER_FACTIONS[0];
}

