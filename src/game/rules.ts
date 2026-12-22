export const SAVE_KEY = 'slapBridgeSave_v1';

export type GameModeState = 'title' | 'playing' | 'roundWin' | 'gameover' | 'paused';

export type UpgradeId = 'power' | 'chargeSpeed' | 'grip' | 'coinMult';

export type SkinId = 'classic' | 'golden' | 'inferno' | 'cyber' | 'rainbow';

export type ArenaThemeId = 'sky' | 'lava' | 'cyber' | 'sunset';

export type BotArchetypeId = 'rookie' | 'ninja' | 'sumo' | 'boss';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  shortDesc: string;
  maxLevel: number;
  costs: readonly number[]; // cost to go from level i+1 -> i+2 (5 entries for lv 1..5 -> prompt lists 5 costs)
  accentColor: string;
}

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'power',
    name: 'Slap Power',
    shortDesc: 'Huge knockback force',
    maxLevel: 5,
    costs: [50, 120, 250, 450, 750],
    accentColor: '#f97316',
  },
  {
    id: 'chargeSpeed',
    name: 'Charge Speed',
    shortDesc: 'Faster meter wind-up',
    maxLevel: 5,
    costs: [60, 140, 280, 500, 850],
    accentColor: '#22d3ee',
  },
  {
    id: 'grip',
    name: 'Bridge Grip',
    shortDesc: 'Resist enemy slap force',
    maxLevel: 5,
    costs: [75, 160, 320, 600, 1000],
    accentColor: '#4ade80',
  },
  {
    id: 'coinMult',
    name: 'Coin Multiplier',
    shortDesc: '+20% coins per level',
    maxLevel: 5,
    costs: [80, 180, 350, 650, 1100],
    accentColor: '#facc15',
  },
] as const;

export interface SkinDef {
  id: SkinId;
  name: string;
  cost: number;
  desc: string;
  primaryHex: number;
  accentHex: number;
  emissiveHex: number;
  trailCss: string;
  metalness: number;
  roughness: number;
  swatchGradient: string;
}

export const SKIN_DEFS: readonly SkinDef[] = [
  {
    id: 'classic',
    name: 'Classic Foam Hand',
    cost: 0,
    desc: 'Bright red oversized slap glove',
    primaryHex: 0xef4444,
    accentHex: 0xfef08a,
    emissiveHex: 0x330505,
    trailCss: '#ef4444',
    metalness: 0.08,
    roughness: 0.55,
    swatchGradient: 'linear-gradient(135deg, #ef4444, #b91c1c)',
  },
  {
    id: 'golden',
    name: 'Golden Boxing Glove',
    cost: 150,
    desc: 'Metallic gold with starlight sparks',
    primaryHex: 0xfacc15,
    accentHex: 0xffffff,
    emissiveHex: 0x5c3c00,
    trailCss: '#fde047',
    metalness: 0.88,
    roughness: 0.2,
    swatchGradient: 'linear-gradient(135deg, #fef08a, #ca8a04)',
  },
  {
    id: 'inferno',
    name: 'Inferno Fist',
    cost: 350,
    desc: 'Molten magma glove with ember trail',
    primaryHex: 0xff4500,
    accentHex: 0xffea00,
    emissiveHex: 0x9a1c00,
    trailCss: '#fb923c',
    metalness: 0.25,
    roughness: 0.42,
    swatchGradient: 'linear-gradient(135deg, #fde047, #ea580c 55%, #7f1d1d)',
  },
  {
    id: 'cyber',
    name: 'Cyber Neon Gauntlet',
    cost: 650,
    desc: 'Glowing cyan/magenta electric arcs',
    primaryHex: 0x06b6d4,
    accentHex: 0xe879f9,
    emissiveHex: 0x0e7490,
    trailCss: '#22d3ee',
    metalness: 0.72,
    roughness: 0.22,
    swatchGradient: 'linear-gradient(135deg, #22d3ee, #d946ef)',
  },
  {
    id: 'rainbow',
    name: 'Rainbow Mega Slap',
    cost: 1200,
    desc: 'Chromatic glove & rainbow waves',
    primaryHex: 0xf472b6,
    accentHex: 0x38bdf8,
    emissiveHex: 0x4c1d95,
    trailCss: '#a855f7',
    metalness: 0.65,
    roughness: 0.18,
    swatchGradient: 'linear-gradient(135deg, #ef4444, #facc15, #4ade80, #38bdf8, #a855f7)',
  },
] as const;

export const DAILY_REWARDS: readonly number[] = [50, 75, 100, 150, 200, 250, 500];

export interface SpinSlice {
  id: string;
  label: string;
  kind: 'coins' | 'freeSpin' | 'doubleNextWin';
  value: number;
  color: string;
  textColor: string;
}

export const SPIN_SLICES: readonly SpinSlice[] = [
  { id: 'c25', label: '25', kind: 'coins', value: 25, color: '#334155', textColor: '#f8fafc' },
  { id: 'c50', label: '50', kind: 'coins', value: 50, color: '#0284c7', textColor: '#f8fafc' },
  { id: 'c100', label: '100', kind: 'coins', value: 100, color: '#059669', textColor: '#f8fafc' },
  { id: 'spin', label: '+1 SPIN', kind: 'freeSpin', value: 1, color: '#7c3aed', textColor: '#fef08a' },
  { id: 'c150', label: '150', kind: 'coins', value: 150, color: '#ea580c', textColor: '#f8fafc' },
  { id: 'c75', label: '75', kind: 'coins', value: 75, color: '#0f766e', textColor: '#f8fafc' },
  { id: 'c300', label: '300!', kind: 'coins', value: 300, color: '#eab308', textColor: '#0f172a' },
  { id: 'x2', label: '2x WIN', kind: 'doubleNextWin', value: 2, color: '#e11d48', textColor: '#fef08a' },
] as const;

export interface SaveData {
  coins: number;
  bestRound: number;
  bestStreak: number;
  upgrades: Record<UpgradeId, number>; // 1..5
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
  dailyStreak: number; // 0..7 completed count
  lastDailyClaimDate: string | null; // YYYY-MM-DD local
  lastFreeSpinDate: string | null; // YYYY-MM-DD local
  bonusSpins: number;
  doubleNextWin: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
}

export function createDefaultSave(): SaveData {
  return {
    coins: 60,
    bestRound: 0,
    bestStreak: 0,
    upgrades: {
      power: 1,
      chargeSpeed: 1,
      grip: 1,
      coinMult: 1,
    },
    ownedSkins: ['classic'],
    equippedSkin: 'classic',
    dailyStreak: 0,
    lastDailyClaimDate: null,
    lastFreeSpinDate: null,
    bonusSpins: 0,
    doubleNextWin: false,
    musicEnabled: true,
    sfxEnabled: true,
  };
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(now: Date = new Date()): string {
  const prev = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return getLocalDateKey(prev);
}

export function sanitizeSave(raw: unknown): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;
  const src = raw as Partial<SaveData>;

  const validSkins = new Set<SkinId>(SKIN_DEFS.map((s) => s.id));
  const owned = Array.isArray(src.ownedSkins)
    ? Array.from(new Set(['classic' as SkinId, ...src.ownedSkins.filter((id): id is SkinId => validSkins.has(id))]))
    : def.ownedSkins;

  const equipped: SkinId =
    src.equippedSkin && validSkins.has(src.equippedSkin) && owned.includes(src.equippedSkin)
      ? src.equippedSkin
      : 'classic';

  const clampLevel = (val: unknown) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : 1;
    return Math.max(1, Math.min(5, n));
  };

  return {
    coins: typeof src.coins === 'number' && Number.isFinite(src.coins) ? Math.max(0, Math.floor(src.coins)) : def.coins,
    bestRound: typeof src.bestRound === 'number' && Number.isFinite(src.bestRound) ? Math.max(0, Math.floor(src.bestRound)) : 0,
    bestStreak: typeof src.bestStreak === 'number' && Number.isFinite(src.bestStreak) ? Math.max(0, Math.floor(src.bestStreak)) : 0,
    upgrades: {
      power: clampLevel(src.upgrades?.power),
      chargeSpeed: clampLevel(src.upgrades?.chargeSpeed),
      grip: clampLevel(src.upgrades?.grip),
      coinMult: clampLevel(src.upgrades?.coinMult),
    },
    ownedSkins: owned,
    equippedSkin: equipped,
    dailyStreak: typeof src.dailyStreak === 'number' && Number.isFinite(src.dailyStreak) ? Math.max(0, Math.min(7, Math.floor(src.dailyStreak))) : 0,
    lastDailyClaimDate: typeof src.lastDailyClaimDate === 'string' ? src.lastDailyClaimDate : null,
    lastFreeSpinDate: typeof src.lastFreeSpinDate === 'string' ? src.lastFreeSpinDate : null,
    bonusSpins: typeof src.bonusSpins === 'number' && Number.isFinite(src.bonusSpins) ? Math.max(0, Math.floor(src.bonusSpins)) : 0,
    doubleNextWin: Boolean(src.doubleNextWin),
    musicEnabled: typeof src.musicEnabled === 'boolean' ? src.musicEnabled : true,
    sfxEnabled: typeof src.sfxEnabled === 'boolean' ? src.sfxEnabled : true,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota/private mode errors
  }
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = UPGRADE_DEFS.find((u) => u.id === id);
  if (!def || currentLevel >= def.maxLevel) return null;
  // Level 1->2 uses costs[0], ..., level 4->5 uses costs[3] (and we keep costs[4] as fallback if maxLevel expands)
  const idx = Math.max(0, Math.min(def.costs.length - 1, currentLevel - 1));
  return def.costs[idx];
}

export function canPurchaseUpgrade(save: SaveData, id: UpgradeId): boolean {
  const cost = getUpgradeCost(id, save.upgrades[id]);
  return cost !== null && save.coins >= cost;
}

export function purchaseUpgrade(save: SaveData, id: UpgradeId): SaveData {
  const cost = getUpgradeCost(id, save.upgrades[id]);
  if (cost === null || save.coins < cost) return save;
  return {
    ...save,
    coins: save.coins - cost,
    upgrades: {
      ...save.upgrades,
      [id]: Math.min(5, save.upgrades[id] + 1),
    },
  };
}

export function purchaseOrEquipSkin(save: SaveData, id: SkinId): SaveData {
  const skin = SKIN_DEFS.find((s) => s.id === id);
  if (!skin) return save;
  if (save.ownedSkins.includes(id)) {
    return { ...save, equippedSkin: id };
  }
  if (save.coins < skin.cost) return save;
  return {
    ...save,
    coins: save.coins - skin.cost,
    ownedSkins: [...save.ownedSkins, id],
    equippedSkin: id,
  };
}

export function getUpgradeStats(upgrades: SaveData['upgrades']) {
  return {
    slapPowerMult: 1 + (upgrades.power - 1) * 0.22,
    chargeSpeedMult: 1 + (upgrades.chargeSpeed - 1) * 0.2,
    gripKnockbackScale: Math.max(0.45, 1 - (upgrades.grip - 1) * 0.13),
    coinMultiplier: 1 + (upgrades.coinMult - 1) * 0.2,
  };
}

export interface DailyStatus {
  canClaim: boolean;
  nextDayIndex: number; // 0..6
  rewardAmount: number;
  streakDisplay: number; // 0..7
}

export function getDailyStatus(save: SaveData, now: Date = new Date()): DailyStatus {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);
  const claimedToday = save.lastDailyClaimDate === today;

  if (claimedToday) {
    const completedIdx = Math.max(0, Math.min(6, save.dailyStreak - 1));
    return {
      canClaim: false,
      nextDayIndex: completedIdx,
      rewardAmount: DAILY_REWARDS[completedIdx],
      streakDisplay: save.dailyStreak,
    };
  }

  let nextIdx = 0;
  if (save.lastDailyClaimDate === yesterday && save.dailyStreak > 0) {
    nextIdx = save.dailyStreak % 7;
  }

  return {
    canClaim: true,
    nextDayIndex: nextIdx,
    rewardAmount: DAILY_REWARDS[nextIdx],
    streakDisplay: nextIdx,
  };
}

export function claimDailyReward(save: SaveData, now: Date = new Date()): { save: SaveData; reward: number; dayIndex: number } | null {
  const status = getDailyStatus(save, now);
  if (!status.canClaim) return null;
  const today = getLocalDateKey(now);
  const newStreak = status.nextDayIndex + 1;
  return {
    save: {
      ...save,
      coins: save.coins + status.rewardAmount,
      dailyStreak: newStreak,
      lastDailyClaimDate: today,
    },
    reward: status.rewardAmount,
    dayIndex: status.nextDayIndex,
  };
}

export function msUntilMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function hasAvailableSpin(save: SaveData, now: Date = new Date()): boolean {
  const today = getLocalDateKey(now);
  return save.lastFreeSpinDate !== today || save.bonusSpins > 0;
}

export function consumeSpinAttempt(save: SaveData, now: Date = new Date()): { save: SaveData; usedBonus: boolean } | null {
  const today = getLocalDateKey(now);
  if (save.lastFreeSpinDate !== today) {
    return {
      save: { ...save, lastFreeSpinDate: today },
      usedBonus: false,
    };
  }
  if (save.bonusSpins > 0) {
    return {
      save: { ...save, bonusSpins: save.bonusSpins - 1 },
      usedBonus: true,
    };
  }
  return null;
}

export function applySpinSliceReward(save: SaveData, slice: SpinSlice): SaveData {
  if (slice.kind === 'coins') {
    return { ...save, coins: save.coins + slice.value };
  }
  if (slice.kind === 'freeSpin') {
    return { ...save, bonusSpins: save.bonusSpins + slice.value };
  }
  return { ...save, doubleNextWin: true };
}

export function pickSliceIndexFromAngle(wheelRotationRad: number, count: number = SPIN_SLICES.length): number {
  const step = (Math.PI * 2) / count;
  // Pointer sits at top (angle -PI/2 in standard canvas, or 0 offset in our wheel drawing)
  const norm = ((-wheelRotationRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(norm / step) % count;
}

export interface BotProfile {
  archetype: BotArchetypeId;
  title: string;
  bodyHex: number;
  accentHex: number;
  skinHex: number;
  gloveHex: number;
  scale: number;
  widthScale: number;
  speedMult: number;
  windupDuration: number;
  fakeOutChance: number;
  dodgeChance: number;
  knockbackResist: number;
  slapPower: number;
  isBoss: boolean;
}

const ROOKIE_NAMES = ['Bouncy Bob', 'Noodle Ned', 'Wobble Pete', 'Goofy Greg', 'Silly Sam'];
const NINJA_NAMES = ['Slippery Shin', 'Zippy Zane', 'Shadow Sid', 'Quick Kip', 'Blinky Bo'];
const SUMO_NAMES = ['Big Belly Ben', 'Chunky Chuck', 'Heavy Hank', 'Thicc Thor', 'Rumble Roy'];
const BOSS_NAMES = ['Mega Slap Rex', 'Titan Thwack', 'King Bonk III', 'Colossus Clap', 'Lord Whack'];

export function getBotProfile(round: number): BotProfile {
  const r = Math.max(1, Math.floor(round));
  const waveRamp = Math.min(1.65, 1 + (r - 1) * 0.06);

  if (r % 5 === 0) {
    const name = BOSS_NAMES[Math.floor((r / 5 - 1) % BOSS_NAMES.length)];
    return {
      archetype: 'boss',
      title: name,
      bodyHex: 0x7e22ce,
      accentHex: 0xfacc15,
      skinHex: 0xfca5a5,
      gloveHex: 0xf59e0b,
      scale: 1.48,
      widthScale: 1.35,
      speedMult: 0.92 * Math.min(1.3, 1 + r * 0.012),
      windupDuration: Math.max(0.55, 0.92 - r * 0.01),
      fakeOutChance: Math.min(0.45, 0.25 + r * 0.01),
      dodgeChance: Math.min(0.4, 0.16 + r * 0.01),
      knockbackResist: 0.62,
      slapPower: 1.35 * waveRamp,
      isBoss: true,
    };
  }

  const mod = (r - 1) % 4;
  if (mod === 1) {
    return {
      archetype: 'ninja',
      title: NINJA_NAMES[Math.floor(r % NINJA_NAMES.length)],
      bodyHex: 0x1e293b,
      accentHex: 0x22d3ee,
      skinHex: 0xfde68a,
      gloveHex: 0x06b6d4,
      scale: 0.94,
      widthScale: 0.9,
      speedMult: 1.35 * Math.min(1.35, waveRamp),
      windupDuration: Math.max(0.42, 0.72 - r * 0.012),
      fakeOutChance: Math.min(0.42, 0.2 + r * 0.012),
      dodgeChance: Math.min(0.48, 0.24 + r * 0.012),
      knockbackResist: 1.08,
      slapPower: 0.95 * waveRamp,
      isBoss: false,
    };
  }

  if (mod === 2) {
    return {
      archetype: 'sumo',
      title: SUMO_NAMES[Math.floor(r % SUMO_NAMES.length)],
      bodyHex: 0xdc2626,
      accentHex: 0xfef3c7,
      skinHex: 0xfdba74,
      gloveHex: 0xea580c,
      scale: 1.24,
      widthScale: 1.36,
      speedMult: 0.76 * Math.min(1.25, waveRamp),
      windupDuration: Math.max(0.58, 1.02 - r * 0.012),
      fakeOutChance: Math.min(0.32, 0.14 + r * 0.01),
      dodgeChance: Math.min(0.22, 0.08 + r * 0.008),
      knockbackResist: 0.72,
      slapPower: 1.22 * waveRamp,
      isBoss: false,
    };
  }

  return {
    archetype: 'rookie',
    title: ROOKIE_NAMES[Math.floor((r - 1) % ROOKIE_NAMES.length)],
    bodyHex: 0x2563eb,
    accentHex: 0xfacc15,
    skinHex: 0xf5b982,
    gloveHex: 0xf97316,
    scale: 1.0 + Math.min(0.14, (r - 1) * 0.01),
    widthScale: 1.0,
    speedMult: 0.95 * Math.min(1.3, waveRamp),
    windupDuration: Math.max(0.5, 0.9 - r * 0.015),
    fakeOutChance: r >= 3 ? Math.min(0.28, 0.08 + r * 0.012) : 0,
    dodgeChance: r >= 2 ? Math.min(0.32, 0.08 + r * 0.012) : 0.04,
    knockbackResist: 1.0,
    slapPower: 0.88 * waveRamp,
    isBoss: false,
  };
}

export interface ArenaThemeConfig {
  id: ArenaThemeId;
  label: string;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  bridgeDeckBase: string;
  bridgePlankAlt: string;
  bridgeTrimHex: number;
  cautionA: string;
  cautionB: string;
  pillarHex: number;
  pillarAccentHex: number;
  abyssKind: 'clouds' | 'lava' | 'cyber' | 'sunset';
  splashColors: readonly number[];
}

export const ARENA_THEMES: Record<ArenaThemeId, ArenaThemeConfig> = {
  sky: {
    id: 'sky',
    label: 'Sky Clouds',
    skyTop: 0x0284c7,
    skyBottom: 0x7dd3fc,
    fogColor: 0x93c5fd,
    fogNear: 28,
    fogFar: 86,
    keyLightColor: 0xfff3db,
    keyLightIntensity: 2.15,
    hemiSky: 0x38bdf8,
    hemiGround: 0x78716c,
    hemiIntensity: 0.65,
    bridgeDeckBase: '#d69e66',
    bridgePlankAlt: '#bc814a',
    bridgeTrimHex: 0x334155,
    cautionA: '#facc15',
    cautionB: '#0f172a',
    pillarHex: 0xe2e8f0,
    pillarAccentHex: 0x06b6d4,
    abyssKind: 'clouds',
    splashColors: [0xffffff, 0xbae6fd, 0x38bdf8],
  },
  lava: {
    id: 'lava',
    label: 'Lava Canyon',
    skyTop: 0x451a03,
    skyBottom: 0xea580c,
    fogColor: 0x9a3412,
    fogNear: 20,
    fogFar: 68,
    keyLightColor: 0xffedd5,
    keyLightIntensity: 2.4,
    hemiSky: 0xfb923c,
    hemiGround: 0x7c2d12,
    hemiIntensity: 1.1,
    bridgeDeckBase: '#475569',
    bridgePlankAlt: '#334155',
    bridgeTrimHex: 0x1e293b,
    cautionA: '#f97316',
    cautionB: '#111827',
    pillarHex: 0x292524,
    pillarAccentHex: 0xf97316,
    abyssKind: 'lava',
    splashColors: [0xfef08a, 0xf97316, 0xdc2626],
  },
  cyber: {
    id: 'cyber',
    label: 'Neon Cyber Void',
    skyTop: 0x090420,
    skyBottom: 0x312e81,
    fogColor: 0x1e1b4b,
    fogNear: 22,
    fogFar: 74,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 2.2,
    hemiSky: 0x22d3ee,
    hemiGround: 0xc026d3,
    hemiIntensity: 1.0,
    bridgeDeckBase: '#1e293b',
    bridgePlankAlt: '#0f172a',
    bridgeTrimHex: 0x0ea5e9,
    cautionA: '#22d3ee',
    cautionB: '#e879f9',
    pillarHex: 0x0f172a,
    pillarAccentHex: 0x22d3ee,
    abyssKind: 'cyber',
    splashColors: [0x22d3ee, 0xe879f9, 0x818cf8],
  },
  sunset: {
    id: 'sunset',
    label: 'Golden Sunset',
    skyTop: 0x7c3aed,
    skyBottom: 0xfdba74,
    fogColor: 0xfb923c,
    fogNear: 24,
    fogFar: 78,
    keyLightColor: 0xffedd5,
    keyLightIntensity: 2.45,
    hemiSky: 0xf472b6,
    hemiGround: 0x78350f,
    hemiIntensity: 1.1,
    bridgeDeckBase: '#b45309',
    bridgePlankAlt: '#92400e',
    bridgeTrimHex: 0xf59e0b,
    cautionA: '#fde047',
    cautionB: '#7c2d12',
    pillarHex: 0xfef3c7,
    pillarAccentHex: 0xf59e0b,
    abyssKind: 'sunset',
    splashColors: [0xfef08a, 0xfb923c, 0xf472b6],
  },
};

export const THEME_ORDER: readonly ArenaThemeId[] = ['sky', 'lava', 'cyber', 'sunset'];

export function getArenaTheme(round: number): ArenaThemeConfig {
  const idx = (Math.max(1, Math.floor(round)) - 1) % THEME_ORDER.length;
  return ARENA_THEMES[THEME_ORDER[idx]];
}

export interface ChargeEvaluation {
  zone: 'weak' | 'solid' | 'critical' | 'max';
  isCritical: boolean;
  isMaxPower: boolean;
  forceMult: number;
  label: string;
}

export const SWEET_SPOT_MIN = 0.72;
export const SWEET_SPOT_MAX = 0.9;
export const MAX_POWER_MIN = 0.9;

export function evaluateCharge(charge: number): ChargeEvaluation {
  const c = Math.max(0, Math.min(1, charge));
  if (c >= MAX_POWER_MIN) {
    return { zone: 'max', isCritical: true, isMaxPower: true, forceMult: 1.55, label: 'MAX POWER!' };
  }
  if (c >= SWEET_SPOT_MIN) {
    return { zone: 'critical', isCritical: true, isMaxPower: false, forceMult: 1.32, label: 'CRITICAL SLAP!' };
  }
  if (c >= 0.42) {
    return { zone: 'solid', isCritical: false, isMaxPower: false, forceMult: 0.78 + (c - 0.42) * 0.7, label: 'NICE SLAP!' };
  }
  return { zone: 'weak', isCritical: false, isMaxPower: false, forceMult: 0.38 + c * 0.7, label: 'BOOP' };
}

export interface RoundRewardBreakdown {
  baseKo: number;
  waveBonus: number;
  criticalBonus: number;
  dodgeBonus: number;
  bossBonus: number;
  subtotal: number;
  multiplier: number;
  doubleBuffApplied: boolean;
  total: number;
}

export function calculateRoundRewards(params: {
  round: number;
  isBoss: boolean;
  criticalHits: number;
  cleanDodges: number;
  coinMultLevel: number;
  doubleNextWin: boolean;
}): RoundRewardBreakdown {
  const baseKo = 25;
  const waveBonus = Math.max(0, Math.floor(params.round)) * 5;
  const criticalBonus = Math.max(0, Math.floor(params.criticalHits)) * 10;
  const dodgeBonus = Math.max(0, Math.floor(params.cleanDodges)) * 5;
  const bossBonus = params.isBoss ? 100 : 0;
  const subtotal = baseKo + waveBonus + criticalBonus + dodgeBonus + bossBonus;
  const baseMult = 1 + (Math.max(1, Math.min(5, params.coinMultLevel)) - 1) * 0.2;
  const multiplier = params.doubleNextWin ? baseMult * 2 : baseMult;
  return {
    baseKo,
    waveBonus,
    criticalBonus,
    dodgeBonus,
    bossBonus,
    subtotal,
    multiplier,
    doubleBuffApplied: params.doubleNextWin,
    total: Math.round(subtotal * multiplier),
  };
}

export const BRIDGE_HALF_LENGTH = 9.0; // Z runs from -9 to +9 (end falls off)
export const BRIDGE_HALF_WIDTH = 2.75; // X runs from -2.75 to +2.75 (sides fall off)
export const BRIDGE_DECK_Y = 0;

export function isOffBridge(x: number, z: number, margin = 0.05): boolean {
  return Math.abs(x) > BRIDGE_HALF_WIDTH + margin || Math.abs(z) > BRIDGE_HALF_LENGTH + margin;
}

export const GAME_OVER_QUIPS: readonly string[] = [
  'SLAPPED INTO ORBIT!',
  'BONKED TO THE SHADOW REALM!',
  'GRAVITY WINS AGAIN!',
  'FLYING LESSON: FAILED!',
  'WHO NEEDS A PARACHUTE?',
  'SENT TO THE CLOUDS!',
];

export function pickGameOverQuip(round: number): string {
  return GAME_OVER_QUIPS[Math.abs(Math.floor(round)) % GAME_OVER_QUIPS.length];
}
