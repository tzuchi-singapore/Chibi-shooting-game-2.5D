// ===== DEAD CUTE: ZOMBIE WAVES — top-down roguelike wave shooter =====
// Reuses the Dead Cute: Last Stand Tripo models (assets/models), rig, FX and audio.
import * as THREE from '../lib/three.module.min.js';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import * as SkeletonUtils from '../lib/SkeletonUtils.js';
import { MeshoptDecoder } from '../lib/meshopt_decoder.module.js';
import { RoomEnvironment } from '../lib/RoomEnvironment.js';
import { Rig, survivorPose, zombiePose } from './rig.js';
import * as FX from './fx.js';
import { WCFG, initWeapons3D, weaponProto, itemProto, cloneWeapon } from './weapons3d.js';
import { initAudio, sfx, startAmbience, setTension, setMix } from './audio.js';

const $ = id => document.getElementById(id);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TOUCH = matchMedia('(pointer:coarse)').matches;

// ============================================================
//  DATA
// ============================================================
const HEROES = [
  { id: 'jax', name: 'Jax', role: 'Firefighter', sprite: 'jax_firefighter', cost: 0, perk: '+25% max HP. Burning hits.', ult: 'inferno', ultName: 'Inferno Ring', ultIc: '🔥', gun: 'pump_shotgun' },
  { id: 'mei', name: 'Mei', role: 'Paramedic', sprite: 'mei_medic', cost: 900, perk: 'Regenerates 1.5% HP per second.', ult: 'medic', ultName: 'Healing Shockwave', ultIc: '💉', gun: 'smg' },
  { id: 'bolt', name: 'Bolt', role: 'Mechanic', sprite: 'bolt_mechanic', cost: 1800, perk: '+15% fire rate.', ult: 'turret', ultName: 'Sentry Turret', ultIc: '🛠️', gun: 'm16' },
  { id: 'rosa', name: 'Rosa', role: 'Biker', sprite: 'rosa_biker', cost: 3000, perk: '+15% move speed, +10% crit.', ult: 'storm', ultName: 'Bullet Storm', ultIc: '🌪️', gun: 'ak47' },
];
// top-down tuned guns. range in metres, rof = seconds between shots
// rarity: 0 common, 1 rare, 2 epic, 3 legendary. Every gun from Dead Cute: Last Stand. Upgrades: +12% damage per weapon level.
const RAR = [{ n: 'COMMON', c: '#a9b2bf', up: 70 }, { n: 'RARE', c: '#4aa8ff', up: 140 }, { n: 'EPIC', c: '#b46aff', up: 260 }, { n: 'LEGENDARY', c: '#ffa21c', up: 450 }];
const GUNS = {
  pistol:        { name: 'Pistol', img: 'pistol_9mm', r: 0, cost: 0, dmg: 22, rof: 0.25, mag: 12, reload: 0.9, spread: 0.03, range: 13, snd: 'pistol', shake: 0.05 },
  revolver:      { name: 'Revolver .357', img: 'revolver_357', r: 0, cost: 350, dmg: 58, rof: 0.5, mag: 6, reload: 1.4, spread: 0.02, range: 15, pierce: 1, snd: 'magnum', shake: 0.14 },
  smg:           { name: 'SMG', img: 'smg_compact', r: 0, cost: 300, dmg: 10, rof: 0.075, mag: 40, reload: 1.3, spread: 0.11, range: 12, snd: 'smg', shake: 0.04 },
  pump_shotgun:  { name: 'Pump Shotgun', img: 'shotgun_pump', r: 0, cost: 450, dmg: 12, pellets: 7, rof: 0.75, mag: 6, reload: 1.5, spread: 0.32, range: 9, snd: 'shotgun', knock: 1.4, shake: 0.22 },
  smg_silenced:  { name: 'Silenced SMG', img: 'smg_silenced', r: 1, cost: 900, dmg: 14, rof: 0.07, mag: 45, reload: 1.3, spread: 0.08, range: 13, snd: 'smg_s', shake: 0.03 },
  magnum:        { name: 'Magnum .50', img: 'magnum_50', r: 1, cost: 1100, dmg: 95, rof: 0.45, mag: 7, reload: 1.3, spread: 0.015, range: 16, pierce: 2, snd: 'magnum', shake: 0.2 },
  chrome_shotgun:{ name: 'Chrome Shotgun', img: 'shotgun_chrome_pump', r: 1, cost: 1200, dmg: 16, pellets: 8, rof: 0.7, mag: 7, reload: 1.4, spread: 0.28, range: 10, snd: 'shotgun', knock: 1.5, shake: 0.22 },
  m16:           { name: 'M16 Rifle', img: 'rifle_m16', r: 1, cost: 1400, dmg: 18, rof: 0.085, mag: 30, reload: 1.5, spread: 0.05, range: 15, pierce: 1, snd: 'rifle', shake: 0.06 },
  hunting_rifle: { name: 'Hunting Rifle', img: 'rifle_hunting', r: 1, cost: 1600, dmg: 85, rof: 0.42, mag: 10, reload: 1.8, spread: 0.005, range: 22, pierce: 5, snd: 'sniper', shake: 0.15, speed: 80 },
  ak47:          { name: 'AK-47', img: 'rifle_ak47', r: 2, cost: 2600, dmg: 30, rof: 0.11, mag: 30, reload: 1.6, spread: 0.06, range: 15, pierce: 1, snd: 'ak', shake: 0.09 },
  scar:          { name: 'SCAR Combat Rifle', img: 'rifle_scar', r: 2, cost: 3000, dmg: 26, rof: 0.09, mag: 35, reload: 1.5, spread: 0.04, range: 16, pierce: 2, snd: 'rifle', shake: 0.07 },
  combat_shotgun:{ name: 'Combat Shotgun', img: 'shotgun_combat', r: 2, cost: 3200, dmg: 15, pellets: 8, rof: 0.3, mag: 10, reload: 1.8, spread: 0.3, range: 9.5, snd: 'shotgun', knock: 1.2, shake: 0.2 },
  auto_shotgun:  { name: 'Tactical Shotgun', img: 'shotgun_tactical_auto', r: 2, cost: 3600, dmg: 13, pellets: 9, rof: 0.24, mag: 12, reload: 1.9, spread: 0.33, range: 9, snd: 'shotgun', knock: 1.1, shake: 0.18 },
  sniper_semi:   { name: 'Military Sniper', img: 'sniper_semi', r: 2, cost: 4000, dmg: 120, rof: 0.38, mag: 12, reload: 2.0, spread: 0.004, range: 24, pierce: 8, snd: 'sniper', shake: 0.2, speed: 90 },
  sniper_bolt:   { name: 'Bolt Sniper', img: 'sniper_bolt', r: 3, cost: 6000, dmg: 320, rof: 0.9, mag: 5, reload: 2.0, spread: 0.0, range: 26, pierce: 12, snd: 'sniper', shake: 0.28, speed: 95 },
  m60:           { name: 'M60 Machine Gun', img: 'mg_m60', r: 3, cost: 7000, dmg: 28, rof: 0.065, mag: 100, reload: 2.6, spread: 0.08, range: 15, pierce: 2, snd: 'ak', shake: 0.08 },
  launcher:      { name: 'Grenade Launcher', img: 'launcher_m79', r: 3, cost: 8500, dmg: 150, rof: 0.75, mag: 4, reload: 1.8, spread: 0.02, range: 15, snd: 'thump', shake: 0.15, gl: 3.4, speed: 22 },
};
const GUN_ORDER = Object.keys(GUNS);
// melee: swung automatically when a zombie gets close (arc in front of the hero)
const MELEE = {
  machete:  { name: 'Machete', img: 'machete', r: 0, cost: 0, dmg: 45, rof: 0.6, range: 2.4, arc: 1.6 },
  crowbar:  { name: 'Crowbar', img: 'crowbar', r: 0, cost: 400, dmg: 55, rof: 0.65, range: 2.4, arc: 1.6, knock: 2 },
  bat:      { name: 'Baseball Bat', img: 'baseball_bat', r: 1, cost: 1200, dmg: 80, rof: 0.7, range: 2.7, arc: 2.0, knock: 4 },
  katana:   { name: 'Katana', img: 'katana', r: 2, cost: 2800, dmg: 130, rof: 0.5, range: 2.9, arc: 2.2 },
  fireaxe:  { name: 'Fire Axe', img: 'fire_axe', r: 2, cost: 3200, dmg: 190, rof: 0.8, range: 2.7, arc: 1.9, knock: 3 },
  chainsaw: { name: 'Chainsaw', img: 'chainsaw', r: 3, cost: 6500, dmg: 34, rof: 0.1, range: 2.5, arc: 1.5, saw: true },
};
const DIFFS = [
  { id: 'normal', name: 'NORMAL', hp: 1, dmg: 1, coin: 1, elite: 0, evolved: false, c: '#7dff4a' },
  { id: 'hard', name: 'HARD', hp: 2.0, dmg: 1.6, coin: 1.8, elite: 0.12, evolved: true, c: '#ffc83d' },
  { id: 'nightmare', name: 'NIGHTMARE', hp: 3.8, dmg: 2.3, coin: 3, elite: 0.25, evolved: true, c: '#ff4a4a' },
];
// elite affixes ("stronger zombies with skills"): chance grows with wave, stage and difficulty
const AFFIX = {
  armored:  { n: 'Armored', c: 0x4aa8ff },   // +60% hp, takes 40% less damage
  swift:    { n: 'Swift', c: 0xffe14a },     // +60% speed
  berserk:  { n: 'Berserker', c: 0xff3a3a }, // +50% damage, frenzies below half hp
  toxic:    { n: 'Toxic', c: 0x7dff4a },     // leaves an acid trail
  exploder: { n: 'Volatile', c: 0xff8a20 },  // blows up when it dies
  shielded: { n: 'Shielded', c: 0x6af0ff },  // regenerating energy shield
  regen:    { n: 'Regenerator', c: 0xff6ad0 },// heals 4%/s
  splitter: { n: 'Splitter', c: 0xb06aff },  // splits into 2 runners on death
};

const BASE_FAST = { pouncer: 1.2, walker_female: 1.15, hazmat: 1.1, rammer: 1.15, spewer: 1.1 }; // runners in Base Defense
const ZDEF = {
  walker_male:   { hp: 34, spd: 1.9, dmg: 7, h: 1.45, r: 0.42, xp: 1, coin: 1, pose: 'common' },
  walker_female: { hp: 30, spd: 2.05, dmg: 7, h: 1.4, r: 0.4, xp: 1, coin: 1, pose: 'common' },
  janitor:       { hp: 40, spd: 1.8, dmg: 10, h: 1.5, r: 0.44, xp: 1, coin: 1, pose: 'janitor' },
  shopper:       { hp: 32, spd: 2.1, dmg: 9, h: 1.42, r: 0.42, xp: 1, coin: 1, pose: 'shopper' },
  clown:         { hp: 50, spd: 2.3, dmg: 10, h: 1.5, r: 0.44, xp: 2, coin: 1, pose: 'clown' },
  hazmat:        { hp: 85, spd: 1.7, dmg: 12, h: 1.55, r: 0.46, xp: 2, coin: 2, pose: 'common' },
  riot_guard:    { hp: 150, spd: 1.55, dmg: 14, h: 1.6, r: 0.5, xp: 3, coin: 3, pose: 'riot', armor: 0.35 },
  pouncer:       { hp: 42, spd: 4.1, dmg: 11, h: 1.35, r: 0.4, xp: 2, coin: 2, pose: 'pouncer', leap: true },
  spewer:        { hp: 70, spd: 1.6, dmg: 10, h: 1.5, r: 0.46, xp: 3, coin: 2, pose: 'spewer', ranged: true },
  bloater:       { hp: 120, spd: 1.35, dmg: 14, h: 1.65, r: 0.62, xp: 3, coin: 3, pose: 'bloater', burst: true },
  // ranged throwers (one per chapter) — fall back to a tinted existing model until their own GLB exists
  brick_thrower: { hp: 55, spd: 1.75, dmg: 11, h: 1.5, r: 0.44, xp: 2, coin: 2, pose: 'common', thrower: 'brick', fb: 'janitor', tint: 0xffa040 },
  flask_thrower: { hp: 60, spd: 1.7, dmg: 10, h: 1.5, r: 0.44, xp: 2, coin: 2, pose: 'common', thrower: 'flask', fb: 'hazmat', tint: 0xd8fff0 },
  bottle_thrower:{ hp: 58, spd: 1.9, dmg: 11, h: 1.48, r: 0.44, xp: 2, coin: 2, pose: 'clown', thrower: 'molotov', fb: 'clown', tint: 0xff80d0 },
  // Chapter 4 — mutated zoo animals (procedural stand-ins until the Tripo GLBs arrive)
  z_monkey:      { hp: 30, spd: 3.5, dmg: 7, h: 1.0, r: 0.36, xp: 2, coin: 1, pose: 'common', animal: 'monkey', leap: true, thrower: 'fruit' },
  z_hyena:       { hp: 42, spd: 4.7, dmg: 9, h: 0.95, r: 0.45, xp: 2, coin: 2, pose: 'common', animal: 'hyena' },
  z_porcupine:   { hp: 75, spd: 1.8, dmg: 9, h: 1.0, r: 0.46, xp: 3, coin: 2, pose: 'common', animal: 'porcupine', thrower: 'quill' },
  z_croc:        { hp: 230, spd: 1.45, dmg: 17, h: 0.8, r: 0.72, xp: 4, coin: 3, pose: 'common', animal: 'croc', armor: 0.4 },
  z_rhino:       { hp: 1100, spd: 2.1, dmg: 28, h: 1.9, r: 1.0, xp: 22, coin: 28, pose: 'common', animal: 'rhino', elite: true, charge: true, name: 'MUTANT RHINO' },
  z_gorilla:     { hp: 1000, spd: 2.3, dmg: 26, h: 2.4, r: 0.95, xp: 22, coin: 28, pose: 'common', animal: 'gorilla', elite: true, thrower: 'boulder', leap: true, name: 'SILVERBACK' },
  z_elephant:    { hp: 7600, spd: 1.6, dmg: 34, h: 3.4, r: 1.6, xp: 95, coin: 220, pose: 'common', animal: 'elephant', boss: true, throwBoss: true, name: 'THE MATRIARCH' },
  rammer:        { hp: 900, spd: 2.0, dmg: 26, h: 2.3, r: 0.85, xp: 20, coin: 25, pose: 'rammer', elite: true, charge: true, name: 'RAMMER' },
  juggernaut:    { hp: 4200, spd: 1.7, dmg: 30, h: 3.3, r: 1.2, xp: 60, coin: 120, pose: 'juggernaut', boss: true, name: 'JUGGERNAUT' },
  abomination:   { hp: 7000, spd: 1.8, dmg: 34, h: 3.7, r: 1.35, xp: 90, coin: 200, pose: 'abomination', boss: true, name: 'THE ABOMINATION', spit: true },
};

const STAGES = [
  { id: 'yard', name: 'Container Yard', sub: 'Dusk at the harbour. Barrels everywhere.', art: 'linear-gradient(rgba(0,0,0,0) 35%,rgba(10,6,4,.85)),url(assets/waves/stage_yard.jpg)',
    pool: [['walker_male', 1], ['walker_female', 1], ['pouncer', 0.35, 3], ['hazmat', 0.3, 4], ['bloater', 0.18, 6], ['spewer', 0.15, 7], ['brick_thrower', 0.3, 2]], elite: ['rammer'], boss: ['juggernaut'], hpMul: 1 },
  { id: 'lab', name: 'Bio Lab', sub: 'Dark corridors. Something escaped.', art: 'linear-gradient(rgba(0,0,0,0) 35%,rgba(4,6,14,.85)),url(assets/waves/stage_lab.jpg)',
    pool: [['walker_male', 1], ['hazmat', 0.8], ['pouncer', 0.4, 2], ['spewer', 0.3, 3], ['bloater', 0.25, 5], ['flask_thrower', 0.35, 2]], elite: ['rammer', 'rammer'], boss: ['abomination'], hpMul: 2.3 },
  { id: 'street', name: 'Neon Street', sub: 'The city burns. Hold the crossroads.', art: 'linear-gradient(rgba(0,0,0,0) 35%,rgba(10,4,18,.85)),url(assets/waves/stage_street.jpg)',
    pool: [['shopper', 1], ['janitor', 0.8], ['clown', 0.6], ['riot_guard', 0.35, 3], ['pouncer', 0.4, 2], ['spewer', 0.3, 4], ['bloater', 0.25, 5], ['bottle_thrower', 0.35, 2], ['brick_thrower', 0.2, 3]], elite: ['juggernaut'], boss: ['abomination', 'juggernaut'], hpMul: 5 },
  { id: 'zoo', name: 'Mandai Zoo', sub: 'The animals got out. They changed.', art: 'linear-gradient(rgba(0,0,0,0) 35%,rgba(6,14,6,.85)),url(assets/waves/stage_zoo.jpg)',
    pool: [['walker_male', 0.5], ['walker_female', 0.4], ['z_monkey', 1], ['z_hyena', 0.6, 2], ['z_porcupine', 0.45, 2], ['z_croc', 0.35, 3], ['brick_thrower', 0.2, 4]], elite: ['z_rhino', 'z_gorilla'], boss: ['z_elephant'], hpMul: 7.5 },
];
const WAVES = 9; // waves mode; base mode uses NIGHTS

const SKILLS = {
  dmg:      { name: 'Hollow Points', ic: '🩸', d: l => `+15% damage (${15 * l}% total)`, max: 5 },
  rof:      { name: 'Rapid Fire', ic: '⚡', d: l => `+12% fire rate`, max: 5 },
  multi:    { name: 'Split Shot', ic: '🔱', d: l => `+1 extra bullet (70% damage)`, max: 3 },
  pierce:   { name: 'Penetrator', ic: '🗡️', d: l => `Bullets pierce +1 zombie`, max: 3 },
  crit:     { name: 'Deadeye', ic: '🎯', d: l => `+12% critical chance (x2.2 dmg)`, max: 5 },
  boom:     { name: 'Explosive Rounds', ic: '💥', d: l => `${12 * l}% chance bullets explode`, max: 5 },
  frost:    { name: 'Cryo Rounds', ic: '❄️', d: l => `Hits slow zombies ${15 + l * 7}%`, max: 4 },
  drone:    { name: 'Combat Drone', ic: '🛸', d: l => l === 1 ? 'A drone circles you and shoots' : `+1 drone, +damage`, max: 4 },
  blades:   { name: 'Saw Blades', ic: '🪚', d: l => l === 1 ? 'Spinning blades shred nearby zombies' : `+1 blade, faster spin`, max: 5 },
  molotov:  { name: 'Molotov Rain', ic: '🍾', d: l => l === 1 ? 'Lob molotovs that leave fire pools' : `More molotovs, bigger fire`, max: 5 },
  tesla:    { name: 'Tesla Coil', ic: '🌩️', d: l => l === 1 ? 'Lightning chains between zombies' : `+2 chain jumps, +damage`, max: 5 },
  mines:    { name: 'Proximity Mines', ic: '🧨', d: l => l === 1 ? 'Drop mines as you move' : `Faster mines, bigger blast`, max: 4 },
  hp:       { name: 'Body Armor', ic: '🦺', d: l => `+25% max HP and heal 25%`, max: 5 },
  regen:    { name: 'Stim Pack', ic: '💊', d: l => `Regenerate ${l}% HP per second`, max: 4 },
  speed:    { name: 'Sneakers', ic: '👟', d: l => `+10% move speed`, max: 4 },
  magnet:   { name: 'Scavenger', ic: '🧲', d: l => `+60% pickup range`, max: 3 },
  shield:   { name: 'Riot Shield', ic: '🛡️', d: l => `Block a hit every ${11 - l * 2}s`, max: 4 },
};

const HQ_UP = {
  atk:   { name: 'Firepower', ic: '🔥', d: '+8% damage per level', max: 15, base: 60, k: 1.45 },
  hp:    { name: 'Toughness', ic: '❤️', d: '+10% max HP per level', max: 15, base: 60, k: 1.45 },
  rof:   { name: 'Trigger Discipline', ic: '⚡', d: '+4% fire rate per level', max: 10, base: 90, k: 1.5 },
  crit:  { name: 'Marksman', ic: '🎯', d: '+2% crit chance per level', max: 10, base: 90, k: 1.5 },
  coin:  { name: 'Looter', ic: '💰', d: '+10% coins from runs', max: 10, base: 120, k: 1.55 },
  start: { name: 'Head Start', ic: '🚀', d: 'Start each run with +1 power-up', max: 3, base: 600, k: 2.4 },
};

// ============================================================
//  SAVE
// ============================================================
const SAVE_KEY = 'dc_waves_v1';
const SAVE = Object.assign({ coins: 300, hero: 'jax', gun: 'pistol', heroes: ['jax'], guns: ['pistol'], hq: {}, stage: 0, unlocked: 1, stars: {}, sound: true, best: {}, wlv: {}, melee: 'machete', melees: ['machete'], diff: 0, cleared: {} }, (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} };
const hqLv = k => SAVE.hq[k] || 0;
const hqCost = k => Math.round(HQ_UP[k].base * Math.pow(HQ_UP[k].k, hqLv(k)) / 10) * 10;
const wLv = id => SAVE.wlv[id] || 1;
const wCost = (id, isMelee) => { const w = isMelee ? MELEE[id] : GUNS[id]; return Math.round(RAR[w.r].up * Math.pow(1.45, wLv(id) - 1) / 10) * 10; };
const diffOpen = (si, di) => { const b = (SAVE.mode || 'waves') === 'base'; return di === 0 ? si < (b ? (SAVE.bUnlocked || 1) : SAVE.unlocked) : !!SAVE.cleared[(b ? 'b_' : '') + STAGES[si].id + '_' + (di - 1)]; };
const hqLevel = () => 1 + Math.floor(Object.keys(HQ_UP).reduce((s, k) => s + hqLv(k), 0) / 3);

// ============================================================
//  RENDERER / SCENE
// ============================================================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let PR = Math.min(window.devicePixelRatio || 1, TOUCH ? 2 : 1.75);
renderer.setPixelRatio(PR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 200);
const CAM_OFF = V3(0, 17.5, 12.5);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true;
sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const world = new THREE.Group(); scene.add(world);
FX.initFX(scene);
let CAM_WIDE = false;
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = w / h;
  // keep ~17m visible horizontally in portrait, at least ~21m vertically in landscape
  const dist = CAM_OFF.length(), halfW = CAM_WIDE ? 9.2 : 7.4, halfH = CAM_WIDE ? 11.5 : 9.5;
  const vW = 2 * Math.atan(Math.tan(Math.atan(halfW / dist)) / camera.aspect), vH = 2 * Math.atan(halfH / dist);
  camera.fov = THREE.MathUtils.radToDeg(Math.max(vW, vH)); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- procedural textures ----------
function ctex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
function speckle(g, w, h, n, cols, s0 = 1, s1 = 3) { for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); const s = rnd(s0, s1); g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
function blotch(g, w, h, n, col, r0, r1) { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = rnd(r0, r1); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }
const TEX = {};
function makeTextures() {
  TEX.asphalt = ctex(512, 512, (g, w, h) => { g.fillStyle = '#5b5049'; g.fillRect(0, 0, w, h); blotch(g, w, h, 40, 'rgba(60,48,40,.18)', 40, 140); blotch(g, w, h, 25, 'rgba(150,120,90,.10)', 40, 120); speckle(g, w, h, 3500, ['#544a43', '#6a5e55', '#4a413b'], 1, 2);
    g.strokeStyle = 'rgba(40,32,28,.5)'; g.lineWidth = 1.5; for (let i = 0; i < 7; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rnd(-30, 30); y += rnd(-30, 30); g.lineTo(x, y); } g.stroke(); }
    blotch(g, w, h, 5, 'rgba(30,22,18,.3)', 12, 30); });
  TEX.labFloor = ctex(512, 512, (g, w, h) => { g.fillStyle = '#3d4654'; g.fillRect(0, 0, w, h); const s = 128;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = `hsl(215,${rnd(8, 14)}%,${rnd(26, 33)}%)`; g.fillRect(x + 2, y + 2, s - 4, s - 4); }
    speckle(g, w, h, 4000, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.12)'], 1, 3); blotch(g, w, h, 18, 'rgba(10,14,20,.35)', 20, 80); blotch(g, w, h, 4, 'rgba(90,255,90,.12)', 15, 40);
    g.strokeStyle = 'rgba(10,12,16,.8)'; g.lineWidth = 4; for (let i = 0; i <= w; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  TEX.street = ctex(512, 512, (g, w, h) => { g.fillStyle = '#2b2d33'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#24262b', '#35373e', '#1e1f23', '#3d3f47'], 1, 2.5); blotch(g, w, h, 30, 'rgba(10,10,14,.4)', 20, 90); blotch(g, w, h, 10, 'rgba(120,140,200,.1)', 20, 70); });
  TEX.sidewalk = ctex(256, 256, (g, w, h) => { g.fillStyle = '#5c5a60'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a383d'; g.lineWidth = 3; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } speckle(g, w, h, 2500, ['#4f4d53', '#6a686e'], 1, 2); });
  const corr = (base, dark, hi) => ctex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = dark; g.fillRect(x, 0, 5, h); g.fillStyle = hi; g.fillRect(x + 8, 0, 3, h); }
    blotch(g, w, h, 12, 'rgba(120,60,20,.35)', 10, 40); speckle(g, w, h, 900, ['rgba(0,0,0,.2)', 'rgba(255,255,255,.07)'], 1, 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); });
  TEX.cont = [corr('#c4552a', '#8e3a1a', '#e27a48'), corr('#2f6aa3', '#1f4a75', '#4f8cc8'), corr('#3f8a4a', '#2a6232', '#62ad6b'), corr('#b8a23a', '#857324', '#dcc85a'), corr('#8b3030', '#601c1c', '#ad4a4a')];
  TEX.contTop = ctex(256, 256, (g, w, h) => { g.fillStyle = '#7a7672'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 4); } blotch(g, w, h, 14, 'rgba(130,60,20,.45)', 10, 50); speckle(g, w, h, 800, ['rgba(0,0,0,.25)'], 1, 3); });
  TEX.crate = ctex(256, 256, (g, w, h) => { g.fillStyle = '#9a6b3c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = `hsl(30,${rnd(35, 45)}%,${rnd(36, 44)}%)`; g.fillRect(0, y + 2, w, 28); }
    g.strokeStyle = '#5a3a1c'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14); g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke(); });
  TEX.barrel = ctex(256, 128, (g, w, h) => { g.fillStyle = '#c4231a'; g.fillRect(0, 0, w, h); for (const y of [14, h - 18]) { g.fillStyle = '#8a1510'; g.fillRect(0, y, w, 6); }
    g.fillStyle = '#ffd400'; g.fillRect(w * 0.3, h * 0.33, w * 0.4, h * 0.34); g.fillStyle = '#111'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('⚠', w * 0.5, h * 0.61); blotch(g, w, h, 6, 'rgba(60,20,10,.4)', 8, 26); });
  TEX.wall = ctex(256, 256, (g, w, h) => { g.fillStyle = '#8d939e'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f3542'; g.fillRect(0, h * 0.72, w, h * 0.28); g.fillStyle = '#ffcd3a'; g.fillRect(0, h * 0.7, w, 6); speckle(g, w, h, 1200, ['rgba(0,0,0,.12)'], 1, 3); blotch(g, w, h, 6, 'rgba(60,70,60,.3)', 10, 40); });
  TEX.wallTop = ctex(64, 64, (g, w, h) => { g.fillStyle = '#1b1f27'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcd3a'; for (let i = -64; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 8, 0); g.lineTo(i + 8 + 64, 64); g.lineTo(i + 64, 64); g.fill(); } });
  TEX.roof = ctex(512, 512, (g, w, h) => { g.fillStyle = '#4a4650'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, ['#3e3a44', '#57535d', '#35323a'], 1, 3); g.fillStyle = '#2a2830'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
    for (let i = 0; i < 5; i++) { const x = rnd(40, w - 120), y = rnd(40, h - 120); g.fillStyle = '#6b6870'; g.fillRect(x, y, 70, 50); g.fillStyle = '#2a2830'; g.fillRect(x + 8, y + 8, 54, 34); } blotch(g, w, h, 10, 'rgba(20,20,25,.4)', 20, 60); });
  TEX.facade = ctex(256, 256, (g, w, h) => { g.fillStyle = '#3a3440'; g.fillRect(0, 0, w, h); for (let y = 10; y < h; y += 52) for (let x = 12; x < w; x += 48) { const lit = Math.random() < 0.35; g.fillStyle = lit ? pick(['#ffd27a', '#ffb347', '#8fd3ff']) : '#15131a'; g.fillRect(x, y, 30, 34); } });
  TEX.car = cols => ctex(128, 256, (g, w, h) => { g.fillStyle = cols; g.fillRect(0, 0, w, h); g.fillStyle = '#1a2230'; g.fillRect(14, 60, w - 28, 50); g.fillRect(14, 170, w - 28, 36); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(20, 64, 20, 40); blotch(g, w, h, 6, 'rgba(0,0,0,.4)', 10, 30); });
  TEX.lid = ctex(64, 64, (g, w, h) => { g.fillStyle = '#7a1510'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a0a06'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.stroke(); g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(20, 22, 5, 0, 7); g.fill(); g.fillStyle = '#ffd400'; g.fillRect(28, 30, 12, 4); });
  TEX.laser = ctex(64, 8, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(0.5, 'rgba(255,60,40,1)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.ring = ctex(128, 128, (g, w, h) => { g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke(); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 60); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(255,255,255,.45)'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); });
  TEX.shadow = ctex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.blood = ctex(128, 128, (g, w, h) => { for (let i = 0; i < 9; i++) { const x = 64 + rnd(-30, 30), y = 64 + rnd(-30, 30), r = rnd(8, 26); g.fillStyle = 'rgba(70,140,40,.85)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } speckle(g, w, h, 60, ['rgba(70,140,40,.8)'], 2, 5); });
  TEX.fire = ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,120,.9)'); gr.addColorStop(0.5, 'rgba(255,110,20,.6)'); gr.addColorStop(1, 'rgba(160,20,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  TEX.goo = ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(160,255,60,.85)'); gr.addColorStop(0.7, 'rgba(80,200,30,.55)'); gr.addColorStop(1, 'rgba(40,120,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
makeTextures();
const texLoader = new THREE.TextureLoader();
function imgTex(url) { const t = texLoader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
TEX.yardImg = imgTex('assets/waves/floor_yard.jpg'); TEX.dirtImg = imgTex('assets/waves/floor_dirt.jpg'); TEX.labImg = imgTex('assets/waves/floor_lab.jpg'); TEX.concImg = imgTex('assets/waves/wall_concrete.jpg');
const MAT = {
  shadow: new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false }),
  laser: new THREE.MeshBasicMaterial({ map: TEX.laser, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  tracer: new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  ring: new THREE.MeshBasicMaterial({ map: TEX.ring, transparent: true, depthWrite: false, color: 0xff3020 }),
  blood: new THREE.MeshBasicMaterial({ map: TEX.blood, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
  fire: new THREE.MeshBasicMaterial({ map: TEX.fire, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  goo: new THREE.MeshBasicMaterial({ map: TEX.goo, transparent: true, depthWrite: false }),
};
const flatGeo = new THREE.PlaneGeometry(1, 1); flatGeo.rotateX(-Math.PI / 2);

// ============================================================
//  MODELS
// ============================================================
const gltfLoader = new GLTFLoader(); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
initWeapons3D(gltfLoader, n => `assets/models/${n}.glb`);
const GLB = {};
function loadGLB(id) { return GLB[id] || (GLB[id] = new Promise(res => gltfLoader.load(`assets/models/${id}.glb`, g => {
  g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 0.9; } });
  g.box = new THREE.Box3().setFromObject(g.scene); res(g); }, undefined, () => res(null)))); }
// clone a rigged character at a given height
function makeChar(g, h) {
  const model = SkeletonUtils.clone(g.scene); const box = g.box; const sc = h / (box.max.y - box.min.y || 1);
  model.scale.setScalar(sc); model.position.y = -box.min.y * sc;
  const holder = new THREE.Group(); holder.rotation.order = 'YXZ'; holder.add(model);
  const root = new THREE.Group(); root.add(holder);
  const sh = new THREE.Mesh(flatGeo, MAT.shadow); sh.position.y = 0.02; sh.renderOrder = -1; root.add(sh);
  return { root, holder, model, rig: new Rig(model), sh };
}
// ---------- procedural chibi zoo animals (stand-ins until the Tripo models arrive) ----------
const ANIMALS = {
  monkey:    { body: 0x6f7a62, belly: 0xb8b090, eye: 0xffe04a, quad: false, arms: 1, tail: 1, ears: 1 },
  hyena:     { body: 0x9a8058, belly: 0x5a4a3a, eye: 0xff3020, quad: true, len: 1.3, snout: 0.5, ears: 1, tail: 1, spots: 0x4a3a28 },
  porcupine: { body: 0x6a4a5a, belly: 0xa08a7a, eye: 0x7dff4a, quad: false, arms: 1, quills: 1 },
  croc:      { body: 0x4f6a48, belly: 0x9aa878, eye: 0xd8e0c0, quad: true, len: 2.2, low: 1, snout: 1.1, tail: 2, plates: 1 },
  rhino:     { body: 0x7a7a80, belly: 0x5a5a60, eye: 0xff3020, quad: true, len: 1.5, snout: 0.5, horn: 1, ears: 1, plates: 1 },
  gorilla:   { body: 0x3a3a40, belly: 0x7a6a60, eye: 0xff8a20, quad: false, arms: 2, bulk: 1 },
  elephant:  { body: 0x7c7884, belly: 0x605c68, eye: 0xc060ff, quad: true, len: 1.5, trunk: 1, tusks: 1, ears: 2, tumors: 0x9a40d0 },
};
function makeAnimal(kind, h) {
  const A = ANIMALS[kind] || ANIMALS.monkey; const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const mb = mat(A.body), ml = mat(A.belly), me = new THREE.MeshStandardMaterial({ color: A.eye, emissive: A.eye, emissiveIntensity: 1.4 }), mbone = mat(0xe8e0c8);
  const g = new THREE.Group(); const legs = []; const sph = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  const leg = (x, z, len, r, parent = g, y0 = len) => { const piv = new THREE.Group(); piv.position.set(x, y0, z); const l = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, len, 8), mb); l.position.y = -len / 2; l.castShadow = true; piv.add(l); parent.add(piv); legs.push(piv); return piv; };
  let head;
  if (A.quad) { const L = A.len, lh = A.low ? 0.18 : 0.32, by = lh + 0.32;
    sph(0.42, mb, 0, by, 0, 1, A.low ? 0.6 : 0.85, L); if (A.spots) for (let i = 0; i < 5; i++) sph(0.09, mat(A.spots), rnd(-0.3, 0.3), by + 0.3, rnd(-L * 0.3, L * 0.3));
    for (const [x, z] of [[-0.25, L * 0.28], [0.25, L * 0.28], [-0.25, -L * 0.28], [0.25, -L * 0.28]]) leg(x, z, lh + 0.1, A.low ? 0.09 : 0.11);
    head = sph(0.4, mb, 0, by + (A.low ? 0.05 : 0.25), L * 0.42 + 0.25, 1, 0.9, 1); // big chibi head
    if (A.snout) sph(0.22, ml, 0, head.position.y - 0.08, head.position.z + 0.3 + A.snout * 0.2, 0.9, A.low ? 0.45 : 0.7, 1 + A.snout);
    if (A.tail) { const t = sph(0.1, mb, 0, by + 0.05, -L * 0.42 - 0.1 * A.tail, 1, 1, 2 + A.tail); }
    if (A.trunk) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.75, 8), mb); tr.position.set(0, head.position.y - 0.35, head.position.z + 0.32); tr.rotation.x = 0.35; g.add(tr); }
  } else { const bulk = A.bulk ? 1.3 : 1;
    leg(-0.16 * bulk, 0, 0.32, 0.09 * bulk); leg(0.16 * bulk, 0, 0.32, 0.09 * bulk);
    sph(0.32 * bulk, mb, 0, 0.56, 0, 1, 1.05, 0.9); sph(0.2 * bulk, ml, 0, 0.55, 0.15 * bulk, 1, 1.1, 0.6);
    for (const sx of [-1, 1]) leg(sx * 0.36 * bulk, 0.04, 0.32 + 0.12 * (A.arms - 1), 0.07 * bulk * A.arms, g, 0.72);
    head = sph(0.38, mb, 0, 1.05, 0.05); sph(0.24, ml, 0, 0.98, 0.25, 1, 0.8, 0.6);
    if (A.tail) sph(0.06, mb, 0, 0.4, -0.35, 1, 1, 4);
    if (A.quills) for (let i = 0; i < 26; i++) { const q = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.55, 5), mbone); const a = rnd(-1.4, 1.4), b = rnd(0.2, 1.6); q.position.set(Math.sin(a) * 0.3, 0.6 + Math.cos(b) * 0.4, -0.15 - Math.sin(b) * 0.15); q.rotation.set(-0.9 - b * 0.3, 0, -a * 0.6); g.add(q); }
  }
  const hy = head.position.y, hz = head.position.z;
  for (const sx of [-1, 1]) { sph(0.07, me, sx * 0.15, hy + 0.06, hz + 0.33, 1, 1, 0.5);
    if (A.ears) sph(0.12 * A.ears, mb, sx * (0.3 + 0.1 * A.ears), hy + 0.2, hz - 0.05, 0.4, 1, 0.8 + 0.4 * (A.ears - 1));
    if (A.tusks) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6, 6), mbone); t.position.set(sx * 0.18, hy - 0.3, hz + 0.42); t.rotation.x = 1.9; g.add(t); } }
  if (A.horn) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 7), mbone); hn.position.set(0, hy + 0.12, hz + 0.6); hn.rotation.x = 0.55; g.add(hn); }
  if (A.plates) for (let i = 0; i < 4; i++) { const pl = boxMesh(0.26, 0.08, 0.24, mat(0x5a5a5a)); pl.position.set(0, (A.quad ? (A.low ? 0.75 : 0.92) : 0.9), (i - 1.5) * 0.3); g.add(pl); }
  if (A.tumors) for (let i = 0; i < 5; i++) sph(0.13, new THREE.MeshStandardMaterial({ color: A.tumors, emissive: A.tumors, emissiveIntensity: 0.5 }), rnd(-0.25, 0.25), 1.0, rnd(-0.4, 0.3));
  const box = new THREE.Box3().setFromObject(g); const sc = h / (box.max.y - box.min.y || 1); g.scale.setScalar(sc);
  const holder = new THREE.Group(); holder.rotation.order = 'YXZ'; holder.add(g);
  const root = new THREE.Group(); root.add(holder);
  const sh = new THREE.Mesh(flatGeo, MAT.shadow); sh.position.y = 0.02; sh.renderOrder = -1; root.add(sh);
  return { root, holder, model: g, rig: { apply() {}, ok: false }, sh, legs, head, quad: !!A.quad };
}
// static prop at a given max footprint; returns group sitting on y=0 and its size
async function makeProp(id, size, rotY = 0) {
  const g = await loadGLB(id); if (!g) return null;
  const inner = g.scene.clone(true); inner.rotation.y = rotY; const wrap = new THREE.Group(); wrap.add(inner); wrap.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(wrap); const s = b.getSize(V3()); inner.scale.setScalar(size / Math.max(s.x, s.z)); wrap.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(wrap); const c = b.getCenter(V3()); inner.position.set(-c.x, -b.min.y, -c.z);
  inner.traverse(o => { if (o.isMesh) { o.receiveShadow = true; } });
  b = new THREE.Box3().setFromObject(wrap); return { obj: wrap, sx: b.max.x - b.min.x, sz: b.max.z - b.min.z, sy: b.max.y - b.min.y };
}

// ============================================================
//  GAME STATE
// ============================================================
const G = { state: 'load', t: 0, stage: 0, wave: 0, paused: false, diff: 0 };
let P = null; // player
const zombies = [], bullets = [], drops = [], hazards = [], barrels = [], enemyShots = [], mines = [], tracers = [], crates = [], timers = [];
const colliders = []; // {x0,x1,z0,z1,h,solid:bool(blocks bullets)}
let MAP = { w: 60, h: 60 };

// ---------- collision helpers ----------
function pushOut(pos, r) {
  for (const c of colliders) {
    if (pos.x + r < c.x0 || pos.x - r > c.x1 || pos.z + r < c.z0 || pos.z - r > c.z1) continue;
    const cx = clamp(pos.x, c.x0, c.x1), cz = clamp(pos.z, c.z0, c.z1); let dx = pos.x - cx, dz = pos.z - cz; const d = Math.hypot(dx, dz);
    if (d > 0.0001) { if (d < r) { pos.x += dx / d * (r - d); pos.z += dz / d * (r - d); } }
    else { // centre inside box: push out along smallest axis
      const l = pos.x - c.x0, rr = c.x1 - pos.x, t = pos.z - c.z0, b = c.z1 - pos.z, m = Math.min(l, rr, t, b);
      if (m === l) pos.x = c.x0 - r; else if (m === rr) pos.x = c.x1 + r; else if (m === t) pos.z = c.z0 - r; else pos.z = c.z1 + r;
    }
  }
  pos.x = clamp(pos.x, -MAP.w / 2 + r, MAP.w / 2 - r); pos.z = clamp(pos.z, -MAP.h / 2 + r, MAP.h / 2 - r);
}
function segBlocked(ax, az, bx, bz) { // returns t of first solid hit or 1
  let best = 1; const dx = bx - ax, dz = bz - az;
  for (const c of colliders) {
    if (!c.solid) continue;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[ax, dx, c.x0, c.x1], [az, dz, c.z0, c.z1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { t0 = 2; break; } continue; }
      let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) break;
    }
    if (t0 <= t1 && t0 < best && t0 >= 0) best = t0;
  }
  return best;
}
function addBox(x, z, sx, sz, h, solid = true) { const c = { x0: x - sx / 2, x1: x + sx / 2, z0: z - sz / 2, z1: z + sz / 2, h, solid }; colliders.push(c); return c; }

// ---------- flow field (zombie path-finding toward the player) ----------
const FF = { cs: 1, nx: 0, nz: 0, block: null, dist: null, t: 0, cx: -1, cz: -1 };
function buildGrid() {
  FF.nx = Math.ceil(MAP.w / FF.cs); FF.nz = Math.ceil(MAP.h / FF.cs); FF.block = new Uint8Array(FF.nx * FF.nz); FF.cost = new Float32Array(FF.nx * FF.nz).fill(1); FF.dist = new Float32Array(FF.nx * FF.nz).fill(1e9);
  for (let j = 0; j < FF.nz; j++) for (let i = 0; i < FF.nx; i++) {
    const x = -MAP.w / 2 + (i + 0.5) * FF.cs, z = -MAP.h / 2 + (j + 0.5) * FF.cs;
    FF.cost[j * FF.nx + i] = 1; for (const c of colliders) if (x > c.x0 - 0.35 && x < c.x1 + 0.35 && z > c.z0 - 0.35 && z < c.z1 + 0.35) { if (c.soft || towers.some(t => t.col === c)) FF.cost[j * FF.nx + i] = isBase() ? 40 : 14; else if (!barrels.some(b => b.col === c)) { FF.block[j * FF.nx + i] = 1; break; } else FF.cost[j * FF.nx + i] = 4; }
  }
}
const cellOf = (x, z) => [clamp(Math.floor((x + MAP.w / 2) / FF.cs), 0, FF.nx - 1), clamp(Math.floor((z + MAP.h / 2) / FF.cs), 0, FF.nz - 1)];
const queue = new Int32Array(200000);
function updateFlow() {
  const D = FF.dist; let qh = 0, qt = 0;
  if (isBase()) { if (FF.cx === -7) return; FF.cx = -7; D.fill(1e9); const c = HQ.col; // multi-source: every free cell hugging the HQ
    for (let j = 0; j < FF.nz; j++) for (let i = 0; i < FF.nx; i++) { const x = -MAP.w / 2 + (i + 0.5) * FF.cs, z = -MAP.h / 2 + (j + 0.5) * FF.cs; const n = j * FF.nx + i; if (FF.block[n]) continue;
      if (x > c.x0 - 1.6 && x < c.x1 + 1.6 && z > c.z0 - 1.6 && z < c.z1 + 1.6) { D[n] = 0; queue[qt++] = n; } } }
  else { const [ci, cj] = cellOf(P.pos.x, P.pos.z); if (ci === FF.cx && cj === FF.cz) return; FF.cx = ci; FF.cz = cj;
  D.fill(1e9); const s = cj * FF.nx + ci; D[s] = 0; queue[qt++] = s; }
  const N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  while (qh < qt) { // approximate Dijkstra via BFS with relax (fine for small grids)
    const c = queue[qh++]; const i = c % FF.nx, j = (c / FF.nx) | 0; const dc = D[c];
    for (const [di, dj, w] of N) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= FF.nx || nj >= FF.nz) continue; const n = nj * FF.nx + ni; if (FF.block[n]) continue;
      if (w > 1 && (FF.block[j * FF.nx + ni] || FF.block[nj * FF.nx + i])) continue; const nd = dc + w * FF.cost[n]; if (nd < D[n] - 0.01) { D[n] = nd; if (qt < queue.length) queue[qt++] = n; } }
  }
}
const _fd = V3();
function flowDir(x, z) {
  const [i, j] = cellOf(x, z); let best = FF.dist[j * FF.nx + i], bi = i, bj = j;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= FF.nx || nj >= FF.nz) continue; const d = FF.dist[nj * FF.nx + ni]; if (d < best) { best = d; bi = ni; bj = nj; } }
  if (bi === i && bj === j) return null;
  _fd.set(-MAP.w / 2 + (bi + 0.5) * FF.cs - x, 0, -MAP.h / 2 + (bj + 0.5) * FF.cs - z); return _fd.normalize();
}

// ============================================================
//  STAGE BUILDING
// ============================================================
function groundPlane(tex, w, h, rep, tint = 0xffffff) { const t = tex.clone(); t.needsUpdate = !!tex.image; t.repeat.set(rep[0], rep[1]); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, color: tint, roughness: 0.95, metalness: 0 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; world.add(m); return m; }
function boxMesh(sx, sy, sz, mats) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mats); m.castShadow = true; m.receiveShadow = true; return m; }
function container(x, z, rotated, stack = 1, ci) {
  const L = 6.1, W = 2.44, H = 2.6; const sx = rotated ? W : L, sz = rotated ? L : W;
  for (let s = 0; s < stack; s++) {
    const side = TEX.cont[ci ?? ((Math.random() * TEX.cont.length) | 0)]; ci = undefined;
    const sm = new THREE.MeshStandardMaterial({ map: side, roughness: 0.7, metalness: 0.35 }); const tm = new THREE.MeshStandardMaterial({ map: TEX.contTop, color: side.image ? 0xffffff : 0xffffff, roughness: 0.8, metalness: 0.3 });
    const m = boxMesh(L, H, W, [sm, sm, tm, tm, sm, sm]); m.rotation.y = rotated ? Math.PI / 2 : 0; m.position.set(x, H / 2 + s * H, z); world.add(m);
  }
  addBox(x, z, sx, sz, H * stack);
}
function crate(x, z, s = 1.3) { const m = boxMesh(s, s, s, new THREE.MeshStandardMaterial({ map: TEX.crate, roughness: 0.9 })); m.position.set(x, s / 2, z); const grp = new THREE.Group(); grp.add(m); world.add(grp); addBox(x, z, s, s, s); swapProp(grp, m, 'wv_crate', s * 1.05, x, z); }
const barrelGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.1, 16);
function barrel(x, z) {
  const m = new THREE.Mesh(barrelGeo, [new THREE.MeshStandardMaterial({ map: TEX.barrel, roughness: 0.5, metalness: 0.4 }), new THREE.MeshStandardMaterial({ map: TEX.lid, roughness: 0.5, metalness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0x5a0e0a })]);
  m.position.set(0, 0.55, 0); m.castShadow = true; const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.add(m); world.add(grp);
  const b = { pos: V3(x, 0, z), r: 0.45, hp: 30, hp0: 30, mesh: grp, alive: true, col: addBox(x, z, 0.8, 0.8, 1.1, false) }; barrels.push(b);
  swapProp(grp, m, 'wv_barrel', 0.9); return b;
}
function wall(x0, z0, x1, z1, h = 2.4, t = 0.35) { // axis-aligned wall segment
  const sx = Math.abs(x1 - x0) || t, sz = Math.abs(z1 - z0) || t, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  const wt = TEX.wall.clone(); wt.needsUpdate = true; wt.repeat.set(Math.max(sx, sz) / 3, 1);
  const sm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.85 }); const tm = new THREE.MeshStandardMaterial({ map: TEX.wallTop, roughness: 0.8 });
  const m = boxMesh(sx, h, sz, [sm, sm, tm, tm, sm, sm]); m.position.set(x, h / 2, z); world.add(m); addBox(x, z, sx, sz, h);
}
function light(color, inten, dist, x, y, z) { const l = new THREE.PointLight(color, inten, dist, 1.6); l.position.set(x, y, z); world.add(l); return l; }
function glowBox(sx, sy, sz, color, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 2.2 })); m.position.set(x, y, z); world.add(m); return m; }
function decal(mat, x, z, s, rot = Math.random() * 6) { const m = new THREE.Mesh(flatGeo, mat); m.position.set(x, 0.015, z); m.scale.set(s, 1, s); m.rotation.y = rot; world.add(m); return m; }
const ANIMATED = []; // things that flicker etc.
// Optional Tripo models (assets/models/wv_*.glb): when present they replace the procedural stand-ins
const OPT = {}; function optProp(id) { return OPT[id] || (OPT[id] = fetch(`assets/models/${id}.glb`, { method: 'HEAD' }).then(r => r.ok).catch(() => false)); }
// ---------- flying debris (barrel shards, planks, brass casings, metal scrap) ----------
const debris = [];
const DEB = { shard: new THREE.BoxGeometry(0.26, 0.05, 0.34), plank: new THREE.BoxGeometry(0.75, 0.06, 0.15), casing: new THREE.CylinderGeometry(0.028, 0.028, 0.1, 6), scrap: new THREE.BoxGeometry(0.2, 0.12, 0.16), lid: new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14) };
const DMAT = { red: new THREE.MeshStandardMaterial({ color: 0xb8231a, roughness: 0.5, metalness: 0.5 }), olive: new THREE.MeshStandardMaterial({ color: 0x5b6b34, roughness: 0.9 }), brass: new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 0.9, roughness: 0.25 }), metal: new THREE.MeshStandardMaterial({ color: 0x4f5a3a, metalness: 0.7, roughness: 0.4 }), grey: new THREE.MeshStandardMaterial({ color: 0x6b6f78, metalness: 0.8, roughness: 0.35 }) };
function spawnDebris(kind, mat, pos, n, o = {}) {
  for (let i = 0; i < n; i++) { if (debris.length > 140) { const old = debris.shift(); world.remove(old.m); }
    const m = new THREE.Mesh(DEB[kind], DMAT[mat]); m.castShadow = kind !== 'casing'; m.position.copy(pos).add(V3(rnd(-.3, .3), rnd(0, .4), rnd(-.3, .3))); m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); if (o.scale) m.scale.setScalar(o.scale); world.add(m);
    const a = Math.random() * 6.28, sp = rnd(0.4, 1) * (o.speed ?? 7); const v = o.dir ? o.dir.clone().multiplyScalar(sp).add(V3(rnd(-1, 1), 0, rnd(-1, 1))) : V3(Math.cos(a) * sp, 0, Math.sin(a) * sp); v.y = rnd(0.5, 1) * (o.up ?? 6);
    debris.push({ m, v, s: V3(rnd(-15, 15), rnd(-15, 15), rnd(-15, 15)), t: 0, life: o.life ?? 2.4, smoke: o.smoke && Math.random() < 0.5 }); }
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.t += dt; d.v.y -= 22 * dt; d.m.position.addScaledVector(d.v, dt);
    if (d.m.position.y < 0.04) { d.m.position.y = 0.04; if (Math.abs(d.v.y) > 1.5 && d.m.geometry === DEB.casing) sfx('dry', 0.05, 2.5); d.v.y = -d.v.y * 0.35; d.v.x *= 0.55; d.v.z *= 0.55; d.s.multiplyScalar(0.55); }
    d.m.rotation.x += d.s.x * dt; d.m.rotation.y += d.s.y * dt; d.m.rotation.z += d.s.z * dt;
    if (d.smoke && d.t < 0.8 && Math.random() < 0.5) FX.emit({ pos: d.m.position.clone(), tex: 'smoke', additive: false, color: 0x3a3634, vel: V3(0, 0.5, 0), life: 0.6, size0: 0.15, size1: 0.6, floor: false });
    if (d.t > d.life - 0.4) d.m.scale.setScalar(Math.max(0.01, (d.life - d.t) / 0.4) * (d.m.userData.s0 || 1));
    if (d.t >= d.life) { world.remove(d.m); debris.splice(i, 1); } }
}
// ---------- rigged Tripo props: find moving parts by bone / mesh name ----------
const _q = new THREE.Quaternion();
function rigParts(root) {
  const bones = [], all = []; root.traverse(o => { if (o.isBone) bones.push(o); if (o.isBone || o.isMesh) all.push(o); });
  const rotors = all.filter(o => /rotor|prop|fan|blade|spin/i.test(o.name));
  const head = bones.find(o => /head|turret|gun|top|upper|yaw|swivel|pivot|neck/i.test(o.name)) || null;
  const barrel = all.find(o => /barrel|muzzle|cannon/i.test(o.name)) || null;
  root.updateMatrixWorld(true);
  const upAxis = o => V3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(_q).invert()).normalize();
  rotors.forEach(r => { r.userData.axis = upAxis(r); });
  if (head) { head.userData.axis = upAxis(head); head.userData.rest = head.quaternion.clone(); }
  if (barrel) { barrel.userData.rest = barrel.position.clone(); }
  return { bones, rotors, head, barrel };
}
async function makeRigProp(id, size, rotY = 0) { // like makeProp but keeps skinning intact
  const g = await loadGLB(id); if (!g) return null;
  const inner = SkeletonUtils.clone(g.scene); inner.rotation.y = rotY; const wrap = new THREE.Group(); wrap.add(inner); wrap.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(wrap); const sz = b.getSize(V3()); inner.scale.setScalar(size / Math.max(sz.x, sz.z)); wrap.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(wrap); const c = b.getCenter(V3()); inner.position.set(-c.x, -b.min.y, -c.z);
  inner.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  wrap.updateMatrixWorld(true); b = new THREE.Box3().setFromObject(wrap); return { obj: wrap, inner, sy: b.max.y - b.min.y, parts: rigParts(wrap) };
}
const MODEL_FWD = { wv_drone: 0, wv_turret: 0 }; // both models already face +Z (turret aim is measured from its barrel bones)
// Drone: Tripo gave it a humanoid rig that doesn't match the propellers, so the mesh is split instead:
// triangles inside each of the 4 fan ducts become their own spinning rotor, the rest is the rigid body.
const DRONE_FANS = [[-0.36, 0.395, -0.274], [0.36, 0.395, -0.274], [-0.36, 0.39, 0.225], [0.36, 0.39, 0.225]], FAN_R = 0.092;
// world-space bind-pose position of vertex i (handles skinned + quantized meshes, where the de-quantization lives in the skeleton)
function bindPos(src, pos, i, out) { out.fromBufferAttribute(pos, i); if (src.isSkinnedMesh) { (src.applyBoneTransform || src.boneTransform).call(src, i, out); } return out.applyMatrix4(src.matrixWorld); }
let droneSplit = null;
async function getDroneSplit() {
  if (droneSplit) return droneSplit; const g = await loadGLB('wv_drone'); if (!g) return null;
  g.scene.updateMatrixWorld(true); let src = null; g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return null; if (src.isSkinnedMesh) src.skeleton.update();
  const geo = src.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, idx = geo.index, M = src.matrixWorld, NM = new THREE.Matrix3().getNormalMatrix(M);
  const buckets = [0, 1, 2, 3, 4].map(() => ({ p: [], n: [], u: [] })); const v = V3(), nn = V3();
  const tri = new Array(3), wp = [V3(), V3(), V3()]; const triCount = (idx ? idx.count : pos.count) / 3;
  for (let t = 0; t < triCount; t++) {
    for (let k = 0; k < 3; k++) { tri[k] = idx ? idx.getX(t * 3 + k) : t * 3 + k; bindPos(src, pos, tri[k], wp[k]); }
    const cx = (wp[0].x + wp[1].x + wp[2].x) / 3, cy = (wp[0].y + wp[1].y + wp[2].y) / 3, cz = (wp[0].z + wp[1].z + wp[2].z) / 3;
    let bk = 4; for (let f = 0; f < 4; f++) { const F = DRONE_FANS[f]; if (Math.hypot(cx - F[0], cz - F[2]) < FAN_R && cy > F[1] - 0.07 && cy < F[1] + 0.07) { bk = f; break; } }
    const B = buckets[bk], o = bk < 4 ? DRONE_FANS[bk] : [0, 0, 0];
    for (let k = 0; k < 3; k++) { B.p.push(wp[k].x - o[0], wp[k].y - o[1], wp[k].z - o[2]); if (nor) { nn.fromBufferAttribute(nor, tri[k]).applyMatrix3(NM).normalize(); B.n.push(nn.x, nn.y, nn.z); } if (uv) B.u.push(uv.getX(tri[k]), uv.getY(tri[k])); }
  }
  const mk = B => { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); if (B.n.length) gg.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); else gg.computeVertexNormals(); if (B.u.length) gg.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); return gg; };
  const mat = src.material; droneSplit = { body: mk(buckets[4]), fans: buckets.slice(0, 4).map(mk), mat }; return droneSplit;
}
function makeDroneModel(size) { // returns { obj, rotors[] } scaled so the footprint is `size`
  const S = droneSplit; const root = new THREE.Group(); const sc = size / 1.0; root.scale.setScalar(sc);
  const body = new THREE.Mesh(S.body, S.mat); body.castShadow = true; root.add(body); const rotors = [];
  S.fans.forEach((gg, f) => { const m = new THREE.Mesh(gg, S.mat); m.position.set(...DRONE_FANS[f]); m.castShadow = true; root.add(m); rotors.push({ o: m, axis: V3(0, 1, 0), dir: f === 0 || f === 3 ? 1 : -1 }); }); // diagonal pairs spin opposite ways
  return { obj: root, rotors };
}
async function swapProp(grp, stand, id, size, x = 0, z = 0) { if (!(await optProp(id))) return; const p = await makeProp(id, size, rnd(0, 6.28)); if (!p) return; p.obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); grp.remove(stand); grp.add(p.obj); p.obj.position.set(x, 0, z); }

async function buildYard() {
  MAP = { w: 64, h: 64 };
  scene.background = new THREE.Color(0x3a2418); scene.fog = new THREE.Fog(0x3a2418, 34, 62);
  hemi.color.set(0xffd6a8); hemi.groundColor.set(0x4a3020); hemi.intensity = 1.0;
  sun.color.set(0xffa860); sun.intensity = 2.1; sun.userData.off = V3(-14, 26, 10);
  groundPlane(TEX.yardImg, MAP.w + 30, MAP.h + 30, [7, 7], 0x8a7a6c);
  // outer ring of stacked containers
  for (let x = -27; x <= 27; x += 6.3) { container(x, -31, false, 2); container(x, 31, false, 2); }
  for (let z = -24; z <= 24; z += 6.3) { container(-31, z, true, 2); container(31, z, true, 2); }
  // inner stacks with lanes
  const spots = [[-16, -18, 0, 2], [-9.5, -18, 0, 1], [9, -19, 1, 1], [18, -14, 1, 2], [-19, -4, 1, 1], [16, 2, 0, 1], [22, 2, 0, 2], [-12, 9, 0, 2], [-5.8, 9, 0, 1], [5, 16, 1, 1], [16, 18, 0, 1], [-20, 20, 1, 2], [8, -6, 1, 1]];
  for (const [x, z, r, s] of spots) container(x, z, !!r, s);
  for (const [x, z] of [[-3, -13], [-1.6, -13.2], [12, 8], [12, 9.4], [-14, -9], [-24, 6], [24, -22], [3, 24]]) crate(x, z, rnd(1.1, 1.4));
  for (const [x, z] of [[-4, -4], [4.5, 4.8], [-10, 2], [10, -11], [-15, 15], [14, 12], [0, 12], [-22, -13], [20, -6], [-2, 20], [21, 24], [-25, -25], [6, -24]]) { barrel(x, z); if (Math.random() < 0.6) barrel(x + rnd(0.9, 1.1), z + rnd(-0.4, 0.4)); }
  // floodlights
  for (const [x, z] of [[-26, -26], [26, 26], [-26, 26], [26, -26]]) { light(0xffc070, 40, 26, x * 0.8, 6, z * 0.8); }
  const props = [['p_propane', 0.9, [[7, 1], [-7, -9]]], ['p_jerrycan', 0.7, [[-8, 14], [17, -9]]]];
  for (const [id, s, list] of props) for (const [x, z] of list) { const p = await makeProp(id, s); if (p) { p.obj.position.set(x, 0, z); world.add(p.obj); const b = { pos: V3(x, 0, z), r: 0.45, hp: 20, mesh: p.obj, alive: true, col: addBox(x, z, 0.7, 0.7, 1, false), big: id === 'p_propane' }; barrels.push(b); } }
}
async function buildLab() {
  MAP = { w: 56, h: 56 };
  scene.background = new THREE.Color(0x05070c); scene.fog = new THREE.Fog(0x05070c, 30, 55);
  hemi.color.set(0x8ab4ff); hemi.groundColor.set(0x101018); hemi.intensity = 0.42;
  sun.color.set(0x9cc4ff); sun.intensity = 0.9; sun.userData.off = V3(-8, 26, 12);
  groundPlane(TEX.labImg, MAP.w, MAP.h, [5, 5], 0x6a7484);
  const H = MAP.w / 2;
  wall(-H, -H, H, -H); wall(-H, H, H, H); wall(-H, -H, -H, H); wall(H, -H, H, H);
  // 3x3 rooms with doorways (gap 4.5m)
  const cells = [-H, -H / 3 * 1, H / 3, H]; const gap = 4.6;
  for (let k = 1; k <= 2; k++) {
    const c = cells[k];
    for (let r = 0; r < 3; r++) { const a = cells[r], b = cells[r + 1], m = (a + b) / 2;
      wall(c, a, c, m - gap / 2); wall(c, m + gap / 2, c, b); // vertical wall with door
      wall(a, c, m - gap / 2, c); wall(m + gap / 2, c, b, c); }
  }
  // furniture per room
  const tableM = new THREE.MeshStandardMaterial({ color: 0xb7c0cc, roughness: 0.4, metalness: 0.6 });
  for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) {
    const cx = (cells[r] + cells[r + 1]) / 2, cz = (cells[q] + cells[q + 1]) / 2; if (r === 1 && q === 1) continue;
    const kind = (r * 3 + q) % 3;
    if (kind === 0) { for (const dx of [-3.5, 3.5]) { const t = boxMesh(1.2, 0.95, 3.6, tableM); t.position.set(cx + dx, 0.48, cz); world.add(t); addBox(cx + dx, cz, 1.2, 3.6, 1, false);
      glowBox(0.7, 0.45, 0.06, pick([0x30ff90, 0x3ab0ff]), cx + dx, 1.2, cz - 0.6); } }
    else if (kind === 1) { for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.2, 18), new THREE.MeshStandardMaterial({ color: 0x40ff70, emissive: 0x23c040, emissiveIntensity: 1.2, transparent: true, opacity: 0.75, roughness: 0.1 }));
      tank.position.set(cx + dx, 1.1, cz + dz); world.add(tank); addBox(cx + dx, cz + dz, 1.4, 1.4, 2.2); ANIMATED.push({ m: tank, k: 'pulse', ph: Math.random() * 6 }); } light(0x40ff70, 14, 10, cx, 2.5, cz); }
    else { const p = await makeProp(pick(['m_vending', 'm_generator']), 2.2); if (p) { p.obj.position.set(cx, 0, cz - 3); world.add(p.obj); addBox(cx, cz - 3, p.sx, p.sz, p.sy); } crate(cx + 3, cz + 3); crate(cx - 3.2, cz + 2.6, 1.1); }
    light(pick([0x7fb0ff, 0xff3030, 0x7fb0ff]), 22, 14, cx, 3.2, cz);
    for (let i = 0; i < 3; i++) decal(MAT.goo, cx + rnd(-5, 5), cz + rnd(-5, 5), rnd(1, 2.5));
  }
  for (const [x, z] of [[-5, -5], [5, 5], [-6, 6], [16, 2], [-16, -3], [2, -17], [-2, 17], [20, 20], [-20, -20], [20, -20]]) barrel(x, z);
  const cl = light(0xffffff, 30, 14, 0, 4, 0); ANIMATED.push({ m: cl, k: 'flicker' });
  for (const [x, z] of [[-H + 0.4, 0], [H - 0.4, 0]]) { const s = glowBox(0.1, 1, 2, 0x3ab0ff, x, 1.4, z); }
}
async function buildZoo() {
  MAP = { w: 64, h: 64 };
  scene.background = new THREE.Color(0x1e2a18); scene.fog = new THREE.Fog(0x1e2a18, 34, 62);
  hemi.color.set(0xd8f0b0); hemi.groundColor.set(0x2a3a1a); hemi.intensity = 0.95;
  sun.color.set(0xffb060); sun.intensity = 1.9; sun.userData.off = V3(-14, 26, 10);
  groundPlane(TEX.dirtImg || TEX.yardImg, MAP.w + 30, MAP.h + 30, [7, 7], 0x7e9a62);
  const H = MAP.w / 2; const conc = new THREE.MeshStandardMaterial({ color: 0x8a8a7a, roughness: 0.95 });
  wall(-H, -H, H, -H); wall(-H, H, H, H); wall(-H, -H, -H, H); wall(H, -H, H, H);
  // stone paths (decor only)
  const pathM = new THREE.MeshStandardMaterial({ color: 0xb8a888, roughness: 1 });
  for (const [x, z, w, d] of [[0, 0, 6, MAP.h - 2], [0, 0, MAP.w - 2, 6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), pathM); m.position.set(x, 0.025, z); m.receiveShadow = true; world.add(m); }
  const postM = new THREE.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 0.5, metalness: 0.6 });
  const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.6));
    for (let i = 0; i <= n; i++) { const p = boxMesh(0.14, 1.5, 0.14, postM); p.position.set(lerp(x0, x1, i / n), 0.75, lerp(z0, z1, i / n)); world.add(p); }
    for (const y of [0.45, 1.35]) { const r = boxMesh(Math.abs(x1 - x0) || 0.08, 0.08, Math.abs(z1 - z0) || 0.08, postM); r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); world.add(r); }
    addBox((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) || 0.3, Math.abs(z1 - z0) || 0.3, 1.5); };
  const tree = (x, z, s = 1) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, 2.2 * s, 8), new THREE.MeshStandardMaterial({ color: 0x5a3e28 })); t.position.set(x, 1.1 * s, z); t.castShadow = true; world.add(t);
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 * s * rnd(0.8, 1.15), 0), new THREE.MeshStandardMaterial({ color: pick([0x3f7a34, 0x4a8a3a, 0x356a2c]), flatShading: true })); c.position.set(x + rnd(-0.6, 0.6) * s, 2.6 * s + i * 0.5 * s, z + rnd(-0.6, 0.6) * s); c.castShadow = true; world.add(c); }
    addBox(x, z, 0.7 * s, 0.7 * s, 3); };
  const rockM = new THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 1, flatShading: true });
  const boulder = (x, z, s) => { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockM); r.position.set(x, s * 0.55, z); r.rotation.set(rnd(0, 3), rnd(0, 3), 0); r.scale.y = 0.7; r.castShadow = true; world.add(r); addBox(x, z, s * 1.5, s * 1.5, s); };
  // four animal enclosures (one per quadrant) with an opening facing the central path
  const pens = [[-16, -16, 'croc'], [16, -16, 'apes'], [-16, 16, 'savanna'], [16, 16, 'elephant']];
  for (const [cx, cz, kind] of pens) { const a = 9, sx = Math.sign(cx), sz = Math.sign(cz);
    fence(cx - a, cz - sz * a, cx + a, cz - sz * a + 0.001); // side facing the horizontal path... with a gap
    fence(cx - sx * a, cz - a, cx - sx * a + 0.001, cz - 1.5); fence(cx - sx * a, cz + 1.5, cx - sx * a + 0.001, cz + a);
    if (kind === 'croc') { const pond = new THREE.Mesh(new THREE.CircleGeometry(4.2, 28), new THREE.MeshStandardMaterial({ color: 0x2a5a4a, roughness: 0.15, metalness: 0.3, emissive: 0x0a2a20 })); pond.rotation.x = -Math.PI / 2; pond.position.set(cx + sx * 1, 0.03, cz + sz * 1); world.add(pond); ANIMATED.push({ m: pond, k: 'pulse', ph: 0 }); boulder(cx - sx * 3, cz + sz * 4, 1.1); }
    if (kind === 'apes') { boulder(cx + sx * 3, cz + sz * 3, 1.6); boulder(cx - sx * 1, cz + sz * 5, 1.2); tree(cx + sx * 5, cz, 1.2); const tw = boxMesh(0.25, 3, 0.25, new THREE.MeshStandardMaterial({ color: 0x6a4a2a })); tw.position.set(cx, 1.5, cz + sz * 1); world.add(tw); addBox(cx, cz + sz * 1, 0.4, 0.4, 3); }
    if (kind === 'savanna') { tree(cx + sx * 3, cz + sz * 3, 1.4); boulder(cx - sx * 2, cz + sz * 5, 1.3); for (let i = 0; i < 4; i++) decal(MAT.blood, cx + rnd(-5, 5), cz + rnd(-5, 5), rnd(1, 2)); }
    if (kind === 'elephant') { boulder(cx + sx * 4, cz + sz * 4, 1.8); const trough = boxMesh(3.2, 0.6, 1.2, conc); trough.position.set(cx, 0.3, cz + sz * 4); world.add(trough); addBox(cx, cz + sz * 4, 3.2, 1.2, 0.6); }
    // broken sign at the pen
    const sg = boxMesh(1.6, 0.9, 0.08, new THREE.MeshStandardMaterial({ color: pick([0x3a8a4a, 0xd8a030, 0x3a6aa8]) })); sg.position.set(cx - sx * (a + 0.8), 1.6, cz - sz * 3); sg.rotation.z = rnd(-0.3, 0.3); world.add(sg);
    light(0xffc070, 18, 14, cx, 4, cz);
  }
  // kiosk + tram near the middle
  const kiosk = new THREE.Group(); const kb = boxMesh(3, 2.2, 2.4, new THREE.MeshStandardMaterial({ color: 0xe8d8b8 })); kb.position.y = 1.1; kiosk.add(kb);
  const roof = boxMesh(3.6, 0.25, 3, new THREE.MeshStandardMaterial({ color: 0xd84a3a })); roof.position.y = 2.35; kiosk.add(roof); kiosk.position.set(7, 0, -6.5); world.add(kiosk); addBox(7, -6.5, 3, 2.4, 2.4);
  const tram = boxMesh(6.5, 1.6, 2, new THREE.MeshStandardMaterial({ color: 0x3aa860, roughness: 0.5 })); tram.position.set(-8, 0.95, 6.5); tram.rotation.y = 0.05; world.add(tram); addBox(-8, 6.5, 6.5, 2, 1.8);
  const tramR = boxMesh(6.8, 0.15, 2.2, new THREE.MeshStandardMaterial({ color: 0xf0e0a0 })); tramR.position.set(-8, 1.85, 6.5); world.add(tramR);
  for (const [x, z] of [[-4, 12], [4, -12], [12, 4], [-12, -4], [-26, 0], [26, 0], [0, 26], [0, -26]]) tree(x, z, rnd(0.9, 1.2));
  for (const [x, z] of [[-5, -5], [5, 5], [-4, 4.5], [10, 9], [-10, -9], [22, -2.5], [-22, 2.5], [2.5, 22], [-2.5, -22]]) barrel(x, z);
  for (const [x, z] of [[4.5, -3.5], [-3.5, 9], [20, 24], [-24, -20]]) crate(x, z, rnd(1.1, 1.3));
  for (const [x, z] of [[-26, -26], [26, 26], [-26, 26], [26, -26]]) light(0xffb060, 34, 24, x * 0.8, 6, z * 0.8);
}
async function buildStreet() {
  MAP = { w: 66, h: 66 };
  scene.background = new THREE.Color(0x0d0a1c); scene.fog = new THREE.Fog(0x0d0a1c, 32, 60);
  hemi.color.set(0x8f80ff); hemi.groundColor.set(0x1a1020); hemi.intensity = 0.8;
  sun.color.set(0xa8b8ff); sun.intensity = 1.1; sun.userData.off = V3(12, 26, 8);
  groundPlane(TEX.street, MAP.w + 30, MAP.h + 30, [10, 10]);
  const H = MAP.w / 2;
  // sidewalks + building blocks on the 4 corners, roads cross the middle (width 16)
  const road = 8;
  const swMat = new THREE.MeshStandardMaterial({ map: TEX.sidewalk, roughness: 0.9 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x0 = sx * road, x1 = sx * H, z0 = sz * road, z1 = sz * H; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), swMat); sw.position.set(cx, 0.075, cz); sw.receiveShadow = true; world.add(sw);
    const bw = w - 5, bd = d - 5, bh = rnd(7, 11); const bx = cx + sx * 1.2, bz = cz + sz * 1.2;
    const fac = TEX.facade.clone(); fac.needsUpdate = true; fac.repeat.set(bw / 5, bh / 5);
    const fm = new THREE.MeshStandardMaterial({ map: fac, emissiveMap: fac, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.8 });
    const rm = new THREE.MeshStandardMaterial({ map: TEX.roof, roughness: 0.9 });
    const b = boxMesh(bw, bh, bd, [fm, fm, rm, rm, fm, fm]); b.position.set(bx, bh / 2, bz); world.add(b); addBox(bx, bz, bw, bd, bh);
    // neon sign facing the road
    const nc = pick([0xff2bd6, 0x2bf0ff, 0xffe02b, 0x7dff4a]); const sign = glowBox(sx ? 3.5 : 0.2, 0.9, 0.2, nc, bx - sx * 0 , 3.2, bz - sz * (bd / 2 + 0.15)); ANIMATED.push({ m: sign, k: 'neon', ph: Math.random() * 9 });
    light(nc, 16, 12, bx, 3, bz - sz * (bd / 2 + 1.5));
  }
  // dashed lane markings
  const dm = new THREE.MeshBasicMaterial({ color: 0xe8e2c8, transparent: true, opacity: 0.6, depthWrite: false });
  for (let t = -H; t < H; t += 4) { if (Math.abs(t) < road + 1) continue; for (const [x, z, a, b] of [[t, 0, 2, 0.2], [0, t, 0.2, 2]]) { const m = new THREE.Mesh(flatGeo, dm); m.scale.set(a, 1, b); m.position.set(x, 0.012, z); world.add(m); } }
  // wrecked cars
  const carCols = ['#c83a3a', '#2f63c8', '#e0e0e0', '#2b2b2b', '#e6b22e'];
  for (const [x, z, r] of [[-4, 14, 0], [5, 20, 0.2], [-18, 3, 1.5], [17, -4, 1.6], [3, -15, 0.1], [-24, -3.5, 1.57], [25, 4, 1.57], [-3, -24, 0]]) {
    const L = 4.2, W = 1.9; const t = TEX.car(pick(carCols)); const cm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.6 });
    const body = boxMesh(W, 0.8, L, cm); const cab = boxMesh(W * 0.88, 0.6, L * 0.5, new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.2, metalness: 0.8 }));
    const g = new THREE.Group(); body.position.y = 0.55; cab.position.set(0, 1.2, -0.2); g.add(body, cab); const rr = Math.round(r / (Math.PI / 2)) * Math.PI / 2; g.rotation.y = rr; g.position.set(x, 0, z); world.add(g);
    const ax = Math.abs(Math.sin(rr)) > 0.5; addBox(x, z, ax ? L : W, ax ? W : L, 1.5);
    if (Math.random() < 0.5) { ANIMATED.push({ k: 'fire', pos: V3(x, 1.6, z) }); light(0xff7a20, 18, 9, x, 2.5, z); }
  }
  // GLB props
  const bus = await makeProp('s3_shuttle_bus', 9.5, 0); if (bus) { bus.obj.position.set(-14, 0, 0); bus.obj.rotation.y = 0; world.add(bus.obj); addBox(-14, 0, bus.sx, bus.sz, bus.sy); ANIMATED.push({ k: 'fire', pos: V3(-14, bus.sy, 0) }); light(0xff7a20, 30, 14, -14, 4, 0); }
  for (const [x, z] of [[10, 10], [-10, -10]]) { const p = await makeProp('m_barricade', 3.4); if (p) { p.obj.position.set(x, 0, z); world.add(p.obj); addBox(x, z, p.sx, p.sz, p.sy); } }
  for (const [x, z] of [[11, -11], [-11, 11]]) { const p = await makeProp('s3_bus_stop', 3.6); if (p) { p.obj.position.set(x, 0, z); world.add(p.obj); addBox(x, z, p.sx, p.sz, p.sy); } }
  for (const [x, z] of [[2, 6], [-6, -3], [7, -6], [0, -28], [-28, 0], [28, -1], [0, 27], [14, 14], [-14, -14], [20, 22], [-20, 22]]) barrel(x, z);
  for (let i = 0; i < 6; i++) decal(MAT.blood, rnd(-20, 20), rnd(-20, 20), rnd(1.2, 2.4));
}

// ============================================================
//  PLAYER
// ============================================================
function stat(k) { return P.st[k] || 0; }
async function spawnPlayer() {
  const hero = HEROES.find(h => h.id === SAVE.hero) || HEROES[0];
  const g = await loadGLB(hero.id);
  const c = makeChar(g, 1.8); c.sh.scale.setScalar(1.4);
  world.add(c.root);
  const hpMul = (1 + 0.1 * hqLv('hp')) * (hero.id === 'jax' ? 1.25 : 1);
  P = { hero, c, pos: V3(0, 0, 0), vel: V3(), yaw: 0, r: 0.45, hpMax: 120 * hpMul, hp: 120 * hpMul, alive: true, inv: 0,
    gunId: SAVE.gun, ammo: 0, reloadT: 0, fireT: 0, shotT: -9, target: null, skills: {}, st: {}, xp: 0, lv: 1, need: 8, kills: 0, coins: 0,
    ult: 0, nadeCd: 0, kits: { turret: 1 }, ph: 0, shieldT: 0, regenAcc: 0, rerolls: 1, revived: false, mineT: 0, droneT: 0 };
  P.ammo = GUNS[P.gunId].mag; P.meleeT = 0;
  // gun in hand
  P.gunPivot = new THREE.Group(); P.gunPivot.rotation.order = 'YXZ'; c.holder.add(P.gunPivot);
  await equipGun(P.gunId); await equipMelee(SAVE.melee || 'machete');
  // laser sight
  P.laser = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.09), MAT.laser); P.laser.geometry.translate(0.5, 0, 0); P.laser.geometry.rotateX(-Math.PI / 2); P.laser.renderOrder = 5; world.add(P.laser);
  // muzzle light
  P.mlight = new THREE.PointLight(0xffb050, 0, 7, 2); world.add(P.mlight);
  // player glow ring
  const ring = new THREE.Mesh(flatGeo, new THREE.MeshBasicMaterial({ map: TEX.ring, transparent: true, color: 0x7dff4a, opacity: 0.55, depthWrite: false })); ring.scale.setScalar(1.6); ring.position.y = 0.03; c.root.add(ring);
  // flashlight in the dark stages
  if (STAGES[G.stage].id !== 'yard') { const sl = new THREE.SpotLight(0xfff2d0, 60, 22, 0.55, 0.6, 1.4); sl.position.set(0, 2.2, 0); c.root.add(sl); c.root.add(sl.target); sl.target.position.set(0, 0, -6); P.flash = sl; }
  // apply HQ head-start
  for (let i = 0; i < hqLv('start'); i++) { const opts = rollSkills(3).filter(k => !['hp', 'regen', 'magnet'].includes(k)); if (opts.length) applySkill(opts[0], true); }
}
async function equipMelee(id) {
  P.meleeId = id; if (!P.meleePivot) { P.meleePivot = new THREE.Group(); P.meleePivot.rotation.order = 'YXZ'; P.c.holder.add(P.meleePivot); } P.meleePivot.clear(); P.meleePivot.visible = false;
  const proto = await weaponProto(id); if (!proto) return; const w = cloneWeapon(proto); w.scale.multiplyScalar(1.3); P.meleePivot.add(w);
}
const _mv = V3();
function updateMelee(dt) {
  if (!P || !P.alive || !P.meleeId) return; const m = MELEE[P.meleeId], M = heroMul(); P.meleeCd = (P.meleeCd || 0) - dt;
  if (P.swingT > 0) { P.swingT -= dt; const k = 1 - P.swingT / 0.32; P.meleePivot.visible = true; P.gunPivot.visible = false;
    P.meleePivot.rotation.set(-1.3 + Math.sin(k * Math.PI) * 2.2, Math.PI + (k - 0.5) * 2.4, 0);
    if (!P.swingHit && k > 0.45) { P.swingHit = true; const lvM = 1 + 0.12 * (wLv(P.meleeId) - 1);
      near(P.pos.x, P.pos.z, m.range + 1, _near); let hits = 0; for (const z of _near) { if (!z.alive) continue; _mv.set(z.pos.x - P.pos.x, 0, z.pos.z - P.pos.z); const d = _mv.length(); if (d > m.range + z.d.r) continue;
        let da = Math.atan2(_mv.x, _mv.z) - P.yaw; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; if (Math.abs(da) > m.arc / 2 + 0.3) continue;
        const crit = Math.random() < M.crit; damageZombie(z, m.dmg * M.dmg * lvM * (crit ? 2.2 : 1), crit, _mv.normalize(), m.knock || 1.5); FX.gooSplat(z.pos.clone().setY(1), 0x7fd23a, 4); hits++; }
      if (hits) { shake(0.12); sfx('hit', 0.5); } }
    if (P.swingT <= 0) { P.meleePivot.visible = false; } return; }
  P.meleePivot.visible = false;
  if (P.meleeCd > 0) return;
  near(P.pos.x, P.pos.z, m.range + 1, _near); let best = null, bd = m.range + 0.6; for (const z of _near) { if (!z.alive || z.rise > 0.2) continue; const d = Math.hypot(z.pos.x - P.pos.x, z.pos.z - P.pos.z) - z.d.r; if (d < bd) { bd = d; best = z; } }
  if (best) { P.meleeCd = m.rof / M.rof; P.swingT = 0.32; P.swingHit = false; P.yaw = Math.atan2(best.pos.x - P.pos.x, best.pos.z - P.pos.z); sfx(m.saw ? 'chainsaw' : 'swing', 0.5); if (m.saw) P.swingT = 0.1; }
}
async function equipGun(id) {
  P.gunId = id; P.ammo = GUNS[id].mag; P.reloadT = 0; P.gunPivot.clear();
  const proto = await weaponProto(id); if (!proto || P.gunId !== id) return;
  const w = cloneWeapon(proto); w.traverse(o => { if (o.isMesh) o.castShadow = true; }); w.scale.multiplyScalar(1.35); P.gunPivot.add(w); P.gunModel = w;
  const sc = 1 / P.c.holder.children[0].scale.x; // gun proto is in metres; holder is unscaled so fine
}
function gunDps(id) { const g = GUNS[id]; return g.dmg * (g.pellets ? g.pellets * 0.6 : 1) * (1 + (g.pierce || 0) * 0.25 + (g.gl ? 1.5 : 0)) / (g.rof + g.reload / g.mag) * (1 + 0.12 * (wLv(id) - 1)); }
function heroMul() {
  const h = P.hero.id; return { rof: (h === 'bolt' ? 1.15 : 1) * (1 + 0.04 * hqLv('rof')) * (1 + 0.12 * (P.skills.rof || 0)),
    dmg: (1 + 0.08 * hqLv('atk')) * (1 + 0.15 * (P.skills.dmg || 0)), crit: 0.05 + 0.02 * hqLv('crit') + 0.12 * (P.skills.crit || 0) + (h === 'rosa' ? 0.1 : 0),
    speed: 5.2 * (h === 'rosa' ? 1.15 : 1) * (1 + 0.1 * (P.skills.speed || 0)), magnet: 3.2 * (1 + 0.6 * (P.skills.magnet || 0)) };
}

// ---------- input ----------
const input = { x: 0, z: 0, keys: {} };
const stickEl = $('stick'), knobEl = $('knob'); let stickId = null, stickO = { x: 0, y: 0 };
function stickStart(e) { if (G.state !== 'play' || G.paused) return; const t = e.changedTouches ? e.changedTouches[0] : e; if (G.placing) { if (e.target.closest && e.target.closest('.abtn,#placeBar,#pauseBtn')) return; G.dragGhost = true; const h = screenToGround(t.clientX, t.clientY); if (h) moveGhost(h.x, h.z); return; } if (stickId !== null) return;
  if (e.target.closest && e.target.closest('.abtn,#pauseBtn,.overlay,button,#buildBar,#placeBar,#upBtn,#nightBtn,#baseCards')) return; stickId = e.changedTouches ? t.identifier : 'm'; stickO = { x: t.clientX, y: t.clientY };
  stickEl.style.display = 'block'; stickEl.style.left = t.clientX + 'px'; stickEl.style.top = t.clientY + 'px'; knobEl.style.transform = ''; $('hint').classList.add('hide'); }
function stickMove(e) { if (G.placing && G.dragGhost) { const t = e.changedTouches ? e.changedTouches[0] : e; const h = screenToGround(t.clientX, t.clientY); if (h) moveGhost(h.x, h.z); return; } if (stickId === null) return; const list = e.changedTouches ? [...e.changedTouches] : [e]; for (const t of list) { if (e.changedTouches && t.identifier !== stickId) continue;
  let dx = t.clientX - stickO.x, dy = t.clientY - stickO.y; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; }
  knobEl.style.transform = `translate(${dx}px,${dy}px)`; const k = Math.min(1, d / 40); const n = Math.hypot(dx, dy) || 1; input.x = dx / n * k; input.z = dy / n * k; } }
function stickEnd(e) { G.dragGhost = false; if (stickId === null) return; const list = e.changedTouches ? [...e.changedTouches] : [e]; for (const t of list) { if (e.changedTouches && t.identifier !== stickId) continue; stickId = null; input.x = input.z = 0; stickEl.style.display = 'none'; } }
const hud = $('hud');
// listen on the whole window: the HUD layer is pointer-events:none so touches fall through to the game canvas
addEventListener('touchstart', e => { stickStart(e); }, { passive: true });
addEventListener('touchmove', e => { stickMove(e); }, { passive: true });
addEventListener('touchend', stickEnd); addEventListener('touchcancel', stickEnd);
addEventListener('mousedown', e => { if (!TOUCH) stickStart(e); }); addEventListener('mousemove', e => { if (!TOUCH) stickMove(e); }); addEventListener('mouseup', e => { if (!TOUCH) stickEnd(e); });
addEventListener('keydown', e => { input.keys[e.code] = true; if (G.state === 'play') { if (e.code === 'Space') useNade(); if (e.code === 'KeyE' || e.code === 'KeyQ') useUlt(); if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); } $('hint').classList.add('hide'); });
addEventListener('keyup', e => { input.keys[e.code] = false; });
function readMove() {
  let x = input.x, z = input.z; const k = input.keys;
  if (k.KeyA || k.ArrowLeft) x -= 1; if (k.KeyD || k.ArrowRight) x += 1; if (k.KeyW || k.ArrowUp) z -= 1; if (k.KeyS || k.ArrowDown) z += 1;
  const d = Math.hypot(x, z); if (d > 1) { x /= d; z /= d; } return [x, z];
}

// ============================================================
//  ZOMBIES
// ============================================================
let zid = 0;
async function spawnZombie(type, x, z, opts = {}) {
  const S = opts.role === 'boss' ? 1.9 : opts.role === 'mini' ? 1.45 : 1; // mini bosses big, the stage boss huge
  const d = S > 1 ? { ...ZDEF[type], h: ZDEF[type].h * S, r: ZDEF[type].r * S, coin: ZDEF[type].coin * S } : ZDEF[type]; let g = await loadGLB(type), fb = false; if (!g && d.fb) { g = await loadGLB(d.fb); fb = true; } if ((!g && !d.animal) || G.state === 'menu') return null;
  const c = g ? makeChar(g, d.h * 1.18) : makeAnimal(d.animal, d.h * 1.18);
  if (fb && d.tint) { const tc = new THREE.Color(d.tint); c.model.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.lerp(tc, 0.5); } }); } c.sh.scale.setScalar(d.r * 3.2); c.root.position.set(x, 0, z); world.add(c.root);
  const st = STAGES[G.stage], D = DIFFS[G.diff]; const wmul = Math.pow(1.12, G.wave - 1) * (1 + 0.02 * G.wave);
  let hp = d.hp * st.hpMul * D.hp * (d.boss || d.elite ? 1 + 0.12 * G.wave : wmul) * (opts.hpMul || 1) * (opts.role === 'boss' ? 1.6 : opts.role === 'mini' ? 1.5 : 1) * (isBase() ? (d.boss || d.elite ? 3.2 * (1 + 0.5 * G.stage) * (1 + 0.1 * G.wave) : 3.1 * Math.pow(1.26, G.wave - 1) * (1 + 0.6 * G.stage)) : 1);
  const zz = { id: ++zid, type, d, c, role: opts.role, pos: V3(x, 0, z), vel: V3(), hp, hpMax: hp, alive: true, yaw: 0, atkT: 0, atkCd: 0, slow: 0, burn: 0, hitT: 0, ph: Math.random() * 6, seed: Math.random() * 10,
    dmg: d.dmg * (1 + 0.07 * G.wave) * (1 + 0.55 * G.stage) * D.dmg * (isBase() ? 2.5 : 1), spd: d.spd * rnd(0.9, 1.12) * (1 + 0.04 * G.stage + 0.015 * G.wave) * (D.evolved ? 1.08 : 1) * (isBase() ? 1.12 * (BASE_FAST[type] || 1) : 1), ab: { t: rnd(2, 4), state: null }, rise: 0.6, armor: d.armor || 0, lane: rnd(-1, 1) };
  if (opts.small) { zz.hp = zz.hpMax = hp * 0.35; zz.spd *= 1.5; c.root.scale.setScalar(0.7); }
  // elite affix roll (not on bosses / minions)
  const ach = 0.02 + (isBase() ? 0.036 : 0.013) * G.wave + 0.05 * G.stage + D.elite + (opts.forceAffix ? 1 : 0);
  if (!d.boss && !d.elite && !opts.small && Math.random() < ach) applyAffix(zz, opts.affix || pick(Object.keys(AFFIX)));
  if (d.boss || d.elite) { zz.bar = true; setBoss(zz); }
  zombies.push(zz); return zz;
}
const ringGeo = new THREE.RingGeometry(0.55, 0.75, 28).rotateX(-Math.PI / 2);
function applyAffix(z, a) {
  z.affix = a; const col = AFFIX[a].c;
  if (a === 'armored') { z.hp *= 1.6; z.armor = Math.max(z.armor, 0.4); } if (a === 'swift') z.spd *= 1.6; if (a === 'berserk') z.dmg *= 1.5; if (a === 'regen') z.regen = 0.04;
  if (a === 'shielded') { z.shieldMax = z.hp * 0.5; z.shield = z.shieldMax; const b = new THREE.Mesh(new THREE.SphereGeometry(z.d.r * 2.2, 14, 10), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })); b.position.y = z.d.h * 0.6; z.c.root.add(b); z.bubble = b; }
  z.hp *= 1.25; z.hpMax = z.hp; z.elite = true;
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = 0.04; ring.scale.setScalar(z.d.r * 2); z.c.root.add(ring); z.ring = ring;
  z.c.root.scale.multiplyScalar(1.12);
}
function setBoss(z) { G.bossZ = z; $('bossBarW').style.display = 'block'; $('bossName').textContent = z.d.name; }
const _tmp = V3(), _tmp2 = V3(), _dv = V3();
function zombieAI(z, dt) {
  if (z.ab.tele && (G.t - (z.ab.teleT || 0) > 0.2 || (z.ab.state !== 'wind' && z.ab.state !== 'slam'))) clearTele(z.ab); // charge/slam interrupted: never leave the red marker behind
  const d = z.d; const BT = isBase() ? baseTarget(z) : null; const tx = BT ? BT.x : P.pos.x, tz = BT ? BT.z : P.pos.z;
  const toP = _tmp.set(tx - z.pos.x, 0, tz - z.pos.z); const dist = toP.length(); toP.normalize();
  if (z.rise > 0) { z.rise -= dt; return; }
  if (z.climb > 0) { z.climb -= dt; const k = 1 - Math.max(0, z.climb) / 1.5; z.pos.z = z.cz0 + (z.cz1 - z.cz0) * k; z.c.holder.position.y = Math.sin(k * Math.PI) * 2.7; z.vel.set(0, 0, 0); z.yaw = 0; if (z.climb <= 0) { z.c.holder.position.y = 0; FX.emit({ pos: z.pos.clone().setY(0.2), tex: 'smoke', life: 0.5, size0: 0.6, size1: 1.6, color: 0x998877 }); } return; }
  if (isBase() && !d.boss && z.pos.z < BASE.z0 && z.pos.z > BASE.z0 - 1.9 && Math.abs(z.pos.x) > BASE.gateW / 2 + 0.7 && z.pos.x > BASE.x0 + 0.6 && z.pos.x < BASE.x1 - 0.6) { // pressed against the wall: leapers vault it, some others climb over
    z.wallT = (z.wallT || 0) + dt; const lim = d.leap ? 1.2 : (G.wave >= 2 && z.id % 3 === 0) ? 6 : 1e9;
    if (z.wallT > lim) { z.climb = 1.5; z.cz0 = z.pos.z; z.cz1 = BASE.z0 + 1.3; z.wallT = 0; sfx('screech', 0.3); }
  } else z.wallT = 0;
  let spd = z.spd * (1 - z.slow); z.slow = Math.max(0, z.slow - dt * 0.4);
  if (z.affix) { if (z.affix === 'berserk' && z.hp < z.hpMax * 0.5) { spd *= 1.45; if (Math.random() < dt * 8) FX.emit({ pos: z.pos.clone().setY(1.2), tex: 'glow', color: 0xff2a1a, life: 0.3, size0: 0.4, size1: 0.1 }); }
    if (z.regen) z.hp = Math.min(z.hpMax, z.hp + z.hpMax * z.regen * dt);
    if (z.shieldMax !== undefined) { z.shT = (z.shT || 0) + dt; if (z.shT > 4) z.shield = Math.min(z.shieldMax, z.shield + z.shieldMax * 0.25 * dt); z.bubble.visible = z.shield > 1; z.bubble.material.opacity = 0.1 + 0.15 * z.shield / z.shieldMax; }
    if (z.affix === 'toxic') { z.trailT = (z.trailT || 0) - dt; if (z.trailT <= 0) { z.trailT = 1.1; hazard('goo', z.pos.x, z.pos.z, 0.8, 2.6, 5 + G.stage * 3); } }
    if (z.ring) z.ring.material.opacity = 0.6 + Math.sin(G.t * 6 + z.seed) * 0.25; }
  if (z.d.boss && !z.enraged && z.hp < z.hpMax * 0.5) { z.enraged = true; z.spd *= 1.35; banner(z.d.name + ' ENRAGED!', 'It\'s getting faster — watch the red rings!', '#ff3a2a'); sfx('roar_long', 0.8); shake(0.8);
    for (let i = 0; i < 2 + G.stage; i++) { const a = Math.random() * 6.28; queueSpawn(pick(['walker_male', 'pouncer', 'hazmat']), z.pos.x + Math.cos(a) * 4, z.pos.z + Math.sin(a) * 4, { forceAffix: true }); } }
  let dir = null; const los = dist < 6 ? (BT && BT.kind === 'hq' ? dist < 3.2 : segBlocked(z.pos.x, z.pos.z, tx, tz) >= 1) : false;
  if (los) dir = toP; else dir = flowDir(z.pos.x, z.pos.z) || toP;
  if (isBase() && !los && !d.boss && GATE && !insideBase(z.pos.x, z.pos.z)) { // fan out across the road, converge only near the gate
    const f = (z.stuck || z.wallT > 0) ? 0 : clamp((BASE.z0 - 14 - z.pos.z) / 16, 0, 0.7); // spread out far up the road, fade to a straight walk to the gate in the last ~14 m
    if (f > 0) { const w = z.lane + Math.sin(G.t * 0.6 + z.seed) * 0.35; _dv.set(dir.x - dir.z * w * f, 0, dir.z + dir.x * w * f).normalize(); dir = _dv; } }
  if (Math.abs(z.pos.x) > MAP.w / 2 + 1 || Math.abs(z.pos.z) > MAP.h / 2 + 1 || !isFinite(z.pos.x + z.pos.z)) { const [sx, sz] = spawnPoint(); z.pos.set(sx, 0, sz); z.rise = 0.6; } // fell outside the map
  // stuck watchdog: no progress toward the player for a while -> relocate near the player (out of view)
  z.chk = (z.chk ?? 0) - dt; if (z.chk <= 0) { if (z.lastD !== undefined && dist > z.lastD - 0.5 && dist > 3 && !z.ab.state && !z.tgtT && z.atkT <= 0) z.stuck = (z.stuck || 0) + 1; else z.stuck = 0; z.lastD = dist; z.chk = 2;
    if (isBase() && z.stuck >= 3) {
      const atGate = Math.abs(z.pos.x - GATE.pos.x) < BASE.gateW / 2 + 4 && z.pos.z > BASE.z0 - 7 && z.pos.z < BASE.z0 + 1;
      if (atGate && GATE.closed) z.stuck = 0; // queuing at the gate: fine
      else if (!insideBase(z.pos.x, z.pos.z) && z.pos.z > BASE.z0 - 16) { // jammed against the wall / in a corner: crawl out in front of the gate
        z.pos.set(GATE.pos.x + rnd(-BASE.gateW / 2 - 2.5, BASE.gateW / 2 + 2.5), 0, BASE.z0 - rnd(4, 7)); z.stuck = 0; z.rise = 0.6; z.lastD = undefined; z.wallT = 0; }
      else if (insideBase(z.pos.x, z.pos.z) && z.stuck >= 5) { z.pos.set(GATE.pos.x + rnd(-1.5, 1.5), 0, BASE.z0 + 2); z.stuck = 0; z.rise = 0.6; z.lastD = undefined; }
      else if (insideBase(z.pos.x, z.pos.z)) {} // inside: give it a bit longer
    }
    if (z.stuck >= 3) { const [sx, sz] = spawnPoint(); z.pos.set(sx, 0, sz); z.stuck = 0; z.rise = 0.6; z.lastD = undefined; } }
  const ab = z.ab; ab.t -= dt;
  // ---- specials ----
  if (d.leap) {
    if (ab.state === 'leap') { ab.lt -= dt; z.pos.addScaledVector(ab.dir, 11 * dt); z.c.holder.position.y = Math.sin((1 - ab.lt / 0.45) * Math.PI) * 1.2; if (ab.lt <= 0) { ab.state = null; z.c.holder.position.y = 0; ab.t = rnd(3, 5); } z.yaw = Math.atan2(ab.dir.x, ab.dir.z); return; }
    if (ab.t <= 0 && dist < 7 && dist > 2.5) { ab.state = 'leap'; ab.lt = 0.45; ab.dir = toP.clone(); sfx('screech', 0.5); if (DIFFS[G.diff].evolved) ab.t = -1; }
  }
  if (d.ranged || d.spit) {
    if (ab.t <= 0 && dist < (d.boss ? 16 : 11) && segBlocked(z.pos.x, z.pos.z, P.pos.x, P.pos.z) >= 1) { ab.t = d.boss ? rnd(3, 5) : rnd(3, 4.5); z.atkT = 0.6; spit(z, d.boss ? (z.enraged ? 9 : 5) : (DIFFS[G.diff].evolved || G.stage >= 2 ? 3 : 1)); }
    if (!d.boss && dist < 7) spd *= 0.3;
  }
  if (d.thrower && !(d.boss)) {
    const TH = THROW[d.thrower];
    if (z.thT > 0) { z.thT -= dt; spd = 0; if (z.thTgt) z.yaw = Math.atan2(z.thTgt.x - z.pos.x, z.thTgt.z - z.pos.z); if (z.thT <= 0 && z.thTgt) { throwShot(z, d.thrower, z.thTgt, z.thTower); z.thTgt = null; } }
    else { z.thCd = (z.thCd ?? rnd(1, 2.5)) - dt;
      if (z.thCd <= 0 && ab.state !== 'leap' && ab.state !== 'run') {
        let tgt = null, tw = null;
        if (dist < TH.range && segBlocked(z.pos.x, z.pos.z, P.pos.x, P.pos.z) >= 1) tgt = P.pos.clone().add(V3(P.vel ? P.vel.x * 0.4 : 0, 0, P.vel ? P.vel.z * 0.4 : 0));
        else if (isBase()) { for (const t of towers) { if (t.hp <= 0 || t.temp || !t.hpMax || (t.type === 'gate' && (!t.closed || t.broken))) continue; const td = Math.hypot(t.pos.x - z.pos.x, t.pos.z - z.pos.z); if (td < TH.range) { tgt = t.pos.clone(); tw = t; break; } } }
        if (tgt) { z.thT = 0.5; z.thTgt = tgt; z.thTower = tw; z.thCd = TH.cd * rnd(0.85, 1.2) * (d.elite ? 0.8 : 1); }
      } }
    if (dist < TH.range * 0.6 && !d.leap && !d.elite) spd *= 0.25; // keep their distance and lob
  }
  if (d.charge) {
    if (ab.state === 'wind') { ab.wt -= dt; z.yaw = Math.atan2(ab.dir.x, ab.dir.z); if (ab.wt <= 0) { ab.state = 'run'; ab.rt = 1.3; sfx('roar', 0.6); } updTele(ab, z.pos, ab.dir, 9); return; }
    if (ab.state === 'run') { ab.rt -= dt; const step = 13 * dt; z.pos.addScaledVector(ab.dir, step); const before = z.pos.clone(); pushOut(z.pos, d.r); if (before.distanceTo(z.pos) > step * 0.5) { ab.rt = 0; shake(0.4); sfx('door', 0.6); }
      if (P.pos.distanceTo(z.pos) < d.r + 0.7) { hurtPlayer(z.dmg * 1.4, z); knock(P, ab.dir, 5); ab.rt = 0; }
      for (const b of barrels) if (b.alive && b.pos.distanceTo(z.pos) < 1.4) hitBarrel(b, 99); for (const t of towers) if (t.pos.distanceTo(z.pos) < d.r + t.r + 0.3) damageTower(t, z.dmg * 4);
      if (ab.rt <= 0) { ab.state = null; ab.t = rnd(4, 6); clearTele(ab); } return; }
    if (ab.t <= 0 && dist < 13 && dist > 3) { ab.state = 'wind'; ab.wt = 0.9; ab.dir = toP.clone(); }
  }
  if (d.boss) {
    if (ab.state === 'slam') { ab.st -= dt; z.atkT = 1 - ab.st / 1.1; updTele(ab, z.pos, null, 4.8); if (ab.st <= 0) { ab.state = null; ab.t = rnd(2.5, 4); clearTele(ab); explode(z.pos.x, z.pos.z, 4.8, z.dmg * 1.5, { enemy: true, noScorch: false }); shake(0.8); if (z.enraged || G.stage > 0 || DIFFS[G.diff].evolved) shockwave(z.pos.x, z.pos.z, z.dmg); } return; }
    if (ab.state === 'throw') { ab.st -= dt; if (ab.st <= 0) { ab.state = null; ab.t = rnd(2.5, 4); rock(z, P.pos.clone()); } z.yaw = Math.atan2(P.pos.x - z.pos.x, P.pos.z - z.pos.z); return; }
    if (ab.t <= 0) { if (dist < 6) { ab.state = 'slam'; ab.st = 1.1; sfx('roar', 0.8); } else if (z.type === 'juggernaut' || d.throwBoss) { ab.state = 'throw'; ab.st = 0.9; } else if (!d.spit) ab.t = 1; }
    // summon minions
    z.summonT = (z.summonT ?? 8) - dt; if (z.summonT <= 0) { z.summonT = 10; for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28; queueSpawn(pick(STAGES[G.stage].id === 'zoo' ? ['z_monkey', 'z_hyena', 'z_monkey'] : ['walker_male', 'walker_female', 'pouncer']), z.pos.x + Math.cos(a) * 3, z.pos.z + Math.sin(a) * 3, { forceAffix: i < G.stage + G.diff }); } }
  }
  // ---- melee ----
  z.atkCd -= dt;
  // towers & barricades close by get smashed (bosses and rammers wreck them faster)
  if (!z.tgtT || z.tgtT.hp <= 0 || !towers.includes(z.tgtT) || (z.tgtT.type === 'gate' && !z.tgtT.closed)) { z.tgtT = null; for (const t of towers) { if (t.temp || t.drop < 1 || (t.type === 'gate' && (t.broken || !t.closed))) continue; const c = t.col; const cx = clamp(z.pos.x, c.x0, c.x1), cz = clamp(z.pos.z, c.z0, c.z1); if (Math.hypot(z.pos.x - cx, z.pos.z - cz) < d.r + 0.55 && dist > 1.6) { z.tgtT = t; break; } } }
  if (z.tgtT) { spd = 0; const c = z.tgtT.col; z.yaw = Math.atan2(clamp(z.pos.x, c.x0, c.x1) - z.pos.x, clamp(z.pos.z, c.z0, c.z1) - z.pos.z) || z.yaw; if (z.atkCd <= 0) { z.atkCd = d.boss ? 1.2 : 1.0; z.atkT = 0.01; z.hitT0 = true; }
    if (z.atkT > 0.5 && z.hitT0) { z.hitT0 = false; damageTower(z.tgtT, z.dmg * (d.boss || d.elite ? 3.5 : isBase() ? 1.9 : 1.4)); } }
  else if (dist < d.r + 0.75 && (los || dist < d.r + 0.3)) { spd = 0; if (z.atkCd <= 0) { z.atkCd = d.boss ? 1.4 : 1.0; z.atkT = 0.01; } }
  if (z.atkT > 0) { z.atkT += dt * 2.4; if (z.atkT > 0.5 && !z.hitDone && dist < d.r + 1.0 && los) { z.hitDone = true; if (BT) hitBaseTarget(z, BT, z.dmg); else hurtPlayer(z.dmg, z); } if (z.atkT >= 1) { z.atkT = 0; z.hitDone = false; } }
  // ---- steering ----
  const want = _tmp2.copy(dir).multiplyScalar(spd);
  z.vel.lerp(want, Math.min(1, dt * 6));
  z.pos.addScaledVector(z.vel, dt);
  if (Math.hypot(z.vel.x, z.vel.z) > 0.2 || dist < 6) z.yaw = lerpAngle(z.yaw, Math.atan2(dist < 6 ? toP.x : z.vel.x, dist < 6 ? toP.z : z.vel.z), Math.min(1, dt * 8));
}
function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
// spatial hash for separation and bullet tests
const HASH = new Map(); const HS = 2;
function hashAll() { HASH.clear(); for (const z of zombies) { if (!z.alive) continue; const k = ((z.pos.x / HS) | 0) * 1000 + ((z.pos.z / HS) | 0); let a = HASH.get(k); if (!a) HASH.set(k, a = []); a.push(z); } }
function near(x, z, r, out) { out.length = 0; const r2 = Math.ceil(r / HS); const cx = (x / HS) | 0, cz = (z / HS) | 0; for (let i = -r2 - 1; i <= r2 + 1; i++) for (let j = -r2 - 1; j <= r2 + 1; j++) { const a = HASH.get((cx + i) * 1000 + cz + j); if (a) for (const zz of a) out.push(zz); } return out; }
const _near = [];
function separate() {
  for (const z of zombies) { if (!z.alive) continue; near(z.pos.x, z.pos.z, 1.5, _near);
    for (const o of _near) { if (o === z || !o.alive || o.id < z.id) continue; const dx = z.pos.x - o.pos.x, dz = z.pos.z - o.pos.z; const rr = z.d.r + o.d.r; const d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), p = (rr - d) / d * 0.5; const wz = o.d.r / rr, wo = z.d.r / rr; z.pos.x += dx * p * wz * 1.2; z.pos.z += dz * p * wz * 1.2; o.pos.x -= dx * p * wo * 1.2; o.pos.z -= dz * p * wo * 1.2; } }
    if (!(z.climb > 0)) pushOut(z.pos, z.d.r * 0.85);
  }
}
function animZombie(z, dt) {
  const sp = z.alive ? Math.hypot(z.vel.x, z.vel.z) : 0; z.ph += dt * (2 + sp * 2.1);
  const type = z.d.pose === 'common' ? 'walker' : z.d.pose;
  let special = null, spv = 0;
  if (z.thT > 0) { special = 'throw'; spv = 1 - z.thT / 0.5; } else if (z.d.boss && z.ab.state === 'slam') { special = 'slam'; spv = 1 - z.ab.st / 1.1; } else if (z.d.boss && z.ab.state === 'throw') { special = 'throw'; spv = 1 - z.ab.st / 0.9; }
  const pose = zombiePose(type, { ph: z.ph, amp: Math.min(1, sp / 3), t: G.t + z.seed, attack: z.atkT, special, sp: spv, dead: !z.alive, seed: z.seed, leap: z.ab.state === 'leap', charge: z.ab.state === 'run' || z.ab.state === 'wind' });
  z.c.rig.apply(pose);
  if (z.c.legs) { const a = Math.min(1, sp / 2.5) * 0.7; z.c.legs.forEach((l, i) => { l.rotation.x = Math.sin(z.ph + (z.c.quad ? (i === 0 || i === 3 ? 0 : Math.PI) : i % 2 ? Math.PI : 0)) * a - (!z.c.quad && i > 1 ? 0.3 + z.atkT * 1.6 + (z.thT > 0 ? 2.2 : 0) : 0); }); z.c.model.rotation.z = Math.sin(z.ph) * 0.06 * a * 2; z.c.model.position.y = Math.abs(Math.sin(z.ph)) * 0.06 * a * 3; if (z.c.head) z.c.head.rotation.x = -z.atkT * 0.6; }
  else if (z.d.animal && !z.c.rig.ok) { z.c.model.rotation.z = Math.sin(z.ph) * 0.08; } // unrigged Tripo animal: waddle
  const h = z.c.holder; h.rotation.y = z.yaw; // Tripo characters face +Z
  if (z.rise > 0) { h.position.y = -z.rise * 2.2; }
  else if (z.ab.state !== 'leap' && !(z.climb > 0)) h.position.y = 0;
  if (!z.alive) { z.deadT += dt; h.rotation.x = -Math.min(1.45, z.deadT * 5); h.position.y = Math.min(0, -(z.deadT - 0.8) * 1.2); }
  // hit flash (squash) + slow tint
  const s = 1 + Math.max(0, z.hitT) * 0.9; z.hitT -= dt * 6; h.scale.set(s, 2 - s, s);
  z.c.root.position.set(z.pos.x, 0, z.pos.z);
}

// ---------- spawn director ----------
const spawnQ = [];
function queueSpawn(type, x, z, opts) { spawnQ.push({ type, x, z, opts }); }
function spawnPoint() {
  if (isBase()) { const top = -MAP.h / 2; for (let k = 0; k < 30; k++) { const x = rnd(-MAP.w / 2 + 3, MAP.w / 2 - 3), z = rnd(top + 2.5, top + 13); /* spread across the far end of the road */ const [i, j] = cellOf(x, z); if (!FF.block[j * FF.nx + i] && FF.dist[j * FF.nx + i] < 1e8) return [x, z]; } return [0, top + 4]; }
  for (let tries = 0; tries < 40; tries++) {
    const a = Math.random() * Math.PI * 2, r = rnd(15, 24); let x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r * 1.25;
    x = clamp(x, -MAP.w / 2 + 1.5, MAP.w / 2 - 1.5); z = clamp(z, -MAP.h / 2 + 1.5, MAP.h / 2 - 1.5);
    const [i, j] = cellOf(x, z); if (FF.block[j * FF.nx + i] || FF.dist[j * FF.nx + i] > 60) continue;
    if (Math.hypot(x - P.pos.x, z - P.pos.z) < 12) continue; return [x, z];
  }
  return [P.pos.x + 18, P.pos.z];
}
function startWave(n) {
  G.wave = n; const st = STAGES[G.stage];
  const elite = n === 3 || n === 6, boss = n === G.maxWave;
  G.waveTotal = Math.round((isBase() ? (36 + n * 13 + n * n * 3.4 + G.stage * (28 + n * 5)) * 1.4 : 22 + n * 9 + G.stage * 10) * (G.diff ? 1.15 : 1)); G.waveSpawned = 0; G.waveKilled = 0; G.spawnT = 0.5; G.waveStartT = G.t;
  G.waveSpecial = boss ? st.boss.slice() : elite ? st.elite.slice() : [];
  G.waveSpecialKilled = 0; G.waveNeedSpecial = G.waveSpecial.length;
  banner(boss ? (isBase() ? '☠ BOSS INCOMING!' : '⚠ BOSS WAVE ⚠') : elite ? (isBase() ? `🌙 NIGHT ${n} — MINI BOSS` : 'MINI BOSS WAVE') : isBase() ? `🌙 NIGHT ${n}` : `WAVE ${n}`, boss ? 'Survive the horde and take it down!' : elite ? 'Something big is coming…' : '', boss ? '#ff5a3a' : elite ? '#ffc83d' : '#7dff4a');
  if (!boss && !elite && n >= 2) { const specials = st.pool.filter(p => (p[2] || 1) > 1 && (p[2] || 1) <= n).map(p => p[0]); const squad = Math.min(2 + Math.floor(n / 2) + G.stage, 9);
    for (let k = 0; k < squad; k++) later(4 + k * rnd(2.5, 5), () => { if (G.state !== 'play') return; const [x, z] = spawnPoint(); queueSpawn(specials.length ? pick(specials) : pick(st.pool)[0], x, z, { forceAffix: true }); }); }
  sfx(boss || elite ? 'roar_long' : 'horde', 0.5); setTension(boss ? 1 : elite ? 0.7 : 0.35);
  if (G.waveSpecial.length) setTimeout(() => { if (G.state !== 'play') return; for (const t of G.waveSpecial) { const [x, z] = spawnPoint(); queueSpawn(t, x, z, { special: true, role: boss ? 'boss' : 'mini' }); for (let k = 0; k < 2 + G.stage; k++) queueSpawn(pick(st.pool)[0], x + rnd(-3, 3), z + rnd(-3, 3), { forceAffix: true }); } }, 2500);
}
function director(dt) {
  G.spawnT -= dt; const alive = zombies.filter(z => z.alive).length; const cap = isBase() ? (TOUCH ? 90 : 120) : TOUCH ? 45 : 60;
  if (G.spawnT <= 0 && G.waveSpawned < G.waveTotal && alive < cap) {
    G.spawnT = isBase() ? Math.max(0.06, 0.4 - G.wave * 0.045 - G.stage * 0.04) : Math.max(0.1, 0.55 - G.wave * 0.04 - G.stage * 0.05);
    const st = STAGES[G.stage]; const pool = st.pool.filter(p => (p[2] || 1) <= G.wave);
    const burst = Math.random() < 0.3 + G.wave * 0.02 ? 3 + ((Math.random() * (2 + G.stage)) | 0) : 1; const [x, z] = spawnPoint();
    for (let i = 0; i < burst && G.waveSpawned < G.waveTotal; i++) {
      let tot = pool.reduce((s, p) => s + p[1], 0), r = Math.random() * tot, type = pool[0][0]; for (const p of pool) { r -= p[1]; if (r <= 0) { type = p[0]; break; } }
      queueSpawn(type, x + rnd(-3.5, 3.5), z + rnd(-2.5, 2.5)); G.waveSpawned++;
    }
  }
  while (spawnQ.length) { const s = spawnQ.shift(); G.pending = (G.pending || 0) + 1; spawnZombie(s.type, s.x, s.z, s.opts).then(zz => { G.pending--; if (zz && s.opts && s.opts.special) zz.special = true; if (!zz && s.opts && s.opts.special) G.waveSpecialKilled++; }, () => { G.pending--; }); }
  const noneLeft = G.waveSpawned >= G.waveTotal && !spawnQ.length && !G.pending && G.t - (G.waveStartT || 0) > 12 && !zombies.some(z => z.alive);
  // wave complete?
  if (G.waveTotal > 0 && ((G.waveKilled >= G.waveTotal && G.waveSpecialKilled >= G.waveNeedSpecial) || noneLeft) && G.waveSpawned >= G.waveTotal && !G.waveDone) {
    G.waveDone = true;
    if (G.wave >= G.maxWave) { G.magnetAll = 3; later(2.2, () => endRun(true)); }
    else if (isBase()) { banner('🌅 YOU SURVIVED THE NIGHT', '', '#ffd23a'); sfx('win', 0.6); later(2.5, () => startDay(false)); }
    else { banner('WAVE CLEAR!', '', '#7dff4a'); sfx('win', 0.6); G.magnetAll = 2.5; setTension(0.1); G.buildT = 9; later(9, () => { G.waveDone = false; G.buildT = 0; startWave(G.wave + 1); }); later(2, () => banner('🛠 BUILD PHASE', 'Place & upgrade your defences', '#5aff6a')); }
  }
}
function later(t, fn) { timers.push({ t, fn }); }

// ============================================================
//  COMBAT
// ============================================================
function findTarget() {
  const g = GUNS[P.gunId]; let best = null, bd = g.range + 1.5;
  near(P.pos.x, P.pos.z, g.range + 1.5, _near);
  for (const z of _near) { if (!z.alive || z.rise > 0.2) continue; const d = Math.hypot(z.pos.x - P.pos.x, z.pos.z - P.pos.z) - z.d.r * 0.5; const score = d - (z.d.boss || z.d.elite ? 2 : 0);
    if (score < bd && segBlocked(P.pos.x, P.pos.z, z.pos.x, z.pos.z) >= 1) { bd = score; best = z; } }
  // a barrel with a crowd around it is a juicier target
  for (const b of barrels) { if (!b.alive) continue; const d = b.pos.distanceTo(P.pos); if (d > g.range || d < 3.5) continue; let n = 0; for (const z of _near) if (z.alive && z.pos.distanceTo(b.pos) < 3.2) n++; if (n >= 4 && segBlocked(P.pos.x, P.pos.z, b.pos.x, b.pos.z) >= 1) return { barrel: b, pos: b.pos }; }
  return best;
}
const _muz = V3(), _dir = V3();
function muzzlePos(out) { if (P.gunModel && P.gunModel.userData.muzzle) { P.gunPivot.updateWorldMatrix(true, true); return out.copy(P.gunModel.userData.muzzle).applyMatrix4(P.gunModel.matrixWorld); } return out.set(P.pos.x, 1.0, P.pos.z); }
function playerFire(dt) {
  const g = GUNS[P.gunId], M = heroMul();
  P.fireT -= dt;
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) { P.ammo = g.mag; sfx('pump', 0.3); } return; }
  const t = P.target; if (!t) return;
  if (P.fireT > 0) return;
  // only fire once roughly facing the target
  const ty = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z); let dy = ty - P.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; if (Math.abs(dy) > 0.5) return;
  P.fireT = g.rof / M.rof; P.shotT = G.t; P.ammo--;
  const m = muzzlePos(_muz); const base = Math.atan2(t.pos.x - m.x, t.pos.z - m.z);
  const n = (g.pellets || 1); const extra = P.skills.multi || 0;
  const fan = [];
  for (let i = 0; i < n; i++) fan.push(base + rnd(-g.spread, g.spread) / (n > 1 ? 1 : 1));
  for (let i = 1; i <= extra; i++) { const s = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.13; fan.push(base + s + rnd(-g.spread, g.spread) * 0.5); }
  const wl = 1 + 0.12 * (wLv(P.gunId) - 1) + 0.12 * (P.runLv || 0); const Mw = { ...M, dmg: M.dmg * wl };
  fan.forEach((a, i) => fireBullet(m, a, g, i >= n ? { ...Mw, dmg: Mw.dmg * 0.7 } : Mw, true));
  FX.muzzleFlash(m.clone(), V3(Math.sin(base), 0, Math.cos(base)), g.pellets ? 1.6 : 1.1); P.mlight.position.copy(m); P.mlight.intensity = 25;
  sfx(g.snd, g.snd === 'smg' || g.snd === 'rifle' ? 0.35 : 0.5); shake(g.shake);
  if (P.ammo <= 0) { P.reloadT = g.reload / (1 + 0.3 * (P.skills.rof || 0) * 0.3); sfx('reload', 0.4); }
}
const tracerGeo = new THREE.BoxGeometry(0.06, 0.06, 1); tracerGeo.translate(0, 0, -0.5);
const nadeGeo = new THREE.SphereGeometry(0.16, 10, 8);
function fireBullet(from, ang, g, M, fromPlayer, opts = {}) {
  const dir = V3(Math.sin(ang), 0, Math.cos(ang)); const speed = g.speed || 48;
  let mesh; if (g.gl) { mesh = new THREE.Mesh(nadeGeo, new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.5 })); }
  else { mesh = new THREE.Mesh(tracerGeo, MAT.tracer); mesh.scale.z = g.pellets ? 1.1 : 1.8; mesh.lookAt(dir.clone().negate()); }
  mesh.position.copy(from); world.add(mesh);
  const crit = Math.random() < M.crit;
  bullets.push({ pos: from.clone(), dir, speed, mesh, dmg: g.dmg * M.dmg * (crit ? 2.2 : 1), crit, pierce: (g.pierce || 0) + (P.skills.pierce || 0), range: g.range + 3, trav: 0, hit: new Set(), knock: g.knock || 0.4, gl: g.gl, fromPlayer, src: opts.src });
}
function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i]; const step = b.speed * dt; let done = false;
    const nx = b.pos.x + b.dir.x * step, nz = b.pos.z + b.dir.z * step;
    const tb = segBlocked(b.pos.x, b.pos.z, nx, nz);
    // zombies along the segment
    near(b.pos.x, b.pos.z, step + 2, _near);
    let hits = [];
    for (const z of _near) { if (!z.alive || b.hit.has(z.id) || z.rise > 0.3) continue;
      const ex = z.pos.x - b.pos.x, ez = z.pos.z - b.pos.z; const t = (ex * b.dir.x + ez * b.dir.z) / step; if (t < 0 || t > tb) continue;
      const px = ex - b.dir.x * t * step, pz = ez - b.dir.z * t * step; if (px * px + pz * pz < (z.d.r + 0.15) ** 2) hits.push([t, z]); }
    hits.sort((a, c) => a[0] - c[0]);
    for (const [, z] of hits) {
      b.hit.add(z.id);
      if (b.gl) { explode(z.pos.x, z.pos.z, b.gl, b.dmg, {}); done = true; break; }
      damageZombie(z, b.dmg, b.crit, b.dir, b.knock);
      FX.gooSplat(V3(z.pos.x, 1, z.pos.z), 0x7fd23a, 3);
      if (b.fromPlayer && P.skills.boom && Math.random() < 0.12 * P.skills.boom) explode(z.pos.x, z.pos.z, 2.2, b.dmg * 0.8, { small: true });
      if (b.fromPlayer && P.skills.frost) z.slow = Math.min(0.6, 0.15 + P.skills.frost * 0.07);
      if (b.fromPlayer && P.hero.id === 'jax') z.burn = Math.max(z.burn, 1.2);
      if (b.pierce-- <= 0) { done = true; break; }
    }
    // barrels
    if (!done) for (const br of barrels) { if (!br.alive) continue; const ex = br.pos.x - b.pos.x, ez = br.pos.z - b.pos.z; const t = (ex * b.dir.x + ez * b.dir.z) / step; if (t < 0 || t > 1) continue; const px = ex - b.dir.x * t * step, pz = ez - b.dir.z * t * step; if (px * px + pz * pz < 0.5 * 0.5) { if (b.gl) explode(br.pos.x, br.pos.z, b.gl, b.dmg, {}); hitBarrel(br, b.dmg); done = true; break; } }
    if (!done && tb < 1) { const hp = V3(b.pos.x + b.dir.x * step * tb, b.pos.y, b.pos.z + b.dir.z * step * tb); if (b.gl) explode(hp.x, hp.z, b.gl, b.dmg, {}); else FX.sparks(hp, b.dir.clone().multiplyScalar(-2), 3); done = true; }
    b.pos.x = nx; b.pos.z = nz; b.trav += step; b.mesh.position.copy(b.pos);
    if (b.gl) b.pos.y = 0.9 + Math.sin(Math.min(1, b.trav / b.range) * Math.PI) * 1.2;
    if (b.trav > b.range) { if (b.gl) explode(b.pos.x, b.pos.z, b.gl, b.dmg, {}); done = true; }
    if (done) { world.remove(b.mesh); bullets.splice(i, 1); }
  }
}
function damageZombie(z, dmg, crit, dir, knockAmt = 0.3, opts = {}) {
  if (!z.alive) return;
  if (z.armor && !opts.pure) dmg *= 1 - z.armor;
  if (z.shield > 0) { const a = Math.min(z.shield, dmg); z.shield -= a; dmg -= a; z.shT = 0; FX.emit({ pos: z.pos.clone().setY(1), tex: 'glow', color: 0x6af0ff, life: 0.15, size0: 0.5, size1: 1.2 }); if (dmg <= 0) { dmgNum(z.pos, a, 'shield'); return; } }
  z.hp -= dmg; z.hitT = 1;
  if (dir && !z.d.boss) { const k = knockAmt * (z.d.elite ? 0.2 : 1); z.pos.x += dir.x * k * 0.4; z.pos.z += dir.z * k * 0.4; }
  dmgNum(z.pos, dmg, crit ? 'crit' : '');
  if (Math.random() < 0.3) sfx('hit', 0.25);
  if (z.hp <= 0) killZombie(z);
}
function killZombie(z) {
  clearTele(z.ab);
  z.alive = false; z.deadT = 0; P.kills++; G.waveKilled += z.special ? 0 : 1; if (z.special) G.waveSpecialKilled++;
  if (z.d.boss || z.d.elite) { // big drops
    boomFX(V3(z.pos.x, 0.5, z.pos.z), 4); shake(0.7); sfx('explosion', 0.6);
    for (let i = 0; i < 12; i++) dropGem(z.pos.x + rnd(-2, 2), z.pos.z + rnd(-2, 2), Math.ceil(z.d.xp / 12)); dropCoin(z.pos.x, z.pos.z, z.d.coin);
    if (G.bossZ === z) { G.bossZ = null; $('bossBarW').style.display = 'none'; }
    const others = zombies.find(o => o.alive && (o.d.boss || o.d.elite)); if (others) setBoss(others);
    if (z.role || z.d.elite) { dropItem('medkit', z.pos.x + 1, z.pos.z); const px = clamp(z.pos.x + rnd(-2, 2), -MAP.w / 2 + 3, MAP.w / 2 - 3), pz = clamp(z.pos.z + rnd(-2, 2), -MAP.h / 2 + 3, MAP.h / 2 - 3); later(1.2, () => { dropCrate([px, pz]); toast('🪂 Reward drop incoming!'); }); }
  } else {
    dropGem(z.pos.x, z.pos.z, z.d.xp);
    if (Math.random() < 0.35) dropCoin(z.pos.x + 0.4, z.pos.z, z.d.coin);
    if (Math.random() < 0.006) dropItem('magnet', z.pos.x, z.pos.z);
  }
  if (z.affix === 'exploder') { const tp = z.pos.clone(); const tr = teleRing(tp.x, tp.z, 2.8, 0xff8a20); later(0.7, () => { world.remove(tr); explode(tp.x, tp.z, 2.8, z.dmg * 2, { enemy: true }); }); }
  if (z.affix === 'splitter') { for (let k = 0; k < 2; k++) queueSpawn(pick(['walker_male', 'walker_female']), z.pos.x + rnd(-1, 1), z.pos.z + rnd(-1, 1), { small: true }); }
  if (z.elite) { dropGem(z.pos.x + 0.5, z.pos.z, 3); dropCoin(z.pos.x - 0.4, z.pos.z, 3); }
  if (z.d.burst) { later(0.25, () => { explode(z.pos.x, z.pos.z, 3.2, 0, { goo: true }); hazard('goo', z.pos.x, z.pos.z, 2.6, 5, 10 + G.stage * 6); }); }
  if (Math.random() < 0.5) decal(MAT.blood, z.pos.x, z.pos.z, rnd(0.9, 1.6));
  FX.gooSplat(V3(z.pos.x, 1, z.pos.z), 0x6cc23a, 8); if (Math.random() < 0.4) sfx('zdeath', 0.3);
  P.ult = Math.min(1, P.ult + (z.d.boss ? 0.5 : z.d.elite ? 0.25 : 0.012));
  later(2.2, () => { world.remove(z.c.root); const i = zombies.indexOf(z); if (i >= 0) zombies.splice(i, 1); });
}
const scorchMat = new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
const scorches = [];
function boomFX(p, R) {
  const V = V3; FX.emit({ pos: p.clone().setY(p.y + 0.6), tex: 'glow', life: 0.25, size0: R * 0.6, size1: R * 1.6, floor: false });
  for (let i = 0; i < 16; i++) FX.emit({ pos: p.clone().add(V(rnd(-.5, .5), rnd(.2, 1), rnd(-.5, .5))), tex: 'flame', vel: V(rnd(-6, 6), rnd(2, 8), rnd(-6, 6)), life: rnd(.3, .6), size0: rnd(1, 2) * R / 4, size1: 0.3, drag: 3, floor: false });
  for (let i = 0; i < 18; i++) FX.emit({ pos: p.clone().setY(p.y + 0.3), tex: 'spark', vel: V(rnd(-12, 12), rnd(3, 12), rnd(-12, 12)), life: rnd(.3, .8), size0: .12, size1: .05, grav: 16, stretch: .12, aspect: 3 });
  for (let i = 0; i < 8; i++) FX.emit({ pos: p.clone().add(V(rnd(-1, 1), rnd(.5, 1.5), rnd(-1, 1))), tex: 'smoke', additive: false, color: 0x2e2b2a, vel: V(rnd(-2, 2), rnd(1.5, 4), rnd(-2, 2)), life: rnd(1.2, 2), size0: 1, size1: 3.2, drag: 1, floor: false });
  FX.emit({ pos: p.clone().setY(0.2), tex: 'ring', life: 0.35, size0: 0.5, size1: R * 2.4, floor: false });
  const d = decal(scorchMat, p.x, p.z, R * 0.9); d.position.y = 0.02 + scorches.length * 0.0004; scorches.push(d); if (scorches.length > 24) world.remove(scorches.shift());
}
function explode(x, z, R, dmg, o = {}) {
  const p = V3(x, 0.4, z);
  if (o.goo) { for (let i = 0; i < 14; i++) FX.gooSplat(V3(x, 1, z), 0x8cff3a, 2); FX.emit({ pos: V3(x, 0.6, z), tex: 'glow', life: 0.3, size0: 1, size1: R * 2, color: 0x8cff3a }); sfx('vomit', 0.5); }
  else { if (o.small) { FX.emit({ pos: V3(x, 0.6, z), tex: 'glow', life: 0.2, size0: 0.6, size1: R * 1.8 }); for (let i = 0; i < 6; i++) FX.flame(V3(x + rnd(-.5, .5), 0.4, z + rnd(-.5, .5)), 0.8); sfx('explosion', 0.25, 1.4); }
    else { boomFX(p, R); sfx('explosion', 0.7); shake(Math.min(1, R * 0.12)); flashLight(x, z, R); } }
  if (o.enemy) { for (const t of towers) if (t.pos.distanceTo(V3(x, 0, z)) < R + t.r) damageTower(t, dmg * 0.8); if (P.pos.distanceTo(p.setY(0)) < R + P.r) { hurtPlayer(dmg, null); knock(P, V3(P.pos.x - x, 0, P.pos.z - z).normalize(), 4); } return; }
  if (dmg > 0) { near(x, z, R + 1, _near); for (const zz of _near) { if (!zz.alive) continue; const d = Math.hypot(zz.pos.x - x, zz.pos.z - z); if (d < R + zz.d.r) damageZombie(zz, dmg * (1 - d / (R + zz.d.r) * 0.5), false, V3(zz.pos.x - x, 0, zz.pos.z - z).normalize(), 2, { pure: true }); } }
  for (const b of barrels) if (b.alive && Math.hypot(b.pos.x - x, b.pos.z - z) < R * 0.9) later(0.12, () => hitBarrel(b, 99));
  if (o.barrel && P.pos.distanceTo(V3(x, 0, z)) < R * 0.7) hurtPlayer(12, null);
}
const flashes = [];
function flashLight(x, z, R) { const l = new THREE.PointLight(0xff9a40, 80, R * 4, 1.5); l.position.set(x, 2, z); world.add(l); flashes.push({ l, t: 0.35 }); }
function hitBarrel(b, dmg) {
  if (!b.alive) return; b.hp -= dmg; FX.sparks(b.pos.clone().setY(0.8), null, 3); b.wob = 1; b.hp0 = b.hp0 || 30; sfx('hit', 0.2, 1.8);
  if (b.hp > 0 && b.hp < b.hp0 * 0.6) b.leak = true;
  if (b.hp <= 0) { b.alive = false; world.remove(b.mesh); const i = colliders.indexOf(b.col); if (i >= 0) colliders.splice(i, 1);
    const bp = b.pos.clone().setY(0.6); spawnDebris('shard', 'red', bp, 9, { speed: 9, up: 9, smoke: true }); spawnDebris('lid', b.big ? 'grey' : 'red', bp.clone().setY(1.1), 1, { speed: 2, up: 16, life: 3 });
    const R = b.big ? 5.5 : 4.2; const M = heroMul(); explode(b.pos.x, b.pos.z, R, (90 + G.wave * 12) * (1 + G.stage * 0.8) * M.dmg, { barrel: true });
    hazard('fire', b.pos.x, b.pos.z, 2.2, 4, 18 * (1 + G.stage * 0.8)); }
}
function updateBarrels(dt) {
  for (const b of barrels) { if (!b.alive) continue; const m = b.mesh;
    if (b.wob > 0) { b.wob = Math.max(0, b.wob - dt * 3); m.rotation.z = Math.sin(G.t * 38) * 0.09 * b.wob; m.rotation.x = Math.cos(G.t * 31) * 0.06 * b.wob; const s = 1 + b.wob * 0.08; m.scale.set(s, 1 - b.wob * 0.05, s); }
    if (b.leak && Math.random() < dt * 14) { const top = b.pos.clone().setY(1.15); if (Math.random() < 0.6) FX.emit({ pos: top, tex: 'smoke', additive: false, color: 0x3a3634, vel: V3(rnd(-.2, .2), rnd(1, 1.8), rnd(-.2, .2)), life: 1.2, size0: 0.2, size1: 0.9, floor: false }); else FX.flame(top, 0.35, 1.5); }
    if (b.leak) { b.fuse = (b.fuse || 0) + dt; if (b.fuse > 6) hitBarrel(b, 99); // a leaking barrel cooks off on its own
      if (!b.hot) { b.hot = []; m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); b.hot.push(o.material); } }); }
      const k = (0.35 + 0.65 * b.fuse / 6) * (0.6 + 0.4 * Math.sin(G.t * (6 + b.fuse * 3))); for (const mt of b.hot) { if (mt.emissive) { mt.emissive.setRGB(1, 0.25, 0.05); mt.emissiveIntensity = k * 0.9; } } }
  }
}
function hazard(kind, x, z, r, life, dps, enemy) {
  const m = new THREE.Mesh(flatGeo, kind === 'fire' ? MAT.fire : MAT.goo); m.position.set(x, 0.04, z); m.scale.setScalar(r * 2.2); world.add(m);
  hazards.push({ kind, pos: V3(x, 0, z), r, life, t: 0, dps, m, enemy: kind === 'goo' || enemy });
}
function updateHazards(dt) { let gooMax = 0;
  for (let i = hazards.length - 1; i >= 0; i--) { const h = hazards[i]; h.t += dt; const k = h.t / h.life;
    h.m.material.opacity = 1; h.m.scale.setScalar(h.r * 2.2 * (k > 0.85 ? (1 - k) / 0.15 : Math.min(1, h.t * 4)));
    if (h.kind === 'fire') { if (Math.random() < 0.6) FX.flame(V3(h.pos.x + rnd(-h.r, h.r) * 0.7, 0.2, h.pos.z + rnd(-h.r, h.r) * 0.7), 0.9); if (Math.random() < 0.2) FX.ember(V3(h.pos.x, 0.5, h.pos.z)); }
    else if (Math.random() < 0.15) FX.emit({ pos: V3(h.pos.x + rnd(-h.r, h.r) * 0.6, 0.2, h.pos.z + rnd(-h.r, h.r) * 0.6), tex: 'glow', color: 0x8cff3a, vel: V3(0, 0.8, 0), life: 0.6, size0: 0.2, size1: 0.05 });
    if (h.enemy) { if (P.pos.distanceTo(h.pos) < h.r) gooMax = Math.max(gooMax, h.dps); }
    else { near(h.pos.x, h.pos.z, h.r + 1, _near); for (const z of _near) if (z.alive && z.pos.distanceTo(h.pos) < h.r + z.d.r * 0.5) { z.burn = Math.max(z.burn, 1.5); z.burnDps = Math.max(z.burnDps || 0, h.dps); } }
    if (h.kind === 'goo' && DIFFS[G.diff].evolved) { near(h.pos.x, h.pos.z, h.r + 1, _near); for (const z of _near) if (z.alive && z.pos.distanceTo(h.pos) < h.r) z.hp = Math.min(z.hpMax, z.hp + z.hpMax * 0.05 * dt); }
    if (h.t >= h.life) { world.remove(h.m); hazards.splice(i, 1); }
  }
  P.inGoo = gooMax > 0; if (gooMax > 0) { P.gooT = (P.gooT || 0) + dt; if (P.gooT > 0.5) { P.gooT = 0; hurtPlayer(gooMax * 0.3, null, true); } } else P.gooT = 0;
}
// ---------- enemy projectiles ----------
const spitGeo = new THREE.SphereGeometry(0.28, 10, 8), rockGeo = new THREE.DodecahedronGeometry(0.6);
const waves = []; // expanding boss shockwaves: jump over them by being outside the ring edge
function shockwave(x, z, dmg) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, 0.06, z); world.add(m); waves.push({ x, z, r: 1, m, dmg, hit: false }); }
function updateWaves(dt) { for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.r += dt * 7; w.m.scale.setScalar(w.r); w.m.material.opacity = 0.8 * (1 - w.r / 12);
  if (Math.random() < 0.5) { const a = Math.random() * 6.28; FX.emit({ pos: V3(w.x + Math.cos(a) * w.r, 0.2, w.z + Math.sin(a) * w.r), tex: 'smoke', additive: false, color: 0x8a7a6a, vel: V3(0, 1, 0), life: 0.5, size0: 0.4, size1: 1 }); }
  const d = Math.hypot(P.pos.x - w.x, P.pos.z - w.z); if (!w.hit && Math.abs(d - w.r) < 0.6) { w.hit = true; hurtPlayer(w.dmg * 0.8, null); knock(P, V3(P.pos.x - w.x, 0, P.pos.z - w.z).normalize(), 5); }
  if (w.r > 12) { world.remove(w.m); waves.splice(i, 1); } } }
const THROW = {
  brick:   { range: 12, cd: 3.2, col: 0xb0502a, ring: 0xffa040, r: 1.3, geo: 'box', dur: 1.0, arc: 3.5, dmg: 1.0 },
  fruit:   { range: 10, cd: 2.6, col: 0x9a6a20, ring: 0xc8ff40, r: 1.1, geo: 'ball', dur: 0.9, arc: 3, dmg: 0.7 },
  flask:   { range: 11, cd: 3.6, col: 0x8cff3a, ring: 0x8cff3a, r: 1.7, geo: 'ball', dur: 1.05, arc: 4, dmg: 0.6, pool: 'goo' },
  molotov: { range: 11, cd: 4.0, col: 0xffa020, ring: 0xff5a20, r: 1.9, geo: 'ball', dur: 1.05, arc: 4, dmg: 0.6, pool: 'fire' },
  quill:   { range: 9, cd: 2.8, col: 0xf0e8d0, ring: 0xf0e8d0, r: 0.9, geo: 'spike', dur: 0.45, arc: 0.6, dmg: 0.55, n: 3 },
  boulder: { range: 15, cd: 3.5, col: 0x6a5a4a, ring: 0xff3020, r: 2.6, geo: 'rock', dur: 1.15, arc: 5, dmg: 1.3, boom: true },
};
const spikeGeo = new THREE.ConeGeometry(0.07, 0.6, 5).rotateX(Math.PI / 2), brickGeo = new THREE.BoxGeometry(0.42, 0.2, 0.22);
function throwShot(z, kind, tgt, tower) {
  const T = THROW[kind]; const n = T.n || 1;
  for (let i = 0; i < n; i++) {
    const to = tgt.clone().add(V3(n > 1 ? (i - 1) * 1.3 : rnd(-0.6, 0.6), 0, n > 1 ? rnd(-0.6, 0.6) : rnd(-0.6, 0.6))); to.y = 0;
    const geo = T.geo === 'box' ? brickGeo : T.geo === 'spike' ? spikeGeo : T.geo === 'rock' ? rockGeo : spitGeo;
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: T.col, roughness: 0.6, emissive: T.pool ? T.col : 0, emissiveIntensity: T.pool ? 0.6 : 0 })); m.castShadow = true; world.add(m);
    if (T.geo === 'spike') m.lookAt(to.x, 0.5, to.z);
    enemyShots.push({ kind, from: z.pos.clone().setY(z.d.h * 0.9), to, t: 0, dur: T.dur + i * 0.06, m, tele: teleRing(to.x, to.z, T.r, T.ring), dmg: z.dmg * T.dmg, T, tower, noSpin: T.geo === 'spike' });
  }
  sfx(kind === 'quill' ? 'spit' : 'swing', 0.45);
}
function spit(z, n) {
  for (let i = 0; i < n; i++) { const tgt = P.pos.clone().add(V3(rnd(-1.5, 1.5) * (n > 1 ? 2 : 0.5), 0, rnd(-1.5, 1.5) * (n > 1 ? 2 : 0.5)));
    const m = new THREE.Mesh(spitGeo, new THREE.MeshStandardMaterial({ color: 0x8cff3a, emissive: 0x4a9a10, emissiveIntensity: 1 })); world.add(m);
    const tele = teleRing(tgt.x, tgt.z, 1.6, 0x8cff3a);
    enemyShots.push({ kind: 'spit', from: z.pos.clone().setY(1.4), to: tgt, t: 0, dur: 1.0 + i * 0.12, m, tele, dmg: z.dmg * 0.9 }); }
  sfx('spit', 0.5);
}
function rock(z, tgt) { const m = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x6a5a4a, roughness: 1 })); m.castShadow = true; world.add(m);
  enemyShots.push({ kind: 'rock', from: z.pos.clone().setY(3), to: tgt, t: 0, dur: 1.1, m, tele: teleRing(tgt.x, tgt.z, 2.6), dmg: z.dmg * 1.2 }); }
function teleRing(x, z, r, color = 0xff3020) { const m = new THREE.Mesh(flatGeo, MAT.ring.clone()); m.material.color.set(color); m.position.set(x, 0.05, z); m.scale.setScalar(r * 2); world.add(m); return m; }
function updTele(ab, pos, dir, len) {
  if (!ab.tele) { ab.tele = new THREE.Mesh(flatGeo, MAT.ring.clone()); ab.tele.material.opacity = 0.7; world.add(ab.tele); }
  ab.teleT = G.t; const m = ab.tele; m.material.opacity = 0.45 + Math.sin(G.t * 20) * 0.2;
  if (dir) { m.material.map = null; m.material.color.set(0xff2010); m.material.opacity = 0.35; m.scale.set(1.8, 1, len); m.position.set(pos.x + dir.x * len / 2, 0.05, pos.z + dir.z * len / 2); m.rotation.y = Math.atan2(dir.x, dir.z); }
  else { m.scale.setScalar(len * 2); m.position.set(pos.x, 0.05, pos.z); }
}
function clearTele(ab) { if (ab.tele) { world.remove(ab.tele); ab.tele = null; } }
function updateEnemyShots(dt) {
  for (let i = enemyShots.length - 1; i >= 0; i--) { const s = enemyShots[i]; s.t += dt; const k = Math.min(1, s.t / s.dur);
    s.m.position.lerpVectors(s.from, s.to, k); s.m.position.y = lerp(s.from.y, 0.3, k) + Math.sin(k * Math.PI) * (s.T ? s.T.arc : 4); if (!s.noSpin) s.m.rotation.x += dt * 6;
    s.tele.material.opacity = 0.4 + k * 0.5;
    if (k >= 1) { world.remove(s.m); world.remove(s.tele); enemyShots.splice(i, 1);
      if (s.T) { const T = s.T;
        if (T.boom) { boomFX(s.to.clone().setY(0.3), 2.4); shake(0.45); sfx('explosion', 0.45, 0.8); } else FX.sparks(s.to.clone().setY(0.3), null, 5);
        if (T.pool) { hazard(T.pool, s.to.x, s.to.z, T.r * 0.85, 3.5, s.dmg * 0.5, true); if (T.pool === 'fire') sfx('fire', 0.4); else FX.gooSplat(s.to.clone().setY(0.4), 0x8cff3a, 10); }
        if (P.pos.distanceTo(s.to) < T.r + 0.3) { hurtPlayer(s.dmg, null); if (T.boom) knock(P, V3(P.pos.x - s.to.x, 0, P.pos.z - s.to.z).normalize(), 5); }
        if (s.tower && s.tower.hp > 0 && s.tower.pos.distanceTo(s.to) < (s.tower.r || 1) + T.r + 1) damageTower(s.tower, s.dmg * (T.boom ? 3 : 1.6));
        for (const u of units) if (u.alive !== false && u.pos && u.pos.distanceTo(s.to) < T.r && u.hp !== undefined) u.hp -= s.dmg * 0.6;
      }
      else if (s.kind === 'spit') { hazard('goo', s.to.x, s.to.z, 1.5, 3, s.dmg * 0.6); FX.gooSplat(s.to.clone().setY(0.4), 0x8cff3a, 10); if (P.pos.distanceTo(s.to) < 1.6) hurtPlayer(s.dmg, null); }
      else { boomFX(s.to.clone().setY(0.3), 2.4); shake(0.5); sfx('explosion', 0.5, 0.7); if (P.pos.distanceTo(s.to) < 2.6) { hurtPlayer(s.dmg, null); knock(P, V3(P.pos.x - s.to.x, 0, P.pos.z - s.to.z).normalize(), 5); } } }
  }
}
function knock(ent, dir, amt) { ent.kb = dir.clone().multiplyScalar(amt); }
function hurtPlayer(dmg, src, dot) {
  if (!P.alive || P.inv > 0) return;
  if (P.skills.shield && P.shieldT <= 0 && !dot) { P.shieldT = 11 - P.skills.shield * 2; FX.emit({ pos: P.pos.clone().setY(1), tex: 'ring', life: 0.3, size0: 1, size1: 3, color: 0x6ad0ff }); sfx('pickup', 0.5); return; }
  { G.dmgBy = G.dmgBy || {}; const k = src ? src.type + (src.affix ? ':' + src.affix : '') : (dot ? 'puddle' : 'blast/projectile'); G.dmgBy[k] = Math.round((G.dmgBy[k] || 0) + dmg); }
  P.hp -= dmg; if (!dot) { P.inv = 0.35; shake(0.25); sfx('hurt', 0.6); $('vignette').style.boxShadow = 'inset 0 0 120px rgba(255,0,0,.55)'; setTimeout(() => $('vignette').style.boxShadow = '', 160); }
  dmgNum(P.pos, dmg, 'player');
  if (P.hp <= 0) { P.hp = 0; playerDown(); }
}
function playerDown() {
  P.alive = false; sfx('roar', 0.3, 1.6);
  if (isBase()) { banner('YOU WENT DOWN', 'Respawning at the base in 6s — defend it!', '#ff7a5a'); later(6, () => { if (G.state !== 'play' || !HQ || HQ.hp <= 0) return; P.alive = true; P.hp = P.hpMax; P.inv = 2.5; P.pos.set(HQ.pos.x, 0, HQ.pos.z - 4.5); FX.emit({ pos: P.pos.clone().setY(0.5), tex: 'ring', life: 0.5, size0: 1, size1: 10, color: 0x7dff4a }); sfx('defib', 0.6); }); return; }
  setTension(0);
  later(1.2, () => { if (!P.revived) showRevive(); else endRun(false); });
}

// ---------- drops & pickups ----------
const gemGeo = new THREE.OctahedronGeometry(0.17), coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14);
const gemMats = [new THREE.MeshStandardMaterial({ color: 0x5affc8, emissive: 0x1aa070, emissiveIntensity: 1.2, roughness: 0.2 }), new THREE.MeshStandardMaterial({ color: 0x5ab0ff, emissive: 0x1a50c0, emissiveIntensity: 1.3, roughness: 0.2 }), new THREE.MeshStandardMaterial({ color: 0xff6aff, emissive: 0xa01aa0, emissiveIntensity: 1.3, roughness: 0.2 })];
const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc83d, emissive: 0x8a5a00, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3 });
function dropGem(x, z, v) { const m = new THREE.Mesh(gemGeo, gemMats[v >= 4 ? 2 : v >= 2 ? 1 : 0]); m.position.set(x, 0.4, z); m.scale.setScalar(v >= 4 ? 1.5 : v >= 2 ? 1.2 : 1); world.add(m); drops.push({ kind: 'gem', v, pos: V3(x, 0, z), m, t: 0 }); }
function dropCoin(x, z, v) { const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, 0.4, z); m.rotation.x = Math.PI / 2; world.add(m); drops.push({ kind: 'coin', v, pos: V3(x, 0, z), m, t: 0 }); }
async function dropItem(kind, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 4, 16, 1, true), new THREE.MeshBasicMaterial({ color: kind === 'medkit' ? 0x7dff4a : 0x5ab0ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 2; g.add(beam);
  const d = { kind, pos: V3(x, 0, z), m: g, t: 0, item: true }; drops.push(d);
  if (kind === 'medkit') { const p = await itemProto('medkit'); if (p) { const c = p.clone(true); c.scale.multiplyScalar(1.6); c.position.y = 0.3; g.add(c); d.spin = c; } }
  else { const mm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 20, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0xff3030, metalness: 0.6, roughness: 0.3 })); mm.position.y = 0.6; g.add(mm); d.spin = mm; }
}
async function dropCrate(at) { // weapon supply crate
  let x, z; if (at) { x = at[0]; z = at[1]; } else for (let k = 0; k < 30; k++) { const a = Math.random() * 6.28, r = rnd(4, 9); x = clamp(P.pos.x + Math.cos(a) * r, -MAP.w / 2 + 3, MAP.w / 2 - 3); z = clamp(P.pos.z + Math.sin(a) * r, -MAP.h / 2 + 3, MAP.h / 2 - 3); const [i, j] = cellOf(x, z); if (!FF.block[j * FF.nx + i] && FF.dist[j * FF.nx + i] < 40) break; }
  const cur = GUNS[P.gunId]; const maxR = Math.min(3, G.stage + (G.wave >= 6 ? 1 : 0) + (G.diff ? 1 : 0)); const curDps = gunDps(P.gunId);
  const opts = GUN_ORDER.filter(id => id !== P.gunId && GUNS[id].r <= maxR && gunDps(id) > curDps * 1.05);
  let id = opts.length ? pick(opts) : 'LEVEL'; if (Math.random() < 0.55 || G.wave <= 2) id = 'KIT:' + pick(G.wave < 3 ? ['turret', 'wall', 'mines'] : B_ORDER);
  const g = new THREE.Group(); g.position.set(x, 14, z); world.add(g);
  const body = new THREE.Group(); g.add(body);
  const box = boxMesh(1.1, 0.7, 0.8, new THREE.MeshStandardMaterial({ color: 0x3e5a2a, roughness: 0.7 })); box.position.y = 0.35; body.add(box); swapProp(body, box, 'wv_crate', 1.2);
  // parachute: striped canopy + cords
  const chute = new THREE.Group(); chute.position.y = 3.2; body.add(chute);
  const cTex = ctex(128, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f2f2ee' : '#e8502e'; c.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ map: cTex, side: THREE.DoubleSide, roughness: 0.8 })); canopy.scale.y = 0.6; canopy.castShadow = true; chute.add(canopy);
  const cords = []; for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cords.push(V3(cx * 0.95, 0.15, cz * 0.95), V3(cx * 0.45, -2.5, cz * 0.35));
  chute.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cords), new THREE.LineBasicMaterial({ color: 0x222222 })));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 6, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 3; beam.visible = false; g.add(beam);
  const tele = teleRing(x, z, 1.4, 0xffc83d);
  const d = { kind: 'gun', gun: id, pos: V3(x, 0, z), m: g, body, chute, beam, tele, t: 0, item: true, life: at ? 1e9 : 32, falling: true, vy: -3.6 }; drops.push(d);
  sfx('chopper', 0.25);
  if (id.startsWith('KIT:')) { beam.material.color.set(0x5aff6a); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(128, 128, (c, w, h) => { c.font = '96px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(BUILDS[id.slice(4)].ic, 64, 70); }), depthWrite: false })); sp.scale.setScalar(1.1); sp.position.y = 1.4; sp.visible = false; g.add(sp); d.spin = sp; }
  else if (id !== 'LEVEL') { beam.material.color.set(RAR[GUNS[id].r].c); const p = await weaponProto(id); if (p) { const w = cloneWeapon(p); w.scale.multiplyScalar(1.6); w.position.y = 1.2; w.visible = false; g.add(w); d.spin = w; } }
  toast(id.startsWith('KIT:') ? `📦 Supply drop: ${BUILDS[id.slice(4)].name} kit!` : id === 'LEVEL' ? '📦 Supply drop: weapon power-up!' : `📦 Weapon drop: ${GUNS[id].name} (${RAR[GUNS[id].r].n})`);
}
function updateDrops(dt) {
  const M = heroMul();
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt;
    const dist = Math.hypot(d.pos.x - P.pos.x, d.pos.z - P.pos.z);
    if (!d.item) { d.m.rotation.y += dt * 3; d.m.position.y = 0.35 + Math.sin(d.t * 4 + i) * 0.08;
      if (d.pull || dist < M.magnet || G.magnetAll) { d.pull = true; const s = Math.min(1, dt * 12); d.pos.x += (P.pos.x - d.pos.x) * s; d.pos.z += (P.pos.z - d.pos.z) * s; }
      d.m.position.x = d.pos.x; d.m.position.z = d.pos.z;
      if (dist < 0.6) { world.remove(d.m); drops.splice(i, 1); if (d.kind === 'gem') addXP(d.v); else { P.coins += d.v; sfx('pickup', 0.15, 1.6); } }
      else if (d.t > 40 && !d.pull) { world.remove(d.m); drops.splice(i, 1); } continue; }
    if (d.falling) { // parachute descent with sway + red smoke flare on the landing spot
      d.m.position.y += d.vy * dt; d.body.rotation.z = Math.sin(d.t * 2.2) * 0.18; d.body.rotation.x = Math.cos(d.t * 1.7) * 0.12; d.chute.rotation.y += dt * 0.6;
      if (Math.random() < dt * 20) FX.emit({ pos: V3(d.pos.x + rnd(-.2, .2), 0.15, d.pos.z + rnd(-.2, .2)), tex: 'smoke', additive: false, color: 0xd83a2a, vel: V3(rnd(-.4, .4), rnd(1.2, 2.2), rnd(-.4, .4)), life: 1.6, size0: 0.3, size1: 1.4, floor: false });
      if (d.m.position.y <= 0) { d.m.position.y = 0; d.falling = false; d.landT = 0; d.body.rotation.set(0, 0, 0); world.remove(d.tele); sfx('door', 0.35); shake(0.15);
        for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28; FX.emit({ pos: V3(d.pos.x + Math.cos(a) * 0.5, 0.15, d.pos.z + Math.sin(a) * 0.5), tex: 'smoke', additive: false, color: 0xb0a898, vel: V3(Math.cos(a) * 2.5, 0.4, Math.sin(a) * 2.5), life: 0.9, size0: 0.4, size1: 1.3, drag: 3, floor: false }); }
        d.beam.visible = true; if (d.spin) d.spin.visible = true; }
      continue; }
    if (d.landT !== undefined && d.landT < 1) { d.landT += dt * 2.2; const k = d.landT; d.body.scale.set(1 + Math.sin(k * Math.PI) * 0.18, 1 - Math.sin(k * Math.PI) * 0.22, 1 + Math.sin(k * Math.PI) * 0.18);
      d.chute.position.y = 3.2 - k * 3; d.chute.scale.set(1 + k * 0.4, Math.max(0.05, 1 - k), 1 + k * 0.4); d.chute.position.x = k * 1.2; if (k >= 1) { d.body.remove(d.chute); d.body.scale.set(1, 1, 1); } }
    if (d.spin) { d.spin.rotation.y += dt * 2; d.spin.position.y = 1.2 + Math.sin(d.t * 3) * 0.1; }
    if (d.life && d.t > d.life) { world.remove(d.m); if (d.tele) world.remove(d.tele); drops.splice(i, 1); continue; }
    if (dist < 1.2) { world.remove(d.m); drops.splice(i, 1); if (d.kind === 'gun') { spawnDebris('plank', 'olive', d.pos.clone().setY(0.5), 7, { speed: 5, up: 6 }); FX.emit({ pos: d.pos.clone().setY(0.8), tex: 'glow', life: 0.3, size0: 0.5, size1: 3, color: 0xffc83d }); }
      if (d.kind === 'medkit') { const h = P.hpMax * 0.35; P.hp = Math.min(P.hpMax, P.hp + h); dmgNum(P.pos, h, 'heal'); sfx('heal', 0.6); }
      else if (d.kind === 'magnet') { G.magnetAll = 1.5; sfx('ding', 0.6); toast('🧲 Collected everything!'); }
      else if (d.kind === 'gun') { if (d.gun.startsWith('KIT:')) { const k = d.gun.slice(4); P.kits[k] = (P.kits[k] || 0) + 1; updateBuildBadge(); sfx('pickup_gun', 0.7); banner(BUILDS[k].ic + ' ' + BUILDS[k].name.toUpperCase(), 'Tap 🛠 BUILD to place it', '#5aff6a'); } else if (d.gun === 'LEVEL') { P.runLv = (P.runLv || 0) + 1; sfx('ding', 0.7); banner('WEAPON +1', 'Damage +12% this run', '#ffc83d'); } else { equipGun(d.gun); sfx('pickup_gun', 0.7); banner(GUNS[d.gun].name, RAR[GUNS[d.gun].r].n + ' WEAPON!', RAR[GUNS[d.gun].r].c); } } }
  }
  if (G.magnetAll) { G.magnetAll -= dt; if (G.magnetAll <= 0) G.magnetAll = 0; }
}
function addXP(v) {
  P.xp += v; sfx('pickup', 0.08, 2);
  if (P.xp >= P.need) { P.xp -= P.need; P.lv++; P.need = Math.round(10 + P.lv * 7 + P.lv * P.lv * 0.6); G.pendingLv = (G.pendingLv || 0) + 1; }
}

// ---------- skills ----------
function rollSkills(n) { const keys = Object.keys(SKILLS).filter(k => (P.skills[k] || 0) < SKILLS[k].max); for (let i = keys.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [keys[i], keys[j]] = [keys[j], keys[i]]; } return keys.slice(0, n); }
function applySkill(k, silent) {
  P.skills[k] = (P.skills[k] || 0) + 1;
  if (k === 'hp') { const old = P.hpMax; P.hpMax *= 1.25; P.hp = Math.min(P.hpMax, P.hp + (P.hpMax - old) + P.hpMax * 0.25); }
  if (k === 'drone') rebuildDrones(); if (k === 'blades') rebuildBlades();
  renderSkillRow(); if (!silent) sfx('ding', 0.6);
}
function showLevelUp() {
  G.paused = true; G.inLv = true; const cards = $('cards'); cards.innerHTML = ''; const opts = rollSkills(3);
  if (!opts.length) { P.hp = P.hpMax; G.pendingLv = 0; G.paused = false; G.inLv = false; return; }
  opts.forEach((k, i) => { const s = SKILLS[k], lv = (P.skills[k] || 0) + 1; const el = document.createElement('div'); el.className = 'pick'; el.style.animationDelay = i * 0.07 + 's';
    el.innerHTML = `<div class="ic">${s.ic}</div><div><b>${s.name}</b><span>${s.d(lv)}</span></div><div class="lv">${lv === 1 ? 'NEW' : 'LV ' + lv}</div>`;
    el.onclick = () => { applySkill(k); $('lvl').classList.add('hide'); G.pendingLv--; G.paused = false; G.inLv = false; }; cards.appendChild(el); });
  $('rerollBtn').textContent = `🎲 Reroll (${P.rerolls})`; $('rerollBtn').disabled = P.rerolls <= 0;
  $('lvl').classList.remove('hide'); sfx('win', 0.5);
}
$('rerollBtn').onclick = () => { if (P.rerolls <= 0) return; P.rerolls--; G.inLv = false; showLevelUp(); };
function renderSkillRow() { $('skillsRow').innerHTML = Object.entries(P.skills).map(([k, l]) => `<div class="sk">${SKILLS[k].ic}<em>${l}</em></div>`).join(''); }
// drones
const drones = []; const bladeObjs = [];
function rebuildDrones() {
  drones.forEach(d => world.remove(d.m)); drones.length = 0; const n = P.skills.drone || 0;
  for (let i = 0; i < n; i++) { const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); const kick = new THREE.Group(); body.add(kick);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a2f38, metalness: 0.7, roughness: 0.3 })); kick.add(hull);
    const blurM = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.35, depthWrite: false });
    const rotors = []; for (const [x, z] of [[-.35, -.35], [.35, -.35], [-.35, .35], [.35, .35]]) { const r = new THREE.Group(); r.position.set(x, 0.1, z); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.01, 0.05), blurM); r.add(bl, new THREE.Mesh(new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.15, depthWrite: false }))); kick.add(r); rotors.push({ o: r, axis: V3(0, 1, 0) }); }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0xff3030 })); eye.position.set(0, -0.05, 0.25); kick.add(eye); world.add(g);
    const d = { m: g, body, kick, rotors, a: i / n * 6.28, cd: rnd(0, 0.5), yaw: 0, prev: null, recoil: 0, muzzle: V3(0, -0.1, 0.35) }; drones.push(d);
    optProp('wv_drone').then(ok => ok && getDroneSplit()).then(S => { if (!S) return; const dm = makeDroneModel(0.95); kick.clear(); dm.obj.position.y = -0.22; kick.add(dm.obj);
      d.rotors = dm.rotors; d.glb = dm; d.muzzle = V3(0, 0.1 * 0.95 - 0.22, 0.4 * 0.95); }); }
}
function rebuildBlades() {
  bladeObjs.forEach(b => world.remove(b)); bladeObjs.length = 0; const n = (P.skills.blades || 0) + 1;
  const geo = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16); const mat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 0.95, roughness: 0.15, emissive: 0x303540 });
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); const teeth = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 4, 16), new THREE.MeshStandardMaterial({ color: 0xff5030, metalness: 0.6 })); teeth.rotation.x = Math.PI / 2; m.add(teeth); world.add(m); bladeObjs.push(m); }
}
function updateSkills(dt) {
  const M = heroMul(); const base = GUNS.pistol.dmg * M.dmg;
  // drones
  drones.forEach((d, i) => { d.a += dt * 1.6; const nx = P.pos.x + Math.cos(d.a) * 1.8, nz = P.pos.z + Math.sin(d.a) * 1.8;
    const vx = d.prev ? (nx - d.prev.x) / Math.max(dt, 1e-3) : 0, vz = d.prev ? (nz - d.prev.z) / Math.max(dt, 1e-3) : 0; d.prev = { x: nx, z: nz };
    d.m.position.set(nx, 2.3 + Math.sin(G.t * 3 + i) * 0.15, nz);
    near(nx, nz, 11, _near); let best = null, bd = 11; for (const z of _near) { if (!z.alive) continue; const dd = Math.hypot(z.pos.x - nx, z.pos.z - nz); if (dd < bd) { bd = dd; best = z; } }
    const want = best ? Math.atan2(best.pos.x - nx, best.pos.z - nz) : Math.atan2(vx, vz); d.yaw = lerpAngle(d.yaw, want, Math.min(1, dt * 8)); d.body.rotation.y = d.yaw;
    // bank into the movement: pitch forward along velocity, roll sideways (in the drone's own frame)
    const fwd = vx * Math.sin(d.yaw) + vz * Math.cos(d.yaw), side = vx * Math.cos(d.yaw) - vz * Math.sin(d.yaw);
    d.kick.rotation.x = lerp(d.kick.rotation.x, clamp(fwd * 0.08, -0.35, 0.35) - d.recoil * 0.25, Math.min(1, dt * 6)); d.kick.rotation.z = lerp(d.kick.rotation.z, clamp(-side * 0.08, -0.35, 0.35), Math.min(1, dt * 6));
    d.recoil = Math.max(0, d.recoil - dt * 6); d.kick.position.z = -d.recoil * 0.12;
    const rpm = 38 + (d.recoil > 0 ? 6 : 0) + Math.hypot(vx, vz) * 2; for (const r of d.rotors) r.o.rotateOnAxis(r.axis, dt * rpm * (r.dir || 1));
    d.cd -= dt; if (d.cd <= 0 && best && Math.abs(lerpAngle(d.yaw, want, 1) - d.yaw) < 0.3) { d.cd = 0.45; d.recoil = 1;
      const from = d.muzzle.clone().applyMatrix4(d.kick.matrixWorld); const ang = Math.atan2(best.pos.x - from.x, best.pos.z - from.z);
      fireBullet(from, ang, { dmg: 10 + 4 * P.skills.drone, range: 12, spread: 0 }, { dmg: M.dmg, crit: M.crit }, false); FX.muzzleFlash(from, V3(Math.sin(ang), 0, Math.cos(ang)), 0.6); sfx('smg', 0.12, 1.5);
      if (Math.random() < 0.5) spawnDebris('casing', 'brass', from, 1, { speed: 2, up: 2, life: 1.2, scale: 0.8 }); } });
  // blades
  if (bladeObjs.length) { const n = bladeObjs.length, R = 2.1, sp = 3 + P.skills.blades * 0.6; bladeObjs.forEach((b, i) => { const a = G.t * sp + i / n * 6.28; b.position.set(P.pos.x + Math.cos(a) * R, 0.8, P.pos.z + Math.sin(a) * R); b.rotation.y += dt * 25;
    near(b.position.x, b.position.z, 1.5, _near); for (const z of _near) { if (!z.alive) continue; if (Math.hypot(z.pos.x - b.position.x, z.pos.z - b.position.z) < z.d.r + 0.45) { z.bladeCd = (z.bladeCd || 0) - dt; if (z.bladeCd <= 0) { z.bladeCd = 0.3; damageZombie(z, (14 + 7 * P.skills.blades) * M.dmg, false, V3(z.pos.x - P.pos.x, 0, z.pos.z - P.pos.z).normalize(), 1.5); FX.sparks(b.position.clone(), null, 2); } } } }); }
  // molotov rain
  if (P.skills.molotov) { P.molT = (P.molT ?? 2) - dt; if (P.molT <= 0) { P.molT = Math.max(2.2, 6 - P.skills.molotov * 0.7); const live = zombies.filter(z => z.alive && z.pos.distanceTo(P.pos) < 12);
    for (let i = 0; i < Math.min(live.length, 1 + Math.floor(P.skills.molotov / 2)); i++) { const z = pick(live); lob('molotov', z.pos.clone(), 1.6 + P.skills.molotov * 0.25, (10 + 6 * P.skills.molotov) * M.dmg); } } }
  // tesla
  if (P.skills.tesla) { P.teslaT = (P.teslaT ?? 1) - dt; if (P.teslaT <= 0) { P.teslaT = Math.max(1.2, 3 - P.skills.tesla * 0.3); tesla((25 + 12 * P.skills.tesla) * M.dmg, 2 + P.skills.tesla * 2); } }
  // mines
  if (P.skills.mines) { P.mineT -= dt; if (P.mineT <= 0 && Math.hypot(P.vel.x, P.vel.z) > 1) { P.mineT = Math.max(1, 3.4 - P.skills.mines * 0.55); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x3a3a2a, emissive: 0xff2020, emissiveIntensity: 0.6 })); m.position.set(P.pos.x, 0.06, P.pos.z); world.add(m); mines.push({ pos: P.pos.clone(), m, t: 0, dmg: (40 + 20 * P.skills.mines) * M.dmg, R: 2.6 + P.skills.mines * 0.3 }); } }
  for (let i = mines.length - 1; i >= 0; i--) { const mn = mines[i]; mn.t += dt; mn.m.material.emissiveIntensity = 0.4 + (Math.sin(G.t * 10) > 0 ? 1 : 0); near(mn.pos.x, mn.pos.z, 1.5, _near); if (mn.t > 0.6 && _near.some(z => z.alive && z.pos.distanceTo(mn.pos) < 1.1) || (mn.t > 30 && !mn.perm)) { explode(mn.pos.x, mn.pos.z, mn.R, mn.dmg, {}); world.remove(mn.m); mines.splice(i, 1); } }
  // regen
  const reg = (P.skills.regen || 0) * 0.01 + (P.hero.id === 'mei' ? 0.015 : 0); if (reg && P.alive) { P.hp = Math.min(P.hpMax, P.hp + P.hpMax * reg * dt); }
  if (P.shieldT > 0) P.shieldT -= dt;
}
const lobs = [];
function lob(kind, to, R, dmg) { const from = P.pos.clone().setY(1.4); const m = new THREE.Group(); world.add(m); itemProto(kind === 'molotov' ? 'molotov' : 'frag').then(p => { if (p) { const c = p.clone(true); c.scale.multiplyScalar(1.8); m.add(c); } });
  const tele = teleRing(to.x, to.z, R, kind === 'molotov' ? 0xff8a20 : 0xffc83d); lobs.push({ kind, from, to, t: 0, dur: 0.75, m, R, dmg, tele }); }
function updateLobs(dt) { for (let i = lobs.length - 1; i >= 0; i--) { const l = lobs[i]; l.t += dt; const k = Math.min(1, l.t / l.dur); l.m.position.lerpVectors(l.from, l.to, k); l.m.position.y = lerp(l.from.y, 0.2, k) + Math.sin(k * Math.PI) * (l.h || 3.2); l.m.rotation.x += dt * 12;
  if (l.kind === 'shell' && !l.wh && k > 0.7) { l.wh = true; sfx('swing', 0.35, 0.5); } if (l.kind === 'shell' && Math.random() < 0.6) FX.emit({ pos: l.m.position.clone(), tex: 'smoke', additive: false, color: 0x6a6560, life: 0.5, size0: 0.15, size1: 0.5, floor: false });
  if (k >= 1) { world.remove(l.m); world.remove(l.tele); lobs.splice(i, 1); if (l.kind === 'shell') { for (let q = 0; q < 10; q++) FX.emit({ pos: l.to.clone().setY(0.3), tex: 'smoke', additive: false, color: 0x5a4a3a, vel: V3(rnd(-2, 2), rnd(3, 7), rnd(-2, 2)), life: rnd(0.6, 1.1), size0: 0.4, size1: 1.4, grav: 6, floor: false }); spawnDebris('scrap', 'grey', l.to.clone().setY(0.3), 3, { speed: 4, up: 7, life: 1.2, scale: 0.6 }); } if (l.kind === 'molotov') { hazard('fire', l.to.x, l.to.z, l.R, 4, l.dmg); sfx('fire', 0.5); boomFX(l.to.clone().setY(0.2), 1.2); } else explode(l.to.x, l.to.z, l.R, l.dmg, {}); } } }
const boltMat = new THREE.LineBasicMaterial({ color: 0x9adfff, transparent: true, blending: THREE.AdditiveBlending });
function tesla(dmg, jumps) {
  let cur = P.pos.clone(); const hit = new Set(); const pts = [cur.clone().setY(1.2)];
  for (let j = 0; j < jumps; j++) { near(cur.x, cur.z, 7, _near); let best = null, bd = 7; for (const z of _near) { if (!z.alive || hit.has(z)) continue; const d = z.pos.distanceTo(cur); if (d < bd) { bd = d; best = z; } } if (!best) break; hit.add(best); cur = best.pos.clone(); pts.push(cur.clone().setY(1.0)); damageZombie(best, dmg, false, null); best.slow = 0.5; }
  if (pts.length < 2) return; const zig = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let k = 0; k <= 4; k++) { const p = a.clone().lerp(b, k / 4); if (k > 0 && k < 4) p.add(V3(rnd(-.35, .35), rnd(-.3, .3), rnd(-.35, .35))); zig.push(p); } }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(zig), boltMat); world.add(line); tracers.push({ m: line, t: 0.12 }); sfx('defib', 0.25);
  pts.slice(1).forEach(p => FX.emit({ pos: p, tex: 'glow', color: 0x9adfff, life: 0.2, size0: 0.8, size1: 0.2 }));
}
// grenade + ultimates
function useNade() { if (!P || !P.alive || P.nadeCd > 0 || G.paused) return; P.nadeCd = 7; const t = P.target && P.target.pos ? P.target.pos.clone() : P.pos.clone().add(V3(Math.sin(P.yaw) * 6, 0, Math.cos(P.yaw) * 6)); lob('frag', t, 3.6, 120 * heroMul().dmg * (1 + G.stage * 0.7)); sfx('swing', 0.5); }
function useUlt() {
  if (!P || !P.alive || P.ult < 1 || G.paused) return; P.ult = 0; const M = heroMul(); const u = P.hero.ult; banner(P.hero.ultName.toUpperCase(), '', '#ffc83d'); sfx('roar', 0.4, 1.4);
  if (u === 'inferno') { for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; hazard('fire', P.pos.x + Math.cos(a) * 3.2, P.pos.z + Math.sin(a) * 3.2, 1.8, 6, 60 * M.dmg * (1 + G.stage)); } explode(P.pos.x, P.pos.z, 4.5, 150 * M.dmg * (1 + G.stage * 0.8), {}); }
  else if (u === 'medic') { P.hp = Math.min(P.hpMax, P.hp + P.hpMax * 0.6); dmgNum(P.pos, P.hpMax * 0.6, 'heal'); P.inv = 3; sfx('heal', 0.8); FX.emit({ pos: P.pos.clone().setY(0.5), tex: 'ring', life: 0.5, size0: 1, size1: 16, color: 0x7dff4a });
    near(P.pos.x, P.pos.z, 8, _near); for (const z of _near) if (z.alive && z.pos.distanceTo(P.pos) < 8) { damageZombie(z, 100 * M.dmg * (1 + G.stage * 0.8), false, V3(z.pos.x - P.pos.x, 0, z.pos.z - P.pos.z).normalize(), 6, { pure: true }); z.slow = 0.7; } }
  else if (u === 'turret') { spawnTurret(); }
  else if (u === 'storm') { let k = 0; const fire = () => { if (!P.alive) return; const g = GUNS[P.gunId]; for (let i = 0; i < 24; i++) fireBullet(P.pos.clone().setY(1.0), i / 24 * 6.283 + k * 0.13, { dmg: 30 * (1 + G.stage), range: 14, pierce: 2 }, M, true); sfx('ak', 0.5); shake(0.2); if (++k < 6) later(0.18, fire); }; fire(); }
}
// ============================================================
//  TOWER DEFENCE: build kits, placement, towers with HP + upgrades
// ============================================================
const BUILDS = {
  turret: { name: 'Sentry Gun', ic: '🔫', cost: 60, hp: 420, r: 0.75, range: 13, d: 'Fast machine gun, long range' },
  flamer: { name: 'Flame Tower', ic: '🔥', cost: 80, hp: 560, r: 0.7, range: 5.5, d: 'Burns crowds in a cone' },
  tesla:  { name: 'Tesla Coil', ic: '⚡', cost: 100, hp: 380, r: 0.6, range: 9, d: 'Chain lightning, slows' },
  mines:  { name: 'Mine Field', ic: '🧨', cost: 40, hp: 0, r: 1.6, range: 0, d: '5 proximity mines' },
  wall:   { name: 'Barricade', ic: '🧱', cost: 30, hp: 900, r: 1.7, range: 0, d: 'Blocks the path — zombies must smash it' },
};
const B_ORDER = Object.keys(BUILDS);
const towers = []; const turrets = towers; // (alias kept for tests)
const upCost = t => Math.round(BUILDS[t.type].cost * (0.6 + 0.6 * t.lvl));
const towerPow = t => (1 + (isBase() ? 0.6 : 0.8) * G.stage) * (1 + 0.05 * G.wave) * Math.pow(1.6, t.lvl - 1) * (1 + 0.08 * hqLv('atk')) * DIFFS[G.diff].dmg ** 0.5;
const hpBarGeo = new THREE.PlaneGeometry(1, 0.12).rotateX(-Math.PI / 2);
async function buildTurretModel(T, g) { // shared by the Sentry Gun tower and Bolt's ultimate
  const head = new THREE.Group(); head.position.y = 1.05; g.add(head); const gun = new THREE.Group(); head.add(gun); T.head = head; T.gun = gun; T.muzzle = V3(0, 0, -1.05);
  if (await optProp('wv_turret')) { const tp = await makeRigProp('wv_turret', 1.7, MODEL_FWD.wv_turret); if (tp) {
    const bones = {}; tp.obj.traverse(o => { if (o.isBone) bones[o.name] = o; });
    const yawB = Object.values(bones).find(b => /Spine_0$/.test(b.name)), bRoot = bones.bone_6, bTip = bones.bone_9;
    if (yawB && bRoot && bTip) { g.add(tp.obj); head.position.y = 0; tp.obj.updateMatrixWorld(true);
      const pv = yawB.getWorldPosition(V3()), tip = bTip.getWorldPosition(V3()), base = bRoot.getWorldPosition(V3());
      T.boneHead = yawB; yawB.userData.rest = yawB.quaternion.clone(); yawB.userData.axis = V3(0, 1, 0).applyQuaternion(yawB.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
      T.aim0 = Math.atan2(tip.x - pv.x, tip.z - pv.z); T.barrel = bRoot; T.tip = bTip; bRoot.userData.rest = bRoot.position.clone();
      T.barrelDir = bRoot.parent.worldToLocal(tip.clone()).sub(bRoot.position).normalize(); T.barrelLen = tip.distanceTo(base); return; }
    head.position.y = 0; gun.add(tp.obj); return; } }
  const legM = new THREE.MeshStandardMaterial({ color: 0x333, metalness: 0.7 }); for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1), legM); l.position.set(Math.cos(i * 2.1) * 0.3, 0.5, Math.sin(i * 2.1) * 0.3); l.rotation.set(Math.sin(i * 2.1) * 0.4, 0, -Math.cos(i * 2.1) * 0.4); g.add(l); }
  const p = await weaponProto('m60'); if (p) { const w = cloneWeapon(p); w.scale.multiplyScalar(1.5); gun.add(w); } gun.rotation.y = Math.PI;
}
async function buildFlamerModel(T, g) {
  const base = await makeProp('p_propane', 0.9); if (base) { base.obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.add(base.obj); }
  const head = new THREE.Group(); head.position.y = base ? base.sy + 0.05 : 1.0; g.add(head); T.head = head;
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d44, metalness: 0.8, roughness: 0.35 });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 16), metal); head.add(ring);
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.8, 12).rotateX(Math.PI / 2), metal); noz.position.set(0, 0.08, 0.45); head.add(noz);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.12, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xff5a10, emissiveIntensity: 0.6 })); tip.position.set(0, 0.08, 0.88); head.add(tip); T.tipM = tip;
  T.muzzleL = V3(0, 0.08, 0.95);
}
async function buildTeslaModel(T, g) {
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c3038, metalness: 0.85, roughness: 0.3 }), copper = new THREE.MeshStandardMaterial({ color: 0xc8743a, metalness: 0.9, roughness: 0.25 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.35, 8), metal); base.position.y = 0.18; base.castShadow = true; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.5, 10), metal); pole.position.y = 1.05; pole.castShadow = true; g.add(pole);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.3 - i * 0.025, 0.06, 8, 20).rotateX(Math.PI / 2), copper); t.position.y = 0.55 + i * 0.18; t.castShadow = true; g.add(t); }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12), new THREE.MeshStandardMaterial({ color: 0xbdf6ff, emissive: 0x3ad0ff, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.2 })); orb.position.y = 1.95; g.add(orb); T.orb = orb;
  const l = new THREE.PointLight(0x5ad8ff, 6, 6, 2); l.position.y = 1.95; g.add(l); T.light = l; T.muzzleL = V3(0, 1.95, 0);
}
async function buildWallModel(T, g) {
  const p = await makeProp('m_barricade', 3.4); if (p) { p.obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.add(p.obj); T.sx = p.sx; T.sz = p.sz; }
  else { const m = boxMesh(3.4, 1.1, 0.7, new THREE.MeshStandardMaterial({ map: TEX.crate })); m.position.y = 0.55; g.add(m); T.sx = 3.4; T.sz = 0.7; }
}
async function placeTower(type, x, z, o = {}) {
  const B = BUILDS[type]; const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  const T = { plot: o.plot, type, g, pos: V3(x, 0, z), lvl: 1, hp: B.hp, hpMax: B.hp, cd: 0, yaw: o.yaw ?? P.yaw, drop: o.drop === false ? 1 : 0, land: 1, recoil: 0, shots: 0, life: o.life, t: o.life || 0, temp: !!o.life, r: B.r };
  if (type === 'mines') { for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + rnd(-.2, .2), r = k ? 1.3 : 0; placeMine(x + Math.cos(a) * r, z + Math.sin(a) * r, 1); } world.remove(g); sfx('pickup', 0.6); return null; }
  if (T.drop < 1 && isBase() && type !== 'turret') { T.drop = 1; T.rise = 0; T.riseH = 3; g.position.y = -3; }
  else if (T.drop < 1) { g.position.y = 7; T.tele = teleRing(x, z, B.r + 0.4, 0xffc83d); }
  if (type === 'turret') await buildTurretModel(T, g); else if (type === 'flamer') await buildFlamerModel(T, g); else if (type === 'tesla') await buildTeslaModel(T, g); else if (type === 'wall') await buildWallModel(T, g);
  else if (type === 'spikes') spikeModel(T, g); else await buildEcoModel(T, g);
  if (type === 'barracks') T.units = [];
  if (type === 'wall') { const rot = !!o.yaw && Math.abs(Math.sin(o.yaw)) > 0.7; if (rot) g.rotation.y = Math.PI / 2; const sx = rot ? T.sz : T.sx, sz = rot ? T.sx : T.sz; T.col = addBox(x, z, sx * 0.95, Math.max(0.7, sz * 0.9), 1.2, false); T.col.soft = true; }
  else if (type === 'spikes') T.col = { x0: 1e9, x1: 1e9, z0: 1e9, z1: 1e9 };
  else T.col = addBox(x, z, B.r * 1.4, B.r * 1.4, 1.2, false);
  // HP bar (flat, faces the top-down camera)
  if (!T.temp && T.hpMax > 0) { const bg = new THREE.Mesh(hpBarGeo, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.7, depthTest: false })); const fg = new THREE.Mesh(hpBarGeo, new THREE.MeshBasicMaterial({ color: 0x5aff6a, depthTest: false }));
    bg.position.set(0, 2.4, 0.9); fg.position.set(0, 2.41, 0.9); bg.scale.x = 1.3; bg.renderOrder = fg.renderOrder = 10; g.add(bg, fg); T.bar = fg; T.barBg = bg;
    const lv = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83d, depthTest: false })); lv.position.set(-0.85, 2.42, 0.9); lv.renderOrder = 11; g.add(lv); T.lvDot = lv; }
  towers.push(T); FF.dirty = true; sfx('swing', 0.5, 0.6); return T;
}
function placeMine(x, z, lvl) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x3a3a2a, emissive: 0xff2020, emissiveIntensity: 0.6 })); m.position.set(x, 0.06, z); world.add(m);
  mines.push({ pos: V3(x, 0, z), m, t: 0, dmg: 90 * (1 + 0.8 * G.stage) * (1 + 0.05 * G.wave), R: 3, perm: true }); }
function damageTower(T, dmg) { if (T.hp <= 0 || T.temp || !T.hpMax) return; if (T.type === 'gate') { if (T.broken || !T.closed) return; } T.hp -= dmg; T.hitT = 0.2; if (Math.random() < 0.4) FX.sparks(T.pos.clone().setY(1), null, 3); if (T.hp <= 0) { if (T.type === 'gate') breakGate(T); else destroyTower(T); } }
function destroyTower(T) {
  if (T.collapse !== undefined) return; const ci = colliders.indexOf(T.col); if (ci >= 0) colliders.splice(ci, 1); FF.dirty = true; if (T.plot) T.plot.t = null;
  if (T.bar) { T.bar.visible = T.barBg.visible = T.lvDot.visible = false; }
  if (isBase() && !T.temp) { T.collapse = 0; boomFX(T.pos.clone().setY(0.6), 2); sfx('explosion', 0.5); toast(`💥 ${BUILDS[T.type].name} destroyed!`); collapses.push(T); return; } // sinks & crumbles
  const i = towers.indexOf(T); if (i < 0) return; towers.splice(i, 1);
  const bp = T.pos.clone().setY(0.6); boomFX(bp, 2.5); sfx('explosion', 0.5); spawnDebris(T.type === 'wall' ? 'plank' : 'scrap', T.type === 'wall' ? 'olive' : 'metal', bp, 10, { speed: 7, up: 9, smoke: true }); world.remove(T.g);
  if (!T.temp) toast(`💥 ${BUILDS[T.type].name} destroyed!`);
}
const collapses = [];
function updateCollapses(dt) { for (let i = collapses.length - 1; i >= 0; i--) { const T = collapses[i]; T.collapse += dt; const k = Math.min(1, T.collapse / 1.1);
  T.g.position.y = -k * k * 2.2; T.g.rotation.z = k * 0.35 * (T.pos.x > 0 ? 1 : -1); T.g.rotation.x = k * 0.15;
  if (Math.random() < 0.8) FX.emit({ pos: V3(T.pos.x + rnd(-1.3, 1.3), 0.2, T.pos.z + rnd(-1.3, 1.3)), tex: 'smoke', additive: false, color: 0x8a7a6a, vel: V3(rnd(-1.5, 1.5), rnd(0.5, 2), rnd(-1.5, 1.5)), life: 1.3, size0: 0.6, size1: 2.4, drag: 2, floor: false });
  if (Math.random() < dt * 6) spawnDebris(T.type === 'wall' ? 'plank' : 'scrap', T.type === 'wall' ? 'olive' : 'metal', T.pos.clone().setY(1), 2, { speed: 4, up: 5 });
  if (k >= 1) { world.remove(T.g); collapses.splice(i, 1); const j = towers.indexOf(T); if (j >= 0) towers.splice(j, 1); decal(scorchMat, T.pos.x, T.pos.z, 3); } } }
const _tq = new THREE.Quaternion();
function nearestZombie(pos, R) { near(pos.x, pos.z, R, _near); let best = null, bd = R; for (const z of _near) { if (!z.alive || z.rise > 0.2) continue; const d = Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z); if (d < bd) { bd = d; best = z; } } return best; }
function aimTower(t, best, dt, speed = 7) {
  const pos = t.g.position; const want = best ? Math.atan2(best.pos.x - pos.x, best.pos.z - pos.z) : t.yaw + dt * 0.8;
  let dyaw = want - t.yaw; while (dyaw > Math.PI) dyaw -= 6.283; while (dyaw < -Math.PI) dyaw += 6.283; t.yaw += clamp(dyaw, -dt * speed, dt * speed);
  if (t.boneHead) { const b = t.boneHead; b.quaternion.copy(b.userData.rest).multiply(_tq.setFromAxisAngle(b.userData.axis, t.yaw - t.aim0)); } else if (t.head) t.head.rotation.y = t.yaw;
  return Math.abs(dyaw) < 0.25;
}
function updateTowers(dt) { const M = heroMul(); if (FF.dirty) { FF.dirty = false; buildGrid(); FF.cx = -1; }
  for (let i = towers.length - 1; i >= 0; i--) { const t = towers[i]; const pos = t.g.position;
  if (t.drop < 1) { t.drop += dt * 2.6; pos.y = Math.max(0, 7 * (1 - t.drop * t.drop)); if (t.drop >= 1) { pos.y = 0; t.land = 0; if (t.tele) world.remove(t.tele); shake(0.3); sfx('door', 0.5);
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; FX.emit({ pos: V3(pos.x + Math.cos(a) * 0.5, 0.15, pos.z + Math.sin(a) * 0.5), tex: 'smoke', additive: false, color: 0xb0a898, vel: V3(Math.cos(a) * 3, 0.5, Math.sin(a) * 3), life: 0.8, size0: 0.4, size1: 1.4, drag: 3, floor: false }); } } continue; }
  if (t.rise !== undefined && t.rise < 1) { t.rise = Math.min(1, t.rise + dt / 1.3); const e = 1 - Math.pow(1 - t.rise, 3); pos.y = -t.riseH * (1 - e); t.g.rotation.z = Math.sin(t.rise * 30) * 0.02 * (1 - t.rise);
      if (Math.random() < 0.7) FX.emit({ pos: V3(pos.x + rnd(-1.4, 1.4), 0.15, pos.z + rnd(-1.4, 1.4)), tex: 'smoke', additive: false, color: 0xb0a090, vel: V3(rnd(-1, 1), rnd(0.6, 1.6), rnd(-1, 1)), life: 1, size0: 0.5, size1: 1.8, drag: 2, floor: false });
      if (Math.random() < dt * 8) { FX.sparks(V3(pos.x + rnd(-1, 1), rnd(0.3, 1.4), pos.z + rnd(-1, 1)), null, 3); sfx('hit', 0.12, 1.6); } if (t.rise >= 1) { t.land = 0; shake(0.15); sfx('door', 0.35); } continue; }
  if (t.collapse !== undefined) continue;
  if (t.land < 1) { t.land += dt * 3; const k = Math.sin(Math.min(1, t.land) * Math.PI); t.g.scale.set(1 + k * 0.12, 1 - k * 0.15, 1 + k * 0.12); if (t.land < 1) continue; t.g.scale.set(1, 1, 1); }
  if (t.bar) { const f = Math.max(0, t.hp / t.hpMax); t.bar.scale.x = 1.3 * f; t.bar.position.x = -0.65 * (1 - f); t.bar.material.color.setHSL(0.33 * f, 1, 0.5); t.lvDot.material.color.set(t.lvl === 1 ? 0xb0b0b0 : t.lvl === 2 ? 0x4aa8ff : 0xffa21c); }
  if (t.hitT > 0) { t.hitT -= dt; t.g.position.x = t.pos.x + Math.sin(G.t * 70) * 0.03; } else t.g.position.x = t.pos.x;
  if (t.hpMax && !t.temp && t.hp < t.hpMax * 0.5) { if (t.topY === undefined) t.topY = new THREE.Box3().setFromObject(t.g).max.y * 0.8; const top = t.topY, sev = t.hp < t.hpMax * 0.25 ? 2 : 1;
    if (Math.random() < dt * 6 * sev) FX.emit({ pos: V3(pos.x + rnd(-.5, .5), top, pos.z + rnd(-.5, .5)), tex: 'smoke', additive: false, color: 0x2e2b2a, vel: V3(rnd(-.3, .3), rnd(1.2, 2), rnd(-.3, .3)), life: 1.6, size0: 0.4, size1: 1.8, floor: false });
    if (sev > 1 && Math.random() < dt * 10) FX.flame(V3(pos.x + rnd(-.6, .6), top * 0.7, pos.z + rnd(-.6, .6)), 0.7, 1.5); if (sev > 1 && Math.random() < dt * 2) FX.sparks(V3(pos.x, top * 0.6, pos.z), null, 2); }
  if (t.type === 'gate') { if (t.bar) { const f = Math.max(0, t.hp / t.hpMax); t.bar.scale.x = 1.3 * f; t.bar.position.x = -0.65 * (1 - f); } continue; }
  const P2 = towerPow(t); t.cd -= dt;
  if (t.type === 'turret') {
    const best = nearestZombie(pos, BUILDS.turret.range * (1 + 0.1 * (t.lvl - 1))); const aligned = aimTower(t, best, dt);
    t.recoil = Math.max(0, t.recoil - dt * 14); if (t.gun) t.gun.position.z = -t.recoil * 0.1;
    if (t.barrel) t.barrel.position.copy(t.barrel.userData.rest).addScaledVector(t.barrelDir, -t.recoil * t.barrelLen * 0.18);
    if (best && aligned && t.cd <= 0) { t.cd = 0.075; t.recoil = 1; t.shots++; const a = t.yaw;
      const from = t.tip ? t.tip.getWorldPosition(V3()).add(V3(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12)) : pos.clone().add(V3(Math.sin(a) * 1.0, 1.15, Math.cos(a) * 1.0));
      fireBullet(from, a + rnd(-0.05, 0.05), { dmg: 14 * P2, range: 16, pierce: t.lvl - 1 }, M, false); FX.muzzleFlash(from, V3(Math.sin(a), 0, Math.cos(a)), 1.3); sfx('ak', 0.18);
      if (t.shots % 2 === 0) spawnDebris('casing', 'brass', pos.clone().setY(1.1), 1, { dir: V3(Math.cos(a), 0, -Math.sin(a)), speed: 3, up: 3, life: 1.4 }); }
  } else if (t.type === 'flamer') {
    const R = (isBase() ? 10.5 : BUILDS.flamer.range) * (1 + 0.1 * (t.lvl - 1)); const best = nearestZombie(pos, R); const aligned = aimTower(t, best, dt, 5);
    t.tipM.material.emissiveIntensity = 0.5 + Math.random() * 0.4;
    if (best && aligned) { const a = t.yaw, dir = V3(Math.sin(a), 0, Math.cos(a)); const from = t.muzzleL.clone().applyMatrix4(t.head.matrixWorld);
      for (let k = 0; k < 3; k++) FX.emit({ pos: from.clone(), tex: 'flame', vel: dir.clone().multiplyScalar(rnd(7, 10) * R / 6).add(V3(rnd(-1.2, 1.2), rnd(0, 1), rnd(-1.2, 1.2))), life: rnd(0.35, 0.55), size0: 0.25, size1: 1.3 * Math.max(1, R / 7), drag: 1.5, floor: false });
      if (t.cd <= 0) { t.cd = 0.2; near(pos.x, pos.z, R + 1, _near); for (const z of _near) { if (!z.alive) continue; const dx = z.pos.x - pos.x, dz = z.pos.z - pos.z, d = Math.hypot(dx, dz); if (d > R + z.d.r) continue; let da = Math.atan2(dx, dz) - a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; if (Math.abs(da) > 0.45) continue;
          damageZombie(z, 9 * P2, false, null, 0, { pure: true }); z.burn = Math.max(z.burn, 2.5); z.burnDps = Math.max(z.burnDps || 0, 10 * P2); } if (Math.random() < 0.3) sfx('fire', 0.15); } }
  } else if (t.type === 'tesla') {
    t.orb.material.emissiveIntensity = 1.2 + Math.sin(G.t * 8) * 0.4 + (t.cd > 0.6 ? 2 : 0); t.light.intensity = 4 + Math.sin(G.t * 8) * 2 + (t.cd > 0.6 ? 20 : 0);
    if (Math.random() < dt * 6) { const p0 = t.muzzleL.clone().add(pos); const zig = [p0]; for (let k = 1; k < 4; k++) zig.push(p0.clone().add(V3(rnd(-.4, .4), -k * 0.3, rnd(-.4, .4)))); const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(zig), boltMat); world.add(ln); tracers.push({ m: ln, t: 0.06 }); }
    if (t.cd <= 0) { const R = (isBase() ? 15 : BUILDS.tesla.range) * (1 + 0.1 * (t.lvl - 1)); const first = nearestZombie(pos, R); if (first) { t.cd = 0.9; teslaFrom(t.muzzleL.clone().add(pos), first, 30 * P2, 3 + t.lvl * 2); } }
  } else if (t.type === 'wall') { /* passive: blocks the path */ }
  if (t.temp) { t.t -= dt; if (t.t < 3) { if (Math.random() < dt * 18) FX.emit({ pos: pos.clone().setY(1.3), tex: 'smoke', additive: false, color: 0x2e2b2a, vel: V3(rnd(-.3, .3), 1.6, rnd(-.3, .3)), life: 1.1, size0: 0.25, size1: 1.1, floor: false }); if (Math.random() < dt * 4) FX.sparks(pos.clone().setY(1.0), null, 3); t.g.position.x += Math.sin(G.t * 60) * 0.004 * (3 - t.t); }
    if (t.t <= 0) { explode(pos.x, pos.z, 3.5, 120 * M.dmg * (1 + G.stage), {}); destroyTower(t); } }
  } }
function teslaFrom(p0, first, dmg, jumps) {
  let cur = first.pos.clone(); const hit = new Set([first]); const pts = [p0, cur.clone().setY(1.0)]; damageZombie(first, dmg, false, null); first.slow = 0.55;
  for (let j = 1; j < jumps; j++) { near(cur.x, cur.z, 6, _near); let best = null, bd = 6; for (const z of _near) { if (!z.alive || hit.has(z)) continue; const d = z.pos.distanceTo(cur); if (d < bd) { bd = d; best = z; } } if (!best) break; hit.add(best); cur = best.pos.clone(); pts.push(cur.clone().setY(1.0)); damageZombie(best, dmg * 0.85, false, null); best.slow = 0.55; }
  const zig = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let k = 0; k <= 5; k++) { const p = a.clone().lerp(b, k / 5); if (k > 0 && k < 5) p.add(V3(rnd(-.35, .35), rnd(-.3, .3), rnd(-.35, .35))); zig.push(p); } }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(zig), boltMat); world.add(line); tracers.push({ m: line, t: 0.14 }); sfx('defib', 0.3);
  pts.slice(1).forEach(p => FX.emit({ pos: p, tex: 'glow', color: 0x9adfff, life: 0.25, size0: 0.9, size1: 0.2 }));
}
async function spawnTurret() { // Bolt's ultimate: a temporary sentry that self-destructs
  const x = P.pos.x + Math.sin(P.yaw) * 1.5, z = P.pos.z + Math.cos(P.yaw) * 1.5; const v = V3(x, 0, z); pushOut(v, 0.6); return placeTower('turret', v.x, v.z, { life: 14 });
}
// ---------- build UI: kits, buying with run coins, placement ghost ----------
function canAfford(type) { return (P.kits[type] || 0) > 0 || P.coins >= BUILDS[type].cost; }
function openBuildBar() {
  if (!P || !P.alive || G.placing) return; const bar = $('buildBar');
  if (!bar.classList.contains('hide')) { bar.classList.add('hide'); return; }
  const list = isBase() ? TRAPS : B_ORDER;
  bar.innerHTML = list.map(k => { const B = BUILDS[k], kit = P.kits[k] || 0, ok = canAfford(k);
    return `<div class="bcard ${ok ? '' : 'off'}" data-b="${k}"><div class="bic">${B.ic}</div><b>${B.name}</b><span>${kit ? `<em>FREE ×${kit}</em>` : `💰 ${B.cost}`}</span><small>${B.d}</small></div>`; }).join('') + `<div class="bcard x" data-b="x">✖</div>`;
  bar.classList.remove('hide'); sfx('ui', 0.5);
  bar.querySelectorAll('.bcard').forEach(e => e.onclick = ev => { ev.stopPropagation(); const k = e.dataset.b; bar.classList.add('hide'); if (k !== 'x' && canAfford(k)) startPlacing(k); else if (k !== 'x') toast('Not enough coins — kill zombies to earn more 💰'); });
}
const ghostMats = { ok: new THREE.MeshBasicMaterial({ color: 0x5aff6a, transparent: true, opacity: 0.35, depthWrite: false }), bad: new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.35, depthWrite: false }) };
function startPlacing(type) {
  const B = BUILDS[type]; G.placing = { type, ok: false, yaw: P.yaw }; const g = new THREE.Group();
  const foot = type === 'wall' ? new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.1, 0.8), ghostMats.ok) : new THREE.Mesh(new THREE.CylinderGeometry(B.r, B.r, type === 'mines' ? 0.1 : 1.6, 20), ghostMats.ok);
  foot.position.y = type === 'wall' ? 0.55 : type === 'mines' ? 0.05 : 0.8; g.add(foot); G.placing.foot = foot;
  if (B.range) { const rr = new THREE.Mesh(new THREE.RingGeometry(B.range - 0.12, B.range, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })); rr.position.y = 0.05; g.add(rr); }
  world.add(g); G.placing.g = g; const d = 3.2; moveGhost(P.pos.x + Math.sin(P.yaw) * d, P.pos.z + Math.cos(P.yaw) * d);
  if (type === 'wall') { G.placing.yaw = Math.abs(Math.sin(P.yaw)) > 0.7 ? 0 : Math.PI / 2; g.rotation.y = G.placing.yaw === 0 ? Math.PI / 2 : 0; G.placing.yaw = g.rotation.y ? Math.PI / 2 : 0; }
  $('placeBar').classList.remove('hide'); $('hint').classList.add('hide'); $('rotBtn').classList.toggle('hide', type !== 'wall');
  stickEnd({}); input.x = input.z = 0;
}
function moveGhost(x, z) {
  const pl = G.placing; if (!pl) return; const r = BUILDS[pl.type].r; x = clamp(x, -MAP.w / 2 + r, MAP.w / 2 - r); z = clamp(z, -MAP.h / 2 + r, MAP.h / 2 - r);
  const dx = x - P.pos.x, dz = z - P.pos.z, dd = Math.hypot(dx, dz), maxD = 9; if (dd > maxD) { x = P.pos.x + dx / dd * maxD; z = P.pos.z + dz / dd * maxD; }
  pl.g.position.set(x, 0, z); pl.x = x; pl.z = z;
  const hr = pl.type === 'wall' ? 0.5 : r * 0.7; let ok = true;
  for (const c of colliders) { if (towers.some(t => t.col === c) || barrels.some(b => b.col === c && b.alive)) { /* overlap check below */ }
    if (x + hr > c.x0 && x - hr < c.x1 && z + hr > c.z0 && z - hr < c.z1) { ok = false; break; } }
  if (ok && pl.type !== 'mines' && Math.hypot(x - P.pos.x, z - P.pos.z) < r + 0.5) ok = false;
  if (ok && isBase() && (insideBase(x, z) || Math.hypot(x - BASE.x0, z - BASE.z0) < 1 || (Math.abs(x) < BASE.gateW / 2 + 1 && Math.abs(z - BASE.z0) < 2.5))) ok = false; // traps go outside, not in the gateway
  pl.ok = ok; pl.foot.material = ok ? ghostMats.ok : ghostMats.bad;
}
const _ray = new THREE.Raycaster(), _plane = new THREE.Plane(V3(0, 1, 0), 0), _hit = V3(), _ndc = new THREE.Vector2();
function screenToGround(cx, cy) { _ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); _ray.setFromCamera(_ndc, camera); return _ray.ray.intersectPlane(_plane, _hit) ? _hit : null; }
function confirmPlace() {
  const pl = G.placing; if (!pl) return; if (!pl.ok) { toast('Can\'t build there'); sfx('dry', 0.5); return; }
  if ((P.kits[pl.type] || 0) > 0) P.kits[pl.type]--; else { if (P.coins < BUILDS[pl.type].cost) { cancelPlace(); return; } P.coins -= BUILDS[pl.type].cost; }
  placeTower(pl.type, pl.x, pl.z, { yaw: pl.yaw }); cancelPlace(); updateBuildBadge();
}
function cancelPlace() { if (G.placing) world.remove(G.placing.g); G.placing = null; $('placeBar').classList.add('hide'); }
function updateBuildBadge() { const n = Object.values(P.kits).reduce((a, b) => a + b, 0); $('buildN').textContent = n ? n : ''; $('buildN').style.display = n ? 'block' : 'none'; }
// contextual upgrade: stand next to one of your towers
let nearT = null;
function updateUpgradePrompt() {
  nearT = null; if (P && P.alive && !G.placing) { let bd = 2.6; if (GATE && insideBase(P.pos.x, P.pos.z) && Math.hypot(P.pos.x - GATE.pos.x, P.pos.z - GATE.pos.z) < 4.2) { nearT = GATE; bd = -1; } for (const t of towers) { if (t.temp || t.drop < 1 || t.type === 'gate' || t.collapse !== undefined) continue; const d = Math.hypot(t.pos.x - P.pos.x, t.pos.z - P.pos.z) - t.r; if (d < bd) { bd = d; nearT = t; } } }
  const b = $('upBtn'); if (nearT && nearT.type === 'gate' && nearT.broken) { const c = Math.round(upCost(nearT) * 0.6); b.classList.remove('hide'); b.innerHTML = `🔧 REPAIR GATE<br><small>💰 ${c}</small>`; b.classList.toggle('off', P.coins < c); return; }
  if (!nearT || nearT.lvl >= maxLvl() || (isBase() && curPlot)) { b.classList.add('hide'); return; } const c = upCost(nearT); b.classList.remove('hide');
  b.innerHTML = `⬆ ${BUILDS[nearT.type].name} Lv${nearT.lvl + 1}<br><small>💰 ${c}${nearT.type === 'gate' ? ' · +50% durability' : ''}${nearT.hp < nearT.hpMax ? ' · repairs' : ''}${income(nearT) ? ' · +' + (income({ type: nearT.type, lvl: nearT.lvl + 1 }) - income(nearT)) + ' gold/day' : ''}${nearT.type === 'barracks' && soldierCount({ lvl: nearT.lvl + 1 }) > soldierCount(nearT) ? ' · +1 soldier' : ''}</small>`; b.classList.toggle('off', P.coins < c);
}
function upgradeNear() { const t = nearT; if (t && t.type === 'gate' && t.broken) { const c = Math.round(upCost(t) * 0.6); if (P.coins < c) { toast('Need 💰' + c); return; } P.coins -= c; repairGate(t); return; }
  if (!t || t.lvl >= maxLvl()) return; const c = upCost(t); if (P.coins < c) { toast('Need 💰' + c); return; } P.coins -= c; t.lvl++; t.hpMax *= 1.4; t.hp = t.hpMax;
  if (t.type === 'gate') { for (const o of t.doors) o.d.children[0].material = o.d.children[0].material; t.hpMax *= 1.5 / 1.4; t.hp = t.hpMax; for (const o of t.doors) for (const ch of o.d.children) if (ch.material && ch.material.color && !ch.material.map) ch.material = ch.material.clone(), ch.material.color.multiplyScalar(0.85); } else
  t.g.scale.setScalar(1 + (t.lvl - 1) * 0.06); t.land = 0; t.topY = undefined; FX.emit({ pos: t.pos.clone().setY(1), tex: 'ring', life: 0.4, size0: 0.5, size1: 4, color: 0xffc83d }); for (let k = 0; k < 16; k++) FX.emit({ pos: t.pos.clone().add(V3(rnd(-1, 1), rnd(0.2, 2), rnd(-1, 1))), tex: 'spark', color: 0xffd23a, vel: V3(0, rnd(1.5, 3.5), 0), life: rnd(0.6, 1.1), size0: 0.14, size1: 0.02, floor: false }); sfx('ding', 0.7); toast(`${BUILDS[t.type].name} upgraded to Lv${t.lvl}!`); }

// ============================================================
//  BASE DEFENSE MODE (Duck Survival style): build by day, defend by night
// ============================================================
const NIGHTS = 9;
// extra building types used by the base (towers/walls reuse the TD system above)
Object.assign(BUILDS, {
  goldmine: { name: 'Gold Mine', ic: '⛏️', cost: 80, hp: 450, r: 1.3, range: 0, d: '+gold every morning', eco: true },
  camp:     { name: 'Survivor Camp', ic: '⛺', cost: 60, hp: 400, r: 1.3, range: 4, d: '+gold every morning, heals nearby', eco: true },
  barracks: { name: 'Barracks', ic: '🪖', cost: 140, hp: 650, r: 1.3, range: 0, d: 'Trains 3 soldiers who fight with you' },
  mortar:   { name: 'Mortar Tower', ic: '💣', cost: 180, hp: 520, r: 0.9, range: 18, d: 'Long-range splash shells' },
  spikes:   { name: 'Spike Trap', ic: '🗡️', cost: 50, hp: 320, r: 1.6, range: 0, d: 'Shreds & slows zombies crossing — wears out, upgrade to restore' },
});
const PLOT_OPTS = { def: ['turret', 'tesla', 'flamer', 'mortar', 'barracks'], eco: ['goldmine', 'camp', 'barracks'] };
const TRAPS = ['spikes', 'mines', 'wall']; // placed freely OUTSIDE the walls
const BASE = { x0: -19.4, x1: 19.4, z0: 22, z1: 51.4, gateW: 5.2 }; // fortified compound (zombies come from -z)
const insideBase = (x, z) => x > BASE.x0 && x < BASE.x1 && z > BASE.z0 && z < BASE.z1;
let GATE = null;
BUILDS.gate = { name: 'Main Gate', ic: '🚪', cost: 110, hp: 1500, r: 2.8, range: 0, d: 'The only way in. Upgrade for durability.' };
const plots = [], units = []; let HQ = null;
// The mortar's rig only moves its crank, so the mesh is split by geometry: deck (static), head (yaw on the turntable),
// tube (pitch on its trunnion). Model space: barrel points +Z, breech ~(0,.30,-.20), muzzle ~(0,.69,.28).
const MORTAR = { headY: 0.215, headR: 0.33, breech: [0, 0.30, -0.20], muzzle: [0, 0.69, 0.28], trunnion: [0, 0.40, -0.02], tubeR: 0.11 };
MORTAR.rest = Math.atan2(MORTAR.muzzle[1] - MORTAR.breech[1], MORTAR.muzzle[2] - MORTAR.breech[2]);
let mortarSplit = null;
async function getMortarSplit() {
  if (mortarSplit) return mortarSplit; const g = await loadGLB('wv_mortar'); if (!g) return null;
  g.scene.updateMatrixWorld(true); let src = null; g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return null; if (src.isSkinnedMesh) src.skeleton.update();
  const geo = src.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, idx = geo.index, M = src.matrixWorld, NM = new THREE.Matrix3().getNormalMatrix(M);
  const B = MORTAR.breech, Mz = MORTAR.muzzle, ax = V3(Mz[0] - B[0], Mz[1] - B[1], Mz[2] - B[2]); const L = ax.length(); ax.normalize();
  const bk = [0, 1, 2].map(() => ({ p: [], n: [], u: [] })), tri = [0, 0, 0], wp = [V3(), V3(), V3()], nn = V3(), rel = V3();
  const origins = [[0, 0, 0], [0, MORTAR.headY, 0], MORTAR.trunnion]; const tc = (idx ? idx.count : pos.count) / 3;
  for (let t = 0; t < tc; t++) {
    for (let k = 0; k < 3; k++) { tri[k] = idx ? idx.getX(t * 3 + k) : t * 3 + k; bindPos(src, pos, tri[k], wp[k]); }
    const cx = (wp[0].x + wp[1].x + wp[2].x) / 3, cy = (wp[0].y + wp[1].y + wp[2].y) / 3, cz = (wp[0].z + wp[1].z + wp[2].z) / 3;
    let b = 0; if (cy > MORTAR.headY && Math.hypot(cx, cz) < MORTAR.headR) { b = 1; rel.set(cx - B[0], cy - B[1], cz - B[2]); const tt = rel.dot(ax); if (tt > -0.04 && tt < L + 0.04 && rel.addScaledVector(ax, -tt).length() < MORTAR.tubeR) b = 2; }
    const o = origins[b], Bk = bk[b];
    for (let k = 0; k < 3; k++) { Bk.p.push(wp[k].x - o[0], wp[k].y - o[1], wp[k].z - o[2]); if (nor) { nn.fromBufferAttribute(nor, tri[k]).applyMatrix3(NM).normalize(); Bk.n.push(nn.x, nn.y, nn.z); } if (uv) Bk.u.push(uv.getX(tri[k]), uv.getY(tri[k])); }
  }
  const mk = Bk => { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(Bk.p, 3)); if (Bk.n.length) gg.setAttribute('normal', new THREE.Float32BufferAttribute(Bk.n, 3)); else gg.computeVertexNormals(); if (Bk.u.length) gg.setAttribute('uv', new THREE.Float32BufferAttribute(Bk.u, 2)); return gg; };
  mortarSplit = { base: mk(bk[0]), head: mk(bk[1]), tube: mk(bk[2]), mat: src.material }; return mortarSplit;
}
const isBase = () => G.mode === 'base';
const maxLvl = () => isBase() ? 5 : 3;
const income = t => t.type === 'goldmine' ? 30 + 25 * (t.lvl - 1) : t.type === 'camp' ? 20 + 15 * (t.lvl - 1) : 0;

async function buildOutpost() {
  const st = STAGES[G.stage]; MAP = { w: 40, h: 104 }; // one long road: horde spawns at the far end, your walled HQ blocks the other end
  const theme = st.id;
  scene.background = new THREE.Color(0x1a1a24); scene.fog = new THREE.Fog(0x1a1a24, 36, 70);
  sun.userData.off = V3(-12, 26, 10);
  const gtex = TEX.dirtImg || TEX.yardImg; groundPlane(gtex, MAP.w + 30, MAP.h + 30, [8, 11], theme === 'lab' ? 0x8a92a0 : theme === 'street' ? 0x8a8090 : theme === 'zoo' ? 0x8fa878 : 0xa89888);
  const H = MAP.h / 2, W = MAP.w / 2;
  // the road's edges: a solid line of stacked containers on both sides — no side entrances
  for (let z = -H + 3; z <= BASE.z0 - 2; z += 6.1) { container(-W + 1.3, z, true, 2); container(W - 1.3, z, true, 2); }
  // far end: wrecked barricade where the horde pours out
  for (const x of [-15, -8, 8, 15]) { barrel(x, -H + 1.5); barrel(x + 1.1, -H + 1.8); }
  { const sign = boxMesh(6, 1.4, 0.2, new THREE.MeshStandardMaterial({ map: ctex(256, 64, (c, w, h) => { c.fillStyle = '#7a1a14'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd9a0'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('☣ QUARANTINE ZONE', w / 2, 44); }), roughness: 0.8 })); sign.position.set(0, 2.6, -H + 2); sign.rotation.y = Math.PI; world.add(sign);
    for (const sx of [-3.2, 3.2]) { const post = boxMesh(0.2, 3.3, 0.2, new THREE.MeshStandardMaterial({ color: 0x333333 })); post.position.set(sx, 1.65, -H + 2); world.add(post); } }
  // ---- the field (outside): obstacles that split the horde into lanes, themed per stage ----
  for (const [x, z, r, s] of [[-11, -38, 1, 1], [10, -30, 1, 2], [-2, -20, 1, 1], [11, -10, 1, 1], [-11, -2, 1, 1]]) container(x, z, !!r, s);
  for (const [x, z] of [[-7, -44], [5, -36], [-14, -26], [6, -18], [-4, -9], [14, 4], [-15, 10]]) { barrel(x, z); if (Math.random() < 0.6) barrel(x + 1, z + 0.3); }
  for (const [x, z] of [[2, -47], [-6, -29], [8, -4]]) crate(x, z, rnd(1.1, 1.4));
  if (theme === 'street') { for (const [x, z, r] of [[-8, -14, 0.3], [9, -23, 1.4], [-14, -33, 1.6]]) { const L = 4.2, Wd = 1.9; const g = new THREE.Group(); const body = boxMesh(Wd, 0.8, L, new THREE.MeshStandardMaterial({ map: TEX.car(pick(['#c83a3a', '#2f63c8', '#e0e0e0', '#e6b22e'])), roughness: 0.35, metalness: 0.6 })); body.position.y = 0.55; const cab = boxMesh(Wd * 0.88, 0.6, L * 0.5, new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.8, roughness: 0.2 })); cab.position.set(0, 1.2, -0.2); g.add(body, cab);
      const rr = Math.round(r / (Math.PI / 2)) * Math.PI / 2; g.rotation.y = rr; g.position.set(x, 0, z); world.add(g); const ax = Math.abs(Math.sin(rr)) > 0.5; addBox(x, z, ax ? L : Wd, ax ? Wd : L, 1.5); ANIMATED.push({ k: 'fire', pos: V3(x, 1.6, z) }); light(0xff7a20, 16, 9, x, 2.5, z); }
    const bus = await makeProp('s3_shuttle_bus', 9, 0); if (bus) { bus.obj.position.set(3, 0, -42); world.add(bus.obj); addBox(3, -42, bus.sx, bus.sz, bus.sy); ANIMATED.push({ k: 'fire', pos: V3(3, bus.sy, -42) }); light(0xff7a20, 26, 14, 3, 4, -42); } }
  if (theme === 'lab') { for (const [x, z] of [[-10, -16], [12, -26], [-2, -36]]) { const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 18), new THREE.MeshStandardMaterial({ color: 0x40ff70, emissive: 0x23c040, emissiveIntensity: 1.2, transparent: true, opacity: 0.75, roughness: 0.1 })); tank.position.set(x, 1.2, z); world.add(tank); addBox(x, z, 1.7, 1.7, 2.4); ANIMATED.push({ m: tank, k: 'pulse', ph: Math.random() * 6 }); light(0x40ff70, 12, 9, x, 2.6, z); } }
  // ---- the compound: concrete + sandbag walls, one gate ----
  const conc = new THREE.MeshStandardMaterial({ map: TEX.wall, color: 0xb8b4aa, roughness: 0.9 }), cap = new THREE.MeshStandardMaterial({ map: TEX.wallTop, roughness: 0.8 }), sbM = new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 }), steel = new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.8, roughness: 0.35 });
  const neon = theme === 'street' ? pick([0xff2bd6, 0x2bf0ff]) : theme === 'lab' ? 0x3ab0ff : null;
  const fortWall = (x0, z0, x1, z1) => { const along = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, T = 0.9, Hh = 2.0;
    const tex = (TEX.concImg || TEX.wall).clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true; tex.repeat.set(len / 2.2, 1); const m = new THREE.MeshStandardMaterial({ map: tex, color: 0xd8d4cc, roughness: 0.9 });
    const w = boxMesh(along ? len : T, Hh, along ? T : len, [m, m, cap, cap, m, m]); w.position.set(cx, Hh / 2, cz); world.add(w);
    const c = addBox(cx, cz, along ? len : T, along ? T : len, Hh, false); c.baseWall = true;
    for (let k = 0.6; k < len; k += 0.75) { const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.38, 4, 8).rotateZ(Math.PI / 2), sbM); if (!along) sb.rotation.y = Math.PI / 2; sb.position.set(along ? x0 + Math.sign(x1 - x0) * k : cx, Hh + 0.2, along ? cz : z0 + Math.sign(z1 - z0) * k); sb.castShadow = true; world.add(sb); }
    for (let k = 0; k <= len; k += 4) { const post = boxMesh(0.3, Hh + 0.7, 0.3, steel); post.position.set(along ? x0 + Math.sign(x1 - x0) * k : cx, (Hh + 0.7) / 2, along ? cz : z0 + Math.sign(z1 - z0) * k); world.add(post); }
    if (neon) { const strip = glowBox(along ? len : 0.06, 0.08, along ? 0.06 : len, neon, cx + (along ? 0 : (cx < 0 ? 0.47 : -0.47)), 1.6, cz + (along ? -0.47 : 0)); ANIMATED.push({ m: strip, k: 'neon', ph: Math.random() * 9 }); } };
  const gx = BASE.gateW / 2;
  fortWall(BASE.x0, BASE.z0, -gx, BASE.z0); fortWall(gx, BASE.z0, BASE.x1, BASE.z0);
  fortWall(BASE.x0, BASE.z0, BASE.x0, BASE.z1 + 0.5); fortWall(BASE.x1, BASE.z0, BASE.x1, BASE.z1 + 0.5); fortWall(BASE.x0, BASE.z1, BASE.x1, BASE.z1);
  // corner watchtowers
  for (const [x, z] of [[BASE.x0, BASE.z0], [BASE.x1, BASE.z0]]) { const tw = boxMesh(1.6, 3.4, 1.6, conc); tw.position.set(x, 1.7, z); world.add(tw); const roof = boxMesh(2, 0.2, 2, steel); roof.position.set(x, 3.5, z); world.add(roof); const sl = light(0xfff2c0, 0, 18, x, 3.2, z - 1); G.spot = G.spot || []; G.spot.push(sl); }
  // the gate
  await makeGate(0, BASE.z0);
  // base floor: sandy pad + lamp posts
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(BASE.x1 - BASE.x0, BASE.z1 - BASE.z0), new THREE.MeshStandardMaterial({ map: TEX.sidewalk, color: 0x9a8f80, roughness: 0.95 })); pad.material.map = TEX.sidewalk.clone(); pad.material.map.needsUpdate = true; pad.material.map.repeat.set(12, 11); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.012, (BASE.z0 + BASE.z1) / 2); pad.receiveShadow = true; world.add(pad);
  G.lamps = [];
  for (const [x, z] of [[-17, 28], [17, 28], [-17, 48], [17, 48], [-5, 36], [5, 36]]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4, 8), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7 })); pole.position.set(x, 2, z); pole.castShadow = true; world.add(pole);
    const bulb = glowBox(0.5, 0.18, 0.5, 0xffc070, x, 4, z); const l = light(0xffb860, 0, 16, x, 3.8, z); G.lamps.push({ l, bulb }); addBox(x, z, 0.3, 0.3, 4); }
  // HQ
  HQ = { pos: V3(0, 0, 45), hp: 0, hpMax: 0, r: 3 };
  HQ.hpMax = HQ.hp = 5000 * (1 + 0.5 * G.stage) * (1 + 0.1 * hqLv('hp')) * DIFFS[G.diff].dmg ** 0.5;
  const hg = new THREE.Group(); hg.position.copy(HQ.pos); world.add(hg); HQ.g = hg;
  if (await optProp('wv_hq')) { const p = await makeProp('wv_hq', 6.6); if (p) { p.obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); hg.add(p.obj); } }
  if (!hg.children.length) { // procedural command bunker
    const conc = new THREE.MeshStandardMaterial({ color: 0x8b8a84, roughness: 0.9 }), metal = new THREE.MeshStandardMaterial({ color: 0x4a5a3a, metalness: 0.5, roughness: 0.6 });
    const b = boxMesh(5.6, 2.4, 4.2, [conc, conc, new THREE.MeshStandardMaterial({ map: TEX.roof }), conc, conc, conc]); b.position.y = 1.2; hg.add(b);
    const top = boxMesh(3, 1.2, 2.4, metal); top.position.set(-0.8, 3, 0); hg.add(top);
    const door = boxMesh(1.4, 1.7, 0.1, new THREE.MeshStandardMaterial({ color: 0x2a2f26, metalness: 0.7 })); door.position.set(0, 0.85, -2.12); hg.add(door);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.2, 6), metal); ant.position.set(1.8, 4, 1); hg.add(ant);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.5), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, side: THREE.DoubleSide, metalness: 0.4 })); dish.rotation.x = -0.9; dish.position.set(-1.6, 3.9, 0.4); hg.add(dish);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshStandardMaterial({ color: 0x5aff6a, side: THREE.DoubleSide })); flag.position.set(2.4, 4.9, 1); hg.add(flag); ANIMATED.push({ k: 'flag', m: flag });
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4), metal); fp.position.set(1.8, 4.3, 1); hg.add(fp);
    const sb = new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 }); for (let i = -4; i <= 4; i++) for (const zz of [-3, 3]) { if (zz === -3 && Math.abs(i) < 1) continue; const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8).rotateZ(Math.PI / 2), sb); s.position.set(i * 0.75, 0.3, zz * 0.95); s.castShadow = true; hg.add(s); }
  }
  HQ.col = addBox(HQ.pos.x, HQ.pos.z, 5.8, 4.4, 3); HQ.col.hq = true;
  const hring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5aff6a, transparent: true, opacity: 0.35, depthWrite: false })); hring.position.set(HQ.pos.x, 0.03, HQ.pos.z); world.add(hring);
  // build plots (glowing circles like Duck Survival)
  const P0 = (x, z, kind) => plots.push({ x, z, kind, t: null });
  for (const [x, z] of [[-15.5, 26], [-10, 26], [-5.6, 26.6], [5.6, 26.6], [10, 26], [15.5, 26], [-13.5, 32], [-7, 32], [7, 32], [13.5, 32]]) P0(x, z, 'def'); // flank the gate = kill zone
  for (const [x, z] of [[-15, 38.5], [-8.5, 38.5], [8.5, 38.5], [15, 38.5], [-14.5, 46], [-8.5, 47], [8.5, 47], [14.5, 46]]) P0(x, z, 'eco');
  const plotTex = ctex(128, 128, (c, w, h) => { c.strokeStyle = '#fff'; c.lineWidth = 6; c.setLineDash([14, 10]); c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); c.setLineDash([]); c.font = 'bold 54px sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', 64, 66); });
  for (const p of plots) { const col = p.kind === 'wall' ? 0xffc83d : p.kind === 'eco' ? 0x5ad8ff : 0x5aff6a;
    const m = new THREE.Mesh(flatGeo, new THREE.MeshBasicMaterial({ map: plotTex, color: col, transparent: true, opacity: 0.8, depthWrite: false })); m.scale.setScalar(p.kind === 'wall' ? 3 : 2.6); m.position.set(p.x, 0.04, p.z); world.add(m); p.ring = m; }
}
// Tripo gate: the auto-rig didn't separate the leaves, so split the mesh by triangle into frame + left/right door leaves
let GATE_SPLIT = null;
async function gateSplit() {
  if (GATE_SPLIT) return GATE_SPLIT; if (!(await optProp('wv_gate'))) return null; const g = await loadGLB('wv_gate'); if (!g) return null;
  let src = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return null;
  const geo = src.geometry.index ? src.geometry.toNonIndexed() : src.geometry; const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const m = src.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(m), v = V3(), cx0 = (g.box.min.x + g.box.max.x) / 2, N = pos.count;
  const Pa = new Float32Array(N * 3), Na = new Float32Array(N * 3), Ua = uv ? new Float32Array(N * 2) : null;
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); Pa[i * 3] = v.x - cx0; Pa[i * 3 + 1] = v.y - g.box.min.y; Pa[i * 3 + 2] = v.z;
    if (nor) { v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); Na[i * 3] = v.x; Na[i * 3 + 1] = v.y; Na[i * 3 + 2] = v.z; } if (Ua) { Ua[i * 2] = uv.getX(i); Ua[i * 2 + 1] = uv.getY(i); } }
  const W = g.box.max.x - g.box.min.x, sc = 1 / W; // normalise to width 1
  const parts = [[], [], []];
  for (let t = 0; t < N; t += 3) { const cx = (Pa[t * 3] + Pa[t * 3 + 3] + Pa[t * 3 + 6]) / 3 * sc, cy = (Pa[t * 3 + 1] + Pa[t * 3 + 4] + Pa[t * 3 + 7]) / 3 * sc, cz = (Pa[t * 3 + 2] + Pa[t * 3 + 5] + Pa[t * 3 + 8]) / 3 * sc;
    const door = Math.abs(cx) < 0.272 && cy < 0.505 && cy > 0.012 && cz < 0.07 && cz > -0.09; parts[door ? (cx < 0 ? 1 : 2) : 0].push(t); }
  const build = list => { const gg = new THREE.BufferGeometry(), n = list.length * 3, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), u = Ua ? new Float32Array(n * 2) : null; let k = 0;
    for (const t of list) for (let j = 0; j < 3; j++, k++) { for (let c = 0; c < 3; c++) { p[k * 3 + c] = Pa[(t + j) * 3 + c] * sc; nn[k * 3 + c] = Na[(t + j) * 3 + c]; } if (u) { u[k * 2] = Ua[(t + j) * 2]; u[k * 2 + 1] = Ua[(t + j) * 2 + 1]; } }
    gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); gg.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); if (u) gg.setAttribute('uv', new THREE.BufferAttribute(u, 2)); gg.computeBoundingSphere(); return gg; };
  return GATE_SPLIT = { frame: build(parts[0]), left: build(parts[1]), right: build(parts[2]), mat: src.material, h: (g.box.max.y - g.box.min.y) * sc };
}
async function makeGate(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g); const W = BASE.gateW;
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.85, roughness: 0.35 });
  const stripeTex = ctex(128, 64, (c, w, h) => { c.fillStyle = '#3d434b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc83d'; for (let i = -64; i < 160; i += 32) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + 16, h); c.lineTo(i + 48, 0); c.lineTo(i + 32, 0); c.fill(); } c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); });
  const doorM = new THREE.MeshStandardMaterial({ color: 0x5a6168, metalness: 0.8, roughness: 0.4 }), stripeM = new THREE.MeshStandardMaterial({ map: stripeTex, metalness: 0.6, roughness: 0.5 });
  const GS = await gateSplit(), doors = []; let topY = 3.35;
  if (GS) { // the real Tripo gate: frame stays, two leaves slide sideways behind the posts
    const S = 8.6, gm = new THREE.Group(); gm.scale.setScalar(S); gm.rotation.y = Math.PI; g.add(gm); // front (sandbags, rails) faces the horde
    const fr = new THREE.Mesh(GS.frame, GS.mat); fr.castShadow = true; fr.receiveShadow = true; gm.add(fr);
    for (const [geo, sx] of [[GS.left, -1], [GS.right, 1]]) { const d = new THREE.Group(), mm = new THREE.Mesh(geo, GS.mat); mm.castShadow = true; d.add(mm); gm.add(d); doors.push({ d, sx, base: 0, slide: 0.262, shake: 0.004 }); }
    topY = GS.h * S - 0.6;
  } else {
  for (const sx of [-1, 1]) { const post = boxMesh(0.8, 3.0, 1.1, steel); post.position.set(sx * (W / 2 + 0.25), 1.5, 0); g.add(post); }
  const beam = boxMesh(W + 1.3, 0.45, 1.0, steel); beam.position.y = 3.0; g.add(beam);
  for (const sx of [-1, 1]) { const d = new THREE.Group(); const plate = boxMesh(W / 2, 2.2, 0.35, [doorM, doorM, doorM, doorM, stripeM, stripeM]); plate.position.y = 1.15; d.add(plate);
    for (let k = -1; k <= 1; k += 2) { const rib = boxMesh(W / 2 - 0.2, 0.12, 0.45, steel); rib.position.y = 1.15 + k * 0.6; d.add(rib); } d.position.x = sx * W / 4; g.add(d); doors.push({ d, sx, base: sx * W / 4, slide: W / 2 - 0.15, shake: 0.06 }); } }
  const lampM = new THREE.MeshBasicMaterial({ color: 0xff3020 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lampM); lamp.position.set(0, topY, -0.55); lamp.visible = !GS; g.add(lamp); const ll = new THREE.PointLight(0xff3020, 8, 7, 2); ll.position.set(0, topY, -1.4); g.add(ll);
  const T = { type: 'gate', g, pos: V3(x, 0, z), lvl: 1, hp: 0, hpMax: 0, cd: 0, yaw: 0, drop: 1, land: 1, recoil: 0, shots: 0, r: 2.8, doors, lamp, ll, open: 0, broken: false };
  T.hpMax = T.hp = BUILDS.gate.hp * (1 + 1.0 * G.stage) * (1 + 0.1 * hqLv('hp'));
  T.colBox = { x0: x - W / 2, x1: x + W / 2, z0: z - 0.45, z1: z + 0.45, h: 2.2, solid: false, soft: true, gate: true }; T.col = T.colBox; colliders.push(T.colBox); T.closed = true;
  const bg = new THREE.Mesh(hpBarGeo, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.7, depthTest: false })); const fg = new THREE.Mesh(hpBarGeo, new THREE.MeshBasicMaterial({ color: 0x5aff6a, depthTest: false }));
  bg.position.set(0, topY + 0.8, 0.2); fg.position.set(0, topY + 0.81, 0.2); bg.scale.x = 1.3; bg.renderOrder = fg.renderOrder = 10; g.add(bg, fg); T.bar = fg; T.barBg = bg; const lv = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83d, depthTest: false })); lv.position.set(-0.85, topY + 0.82, 0.2); lv.renderOrder = 11; g.add(lv); T.lvDot = lv;
  towers.push(T); GATE = T; return T;
}
function setGateClosed(T, closed) { if (T.closed === closed) return; T.closed = closed; const i = colliders.indexOf(T.colBox); if (closed && i < 0) colliders.push(T.colBox); if (!closed && i >= 0) colliders.splice(i, 1); FF.dirty = true; sfx('door', 0.4, closed ? 0.8 : 1.1); }
function breakGate(T) { if (T.broken) return; T.broken = true; T.hp = 0; setGateClosed(T, false); boomFX(T.pos.clone().setY(1), 3); shake(0.7); sfx('explosion', 0.8);
  for (const o of T.doors) { o.d.visible = false; } spawnDebris('scrap', 'metal', T.pos.clone().setY(1.2), 14, { speed: 7, up: 8, smoke: true }); banner('⚠ THE GATE HAS FALLEN!', 'Zombies are pouring in — defend the HQ!', '#ff4a3a'); sfx('alarm', 0.7); }
function repairGate(T) { T.broken = false; T.hp = T.hpMax; for (const o of T.doors) o.d.visible = true; setGateClosed(T, true); FX.emit({ pos: T.pos.clone().setY(1.2), tex: 'ring', life: 0.4, size0: 1, size1: 6, color: 0x5aff6a }); sfx('ding', 0.7); toast('🔧 Gate repaired!'); }
function updateGate(dt) {
  const T = GATE; if (!T) return;
  // opens for you (and only you), closes behind you — zombies near it can slip through while it's open
  let near = P.alive && Math.hypot(P.pos.x - T.pos.x, P.pos.z - T.pos.z) < 3.6 && !T.broken;
  // at night the gate stays LOCKED while zombies are pressing on it — they have to break it down
  if (near && G.phase === 'night' && zombies.some(z => z.alive && z.pos.z < T.pos.z + 0.3 && Math.hypot(z.pos.x - T.pos.x, z.pos.z - T.pos.z) < 7)) { near = false; if (!T.lockMsg || G.t - T.lockMsg > 6) { T.lockMsg = G.t; toast('🔒 Gate locked — zombies outside!'); } }
  T.open = clamp(T.open + (near ? dt * 2.2 : -dt * 2.2), 0, 1);
  if (!T.broken) setGateClosed(T, T.open < 0.35);
  for (const o of T.doors) o.d.position.x = o.base + o.sx * T.open * o.slide;
  const red = T.broken || T.open < 0.05; T.lamp.material.color.set(red ? 0xff3020 : 0x40ff60); T.ll.color.set(red ? 0xff3020 : 0x40ff60); T.ll.intensity = 6 + Math.sin(G.t * (red ? 6 : 2)) * 3;
  if (T.hitT > 0) { for (const o of T.doors) o.d.position.z = Math.sin(G.t * 60) * o.shake; } else for (const o of T.doors) o.d.position.z = 0;
}
function plotAt(x, z) { let best = null, bd = 1.6; for (const p of plots) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; }

// ---------- soldiers recruited by barracks ----------
const SOLDIER_MODELS = ['bolt', 'jax', 'mei', 'rosa'];
async function spawnSoldier(bk) {
  const useOwn = await optProp('wv_soldier'); const id = useOwn ? 'wv_soldier' : pick(SOLDIER_MODELS); const g = await loadGLB(id); if (!g || G.state !== 'play') return;
  const c = makeChar(g, useOwn ? 1.5 : 1.45); c.sh.scale.setScalar(1.1); world.add(c.root);
  const k = bk.units.length, n = soldierCount(bk); const fx = clamp(bk.pos.x * 0.9, -21, 21) + (k - (n - 1) / 2) * 1.8; const fxx = Math.abs(fx) < BASE.gateW / 2 + 0.8 ? Math.sign(fx || 1) * (BASE.gateW / 2 + 0.9) : fx; const post = V3(fxx + rnd(-0.2, 0.2), 0, BASE.z0 + 1.6 + (k % 2) * 1.1); // rally behind the front wall, clear of the gateway
  const hpMax = 160 * (1 + 0.35 * (bk.lvl - 1)) * (1 + 0.8 * G.stage) * (1 + 0.1 * hqLv('hp'));
  const u = { c, pos: V3(bk.pos.x, 0, bk.pos.z + 0.8), post, yaw: Math.PI, hp: hpMax, hpMax, alive: true, cd: rnd(0, 0.3), ph: 0, shotT: -9, bk, vel: V3(), r: 0.4, mag: 24, reloadT: 0, kneel: 0, nadeT: rnd(6, 12), throwT: 0, look: 0 };
  u.gunPivot = new THREE.Group(); u.gunPivot.rotation.order = 'YXZ'; c.holder.add(u.gunPivot);
  const proto = await weaponProto(bk.lvl >= 4 ? 'scar' : 'm16'); if (proto) { const w = cloneWeapon(proto); w.scale.multiplyScalar(1.25); u.gunPivot.add(w); u.gun = w; }
  const ring = new THREE.Mesh(flatGeo, new THREE.MeshBasicMaterial({ map: TEX.ring, transparent: true, color: 0x5ad8ff, opacity: 0.5, depthWrite: false })); ring.scale.setScalar(1.1); ring.position.y = 0.03; c.root.add(ring);
  units.push(u); bk.units.push(u); FX.smokePuff(u.pos.clone(), 0.6);
}
const soldierCount = bk => 3 + Math.floor((bk.lvl - 1) / 2);
const AX_X = V3(1, 0, 0);
function kneelPose(p, k) { if (k < 0.01) return; const a = (b, v) => (p[b] || (p[b] = [])).push([AX_X, v * k]);
  a('LeftUpLeg', -1.35); a('LeftLeg', 1.45); a('LeftFoot', -0.1); a('RightUpLeg', 0.15); a('RightLeg', 1.75); a('RightFoot', -0.5); a('Spine', 0.12); }
function updateUnits(dt) {
  const M = heroMul();
  for (let i = units.length - 1; i >= 0; i--) { const u = units[i]; const c = u.c;
    if (!u.alive) { u.deadT += dt; c.holder.rotation.x = -Math.min(1.45, u.deadT * 5); if (u.deadT > 2.5) { world.remove(c.root); units.splice(i, 1); } continue; }
    const tgt = nearestZombie(u.pos, 12.5); let moving = false, engaged = false;
    const dpost = Math.hypot(u.post.x - u.pos.x, u.post.z - u.pos.z);
    if (u.reloadT > 0) { u.reloadT -= dt; if (u.reloadT <= 0) { u.mag = 24; sfx('pump', 0.15); } }
    if (u.throwT > 0) { u.throwT -= dt; if (u.throwT < 0.35 && !u.thrown) { u.thrown = true; const to = u.nadeTo; lobFrom(u.pos.clone().setY(1.6), to, 3.2, 60 * (1 + 0.45 * (u.bk.lvl - 1)) * (1 + 0.8 * G.stage), 0.8, 3); sfx('swing', 0.3); } }
    if (tgt && dpost < 6 && segBlocked(u.pos.x, u.pos.z, tgt.pos.x, tgt.pos.z) >= 1) {
      engaged = true; const want = Math.atan2(tgt.pos.x - u.pos.x, tgt.pos.z - u.pos.z); u.yaw = lerpAngle(u.yaw, want, Math.min(1, dt * 9)); u.cd -= dt; u.nadeT -= dt;
      if (u.nadeT <= 0 && u.throwT <= 0 && u.bk.lvl >= 2) { near(tgt.pos.x, tgt.pos.z, 3, _near); if (_near.filter(z => z.alive).length >= 4) { u.nadeT = rnd(9, 14); u.throwT = 0.7; u.thrown = false; u.nadeTo = tgt.pos.clone(); } }
      if (u.throwT <= 0 && u.reloadT <= 0 && u.cd <= 0 && Math.abs(lerpAngle(u.yaw, want, 1) - u.yaw) < 0.25 && u.kneel > 0.6) { u.cd = 0.15 * rnd(0.85, 1.15); u.shotT = G.t; u.mag--;
        const pow = (1 + 0.45 * (u.bk.lvl - 1)) * (1 + 0.8 * G.stage) * (1 + 0.04 * G.wave) * (1 + 0.08 * hqLv('atk'));
        u.gunPivot.updateWorldMatrix(true, true); const from = u.gun && u.gun.userData.muzzle ? u.gun.userData.muzzle.clone().applyMatrix4(u.gun.matrixWorld) : u.pos.clone().setY(1);
        fireBullet(from, want + rnd(-0.045, 0.045), { dmg: 8 * pow, range: 14 }, { dmg: 1, crit: 0.05 }, false); FX.muzzleFlash(from, V3(Math.sin(want), 0, Math.cos(want)), 0.8); if (Math.random() < 0.4) sfx('rifle', 0.12);
        if (Math.random() < 0.5) spawnDebris('casing', 'brass', from.clone().add(V3(Math.cos(want) * 0.15, 0, -Math.sin(want) * 0.15)), 1, { dir: V3(Math.cos(want), 0, -Math.sin(want)), speed: 2.5, up: 2.5, life: 1.1, scale: 0.8 });
        if (u.mag <= 0) { u.reloadT = 1.8; sfx('reload', 0.2); } }
    } else { u.look += dt; if (dpost > 0.4) { const dx = u.post.x - u.pos.x, dz = u.post.z - u.pos.z; u.vel.set(dx / dpost * 3.8, 0, dz / dpost * 3.8);
        if ((u.blockT || 0) > 0) { const sd = u.side || 1; u.vel.set(u.vel.x * 0.4 - u.vel.z * sd, 0, u.vel.z * 0.4 + u.vel.x * sd); u.blockT -= dt; } // sidestep around buildings
        const bx = u.pos.x, bz = u.pos.z; u.pos.addScaledVector(u.vel, dt); pushOut(u.pos, u.r); if (Math.hypot(u.pos.x - bx, u.pos.z - bz) < 3.8 * dt * 0.35 && !(u.blockT > 0)) { u.blockT = 0.9; u.side = Math.random() < 0.5 ? -1 : 1; } u.yaw = lerpAngle(u.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8)); moving = true; }
      else u.yaw = lerpAngle(u.yaw, Math.PI + Math.sin(u.look * 0.5 + i) * 0.6, dt * 1.5); }
    u.kneel += ((engaged && !moving ? 1 : 0) - u.kneel) * Math.min(1, dt * 7);
    pushOut(u.pos, u.r);
    // camp heal aura
    for (const t of towers) if (t.type === 'camp' && t.pos.distanceTo(u.pos) < 4.5) u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.03 * dt);
    const sp = moving ? 3.8 : 0; u.ph += dt * (2.5 + sp * 1.7);
    const pose = survivorPose({ ph: u.ph, amp: Math.min(1, sp / 4) * (1 - u.kneel), t: G.t + i, aim: u.reloadT > 0 ? 0.35 : 0, recoil: Math.max(0, 1 - (G.t - u.shotT) * 10), shove: 0, reload: u.reloadT > 0 ? 0.5 + Math.sin(G.t * 10) * 0.5 : 0, melee: u.throwT > 0 ? 1 - u.throwT / 0.7 : 0, incap: false, pinned: false });
    kneelPose(pose, u.kneel); if (u.hitT > 0) { (pose.Spine || (pose.Spine = [])).push([AX_X, -0.35 * u.hitT / 0.15]); }
    c.rig.apply(pose); c.holder.rotation.y = u.yaw; c.holder.position.y = -0.22 * u.kneel; c.root.position.set(u.pos.x, 0, u.pos.z);
    u.gunPivot.visible = u.throwT <= 0;
    const hand = c.rig.hand; if (hand) { hand.updateWorldMatrix(true, false); _lp.setFromMatrixPosition(hand.matrixWorld); c.holder.worldToLocal(_lp); u.gunPivot.position.copy(_lp); u.gunPivot.rotation.set(0, Math.PI, 0); }
    if (u.hitT > 0) u.hitT -= dt;
  }
  // barracks keep their squad topped up (one soldier every 12s at night, instantly at dawn)
  for (const t of towers) { if (t.type !== 'barracks' || t.drop < 1) continue; t.units = t.units.filter(u => u.alive); const need = soldierCount(t) - t.units.length - (t.pending || 0);
    if (need > 0) { t.reT = (t.reT ?? 1) - dt; if (t.reT <= 0 || G.phase === 'day') { t.reT = 12; t.pending = (t.pending || 0) + 1; spawnSoldier(t).finally(() => t.pending--); } } }
}
function hurtUnit(u, dmg) { if (!u.alive) return; u.hp -= dmg; u.hitT = 0.15; FX.gooSplat(u.pos.clone().setY(1), 0xb02020, 2); if (u.hp <= 0) { u.alive = false; u.deadT = 0; sfx('hurt', 0.3, 1.3); u.gunPivot.visible = false; spawnDebris('scrap', 'metal', u.pos.clone().setY(0.9), 1, { speed: 2, up: 3, life: 3 }); } }

// ---------- zombie targeting in base mode ----------
const _bt = { x: 0, z: 0, kind: 'p', u: null };
function baseTarget(z) {
  let best = null, bd = insideBase(P.pos.x, P.pos.z) ? 7.5 : 11;
  const zin = insideBase(z.pos.x, z.pos.z), reach = q => insideBase(q.x, q.z) === zin;
  if (P.alive && reach(P.pos)) { const d = Math.hypot(P.pos.x - z.pos.x, P.pos.z - z.pos.z); if (d < bd) { bd = d; best = P; } }
  for (const u of units) { if (!u.alive || !reach(u.pos)) continue; const d = Math.hypot(u.pos.x - z.pos.x, u.pos.z - z.pos.z); if (d < bd) { bd = d; best = u; } }
  if (best && (bd < 2.5 || segBlocked(z.pos.x, z.pos.z, best.pos.x, best.pos.z) >= 1)) { _bt.x = best.pos.x; _bt.z = best.pos.z; _bt.kind = best === P ? 'p' : 'u'; _bt.u = best; return _bt; }
  const c = HQ.col; _bt.x = clamp(z.pos.x, c.x0, c.x1); _bt.z = clamp(z.pos.z, c.z0, c.z1); _bt.kind = 'hq'; _bt.u = null; return _bt;
}
function hitBaseTarget(z, T, dmg) { if (T.kind === 'p') hurtPlayer(dmg, z); else if (T.kind === 'u') hurtUnit(T.u, dmg); else damageHQ(dmg * (z.d.boss ? 1 : 0.5)); }
function damageHQ(dmg) {
  if (!HQ || HQ.hp <= 0) return; HQ.hp -= dmg; HQ.hitT = 0.2; if (Math.random() < 0.3) FX.sparks(HQ.pos.clone().setY(1.5), null, 4);
  if (!G.hqWarn || G.t - G.hqWarn > 8) { G.hqWarn = G.t; toast('⚠ The base is under attack!'); sfx('alarm', 0.4); }
  if (HQ.hp <= 0) { HQ.hp = 0; for (let i = 0; i < 5; i++) later(i * 0.25, () => boomFX(HQ.pos.clone().add(V3(rnd(-2.5, 2.5), 0.5, rnd(-2, 2))), 3)); shake(1.2); sfx('explosion', 1); banner('BASE DESTROYED', '', '#ff4a4a'); later(2, () => endRun(false)); }
}

// ---------- day / night cycle ----------
function startDay(first) {
  G.phase = 'day'; G.dayN = (G.dayN || 0) + 1; setTension(0);
  // morning income: coins fly from each economy building to the hero
  let total = 0; if (!first) { for (const t of towers) { const g = income(t); if (g) { total += g; const n = Math.min(10, Math.ceil(g / 10)); for (let k = 0; k < n; k++) dropCoin(t.pos.x + rnd(-1, 1), t.pos.z + rnd(-1, 1), g / n); } }
    const base = 40 + 10 * G.wave; total += base; for (let k = 0; k < 4; k++) dropCoin(HQ.pos.x + rnd(-2, 2), HQ.pos.z - 3, base / 4); G.magnetAll = 4;
    HQ.hp = Math.min(HQ.hpMax, HQ.hp + HQ.hpMax * 0.15); for (const t of towers) if (!t.temp && t.hpMax && !t.broken) t.hp = Math.min(t.hpMax, t.hp + t.hpMax * 0.25); }
  if (GATE && !GATE.broken) GATE.hp = GATE.hpMax; // engineers patch the dents overnight
  const nn = G.wave + 1, cnt = Math.round(24 + nn * 9 + nn * nn * 2.4 + G.stage * (20 + nn * 4)), st = STAGES[G.stage]; const spec = [...new Set(st.pool.filter(p => (p[2] || 1) <= nn).map(p => ZDEF[p[0]].thrower ? '🧱 throwers' : ZDEF[p[0]].animal ? '🐾 mutant animals' : ZDEF[p[0]].ranged ? '🤮 spitters' : ZDEF[p[0]].leap ? '🐾 leapers' : ZDEF[p[0]].burst ? '💥 bloaters' : ZDEF[p[0]].armor ? '🛡 armored' : null).filter(Boolean))];
  later(3.2, () => { if (G.phase === 'day') toast(`🔭 Night ${nn}: ~${cnt} zombies${spec.length ? ' · ' + spec.join(' · ') : ''}${nn === 3 || nn === 6 ? ' · 👹 MINI BOSS' : nn === NIGHTS ? ' · ☠ BOSS' : ''}`); });
  if (first) G.intro = 4.5; // fly down the road from the horde's end to your HQ
  banner(first ? '☀ DAY 1 — BUILD YOUR BASE' : `☀ DAY ${G.dayN}`, first ? 'The horde marches down this road to your HQ. Build inside the walls — the gate opens for you.' : `+${Math.round(total)} gold · base repaired 15%`, '#ffd23a');
  $('nightBtn').classList.remove('hide'); $('nightBtn').innerHTML = (G.wave + 1 >= NIGHTS ? '☠ START FINAL NIGHT' : `🌙 START NIGHT ${G.wave + 1}`);
}
function startNight() {
  if (G.phase !== 'day') return; G.phase = 'night'; $('nightBtn').classList.add('hide'); $('baseCards').classList.add('hide'); G.waveDone = false; startWave(G.wave + 1);
}
function updateDayNight(dt) {
  const want = G.phase === 'day' ? 1 : 0; G.dayK = G.dayK === undefined ? want : G.dayK + (want - G.dayK) * Math.min(1, dt * 1.5); const k = G.dayK;
  hemi.intensity = lerp(0.28, 1.05, k); hemi.color.setRGB(lerp(0.55, 1, k), lerp(0.62, 0.93, k), lerp(1, 0.82, k)); hemi.groundColor.setRGB(lerp(0.08, 0.3, k), lerp(0.08, 0.22, k), lerp(0.14, 0.15, k));
  sun.intensity = lerp(0.35, 2.1, k); renderer.toneMappingExposure = lerp(0.85, 0.95, k); sun.color.setRGB(lerp(0.6, 1, k), lerp(0.7, 0.82, k), lerp(1, 0.6, k));
  scene.background.setRGB(lerp(0.05, 0.25, k), lerp(0.05, 0.2, k), lerp(0.1, 0.16, k)); scene.fog.color.copy(scene.background);
  for (const sl of G.spot || []) sl.intensity = (1 - k) * 60;
  for (const L of G.lamps || []) { L.l.intensity = (1 - k) * 28; L.bulb.material.emissiveIntensity = 0.3 + (1 - k) * 2.5; }
  for (const p of plots) if (p.ring) { p.ring.visible = !p.t; p.ring.material.opacity = (0.45 + 0.4 * Math.sin(G.t * 3 + p.x)) * (0.5 + 0.5 * k); }
}

// ---------- Base Construction cards (stand on a glowing circle) ----------
let curPlot = null, cardsFor = null;
function updatePlots() {
  if (!P || !P.alive) { curPlot = null; } else { const p = plotAt(P.pos.x, P.pos.z); curPlot = p && !p.t ? p : null; }
  const el = $('baseCards');
  if (!curPlot) { if (cardsFor) { el.classList.add('hide'); cardsFor = null; } return; }
  if (cardsFor === curPlot) { el.querySelectorAll('.bc').forEach(c => c.classList.toggle('off', P.coins < BUILDS[c.dataset.b].cost)); return; }
  cardsFor = curPlot; const opts = PLOT_OPTS[curPlot.kind];
  el.innerHTML = `<div class="bch">🏗️ Base Construction</div><div class="bcs">${opts.map(k => { const B = BUILDS[k]; return `<div class="bc ${P.coins < B.cost ? 'off' : ''}" data-b="${k}"><div class="bci">${B.ic}</div><b>${B.name}</b><small>${B.d}</small><span>💰 ${B.cost}</span></div>`; }).join('')}</div>`;
  el.classList.remove('hide', 'armed'); sfx('ui', 0.4); const shownAt = performance.now(); setTimeout(() => el.classList.add('armed'), 450);
  // a real tap only (press + release on the same card), and not in the first moment after the cards pop up
  el.querySelectorAll('.bc').forEach(c => { c.addEventListener('touchstart', e => e.stopPropagation(), { passive: true }); c.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); if (performance.now() - shownAt < 450) return; buildOnPlot(c.dataset.b); }); });
}
async function buildOnPlot(type) {
  const p = curPlot; if (!p || p.t) return; const B = BUILDS[type]; if (P.coins < B.cost) { toast(`Need 💰${B.cost} — kill zombies & build Gold Mines`); sfx('dry', 0.5); return; }
  P.coins -= B.cost; p.t = 'pending'; $('baseCards').classList.add('hide'); cardsFor = null;
  // step the hero off the plot so the building has room
  const dz = p.z > HQ.pos.z - 12 ? -1 : 1; P.pos.z = p.z + dz * (B.r + 1.2);
  const t = await placeTower(type, p.x, p.z, { yaw: 0, plot: p }); p.t = t || 'mines';
  if (t && type === 'barracks') { t.units = []; }
  sfx('pickup_gun', 0.6); toast(`${B.ic} ${B.name} built!`);
}
async function buildEcoModel(T, g) {
  const id = T.type === 'goldmine' ? 'wv_goldmine' : T.type === 'camp' ? 'wv_camp' : T.type === 'barracks' ? 'wv_barracks' : 'wv_mortar';
  if (T.type !== 'mortar' && await optProp(id)) { const p = await makeProp(id, T.type === 'camp' ? 3.4 : 2.9); if (p) { p.obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(p.obj); T.model = p.obj; if (T.type === 'camp') T.fire = V3(0.05, 0.3, 0.15); if (T.type === 'goldmine') T.sparkle = V3(-0.5, 0.6, 0.6); } }
  if (T.type === 'mortar' && (await optProp('wv_mortar')) && (await getMortarSplit())) { // real model, articulated
    const S = mortarSplit, sc = 2.0; const root = new THREE.Group(); root.scale.setScalar(sc); g.add(root);
    const base = new THREE.Mesh(S.base, S.mat); base.castShadow = base.receiveShadow = true; root.add(base);
    const head = new THREE.Group(); head.position.set(0, MORTAR.headY, 0); root.add(head); const hm = new THREE.Mesh(S.head, S.mat); hm.castShadow = true; head.add(hm);
    const tr = MORTAR.trunnion; const tubeP = new THREE.Group(); tubeP.position.set(tr[0], tr[1] - MORTAR.headY, tr[2]); head.add(tubeP); const tm = new THREE.Mesh(S.tube, S.mat); tm.castShadow = true; tubeP.add(tm);
    T.head = head; T.tube = tubeP; T.tubeMesh = tm; T.real = true; T.elev = MORTAR.rest; T.root = root;
    const mz = MORTAR.muzzle; T.muzzleTube = V3(mz[0] - tr[0], mz[1] - tr[1], mz[2] - tr[2]); T.tubeAxis = V3(0, Math.sin(MORTAR.rest), Math.cos(MORTAR.rest)); return; }
  if (T.type === 'mortar') { const head = new THREE.Group(); g.add(head); T.head = head; T.muzzleL = V3(0, 1.4, 0.4);
    if (!T.model) { const sb = new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 }); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8).rotateZ(Math.PI / 2), sb); s.position.set(Math.cos(a) * 0.85, 0.25, Math.sin(a) * 0.85); s.rotation.y = -a; s.castShadow = true; g.add(s); }
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.3, 14), new THREE.MeshStandardMaterial({ color: 0x4a5a3a, metalness: 0.6, roughness: 0.4 })); tube.rotation.x = 0.75; tube.position.set(0, 0.85, 0.15); tube.castShadow = true; head.add(tube);
      const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.25, 12), new THREE.MeshStandardMaterial({ color: 0x333, metalness: 0.7 })); bp.position.y = 0.3; head.add(bp); T.tube = tube; } return; }
  if (T.model) return;
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.9 }), canvas = new THREE.MeshStandardMaterial({ color: T.type === 'barracks' ? 0x5b6b34 : 0xb8a27a, roughness: 0.95, side: THREE.DoubleSide });
  if (T.type === 'goldmine') {
    for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.16), wood); l.position.set(x * 0.7, 1.2, z * 0.7); l.castShadow = true; g.add(l); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.16), wood); beam.position.y = 2.4; g.add(beam);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 18), new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.8 })); wheel.position.set(0, 2.55, 0); g.add(wheel); T.wheel = wheel;
    const cart = boxMesh(0.9, 0.5, 0.6, new THREE.MeshStandardMaterial({ color: 0x5a5f66, metalness: 0.7 })); cart.position.set(1.4, 0.45, 0.6); g.add(cart);
    const goldM = new THREE.MeshStandardMaterial({ color: 0xffc83d, emissive: 0x7a4a00, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.25 }); for (let i = 0; i < 9; i++) { const n = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.12, 0.2)), goldM); n.position.set(1.4 + rnd(-.3, .3), 0.75 + rnd(0, .12), 0.6 + rnd(-.2, .2)); g.add(n); }
    for (let i = 0; i < 6; i++) { const n = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.18, 0.3)), goldM); n.position.set(-1.2 + rnd(-.3, .3), 0.15, 0.8 + rnd(-.3, .3)); g.add(n); }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0806 })); hole.position.y = 0.03; g.add(hole);
  } else { // tent (camp: 2 tents + fire ring, barracks: big tent + sandbags + flag)
    const tent = (x, z, s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.2 * s, 1.4 * s, 4, 1, true), canvas); m.rotation.y = Math.PI / 4; m.scale.z = 1.4; m.position.set(x, 0.7 * s, z); m.castShadow = true; g.add(m); };
    if (T.type === 'camp') { tent(-0.8, -0.3, 0.9); tent(0.9, 0.2, 0.8); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 6, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x777777 })); ring.position.set(0, 0.08, 1.1); g.add(ring); T.fire = V3(0, 0.25, 1.1); }
    else { tent(0, 0, 1.25); const sb = new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 }); for (let i = -3; i <= 3; i++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8).rotateZ(Math.PI / 2), sb); s.position.set(i * 0.6, 0.25, -1.5); s.castShadow = true; g.add(s); }
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6), new THREE.MeshStandardMaterial({ color: 0x444 })); fp.position.set(1.4, 1.3, 1); g.add(fp); const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x5aff6a, side: THREE.DoubleSide })); fl.position.set(1.85, 2.3, 1); g.add(fl); ANIMATED.push({ k: 'flag', m: fl }); }
  }
}
function updateBaseTowers(dt) {
  for (const t of towers) { if (t.drop < 1) continue;
    if (t.type === 'goldmine' && t.wheel) t.wheel.rotation.z += dt * (G.phase === 'day' ? 2 : 0.6);
    if (t.type === 'goldmine' && t.sparkle && Math.random() < dt * 3) FX.emit({ pos: t.pos.clone().add(t.sparkle).add(V3(rnd(-.4, .4), rnd(0, .3), rnd(-.3, .3))), tex: 'spark', color: 0xffe07a, vel: V3(0, 0.6, 0), life: 0.6, size0: 0.18, size1: 0.02, floor: false });
    if (t.type === 'camp') { if (t.fire && Math.random() < dt * 10) FX.flame(t.pos.clone().add(t.fire), 0.5, 1.2); if (P.alive && t.pos.distanceTo(P.pos) < 4.5) P.hp = Math.min(P.hpMax, P.hp + P.hpMax * 0.02 * dt); }
    if (t.type === 'mortar') updateMortar(t, dt);
    if (t.type === 'spikes') { t.cd -= dt; if (t.cd <= 0) { t.cd = 0.4; near(t.pos.x, t.pos.z, 2.5, _near); let wear = 0; for (const z of _near) if (z.alive && Math.abs(z.pos.x - t.pos.x) < 2.6 && Math.abs(z.pos.z - t.pos.z) < 1.2) { damageZombie(z, 12 * towerPow(t), false, null, 0, { pure: true }); z.slow = Math.max(z.slow, 0.5); wear += z.d.boss ? 14 : z.d.elite ? 7 : 2; } if (wear) damageTower(t, wear); } } // every zombie that crosses blunts the spikes
  }
}
// realistic mortar: pick the densest cluster, traverse the head, set elevation by range (close = steep), fire, recoil, reload
function updateMortar(t, dt) {
  t.cd -= dt; const R = BUILDS.mortar.range * (1 + 0.08 * (t.lvl - 1));
  if (!t.tgt || !t.tgt.alive || t.retarget <= 0) { t.retarget = 0.8; near(t.pos.x, t.pos.z, R, _near); let best = null, bn = 0;
    for (const z of _near) { if (!z.alive || z.rise > 0.2) continue; const d = Math.hypot(z.pos.x - t.pos.x, z.pos.z - t.pos.z); if (d < 4 || d > R) continue; let n = 0; for (const o of _near) if (o.alive && o.pos.distanceTo(z.pos) < 3) n += o.d.boss || o.elite ? 3 : 1; if (n > bn) { bn = n; best = z; } }
    t.tgt = best; } t.retarget -= dt;
  const tgt = t.tgt;
  if (t.real) {
    const lead = tgt ? tgt.pos.clone().addScaledVector(tgt.vel, 1.3) : null; const d = lead ? Math.hypot(lead.x - t.pos.x, lead.z - t.pos.z) : 10;
    const wantYaw = lead ? Math.atan2(lead.x - t.pos.x, lead.z - t.pos.z) : t.yaw + Math.sin(G.t * 0.4) * dt * 0.3;
    let dy = wantYaw - t.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; t.yaw += clamp(dy, -dt * 1.8, dt * 1.8); t.head.rotation.y = t.yaw;
    const wantElev = THREE.MathUtils.degToRad(lerp(82, 46, clamp((d - 4) / (R - 4), 0, 1))); t.elev += (wantElev - t.elev) * Math.min(1, dt * 2.5);
    t.tube.rotation.x = -(t.elev - MORTAR.rest); // + rotation about X tips the muzzle down
    t.recoil = Math.max(0, (t.recoil || 0) - dt * 3); const rk = t.recoil > 0.7 ? (1 - t.recoil) / 0.3 : t.recoil / 0.7; // fast kick back, slow return
    t.tubeMesh.position.copy(t.tubeAxis).multiplyScalar(-0.06 * Math.sin(rk * Math.PI / 2) * (t.recoil > 0 ? 1 : 0));
    t.root.position.y = -0.04 * (t.recoil > 0.6 ? 1 : t.recoil / 0.6); t.root.rotation.x = 0.03 * t.recoil * Math.cos(t.yaw); t.root.rotation.z = -0.03 * t.recoil * Math.sin(t.yaw);
    if (tgt && Math.abs(dy) < 0.06 && Math.abs(wantElev - t.elev) < 0.05 && t.cd <= 0) {
      t.cd = 2.6 / (1 + 0.1 * (t.lvl - 1)); t.recoil = 1; t.tubeMesh.updateWorldMatrix(true, false);
      const from = t.muzzleTube.clone().applyMatrix4(t.tubeMesh.matrixWorld); const dir = from.clone().sub(t.tube.getWorldPosition(V3())).normalize();
      const flight = 1.1 + d * 0.05; const to = tgt.pos.clone().addScaledVector(tgt.vel, flight * 0.85);
      lobFrom(from, to, 2.8 + 0.25 * t.lvl, 70 * towerPow(t), flight, 6 + d * 0.35);
      FX.muzzleFlash(from, dir, 2.2); for (let k = 0; k < 6; k++) FX.emit({ pos: from.clone(), tex: 'smoke', additive: false, color: 0x8a8580, vel: dir.clone().multiplyScalar(rnd(2, 5)).add(V3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1))), life: rnd(1, 1.8), size0: 0.4, size1: 2.2, drag: 2, floor: false });
      for (let k = 0; k < 8; k++) FX.emit({ pos: t.pos.clone().setY(0.2), tex: 'smoke', additive: false, color: 0xa89a88, vel: V3(rnd(-3, 3), 0.4, rnd(-3, 3)), life: 0.7, size0: 0.3, size1: 1.2, drag: 3, floor: false });
      sfx('thump', 0.65, 0.8); shake(0.08); }
    return; }
  if (tgt) { aimTower(t, tgt, dt, 4); if (t.cd <= 0) { t.cd = 2.4 / (1 + 0.1 * (t.lvl - 1)); const from = t.pos.clone().setY(1.6); const to = tgt.pos.clone().add(tgt.vel.clone().multiplyScalar(0.9));
    lobFrom(from, to, 2.8 + 0.2 * t.lvl, 70 * towerPow(t)); FX.muzzleFlash(from, V3(0, 1, 0), 1.6); sfx('thump', 0.5); shake(0.05); if (t.tube) t.tube.position.y = 0.6; } }
  if (t.tube) t.tube.position.y += (0.85 - t.tube.position.y) * Math.min(1, dt * 6);
}
function lobFrom(from, to, R, dmg, dur, h) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.6 })); world.add(m);
  const tele = teleRing(to.x, to.z, R, 0xffa020); lobs.push({ kind: 'shell', from, to, t: 0, dur: dur || 1.1, m, R, dmg, tele, h: h || 9 }); }
function spikeModel(T, g) { const m = new THREE.MeshStandardMaterial({ color: 0x8a8f99, metalness: 0.8, roughness: 0.3 }), wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2a });
  const bar = boxMesh(5, 0.12, 0.5, wood); bar.position.y = 0.06; g.add(bar); for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 6), m); s.position.set(-2.3 + i * 0.35, 0.35, (i % 2 ? 0.12 : -0.12)); s.rotation.z = (i % 2 ? 0.35 : -0.35); s.castShadow = true; g.add(s); } }

// ============================================================
//  HUD helpers
// ============================================================
const dnPool = []; const dnLive = [];
const _sp = V3();
function toScreen(pos, y) { _sp.set(pos.x, y, pos.z).project(camera); return [(_sp.x + 1) / 2 * innerWidth, (1 - _sp.y) / 2 * innerHeight]; }
function dmgNum(pos, v, cls) {
  if (dnLive.length > 40 && cls !== 'player') return;
  let el = dnPool.pop(); if (!el) { el = document.createElement('div'); $('dmgLayer').appendChild(el); }
  el.className = 'dn ' + (cls || ''); el.textContent = (cls === 'heal' ? '+' : cls === 'player' ? '-' : '') + (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v) : v.toFixed(1)); el.style.display = 'block';
  dnLive.push({ el, x: pos.x + rnd(-0.3, 0.3), z: pos.z, y: cls === 'player' ? 2.1 : 1.8, t: 0, vx: rnd(-20, 20) });
}
function updDmgNums(dt) { for (let i = dnLive.length - 1; i >= 0; i--) { const d = dnLive[i]; d.t += dt; const [sx, sy] = toScreen(d, d.y); const k = d.t / 0.75;
  d.el.style.transform = `translate(${sx + d.vx * k - 15}px,${sy - k * 40 - 10}px) scale(${k < 0.15 ? 0.6 + k * 3 : 1})`; d.el.style.opacity = k > 0.6 ? (1 - k) / 0.4 : 1;
  if (k >= 1) { d.el.style.display = 'none'; dnPool.push(d.el); dnLive.splice(i, 1); } } }
let bannerT = null;
function banner(t, sub = '', color = '#fff') { const b = $('banner'); b.innerHTML = `<span style="color:${color}">${t}</span>${sub ? `<small>${sub}</small>` : ''}`; b.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), 1900); }
let toastT = null; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); }
let shakeA = 0; function shake(a) { shakeA = Math.min(1.2, shakeA + a); }
function updateHUD() {
  $('killTxt').textContent = P.kills; $('runCoin').textContent = P.coins;
  if (isBase()) { $('waveTxt').textContent = (G.diff ? DIFFS[G.diff].name + ' · ' : '') + (G.phase === 'day' ? `☀ DAY ${G.dayN} — BUILD` : G.wave >= G.maxWave ? '☠ FINAL NIGHT' : `🌙 NIGHT ${G.wave}/${G.maxWave}`); $('hqBar').style.width = (HQ.hp / HQ.hpMax * 100) + '%'; $('hqTxt').textContent = `🏰 BASE ${Math.ceil(HQ.hp)}`; } else
  $('waveTxt').textContent = (G.diff ? DIFFS[G.diff].name + ' · ' : '') + (G.buildT > 0 ? `NEXT WAVE IN ${Math.ceil(G.buildT)}` : G.wave >= G.maxWave ? 'FINAL WAVE' : `WAVE ${G.wave}/${WAVES}`); if (G.buildT > 0) G.buildT -= 1 / 60;
  $('waveBar').style.width = Math.min(100, (G.waveKilled + G.waveSpecialKilled * 5) / Math.max(1, G.waveTotal + G.waveNeedSpecial * 5) * 100) + '%';
  $('xpBar').style.width = (P.xp / P.need * 100) + '%'; $('lvTxt').textContent = 'LV ' + P.lv;
  if (G.bossZ) $('bossBar').style.width = Math.max(0, G.bossZ.hp / G.bossZ.hpMax * 100) + '%';
  const ar = $('bossArrow'); if (G.bossZ && G.bossZ.alive) { const [bx, by] = toScreen(G.bossZ.pos, 1.5); const W = innerWidth, H = innerHeight, m = 40;
    if (bx < 0 || bx > W || by < 90 || by > H) { const cx = W / 2, cy = H / 2; let dx = bx - cx, dy = by - cy; const k = Math.min((W / 2 - m) / Math.abs(dx || 1e-3), (H / 2 - m - 60) / Math.abs(dy || 1e-3)); ar.style.display = 'block'; ar.style.left = (cx + dx * k) + 'px'; ar.style.top = (cy + dy * k) + 'px'; ar.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(dy, dx)}rad)`; } else ar.style.display = 'none'; } else ar.style.display = 'none';
  const [sx, sy] = toScreen(P.pos, 2.15);  for (const [id, dy] of [['hpW', -26], ['ammoW', -16], ['reloadTxt', -42]]) { const e = $(id); e.style.left = sx + 'px'; e.style.top = (sy + dy - 4) + 'px'; }
  $('hpBar').style.width = (P.hp / P.hpMax * 100) + '%';
  const g = GUNS[P.gunId]; $('ammoBar').style.width = (P.reloadT > 0 ? (1 - P.reloadT / g.reload) * 100 : P.ammo / g.mag * 100) + '%'; $('reloadTxt').textContent = P.reloadT > 0 ? 'RELOADING' : '';
  $('ultCd').style.height = ((1 - P.ult) * 100) + '%'; $('ultBtn').classList.toggle('ready', P.ult >= 1);
  $('nadeCd').style.height = (Math.max(0, P.nadeCd) / 7 * 100) + '%';
}

// ============================================================
//  MAIN LOOP
// ============================================================
const clock = new THREE.Clock(); let fpsAcc = 0, fpsN = 0, lowCount = 0;
function tick() {
  requestAnimationFrame(tick);
  let dt = Math.min(0.05, clock.getDelta());
  // adaptive resolution on slow phones
  fpsAcc += dt; fpsN++; if (fpsAcc > 2) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (G.state === 'play' && fps < 40 && PR > 1) { lowCount++; if (lowCount >= 2) { PR = Math.max(1, PR - 0.25); renderer.setPixelRatio(PR); resize(); lowCount = 0; } } else lowCount = 0; }
  if (G.state === 'play' && !G.paused) { const n = G.placing ? 1 : (SAVE.spd || 1); for (let k = 0; k < n && G.state === 'play'; k++) update(G.placing ? dt * 0.25 : dt); }
  else if (G.state === 'menu') { menuCam(dt); }
  renderer.render(scene, camera);
}
function update(dt) {
  G.t += dt;
  for (const z of zombies) if (z.ab && z.ab.tele && (!z.alive || G.t - (z.ab.teleT || 0) > 0.3)) clearTele(z.ab);
  for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
  if (G.state !== 'play') return;
  hashAll();
  // ---- player ----
  if (P.alive) {
    const [mx, mz] = readMove(); const M = heroMul();
    const kb = P.kb ? P.kb : V3(); if (P.kb) { P.kb.multiplyScalar(Math.max(0, 1 - dt * 8)); if (P.kb.length() < 0.1) P.kb = null; }
    const spdK = P.inGoo ? 0.6 : 1; P.vel.set(mx * M.speed * spdK + kb.x, 0, mz * M.speed * spdK + kb.z); P.pos.addScaledVector(P.vel, dt); pushOut(P.pos, P.r);
    P.target = findTarget();
    let wantYaw = P.yaw; if (P.target) wantYaw = Math.atan2(P.target.pos.x - P.pos.x, P.target.pos.z - P.pos.z); else if (mx || mz) wantYaw = Math.atan2(mx, mz);
    P.yaw = lerpAngle(P.yaw, wantYaw, Math.min(1, dt * 14));
    if (!(P.swingT > 0)) playerFire(dt); P.inv -= dt; P.nadeCd -= dt;
    if (G.pendingLv > 0 && !G.inLv) showLevelUp();
  }
  animPlayer(dt);
  updateFlow();
  // ---- zombies ----
  for (const z of zombies) { if (z.alive && P.alive) zombieAI(z, dt);
    if (z.alive && z.burn > 0) { z.burn -= dt; z.burnTick = (z.burnTick || 0) - dt; if (z.burnTick <= 0) { z.burnTick = 0.4; damageZombie(z, (z.burnDps || 8) * 0.4, false, null, 0, { pure: true }); } if (Math.random() < 0.3) FX.flame(V3(z.pos.x, 0.8, z.pos.z), 0.6); } }
  separate();
  for (const z of zombies) animZombie(z, dt);
  director(dt);
  updateBullets(dt); updateEnemyShots(dt); updateHazards(dt); updateDrops(dt); updateBarrels(dt); updateDebris(dt); updateWaves(dt); updateMelee(dt); updateSkills(dt); updateLobs(dt); updateTowers(dt); updateCollapses(dt); if (isBase()) { updateGate(dt); updateUnits(dt); updateBaseTowers(dt); updatePlots(); updateDayNight(dt); if (HQ && HQ.hitT > 0) { HQ.hitT -= dt; HQ.g.position.x = HQ.pos.x + Math.sin(G.t * 60) * 0.05; } } updateUpgradePrompt();
  for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].t -= dt; if (tracers[i].t <= 0) { world.remove(tracers[i].m); tracers.splice(i, 1); } }
  for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.t -= dt; f.l.intensity = Math.max(0, f.t / 0.35) * 80; if (f.t <= 0) { world.remove(f.l); flashes.splice(i, 1); } }
  for (const a of ANIMATED) { if (a.k === 'flag') { a.m.rotation.y = Math.sin(G.t * 3 + a.m.id) * 0.3; continue; } if (a.k === 'pulse') a.m.material.emissiveIntensity = 1 + Math.sin(G.t * 2 + a.ph) * 0.4; else if (a.k === 'flicker') a.m.intensity = Math.random() < 0.04 ? 2 : 30; else if (a.k === 'neon') a.m.material.emissiveIntensity = Math.sin(G.t * 1.3 + a.ph) > -0.85 ? 2.4 : 0.2; else if (a.k === 'fire' && a.pos.distanceTo(P.pos) < 26) { if (Math.random() < 0.5) FX.flame(a.pos.clone().add(V3(rnd(-.4, .4), 0, rnd(-.4, .4))), 1.2, 3); if (Math.random() < 0.05) FX.smokePuff(a.pos.clone().setY(a.pos.y + 1.5), 1); } }
  P.mlight.intensity *= 0.6;
  FX.updateFX(dt); updDmgNums(dt);
  // ---- camera ----
  const tgt = V3(P.pos.x, 0, P.pos.z);
  if (G.intro > 0) { G.intro -= dt; const k = clamp(1 - G.intro / 4.5, 0, 1), e = k * k * (3 - 2 * k), z0 = -MAP.h / 2 + 8; tgt.set(P.pos.x * e, 0, z0 + (P.pos.z - z0) * e); G.camT = tgt.clone(); }
  G.camT = G.camT ? G.camT.lerp(tgt, Math.min(1, dt * 6)) : tgt.clone();
  camera.position.copy(G.camT).add(CAM_OFF); shakeA = Math.max(0, shakeA - dt * 2.5);
  if (shakeA > 0) camera.position.add(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(shakeA * 0.35));
  camera.lookAt(G.camT.x, 0, G.camT.z);
  sun.position.copy(G.camT).add(sun.userData.off); sun.target.position.copy(G.camT);
  updateHUD();
}
const _lp = V3();
function animPlayer(dt) {
  const c = P.c; const sp = Math.hypot(P.vel.x, P.vel.z); P.ph += dt * (2.5 + sp * 1.7);
  const pose = survivorPose({ ph: P.ph, amp: Math.min(1, sp / 5), t: G.t, aim: 0, recoil: Math.max(0, 1 - (G.t - P.shotT) * 10), shove: 0, reload: P.reloadT > 0 ? 0.5 + Math.sin(G.t * 12) * 0.5 : 0, melee: P.swingT > 0 ? 1 - P.swingT / 0.32 : 0, incap: !P.alive, pinned: false });
  c.rig.apply(pose);
  const h = c.holder; h.rotation.y = P.yaw; h.rotation.x = P.alive ? 0 : -1.45; h.position.y = P.alive ? 0 : 0.12;
  // moving backwards while shooting: no special pose, just faster steps
  c.root.position.set(P.pos.x, 0, P.pos.z); c.root.visible = !(P.inv > 0 && P.alive && Math.sin(G.t * 40) > 0.3 && P.inv < 0.3);
  const hand = c.rig.hand; if (hand) { hand.updateWorldMatrix(true, false); _lp.setFromMatrixPosition(hand.matrixWorld); h.worldToLocal(_lp); P.gunPivot.position.copy(_lp); P.gunPivot.rotation.set(0, Math.PI, 0); if (P.meleePivot) { P.meleePivot.position.copy(_lp); } }
  P.gunPivot.visible = P.alive && !(P.swingT > 0);
  // laser
  if (P.alive && P.target) { const m = muzzlePos(_muz); const tp = P.target.pos; const dx = tp.x - m.x, dz = tp.z - m.z; const L = Math.hypot(dx, dz);
    P.laser.visible = true; P.laser.position.set(m.x, m.y, m.z); P.laser.scale.set(L, 1, 1); P.laser.rotation.set(0, Math.atan2(-dz, dx), 0); P.laser.material.opacity = 0.75; }
  else P.laser.visible = false;
}

// ============================================================
//  RUN FLOW
// ============================================================
function clearWorld() { if (G.placing) cancelPlace(); plots.length = 0; units.length = 0; HQ = null; GATE = null; G.spot = []; G.lamps = []; curPlot = null; cardsFor = null; G.phase = 'night'; $('nightBtn') && $('nightBtn').classList.add('hide'); $('baseCards') && $('baseCards').classList.add('hide'); $('buildBar') && $('buildBar').classList.add('hide');
  world.clear(); colliders.length = 0; zombies.length = 0; bullets.length = 0; drops.length = 0; hazards.length = 0; barrels.length = 0; enemyShots.length = 0; mines.length = 0; tracers.length = 0; timers.length = 0; spawnQ.length = 0; ANIMATED.length = 0; lobs.length = 0; towers.length = 0; drones.length = 0; bladeObjs.length = 0; flashes.length = 0; debris.length = 0; waves.length = 0; collapses.length = 0;
  FX.clearFX(); dnLive.forEach(d => { d.el.style.display = 'none'; dnPool.push(d.el); }); dnLive.length = 0; G.bossZ = null; $('bossBarW').style.display = 'none';
}
async function startRun(stageIdx) {
  initAudio(); setMix({ master: SAVE.sound ? 0.8 : 0 });
  G.mode = SAVE.mode || 'waves'; G.maxWave = isBase() ? NIGHTS : WAVES; G.phase = 'night'; G.dayN = 0; G.dayK = undefined;
  G.stage = stageIdx; G.diff = SAVE.diff || 0; if (!diffOpen(stageIdx, G.diff)) G.diff = 0; G.state = 'loading'; showLoading(true, (isBase() ? 'Fortifying the outpost — ' : 'Building ') + STAGES[stageIdx].name + '…');
  clearWorld(); G.t = 0; G.wave = 0; G.waveDone = false; G.pendingLv = 0; G.inLv = false; G.magnetAll = 0; G.paused = false;
  const st = STAGES[stageIdx];
  const needed = new Set([SAVE.hero, ...st.pool.map(p => p[0]), ...st.pool.map(p => ZDEF[p[0]].fb).filter(Boolean), ...st.elite, ...st.boss, 'walker_male', 'walker_female', 'pouncer']);
  let done = 0; const all = [...needed].map(id => loadGLB(id).then(() => { done++; $('lbar').style.width = (done / needed.size * 80) + '%'; }));
  if (isBase()) for (const id of [...SOLDIER_MODELS, 'm_generator', 'wv_soldier', 'wv_mortar', 'wv_hq', 'wv_goldmine', 'wv_camp', 'wv_barracks', 'wv_gate']) all.push(loadGLB(id)); all.push(weaponProto('m16'));
  all.push(loadGLB('wv_turret'), loadGLB('p_propane'), loadGLB('m_barricade'), weaponProto(SAVE.gun), weaponProto(SAVE.melee || 'machete'), itemProto('medkit'), itemProto('frag'), itemProto('molotov'));
  await Promise.all(all);
  if (isBase()) { await buildOutpost(); hemi.color.set(0xffffff); } else if (st.id === 'yard') await buildYard(); else if (st.id === 'lab') await buildLab(); else if (st.id === 'zoo') await buildZoo(); else await buildStreet();
  $('lbar').style.width = '100%';
  buildGrid(); await spawnPlayer(); FF.cx = -1; if (isBase()) { P.pos.set(HQ.pos.x, 0, HQ.pos.z - 6); P.yaw = Math.PI; P.coins = 160 + 90 * G.stage; P.kits = {}; } updateFlow();
  $('ultIc').textContent = P.hero.ultIc;
  renderSkillRow(); updateBuildBadge();
  // warm up shaders
  renderer.compile(scene, camera);
  showLoading(false); $('menu').classList.add('hide'); $('hud').classList.remove('hide'); $('hint').classList.remove('hide');
  G.state = 'play'; startAmbience(); G.camT = null; CAM_WIDE = isBase(); resize();
  $('hqBarW').classList.toggle('hide', !isBase()); $('buildBtn').classList.remove('hide'); $('buildBtn').querySelector('.lbl').textContent = isBase() ? 'TRAPS' : 'BUILD'; $('nightBtn').classList.add('hide'); $('baseCards').classList.add('hide');
  if (isBase()) { G.waveDone = true; G.waveTotal = 0; G.waveSpawned = 0; G.waveKilled = 0; G.waveNeedSpecial = 0; G.waveSpecialKilled = 0; $('hint').textContent = 'Drag to move · walk onto a glowing circle to build'; later(0.6, () => startDay(true)); }
  else { $('hint').textContent = 'Drag anywhere to move — you shoot automatically!'; later(1.2, () => startWave(1)); }
}
function showLoading(on, txt) { $('loading').classList.toggle('hide', !on); if (txt) $('ltxt').textContent = txt; if (on) $('lbar').style.width = '0%'; }
function showRevive() {
  G.paused = true; $('result').classList.remove('hide'); $('resTitle').textContent = 'YOU FELL!'; $('resTitle').className = 'lose';
  $('resStats').innerHTML = `<div style="grid-column:span 2">Get back up with half health and a shockwave?</div>`;
  $('resBtns').innerHTML = ''; const a = btn('❤️ REVIVE (FREE)', 'green', () => { $('result').classList.add('hide'); P.revived = true; P.alive = true; P.hp = P.hpMax * 0.5; P.inv = 2.5; G.paused = false;
    near(P.pos.x, P.pos.z, 9, _near); for (const z of _near) if (z.alive && !z.d.boss) damageZombie(z, 9999, false, null, 0, { pure: true }); FX.emit({ pos: P.pos.clone().setY(0.5), tex: 'ring', life: 0.5, size0: 1, size1: 18, color: 0x7dff4a }); sfx('defib', 0.7); setTension(0.4); });
  const b = btn('GIVE UP', 'red', () => { $('result').classList.add('hide'); endRun(false); }); $('resBtns').append(a, b);
}
function btn(t, cls, fn) { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = t; b.onclick = () => { sfx('ui', 0.6); fn(); }; return b; }
function endRun(win) {
  if (G.state !== 'play') return; G.state = 'over'; G.paused = true; setTension(0);
  const bonus = 1 + 0.1 * hqLv('coin'); const waveCoins = (G.wave - (win ? 0 : 1)) * 12 * (1 + G.stage);
  const total = Math.round((P.coins + waveCoins + (win ? 250 * (G.stage + 1) : 0)) * bonus * DIFFS[G.diff].coin);
  SAVE.coins += total; const key = (isBase() ? 'b_' : '') + STAGES[G.stage].id; SAVE.best[key] = Math.max(SAVE.best[key] || 0, win ? G.maxWave : G.wave - 1);
  if (win) { SAVE.cleared[key + '_' + G.diff] = true; SAVE.stars[key] = Math.max(SAVE.stars[key] || 0, G.diff + 1); const uk = isBase() ? 'bUnlocked' : 'unlocked'; if (G.stage + 1 >= (SAVE[uk] || 1) && G.stage + 1 < STAGES.length) { SAVE[uk] = G.stage + 2; SAVE.stage = G.stage + 1; } }
  save();
  $('resTitle').textContent = win ? 'STAGE CLEAR!' : 'DEFEATED'; $('resTitle').className = win ? 'win' : 'lose';
  $('resStats').innerHTML = `<div><b>${win ? G.maxWave : G.wave}</b>${isBase() ? 'Night' : 'Wave'} reached</div><div><b>${P.kills}</b>Zombies killed</div><div><b>LV ${P.lv}</b>Run level</div><div><b>+${total}</b>Coins earned</div>` + (win && G.stage + 1 < STAGES.length ? `<div style="grid-column:span 2;color:var(--g)">🔓 ${STAGES[G.stage + 1].name} unlocked!</div>` : '');
  $('resBtns').innerHTML = ''; $('resBtns').append(btn('🛡️ BACK TO HQ', 'green', toMenu), btn('↻ PLAY AGAIN', 'gray', () => { $('result').classList.add('hide'); startRun(G.stage); }));
  later(0, () => {}); $('result').classList.remove('hide'); sfx(win ? 'win' : 'roar', 0.7);
}
function togglePause() { if (G.state !== 'play' || G.inLv) return; G.paused = !G.paused; $('pause').classList.toggle('hide', !G.paused); }
$('spdBtn').onclick = () => { SAVE.spd = (SAVE.spd || 1) === 1 ? 2 : 1; save(); $('spdBtn').textContent = SAVE.spd === 2 ? '⏩2x' : '▶1x'; $('spdBtn').classList.toggle('on', SAVE.spd === 2); }; $('spdBtn').textContent = (SAVE.spd || 1) === 2 ? '⏩2x' : '▶1x'; $('spdBtn').classList.toggle('on', SAVE.spd === 2);
$('pauseBtn').onclick = togglePause; $('resumeBtn').onclick = togglePause;
$('quitBtn').onclick = () => { $('pause').classList.add('hide'); G.paused = false; endRun(false); };
$('soundBtn').onclick = () => { SAVE.sound = !SAVE.sound; save(); setMix({ master: SAVE.sound ? 0.8 : 0 }); $('soundBtn').textContent = SAVE.sound ? '🔊 SOUND ON' : '🔇 SOUND OFF'; };
$('ultBtn').addEventListener('touchstart', e => { e.stopPropagation(); useUlt(); }, { passive: true }); $('ultBtn').addEventListener('mousedown', e => { e.stopPropagation(); useUlt(); });
$('nadeBtn').addEventListener('touchstart', e => { e.stopPropagation(); useNade(); }, { passive: true });
{ const nb = $('nightBtn'); nb.addEventListener('touchstart', e => { e.stopPropagation(); e.preventDefault(); startNight(); }, { passive: false }); nb.addEventListener('mousedown', e => { e.stopPropagation(); startNight(); }); }
for (const [id, fn] of [['buildBtn', openBuildBar], ['okBtn', confirmPlace], ['noBtn', cancelPlace], ['upBtn', upgradeNear], ['rotBtn', () => { const pl = G.placing; if (!pl) return; pl.yaw = pl.yaw ? 0 : Math.PI / 2; pl.g.rotation.y = pl.yaw; }]]) { const el = $(id); el.addEventListener('touchstart', e => { e.stopPropagation(); e.preventDefault(); fn(); }, { passive: false }); el.addEventListener('mousedown', e => { e.stopPropagation(); fn(); }); }
addEventListener('keydown', e => { if (G.state !== 'play') return; if (e.code === 'KeyB') openBuildBar(); if (e.code === 'Enter' && G.placing) confirmPlace(); if (e.code === 'KeyU') upgradeNear(); }); $('nadeBtn').addEventListener('mousedown', e => { e.stopPropagation(); useNade(); });

// ============================================================
//  MENU / HQ
// ============================================================
let tab = 'play';
function toMenu() {
  G.state = 'menu'; renderer.toneMappingExposure = 0.95; CAM_WIDE = false; resize(); G.paused = false; clearWorld(); $('result').classList.add('hide'); $('hud').classList.add('hide'); $('menu').classList.remove('hide'); setTension(0); renderMenu();
}
function menuCam() {}
function renderMenu() {
  $('coinTxt').textContent = SAVE.coins.toLocaleString(); $('hqLv').textContent = 'HQ LV.' + hqLevel();
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.t === tab));
  $('menuBg').style.backgroundImage = `url(assets/waves/${tab === 'hq' || tab === 'arms' ? 'hq' : 'key_art'}.jpg)`;
  const B = $('tabBody'); let h = '';
  if (tab === 'play') {
    const hero = HEROES.find(x => x.id === SAVE.hero), gun = GUNS[SAVE.gun];
    h += `<div id="playRow"><button class="btn green" id="playBtn">▶ PLAY</button></div>`;
    h += `<div class="card row" style="font-size:13px;justify-content:space-between"><span>🧑 <b>${hero.name}</b></span><span><img src="assets/weapons/${gun.img}.png" style="height:18px;vertical-align:middle"> <b style="color:${RAR[gun.r].c}">${gun.name}</b> Lv${wLv(SAVE.gun)}</span><span>🗡️ ${MELEE[SAVE.melee || 'machete'].name}</span></div>`;
    const bm = (SAVE.mode || 'waves') === 'base';
    h += `<div class="modes"><div class="mode ${bm ? '' : 'on'}" data-mode="waves"><b>🌊 ZOMBIE WAVES</b><small>Run & gun roguelike</small></div><div class="mode ${bm ? 'on' : ''}" data-mode="base" style="background-image:linear-gradient(rgba(0,0,0,.1),rgba(0,0,0,.75)),url(assets/waves/mode_base.jpg)"><b>🏰 BASE DEFENSE</b><small>Build by day · defend by night</small></div></div>`;
    if (bm) h += `<div class="card" style="font-size:12px;line-height:1.45">☀ <b>Day:</b> walk onto glowing circles to build walls, towers, gold mines & barracks (soldiers!).<br>🌙 <b>Night:</b> hold the line — if the 🏰 base falls, you lose. ${NIGHTS} nights, boss on the last.</div>`;
    h += `<div class="card row" style="justify-content:center;gap:6px">${DIFFS.map((d, i) => { const open = diffOpen(SAVE.stage, i); return `<button class="btn sm ${SAVE.diff === i ? 'green' : 'gray'}" data-diff="${i}" ${open ? '' : 'disabled'} style="min-width:0;flex:1;font-size:12px">${open ? '' : '🔒'}${d.name}<br><span style="font-size:9px">HP x${d.hp} · 💰x${d.coin}</span></button>`; }).join('')}</div>`;
    const ul = bm ? (SAVE.bUnlocked || 1) : SAVE.unlocked, pre = bm ? 'b_' : '';
    STAGES.forEach((s, i) => { const lock = i >= ul; const stars = SAVE.stars[pre + s.id] || 0;
      h += `<div class="stage ${i === SAVE.stage ? 'sel' : ''}" data-s="${i}" style="background-image:${s.art}"><div><div class="nm">${i + 1}. ${s.name}</div><div class="sub">${s.sub}${SAVE.best[pre + s.id] ? ` · Best: ${bm ? 'night' : 'wave'} ${SAVE.best[pre + s.id]}` : ''}</div></div>
        <div class="stars" title="Normal / Hard / Nightmare cleared">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>${lock ? `<div class="lock">🔒 Clear stage ${i} to unlock</div>` : ''}</div>`; });
  } else if (tab === 'hero') {
    HEROES.forEach(x => { const own = SAVE.heroes.includes(x.id), sel = SAVE.hero === x.id;
      h += `<div class="card hero"><img src="assets/sprites/${x.sprite}.png" alt=""><div class="info"><b>${x.name}</b>${x.role}<br>✦ ${x.perk}<br>${x.ultIc} Ult: ${x.ultName}</div>
      ${sel ? `<button class="btn gray sm" disabled>USING</button>` : own ? `<button class="btn green sm" data-hero="${x.id}">SELECT</button>` : `<button class="btn sm" data-buyhero="${x.id}" ${SAVE.coins < x.cost ? 'disabled' : ''}>💰 ${x.cost}</button>`}</div>`; });
  } else if (tab === 'arms') {
    const card = (id, w, isM) => { const own = (isM ? SAVE.melees : SAVE.guns).includes(id), sel = (isM ? SAVE.melee : SAVE.gun) === id, lv = wLv(id), R0 = RAR[w.r], uc = wCost(id, isM);
      const stat = isM ? `DMG ${Math.round(w.dmg * (1 + 0.12 * (lv - 1)))} · ${w.saw ? 'continuous' : (1 / w.rof).toFixed(1) + ' swings/s'} · reach ${w.range}m` : `DPS ${Math.round(gunDps(id))} · Range ${w.range}m · Mag ${w.mag}${w.pierce ? ' · Pierce ' + w.pierce : ''}${w.pellets ? ' · ' + w.pellets + ' pellets' : ''}${w.gl ? ' · Explosive' : ''}`;
      return `<div class="card up" style="border-color:${R0.c}55"><div class="ic" style="width:64px;background:radial-gradient(circle,${R0.c}55,#2c2338 70%)"><img src="assets/weapons/${w.img}.png" style="width:60px;height:40px;object-fit:contain"></div>
      <div class="info"><b>${w.name} <span style="color:${R0.c};font-size:10px">${R0.n}</span></b>${stat}${own ? `<div class="pips">${Array.from({ length: 10 }, (_, i) => `<span class="${i < lv ? 'on' : ''}"></span>`).join('')}</div>` : ''}</div>
      <div class="col" style="gap:5px">${own ? (sel ? `<button class="btn gray sm" disabled>EQUIPPED</button>` : `<button class="btn green sm" data-${isM ? 'mel' : 'gun'}="${id}">EQUIP</button>`) + (lv < 10 ? `<button class="btn sm" data-wup="${id}" data-m="${isM ? 1 : 0}" ${SAVE.coins < uc ? 'disabled' : ''}>⬆ ${uc}</button>` : `<button class="btn gray sm" disabled>MAX</button>`)
        : `<button class="btn sm" data-buy${isM ? 'mel' : 'gun'}="${id}" ${SAVE.coins < w.cost ? 'disabled' : ''}>💰 ${w.cost}</button>`}</div></div>`; };
    h += `<div class="big" style="margin:4px 0 8px;font-size:16px">🔫 GUNS</div>` + GUN_ORDER.map(id => card(id, GUNS[id], false)).join('');
    h += `<div class="big" style="margin:12px 0 8px;font-size:16px">🗡️ MELEE <span style="font-size:11px;font-family:Rubik;opacity:.75">auto-swings when zombies get close</span></div>` + Object.keys(MELEE).map(id => card(id, MELEE[id], true)).join('');
    h += `<div style="font-size:12px;opacity:.7;text-align:center">Each level: +12% damage. Supply drops mid-run only bring better guns.</div>`;
  } else {
    h += `<div class="card" style="text-align:center"><div class="big" style="font-size:24px">🛡️ HQ LEVEL ${hqLevel()}</div><div style="font-size:12px;opacity:.8">Every upgrade makes all heroes stronger.</div></div>`;
    Object.entries(HQ_UP).forEach(([k, u]) => { const lv = hqLv(k), max = lv >= u.max, cost = hqCost(k);
      h += `<div class="card up"><div class="ic">${u.ic}</div><div class="info"><b>${u.name} <span style="opacity:.7;font-size:12px">LV ${lv}/${u.max}</span></b>${u.d}<div class="pips">${Array.from({ length: Math.min(u.max, 15) }, (_, i) => `<span class="${i < lv ? 'on' : ''}"></span>`).join('')}</div></div>
      ${max ? `<button class="btn gray sm" disabled>MAX</button>` : `<button class="btn sm" data-up="${k}" ${SAVE.coins < cost ? 'disabled' : ''}>⬆ ${cost}</button>`}</div>`; });
  }
  B.innerHTML = h;
  B.querySelectorAll('[data-mode]').forEach(e => e.onclick = () => { SAVE.mode = e.dataset.mode; if (!diffOpen(SAVE.stage, 0)) SAVE.stage = 0; if (!diffOpen(SAVE.stage, SAVE.diff)) SAVE.diff = 0; save(); sfx('ui'); renderMenu(); });
  B.querySelectorAll('.stage').forEach(e => e.onclick = () => { const i = +e.dataset.s; if (diffOpen(i, 0)) { SAVE.stage = i; if (!diffOpen(i, SAVE.diff)) SAVE.diff = 0; save(); sfx('ui', 0.5); renderMenu(); } });
  const pb = $('playBtn'); if (pb) pb.onclick = () => { initAudio(); sfx('ui', 0.6); startRun(SAVE.stage); };
  B.querySelectorAll('[data-hero]').forEach(e => e.onclick = () => { SAVE.hero = e.dataset.hero; save(); sfx('ui'); renderMenu(); });
  B.querySelectorAll('[data-buyhero]').forEach(e => e.onclick = () => { const x = HEROES.find(q => q.id === e.dataset.buyhero); if (SAVE.coins < x.cost) return; SAVE.coins -= x.cost; SAVE.heroes.push(x.id); SAVE.hero = x.id; save(); sfx('win', 0.6); renderMenu(); });
  B.querySelectorAll('[data-gun]').forEach(e => e.onclick = () => { SAVE.gun = e.dataset.gun; save(); sfx('ui'); renderMenu(); });
  B.querySelectorAll('[data-buygun]').forEach(e => e.onclick = () => { const id = e.dataset.buygun; if (SAVE.coins < GUNS[id].cost) return; SAVE.coins -= GUNS[id].cost; SAVE.guns.push(id); SAVE.gun = id; save(); sfx('pickup_gun', 0.6); renderMenu(); });
  B.querySelectorAll('[data-diff]').forEach(e => e.onclick = () => { SAVE.diff = +e.dataset.diff; save(); sfx('ui'); renderMenu(); });
  B.querySelectorAll('[data-mel]').forEach(e => e.onclick = () => { SAVE.melee = e.dataset.mel; save(); sfx('ui'); renderMenu(); });
  B.querySelectorAll('[data-buymel]').forEach(e => e.onclick = () => { const id = e.dataset.buymel; if (SAVE.coins < MELEE[id].cost) return; SAVE.coins -= MELEE[id].cost; SAVE.melees.push(id); SAVE.melee = id; save(); sfx('pickup_gun', 0.6); renderMenu(); });
  B.querySelectorAll('[data-wup]').forEach(e => e.onclick = () => { const id = e.dataset.wup, c = wCost(id, e.dataset.m === '1'); if (SAVE.coins < c || wLv(id) >= 10) return; SAVE.coins -= c; SAVE.wlv[id] = wLv(id) + 1; save(); sfx('ding', 0.6); renderMenu(); });
  B.querySelectorAll('[data-up]').forEach(e => e.onclick = () => { const k = e.dataset.up, c = hqCost(k); if (SAVE.coins < c) return; SAVE.coins -= c; SAVE.hq[k] = hqLv(k) + 1; save(); sfx('ding', 0.6); renderMenu(); });
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { initAudio(); tab = t.dataset.t; sfx('ui', 0.5); renderMenu(); });

// ============================================================
//  BOOT
// ============================================================
(async function boot() {
  const pre = ['jax', 'walker_male', 'walker_female'];
  let n = 0; await Promise.all(pre.map(id => loadGLB(id).then(() => { n++; $('lbar').style.width = (n / pre.length * 100) + '%'; })));
  showLoading(false); toMenu(); tick();
  // debug hook for automated tests
  window.__waves = { queueSpawn: (...a) => queueSpawn(...a), placeTower, towers, plots, enemyShots, hazards, G, get P() { return P; }, zombies, startRun, SAVE, applySkill, camera, renderer, scene, update, banner, dropCrate, useUlt, hitBarrel, barrels, turrets, towers, debris, plots, units, drops, crates, get GATE(){return GATE}, insideBase, get HQ(){return HQ}, startNight, buildOnPlot, get curPlot(){return curPlot}, placeTower, startPlacing, confirmPlace, input, useNade, hazards, MAP: () => MAP, moveGhost, upgradeNear, get nearT(){return nearT}, set __b(v){this._b=v}, get __b(){return this._b} };
})();
