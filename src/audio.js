/**
 * Real-sample Web Audio API sound engine + independent BGM loop for Archer Duel 3D.
 *
 * - SFX channel: Web Audio API with multi-variant random pools (no back-to-back repeats),
 *   URL-level buffer deduplication, dynamics compressor, stereo panning, and independent sfxGain.
 * - BGM channel: Dedicated looping HTMLAudioElement controlled exclusively by setBgmEnabled(),
 *   completely independent from SFX mute (setMuted()).
 */

import { GAME_WIDTH, WeatherKind } from './constants.js';

const sfxUrl = (file) => `./assets/sfx/${file}`;
const BGM_PLAYLIST = [
  sfxUrl('bgm_1.mp3'),
  sfxUrl('bgm_2.mp3'),
  sfxUrl('bgm_3.mp3'),
  sfxUrl('bgm_4.mp3'),
  sfxUrl('bgm_5.mp3'),
  sfxUrl('bgm_6.mp3'),
  sfxUrl('bgm_7.mp3'),
  sfxUrl('bgm_8.mp3'),
];
const SFX_MAX_GAIN = 0.92;
const DEFAULT_SFX_VOLUME = 1.0;
const DEFAULT_BGM_VOLUME = 0.65;

const RATE_LIMIT_MS = {
  arrow_release: 60,
  arrow_draw: 95,
  hit: 55,
  headshot: 85,
  shield_block: 70,
  hoofbeat: 360,
  charge_shout: 1400,
  explosion: 85,
  crater: 120,
  thunder: 450,
  lightning: 260,
  heal: 160,
  ward: 180,
  strategy: 180,
  catapult_fire: 200,
  dragon_fire: 220,
  dragon_swoop: 320,
  dragon_slayer: 400,
  unit_die: 80,
  castle_hit: 110,
  round_win: 800,
  game_over: 800,
  volley_boost: 240,
  castle_fire_rain: 240,
  gust_shift: 240,
  rain: 4000,
  magic_cast: 150,
  element_impact: 200,
  troll_attack: 2800,
  earth_rumble: 4000,
  role_level_up: 400,
  role_level_up_2: 400,
  role_level_up_3: 400,
  weather_clear: 1800,
  weather_rain: 2000,
  weather_storm: 2000,
  weather_meteor: 2000,
  weather_snow: 2000,
  weather_tornado: 2000,
  weather_dragon: 2500,
  weather_earthquake: 2500,
  airdrop_incoming: 2000,
  airdrop_land: 1000,
  airdrop_captured: 1000,
  upgrade_done: 350,
  recruit_start: 110,
  craftsman_repair: 800,
  ice_freeze: 240,
  poison_apply: 300,
  troll_ram: 400,
  cover_break: 350,
  catapult_destroy: 600,
  boss_swoop_telegraph: 1200,
  boss_swoop_dive: 1000,
  boss_swoop_lift: 800,
  boss_breath_windup: 1000,
  boss_death_roar: 2000,
  tornado_spawn: 1000,
  tornado_lift: 320,
  meteor_fall: 260,
  stand_throw: 450,
  troll_grab_throw: 450,
  troll_slam: 450,
  earth_wall_rise: 500,
  dragon_rider_dive: 420,
  cavalry_impact: 240,
  mage_shield_cast: 320,
  priest_buff: 360,
  forest_sign_fly: 1500,
  forest_sign_break: 800,
  cleanse: 250,
  ice_thaw: 220,
  dragon_grab: 350,
  dragon_land: 280,
  stand_land: 1200,
  dragon_fire_impact: 350,
  strategy_strong_bow: 300,
  strategy_fire_arrow: 300,
  strategy_iron_wall: 300,
  strategy_iron_cavalry: 500,
  strategy_holy_heal: 500,
  strategy_magic_shield: 500,
  strategy_dragon_rage: 600,
  strategy_air_control: 400,
  strategy_recruit: 500,
  strategy_fortify: 500,
  strategy_recover: 500,
  strategy_all_attack: 600,
  strategy_hurricane: 600,
  strategy_arrow_rain: 400,
  strategy_thunder: 600,
  strategy_ice_arrow: 350,
  strategy_poison_arrow: 350,
  strategy_summon_troll: 800,
  strategy_repair: 300,
  strategy_rain_dance: 1200,
  strategy_ambush: 300,
  strategy_stakes: 300,
  strategy_dragon_harpoon: 350,
  strategy_fire_wall: 600,
  strategy_earth_shift: 1200,
  strategy_sky_punish: 800,
  cmd_shield: 400,
  cmd_sanctuary: 600,
  cmd_fortify: 500,
  cmd_awaken: 800,
  cmd_snipe: 300,
  cmd_fire_wall: 600,
  cmd_freeze: 400,
  cmd_poison_cloud: 500,
  cmd_charge: 600,
  cmd_recruit: 600,
  cmd_blitz: 500,
  cmd_wind: 600,
  cmd_thunder: 500,
  cmd_dragon_dive: 700,
  cmd_star_circle: 600,
  cmd_troll_frenzy: 700,
  cmd_dice: 400,
  cmd_mirror: 500,
  cmd_blood_rage: 700,
  cmd_phalanx: 450,
  cmd_arcane_curtain: 550,
};

const EXPLOSION_POOL = [
  sfxUrl('explosion_1.mp3'),
  sfxUrl('explosion_2.mp3'),
  sfxUrl('explosion_3.mp3'),
  sfxUrl('explosion_4.mp3'),
];

const SFX_CONFIG = {
  arrow_draw:    { url: sfxUrl('arrow_draw.mp3'), gain: 0.45, jitter: 0.06 },
  arrow_release: {
    urls: [
      sfxUrl('arrow_release_1.mp3'),
      sfxUrl('arrow_release_2.mp3'),
      sfxUrl('arrow_release_3.mp3'),
      sfxUrl('arrow_release_4.mp3'),
    ],
    gain: 0.65,
    jitter: 0.08,
  },
  hit:           { url: sfxUrl('hit.mp3'),           gain: 0.72, jitter: 0.08 },
  headshot:      { url: sfxUrl('headshot.mp3'),      gain: 0.80, jitter: 0.04 },
  shield_block:  {
    urls: [
      sfxUrl('shield_block_1.mp3'),
      sfxUrl('shield_block_2.mp3'),
      sfxUrl('shield_block_3.mp3'),
    ],
    gain: 0.85,
    jitter: 0.07,
  },
  hoofbeat:      { url: sfxUrl('hoofbeat.mp3'),      gain: 0.56, jitter: 0.08 },
  charge_shout:  { url: sfxUrl('charge_shout.mp3'),  gain: 0.55, jitter: 0.06 },
  explosion:     { urls: EXPLOSION_POOL,             gain: 0.90, jitter: 0.05 },
  crater:        {
    urls: [
      sfxUrl('crater_1.mp3'),
      sfxUrl('crater_2.mp3'),
      sfxUrl('crater_3.mp3'),
      sfxUrl('crater_4.mp3'),
    ],
    gain: 0.78,
    jitter: 0.04,
  },
  thunder:       { url: sfxUrl('thunder.mp3'),       gain: 0.75, jitter: 0.03 },
  lightning:     { url: sfxUrl('lightning.mp3'),     gain: 0.82, jitter: 0.04 },
  heal:          { url: sfxUrl('heal.mp3'),          gain: 0.62, jitter: 0.03 },
  ward:          { url: sfxUrl('ward.mp3'),          gain: 0.60, jitter: 0.03 },
  strategy:      { url: sfxUrl('strategy.mp3'),      gain: 0.58, jitter: 0.04 },
  catapult_fire: { url: sfxUrl('catapult_fire.mp3'), gain: 0.82, jitter: 0.04 },
  dragon_fire:   {
    urls: [
      sfxUrl('dragon_fire.mp3'),
      sfxUrl('dragon_fire_2.mp3'),
    ],
    gain: 0.92,
    jitter: 0.03,
  },
  dragon_swoop:  { url: sfxUrl('dragon_swoop.mp3'),  gain: 0.86, jitter: 0.03 },
  dragon_slayer: { url: sfxUrl('dragon_slayer.mp3'), gain: 0.90, jitter: 0.00 },
  dragon_grab:   { url: sfxUrl('dragon_grab.mp3'),   gain: 0.70, jitter: 0.05 },
  dragon_land:   { url: sfxUrl('dragon_land.mp3'),   gain: 0.74, jitter: 0.06 },
  stand_land:    { url: sfxUrl('stand_land.mp3'),    gain: 0.62, jitter: 0.02 },
  dragon_fire_impact: { url: sfxUrl('dragon_fire_impact.mp3'), gain: 0.80, jitter: 0.04 },
  cleanse:       { url: sfxUrl('cleanse.mp3'),       gain: 0.64, jitter: 0.03 },
  ice_thaw:      { url: sfxUrl('ice_thaw.mp3'),      gain: 0.68, jitter: 0.05 },
  unit_die:      {
    urls: [
      sfxUrl('unit_die_1.mp3'),
      sfxUrl('unit_die_2.mp3'),
      sfxUrl('unit_die_3.mp3'),
      sfxUrl('unit_die_4.mp3'),
      sfxUrl('unit_die_5.mp3'),
    ],
    gain: 0.62,
    jitter: 0.08,
  },
  castle_hit:    { url: sfxUrl('castle_hit.mp3'),    gain: 0.86, jitter: 0.04 },
  round_win:     { url: sfxUrl('round_win.mp3'),     gain: 0.72, jitter: 0.00 },
  game_over:     { url: sfxUrl('game_over.mp3'),     gain: 0.82, jitter: 0.00 },
  volley_boost:  { url: sfxUrl('volley_boost.mp3'),  gain: 0.65, jitter: 0.05 },
  castle_fire_rain: { url: sfxUrl('castle_fire_rain.mp3'), gain: 0.76, jitter: 0.04 },
  gust_shift:    {
    urls: [
      sfxUrl('gust_shift.mp3'),
      sfxUrl('gust_shift_1.mp3'),
      sfxUrl('gust_shift_2.mp3'),
    ],
    gain: 0.52,
    jitter: 0.04,
  },
  rain:          {
    urls: [
      sfxUrl('rain_1.mp3'),
      sfxUrl('rain_2.mp3'),
    ],
    gain: 0.45,
    jitter: 0.03,
  },
  magic_cast:    { url: sfxUrl('magic_cast.mp3'),    gain: 0.62, jitter: 0.05 },
  element_impact: { url: sfxUrl('element_impact.mp3'), gain: 0.68, jitter: 0.05 },
  troll_attack:  { url: sfxUrl('troll_attack.mp3'),  gain: 0.76, jitter: 0.04 },
  earth_rumble:  {
    urls: [
      sfxUrl('earth_rumble_1.mp3'),
      sfxUrl('earth_rumble_2.mp3'),
      sfxUrl('earth_rumble_3.mp3'),
    ],
    gain: 1.0,
    jitter: 0.02,
  },
  strategy_strong_bow:     { url: sfxUrl('strategy_strong_bow.mp3'),     gain: 0.72, jitter: 0.04 },
  strategy_fire_arrow:     { url: sfxUrl('strategy_fire_arrow.mp3'),     gain: 0.74, jitter: 0.04 },
  strategy_iron_wall:      { url: sfxUrl('strategy_iron_wall.mp3'),      gain: 0.76, jitter: 0.04 },
  strategy_iron_cavalry:   { url: sfxUrl('strategy_iron_cavalry.mp3'),   gain: 0.68, jitter: 0.03 },
  strategy_holy_heal:      { url: sfxUrl('strategy_holy_heal.mp3'),      gain: 0.70, jitter: 0.02 },
  strategy_magic_shield:   { url: sfxUrl('strategy_magic_shield.mp3'),   gain: 0.70, jitter: 0.03 },
  strategy_dragon_rage:    { url: sfxUrl('strategy_dragon_rage.mp3'),    gain: 0.80, jitter: 0.03 },
  strategy_air_control:    { url: sfxUrl('strategy_air_control.mp3'),    gain: 0.68, jitter: 0.04 },
  strategy_recruit:        { url: sfxUrl('strategy_recruit.mp3'),        gain: 0.74, jitter: 0.02 },
  strategy_fortify:        { url: sfxUrl('strategy_fortify.mp3'),        gain: 0.76, jitter: 0.03 },
  strategy_recover:        { url: sfxUrl('strategy_recover.mp3'),        gain: 0.64, jitter: 0.02 },
  strategy_all_attack:     { url: sfxUrl('strategy_all_attack.mp3'),     gain: 0.82, jitter: 0.02 },
  strategy_hurricane:      { url: sfxUrl('strategy_hurricane.mp3'),      gain: 0.76, jitter: 0.03 },
  strategy_arrow_rain:     { url: sfxUrl('strategy_arrow_rain.mp3'),     gain: 0.74, jitter: 0.04 },
  strategy_thunder:        { url: sfxUrl('strategy_thunder.mp3'),        gain: 0.84, jitter: 0.03 },
  strategy_ice_arrow:      { url: sfxUrl('strategy_ice_arrow.mp3'),      gain: 0.70, jitter: 0.03 },
  strategy_poison_arrow:   { url: sfxUrl('strategy_poison_arrow.mp3'),   gain: 0.70, jitter: 0.04 },
  strategy_summon_troll:   { url: sfxUrl('strategy_summon_troll.mp3'),   gain: 0.84, jitter: 0.03 },
  strategy_repair:         { url: sfxUrl('strategy_repair.mp3'),         gain: 0.72, jitter: 0.05 },
  strategy_rain_dance:     { url: sfxUrl('strategy_rain_dance.mp3'),     gain: 0.66, jitter: 0.02 },
  strategy_ambush:         { url: sfxUrl('strategy_ambush.mp3'),         gain: 0.76, jitter: 0.04 },
  strategy_stakes:         { url: sfxUrl('strategy_stakes.mp3'),         gain: 0.76, jitter: 0.04 },
  strategy_dragon_harpoon: { url: sfxUrl('strategy_dragon_harpoon.mp3'), gain: 0.74, jitter: 0.04 },
  strategy_fire_wall:      { url: sfxUrl('strategy_fire_wall.mp3'),      gain: 0.80, jitter: 0.03 },
  strategy_earth_shift:    { url: sfxUrl('strategy_earth_shift.mp3'),    gain: 0.86, jitter: 0.02 },
  strategy_sky_punish:     { url: sfxUrl('strategy_sky_punish.mp3'),     gain: 0.88, jitter: 0.02 },
  cmd_shield:              { url: sfxUrl('cmd_shield.mp3'),              gain: 0.72, jitter: 0.04 },
  cmd_sanctuary:           { url: sfxUrl('cmd_sanctuary.mp3'),           gain: 0.68, jitter: 0.02 },
  cmd_fortify:             { url: sfxUrl('cmd_fortify.mp3'),             gain: 0.76, jitter: 0.03 },
  cmd_awaken:              { url: sfxUrl('cmd_awaken.mp3'),              gain: 0.82, jitter: 0.02 },
  cmd_snipe:               { url: sfxUrl('cmd_snipe.mp3'),               gain: 0.76, jitter: 0.04 },
  cmd_fire_wall:           { url: sfxUrl('cmd_fire_wall.mp3'),           gain: 0.78, jitter: 0.03 },
  cmd_freeze:              { url: sfxUrl('cmd_freeze.mp3'),              gain: 0.74, jitter: 0.04 },
  cmd_poison_cloud:        { url: sfxUrl('cmd_poison_cloud.mp3'),        gain: 0.70, jitter: 0.04 },
  cmd_charge:              { url: sfxUrl('cmd_charge.mp3'),              gain: 0.74, jitter: 0.04 },
  cmd_recruit:             { url: sfxUrl('cmd_recruit.mp3'),             gain: 0.72, jitter: 0.03 },
  cmd_blitz:               { url: sfxUrl('cmd_blitz.mp3'),               gain: 0.82, jitter: 0.03 },
  cmd_wind:                { url: sfxUrl('cmd_wind.mp3'),                gain: 0.70, jitter: 0.03 },
  cmd_thunder:             { url: sfxUrl('cmd_thunder.mp3'),             gain: 0.82, jitter: 0.03 },
  cmd_dragon_dive:         { url: sfxUrl('cmd_dragon_dive.mp3'),         gain: 0.84, jitter: 0.03 },
  cmd_star_circle:         { url: sfxUrl('cmd_star_circle.mp3'),         gain: 0.68, jitter: 0.02 },
  cmd_troll_frenzy:        { url: sfxUrl('cmd_troll_frenzy.mp3'),        gain: 0.84, jitter: 0.03 },
  cmd_dice:                { url: sfxUrl('cmd_dice.mp3'),                gain: 0.72, jitter: 0.06 },
  cmd_mirror:              { url: sfxUrl('cmd_mirror.mp3'),              gain: 0.72, jitter: 0.03 },
  cmd_blood_rage:          { url: sfxUrl('cmd_blood_rage.mp3'),          gain: 0.82, jitter: 0.03 },
  cmd_phalanx:             { url: sfxUrl('cmd_phalanx.mp3'),             gain: 0.76, jitter: 0.04 },
  cmd_arcane_curtain:      { url: sfxUrl('cmd_arcane_curtain.mp3'),      gain: 0.70, jitter: 0.03 },
  role_level_up_2:         { url: sfxUrl('role_level_up_2.mp3'),         gain: 0.78, jitter: 0.02 },
  role_level_up_3:         { url: sfxUrl('role_level_up_3.mp3'),         gain: 0.88, jitter: 0.00 },
  weather_clear:           { url: sfxUrl('weather_clear.mp3'),           gain: 0.60, jitter: 0.02 },
  weather_rain:            { url: sfxUrl('weather_rain.mp3'),            gain: 0.60, jitter: 0.02 },
  weather_storm:           { url: sfxUrl('weather_storm.mp3'),           gain: 0.76, jitter: 0.02 },
  weather_meteor:          { url: sfxUrl('weather_meteor.mp3'),          gain: 0.82, jitter: 0.02 },
  weather_snow:            { url: sfxUrl('weather_snow.mp3'),            gain: 0.62, jitter: 0.02 },
  weather_tornado:         { url: sfxUrl('weather_tornado.mp3'),         gain: 0.78, jitter: 0.02 },
  weather_dragon:          { url: sfxUrl('weather_dragon.mp3'),          gain: 0.90, jitter: 0.02 },
  weather_earthquake:      { url: sfxUrl('weather_earthquake.mp3'),      gain: 0.86, jitter: 0.02 },
  airdrop_incoming:        { url: sfxUrl('airdrop_incoming.mp3'),        gain: 0.72, jitter: 0.02 },
  airdrop_land:            { url: sfxUrl('airdrop_land.mp3'),            gain: 0.74, jitter: 0.04 },
  airdrop_captured:        { url: sfxUrl('airdrop_captured.mp3'),        gain: 0.84, jitter: 0.02 },
  upgrade_done:            { url: sfxUrl('upgrade_done.mp3'),            gain: 0.82, jitter: 0.02 },
  recruit_start:           { url: sfxUrl('recruit_start.mp3'),           gain: 0.45, jitter: 0.05 },
  craftsman_repair:        { url: sfxUrl('craftsman_repair.mp3'),        gain: 0.52, jitter: 0.06 },
  ice_freeze:              { url: sfxUrl('ice_freeze.mp3'),              gain: 0.62, jitter: 0.06 },
  poison_apply:            { url: sfxUrl('poison_apply.mp3'),            gain: 0.56, jitter: 0.06 },
  troll_ram:               { url: sfxUrl('troll_ram.mp3'),               gain: 0.82, jitter: 0.04 },
  cover_break:             { url: sfxUrl('cover_break.mp3'),             gain: 0.78, jitter: 0.04 },
  catapult_destroy:        { url: sfxUrl('catapult_destroy.mp3'),        gain: 0.88, jitter: 0.03 },
  boss_swoop_telegraph:    { url: sfxUrl('boss_swoop_telegraph.mp3'),    gain: 0.82, jitter: 0.02 },
  boss_swoop_dive:         { url: sfxUrl('boss_swoop_dive.mp3'),         gain: 0.88, jitter: 0.03 },
  boss_swoop_lift:         { url: sfxUrl('boss_swoop_lift.mp3'),         gain: 0.88, jitter: 0.03 },
  boss_breath_windup:      { url: sfxUrl('boss_breath_windup.mp3'),      gain: 0.78, jitter: 0.03 },
  boss_death_roar:         { url: sfxUrl('boss_death_roar.mp3'),         gain: 0.92, jitter: 0.02 },
  tornado_spawn:           { url: sfxUrl('tornado_spawn.mp3'),           gain: 0.78, jitter: 0.04 },
  tornado_lift:            { url: sfxUrl('tornado_lift.mp3'),            gain: 0.72, jitter: 0.06 },
  meteor_fall:             { url: sfxUrl('meteor_fall.mp3'),             gain: 0.68, jitter: 0.06 },
  stand_throw:             { url: sfxUrl('stand_throw.mp3'),             gain: 0.66, jitter: 0.05 },
  troll_grab_throw:        { url: sfxUrl('troll_grab_throw.mp3'),        gain: 0.80, jitter: 0.05 },
  troll_slam:              { url: sfxUrl('troll_slam.mp3'),              gain: 0.86, jitter: 0.04 },
  earth_wall_rise:         { url: sfxUrl('earth_wall_rise.mp3'),         gain: 0.76, jitter: 0.04 },
  dragon_rider_dive:       { url: sfxUrl('dragon_rider_dive.mp3'),       gain: 0.68, jitter: 0.05 },
  cavalry_impact:          { url: sfxUrl('cavalry_impact.mp3'),          gain: 0.76, jitter: 0.05 },
  mage_shield_cast:        { url: sfxUrl('mage_shield_cast.mp3'),        gain: 0.56, jitter: 0.04 },
  priest_buff:             { url: sfxUrl('priest_buff.mp3'),             gain: 0.58, jitter: 0.04 },
  forest_sign_fly:         { url: sfxUrl('forest_sign_fly.mp3'),         gain: 0.70, jitter: 0.03 },
  forest_sign_break:       { url: sfxUrl('forest_sign_break.mp3'),       gain: 0.76, jitter: 0.04 },
};

const WEATHER_SFX = {
  [WeatherKind.Clear]: 'weather_clear',
  [WeatherKind.Rain]: 'weather_rain',
  [WeatherKind.Storm]: 'weather_storm',
  [WeatherKind.MeteorShower]: 'weather_meteor',
  [WeatherKind.Snow]: 'weather_snow',
  [WeatherKind.Tornado]: 'weather_tornado',
  [WeatherKind.Dragon]: 'weather_dragon',
  [WeatherKind.Earthquake]: 'weather_earthquake',
};

const STRATEGY_SFX = {
  StrongBow: 'strategy_strong_bow',
  FireArrow: 'strategy_fire_arrow',
  IronWall: 'strategy_iron_wall',
  IronCavalry: 'strategy_iron_cavalry',
  HolyHeal: 'strategy_holy_heal',
  MagicShield: 'strategy_magic_shield',
  DragonRage: 'strategy_dragon_rage',
  AirControl: 'strategy_air_control',
  Recruit: 'strategy_recruit',
  Fortify: 'strategy_fortify',
  Recover: 'strategy_recover',
  AllAttack: 'strategy_all_attack',
  Hurricane: 'strategy_hurricane',
  ArrowRain: 'strategy_arrow_rain',
  Thunder: 'strategy_thunder',
  IceArrow: 'strategy_ice_arrow',
  PoisonArrow: 'strategy_poison_arrow',
  SummonTroll: 'strategy_summon_troll',
  Repair: 'strategy_repair',
  RainDance: 'strategy_rain_dance',
  Ambush: 'strategy_ambush',
  Stakes: 'strategy_stakes',
  DragonHarpoon: 'strategy_dragon_harpoon',
  FireWall: 'strategy_fire_wall',
  EarthShift: 'strategy_earth_shift',
  SkyPunish: 'strategy_sky_punish',
};

const COMMANDER_SKILL_SFX = {
  shield: 'cmd_shield',
  sanctuary: 'cmd_sanctuary',
  fortify: 'cmd_fortify',
  awaken: 'cmd_awaken',
  snipe: 'cmd_snipe',
  fire_wall: 'cmd_fire_wall',
  freeze: 'cmd_freeze',
  poison_cloud: 'cmd_poison_cloud',
  charge: 'cmd_charge',
  recruit: 'cmd_recruit',
  blitz: 'cmd_blitz',
  wind: 'cmd_wind',
  thunder: 'cmd_thunder',
  dragon_dive: 'cmd_dragon_dive',
  star_circle: 'cmd_star_circle',
  troll_frenzy: 'cmd_troll_frenzy',
  dice: 'cmd_dice',
  mirror: 'cmd_mirror',
  blood_rage: 'cmd_blood_rage',
  phalanx: 'cmd_phalanx',
  arcane_curtain: 'cmd_arcane_curtain',
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class GameAudio {
  constructor() {
    this._ctx = null;
    this._compressor = null;
    this._sfxGain = null;

    this._buffers = new Map();
    this._lastVariant = new Map();
    this._loading = false;
    this._loaded = false;

    this._unlocked = false;
    this._muted = false;       // Controls SFX only
    this._sfxVolume = DEFAULT_SFX_VOLUME;
    this._lastSfxVolume = DEFAULT_SFX_VOLUME;
    this._bgmEnabled = true;   // Controls BGM only
    this._bgmVolume = DEFAULT_BGM_VOLUME;
    this._lastBgmVolume = DEFAULT_BGM_VOLUME;
    this._bgmEl = null;
    this._bgmIdx = -1;
    this._lastPlayed = new Map();
    this._sfxConfig = { ...SFX_CONFIG };
    this._rateLimits = { ...RATE_LIMIT_MS };
    this._pendingRumble = false;
  }

  _ensureContext() {
    if (this._ctx) return this._ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this._ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = this._muted ? 0 : this._sfxVolume * SFX_MAX_GAIN;

    sfxGain.connect(compressor);
    compressor.connect(ctx.destination);

    this._compressor = compressor;
    this._sfxGain = sfxGain;

    return ctx;
  }

  _pickNextBgmIndex() {
    if (BGM_PLAYLIST.length <= 1) return 0;
    if (this._bgmIdx < 0) {
      return Math.floor(Math.random() * BGM_PLAYLIST.length);
    }
    const candidates = [];
    for (let i = 0; i < BGM_PLAYLIST.length; i++) {
      if (i !== this._bgmIdx) candidates.push(i);
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  _ensureBgm() {
    if (this._bgmEl) return this._bgmEl;
    const el = new Audio();
    el.loop = false;
    el.preload = 'auto';
    el.volume = this._bgmVolume;
    this._bgmIdx = this._pickNextBgmIndex();
    el.src = BGM_PLAYLIST[this._bgmIdx];
    el.addEventListener('ended', () => {
      if (!this._bgmEnabled) return;
      this._bgmIdx = this._pickNextBgmIndex();
      el.src = BGM_PLAYLIST[this._bgmIdx];
      el.play().catch(() => {});
    });
    this._bgmEl = el;
    return el;
  }

  _syncBgmPlayback() {
    if (!this._unlocked) return;
    if (this._bgmEnabled && this._bgmVolume > 0) {
      const el = this._ensureBgm();
      el.volume = this._bgmVolume;
      if (el.paused) {
        el.play().catch(() => {});
      }
    } else if (this._bgmEl && !this._bgmEl.paused) {
      this._bgmEl.pause();
    }
  }

  async _preloadAll() {
    if (this._loading || this._loaded) return;
    const ctx = this._ensureContext();
    if (!ctx) return;
    this._loading = true;

    // Load admin-managed bindings (assets/sfx/bindings.json) to override
    // the built-in SFX_CONFIG and rate limits. Falls back to defaults.
    let config = { ...SFX_CONFIG };
    try {
      const res = await fetch(sfxUrl('bindings.json') + '?t=' + Date.now());
      if (res.ok) {
        const bindings = await res.json();
        if (bindings && typeof bindings === 'object') {
          if (bindings.sfx && typeof bindings.sfx === 'object') {
            for (const [key, entry] of Object.entries(bindings.sfx)) {
              if (!entry || typeof entry !== 'object') continue;
              const base = SFX_CONFIG[key];
              config[key] = base ? { ...base, ...entry } : entry;
            }
          }
          if (bindings.rateLimits && typeof bindings.rateLimits === 'object') {
            this._rateLimits = { ...this._rateLimits, ...bindings.rateLimits };
          }
        }
      }
    } catch (e) { /* keep defaults */ }
    this._sfxConfig = config;

    const urlPromises = new Map();
    const fetchDecode = (url) => {
      if (!urlPromises.has(url)) {
        urlPromises.set(
          url,
          fetch(url)
            .then((res) => (res.ok ? res.arrayBuffer() : null))
            .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
            .catch(() => null)
        );
      }
      return urlPromises.get(url);
    };

    const entries = Object.entries(config);
    await Promise.all(
      entries.map(async ([name, cfg]) => {
        const list = Array.isArray(cfg.urls) ? cfg.urls : [cfg.url];
        const decoded = (await Promise.all(list.map(fetchDecode))).filter(Boolean);
        if (decoded.length > 0) {
          this._buffers.set(name, decoded);
        }
      })
    );

    this._loading = false;
    this._loaded = this._buffers.size > 0;

    // Replay a missed opening rumble once buffers are actually ready.
    if (this._pendingRumble) {
      this._pendingRumble = false;
      this.handleEvent('earth_rumble', {});
    }
  }

  unlock() {
    this._unlocked = true;
    const ctx = this._ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this._preloadAll();
    this._syncBgmPlayback();
  }

  isMuted() {
    return this._muted;
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    if (!this._muted && this._sfxVolume <= 0) {
      this._sfxVolume = this._lastSfxVolume > 0 ? this._lastSfxVolume : DEFAULT_SFX_VOLUME;
    }
    if (this._sfxGain && this._ctx) {
      const t = this._ctx.currentTime;
      this._sfxGain.gain.setTargetAtTime(this._muted ? 0 : this._sfxVolume * SFX_MAX_GAIN, t, 0.02);
    }
  }

  getSfxVolume() {
    return this._sfxVolume;
  }

  setSfxVolume(volume) {
    const num = Number(volume);
    if (!Number.isFinite(num)) return;
    const v = clamp(num, 0, 1);
    this._sfxVolume = v;
    if (v > 0) {
      this._lastSfxVolume = v;
      this._muted = false;
    } else {
      this._muted = true;
    }
    if (this._sfxGain && this._ctx) {
      this._sfxGain.gain.setTargetAtTime(this._muted ? 0 : this._sfxVolume * SFX_MAX_GAIN, this._ctx.currentTime, 0.02);
    }
  }

  isBgmEnabled() {
    return this._bgmEnabled;
  }

  setBgmEnabled(enabled) {
    this._bgmEnabled = Boolean(enabled);
    if (this._bgmEnabled && this._bgmVolume <= 0) {
      this._bgmVolume = this._lastBgmVolume > 0 ? this._lastBgmVolume : DEFAULT_BGM_VOLUME;
    }
    this._syncBgmPlayback();
  }

  getBgmVolume() {
    return this._bgmVolume;
  }

  setBgmVolume(volume) {
    const num = Number(volume);
    if (!Number.isFinite(num)) return;
    const v = clamp(num, 0, 1);
    this._bgmVolume = v;
    if (v > 0) {
      this._lastBgmVolume = v;
      this._bgmEnabled = true;
    } else {
      this._bgmEnabled = false;
    }
    if (this._bgmEl) {
      this._bgmEl.volume = this._bgmVolume;
    }
    this._syncBgmPlayback();
  }

  update(_sim, _rawDt) {
    // Keep BGM running if unlocked & enabled (e.g. after tab resume)
    if (this._unlocked && this._bgmEnabled && this._bgmVolume > 0 && this._bgmEl && this._bgmEl.paused) {
      this._bgmEl.play().catch(() => {});
    }
  }

  _computePan(payload) {
    if (!payload) return 0;
    if (typeof payload.x === 'number') {
      return clamp((payload.x / GAME_WIDTH * 2 - 1) * 0.85, -0.85, 0.85);
    }
    if (payload.side === 'left' || payload.side === 0) return -0.55;
    if (payload.side === 'right' || payload.side === 1) return 0.55;
    return 0;
  }

  _pickBuffer(type) {
    const list = this._buffers.get(type);
    if (!list || list.length === 0) return null;
    if (list.length === 1) return list[0];
    const prev = this._lastVariant.get(type);
    let idx = Math.floor(Math.random() * list.length);
    if (idx === prev) {
      idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    this._lastVariant.set(type, idx);
    return list[idx];
  }

  // Cache a short audience swell with staggered handclaps. Use the same
  // volume and mute bus as combat effects, with a cooldown for mass hits.
  _applaud(side, finale) {
    const ctx = this._ctx;
    if (ctx?.state !== 'running' || ctx.currentTime < (this._nextApplause ?? 0)) return;
    this._nextApplause = ctx.currentTime + (finale ? 2 : 3.6);
    if (!this._applause) {
      const rate = 22050;
      this._applause = ctx.createBuffer(1, rate * 2, rate);
      const data = this._applause.getChannelData(0);
      // Overlapping voices rise in pitch, then fall away under the claps.
      for (let voice = 0; voice < 36; voice++) {
        const start = Math.floor(Math.random()*rate*0.42);
        const duration = Math.floor(rate*(0.56+Math.random()*0.92));
        const pitch = 175+Math.random()*245;
        let phase = 0;
        for (let i=0; i<duration; i++) {
          const envelope = Math.sin(Math.PI*i/duration);
          phase += 2*Math.PI*pitch*(1+0.31*envelope)/rate;
          data[start+i] += 0.027*envelope*(Math.sin(phase)+0.57*Math.sin(2*phase)+0.32*Math.sin(3*phase));
        }
      }
      for (let clap=0; clap<150; clap++) {
        const start = Math.floor(rate*(0.11+1.73*Math.random()));
        const gain = 0.21*Math.sin(Math.PI*start/data.length);
        let sample = 0;
        for (let i=0; i<1400; i++) {
          sample = 0.6*sample + (Math.random()-0.5);
          data[start+i] += sample*gain*Math.exp(-i/250);
        }
      }
    }
    const source = ctx.createBufferSource();
    source.buffer = this._applause;
    source.playbackRate.value = 0.93+Math.random()*0.14;
    const gain = ctx.createGain();
    gain.gain.value = finale ? 0.65 : 0.39;
    source.connect(gain);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side === 0 ? -0.43 : 0.43;
      gain.connect(pan).connect(this._sfxGain);
    } else gain.connect(this._sfxGain);
    source.start(ctx.currentTime+0.13);
  }

  playMatchupTick(side = 0) {
    if (!this._unlocked || this._muted || this._sfxVolume <= 0) return;
    const ctx = this._ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = side === 0 ? 'triangle' : 'square';
    const baseFreq = side === 0 ? 520 : 620;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.036);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(side === 0 ? 0.16 : 0.1, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(gain);
    if (typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side === 0 ? -0.45 : 0.45;
      gain.connect(pan).connect(this._sfxGain);
    } else {
      gain.connect(this._sfxGain);
    }
    osc.start(now);
    osc.stop(now + 0.046);
  }

  playMatchupLock(finalLock = false) {
    if (!this._unlocked || this._muted || this._sfxVolume <= 0) return;
    const ctx = this._ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = finalLock ? [523.25, 659.25, 783.99] : [440, 659.25];
    const step = finalLock ? 0.055 : 0.06;
    const dur = finalLock ? 0.24 : 0.17;
    notes.forEach((freq, idx) => {
      const t = now + idx * step;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = finalLock && idx === 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(finalLock ? 0.14 : 0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this._sfxGain);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    });
  }

  _playRoleLevelUp(payload = {}) {
    const nowMs = performance.now();
    const minInterval = this._rateLimits.role_level_up || 400;
    const prev = this._lastPlayed.get('role_level_up') || 0;
    if (nowMs - prev < minInterval) return;
    this._lastPlayed.set('role_level_up', nowMs);

    const ctx = this._ctx;
    if (!ctx || ctx.state !== 'running') return;

    const isLv3 = (payload.level ?? 2) >= 3;
    const now = ctx.currentTime;

    let dest = this._sfxGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = this._computePan(payload);
      panner.connect(this._sfxGain);
      dest = panner;
    }

    if (isLv3) {
      // Triumphant golden 4-note brass fanfare (C5 -> E5 -> G5 -> C6) + sub impact + applause
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(130.81, now);
      bass.frequency.exponentialRampToValueAtTime(65.41, now + 0.34);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.28, now + 0.015);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      bass.connect(bassGain).connect(dest);
      bass.start(now);
      bass.stop(now + 0.44);

      const brassFilter = ctx.createBiquadFilter();
      brassFilter.type = 'lowpass';
      brassFilter.frequency.setValueAtTime(2600, now);
      brassFilter.connect(dest);

      const fanfare = [523.25, 659.25, 783.99, 1046.5];
      fanfare.forEach((freq, idx) => {
        const isFinal = idx === fanfare.length - 1;
        const t = now + idx * 0.088;
        const dur = isFinal ? 0.85 : 0.42;

        const brass = ctx.createOscillator();
        const bGain = ctx.createGain();
        brass.type = 'sawtooth';
        brass.frequency.setValueAtTime(freq, t);
        bGain.gain.setValueAtTime(0.0001, t);
        bGain.gain.linearRampToValueAtTime(isFinal ? 0.22 : 0.16, t + 0.018);
        bGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        brass.connect(bGain).connect(brassFilter);
        brass.start(t);
        brass.stop(t + dur + 0.03);

        const body = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(freq, t);
        bodyGain.gain.setValueAtTime(0.0001, t);
        bodyGain.gain.linearRampToValueAtTime(isFinal ? 0.24 : 0.18, t + 0.012);
        bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        body.connect(bodyGain).connect(dest);
        body.start(t);
        body.stop(t + dur + 0.03);

        const shimmer = ctx.createOscillator();
        const shimmerGain = ctx.createGain();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(freq * 2, t);
        shimmerGain.gain.setValueAtTime(0.0001, t);
        shimmerGain.gain.linearRampToValueAtTime(isFinal ? 0.12 : 0.08, t + 0.01);
        shimmerGain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.78);
        shimmer.connect(shimmerGain).connect(dest);
        shimmer.start(t);
        shimmer.stop(t + dur * 0.82);
      });

      if (payload.side === 0 || payload.side === 1) {
        this._applaud(payload.side, true);
      }
    } else {
      // Bright silver-cyan 2-note chime (D5 -> A5)
      const notes = [587.33, 880.0];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.095;
        const dur = idx === notes.length - 1 ? 0.46 : 0.34;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.24, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(dest);
        osc.start(t);
        osc.stop(t + dur + 0.02);

        const shimmer = ctx.createOscillator();
        const shimmerGain = ctx.createGain();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(freq * 2, t);
        shimmerGain.gain.setValueAtTime(0.0001, t);
        shimmerGain.gain.linearRampToValueAtTime(0.11, t + 0.008);
        shimmerGain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.8);
        shimmer.connect(shimmerGain).connect(dest);
        shimmer.start(t);
        shimmer.stop(t + dur * 0.82);
      });
    }
  }

  handleEvent(type, payload = {}) {
    // Earth rumble fires before the user's first interaction on a fresh page
    // load; stash it and replay once audio unlocks.
    if (type === 'earth_rumble' && !this._unlocked) {
      this._pendingRumble = true;
      return;
    }
    if (!this._unlocked || this._muted || this._sfxVolume <= 0) return;
    if (type === 'role_level_up') {
      const isLv3 = (payload.level ?? 2) >= 3;
      const sampleKey = isLv3 ? 'role_level_up_3' : 'role_level_up_2';
      if (this._buffers.has(sampleKey)) {
        if (isLv3 && (payload.side === 0 || payload.side === 1)) {
          this._applaud(payload.side, false);
        }
        type = sampleKey;
      } else {
        this._playRoleLevelUp(payload);
        return;
      }
    }
    if (type === 'weather_change') {
      const mapped = WEATHER_SFX[payload.weather];
      if (!mapped) return;
      type = mapped;
    }
    if (type === 'earthquake') {
      if (payload.phase === 'end') return;
      type = 'earth_rumble';
    }
    if (type === 'strategy' && payload.key && STRATEGY_SFX[payload.key]) {
      const mapped = STRATEGY_SFX[payload.key];
      type = this._buffers.has(mapped) || !this._loaded ? mapped : 'strategy';
    } else if (type === 'commander_skill') {
      type = COMMANDER_SKILL_SFX[payload.kind] || 'strategy';
    } else if (type === 'chain_lightning') {
      type = 'lightning';
    }
    if (type === 'castle_hit' || type === 'unit_die') this._applaud(1-payload.side, payload.destroyed);
    if (type === 'charge_shout') this._applaud(payload.side, false);
    if (type === 'dragon_slayer' && (payload.side === 0 || payload.side === 1)) this._applaud(payload.side, true);
    if (type === 'round_win' || type === 'game_over') this._applaud(type === 'round_win' ? 0 : 1, true);
    const cfg = this._sfxConfig[type] || SFX_CONFIG[type];
    if (!cfg) return;

    const nowMs = performance.now();
    const minInterval = this._rateLimits[type] || 50;
    const prev = this._lastPlayed.get(type) || 0;
    if (nowMs - prev < minInterval) return;
    this._lastPlayed.set(type, nowMs);

    const ctx = this._ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this._loaded && !this._loading) {
      this._preloadAll();
    }

    const buffer = this._pickBuffer(type);
    if (!buffer) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    let rateScale = 1.0;
    let gainScale = 1.0;
    if (type === 'explosion') {
      if (payload.boulder || payload.dragonBoss || (typeof payload.radius === 'number' && payload.radius >= 24)) {
        rateScale = 0.90;
        gainScale = 1.12;
      } else {
        rateScale = 1.03;
        gainScale = 0.96;
      }
    } else if (type === 'shield_block') {
      if (payload.ironWall || payload.brace) {
        rateScale = 1.06;
        gainScale = 1.10;
      } else {
        rateScale = 0.98;
        gainScale = 0.96;
      }
    } else if (type === 'hoofbeat') {
      if (payload.charging) {
        rateScale = 1.12;
        gainScale = 1.15;
      } else {
        rateScale = 0.94;
        gainScale = 0.82;
      }
    } else if (type === 'charge_shout') {
      if (payload.mass) {
        rateScale = 0.96;
        gainScale = 1.12;
      } else {
        rateScale = 1.02;
        gainScale = 0.92;
      }
    } else if (type === 'dragon_fire') {
      if (payload.element === 'ice') rateScale = 1.18;
      else if (payload.element === 'poison') rateScale = 0.86;
      else if (payload.element === 'thunder') rateScale = 1.08;
    } else if (type === 'earth_rumble') {
      rateScale = 0.94;
      gainScale = 1.15;
    }

    const jitter = Number.isFinite(cfg.jitter) ? cfg.jitter : 0;
    const baseGain = Number.isFinite(cfg.gain) ? cfg.gain : 0.8;
    const jitterScale = jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1.0;
    source.playbackRate.value = rateScale * jitterScale;

    const gainNode = ctx.createGain();
    const intensity = typeof payload.intensity === 'number'
      ? clamp(payload.intensity, 0.35, 1.35)
      : 1.0;
    gainNode.gain.value = clamp(baseGain * intensity * gainScale, 0.05, 1.0);

    source.connect(gainNode);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = this._computePan(payload);
      gainNode.connect(panner);
      panner.connect(this._sfxGain);
    } else {
      gainNode.connect(this._sfxGain);
    }

    source.start(0);
  }
}
