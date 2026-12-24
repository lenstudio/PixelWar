import { Role, Doctrine, Strategy, MagicElement } from './constants.js';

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
  // 一、铁壁固守与消耗系
  Object.freeze({
    id: 'barton',
    code: '01',
    title: '铁砧老爹',
    name: '巴顿',
    fullName: '铁砧老爹·巴顿',
    faction: 'fortress',
    color: '#4ea8de',
    accent: '#bae6fd',
    darkColor: '#1d4e78',
    colorName: '玄铁钢蓝',
    specialtyRole: Role.Shield,
    specialtyLabel: '重甲盾兵',
    roleWeights: Object.freeze({
      [Role.Shield]: 65,
      [Role.Cavalry]: 0,
      [Role.Bow]: 15,
      [Role.Mage]: 20,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '回复系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.IronWall, Strategy.Fortify, Strategy.Recover]),
    personality: '护短的老铁匠，宁愿少走一步，也不让一面盾掉队',
    bio: '在北境铁匠铺敲打了四十年方盾的老兵头子，坚信一切华丽战术在厚实铁壁面前都会撞得粉碎。他把每一名盾兵都当成自己的亲儿子，宁可慢慢磨死对手也不愿冒进半步。',
    quote: '“年轻人，先撞碎我的盾牌再谈进攻。”',
    passiveSkill: Object.freeze({
      name: '不动如山',
      tag: '常驻被动',
      effect: '场上每存活 1 名己方盾兵，所有己方盾兵获得 3% 减伤，最多 5 层。',
    }),
    commanderSkill: Object.freeze({
      name: '铁砧壁垒',
      cooldown: '冷却 28s',
      effect: '为己方盾兵套上持续 5 秒的物理护盾，期间免疫击退；护盾仍在时，反弹所受近战伤害的 25%。',
    }),
    counterplay: '在盾兵凑满 5 名之前用「铁骑」穿阵，或等壁垒消失再让近战接战；「雷鸣」可直接打击成团的盾兵。',
    affinity: Object.freeze({
      magicElement: MagicElement.Earth,
      magicNote: '将掩体墙置于盾阵侧翼，限制敌军绕过盾兵。',
      weaponName: '玄铁岩盾 & 震地战锤',
      weaponTag: '土系重击',
      weaponBonus: '物理护盾期间，反伤命中的近战攻击者还会被小幅震退。',
    }),
    stats: Object.freeze({ offense: 32, defense: 96, tempo: 28, control: 62, chaos: 18 }),
    specialization: Object.freeze({
      plan: '凑齐五盾叠满减伤，等敌军贴身再开壁垒反打。',
      core: '盾兵最大生命 +25%',
      synergy: '铁砧壁垒为每名盾兵提供 40 点物理护盾',
      tradeoff: '盾兵移动速度 −20%',
    }),
    avatar: Object.freeze({
      bg: '#162b3d',
      glow: '#4ea8de',
      skin: '#e8be9e',
      hair: '#cbd5e1',
      eye: '#e0f2fe',
      armor: '#3b82a6',
      trim: '#bae6fd',
      headgear: 'ironHelm',
      beard: 'fullBeard',
      accentItem: 'rivets',
    }),
    emblem: Object.freeze({
      name: '铁砧方盾徽',
      shape: 'kite',
      motif: 'anvil',
    }),
  }),
  Object.freeze({
    id: 'clara',
    code: '02',
    title: '圣光修女',
    name: '克拉拉',
    fullName: '圣光修女·克拉拉',
    faction: 'fortress',
    color: '#e9c46a',
    accent: '#fef3c7',
    darkColor: '#7c5d14',
    colorName: '圣辉暖金',
    specialtyRole: Role.Mage,
    specialtyLabel: '回复系法师',
    roleWeights: Object.freeze({
      [Role.Shield]: 45,
      [Role.Cavalry]: 0,
      [Role.Bow]: 10,
      [Role.Mage]: 45,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '回复系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.HolyHeal, Strategy.MagicShield, Strategy.Recover]),
    personality: '平时劝人退下休息，真正的庇护只留给撑不过下一击的人',
    bio: '白石修道院最温柔的祷告者，也是前线最令对手崩溃的消耗噩梦。她口中念着宽恕与安宁，手里却不断把濒死的小兵拉回满血，硬生生把攻城战拖成永无止境的拉锯。',
    quote: '“愿圣光宽恕你——因为我的士兵根本死不掉。”',
    passiveSkill: Object.freeze({
      name: '殉道圣咏',
      tag: '阵亡触发',
      effect: '己方单位阵亡时，为周围 40 范围内的友军触发一次治疗；「圣愈」首次治疗某单位时同时净化其灼烧、冰冻和中毒。',
    }),
    commanderSkill: Object.freeze({
      name: '神圣庇护',
      cooldown: '冷却 32s',
      effect: '降下持续 5 秒的圣光领域，领域内友军每秒回复 6 点生命。每名友军在一次领域持续期间可免受一次致命伤害，保留 1 点生命。',
    }),
    counterplay: '先逼出圣光领域，等庇护结束后用「毒矢」减疗，再以龙骑俯冲打击后排法师。',
    affinity: Object.freeze({
      magicElement: MagicElement.Earth,
      magicNote: '用土墙遮护回复法师，让受伤单位能退回治疗范围。',
      weaponName: '晨曦圣杖',
      weaponTag: '圣辉附魔',
      weaponBonus: '由神圣庇护挡下致命伤的单位额外获得 8 点护盾，持续 2 秒。',
    }),
    stats: Object.freeze({ offense: 26, defense: 90, tempo: 30, control: 72, chaos: 22 }),
    specialization: Object.freeze({
      plan: '平时用治疗稳住伤员，敌方爆发时再用庇护保命。',
      core: '回复系法师治疗量 +30%',
      synergy: '殉道圣咏每次为范围内每名友军回复 8 点生命',
      tradeoff: '回复系法师普攻伤害 −25%',
    }),
    avatar: Object.freeze({
      bg: '#2b2412',
      glow: '#e9c46a',
      skin: '#f5d5be',
      hair: '#fef08a',
      eye: '#fde68a',
      armor: '#fef9c3',
      trim: '#d97706',
      headgear: 'wimple',
      beard: 'none',
      accentItem: 'halo',
    }),
    emblem: Object.freeze({
      name: '晨曦圣十字',
      shape: 'round',
      motif: 'cross',
    }),
  }),
  Object.freeze({
    id: 'hawke',
    startingTerrain: MagicElement.Earth,
    code: '03',
    title: '堡垒建筑师',
    name: '霍克',
    fullName: '堡垒建筑师·霍克',
    faction: 'fortress',
    color: '#64748b',
    accent: '#cbd5e1',
    darkColor: '#334155',
    colorName: '灰岩城砖',
    specialtyRole: Role.Shield,
    specialtyLabel: '城防弓盾',
    roleWeights: Object.freeze({
      [Role.Shield]: 40,
      [Role.Cavalry]: 0,
      [Role.Bow]: 45,
      [Role.Mage]: 15,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '防御系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.Fortify, Strategy.IronWall, Strategy.StrongBow]),
    personality: '强迫症、爱惜城墙胜过爱惜士兵',
    bio: '王国首席城防设计师，随身携带游标卡尺与城砖修补账本。在他眼里野战兵线可以牺牲，但城堡外墙哪怕被啃掉一块像素都属于不可饶恕的违章破坏。',
    quote: '“别碰我的城墙！每掉一点血我都记账！”',
    passiveSkill: Object.freeze({
      name: '加固城防',
      tag: '常驻被动',
      effect: '额外常驻 1 名城墙弓手。城门附近 36 范围内的己方盾兵可替城墙弓手拦截来箭，每名盾兵每 4 秒最多拦截一枚。',
    }),
    commanderSkill: Object.freeze({
      name: '城防应急闸门',
      cooldown: '冷却 30s',
      effect: '修复城堡 25 点生命，激活 5 秒「固城」，并在城门免费部署 2 名不离岗的守门盾兵；两名守门盾兵各持续 8 秒。',
    }),
    counterplay: '占住中线逼出应急闸门，等「固城」和守军消失后再用巨魔投掷猛攻城堡。',
    affinity: Object.freeze({
      magicElement: MagicElement.Earth,
      magicNote: '在城门外筑土墙，延长重岩连弩拦截敌军的时间。',
      weaponName: '重岩连弩 & 城防巨石',
      weaponTag: '攻城重箭',
      weaponBonus: '城墙弓手对来到城门前的敌方召唤物伤害 +20%。',
    }),
    stats: Object.freeze({ offense: 40, defense: 98, tempo: 24, control: 76, chaos: 20 }),
    specialization: Object.freeze({
      plan: '把火力留在城门，用应急闸门接住第一波攻城。',
      core: '城堡最大生命 +20%',
      synergy: '城墙弓手射程 +25%',
      tradeoff: '出城作战的盾兵移速 −20%',
    }),
    avatar: Object.freeze({
      bg: '#1c232d',
      glow: '#94a3b8',
      skin: '#e0b898',
      hair: '#475569',
      eye: '#e2e8f0',
      armor: '#475569',
      trim: '#fbbf24',
      headgear: 'architectCap',
      beard: 'mustache',
      accentItem: 'monocle',
    }),
    emblem: Object.freeze({
      name: '垛口城垒徽',
      shape: 'square',
      motif: 'battlement',
    }),
  }),
  Object.freeze({
    id: 'grom',
    code: '04',
    title: '沉睡山岭',
    name: '格罗姆',
    fullName: '沉睡山岭·格罗姆',
    faction: 'fortress',
    color: '#6b8e23',
    accent: '#bef264',
    darkColor: '#364912',
    colorName: '苔岩暗绿',
    specialtyRole: Role.Shield,
    specialtyLabel: '重装巨兽',
    roleWeights: Object.freeze({
      [Role.Shield]: 50,
      [Role.Cavalry]: 0,
      [Role.Bow]: 25,
      [Role.Mage]: 25,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '回复系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御→进攻',
    strategies: Object.freeze([Strategy.Fortify, Strategy.Recover, Strategy.SummonTroll]),
    personality: '听得见城墙震动却懒得睁眼，只等石肤巨魔醒来',
    bio: '常年打盹的石肤老领主，开战前半分钟甚至会靠在城垛上打呼噜。但每当对手以为胜券在握、逼近城门之际，他唤醒的远古巨魔便会让整条战线瞬间逆转。',
    quote: '“打够了吗？那轮到我的大块头出场了。”',
    passiveSkill: Object.freeze({
      name: '石肤沉眠',
      tag: '常驻被动',
      effect: '开局进入沉眠：全军获得减伤。45 秒后或己方城堡生命首次降至 60% 时结束沉眠，立即触发一次「大地苏醒」并开始计算冷却。',
    }),
    commanderSkill: Object.freeze({
      name: '大地苏醒',
      cooldown: '醒后可主动释放 · 冷却 40s',
      effect: '在己方城门免费召唤 1 只盾卫巨魔，令全军攻击力 +20%，持续 8 秒。',
    }),
    counterplay: '前 45 秒抢占中线，逼醒前留好「冰矢」或「雷鸣」；等 8 秒反扑期过去再压城。',
    affinity: Object.freeze({
      magicElement: MagicElement.Earth,
      magicNote: '用掩体墙守过沉眠期，为苏醒后的巨魔留出反推空间。',
      weaponName: '苍岩巨锤',
      weaponTag: '大地重击',
      weaponBonus: '盾卫巨魔每第 3 次挥击震飞面前小范围敌人。',
    }),
    stats: Object.freeze({ offense: 62, defense: 88, tempo: 20, control: 58, chaos: 46 }),
    specialization: Object.freeze({
      plan: '沉眠时守城蓄兵，苏醒后跟巨魔打第一波反推。',
      core: '沉眠期间全军承伤 −15%',
      synergy: '大地苏醒召唤的盾卫巨魔最大生命 +30%',
      tradeoff: '沉眠期间全军移动速度 −20%',
    }),
    avatar: Object.freeze({
      bg: '#1c2614',
      glow: '#84cc16',
      skin: '#8ca174',
      hair: '#4d5d33',
      eye: '#bef264',
      armor: '#57534e',
      trim: '#a3e635',
      headgear: 'stoneHorns',
      beard: 'mossBeard',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '苍岩巨峰徽',
      shape: 'kite',
      motif: 'mountain',
    }),
  }),

  // 二、远程火力与元素箭雨系
  Object.freeze({
    id: 'robin',
    code: '05',
    title: '神射猎王',
    name: '罗宾',
    fullName: '神射猎王·罗宾',
    faction: 'volley',
    color: '#2d9d6b',
    accent: '#86efac',
    darkColor: '#145339',
    colorName: '林影翠绿',
    specialtyRole: Role.Bow,
    specialtyLabel: '狙击弓手',
    roleWeights: Object.freeze({
      [Role.Shield]: 25,
      [Role.Cavalry]: 10,
      [Role.Bow]: 65,
      [Role.Mage]: 0,
      [Role.DragonRider]: 0,
    }),
    doctrine: Doctrine.Volley,
    doctrineLabel: '箭雨',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.StrongBow, Strategy.ArrowRain, Strategy.Hurricane]),
    personality: '优雅自负、讲究一箭封喉的狙击美学',
    bio: '绿林游侠的首领，习惯在每次拉弓前先拨弄一下帽檐上的羽毛测算风速。他不屑于混乱的肉搏，只喜欢在两百步外用精准的狙击箭悄悄点掉对方的核心法师与弓手。',
    quote: '“距离两百步，风速刚好，你们已经输了。”',
    passiveSkill: Object.freeze({
      name: '百步穿杨',
      tag: '常驻被动',
      effect: '每名己方弓手每第 4 箭射出狙击箭，优先锁定射程内剩余生命最低的敌方弓手或法师；没有后排目标时照常瞄准。',
    }),
    commanderSkill: Object.freeze({
      name: '鹰眼齐射',
      cooldown: '冷却 26s',
      effect: '标记敌方弓手和法师 6 秒；己方弓手立刻射出一支可穿过前排的狙击箭，优先瞄准射程内被标记的目标。',
    }),
    counterplay: '开启「铁壁」或「魔盾」保护后排，并利用「铁骑」高速切入其脆弱的弓手阵线。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '用风系击退拉开距离，为下一发狙击箭争取装填时间。',
      weaponName: '疾风穿甲长弓',
      weaponTag: '风矢特化',
      weaponBonus: '狙击箭无视侧风偏移，普通箭仍受风向影响。',
    }),
    stats: Object.freeze({ offense: 78, defense: 42, tempo: 58, control: 84, chaos: 28 }),
    specialization: Object.freeze({
      plan: '用强弩扩大狙击距离，等敌方后排进射程再开齐射。',
      core: '弓手射程 +30%',
      synergy: '狙击箭伤害比普通箭高 60%',
      tradeoff: '弓手基础装填时间 +15%',
    }),
    avatar: Object.freeze({
      bg: '#10291e',
      glow: '#34d399',
      skin: '#f0c8a8',
      hair: '#78350f',
      eye: '#d1fae5',
      armor: '#166534',
      trim: '#86efac',
      headgear: 'rangerHood',
      beard: 'none',
      accentItem: 'feather',
    }),
    emblem: Object.freeze({
      name: '翡翠靶心徽',
      shape: 'round',
      motif: 'target',
    }),
  }),
  Object.freeze({
    id: 'ignis',
    code: '06',
    title: '焦土纵火狂',
    name: '伊格尼斯',
    fullName: '焦土纵火狂·伊格尼斯',
    faction: 'volley',
    color: '#f97316',
    accent: '#fed7aa',
    darkColor: '#9a3412',
    colorName: '余烬烈橙',
    specialtyRole: Role.Bow,
    specialtyLabel: '烈焰火矢',
    roleWeights: Object.freeze({
      [Role.Shield]: 20,
      [Role.Cavalry]: 0,
      [Role.Bow]: 55,
      [Role.Mage]: 0,
      [Role.DragonRider]: 25,
    }),
    doctrine: Doctrine.Volley,
    doctrineLabel: '箭雨',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.FireArrow, Strategy.ArrowRain, Strategy.DragonRage]),
    personality: '癫狂兴奋、沉迷看战场着火',
    bio: '前皇家炼金炮手，因“不小心”烧光三座粮仓而被逐出王都，从此干脆自立门户。他认为晴天是最好的作战日，因为火矢与龙息铺开的火海足够照亮整个像素大陆。',
    quote: '“不够亮！再加点火箭，把整片草地烧成炭！”',
    passiveSkill: Object.freeze({
      name: '余烬蔓延',
      tag: '命中触发',
      effect: '己方火矢和龙息命中地面目标时留下焦土，区域内敌军每秒受到 4 点灼烧伤害；多片焦土重叠时不叠加伤害。',
    }),
    commanderSkill: Object.freeze({
      name: '焦土天罚',
      cooldown: '冷却 30s',
      effect: '在中线点燃一段持续 6 秒的火墙；其中的敌军每秒受到 8 点灼烧伤害，已有焦土伤害时只取较高值。',
    }),
    counterplay: '雨天压上，晴天避免让地面队伍滞留中线；龙骑可以越过火墙。',
    affinity: Object.freeze({
      magicElement: MagicElement.Fire,
      magicNote: '火魔法用于抬高正面伤害，焦土则迫使敌人离开中线。',
      weaponName: '炎狱火矢长弓',
      weaponTag: '火矢特化',
      weaponBonus: '每名弓手的第 4 支普通箭转为火矢，可触发余烬蔓延。',
    }),
    stats: Object.freeze({ offense: 92, defense: 35, tempo: 66, control: 60, chaos: 74 }),
    specialization: Object.freeze({
      plan: '先用火矢和龙息铺地，等敌军被迫经过中线时封火墙。',
      core: '余烬蔓延留下的焦土持续 5 秒',
      synergy: '晴天时，焦土和火墙伤害 +20%',
      tradeoff: '雨天时，焦土和火墙持续时间 −40%',
    }),
    avatar: Object.freeze({
      bg: '#2c1408',
      glow: '#f97316',
      skin: '#e8b490',
      hair: '#dc2626',
      eye: '#fde047',
      armor: '#7c2d12',
      trim: '#fb923c',
      headgear: 'flameHair',
      beard: 'none',
      accentItem: 'goggles',
    }),
    emblem: Object.freeze({
      name: '焦土炎印徽',
      shape: 'diamond',
      motif: 'flame',
    }),
  }),
  Object.freeze({
    id: 'elsa',
    startingTerrain: MagicElement.Ice,
    code: '07',
    title: '寒霜女爵',
    name: '艾莎',
    fullName: '寒霜女爵·艾莎',
    faction: 'volley',
    color: '#38bdf8',
    accent: '#e0f2fe',
    darkColor: '#0369a1',
    colorName: '凛冬冰蓝',
    specialtyRole: Role.Bow,
    specialtyLabel: '冰矢控场',
    roleWeights: Object.freeze({
      [Role.Shield]: 20,
      [Role.Cavalry]: 0,
      [Role.Bow]: 50,
      [Role.Mage]: 30,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '攻击系',
    doctrine: Doctrine.Volley,
    doctrineLabel: '箭雨',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.IceArrow, Strategy.StrongBow, Strategy.MagicShield]),
    personality: '冷酷傲慢、喜欢把敌人冻在原地慢慢折磨',
    bio: '永冻冰原的贵族女爵，最厌恶吵闹的冲锋与莽撞的骑兵。她用晶莹的冰箭把逼近的敌人逐一雕成冰像，再伴随着清脆的碎裂声优雅收割战场。',
    quote: '“跑得太快太失礼了，请原地冻成雕像。”',
    passiveSkill: Object.freeze({
      name: '极寒碎冰',
      tag: '常驻被动',
      effect: '己方弓手命中被冻结的目标时触发碎冰，解除冻结并造成额外伤害；被冻结但尚未碎冰的目标仍无法移动或攻击。',
    }),
    commanderSkill: Object.freeze({
      name: '绝对零度',
      cooldown: '冷却 30s',
      effect: '冻结前线范围内的敌方地面单位 2.5 秒，无视己方冻结时长加成；本次冻结被碎冰打破时，冰环会使周围敌军减速 30%，持续 2 秒。',
    }),
    counterplay: '用龙骑越过地面寒霜，或分批进场消耗冻结；碎冰会解冻，没被击杀的前排可立即还击。',
    affinity: Object.freeze({
      magicElement: MagicElement.Ice,
      magicNote: '用冰魔法和冰矢补足两次寒霜风暴之间的冻结来源。',
      weaponName: '永冻冰矢弓',
      weaponTag: '冰矢特化',
      weaponBonus: '普通箭对未被冻结的目标施加霜印，4 秒内叠满 3 层可冻结目标 1 秒。',
    }),
    stats: Object.freeze({ offense: 64, defense: 60, tempo: 44, control: 96, chaos: 32 }),
    specialization: Object.freeze({
      plan: '用冰系技能定住前排，弓手跟箭碎冰，再用冰环拖住下一排。',
      core: '霜印触发的冻结时长 +30%',
      synergy: '触发碎冰的那一箭伤害 +40%',
      tradeoff: '弓手对未冻结目标的普攻伤害 −15%',
    }),
    avatar: Object.freeze({
      bg: '#0c2335',
      glow: '#38bdf8',
      skin: '#f5e6dc',
      hair: '#e0f2fe',
      eye: '#7dd3fc',
      armor: '#0284c7',
      trim: '#bae6fd',
      headgear: 'iceCrown',
      beard: 'none',
      accentItem: 'frost',
    }),
    emblem: Object.freeze({
      name: '极寒冰晶徽',
      shape: 'diamond',
      motif: 'snowflake',
    }),
  }),
  Object.freeze({
    id: 'vick',
    startingTerrain: MagicElement.Poison,
    code: '08',
    title: '沼泽毒师',
    name: '维克',
    fullName: '沼泽毒师·维克',
    faction: 'volley',
    color: '#22c55e',
    accent: '#bbf7d0',
    darkColor: '#14532d',
    colorName: '腐雾毒绿',
    specialtyRole: Role.Bow,
    specialtyLabel: '剧毒游击',
    roleWeights: Object.freeze({
      [Role.Shield]: 30,
      [Role.Cavalry]: 0,
      [Role.Bow]: 55,
      [Role.Mage]: 15,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '攻击系',
    doctrine: Doctrine.Volley,
    doctrineLabel: '箭雨',
    postureLabel: '撤退拉扯',
    strategies: Object.freeze([Strategy.PoisonArrow, Strategy.IronWall, Strategy.Recover]),
    personality: '阴险笑面虎、偏爱看不见的持续掉血',
    bio: '栖息在黑水泽边缘的药剂师，永远隔着鸟嘴面具发出令人发毛的轻笑。他从不指望第一箭击倒敌人，因为真正的绝望发生在士兵倒下并把毒雾传染给身旁战友的那一刻。',
    quote: '“别急着倒下，毒药还得慢慢入味呢。”',
    passiveSkill: Object.freeze({
      name: '瘟疫传染',
      tag: '阵亡触发',
      effect: '被维克中毒的敌人阵亡时，向周围 28 范围内至多 2 名敌军各传染 1 层中毒，持续 4 秒。',
    }),
    commanderSkill: Object.freeze({
      name: '腐沼毒潮',
      cooldown: '冷却 28s',
      effect: '在敌方阵线放出持续 7 秒的瘴气，区域内敌军移速 −25%，每秒叠加 1 层持续 4 秒的中毒，最多 3 层；叠层刷新持续时间。',
    }),
    counterplay: '分散站位，及时撤出毒区。用骑兵快速通过或净化中毒，避免让受伤单位死在队友身旁。',
    affinity: Object.freeze({
      magicElement: MagicElement.Poison,
      magicNote: '毒魔法与毒矢共用同一组中毒层数，便于在瘴气外继续维持毒层。',
      weaponName: '黑泽毒矢 & 腐液瓶',
      weaponTag: '毒矢特化',
      weaponBonus: '普通毒弓箭命中已中毒目标时，使其已有毒层延长 1 秒，每个目标每 2 秒最多触发一次。',
    }),
    stats: Object.freeze({ offense: 62, defense: 52, tempo: 48, control: 88, chaos: 54 }),
    specialization: Object.freeze({
      plan: '先毒倒密集阵线里的伤员，让阵亡传染把持续伤害带进人群。',
      core: '每层中毒每秒造成 2 点伤害',
      synergy: '叠满 3 层中毒的敌军受治疗量 −45%',
      tradeoff: '弓手普通箭的直接伤害 −20%',
    }),
    avatar: Object.freeze({
      bg: '#0d2616',
      glow: '#22c55e',
      skin: '#b6cfa8',
      hair: '#1f2937',
      eye: '#86efac',
      armor: '#166534',
      trim: '#4ade80',
      headgear: 'plagueHood',
      beard: 'mask',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '黑泽毒瓶徽',
      shape: 'round',
      motif: 'flask',
    }),
  }),

  // 三、骑兵突击与快攻压制系
  Object.freeze({
    id: 'lance',
    code: '09',
    title: '赤红枪骑',
    name: '兰斯',
    fullName: '赤红枪骑·兰斯',
    faction: 'blitz',
    color: '#ef4444',
    accent: '#fecaca',
    darkColor: '#7f1d1d',
    colorName: '赤锋绯红',
    specialtyRole: Role.Cavalry,
    specialtyLabel: '重装冲锋',
    roleWeights: Object.freeze({
      [Role.Shield]: 20,
      [Role.Cavalry]: 70,
      [Role.Bow]: 10,
      [Role.Mage]: 0,
      [Role.DragonRider]: 0,
    }),
    doctrine: Doctrine.Rush,
    doctrineLabel: '快攻',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.IronCavalry, Strategy.AllAttack, Strategy.Recruit]),
    personality: '热血莽夫、眼里只有“冲锋”两个字',
    bio: '赤红骑士团最耀眼的先锋统领，辞典里从来没有“撤退”和“防守”两个词。一旦马蹄踏响，他的长枪就会像利刃切黄油般凿穿整条前排并一路冲进后排弓手堆里。',
    quote: '“盾阵？在铁骑面前只是减速带！”',
    passiveSkill: Object.freeze({
      name: '破阵枪锋',
      tag: '常驻被动',
      effect: '己方骑兵的首次冲锋击退目标；以冲锋击杀敌人时，骑兵自身回复 15 点生命。',
    }),
    commanderSkill: Object.freeze({
      name: '赤红冲锋号',
      cooldown: '冷却 25s',
      effect: '让所有己方骑兵重新获得一次冲锋，并在 5 秒内无视盾阵阻挡；重新获得的冲锋同样能触发破阵枪锋。',
    }),
    counterplay: '用第一层盾兵接初次冲锋，等号角响起再用「冰矢」截停第二次冲锋。拖入肉搏后骑兵攻速较低。',
    affinity: Object.freeze({
      magicElement: MagicElement.Fire,
      magicNote: '在号角重置冲锋之前施放火魔法，把增攻留给第二轮突击。',
      weaponName: '赤炎破阵骑枪',
      weaponTag: '炎枪特化',
      weaponBonus: '冲锋命中引燃目标 3 秒，普通近战攻击不引燃。',
    }),
    stats: Object.freeze({ offense: 90, defense: 46, tempo: 88, control: 36, chaos: 40 }),
    specialization: Object.freeze({
      plan: '打完首轮冲锋再吹号角，用第二轮冲锋击穿防线。',
      core: '骑兵冲锋伤害 +50%',
      synergy: '号角持续期间骑兵冲锋移速 +25%',
      tradeoff: '骑兵非冲锋攻击速度 −20%',
    }),
    avatar: Object.freeze({
      bg: '#2c1111',
      glow: '#ef4444',
      skin: '#edc4a4',
      hair: '#7f1d1d',
      eye: '#fef2f2',
      armor: '#b91c1c',
      trim: '#fde047',
      headgear: 'plumeHelm',
      beard: 'none',
      accentItem: 'scar',
    }),
    emblem: Object.freeze({
      name: '赤血骑枪徽',
      shape: 'kite',
      motif: 'lance',
    }),
  }),
  Object.freeze({
    id: 'kahn',
    code: '10',
    title: '蝗群征兵官',
    name: '卡恩',
    fullName: '蝗群征兵官·卡恩',
    faction: 'blitz',
    color: '#d97706',
    accent: '#fde68a',
    darkColor: '#78350f',
    colorName: '沙尘琥珀',
    specialtyRole: Role.Cavalry,
    specialtyLabel: '人海爆兵',
    roleWeights: Object.freeze({
      [Role.Shield]: 35,
      [Role.Cavalry]: 35,
      [Role.Bow]: 30,
      [Role.Mage]: 0,
      [Role.DragonRider]: 0,
    }),
    doctrine: Doctrine.Rush,
    doctrineLabel: '快攻',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.Recruit, Strategy.AllAttack, Strategy.ArrowRain]),
    personality: '功利冷血、信奉“数量就是正义”的人海战术',
    bio: '算盘比刀剑还熟的军需督办，把士兵当成流水线上的标准零件疯狂生产。他不在乎单兵有多脆弱，因为只要波次足够密集，对手的防线迟早会被潮水吞没。',
    quote: '“倒下一个，后面还有十个正在路上！”',
    passiveSkill: Object.freeze({
      name: '血肉流水线',
      tag: '常驻被动',
      effect: '盾兵、骑兵与弓手可使用额外的 1 个并发训练位；龙骑和法师不可占用该训练位。',
    }),
    commanderSkill: Object.freeze({
      name: '全员强征令',
      cooldown: '冷却 28s',
      effect: '立刻完成正在训练的盾兵、骑兵和弓手，让它们同时出击；尚未开始训练的队列保留。',
    }),
    counterplay: '「箭雨」「火矢」「雷鸣」等范围清场技能对他的脆皮人海有极强的克制效果。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '用风系击退拉开距离，为下一波新兵争取汇合时间。',
      weaponName: '轻铁制式军备',
      weaponTag: '疾风轻装',
      weaponBonus: '通过强征令立刻出击的单位，出城后移动速度 +15%，持续 3 秒。',
    }),
    stats: Object.freeze({ offense: 74, defense: 38, tempo: 96, control: 42, chaos: 62 }),
    specialization: Object.freeze({
      plan: '先填满训练位，再用强征令把正在训练的兵一起推上场。',
      core: '盾兵、骑兵、弓手训练时间 −25%',
      synergy: '人口池回复速度 +20%，更快填满下一轮训练位',
      tradeoff: '盾兵、骑兵、弓手最大生命 −15%',
    }),
    avatar: Object.freeze({
      bg: '#2a1d0b',
      glow: '#f59e0b',
      skin: '#d9a77e',
      hair: '#451a03',
      eye: '#fef08a',
      armor: '#92400e',
      trim: '#fcd34d',
      headgear: 'ironCrown',
      beard: 'mustache',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '蝗群战旗徽',
      shape: 'square',
      motif: 'banner',
    }),
  }),
  Object.freeze({
    id: 'leah',
    code: '11',
    title: '闪电袭城者',
    name: '莉亚',
    fullName: '闪电袭城者·莉亚',
    faction: 'blitz',
    color: '#eab308',
    accent: '#fef9c3',
    darkColor: '#713f12',
    colorName: '疾电明黄',
    specialtyRole: Role.Cavalry,
    specialtyLabel: '闪电速推',
    roleWeights: Object.freeze({
      [Role.Shield]: 0,
      [Role.Cavalry]: 55,
      [Role.Bow]: 20,
      [Role.Mage]: 0,
      [Role.DragonRider]: 25,
    }),
    doctrine: Doctrine.Rush,
    doctrineLabel: '快攻',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.IronCavalry, Strategy.Recruit, Strategy.AllAttack]),
    personality: '急性子、痛恨拖到狂热期，只想 60 秒解决战斗',
    bio: '风暴边军最年轻的突袭队长，开战铃声还没响完就已经带着先头部队冲过中线。她把补给全押在前 45 秒，只要城门能在这一轮被撬开，就不用给第二轮留粮。',
    quote: '“磨磨蹭蹭的，你家城堡大门我就先拆了！”',
    passiveSkill: Object.freeze({
      name: '轻装疾行',
      tag: '常驻被动',
      effect: '开局立即获得 20 点额外可用人口，上限不变；这笔储备只在开局发放一次。',
    }),
    commanderSkill: Object.freeze({
      name: '闪电奇袭',
      cooldown: '冷却 24s',
      effect: '己方全军移动速度 +25%，持续 6 秒；同时致盲敌方城墙弓手 3 秒，使其无法射击。',
    }),
    counterplay: '她的目标是城门，别把「固城」交在中线换血上。守过前 45 秒，逼她用较慢的人口回复补兵。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '用风魔法把拦路前排推离，缩短先头部队贴近城门的时间。',
      weaponName: '雷风双刃',
      weaponTag: '风雷快斩',
      weaponBonus: '闪电奇袭期间，骑兵对掩体墙的伤害 +20%，便于打开进城路线。',
    }),
    stats: Object.freeze({ offense: 88, defense: 30, tempo: 100, control: 34, chaos: 52 }),
    specialization: Object.freeze({
      plan: '用开局额外人口抢先出兵，贴近城堡再开奇袭。',
      core: '开局 45 秒内，全军对城堡伤害 +25%',
      synergy: '闪电奇袭期间，全军攻击城堡的速度 +30%',
      tradeoff: '45 秒后人口池回复速度 −20%',
    }),
    avatar: Object.freeze({
      bg: '#2b2209',
      glow: '#facc15',
      skin: '#f4ceb4',
      hair: '#fde047',
      eye: '#fef9c3',
      armor: '#a16207',
      trim: '#fef08a',
      headgear: 'boltBand',
      beard: 'none',
      accentItem: 'goggles',
    }),
    emblem: Object.freeze({
      name: '疾电突袭徽',
      shape: 'diamond',
      motif: 'bolt',
    }),
  }),
  Object.freeze({
    id: 'temur',
    startingTerrain: MagicElement.Wind,
    code: '12',
    title: '风狼大汗',
    name: '铁木',
    fullName: '风狼大汗·铁木',
    faction: 'blitz',
    color: '#14b8a6',
    accent: '#99f6e4',
    darkColor: '#115e59',
    colorName: '草原青碧',
    specialtyRole: Role.Cavalry,
    specialtyLabel: '骑射游牧',
    roleWeights: Object.freeze({
      [Role.Shield]: 0,
      [Role.Cavalry]: 50,
      [Role.Bow]: 40,
      [Role.Mage]: 0,
      [Role.DragonRider]: 10,
    }),
    doctrine: Doctrine.Rush,
    doctrineLabel: '快攻',
    postureLabel: '进攻↔撤退',
    strategies: Object.freeze([Strategy.Hurricane, Strategy.IronCavalry, Strategy.StrongBow]),
    personality: '豪迈狡黠、顺风猛攻、逆风拉扯偷袭',
    bio: '苍茫风原的游牧霸主，麾下骑射手天生懂得借风驰骋。每当草原长风吹起，他的铁骑与箭雨便会如狼群般呼啸而至；而当风向不利时，他又狡猾得令人摸不到边。',
    quote: '“乘风而至，如狼群撕咬，你防得住哪一面？”',
    passiveSkill: Object.freeze({
      name: '顺风狼群',
      tag: '常驻被动',
      effect: '顺风时骑兵获得移速加成、弓手获得射程加成；增益随风向即时生效或失效。',
    }),
    commanderSkill: Object.freeze({
      name: '长生天烈风',
      cooldown: '冷却 25s',
      effect: '将风向转为己方顺风 6 秒，立即触发顺风狼群，并将敌方地面前排向后吹退。',
    }),
    counterplay: '铁木顺风时用盾阵挡箭，等风转到对他不利的一侧再抢线；「飓风」可打断顺风输出窗口。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '风魔法用来击退追兵，把切换风向的机会留给统帅技。',
      weaponName: '苍狼弯刀 & 风羽弓',
      weaponTag: '风系骑射',
      weaponBonus: '顺风时，弓手箭矢飞行速度 +20%。',
    }),
    stats: Object.freeze({ offense: 80, defense: 44, tempo: 86, control: 74, chaos: 48 }),
    specialization: Object.freeze({
      plan: '顺风骑兵抢位、弓手压线；逆风后撤，等统帅技重新转风。',
      core: '己方顺风时骑兵移动速度 +25%',
      synergy: '己方顺风时弓手射程 +20%',
      tradeoff: '己方逆风时弓手装填时间 +20%',
    }),
    avatar: Object.freeze({
      bg: '#0c2927',
      glow: '#2dd4bf',
      skin: '#deb18a',
      hair: '#1f2937',
      eye: '#ccfbf1',
      armor: '#0f766e',
      trim: '#5eead4',
      headgear: 'wolfHelm',
      beard: 'fullBeard',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '风狼弯月徽',
      shape: 'round',
      motif: 'wolf',
    }),
  }),

  // 四、奥术法阵与龙骑制空系
  Object.freeze({
    id: 'tesla',
    startingTerrain: MagicElement.Thunder,
    code: '13',
    title: '雷霆大魔导',
    name: '特斯拉',
    fullName: '雷霆大魔导·特斯拉',
    faction: 'arcane',
    color: '#8b5cf6',
    accent: '#ddd6fe',
    darkColor: '#4c1d95',
    colorName: '电弧星紫',
    specialtyRole: Role.Mage,
    specialtyLabel: '攻击系法师',
    roleWeights: Object.freeze({
      [Role.Shield]: 30,
      [Role.Cavalry]: 0,
      [Role.Bow]: 10,
      [Role.Mage]: 60,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '攻击系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.Thunder, Strategy.MagicShield, Strategy.HolyHeal]),
    personality: '科学怪人、沉迷群体落雷的精准轰炸',
    bio: '沉迷高压奥术的怪才学者，每天都在城堡顶层架设铜线圈引雷。在他眼中，敌方整齐密集的盾阵不是威胁，而是导电性能极佳的绝妙实验对象。',
    quote: '“站得越密集越好，正好测试我的三连落雷！”',
    passiveSkill: Object.freeze({
      name: '高压过载',
      tag: '命中触发',
      effect: '己方攻击系法师每第 3 次普攻触发强化连锁闪电（替代普通雷魔法的连锁）；「雷鸣」与雷暴柱的落雷命中时也触发，每道最多触发一条连锁。',
    }),
    commanderSkill: Object.freeze({
      name: '特斯拉雷暴柱',
      cooldown: '冷却 30s',
      effect: '锁定施放时敌方兵力最密集的区域，连续降下 4 道落雷，每道造成 14 点范围伤害并使命中目标麻痹 0.6 秒。',
    }),
    counterplay: '避免大军扎堆抱团，用分散的骑兵突袭或远程弓手优先击杀其法师核心。',
    affinity: Object.freeze({
      magicElement: MagicElement.Thunder,
      magicNote: '自动分配时，麾下法师统一使用雷魔法，命中后波及附近敌军；每第 3 次普攻的连锁还能多弹射一名敌军。',
      weaponName: '高压电弧法杖',
      weaponTag: '雷电附魔',
      weaponBonus: '连锁优先选择尚未被本次落雷命中的附近敌军，不会重复弹向同一目标。',
    }),
    stats: Object.freeze({ offense: 86, defense: 50, tempo: 46, control: 82, chaos: 64 }),
    specialization: Object.freeze({
      plan: '等敌方聚拢再落雷，用连锁波及轰炸范围外的单位。',
      core: '连锁最多弹射 2 名敌军，每次造成原始命中伤害的 60%',
      synergy: '雷暴天气下，雷暴柱额外落雷 2 次',
      tradeoff: '攻击系法师移动速度 −20%',
    }),
    avatar: Object.freeze({
      bg: '#1c1235',
      glow: '#a78bfa',
      skin: '#eed0b8',
      hair: '#f8fafc',
      eye: '#67e8f9',
      armor: '#5b21b6',
      trim: '#c4b5fd',
      headgear: 'teslaCoils',
      beard: 'mustache',
      accentItem: 'goggles',
    }),
    emblem: Object.freeze({
      name: '高压线圈徽',
      shape: 'diamond',
      motif: 'coil',
    }),
  }),
  Object.freeze({
    id: 'draco',
    code: '14',
    title: '天空暴君',
    name: '德拉科',
    fullName: '天空暴君·德拉科',
    faction: 'arcane',
    color: '#c026d3',
    accent: '#f5d0fe',
    darkColor: '#701a75',
    colorName: '龙焰品红',
    specialtyRole: Role.DragonRider,
    specialtyLabel: '龙骑制空',
    roleWeights: Object.freeze({
      [Role.Shield]: 15,
      [Role.Cavalry]: 0,
      [Role.Bow]: 20,
      [Role.Mage]: 0,
      [Role.DragonRider]: 65,
    }),
    doctrine: Doctrine.Dragon,
    doctrineLabel: '制空',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.DragonRage, Strategy.AirControl, Strategy.Hurricane]),
    personality: '极度傲慢、看不起一切在地上爬的兵种',
    bio: '自封天空之主的龙裔贵族，连走路都嫌鞋子沾灰。他宁愿花费双倍精力供养龙群，也不屑于跟地面上的步兵讲任何战术——因为在他看来，俯视才是唯一的礼仪。',
    quote: '“地面上的蝼蚁，连抬头看我的资格都没有。”',
    passiveSkill: Object.freeze({
      name: '天空霸权',
      tag: '常驻被动',
      effect: '己方龙骑在空战中击杀敌方龙骑时，立即完成下一次空战攻击的装填。',
    }),
    commanderSkill: Object.freeze({
      name: '龙威俯冲',
      cooldown: '冷却 32s',
      effect: '结束己方龙骑当前的空战交锋，立即让它们同步俯冲吐息；被命中的地面敌军恐惧停顿 1 秒。没有龙骑时无法施放。',
    }),
    counterplay: '用「强弩」和「制空」让龙群付出争空的代价；一旦它们转入俯冲，就用地面部队压城。',
    affinity: Object.freeze({
      magicElement: MagicElement.Fire,
      magicNote: '在群龙转入俯冲前用火魔法增攻，把伤害集中到同一波吐息。',
      weaponName: '炽焰龙枪',
      weaponTag: '炎息特化',
      weaponBonus: '俯冲吐息使目标护甲降低 15%，持续 4 秒；重复命中刷新时长。',
    }),
    stats: Object.freeze({ offense: 94, defense: 54, tempo: 64, control: 70, chaos: 58 }),
    specialization: Object.freeze({
      plan: '靠低费龙骑夺取空优，再让群龙同步俯冲清线。',
      core: '龙骑招募消耗 −2 人口',
      synergy: '龙威俯冲触发的吐息范围 +30%',
      tradeoff: '盾兵和骑兵招募消耗各 +1 人口',
    }),
    avatar: Object.freeze({
      bg: '#2c0f30',
      glow: '#e879f9',
      skin: '#e8c4be',
      hair: '#4a044e',
      eye: '#fef08a',
      armor: '#86198f',
      trim: '#f0abfc',
      headgear: 'dragonCrown',
      beard: 'none',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '炎翼龙冠徽',
      shape: 'kite',
      motif: 'dragonCrown',
    }),
  }),
  Object.freeze({
    id: 'freya',
    code: '15',
    title: '驯龙女武神',
    name: '芙蕾雅',
    fullName: '驯龙女武神·芙蕾雅',
    faction: 'arcane',
    color: '#ec4899',
    accent: '#fbcfe8',
    darkColor: '#831843',
    colorName: '蔷薇霞粉',
    specialtyRole: Role.DragonRider,
    specialtyLabel: '空骑协同',
    roleWeights: Object.freeze({
      [Role.Shield]: 0,
      [Role.Cavalry]: 30,
      [Role.Bow]: 0,
      [Role.Mage]: 20,
      [Role.DragonRider]: 50,
    }),
    mageFocus: '回复系',
    doctrine: Doctrine.Dragon,
    doctrineLabel: '制空',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.AirControl, Strategy.AllAttack, Strategy.HolyHeal]),
    personality: '英气果断、专打空优压制与精准俯冲收割',
    bio: '空骑联合军团的传奇女统帅，将天空的飞龙与地面的铁骑练成了一套严丝合缝的猎杀机器。一旦目标被她的龙骑掠过标记，地面骑兵就会在眨眼间完成终结。',
    quote: '“制空权归我，你的后排一个都别想活。”',
    passiveSkill: Object.freeze({
      name: '空骑协同',
      tag: '常驻被动',
      effect: '龙骑俯冲命中的地面敌军被标记 4 秒。己方骑兵首次命中该敌军时消耗标记并触发额外伤害；同一标记只能被消耗一次。',
    }),
    commanderSkill: Object.freeze({
      name: '女武神天降',
      cooldown: '冷却 30s',
      effect: '需要至少各有 1 名己方龙骑与骑兵在场。离敌方前线最近的一名己方龙骑提前俯冲，命中后施加延长的标记；己方骑兵优先追击被标记的地面目标。',
    }),
    counterplay: '尽量拆散她的空地联动，优先点杀龙骑或利用「冰矢」减速骑兵避免被秒。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '用风魔法推开未被标记的前排，为骑兵追击清出路线。',
      weaponName: '天翼破风长枪',
      weaponTag: '空袭标枪',
      weaponBonus: '消耗标记并击杀目标时，该骑兵回复 10 点生命。',
    }),
    stats: Object.freeze({ offense: 88, defense: 52, tempo: 82, control: 68, chaos: 36 }),
    specialization: Object.freeze({
      plan: '等地面骑兵接近，再让龙骑俯冲标记，给骑兵留足收割时间。',
      core: '骑兵消耗标记的一击伤害 +45%',
      synergy: '女武神天降施加的标记持续 6 秒',
      tradeoff: '龙骑对地面单位的直接伤害 −15%',
    }),
    avatar: Object.freeze({
      bg: '#2c1020',
      glow: '#f472b6',
      skin: '#f6d2be',
      hair: '#f472b6',
      eye: '#fdf2f8',
      armor: '#be185d',
      trim: '#fbcfe8',
      headgear: 'valkyrieWings',
      beard: 'none',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '天翼誓约徽',
      shape: 'kite',
      motif: 'wings',
    }),
  }),
  Object.freeze({
    id: 'merlin',
    code: '16',
    title: '星界占星师',
    name: '梅林',
    fullName: '星界占星师·梅林',
    faction: 'arcane',
    color: '#6366f1',
    accent: '#c7d2fe',
    darkColor: '#312e81',
    colorName: '星穹靛蓝',
    specialtyRole: Role.Mage,
    specialtyLabel: '防御系法龙',
    roleWeights: Object.freeze({
      [Role.Shield]: 20,
      [Role.Cavalry]: 0,
      [Role.Bow]: 0,
      [Role.Mage]: 40,
      [Role.DragonRider]: 40,
    }),
    mageFocus: '防御系',
    doctrine: Doctrine.Dragon,
    doctrineLabel: '制空',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.MagicShield, Strategy.Thunder, Strategy.DragonRage]),
    personality: '神秘莫测、喜欢用高费法术与空军打后期碾压',
    bio: '端坐于星象塔顶的古老大贤者，永远在羊皮卷上推演着战场中线的星轨。一旦他降下星界法阵，法阵内的友军便如同得到星辰庇护，越往后拖他的统治力越强。',
    quote: '“星象已定，三分钟后你的防线将化为灰烬。”',
    passiveSkill: Object.freeze({
      name: '星辉庇佑',
      tag: '常驻被动',
      effect: '对局每满 40 秒积累 1 层星辉，最多 4 层。所有己方法师与龙骑共享这些层数，新入场的单位也受益。',
    }),
    commanderSkill: Object.freeze({
      name: '星辰法阵',
      cooldown: '冷却 22s',
      effect: '在战场中线建立持续 6 秒的星界法阵：阵内己方法师和龙骑攻速 +30%，每名单位首次入阵时获得一面星辉护盾，离开法阵时失去此护盾。',
    }),
    counterplay: '趁前期高费成型慢积极施压，法阵出现时可通过拉扯或范围技能避免在他增益区内硬拼。',
    affinity: Object.freeze({
      magicElement: MagicElement.Ice,
      magicNote: '用冰魔法拖慢进攻者，使法师和龙骑能留在法阵内作战。',
      weaponName: '星穹魔导杖',
      weaponTag: '奥术冰焰',
      weaponBonus: '阵内法师的第一次普攻使目标减速 20%，持续 2 秒；每座法阵对每名法师限一次。',
    }),
    stats: Object.freeze({ offense: 82, defense: 66, tempo: 38, control: 90, chaos: 44 }),
    specialization: Object.freeze({
      plan: '先用魔盾撑过慢成型期；星辉越多，越适合在中线立阵决战。',
      core: '每层星辉使己方法师与龙骑伤害 +5%',
      synergy: '星界法阵提供 20 点基础护盾，每层星辉再加 5 点',
      tradeoff: '法师和龙骑训练时间 +20%',
    }),
    avatar: Object.freeze({
      bg: '#141736',
      glow: '#818cf8',
      skin: '#e7c9b4',
      hair: '#e2e8f0',
      eye: '#c7d2fe',
      armor: '#3730a3',
      trim: '#fde047',
      headgear: 'wizardHat',
      beard: 'longBeard',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '星轨八芒徽',
      shape: 'round',
      motif: 'star',
    }),
  }),

  // 五、奇招怪杰与极端博弈系
  Object.freeze({
    id: 'ug',
    code: '17',
    title: '巨魔驯兽师',
    name: '乌格',
    fullName: '巨魔驯兽师·乌格',
    faction: 'wildcard',
    color: '#a16207',
    accent: '#fde047',
    darkColor: '#451a03',
    colorName: '泥沼赭棕',
    specialtyRole: Role.Shield,
    specialtyLabel: '巨魔召唤',
    roleWeights: Object.freeze({
      [Role.Shield]: 45,
      [Role.Cavalry]: 0,
      [Role.Bow]: 20,
      [Role.Mage]: 35,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '回复系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '进攻',
    strategies: Object.freeze([Strategy.SummonTroll, Strategy.HolyHeal, Strategy.AllAttack]),
    personality: '疯癫乐子人、人生唯一目标就是把巨魔拍你脸上',
    bio: '不知从哪个山洞里拐来一堆巨型巨魔的狂人驯兽师，他打仗不为领土也不为荣誉，只喜欢坐在前排看台边拍大腿狂笑——尤其是看到敌方弓手被巨魔一把拎起来扔回城墙的时候。',
    quote: '“哈哈哈！快看你的弓手被扔回城墙啦！”',
    passiveSkill: Object.freeze({
      name: '巨魔之友',
      tag: '常驻被动',
      effect: '己方巨魔把单位投掷命中城堡时，还会对城门附近的敌方单位造成 18 点溅射伤害。',
    }),
    commanderSkill: Object.freeze({
      name: '巨魔狂欢夜',
      cooldown: '冷却 34s',
      effect: '令在场的己方巨魔狂暴 6 秒：遇到可抓取目标会优先投掷；没有合适目标则继续挥击。',
    }),
    counterplay: '巨魔挥击慢，尽量让弓手和可抓取的单位保持距离；狂欢夜开始时用「冰矢」拖过投掷窗口。',
    affinity: Object.freeze({
      magicElement: MagicElement.Poison,
      magicNote: '投掷落点留下持续 3 秒的毒泥，对踩入的敌军施毒。',
      weaponName: '毒刺巨魔棒',
      weaponTag: '剧毒重击',
      weaponBonus: '狂欢夜中的投掷优先抓取中了毒的近身敌军。',
    }),
    stats: Object.freeze({ offense: 76, defense: 72, tempo: 42, control: 64, chaos: 92 }),
    specialization: Object.freeze({
      plan: '先攒巨魔，等敌军靠近己方巨魔时开狂欢夜，拿它们砸城门。',
      core: '巨魔投掷距离 +30%',
      synergy: '狂欢夜期间，巨魔两次投掷的最短间隔 −40%',
      tradeoff: '巨魔普通挥击的间隔 +25%',
    }),
    avatar: Object.freeze({
      bg: '#24180c',
      glow: '#ca8a04',
      skin: '#b7c48b',
      hair: '#3f2e1f',
      eye: '#fde047',
      armor: '#713f12',
      trim: '#facc15',
      headgear: 'boneHorns',
      beard: 'wildBeard',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '蛮力巨棒徽',
      shape: 'square',
      motif: 'club',
    }),
  }),
  Object.freeze({
    id: 'jack',
    code: '18',
    title: '风暴赌徒',
    name: '杰克',
    fullName: '风暴赌徒·杰克',
    faction: 'wildcard',
    color: '#06b6d4',
    accent: '#a5f3fc',
    darkColor: '#155e75',
    colorName: '飓浪青蓝',
    specialtyRole: Role.DragonRider,
    specialtyLabel: '天气豪赌',
    roleWeights: Object.freeze({
      [Role.Shield]: 0,
      [Role.Cavalry]: 30,
      [Role.Bow]: 35,
      [Role.Mage]: 0,
      [Role.DragonRider]: 35,
    }),
    doctrine: Doctrine.Dragon,
    doctrineLabel: '制空',
    postureLabel: '随机切换',
    strategies: Object.freeze([Strategy.Hurricane, Strategy.Thunder, Strategy.ArrowRain]),
    personality: '嘻嘻哈哈、爱借天气和风向梭哈翻盘',
    bio: '流浪七海的疯狂赌棍，腰间挂着三颗永远停不下来的天气骰子。没人知道他下一秒会招来陨石雨还是龙卷风，包括他自己——但他偏偏最享受这种生死看淡的混乱狂欢。',
    quote: '“刮风了？正好，老子全压这一波！”',
    passiveSkill: Object.freeze({
      name: '顺风加注',
      tag: '天气触发',
      effect: '天气改变时获得人口，并从移动速度 +20%、伤害 +20%、每名己方单位获得 15 点护盾中随机获得一项，持续 6 秒；新结果替换旧结果。',
    }),
    commanderSkill: Object.freeze({
      name: '老天爷掷骰',
      cooldown: '冷却 22s',
      effect: '在雷暴、陨石雨和龙卷风中随机抽取一种与当前不同的天气，持续 8 秒，然后恢复先前天气。施放时触发一次顺风加注，恢复天气时不再触发。',
    }),
    counterplay: '保持阵容均衡，在天气稳定时压制他。见到骰子改变天气，先看他抽到的是护盾、加速还是增伤。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '在陨石雨或龙卷风中用风魔法打乱敌军走位，争取让天气伤害命中。',
      weaponName: '风暴弯刀 & 命运骰',
      weaponTag: '随机附魔',
      weaponBonus: '每次掷骰后，当时在场的己方单位下一次普攻随机附加火、冰或毒特效之一。',
    }),
    stats: Object.freeze({ offense: 72, defense: 48, tempo: 68, control: 60, chaos: 100 }),
    specialization: Object.freeze({
      plan: '备一支混编军再掷骰，按抽到的增益决定追击、换血还是守线。',
      core: '每次自然变天获得 12 点可用人口',
      synergy: '统帅技主动变天时获得 18 点可用人口',
      tradeoff: '天气连续 12 秒未变后，人口池回复速度 −20%，直至下次变天',
    }),
    avatar: Object.freeze({
      bg: '#0a252d',
      glow: '#22d3ee',
      skin: '#e8c09c',
      hair: '#1e293b',
      eye: '#67e8f9',
      armor: '#0e7490',
      trim: '#fde047',
      headgear: 'tricorn',
      beard: 'mustache',
      accentItem: 'eyepatch',
    }),
    emblem: Object.freeze({
      name: '命运骰子徽',
      shape: 'diamond',
      motif: 'dice',
    }),
  }),
  Object.freeze({
    id: 'zero',
    code: '19',
    title: '千面模仿者',
    name: '零',
    fullName: '千面模仿者·零',
    faction: 'wildcard',
    color: '#94a3b8',
    accent: '#f1f5f9',
    darkColor: '#334155',
    colorName: '镜银幻灰',
    specialtyRole: 'dynamic',
    specialtyLabel: '全兵种反制',
    roleWeights: Object.freeze({
      [Role.Shield]: 20,
      [Role.Cavalry]: 20,
      [Role.Bow]: 20,
      [Role.Mage]: 20,
      [Role.DragonRider]: 20,
    }),
    mageFocus: '全系自适应',
    dynamicRoles: true,
    doctrine: 'dynamic',
    doctrineLabel: '动态切换',
    postureLabel: '动态反制',
    strategies: Object.freeze([Strategy.IronWall, Strategy.IronCavalry, Strategy.Thunder]),
    dynamicStrategies: true,
    personality: '阴阳怪气、专门扫描玩家阵容并出克制兵种',
    bio: '没有人见过镜面面具下的真实面孔，只知道他像一面冷冰冰的魔镜。你堆盾兵他就雷鸣轰炸，你攒弓手他就铁骑冲脸，甚至连你刚丢出的策略都会在三秒后被他原样奉还。',
    quote: '“哟，还在玩那套？我早就替你想好解法了。”',
    passiveSkill: Object.freeze({
      name: '战术扫描',
      tag: '常驻被动',
      effect: '每 15 秒扫描敌方场上数量最多的兵种，选择一个克制兵种供下一轮训练；并列时沿用上次结果，尚无结果则保持均衡出兵。',
    }),
    commanderSkill: Object.freeze({
      name: '镜像窃取',
      cooldown: '冷却 20s',
      effect: '复制敌方过去 10 秒内最后释放的策略（统帅技和复制出来的策略除外）。没有可复制的策略时，立即完成 1 名正在训练的克制兵种单位；两种条件都不满足时不可施放。',
    }),
    counterplay: '避免单一兵种无脑爆兵，多用混编阵容与低价值假动作骗他抄错作业。',
    affinity: Object.freeze({
      magicElement: 'dynamic',
      magicNote: '元素随扫描结果切换，保持到下一次有效扫描。',
      weaponName: '镜影幻刃',
      weaponTag: '属性同调',
      weaponBonus: '被选中的克制兵种只对上次扫描锁定的敌方兵种额外造成 15% 伤害。',
    }),
    stats: Object.freeze({ offense: 70, defense: 70, tempo: 66, control: 92, chaos: 86 }),
    specialization: Object.freeze({
      plan: '根据上一次扫描组织克制兵，等对手交出值得复制的策略再反手。',
      core: '最新扫描选中的克制兵种训练时间 −25%',
      synergy: '复制策略只花原人口消耗的 50%（向上取整）',
      tradeoff: '有扫描结果时，其余兵种训练时间 +15%',
    }),
    avatar: Object.freeze({
      bg: '#161b24',
      glow: '#cbd5e1',
      skin: '#cbd5e1',
      hair: '#0f172a',
      eye: '#38bdf8',
      armor: '#334155',
      trim: '#f8fafc',
      headgear: 'hoodMask',
      beard: 'none',
      accentItem: 'twinEye',
    }),
    emblem: Object.freeze({
      name: '千面镜影徽',
      shape: 'round',
      motif: 'mask',
    }),
  }),
  Object.freeze({
    id: 'ares',
    code: '20',
    title: '绝境狂战王',
    name: '阿瑞斯',
    fullName: '绝境狂战王·阿瑞斯',
    faction: 'wildcard',
    color: '#dc2626',
    accent: '#fca5a5',
    darkColor: '#450a0a',
    colorName: '血怒暗红',
    specialtyRole: Role.Cavalry,
    specialtyLabel: '残血狂战',
    roleWeights: Object.freeze({
      [Role.Shield]: 30,
      [Role.Cavalry]: 35,
      [Role.Bow]: 0,
      [Role.Mage]: 0,
      [Role.DragonRider]: 35,
    }),
    doctrine: Doctrine.Rush,
    doctrineLabel: '快攻',
    postureLabel: '全军进攻',
    strategies: Object.freeze([Strategy.AllAttack, Strategy.Recruit, Strategy.SummonTroll]),
    personality: '偏执嗜血、城堡血越少越兴奋，狂热期战神',
    bio: '只在绝望中露出狰狞笑容的战争疯子。城墙越是残破、局势越是凶险，他麾下的士兵就越发狂热不知疼痛——想赢他，绝不能只是慢吞吞地磨到残血。',
    quote: '“城墙快塌了？太好了，这才是真正的决战！”',
    passiveSkill: Object.freeze({
      name: '越战越狂',
      tag: '常驻被动',
      effect: '以城堡当前缺失的生命计算怒意，每缺失满 10% 获得 1 层；城堡回血时会失去对应层数。',
    }),
    commanderSkill: Object.freeze({
      name: '血怒狂热',
      cooldown: '城堡生命 ≤ 30% 时可用 · 冷却 35s',
      effect: '开启持续 10 秒的血怒狂热：全军免疫击退与减速，普攻对敌方单位造成伤害时可吸血。城堡回到 30% 以上也不会提前结束本次狂热。',
    }),
    counterplay: '城堡生命降至 30% 或更低时更容易被攻破。若无法一波终结，逼出血怒狂热后先撤兵，等吸血窗口结束再进场。',
    affinity: Object.freeze({
      magicElement: MagicElement.Fire,
      magicNote: '在血怒狂热开启后叠上火魔法增攻，借更高的普攻伤害抬升吸血量。',
      weaponName: '血焰双斧',
      weaponTag: '狂燃斩击',
      weaponBonus: '血怒狂热期间，生命低于一半的己方近战单位普攻附带 4 点火伤，计入吸血。',
    }),
    stats: Object.freeze({ offense: 98, defense: 44, tempo: 90, control: 26, chaos: 84 }),
    specialization: Object.freeze({
      plan: '保住能反打的近战部队，城堡进入血线后开狂热决战。',
      core: '每层怒意使全军攻击力 +5%',
      synergy: '血怒狂热期间，普攻伤害的 15% 转为吸血',
      tradeoff: '城堡生命 ≤ 30% 时，城堡受到的伤害 +15%',
    }),
    avatar: Object.freeze({
      bg: '#2b0909',
      glow: '#ef4444',
      skin: '#d9a48c',
      hair: '#1c1917',
      eye: '#ff2d2d',
      armor: '#7f1d1d',
      trim: '#f87171',
      headgear: 'warHorns',
      beard: 'fullBeard',
      accentItem: 'scar',
    }),
    emblem: Object.freeze({
      name: '血怒双斧徽',
      shape: 'kite',
      motif: 'axe',
    }),
  }),
  // 六、经典双兵种协同组合（补充）
  Object.freeze({
    id: 'brokk',
    code: '21',
    title: '巨岩驯魔帅',
    name: '布鲁克',
    fullName: '巨岩驯魔帅·布鲁克',
    faction: 'fortress',
    color: '#78716c',
    accent: '#e7e5e4',
    darkColor: '#292524',
    colorName: '花岗岩灰',
    specialtyRole: Role.Shield,
    specialtyLabel: '巨魔 + 盾兵',
    roleWeights: Object.freeze({
      [Role.Shield]: 100,
      [Role.Cavalry]: 0,
      [Role.Bow]: 0,
      [Role.Mage]: 0,
      [Role.DragonRider]: 0,
    }),
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御→进攻',
    strategies: Object.freeze([Strategy.SummonTroll, Strategy.IronWall, Strategy.Fortify]),
    personality: '把巨魔当战友，盾兵跟不上时宁可勒住巨魔等人',
    bio: '山岩氏族的盾卫教头，也是唯一能让巨魔乖乖听号令排队推进的统帅。他的战术简单粗暴却极度致命：盾兵在前吸收一切箭矢，巨魔从后排冲出把对手连人带阵甩回城墙。',
    quote: '“举起方盾，巨魔开路——今天我们要把对面连城一起推平！”',
    passiveSkill: Object.freeze({
      name: '盾魔共生',
      tag: '常驻被动',
      effect: '每只己方巨魔与其周围 36 范围内的己方盾兵互相庇护：盾兵为巨魔提供减伤，巨魔为盾兵提供抗击退。同一盾兵的抗击退不可叠加。',
    }),
    commanderSkill: Object.freeze({
      name: '重盾唤魔阵',
      cooldown: '冷却 36s',
      effect: '在己方盾兵最密集的一处免费召唤 1 只重装巨魔，并为它附近的盾兵回复 20 点生命；场上没有己方盾兵时不可施放。',
    }),
    counterplay: '把巨魔与盾兵拆开，或先用「雷鸣」打掉周围的盾兵；一旦脱离共生范围，巨魔就没有减伤。',
    affinity: Object.freeze({
      magicElement: MagicElement.Earth,
      magicNote: '用土墙保护抱团的盾魔阵侧翼，减少阵形被绕开的机会。',
      weaponName: '巨魔图腾盾',
      weaponTag: '岩魔重盾',
      weaponBonus: '在共生范围内，盾兵格挡箭矢时，最近的己方巨魔下一次挥击伤害 +15%；不可叠加。',
    }),
    stats: Object.freeze({ offense: 68, defense: 96, tempo: 34, control: 60, chaos: 72 }),
    specialization: Object.freeze({
      plan: '先让盾兵成团，再把巨魔召到盾阵里一起推线。',
      core: '巨魔附近每名盾兵使巨魔承伤 −4%，最多 −24%',
      synergy: '巨魔附近的盾兵被击退距离 −60%',
      tradeoff: '附近没有盾兵的巨魔移动速度 −20%',
    }),
    avatar: Object.freeze({
      bg: '#211f1d',
      glow: '#a8a29e',
      skin: '#c9a68c',
      hair: '#44403c',
      eye: '#f5f5f4',
      armor: '#57534e',
      trim: '#d6d3d1',
      headgear: 'trollMask',
      beard: 'fullBeard',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '盾魔图腾徽',
      shape: 'kite',
      motif: 'trollShield',
    }),
  }),
  Object.freeze({
    id: 'huoqu',
    code: '22',
    title: '游骑箭督',
    name: '霍去',
    fullName: '游骑箭督·霍去',
    faction: 'blitz',
    color: '#f59e0b',
    accent: '#fef3c7',
    darkColor: '#78350f',
    colorName: '鎏金琥珀',
    specialtyRole: Role.Cavalry,
    specialtyLabel: '骑兵 + 弓兵',
    roleWeights: Object.freeze({
      [Role.Shield]: 0,
      [Role.Cavalry]: 50,
      [Role.Bow]: 50,
      [Role.Mage]: 0,
      [Role.DragonRider]: 0,
    }),
    doctrine: Doctrine.Rush,
    doctrineLabel: '快攻',
    postureLabel: '进攻↔撤退',
    strategies: Object.freeze([Strategy.IronCavalry, Strategy.StrongBow, Strategy.ArrowRain]),
    personality: '不争骑兵先到还是弓手先射，只要求枪尖和箭头认准同一个人',
    bio: '边关最负盛名的骑射都尉，最擅长把骑兵的闪电冲击与弓手的密集掩射编织成连环杀局。他从不让任何一支兵种孤军深入，总是箭雨先到、铁骑随后收割。',
    quote: '“箭雨遮天之际，便是铁骑破阵之时！”',
    passiveSkill: Object.freeze({
      name: '骑射连环',
      tag: '常驻被动',
      effect: '己方骑兵冲锋命中时给目标施加 3 秒破阵标记，弓手优先攻击射程内有标记的目标；同一目标再次被冲锋命中时刷新标记。',
    }),
    commanderSkill: Object.freeze({
      name: '铁骑掩射',
      cooldown: '冷却 26s',
      effect: '骑兵在 5 秒内冲锋时无视盾牌阻挡；窗口内第一名骑兵打出破阵标记时，射程内的己方弓手立刻齐射一轮。',
    }),
    counterplay: '开掩射时用「冰矢」截停骑兵，或用龙骑逼退弓手，让骑兵和弓手无法同时摸到同一目标。',
    affinity: Object.freeze({
      magicElement: MagicElement.Wind,
      magicNote: '风魔法能推开未被标记的挡路单位；把主目标留在弓手射程内。',
      weaponName: '胡骑复合弓 & 轻骑弯刀',
      weaponTag: '骑射协同',
      weaponBonus: '弓手击杀带破阵标记的目标后，下一次装填时间缩短 30%；不可叠加。',
    }),
    stats: Object.freeze({ offense: 88, defense: 44, tempo: 92, control: 72, chaos: 40 }),
    specialization: Object.freeze({
      plan: '弓手进入射程后再让骑兵先打标，让齐射落在同一个目标上。',
      core: '弓手对破阵标记目标伤害 +30%',
      synergy: '掩射窗口内施加的破阵标记持续 5 秒',
      tradeoff: '骑兵对城堡直接伤害 −20%',
    }),
    avatar: Object.freeze({
      bg: '#2a1c08',
      glow: '#fbbf24',
      skin: '#e8c19a',
      hair: '#1c1917',
      eye: '#fef3c7',
      armor: '#b45309',
      trim: '#fde68a',
      headgear: 'nomadHelm',
      beard: 'mustache',
      accentItem: 'feather',
    }),
    emblem: Object.freeze({
      name: '双翼骑弓徽',
      shape: 'diamond',
      motif: 'bowLance',
    }),
  }),
  Object.freeze({
    id: 'liguang',
    code: '23',
    title: '铁壁箭阵官',
    name: '李广',
    fullName: '铁壁箭阵官·李广',
    faction: 'volley',
    color: '#10b981',
    accent: '#a7f3d0',
    darkColor: '#064e3b',
    colorName: '军旗碧绿',
    specialtyRole: Role.Bow,
    specialtyLabel: '弓兵 + 盾兵',
    roleWeights: Object.freeze({
      [Role.Shield]: 50,
      [Role.Cavalry]: 0,
      [Role.Bow]: 50,
      [Role.Mage]: 0,
      [Role.DragonRider]: 0,
    }),
    doctrine: Doctrine.Volley,
    doctrineLabel: '箭雨',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.IronWall, Strategy.StrongBow, Strategy.ArrowRain]),
    personality: '严谨稳健、奉行标准步弓协同推进军规',
    bio: '中军步弓营的模范指挥官，把方盾与长弓的配合打磨到了教科书级别。只要前方盾墙岿然不动，后方的密集弓阵就能像永不停歇的骤雨一样慢慢蚕食任何来犯之敌。',
    quote: '“盾立如山，矢发如雨——一步一步碾过去！”',
    passiveSkill: Object.freeze({
      name: '盾墙掩射',
      tag: '常驻被动',
      effect: '弓手处在己方盾兵身后 45 范围内时获得盾后射程加成。盾兵格挡箭矢时，最近的一名盾后弓手立即补射一箭，每名弓手每 3 秒最多触发一次。',
    }),
    commanderSkill: Object.freeze({
      name: '不动步弓阵',
      cooldown: '冷却 28s',
      effect: '令全体己方盾兵原地立盾 5 秒，箭矢格挡率提高至 95%；处在盾后的弓手在效果开始时额外射出一箭。',
    }),
    counterplay: '别用零散箭矢喂出补射。用「雷鸣」或龙骑打击盾后，或者撤出射程等立盾结束。',
    affinity: Object.freeze({
      magicElement: MagicElement.Earth,
      magicNote: '用土墙护住步弓阵侧翼；土墙不能代替盾兵触发盾后加成。',
      weaponName: '制式塔盾 & 军阵长弓',
      weaponTag: '步弓合击',
      weaponBonus: '盾墙掩射触发的补射箭速度 +20%。',
    }),
    stats: Object.freeze({ offense: 74, defense: 80, tempo: 44, control: 82, chaos: 20 }),
    specialization: Object.freeze({
      plan: '让弓手跟紧盾兵，敌方远程开火时立盾，把格挡变成补射。',
      core: '弓手处于盾后时射程 +20%',
      synergy: '立盾期间，盾后弓手的补射间隔下限由 3 秒降至 1.5 秒',
      tradeoff: '弓手离开盾后范围时，受到的远程伤害 +15%',
    }),
    avatar: Object.freeze({
      bg: '#0c261c',
      glow: '#34d399',
      skin: '#e6be9a',
      hair: '#334155',
      eye: '#d1fae5',
      armor: '#047857',
      trim: '#6ee7b7',
      headgear: 'phalanxHelm',
      beard: 'none',
      accentItem: 'none',
    }),
    emblem: Object.freeze({
      name: '盾矢方阵徽',
      shape: 'square',
      motif: 'shieldBow',
    }),
  }),
  Object.freeze({
    id: 'gabriel',
    code: '24',
    title: '圣盾奥术官',
    name: '加百列',
    fullName: '圣盾奥术官·加百列',
    faction: 'arcane',
    color: '#3b82f6',
    accent: '#bfdbfe',
    darkColor: '#1e3a8a',
    colorName: '奥术湛蓝',
    specialtyRole: Role.Mage,
    specialtyLabel: '防御系法师 + 盾兵',
    roleWeights: Object.freeze({
      [Role.Shield]: 50,
      [Role.Cavalry]: 0,
      [Role.Bow]: 0,
      [Role.Mage]: 50,
      [Role.DragonRider]: 0,
    }),
    mageFocus: '防御系',
    doctrine: Doctrine.Guard,
    doctrineLabel: '重装',
    postureLabel: '防御',
    strategies: Object.freeze([Strategy.MagicShield, Strategy.IronWall, Strategy.Thunder]),
    personality: '冷静得近乎刻板，专挑敌人以为盾要撑不住时反击',
    bio: '学院骑士团的奥术总教官，认为纯法师太过脆弱、纯盾兵又缺乏杀伤，唯有将符文塔盾与秘法雷阵合而为一，才是攻守兼备的终极阵列。',
    quote: '“盾牌挡下剑锋，奥术终结一切。”',
    passiveSkill: Object.freeze({
      name: '魔盾共振',
      tag: '常驻被动',
      effect: '己方盾兵携带的「魔盾」或奥术铁幕护盾被伤害打破时，对周围敌军释放一次奥术冲击并击退；护盾到期或被替换时不触发。',
    }),
    commanderSkill: Object.freeze({
      name: '奥术铁幕',
      cooldown: '冷却 30s',
      effect: '为己方盾兵套上基础值 30 点、持续 6 秒的奥术护盾，并激活 5 秒「铁壁」；护盾破裂时同样触发魔盾共振。',
    }),
    counterplay: '在远处用弓箭拆盾，或等护盾到期再接战；不要让多名近战同时围攻一个快破盾的盾兵。',
    affinity: Object.freeze({
      magicElement: MagicElement.Ice,
      magicNote: '用冰魔法拖住已经靠近盾阵的敌军，让破盾冲击命中更多目标。',
      weaponName: '符文塔盾 & 秘法魔导杖',
      weaponTag: '魔盾共鸣',
      weaponBonus: '被奥术冲击命中的敌人移速 −20%，持续 2 秒。',
    }),
    stats: Object.freeze({ offense: 68, defense: 92, tempo: 38, control: 86, chaos: 26 }),
    specialization: Object.freeze({
      plan: '等敌方近战靠近盾阵再套盾，让护盾被打破时的冲击命中他们。',
      core: '盾兵从「魔盾」与奥术铁幕获得的护盾值 +30%',
      synergy: '普通魔盾破裂造成 12 点范围伤害，奥术铁幕破裂造成 20 点',
      tradeoff: '没有护盾时，盾兵受到的法术伤害 +15%',
    }),
    avatar: Object.freeze({
      bg: '#0f1f3d',
      glow: '#60a5fa',
      skin: '#eed0b8',
      hair: '#dbeafe',
      eye: '#bfdbfe',
      armor: '#1d4ed8',
      trim: '#93c5fd',
      headgear: 'paladinHelm',
      beard: 'none',
      accentItem: 'halo',
    }),
    emblem: Object.freeze({
      name: '符文盾杖徽',
      shape: 'round',
      motif: 'shieldStaff',
    }),
  }),
]);

export function getFactionById(id) {
  return COMMANDER_FACTIONS.find((f) => f.id === id) || COMMANDER_FACTIONS[0];
}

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
