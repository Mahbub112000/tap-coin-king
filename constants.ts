import { SpriteConfig } from './utils/helper';
import type { SpriteContentBox } from './SpriteRenderer';

/**
 * Distinct Dark Royal Vault theme palette & UI metrics for Tap Coin King.
 */
export const THEME = {
  bgDeep: '#0d1118',
  bgMid: '#151a24',
  surfaceCard: '#1f2430',
  surfaceElevated: '#262d3d',
  surfaceBorder: '#323c52',
  surfaceBorderGold: '#8c6a24',
  goldPrimary: '#f5b942',
  goldBright: '#ffe07d',
  goldDeep: '#b87812',
  cyanAccent: '#22d3ee',
  cyanBright: '#67e8f9',
  yellowBolt: '#facc15',
  amberAlert: '#f59e0b',
  emeraldSuccess: '#34d399',
  textPrimary: '#f8fafc',
  textMuted: '#94a3b8',
  textDark: '#0b1220',
  fontDisplay: "'Outfit', system-ui, -apple-system, sans-serif",
  fontMono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  cardRadius: '18px',
  buttonRadius: '14px',
};

/**
 * Configuration for the game.
 */
export const CONFIG = {
  // Template-preserved fields
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },

  // GAME group
  title: {
    value: 'Tap Coin King',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // SYSTEM group
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // THEME group
  backgroundColor: {
    value: '#0d1118',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#f5b942',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Outfit', system-ui, -apple-system, sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // AUDIO group
  defaultMusicVolume: {
    value: 0.2,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.6,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Rules group (tunables & progression)
  baseCoinsPerTap: {
    value: 1,
    type: 'number',
    label: 'Base Coins Per Tap',
    group: 'Rules',
  },
  baseXpPerTap: {
    value: 10,
    type: 'number',
    label: 'Base XP Per Tap',
    group: 'Rules',
  },
  maxEnergy: {
    value: 50,
    type: 'number',
    label: 'Max Energy',
    group: 'Rules',
  },
  energyRefillIntervalSec: {
    value: 2,
    type: 'number',
    label: 'Energy Refill Seconds',
    group: 'Rules',
  },
  targetVictoryLevel: {
    value: 20,
    type: 'number',
    label: 'Crown Mastery Level',
    group: 'Rules',
  },
  startingCrownPoints: {
    value: 15,
    type: 'number',
    label: 'Starting Crown Points',
    group: 'Rules',
  },
  crownPointsPerTap: {
    value: 1,
    type: 'number',
    label: 'Crown Points Per Tap',
    group: 'Rules',
  },
  crownPointsPerLevelUp: {
    value: 50,
    type: 'number',
    label: 'Level-Up Crown Bonus',
    group: 'Rules',
  },
  freePackCooldownSec: {
    value: 60,
    type: 'number',
    label: 'Drop Cooldown (s)',
    group: 'Rules',
  },
  xpBaseRequired: {
    value: 50,
    type: 'number',
    label: 'Level 1 XP Needed',
    group: 'Rules',
  },
  xpLevelStep: {
    value: 35,
    type: 'number',
    label: 'XP Increase Per Level',
    group: 'Rules',
  },
  tapPowerBaseCost: {
    value: 25,
    type: 'number',
    label: 'Tap Power Base Cost',
    group: 'Rules',
  },
  tapPowerCostGrowth: {
    value: 1.65,
    type: 'number',
    label: 'Tap Power Cost Growth',
    group: 'Rules',
  },
  autoTapperBaseCost: {
    value: 60,
    type: 'number',
    label: 'Auto-Tapper Base Cost',
    group: 'Rules',
  },
  autoTapperCostGrowth: {
    value: 1.8,
    type: 'number',
    label: 'Auto-Tapper Cost Growth',
    group: 'Rules',
  },
  energyRefillCost: {
    value: 15,
    type: 'number',
    label: 'Energy Refill Cost',
    group: 'Rules',
  },
  comboWindowSec: {
    value: 1.8,
    type: 'number',
    label: 'Combo Window Seconds',
    group: 'Rules',
  },
  comboMaxStreak: {
    value: 999,
    type: 'number',
    label: 'Combo Max Streak',
    group: 'Rules',
  },
  goldenBonusIntervalSec: {
    value: 30,
    type: 'number',
    label: 'Golden Bonus Interval (s)',
    group: 'Rules',
  },
  goldenBonusReward: {
    value: 50,
    type: 'number',
    label: 'Golden Bonus Reward',
    group: 'Rules',
  },
  autoTapperIntervalSec: {
    value: 1,
    type: 'number',
    label: 'Auto-Tapper Interval (s)',
    group: 'Rules',
  },
  dailyCycleHours: {
    value: 24,
    type: 'number',
    label: 'Daily Reward Cycle (h)',
    group: 'Rules',
  },
  assistEnergyRegenFactor: {
    value: 0.7,
    type: 'number',
    label: 'Assist Regen Interval Factor',
    group: 'Rules',
  },
  assistXpMultiplier: {
    value: 1.25,
    type: 'number',
    label: 'Assist XP Multiplier',
    group: 'Rules',
  },
  assistCooldownFactor: {
    value: 0.75,
    type: 'number',
    label: 'Assist Free Drop Factor',
    group: 'Rules',
  },

  // ASSETS group (exact dimensions & aspect ratios from read_assets_metadata)
  assetBgDarkVaultAspectRatio: {
    value: 1.792,
    type: 'number',
    label: 'Vault Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgDarkVaultWidth: {
    value: 1376,
    type: 'number',
    label: 'Vault Background Width',
    group: 'ASSETS',
  },
  assetBgDarkVaultHeight: {
    value: 768,
    type: 'number',
    label: 'Vault Background Height',
    group: 'ASSETS',
  },
  assetCoinSmallAspectRatio: {
    value: 1.001,
    type: 'number',
    label: 'HUD Coin Icon Aspect Ratio',
    group: 'ASSETS',
  },
  assetCoinSmallWidth: {
    value: 28,
    type: 'number',
    label: 'HUD Coin Icon Width',
    group: 'ASSETS',
  },
  assetCoinSmallHeight: {
    value: 28,
    type: 'number',
    label: 'HUD Coin Icon Height',
    group: 'ASSETS',
  },
  assetEnergyBoltAspectRatio: {
    value: 0.618,
    type: 'number',
    label: 'HUD Energy Icon Aspect Ratio',
    group: 'ASSETS',
  },
  assetEnergyBoltWidth: {
    value: 16,
    type: 'number',
    label: 'HUD Energy Icon Width',
    group: 'ASSETS',
  },
  assetEnergyBoltHeight: {
    value: 26,
    type: 'number',
    label: 'HUD Energy Icon Height',
    group: 'ASSETS',
  },
  assetGoldenCoinFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Golden Coin Frame Width',
    group: 'ASSETS',
  },
  assetGoldenCoinFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Golden Coin Frame Height',
    group: 'ASSETS',
  },
  assetGoldenCoinAspectRatio: {
    value: 1.014,
    type: 'number',
    label: 'Golden Coin Content Aspect Ratio',
    group: 'ASSETS',
  },
  assetGoldenCoinDrawWidth: {
    value: 260,
    type: 'number',
    label: 'Golden Coin Draw Width',
    group: 'ASSETS',
  },
  assetGoldenCoinDrawHeight: {
    value: 256,
    type: 'number',
    label: 'Golden Coin Draw Height',
    group: 'ASSETS',
  },
  assetDailyChestFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Daily Chest Frame Width',
    group: 'ASSETS',
  },
  assetDailyChestFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Daily Chest Frame Height',
    group: 'ASSETS',
  },
  assetDailyChestAspectRatio: {
    value: 1.318,
    type: 'number',
    label: 'Daily Chest Content Aspect Ratio',
    group: 'ASSETS',
  },
  assetDailyChestDrawWidth: {
    value: 108,
    type: 'number',
    label: 'Daily Chest Draw Width',
    group: 'ASSETS',
  },
  assetDailyChestDrawHeight: {
    value: 82,
    type: 'number',
    label: 'Daily Chest Draw Height',
    group: 'ASSETS',
  },
  assetCrownBadgeFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Crown Badge Frame Width',
    group: 'ASSETS',
  },
  assetCrownBadgeFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Crown Badge Frame Height',
    group: 'ASSETS',
  },
  assetCrownBadgeAspectRatio: {
    value: 1.648,
    type: 'number',
    label: 'Crown Badge Content Aspect Ratio',
    group: 'ASSETS',
  },
  assetCrownBadgeDrawWidth: {
    value: 36,
    type: 'number',
    label: 'Crown Badge Draw Width',
    group: 'ASSETS',
  },
  assetCrownBadgeDrawHeight: {
    value: 22,
    type: 'number',
    label: 'Crown Badge Draw Height',
    group: 'ASSETS',
  },
  assetLightningPackFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Lightning Pack Frame Width',
    group: 'ASSETS',
  },
  assetLightningPackFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Lightning Pack Frame Height',
    group: 'ASSETS',
  },
  assetLightningPackAspectRatio: {
    value: 0.654,
    type: 'number',
    label: 'Lightning Pack Content Aspect Ratio',
    group: 'ASSETS',
  },
  assetLightningPackDrawWidth: {
    value: 34,
    type: 'number',
    label: 'Lightning Pack Draw Width',
    group: 'ASSETS',
  },
  assetLightningPackDrawHeight: {
    value: 52,
    type: 'number',
    label: 'Lightning Pack Draw Height',
    group: 'ASSETS',
  },
  assetAutoTapperFrameWidth: {
    value: 512,
    type: 'number',
    label: 'Auto-Tapper Gear Frame Width',
    group: 'ASSETS',
  },
  assetAutoTapperFrameHeight: {
    value: 512,
    type: 'number',
    label: 'Auto-Tapper Gear Frame Height',
    group: 'ASSETS',
  },
  assetAutoTapperAspectRatio: {
    value: 1.021,
    type: 'number',
    label: 'Auto-Tapper Gear Content Aspect Ratio',
    group: 'ASSETS',
  },
  assetAutoTapperDrawWidth: {
    value: 50,
    type: 'number',
    label: 'Auto-Tapper Gear Draw Width',
    group: 'ASSETS',
  },
  assetAutoTapperDrawHeight: {
    value: 49,
    type: 'number',
    label: 'Auto-Tapper Gear Draw Height',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const { playgroundConfig } = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], { value });
    }
  }
}

/**
 * Type helper for reading values in game code
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// Sprite metadata exact content boxes from read_assets_metadata
export type SpriteAssetKey =
  | 'golden_tap_coin'
  | 'silver_tap_coin'
  | 'diamond_tap_coin'
  | 'fire_tap_coin'
  | 'daily_reward_chest'
  | 'crown_level_badge'
  | 'lightning_pack_icon'
  | 'auto_tapper_gear';

export const SPRITE_META: Record<
  SpriteAssetKey,
  {
    frameWidth: number;
    frameHeight: number;
    totalFrames: number;
    idleFps: number;
    otherFps: number;
    contentBox: SpriteContentBox;
    anchor: 'grounded' | 'center';
    idlePath: string;
    otherPath: string;
  }
> = {
  golden_tap_coin: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 40, y: 44, width: 432, height: 426 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/golden_tap_coin_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/golden_tap_coin_other.png?v=3',
  },
  silver_tap_coin: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 41, y: 46, width: 431, height: 421 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/silver_tap_coin_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/silver_tap_coin_other.png?v=3',
  },
  diamond_tap_coin: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 42, y: 42, width: 430, height: 429 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/diamond_tap_coin_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/diamond_tap_coin_other.png?v=3',
  },
  fire_tap_coin: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 43, y: 40, width: 422, height: 422 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/fire_tap_coin_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/fire_tap_coin_other.png?v=3',
  },
  daily_reward_chest: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 41, y: 143, width: 431, height: 327 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/daily_reward_chest_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/daily_reward_chest_other.png?v=3',
  },
  crown_level_badge: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 50, y: 114, width: 422, height: 256 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/crown_level_badge_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/crown_level_badge_other.png?v=3',
  },
  lightning_pack_icon: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 124, y: 38, width: 282, height: 431 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/lightning_pack_icon_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/lightning_pack_icon_other.png?v=3',
  },
  auto_tapper_gear: {
    frameWidth: 512,
    frameHeight: 512,
    totalFrames: 16,
    idleFps: 8,
    otherFps: 10,
    contentBox: { x: 41, y: 47, width: 431, height: 422 },
    anchor: 'center',
    idlePath: '/tap-coin-king/assets/images/auto_tapper_gear_idle.png?v=3',
    otherPath: '/tap-coin-king/assets/images/auto_tapper_gear_other.png?v=3',
  },
};

export const BACKGROUND_MUSIC_URL = '/tap-coin-king/assets/audio/bgm_lounge_loop.mp3';

export const ASSETS_MANIFEST: Record<string, string> = {
  bg_dark_vault: '/tap-coin-king/assets/images/bg_dark_vault.png?v=3',
  coin_small_icon: '/tap-coin-king/assets/images/coin_small_icon.png?v=3',
  energy_bolt_icon: '/tap-coin-king/assets/images/energy_bolt_icon.png?v=3',
  golden_tap_coin_idle: '/tap-coin-king/assets/images/golden_tap_coin_idle.png?v=3',
  golden_tap_coin_other: '/tap-coin-king/assets/images/golden_tap_coin_other.png?v=3',
  silver_tap_coin_idle: '/tap-coin-king/assets/images/silver_tap_coin_idle.png?v=3',
  silver_tap_coin_other: '/tap-coin-king/assets/images/silver_tap_coin_other.png?v=3',
  diamond_tap_coin_idle: '/tap-coin-king/assets/images/diamond_tap_coin_idle.png?v=3',
  diamond_tap_coin_other: '/tap-coin-king/assets/images/diamond_tap_coin_other.png?v=3',
  fire_tap_coin_idle: '/tap-coin-king/assets/images/fire_tap_coin_idle.png?v=3',
  fire_tap_coin_other: '/tap-coin-king/assets/images/fire_tap_coin_other.png?v=3',
  daily_reward_chest_idle: '/tap-coin-king/assets/images/daily_reward_chest_idle.png?v=3',
  daily_reward_chest_other: '/tap-coin-king/assets/images/daily_reward_chest_other.png?v=3',
  crown_level_badge_idle: '/tap-coin-king/assets/images/crown_level_badge_idle.png?v=3',
  crown_level_badge_other: '/tap-coin-king/assets/images/crown_level_badge_other.png?v=3',
  lightning_pack_icon_idle: '/tap-coin-king/assets/images/lightning_pack_icon_idle.png?v=3',
  lightning_pack_icon_other: '/tap-coin-king/assets/images/lightning_pack_icon_other.png?v=3',
  auto_tapper_gear_idle: '/tap-coin-king/assets/images/auto_tapper_gear_idle.png?v=3',
  auto_tapper_gear_other: '/tap-coin-king/assets/images/auto_tapper_gear_other.png?v=3',
};

export type CoinSkinId = 'gold' | 'silver' | 'diamond' | 'fire';

export interface CoinSkinDef {
  id: CoinSkinId;
  name: string;
  tagline: string;
  coinCost: number;
  spriteKey: 'golden_tap_coin' | 'silver_tap_coin' | 'diamond_tap_coin' | 'fire_tap_coin';
  glowRgba: string;
  rayRgba: string;
  rippleColor: string;
  pillBorder: string;
  pillText: string;
  popupColor: string;
  sparkPalette: string[];
  accentHex: string;
  cardBorderClass: string;
}

export const COIN_SKINS: readonly CoinSkinDef[] = [
  {
    id: 'gold',
    name: 'Royal Gold',
    tagline: 'Classic golden crown emblem',
    coinCost: 0,
    spriteKey: 'golden_tap_coin',
    glowRgba: 'rgba(250, 204, 21, ',
    rayRgba: 'rgba(255, 214, 102, ',
    rippleColor: '#ffe07d',
    pillBorder: '#ffe07d',
    pillText: '#ffe07d',
    popupColor: '#ffe07d',
    sparkPalette: ['#ffe07d', '#f5b942', '#facc15'],
    accentHex: '#f5b942',
    cardBorderClass: 'border-amber-400/45',
  },
  {
    id: 'silver',
    name: 'Silver Crown',
    tagline: 'Polished ice-platinum gleam',
    coinCost: 300,
    spriteKey: 'silver_tap_coin',
    glowRgba: 'rgba(203, 213, 225, ',
    rayRgba: 'rgba(226, 232, 240, ',
    rippleColor: '#e2e8f0',
    pillBorder: '#cbd5e1',
    pillText: '#f1f5f9',
    popupColor: '#f1f5f9',
    sparkPalette: ['#ffffff', '#e2e8f0', '#94a3b8', '#bae6fd'],
    accentHex: '#cbd5e1',
    cardBorderClass: 'border-slate-300/45',
  },
  {
    id: 'diamond',
    name: 'Diamond Prism',
    tagline: 'Electric cyan crystal facets',
    coinCost: 1200,
    spriteKey: 'diamond_tap_coin',
    glowRgba: 'rgba(34, 211, 238, ',
    rayRgba: 'rgba(103, 232, 249, ',
    rippleColor: '#67e8f9',
    pillBorder: '#67e8f9',
    pillText: '#a5f3fc',
    popupColor: '#67e8f9',
    sparkPalette: ['#a5f3fc', '#67e8f9', '#22d3ee', '#e0f2fe', '#ffffff'],
    accentHex: '#22d3ee',
    cardBorderClass: 'border-cyan-400/50',
  },
  {
    id: 'fire',
    name: 'Molten Fire',
    tagline: 'Forged magma & rising embers',
    coinCost: 3000,
    spriteKey: 'fire_tap_coin',
    glowRgba: 'rgba(249, 115, 22, ',
    rayRgba: 'rgba(251, 146, 60, ',
    rippleColor: '#fb923c',
    pillBorder: '#fb923c',
    pillText: '#fed7aa',
    popupColor: '#fdba74',
    sparkPalette: ['#fef08a', '#fb923c', '#f97316', '#ef4444', '#dc2626'],
    accentHex: '#f97316',
    cardBorderClass: 'border-orange-500/55',
  },
];

export type SpinPrizeKind = 'coins' | 'energy' | 'tapPower';

export interface SpinWheelSliceDef {
  id: string;
  label: string;
  shortLabel: string;
  kind: SpinPrizeKind;
  amount: number;
  weight: number;
  bgColor: string;
  accentColor: string;
  textColor: string;
}

export const SPIN_WHEEL_SLICES: readonly SpinWheelSliceDef[] = [
  {
    id: 'coins_50',
    label: '50 Coins',
    shortLabel: '50',
    kind: 'coins',
    amount: 50,
    weight: 22,
    bgColor: '#1e293b',
    accentColor: '#f5b942',
    textColor: '#fde68a',
  },
  {
    id: 'full_energy_1',
    label: 'Full Energy',
    shortLabel: 'FULL',
    kind: 'energy',
    amount: 100,
    weight: 16,
    bgColor: '#0e3746',
    accentColor: '#22d3ee',
    textColor: '#a5f3fc',
  },
  {
    id: 'coins_150',
    label: '150 Coins',
    shortLabel: '150',
    kind: 'coins',
    amount: 150,
    weight: 16,
    bgColor: '#2a2417',
    accentColor: '#facc15',
    textColor: '#fef08a',
  },
  {
    id: 'tap_power_1',
    label: '+1 Tap Power',
    shortLabel: '+1 PWR',
    kind: 'tapPower',
    amount: 1,
    weight: 8,
    bgColor: '#3b1d2e',
    accentColor: '#f472b6',
    textColor: '#fbcfe8',
  },
  {
    id: 'coins_100',
    label: '100 Coins',
    shortLabel: '100',
    kind: 'coins',
    amount: 100,
    weight: 18,
    bgColor: '#1b263b',
    accentColor: '#fbbf24',
    textColor: '#fde68a',
  },
  {
    id: 'coins_300',
    label: '300 Coins',
    shortLabel: '300',
    kind: 'coins',
    amount: 300,
    weight: 7,
    bgColor: '#362314',
    accentColor: '#fb923c',
    textColor: '#fed7aa',
  },
  {
    id: 'full_energy_2',
    label: 'Full Energy',
    shortLabel: 'FULL',
    kind: 'energy',
    amount: 100,
    weight: 10,
    bgColor: '#112f38',
    accentColor: '#34d399',
    textColor: '#a7f3d0',
  },
  {
    id: 'coins_500',
    label: '500 Coins',
    shortLabel: '500',
    kind: 'coins',
    amount: 500,
    weight: 3,
    bgColor: '#3f2c0d',
    accentColor: '#ffe07d',
    textColor: '#fffbeb',
  },
];

export type MissionMetric = 'taps' | 'coins' | 'combo';

export interface DailyMissionDef {
  id: string;
  title: string;
  target: number;
  rewardCoins: number;
  metric: MissionMetric;
}

export const DAILY_MISSIONS: readonly DailyMissionDef[] = [
  {
    id: 'tap_500',
    title: 'Tap 500 times',
    target: 500,
    rewardCoins: 250,
    metric: 'taps',
  },
  {
    id: 'earn_1000',
    title: 'Earn 1000 coins',
    target: 1000,
    rewardCoins: 400,
    metric: 'coins',
  },
  {
    id: 'combo_x3',
    title: 'Reach combo x3',
    target: 3,
    rewardCoins: 200,
    metric: 'combo',
  },
];

export interface CoinPackDef {
  id: string;
  label: string;
  coins: number;
  crownCost: number;
  xp: number;
}

export const COIN_PACKS: readonly CoinPackDef[] = [
  {
    id: 'pack_5',
    label: '5 Coin',
    coins: 5,
    crownCost: 5,
    xp: 20,
  },
  {
    id: 'pack_99',
    label: '99 Coin Pack',
    coins: 99,
    crownCost: 100,
    xp: 60,
  },
  {
    id: 'pack_200',
    label: '200 Coin',
    coins: 200,
    crownCost: 200,
    xp: 110,
  },
  {
    id: 'pack_500',
    label: '500 Coin',
    coins: 500,
    crownCost: 500,
    xp: 180,
  },
  {
    id: 'pack_1500',
    label: '1500 Coin',
    coins: 1500,
    crownCost: 1500,
    xp: 320,
  },
  {
    id: 'pack_2500',
    label: '2500 Coin',
    coins: 2500,
    crownCost: 2500,
    xp: 500,
  },
];

export interface DailyRewardDef {
  day: number;
  coins: number;
  crownPoints: number;
  energyRestore: number;
  bonusXp: number;
}

export const DAILY_REWARDS: readonly DailyRewardDef[] = [
  { day: 1, coins: 25, crownPoints: 15, energyRestore: 25, bonusXp: 25 },
  { day: 2, coins: 50, crownPoints: 25, energyRestore: 35, bonusXp: 40 },
  { day: 3, coins: 90, crownPoints: 40, energyRestore: 50, bonusXp: 65 },
  { day: 4, coins: 150, crownPoints: 60, energyRestore: 50, bonusXp: 100 },
  { day: 5, coins: 250, crownPoints: 90, energyRestore: 50, bonusXp: 150 },
  { day: 6, coins: 400, crownPoints: 130, energyRestore: 50, bonusXp: 220 },
  { day: 7, coins: 750, crownPoints: 220, energyRestore: 50, bonusXp: 350 },
];

export const STORAGE_KEY = 'tap_coin_king_save_v1';
export const MAX_HISTORY_ENTRIES = 80;

export function getXpForLevel(level: number): number {
  const base = getConfig('xpBaseRequired');
  const step = getConfig('xpLevelStep');
  return Math.max(20, Math.round(base + (Math.max(1, level) - 1) * step));
}

export function getTapPowerCost(currentRank: number): number {
  const base = getConfig('tapPowerBaseCost');
  const growth = getConfig('tapPowerCostGrowth');
  return Math.max(1, Math.round(base * Math.pow(growth, currentRank)));
}

export function getAutoTapperCost(currentRank: number): number {
  const base = getConfig('autoTapperBaseCost');
  const growth = getConfig('autoTapperCostGrowth');
  return Math.max(1, Math.round(base * Math.pow(growth, currentRank)));
}

export function getComboMultiplier(streak: number): 1 | 2 | 3 | 5 {
  if (streak >= 45) return 5;
  if (streak >= 25) return 3;
  if (streak >= 10) return 2;
  return 1;
}

export function getNextComboThreshold(streak: number): number {
  if (streak < 10) return 10;
  if (streak < 25) return 25;
  if (streak < 45) return 45;
  return 45;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMsUntilNextLocalMidnight(nowTs: number = Date.now()): number {
  const now = new Date(nowTs);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - nowTs);
}

export function formatHmsCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface RivalLeaderboardEntry {
  id: string;
  name: string;
  level: number;
  totalCoins: number;
}

export const LEADERBOARD_RIVALS: readonly RivalLeaderboardEntry[] = [
  { id: 'rival_crownspark', name: 'CrownSpark', level: 24, totalCoins: 45200 },
  { id: 'rival_goldrush', name: 'GoldRush', level: 21, totalCoins: 34800 },
  { id: 'rival_vaultace', name: 'VaultAce', level: 19, totalCoins: 26500 },
  { id: 'rival_pixelking', name: 'PixelKing', level: 17, totalCoins: 19800 },
  { id: 'rival_novatap', name: 'NovaTap', level: 15, totalCoins: 14400 },
  { id: 'rival_prismlord', name: 'PrismLord', level: 13, totalCoins: 10200 },
  { id: 'rival_blazecoin', name: 'BlazeCoin', level: 11, totalCoins: 7100 },
  { id: 'rival_starchaser', name: 'StarChaser', level: 9, totalCoins: 4650 },
  { id: 'rival_amberglow', name: 'AmberGlow', level: 7, totalCoins: 2800 },
  { id: 'rival_turbotap', name: 'TurboTap', level: 5, totalCoins: 1550 },
  { id: 'rival_cobaltzen', name: 'CobaltZen', level: 4, totalCoins: 820 },
  { id: 'rival_mintpulse', name: 'MintPulse', level: 2, totalCoins: 350 },
];
