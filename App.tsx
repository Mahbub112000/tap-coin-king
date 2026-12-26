// tslint:disable
/* eslint-disable */
import {
  Activity,
  ArrowLeft,
  Clock,
  HelpCircle,
  Home,
  Menu,
  Package,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ASSETS_MANIFEST,
  BACKGROUND_MUSIC_URL,
  COIN_PACKS,
  COIN_SKINS,
  CoinPackDef,
  CoinSkinDef,
  CoinSkinId,
  DAILY_MISSIONS,
  DAILY_REWARDS,
  formatHmsCountdown,
  getAutoTapperCost,
  getComboMultiplier,
  getConfig,
  getLocalDateKey,
  getMsUntilNextLocalMidnight,
  getNextComboThreshold,
  getTapPowerCost,
  getXpForLevel,
  LEADERBOARD_RIVALS,
  MAX_HISTORY_ENTRIES,
  SPIN_WHEEL_SLICES,
  SpinWheelSliceDef,
  SPRITE_META,
  STORAGE_KEY,
  THEME,
} from './constants';
import { SpriteIcon } from './SpriteIcon';
import {
  SpriteActionConfig,
  SpriteAnimationState,
  SpriteRenderer,
} from './SpriteRenderer';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  clamp,
  createFixedStepper,
  gameAudio,
  GameState,
  MenuOverlay,
  Overlay,
  useAssets,
  useAutoFocus,
  useInput,
  useIsMobile,
  usePageVisibility,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

type ActiveView = 'HOME' | 'SHOP' | 'HISTORY';
type ShopTab = 'packs' | 'skins';
type HistoryCategory =
  | 'pack'
  | 'upgrade'
  | 'refill'
  | 'daily'
  | 'level'
  | 'bonus'
  | 'spin'
  | 'mission'
  | 'skin';
type HistoryFilter = 'all' | 'pack' | 'upgrade' | 'bonus' | 'daily' | 'level';

interface HistoryEntry {
  id: string;
  ts: number;
  category: HistoryCategory;
  title: string;
  detail: string;
  coinDelta?: number;
  xpDelta?: number;
  crownDelta?: number;
  iconType?: 'lightning' | 'coin' | 'energy' | 'gear' | 'chest' | 'crown';
}

interface DailyMissionsState {
  dateKey: string;
  taps: number;
  coinsEarned: number;
  bestCombo: number;
  claimedIds: string[];
}

interface PersistedSave {
  coins: number;
  crownPoints: number;
  lifetimeCoins: number;
  totalCoinsEarned?: number;
  level: number;
  xp: number;
  energy: number;
  lastEnergyUpdate: number;
  lastEnergyTs?: number;
  claimedPackIds: string[];
  claimedMilestoneIds?: string[];
  tapPowerLevel: number;
  tapPowerRank?: number;
  autoTapperLevel: number;
  autoTapperRank?: number;
  dailyStreak: number;
  dailyStreakDay?: number;
  lastDailyClaimDate: string;
  lastDailyClaimTs: number;
  lastSpinDate: string;
  dailyMissions: DailyMissionsState;
  unlockedSkins: CoinSkinId[];
  equippedSkin: CoinSkinId;
  bestComboEver: number;
  history: HistoryEntry[];
  victoryCelebrated: boolean;
  endlessMode: boolean;
  totalTaps: number;
  score: number;
  soundEnabled?: boolean;
  vibrationEnabled?: boolean;
  hasSeenHowToPlay?: boolean;
  playerName?: string;
}

interface RankedLeaderboardRow {
  id: string;
  name: string;
  level: number;
  totalCoins: number;
  isPlayer: boolean;
  rank: number;
}

interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  subText?: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  rotation: number;
  vRot: number;
  shape: 'diamond' | 'circle' | 'confetti' | 'ember';
}

interface RippleRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface GoldenBonusCoinState {
  active: boolean;
  dir: 1 | -1;
  progress: number;
  duration: number;
  x: number;
  y: number;
  baseY: number;
  amp: number;
  freq: number;
  phase: number;
  trailAccum: number;
  anim: SpriteAnimationState;
}

interface LevelUpModalData {
  level: number;
  crownBonus: number;
  energyBonus: number;
}

function buildSpriteConfigs(
  key: keyof typeof SPRITE_META
): Record<string, SpriteActionConfig> {
  const m = SPRITE_META[key];
  return {
    idle: {
      imageUrl: m.idlePath,
      totalFrames: m.totalFrames,
      frameWidth: m.frameWidth,
      frameHeight: m.frameHeight,
      fps: m.idleFps,
      loop: true,
      contentBox: m.contentBox,
      anchor: m.anchor,
    },
    other: {
      imageUrl: m.otherPath,
      totalFrames: m.totalFrames,
      frameWidth: m.frameWidth,
      frameHeight: m.frameHeight,
      fps: m.otherFps,
      loop: true,
      contentBox: m.contentBox,
      anchor: m.anchor,
    },
  };
}

const GOLDEN_COIN_CONFIGS = buildSpriteConfigs('golden_tap_coin');
const SILVER_COIN_CONFIGS = buildSpriteConfigs('silver_tap_coin');
const DIAMOND_COIN_CONFIGS = buildSpriteConfigs('diamond_tap_coin');
const FIRE_COIN_CONFIGS = buildSpriteConfigs('fire_tap_coin');
const DAILY_CHEST_CONFIGS = buildSpriteConfigs('daily_reward_chest');
const CROWN_BADGE_CONFIGS = buildSpriteConfigs('crown_level_badge');
const LIGHTNING_PACK_CONFIGS = buildSpriteConfigs('lightning_pack_icon');
const AUTO_TAPPER_CONFIGS = buildSpriteConfigs('auto_tapper_gear');

const SKIN_SPRITE_CONFIGS: Record<
  CoinSkinId,
  Record<string, SpriteActionConfig>
> = {
  gold: GOLDEN_COIN_CONFIGS,
  silver: SILVER_COIN_CONFIGS,
  diamond: DIAMOND_COIN_CONFIGS,
  fire: FIRE_COIN_CONFIGS,
};

function getCoinSkinDef(id: CoinSkinId): CoinSkinDef {
  return COIN_SKINS.find((s) => s.id === id) ?? COIN_SKINS[0];
}

function createFreshDailyMissions(
  dateKey: string = getLocalDateKey()
): DailyMissionsState {
  return {
    dateKey,
    taps: 0,
    coinsEarned: 0,
    bestCombo: 1,
    claimedIds: [],
  };
}

function sanitizeDailyMissions(
  raw: unknown,
  todayKey: string = getLocalDateKey()
): DailyMissionsState {
  if (!raw || typeof raw !== 'object') return createFreshDailyMissions(todayKey);
  const candidate = raw as Partial<DailyMissionsState>;
  if (candidate.dateKey !== todayKey) return createFreshDailyMissions(todayKey);
  return {
    dateKey: todayKey,
    taps:
      typeof candidate.taps === 'number' && Number.isFinite(candidate.taps)
        ? Math.max(0, Math.floor(candidate.taps))
        : 0,
    coinsEarned:
      typeof candidate.coinsEarned === 'number' &&
      Number.isFinite(candidate.coinsEarned)
        ? Math.max(0, Math.floor(candidate.coinsEarned))
        : 0,
    bestCombo:
      typeof candidate.bestCombo === 'number' &&
      Number.isFinite(candidate.bestCombo)
        ? Math.max(1, Math.floor(candidate.bestCombo))
        : 1,
    claimedIds: Array.isArray(candidate.claimedIds)
      ? candidate.claimedIds.filter((x): x is string => typeof x === 'string')
      : [],
  };
}

function isValidSkinId(val: unknown): val is CoinSkinId {
  return val === 'gold' || val === 'silver' || val === 'diamond' || val === 'fire';
}

function formatNumber(n: number): string {
  const safe = Number.isFinite(n) ? Math.floor(n) : 0;
  return safe.toLocaleString('en-US');
}

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return `${h}:${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  }
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}:${rem.toString().padStart(2, '0')}` : `${rem}s`;
}

function formatClockTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

function loadSave(): Partial<PersistedSave> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSave>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function saveToStorage(data: PersistedSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

function makeHistoryEntry(
  category: HistoryCategory,
  title: string,
  detail: string,
  coinDelta?: number,
  xpDelta?: number,
  crownDelta?: number,
  iconType?: HistoryEntry['iconType']
): HistoryEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    category,
    title,
    detail,
    coinDelta,
    xpDelta,
    crownDelta,
    iconType,
  };
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  width: number,
  height: number
): void {
  if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.max(10, Math.min(width, height) * 0.05),
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    grad.addColorStop(0, '#2a2417');
    grad.addColorStop(0.5, THEME.bgMid);
    grad.addColorStop(1, THEME.bgDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const viewRatio = width / Math.max(1, height);
  let drawW = width;
  let drawH = height;
  let offsetX = 0;
  let offsetY = 0;
  if (viewRatio > imgRatio) {
    drawW = width;
    drawH = width / imgRatio;
    offsetY = (height - drawH) * 0.5;
  } else {
    drawH = height;
    drawW = height * imgRatio;
    offsetX = (width - drawW) * 0.5;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draw radial flickering fire aura directly around the central TAP coin
 * when combo multiplier >= x2 (scales dramatically x2 -> x3 -> x5).
 */
function drawComboFireEffect(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  coinRadius: number,
  multiplier: 1 | 2 | 3 | 5,
  time: number,
  energyRatio: number
): void {
  if (multiplier < 2) return;

  const isX5 = multiplier >= 5;
  const isX3 = multiplier >= 3;
  const pulse = 1 + Math.sin(time * (isX5 ? 14 : isX3 ? 10 : 7)) * (isX5 ? 0.065 : 0.04);

  const innerR = coinRadius * 0.94;
  const baseFlameLen = coinRadius * (isX5 ? 0.54 : isX3 ? 0.38 : 0.24) * pulse;
  const tongueCount = isX5 ? 26 : isX3 ? 20 : 14;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer radiant heat halo
  const haloR = coinRadius * (isX5 ? 1.98 : isX3 ? 1.72 : 1.52) * pulse;
  const halo = ctx.createRadialGradient(
    0,
    0,
    Math.max(1, coinRadius * 0.72),
    0,
    0,
    Math.max(2, haloR)
  );
  if (isX5) {
    halo.addColorStop(0, 'rgba(255, 232, 128, 0.58)');
    halo.addColorStop(0.32, 'rgba(249, 115, 22, 0.44)');
    halo.addColorStop(0.68, 'rgba(220, 38, 38, 0.24)');
    halo.addColorStop(1, 'rgba(220, 38, 38, 0)');
  } else if (isX3) {
    halo.addColorStop(0, 'rgba(254, 215, 102, 0.44)');
    halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.28)');
    halo.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    halo.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
    halo.addColorStop(0.55, 'rgba(245, 158, 11, 0.2)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, haloR), 0, Math.PI * 2);
  ctx.fill();

  // Vortex swirl ring for x5
  if (isX5) {
    ctx.save();
    ctx.rotate(time * 2.8);
    for (let s = 0; s < 3; s++) {
      const a0 = (s * Math.PI * 2) / 3;
      ctx.strokeStyle =
        s % 2 === 0
          ? 'rgba(254, 240, 138, 0.55)'
          : 'rgba(239, 68, 68, 0.52)';
      ctx.lineWidth = Math.max(3, coinRadius * 0.05);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, coinRadius * 1.18), a0, a0 + 1.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Flickering outer crimson/orange flame tongues
  const spinOffset = time * (isX5 ? 1.9 : isX3 ? 1.1 : 0.65);
  for (let i = 0; i < tongueCount; i++) {
    const a = (Math.PI * 2 * i) / tongueCount + spinOffset * (i % 2 === 0 ? 1 : -0.45);
    const wave =
      0.6 +
      0.4 * Math.sin(time * (9 + (i % 5) * 1.7) + i * 2.3);
    const upwardBias = Math.max(0, -Math.sin(a)) * (isX5 ? 0.42 : isX3 ? 0.28 : 0.16);
    const len = baseFlameLen * (wave + upwardBias) * (0.75 + 0.25 * energyRatio);
    const halfSpread = (Math.PI / tongueCount) * (isX5 ? 1.12 : 0.96);

    const bx1 = Math.cos(a - halfSpread) * innerR;
    const by1 = Math.sin(a - halfSpread) * innerR;
    const bx2 = Math.cos(a + halfSpread) * innerR;
    const by2 = Math.sin(a + halfSpread) * innerR;
    const tipAngle = a + Math.sin(time * 12 + i * 1.7) * 0.1;
    const tx = Math.cos(tipAngle) * (innerR + len);
    const ty = Math.sin(tipAngle) * (innerR + len) - (isX5 ? 8 : 4);

    const fg = ctx.createLinearGradient(
      Math.cos(a) * innerR,
      Math.sin(a) * innerR,
      tx,
      ty
    );
    if (isX5) {
      fg.addColorStop(0, 'rgba(255, 250, 200, 0.92)');
      fg.addColorStop(0.35, 'rgba(251, 146, 60, 0.85)');
      fg.addColorStop(0.75, 'rgba(220, 38, 38, 0.65)');
      fg.addColorStop(1, 'rgba(185, 28, 28, 0)');
    } else if (isX3) {
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.82)');
      fg.addColorStop(0.5, 'rgba(249, 115, 22, 0.66)');
      fg.addColorStop(1, 'rgba(234, 88, 12, 0)');
    } else {
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.68)');
      fg.addColorStop(0.6, 'rgba(245, 158, 11, 0.45)');
      fg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }

    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(bx1, by1);
    ctx.quadraticCurveTo(
      Math.cos(a - halfSpread * 0.35) * (innerR + len * 0.55),
      Math.sin(a - halfSpread * 0.35) * (innerR + len * 0.55),
      tx,
      ty
    );
    ctx.quadraticCurveTo(
      Math.cos(a + halfSpread * 0.35) * (innerR + len * 0.55),
      Math.sin(a + halfSpread * 0.35) * (innerR + len * 0.55),
      bx2,
      by2
    );
    ctx.closePath();
    ctx.fill();
  }

  // Hot glowing rim ring directly hugging the coin edge
  ctx.strokeStyle = isX5
    ? 'rgba(255, 237, 160, 0.92)'
    : isX3
    ? 'rgba(251, 146, 60, 0.82)'
    : 'rgba(250, 204, 21, 0.68)';
  ctx.lineWidth = Math.max(2.5, coinRadius * (isX5 ? 0.055 : isX3 ? 0.04 : 0.028));
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, coinRadius * 1.01), 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Dedicated full-screen Canvas confetti overlay rendered during Level Up celebrations.
 */
function LevelUpConfettiCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = [
      '#ffe07d',
      '#f5b942',
      '#22d3ee',
      '#67e8f9',
      '#facc15',
      '#f472b6',
      '#fb7185',
      '#34d399',
      '#ffffff',
    ];

    const w = window.innerWidth;
    const h = window.innerHeight;
    const pieces = Array.from({ length: 95 }, (_, i) => {
      const fromTop = i < 65;
      return {
        x: fromTop ? Math.random() * w : w * 0.5 + (Math.random() - 0.5) * 90,
        y: fromTop ? -20 - Math.random() * h * 0.4 : h * 0.42,
        vx: fromTop
          ? (Math.random() - 0.5) * 95
          : (Math.random() - 0.5) * 440,
        vy: fromTop
          ? 120 + Math.random() * 190
          : -280 - Math.random() * 260,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 11,
        swayPhase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length],
        life: 0,
      };
    });

    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.life += dt;
        p.vy += 290 * dt;
        p.vx *= 1 - 0.25 * dt;
        p.x += (p.vx + Math.sin(p.life * 4 + p.swayPhase) * 35) * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        const alpha = clamp(1 - Math.max(0, (p.life - 2.6) / 1.8), 0, 1);
        if (alpha <= 0 || p.y > ch + 40) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.scale(1, Math.cos(p.life * 6 + p.swayPhase));
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 54 }}
      aria-hidden="true"
    />
  );
}

/**
 * Crisp inline SVG Flame emblem for Combo Badge.
 */
function FlameBadgeIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true">
      <path d="M12.5 2.2c.3 3.1-1.9 4.7-3 6.3-.9 1.3-1.2 2.5-.8 3.8-.9-.6-1.5-1.6-1.6-2.8-1.9 1.8-3 4.3-2.9 6.8.2 3.3 3.1 5.7 7.1 5.7 4.4 0 7.6-2.9 7.6-7.2 0-3.3-1.9-6.6-4.2-9-.6-.6-1.4-2.1-2.2-3.6zm-.8 16.9c-2 0-3.4-1.2-3.5-2.9 0-1.2.6-2.3 1.7-3.2.2 1.2.8 1.9 1.6 2.3.1-1.4.8-2.6 2-3.7 1.3 1.4 2.1 3.1 2.1 4.6 0 1.8-1.6 2.9-3.9 2.9z" />
    </svg>
  );
}

/**
 * Crisp inline SVG Vibration phone haptic icon.
 */
function VibrateIcon({
  enabled,
  className = '',
}: {
  enabled: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true">
      <rect x="8" y="4" width="8" height="16" rx="2" />
      {enabled ? (
        <>
          <path d="M5 8.5l-1.5 1.75L5 12l-1.5 1.75L5 15.5" />
          <path d="M19 8.5l1.5 1.75L19 12l1.5 1.75L19 15.5" />
        </>
      ) : (
        <path d="M4 4l16 16" />
      )}
    </svg>
  );
}

/**
 * Crisp inline SVG pencil icon for Player Name editor.
 */
function EditPencilIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

/**
 * Crisp animated pill switch for Settings toggles.
 */
function TogglePill({
  enabled,
  activeColor = '#22d3ee',
}: {
  enabled: boolean;
  activeColor?: string;
}) {
  return (
    <span
      className="relative inline-flex items-center w-11 h-6 rounded-full border transition-colors duration-200 shrink-0"
      style={{
        backgroundColor: enabled ? activeColor : '#283042',
        borderColor: enabled ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.14)',
      }}
      aria-hidden="true">
      <span
        className="w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200"
        style={{
          transform: enabled ? 'translateX(22px)' : 'translateX(3px)',
        }}
      />
    </span>
  );
}

/**
 * Crisp inline SVG Spin Wheel icon for compact shortcut button.
 */
function WheelIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <path d="M12 3v6.8M12 14.2V21M3 12h6.8M14.2 12H21M5.6 5.6l4.8 4.8M13.6 13.6l4.8 4.8M18.4 5.6l-4.8 4.8M10.4 13.6l-4.8 4.8" />
    </svg>
  );
}

/**
 * Crisp inline SVG Checklist/Missions icon.
 */
function MissionsIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.5 10.5l1.6 1.6 3.4-3.4" />
      <path d="M8.5 16h7" />
    </svg>
  );
}

/**
 * Segmented SVG prize wheel for Daily Free Spin.
 */
function PrizeWheelSvg({ rotationDeg }: { rotationDeg: number }) {
  const num = SPIN_WHEEL_SLICES.length;
  const sliceAngle = 360 / num;
  const r = 132;
  const cx = 150;
  const cy = 150;

  return (
    <div className="relative w-[228px] h-[228px] sm:w-[258px] sm:h-[258px] [@media(max-height:450px)]:w-[176px] [@media(max-height:450px)]:h-[176px] shrink-0 select-none">
      {/* Top Pointer Peg */}
      <div
        className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
        style={{
          filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
        }}>
        <svg width="28" height="30" viewBox="0 0 28 30">
          <path
            d="M14 28L3 7a3 3 0 0 1 2.6-4.5h16.8A3 3 0 0 1 25 7L14 28z"
            fill="#facc15"
            stroke="#0b1220"
            strokeWidth="2.5"
          />
          <circle cx="14" cy="9" r="3" fill="#fffbeb" />
        </svg>
      </div>

      <svg
        viewBox="0 0 300 300"
        className="w-full h-full drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
        {/* Outer Bezel Ring */}
        <circle
          cx={cx}
          cy={cy}
          r={r + 13}
          fill="#111622"
          stroke="#f5b942"
          strokeWidth="4"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r + 4}
          fill="#0b1019"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
        />

        {/* Rotating Segments Group */}
        <g transform={`rotate(${rotationDeg} ${cx} ${cy})`}>
          {SPIN_WHEEL_SLICES.map((slice, i) => {
            const startDeg = i * sliceAngle - 90;
            const endDeg = startDeg + sliceAngle;
            const startRad = (startDeg * Math.PI) / 180;
            const endRad = (endDeg * Math.PI) / 180;
            const x1 = cx + r * Math.cos(startRad);
            const y1 = cy + r * Math.sin(startRad);
            const x2 = cx + r * Math.cos(endRad);
            const y2 = cy + r * Math.sin(endRad);
            const midDeg = startDeg + sliceAngle / 2;
            const midRad = (midDeg * Math.PI) / 180;
            const labelR = r * 0.67;
            const lx = cx + labelR * Math.cos(midRad);
            const ly = cy + labelR * Math.sin(midRad);

            const pathD = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(
              2
            )} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;

            const iconLabel =
              slice.kind === 'coins'
                ? 'COINS'
                : slice.kind === 'energy'
                ? 'ENERGY'
                : 'POWER';

            return (
              <g key={slice.id}>
                <path
                  d={pathD}
                  fill={slice.bgColor}
                  stroke="#0d1118"
                  strokeWidth="2.5"
                />
                {/* Outer colored rim arc on wedge */}
                <path
                  d={`M ${x1.toFixed(2)} ${y1.toFixed(
                    2
                  )} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`}
                  fill="none"
                  stroke={slice.accentColor}
                  strokeWidth="7"
                />
                <g transform={`translate(${lx.toFixed(2)}, ${ly.toFixed(2)}) rotate(${midDeg + 90})`}>
                  <text
                    x="0"
                    y="-4"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={slice.textColor}
                    fontSize="14"
                    fontWeight="900"
                    fontFamily={THEME.fontMono}>
                    {slice.shortLabel}
                  </text>
                  <text
                    x="0"
                    y="12"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={slice.accentColor}
                    fontSize="9"
                    fontWeight="800"
                    fontFamily={THEME.fontDisplay}>
                    {iconLabel}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Decorative rim pegs */}
          {SPIN_WHEEL_SLICES.map((slice, i) => {
            const rad = ((i * sliceAngle - 90) * Math.PI) / 180;
            const px = cx + (r + 1) * Math.cos(rad);
            const py = cy + (r + 1) * Math.sin(rad);
            return (
              <circle
                key={`peg-${slice.id}`}
                cx={px}
                cy={py}
                r="4"
                fill="#ffe07d"
                stroke="#0b1220"
                strokeWidth="1.5"
              />
            );
          })}
        </g>

        {/* Center Royal Hub */}
        <circle
          cx={cx}
          cy={cy}
          r="24"
          fill="#151b26"
          stroke="#f5b942"
          strokeWidth="3.5"
        />
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#ffe07d"
          fontSize="13"
          fontWeight="900"
          fontFamily={THEME.fontDisplay}>
          ★
        </text>
      </svg>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper> | null>(null);
  const isMobile = useIsMobile();

  // --- GLOBAL PAUSE / MENU STATE ---
  const lastCancelRef = useRef(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  const isGameMenuOpenRef = useRef(isGameMenuOpen);
  isGameMenuOpenRef.current = isGameMenuOpen;
  const isHowToPlayOpenRef = useRef(isHowToPlayOpen);
  isHowToPlayOpenRef.current = isHowToPlayOpen;
  const isLeaderboardOpenRef = useRef(isLeaderboardOpen);
  isLeaderboardOpenRef.current = isLeaderboardOpen;

  // --- NAVIGATION & MODAL STATE ---
  const [activeView, setActiveView] = useState<ActiveView>('HOME');
  const activeViewRef = useRef<ActiveView>('HOME');
  activeViewRef.current = activeView;
  const [shopTab, setShopTab] = useState<ShopTab>('packs');

  const [isDailyOpen, setIsDailyOpen] = useState(false);
  const isDailyOpenRef = useRef(isDailyOpen);
  isDailyOpenRef.current = isDailyOpen;

  const [isMissionsOpen, setIsMissionsOpen] = useState(false);
  const isMissionsOpenRef = useRef(isMissionsOpen);
  isMissionsOpenRef.current = isMissionsOpen;

  const [isSpinOpen, setIsSpinOpen] = useState(false);
  const isSpinOpenRef = useRef(isSpinOpen);
  isSpinOpenRef.current = isSpinOpen;

  const [levelUpModal, setLevelUpModal] = useState<LevelUpModalData | null>(null);
  const levelUpModalRef = useRef<LevelUpModalData | null>(null);
  levelUpModalRef.current = levelUpModal;
  const levelUpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activePackModal, setActivePackModal] = useState<{
    pack: CoinPackDef;
    mode: 'confirm' | 'insufficient';
  } | null>(null);
  const activePackModalRef = useRef(activePackModal);
  activePackModalRef.current = activePackModal;

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    tone: 'gold' | 'cyan' | 'amber';
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Spin Wheel animation state
  const [wheelRotation, setWheelRotation] = useState(0);
  const wheelRotationRef = useRef(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const isSpinningRef = useRef(false);
  const [spinResult, setSpinResult] = useState<SpinWheelSliceDef | null>(null);
  const spinRafRef = useRef<number | null>(null);

  // --- PLAYGROUND SDK ---
  const { sdk, isReady } = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const { assets, isReady: assetsReady } = useAssets(ASSETS_MANIFEST);
  const isPageVisible = usePageVisibility();

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;
  const targetVictoryLevel = Math.max(1, getConfig('targetVictoryLevel') as number);
  const maxEnergy = Math.max(1, getConfig('maxEnergy') as number);
  const startingCrownPoints = Math.max(
    0,
    getConfig('startingCrownPoints') as number
  );
  const crownPointsPerTap = Math.max(
    1,
    getConfig('crownPointsPerTap') as number
  );
  const crownPointsPerLevelUp = Math.max(
    0,
    getConfig('crownPointsPerLevelUp') as number
  );

  // Inject expressive Google Fonts, page metadata & crisp modal scale-fade keyframes cleanly
  useEffect(() => {
    document.title = 'Tap Coin King — Casual Idle Clicker';
    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.name = 'description';
      document.head.appendChild(metaDesc);
    }
    metaDesc.content =
      'Tap Coin King is a single-player Casual Idle Clicker game with fiery combos, daily spins, missions, unlockable coin skins, upgrades, and local rankings.';

    const id = 'tap-coin-king-fonts';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@600;700;800&family=Outfit:wght@500;600;700;800;900&display=swap';
      document.head.appendChild(link);
    }
    const styleId = 'tap-coin-king-modal-fx';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        @keyframes tckModalIn {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .tck-modal-in {
          animation: tckModalIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes tckYouPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0.28), inset 0 0 18px rgba(34, 211, 238, 0.08); }
          50% { box-shadow: 0 0 18px 2px rgba(250, 204, 21, 0.26), inset 0 0 22px rgba(34, 211, 238, 0.14); }
        }
        .tck-you-row {
          animation: tckYouPulse 2.6s ease-in-out infinite;
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  // Load persisted save once for initial state hydration (safe migration!)
  const initialSaveRef = useRef<Partial<PersistedSave> | null>(null);
  if (initialSaveRef.current === null) {
    initialSaveRef.current = loadSave() ?? {};
  }

  // Do not remove: Playground save/resume
  const { initialLevel, initialScore, persistenceEnabled, autoStartPending } =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const saved = initialSaveRef.current;
  const startLevel = Math.min(
    Math.max(initialLevel, saved?.level ?? 1),
    targetVictoryLevel + (saved?.endlessMode ? 999 : 0)
  );
  const startScore = Math.max(initialScore, saved?.score ?? 0);

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(Boolean(saved?.victoryCelebrated));

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: Math.min(startLevel, targetVictoryLevel),
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  // --- PROGRESSION UI STATE ---
  const [coins, setCoins] = useState<number>(() =>
    Math.max(0, Number.isFinite(saved?.coins) ? (saved!.coins as number) : 0)
  );
  const [crownPoints, setCrownPoints] = useState<number>(() => {
    const raw = saved?.crownPoints;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      return Math.floor(raw);
    }
    return startingCrownPoints;
  });
  const [lifetimeCoins, setLifetimeCoins] = useState<number>(() => {
    const rawMissions = sanitizeDailyMissions(
      saved?.dailyMissions,
      getLocalDateKey()
    );
    return Math.max(
      0,
      saved?.totalCoinsEarned ?? 0,
      saved?.lifetimeCoins ?? 0,
      saved?.coins ?? 0,
      rawMissions.coinsEarned ?? 0,
      startScore
    );
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    typeof saved?.soundEnabled === 'boolean' ? saved.soundEnabled : true
  );
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(() =>
    typeof saved?.vibrationEnabled === 'boolean' ? saved.vibrationEnabled : true
  );
  const [hasSeenHowToPlay, setHasSeenHowToPlay] = useState<boolean>(() => {
    if (typeof saved?.hasSeenHowToPlay === 'boolean') {
      return saved.hasSeenHowToPlay;
    }
    return (saved?.totalTaps ?? 0) > 0;
  });
  const [playerName, setPlayerName] = useState<string>(() => {
    const raw = typeof saved?.playerName === 'string' ? saved.playerName.trim() : '';
    return raw.length > 0 ? raw.slice(0, 18) : 'Player';
  });
  const [playerLevel, setPlayerLevel] = useState<number>(() =>
    Math.max(1, saved?.level ?? initialLevel)
  );
  const [xp, setXp] = useState<number>(() => Math.max(0, saved?.xp ?? 0));
  const [energy, setEnergy] = useState<number>(() =>
    clamp(saved?.energy ?? maxEnergy, 0, maxEnergy)
  );
  const [claimedPackIds, setClaimedPackIds] = useState<string[]>(() => {
    if (Array.isArray(saved?.claimedPackIds)) return saved.claimedPackIds;
    if (Array.isArray(saved?.claimedMilestoneIds)) {
      return saved.claimedMilestoneIds;
    }
    return [];
  });
  const [tapPowerRank, setTapPowerRank] = useState<number>(() =>
    Math.max(0, saved?.tapPowerLevel ?? saved?.tapPowerRank ?? 0)
  );
  const [autoTapperRank, setAutoTapperRank] = useState<number>(() =>
    Math.max(0, saved?.autoTapperLevel ?? saved?.autoTapperRank ?? 0)
  );
  const [dailyStreakDay, setDailyStreakDay] = useState<number>(() =>
    Math.max(0, Math.min(7, saved?.dailyStreak ?? saved?.dailyStreakDay ?? 0))
  );
  const [lastDailyClaimTs, setLastDailyClaimTs] = useState<number>(
    () => saved?.lastDailyClaimTs ?? 0
  );
  const [lastDailyClaimDate, setLastDailyClaimDate] = useState<string>(() =>
    typeof saved?.lastDailyClaimDate === 'string'
      ? saved.lastDailyClaimDate
      : ''
  );
  const [lastSpinDate, setLastSpinDate] = useState<string>(() =>
    typeof saved?.lastSpinDate === 'string' ? saved.lastSpinDate : ''
  );
  const [dailyMissions, setDailyMissions] = useState<DailyMissionsState>(() =>
    sanitizeDailyMissions(saved?.dailyMissions, getLocalDateKey())
  );
  const [unlockedSkins, setUnlockedSkins] = useState<CoinSkinId[]>(() => {
    const base = new Set<CoinSkinId>(['gold']);
    if (Array.isArray(saved?.unlockedSkins)) {
      for (const s of saved.unlockedSkins) {
        if (isValidSkinId(s)) base.add(s);
      }
    }
    return Array.from(base);
  });
  const [equippedSkin, setEquippedSkin] = useState<CoinSkinId>(() => {
    const rawSkin = saved?.equippedSkin;
    const unlocked = Array.isArray(saved?.unlockedSkins)
      ? saved.unlockedSkins
      : ['gold'];
    if (isValidSkinId(rawSkin) && (rawSkin === 'gold' || unlocked.includes(rawSkin))) {
      return rawSkin;
    }
    return 'gold';
  });
  const [bestComboEver, setBestComboEver] = useState<number>(() =>
    Math.max(1, saved?.bestComboEver ?? 1)
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    Array.isArray(saved?.history) && saved.history.length > 0
      ? saved.history
      : [
          makeHistoryEntry(
            'level',
            'Welcome to Tap Coin King',
            `Started with ${startingCrownPoints} ★ Crown Points. Tap to earn coins and ★!`,
            undefined,
            undefined,
            startingCrownPoints,
            'crown'
          ),
        ]
  );
  const [victoryCelebrated, setVictoryCelebrated] = useState<boolean>(
    () => Boolean(saved?.victoryCelebrated)
  );
  const [endlessMode, setEndlessMode] = useState<boolean>(() =>
    Boolean(saved?.endlessMode)
  );
  const [totalTaps, setTotalTaps] = useState<number>(() =>
    Math.max(0, saved?.totalTaps ?? 0)
  );
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [comboUi, setComboUi] = useState<{
    streak: number;
    multiplier: 1 | 2 | 3 | 5;
    ratio: number;
  }>({ streak: 0, multiplier: 1, ratio: 0 });

  // Refs synced for 60 FPS loop & callbacks (avoid stale closures)
  const coinsRef = useRef(coins);
  coinsRef.current = coins;
  const crownPointsRef = useRef(crownPoints);
  crownPointsRef.current = crownPoints;
  const lifetimeCoinsRef = useRef(lifetimeCoins);
  lifetimeCoinsRef.current = lifetimeCoins;
  const playerLevelRef = useRef(playerLevel);
  playerLevelRef.current = playerLevel;
  const xpRef = useRef(xp);
  xpRef.current = xp;
  const energyRef = useRef(energy);
  energyRef.current = energy;
  const lastEnergyTsRef = useRef<number>(
    saved?.lastEnergyUpdate ?? saved?.lastEnergyTs ?? Date.now()
  );
  const claimedRef = useRef(claimedPackIds);
  claimedRef.current = claimedPackIds;
  const tapPowerRankRef = useRef(tapPowerRank);
  tapPowerRankRef.current = tapPowerRank;
  const autoTapperRankRef = useRef(autoTapperRank);
  autoTapperRankRef.current = autoTapperRank;
  const dailyStreakRef = useRef(dailyStreakDay);
  dailyStreakRef.current = dailyStreakDay;
  const lastDailyClaimTsRef = useRef(lastDailyClaimTs);
  lastDailyClaimTsRef.current = lastDailyClaimTs;
  const lastDailyClaimDateRef = useRef(lastDailyClaimDate);
  lastDailyClaimDateRef.current = lastDailyClaimDate;
  const lastSpinDateRef = useRef(lastSpinDate);
  lastSpinDateRef.current = lastSpinDate;
  const dailyMissionsRef = useRef(dailyMissions);
  dailyMissionsRef.current = dailyMissions;
  const unlockedSkinsRef = useRef(unlockedSkins);
  unlockedSkinsRef.current = unlockedSkins;
  const equippedSkinRef = useRef(equippedSkin);
  equippedSkinRef.current = equippedSkin;
  const bestComboEverRef = useRef(bestComboEver);
  bestComboEverRef.current = bestComboEver;
  const historyRef = useRef(history);
  historyRef.current = history;
  const victoryCelebratedRef = useRef(victoryCelebrated);
  victoryCelebratedRef.current = victoryCelebrated;
  const endlessModeRef = useRef(endlessMode);
  endlessModeRef.current = endlessMode;
  const totalTapsRef = useRef(totalTaps);
  totalTapsRef.current = totalTaps;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const vibrationEnabledRef = useRef(vibrationEnabled);
  vibrationEnabledRef.current = vibrationEnabled;
  const hasSeenHowToPlayRef = useRef(hasSeenHowToPlay);
  hasSeenHowToPlayRef.current = hasSeenHowToPlay;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const hasAutoShownHowToPlayRef = useRef(false);

  // Throttled save timer ref so rapid tapping saves cleanly ~1s and flushes on unload
  const saveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtySaveRef = useRef(false);

  // --- SIMULATION & VFX REFS (zero React re-renders per frame) ---
  const skinRenderersRef = useRef<Record<CoinSkinId, SpriteRenderer> | null>(null);
  const crownRendererRef = useRef<SpriteRenderer | null>(null);
  const bonusCoinRendererRef = useRef<SpriteRenderer | null>(null);
  if (!skinRenderersRef.current) {
    skinRenderersRef.current = {
      gold: new SpriteRenderer(SKIN_SPRITE_CONFIGS.gold),
      silver: new SpriteRenderer(SKIN_SPRITE_CONFIGS.silver),
      diamond: new SpriteRenderer(SKIN_SPRITE_CONFIGS.diamond),
      fire: new SpriteRenderer(SKIN_SPRITE_CONFIGS.fire),
    };
  }
  if (!crownRendererRef.current) {
    crownRendererRef.current = new SpriteRenderer(CROWN_BADGE_CONFIGS);
  }
  if (!bonusCoinRendererRef.current) {
    bonusCoinRendererRef.current = new SpriteRenderer(GOLDEN_COIN_CONFIGS);
  }

  const simRef = useRef({
    viewportW: 1280,
    viewportH: 720,
    coinCenterX: 640,
    coinCenterY: 340,
    coinRadius: 128,
    coinScale: 1,
    coinScaleVel: 0,
    coinPressGlow: 0,
    coinSpinTimer: 0,
    coinAnim: {
      currentAction: 'idle',
      currentFrame: 0,
      timer: 0,
    } as SpriteAnimationState,
    crownAnim: {
      currentAction: 'idle',
      currentFrame: 0,
      timer: 0,
    } as SpriteAnimationState,
    ambientTime: 0,
    rayAngle: 0,
    comboStreak: 0,
    comboTimer: 0,
    comboMultiplier: 1 as 1 | 2 | 3 | 5,
    comboUiAccum: 0,
    fireEmberAccum: 0,
    autoTapTimer: 0,
    energyAccumSec: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    levelUpBannerTimer: 0,
    levelUpBannerText: '',
    emptyEnergyPulse: 0,
    autoNodeFlash: 0,
    nextBonusTimer: getConfig('goldenBonusIntervalSec') as number,
    goldenBonus: {
      active: false,
      dir: 1,
      progress: 0,
      duration: 6.4,
      x: -80,
      y: 160,
      baseY: 160,
      amp: 28,
      freq: 2.2,
      phase: 0,
      trailAccum: 0,
      anim: { currentAction: 'other', currentFrame: 0, timer: 0 },
    } as GoldenBonusCoinState,
    popups: [] as FloatingPopup[],
    particles: [] as SparkParticle[],
    ripples: [] as RippleRing[],
    nextPopupId: 1,
  });

  // Template useInput kept attached for SDK/gamepad compatibility
  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      isLeaderboardOpen ||
      isDailyOpen ||
      isMissionsOpen ||
      isSpinOpen ||
      levelUpModal !== null ||
      activePackModal !== null ||
      activeView !== 'HOME';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*'
      );
    }
  }, [
    gameState.status,
    isGameMenuOpen,
    isHowToPlayOpen,
    isLeaderboardOpen,
    isDailyOpen,
    isMissionsOpen,
    isSpinOpen,
    levelUpModal,
    activePackModal,
    activeView,
  ]);

  // Helper: Show compact toast banner
  const showToast = useCallback(
    (text: string, tone: 'gold' | 'cyan' | 'amber' = 'gold') => {
      setToastMsg({ text, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToastMsg(null);
      }, 2400);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (levelUpTimerRef.current) clearTimeout(levelUpTimerRef.current);
      if (spinRafRef.current !== null) cancelAnimationFrame(spinRafRef.current);
    };
  }, []);

  // Helper: Build full persistence payload & save immediately
  const persistCurrentState = useCallback(() => {
    dirtySaveRef.current = false;
    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    saveToStorage({
      coins: coinsRef.current,
      crownPoints: crownPointsRef.current,
      lifetimeCoins: lifetimeCoinsRef.current,
      totalCoinsEarned: lifetimeCoinsRef.current,
      level: playerLevelRef.current,
      xp: xpRef.current,
      energy: energyRef.current,
      lastEnergyUpdate: lastEnergyTsRef.current,
      lastEnergyTs: lastEnergyTsRef.current,
      claimedPackIds: claimedRef.current,
      claimedMilestoneIds: claimedRef.current,
      tapPowerLevel: tapPowerRankRef.current,
      tapPowerRank: tapPowerRankRef.current,
      autoTapperLevel: autoTapperRankRef.current,
      autoTapperRank: autoTapperRankRef.current,
      dailyStreak: dailyStreakRef.current,
      dailyStreakDay: dailyStreakRef.current,
      lastDailyClaimDate: lastDailyClaimDateRef.current,
      lastDailyClaimTs: lastDailyClaimTsRef.current,
      lastSpinDate: lastSpinDateRef.current,
      dailyMissions: dailyMissionsRef.current,
      unlockedSkins: unlockedSkinsRef.current,
      equippedSkin: equippedSkinRef.current,
      bestComboEver: bestComboEverRef.current,
      history: historyRef.current,
      victoryCelebrated: victoryCelebratedRef.current,
      endlessMode: endlessModeRef.current,
      totalTaps: totalTapsRef.current,
      score: gameStateRef.current.score,
      soundEnabled: soundEnabledRef.current,
      vibrationEnabled: vibrationEnabledRef.current,
      hasSeenHowToPlay: hasSeenHowToPlayRef.current,
      playerName: playerNameRef.current,
    });
  }, []);

  // Safe haptic feedback helper (no-ops cleanly on unsupported desktop browsers)
  const triggerHaptic = useCallback((pattern: number | number[]) => {
    if (!vibrationEnabledRef.current) return;
    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.vibrate === 'function'
      ) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Gracefully ignore restricted vibration calls.
    }
  }, []);

  // Dismiss How to Play & persist immediately
  const dismissHowToPlay = useCallback(() => {
    gameAudio.playCrispClick();
    if (!hasSeenHowToPlayRef.current) {
      hasSeenHowToPlayRef.current = true;
      setHasSeenHowToPlay(true);
    }
    setIsHowToPlayOpen(false);
    persistCurrentState();
  }, [persistCurrentState]);

  // First-start auto-show of How to Play for brand-new players
  useEffect(() => {
    if (
      gameState.status === 'PLAYING' &&
      assetsReady &&
      !hasSeenHowToPlayRef.current &&
      !hasAutoShownHowToPlayRef.current
    ) {
      hasAutoShownHowToPlayRef.current = true;
      setIsHowToPlayOpen(true);
    }
  }, [assetsReady, gameState.status]);

  // Throttled save during rapid tapping (~900ms)
  const scheduleSave = useCallback(() => {
    dirtySaveRef.current = true;
    if (saveDebounceRef.current) return;
    saveDebounceRef.current = setTimeout(() => {
      saveDebounceRef.current = null;
      if (dirtySaveRef.current) {
        persistCurrentState();
      }
    }, 900);
  }, [persistCurrentState]);

  // Flush dirty save on tab close / hide
  useEffect(() => {
    const flush = () => {
      if (dirtySaveRef.current) {
        persistCurrentState();
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
      flush();
    };
  }, [persistCurrentState]);

  // Ensure daily missions auto-reset cleanly on date rollover
  const ensureTodayMissions = useCallback((): DailyMissionsState => {
    const todayKey = getLocalDateKey();
    if (dailyMissionsRef.current.dateKey !== todayKey) {
      const fresh = createFreshDailyMissions(todayKey);
      dailyMissionsRef.current = fresh;
      setDailyMissions(fresh);
      return fresh;
    }
    return dailyMissionsRef.current;
  }, []);

  // Helper: Append history entry
  const pushHistory = useCallback(
    (
      category: HistoryCategory,
      title: string,
      detail: string,
      coinDelta?: number,
      xpDelta?: number,
      crownDelta?: number,
      iconType?: HistoryEntry['iconType']
    ) => {
      const entry = makeHistoryEntry(
        category,
        title,
        detail,
        coinDelta,
        xpDelta,
        crownDelta,
        iconType
      );
      const next = [entry, ...historyRef.current].slice(0, MAX_HISTORY_ENTRIES);
      historyRef.current = next;
      setHistory(next);
    },
    []
  );

  // --- VFX SPAWNERS ---
  const spawnBurstParticles = useCallback(
    (
      x: number,
      y: number,
      count: number,
      palette: string[],
      speedMin: number,
      speedMax: number,
      shape: 'diamond' | 'circle' | 'confetti' | 'ember' = 'diamond'
    ) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle =
          shape === 'ember'
            ? -Math.PI / 2 + (Math.random() - 0.5) * 1.4
            : (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy:
            Math.sin(angle) * speed -
            (shape === 'confetti' ? 140 : shape === 'ember' ? 35 : 40),
          size:
            shape === 'confetti'
              ? 5 + Math.random() * 6
              : shape === 'ember'
              ? 2.5 + Math.random() * 3.8
              : 3.5 + Math.random() * 4.5,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          life: 0,
          maxLife:
            shape === 'confetti'
              ? 1.5 + Math.random() * 0.9
              : shape === 'ember'
              ? 0.55 + Math.random() * 0.45
              : 0.48 + Math.random() * 0.32,
          gravity:
            shape === 'confetti' ? 280 : shape === 'ember' ? -95 : 210,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
          shape,
        });
      }
      if (sim.particles.length > 300) {
        sim.particles.splice(0, sim.particles.length - 300);
      }
    },
    []
  );

  const spawnPopup = useCallback(
    (
      x: number,
      y: number,
      text: string,
      color: string,
      size = 26,
      subText?: string
    ) => {
      const sim = simRef.current;
      sim.popups.push({
        id: sim.nextPopupId++,
        x,
        y,
        vx: (Math.random() - 0.5) * 44,
        vy: -120 - Math.random() * 45,
        text,
        subText,
        color,
        size,
        life: 0,
        maxLife: 0.95,
      });
      if (sim.popups.length > 42) {
        sim.popups.splice(0, sim.popups.length - 42);
      }
    },
    []
  );

  const triggerShake = useCallback((magnitude: number, duration: number) => {
    const sim = simRef.current;
    sim.shakeMagnitude = Math.max(sim.shakeMagnitude, magnitude);
    sim.shakeTime = Math.max(sim.shakeTime, duration);
  }, []);

  // --- CHECK WIN CONDITION (Level 20 Crown Mastery + all 6 Coin Pack Tiers) ---
  const checkVictoryCondition = useCallback(() => {
    if (victoryCelebratedRef.current || endlessModeRef.current) return;
    const allPackIds = COIN_PACKS.map((p) => p.id);
    const hasAllPacks = allPackIds.every((id) => claimedRef.current.includes(id));
    if (playerLevelRef.current >= targetVictoryLevel && hasAllPacks) {
      victoryCelebratedRef.current = true;
      runWonRef.current = true;
      setVictoryCelebrated(true);
      setActiveView('HOME');
      setActivePackModal(null);
      setIsDailyOpen(false);
      setIsMissionsOpen(false);
      setIsSpinOpen(false);
      setLevelUpModal(null);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsLeaderboardOpen(false);
      pushHistory(
        'level',
        'Crown Mastery Achieved!',
        `Reached Level ${targetVictoryLevel} and collected all 6 Coin Pack tiers.`,
        undefined,
        undefined,
        undefined,
        'crown'
      );
      setGameState((prev) => ({
        ...prev,
        level: Math.min(playerLevelRef.current, targetVictoryLevel),
        status: 'VICTORY',
      }));
      persistCurrentState();
    }
  }, [persistCurrentState, pushHistory, targetVictoryLevel]);

  // --- SHOW LEVEL UP CELEBRATION MODAL ---
  const openLevelUpCelebration = useCallback(
    (level: number, crownBonus: number, energyBonus: number) => {
      if (levelUpTimerRef.current) clearTimeout(levelUpTimerRef.current);
      setLevelUpModal({ level, crownBonus, energyBonus });
      levelUpTimerRef.current = setTimeout(() => {
        setLevelUpModal(null);
      }, 4600);
    },
    []
  );

  // --- GRANT COINS & XP (shared across taps, auto-tapper, packs, daily, spin, bonus) ---
  const awardCoinsAndXp = useCallback(
    (
      coinGain: number,
      xpGain: number,
      opts?: { countMissionCoins?: boolean; immediateSave?: boolean }
    ) => {
      const safeCoins = Math.max(0, Math.round(coinGain));
      const safeXp = Math.max(0, Math.round(xpGain));
      const countMissionCoins = opts?.countMissionCoins !== false;

      const nextCoins = coinsRef.current + safeCoins;
      const nextLifetime = lifetimeCoinsRef.current + safeCoins;
      coinsRef.current = nextCoins;
      lifetimeCoinsRef.current = nextLifetime;
      setCoins(nextCoins);
      setLifetimeCoins(nextLifetime);

      if (countMissionCoins && safeCoins > 0) {
        const curMissions = ensureTodayMissions();
        const updatedMissions: DailyMissionsState = {
          ...curMissions,
          coinsEarned: curMissions.coinsEarned + safeCoins,
        };
        dailyMissionsRef.current = updatedMissions;
        setDailyMissions(updatedMissions);
      }

      let curLevel = playerLevelRef.current;
      let curXp = xpRef.current + safeXp;
      let leveledUpCount = 0;

      while (curXp >= getXpForLevel(curLevel)) {
        curXp -= getXpForLevel(curLevel);
        curLevel += 1;
        leveledUpCount += 1;
      }

      if (leveledUpCount > 0) {
        playerLevelRef.current = curLevel;
        setPlayerLevel(curLevel);

        const energyBefore = energyRef.current;
        const bonusEnergy = Math.min(maxEnergy, energyBefore + 10);
        const gainedEnergy = Math.max(0, bonusEnergy - energyBefore);
        energyRef.current = bonusEnergy;
        setEnergy(bonusEnergy);

        const crownBonus = leveledUpCount * crownPointsPerLevelUp;
        if (crownBonus > 0) {
          const nextCrown = crownPointsRef.current + crownBonus;
          crownPointsRef.current = nextCrown;
          setCrownPoints(nextCrown);
        }

        const sim = simRef.current;
        sim.levelUpBannerTimer = 2.6;
        sim.levelUpBannerText = `LEVEL ${curLevel}!`;
        triggerShake(7.5, 0.35);
        spawnBurstParticles(
          sim.coinCenterX,
          sim.coinCenterY,
          44,
          [
            THEME.goldBright,
            THEME.goldPrimary,
            THEME.cyanAccent,
            '#f472b6',
            '#ffffff',
          ],
          140,
          340,
          'confetti'
        );
        gameAudio.playLevelUpStinger();
        triggerHaptic([25, 40, 25, 40, 40]);
        pushHistory(
          'level',
          `Reached Level ${curLevel}`,
          curLevel === targetVictoryLevel
            ? `Crown Mastery level unlocked! +${crownBonus} ★ & +10 Energy.`
            : `Level-up bonus earned: +${crownBonus} ★ & +10 Energy.`,
          undefined,
          undefined,
          crownBonus,
          'crown'
        );
        openLevelUpCelebration(curLevel, crownBonus, gainedEnergy);
      }

      xpRef.current = curXp;
      setXp(curXp);

      setGameState((prev) => ({
        ...prev,
        score: nextLifetime,
        level: Math.min(curLevel, targetVictoryLevel),
      }));

      if (leveledUpCount > 0 || opts?.immediateSave) {
        persistCurrentState();
      } else {
        scheduleSave();
      }
      checkVictoryCondition();
    },
    [
      checkVictoryCondition,
      crownPointsPerLevelUp,
      ensureTodayMissions,
      maxEnergy,
      openLevelUpCelebration,
      persistCurrentState,
      pushHistory,
      scheduleSave,
      spawnBurstParticles,
      targetVictoryLevel,
      triggerHaptic,
      triggerShake,
    ]
  );

  // Sync SFX default volume & master soundEnabled mute state cleanly
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume') as number);
    gameAudio.setMuted(!soundEnabled);
  }, [soundEnabled]);

  // Offline / catch-up energy refill on boot
  useEffect(() => {
    const now = Date.now();
    const intervalSec =
      (getConfig('energyRefillIntervalSec') as number) *
      (assistOnRef.current ? (getConfig('assistEnergyRegenFactor') as number) : 1);
    const elapsedSec = Math.max(0, (now - lastEnergyTsRef.current) / 1000);
    const gained = Math.floor(elapsedSec / Math.max(0.4, intervalSec));
    if (gained > 0 && energyRef.current < maxEnergy) {
      const nextEnergy = Math.min(maxEnergy, energyRef.current + gained);
      energyRef.current = nextEnergy;
      setEnergy(nextEnergy);
      lastEnergyTsRef.current = now;
      persistCurrentState();
    }
  }, [maxEnergy, persistCurrentState]);

  // 1-second UI tick for countdowns & midnight rollover reset
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTs(now);
      const todayKey = getLocalDateKey(new Date(now));
      if (dailyMissionsRef.current.dateKey !== todayKey) {
        const fresh = createFreshDailyMissions(todayKey);
        dailyMissionsRef.current = fresh;
        setDailyMissions(fresh);
        persistCurrentState();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [persistCurrentState]);

  // Win stinger on Victory
  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare();
    }
  }, [gameState.status]);

  // --- CORE LIFECYCLE FUNCTIONS (Playground Save/Resume Compliant) ---
  const startRun = useCallback(
    (level: number, score: number) => {
      const isFresh = level === 1 && score === 0;
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;

      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsLeaderboardOpen(false);
      setIsDailyOpen(false);
      setIsMissionsOpen(false);
      setIsSpinOpen(false);
      setLevelUpModal(null);
      setActivePackModal(null);
      setActiveView('HOME');

      if (isFresh) {
        const freshMissions = createFreshDailyMissions(getLocalDateKey());
        coinsRef.current = 0;
        crownPointsRef.current = startingCrownPoints;
        lifetimeCoinsRef.current = 0;
        playerLevelRef.current = 1;
        xpRef.current = 0;
        energyRef.current = maxEnergy;
        lastEnergyTsRef.current = Date.now();
        claimedRef.current = [];
        tapPowerRankRef.current = 0;
        autoTapperRankRef.current = 0;
        dailyStreakRef.current = 0;
        lastDailyClaimTsRef.current = 0;
        lastDailyClaimDateRef.current = '';
        lastSpinDateRef.current = '';
        dailyMissionsRef.current = freshMissions;
        unlockedSkinsRef.current = ['gold'];
        equippedSkinRef.current = 'gold';
        bestComboEverRef.current = 1;
        victoryCelebratedRef.current = false;
        endlessModeRef.current = false;
        totalTapsRef.current = 0;
        const freshLog = [
          makeHistoryEntry(
            'level',
            'New Royal Run Started',
            `Received ${startingCrownPoints} ★ Crown Points. Reach Level 20 and collect all 6 Coin Packs!`,
            undefined,
            undefined,
            startingCrownPoints,
            'crown'
          ),
        ];
        historyRef.current = freshLog;

        setCoins(0);
        setCrownPoints(startingCrownPoints);
        setLifetimeCoins(0);
        setPlayerLevel(1);
        setXp(0);
        setEnergy(maxEnergy);
        setClaimedPackIds([]);
        setTapPowerRank(0);
        setAutoTapperRank(0);
        setDailyStreakDay(0);
        setLastDailyClaimTs(0);
        setLastDailyClaimDate('');
        setLastSpinDate('');
        setDailyMissions(freshMissions);
        setUnlockedSkins(['gold']);
        setEquippedSkin('gold');
        setBestComboEver(1);
        setVictoryCelebrated(false);
        setEndlessMode(false);
        setTotalTaps(0);
        setHistory(freshLog);
        setComboUi({ streak: 0, multiplier: 1, ratio: 0 });
      }

      // Reset transient canvas VFX
      const sim = simRef.current;
      sim.popups = [];
      sim.particles = [];
      sim.ripples = [];
      sim.coinScale = 1;
      sim.coinScaleVel = 0;
      sim.coinPressGlow = 0;
      sim.coinSpinTimer = 0;
      sim.coinAnim = { currentAction: 'idle', currentFrame: 0, timer: 0 };
      sim.comboStreak = 0;
      sim.comboTimer = 0;
      sim.comboMultiplier = 1;
      sim.autoTapTimer = 0;
      sim.energyAccumSec = 0;
      sim.shakeTime = 0;
      sim.shakeMagnitude = 0;
      sim.levelUpBannerTimer = 0;
      sim.nextBonusTimer = getConfig('goldenBonusIntervalSec') as number;
      sim.goldenBonus.active = false;

      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: Math.min(Math.max(1, level), targetVictoryLevel),
        score: isFresh ? 0 : Math.max(score, lifetimeCoinsRef.current),
      }));

      if (isFresh) {
        saveToStorage({
          coins: 0,
          crownPoints: startingCrownPoints,
          lifetimeCoins: 0,
          totalCoinsEarned: 0,
          level: 1,
          xp: 0,
          energy: maxEnergy,
          lastEnergyUpdate: Date.now(),
          lastEnergyTs: Date.now(),
          claimedPackIds: [],
          claimedMilestoneIds: [],
          tapPowerLevel: 0,
          tapPowerRank: 0,
          autoTapperLevel: 0,
          autoTapperRank: 0,
          dailyStreak: 0,
          dailyStreakDay: 0,
          lastDailyClaimDate: '',
          lastDailyClaimTs: 0,
          lastSpinDate: '',
          dailyMissions: dailyMissionsRef.current,
          unlockedSkins: ['gold'],
          equippedSkin: 'gold',
          bestComboEver: 1,
          history: historyRef.current,
          victoryCelebrated: false,
          endlessMode: false,
          totalTaps: 0,
          score: 0,
          soundEnabled: soundEnabledRef.current,
          vibrationEnabled: vibrationEnabledRef.current,
          hasSeenHowToPlay: hasSeenHowToPlayRef.current,
          playerName: playerNameRef.current,
        });
      }

      if (sdk) {
        sdk.startGame();
      }
    },
    [maxEnergy, sdk, startingCrownPoints, targetVictoryLevel]
  );

  // START and TRY AGAIN
  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else if (lifetimeCoinsRef.current > 0 && !runWonRef.current) {
      startRun(playerLevelRef.current, lifetimeCoinsRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  // PLAY AGAIN after VICTORY: fresh run from Level 1
  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const handleContinueEndless = useCallback(() => {
    gameAudio.playConfirmSelect();
    endlessModeRef.current = true;
    setEndlessMode(true);
    setGameState((prev) => ({
      ...prev,
      status: 'PLAYING',
      level: Math.min(playerLevelRef.current, targetVictoryLevel),
    }));
    pushHistory(
      'level',
      'Endless Royal Mode',
      'Continue tapping and upgrading past Crown Mastery!'
    );
    persistCurrentState();
  }, [persistCurrentState, pushHistory, targetVictoryLevel]);

  // Playground SDK score & lifecycle reporting
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // --- HANDLE CATCHING FLYING GOLDEN BONUS COIN (0 ENERGY!) ---
  const catchGoldenBonusCoin = useCallback(() => {
    const sim = simRef.current;
    const bonus = sim.goldenBonus;
    if (!bonus.active) return;

    const bx = bonus.x;
    const by = bonus.y;
    const reward = getConfig('goldenBonusReward') as number;

    bonus.active = false;
    sim.nextBonusTimer = getConfig('goldenBonusIntervalSec') as number;

    spawnBurstParticles(
      bx,
      by,
      26,
      [THEME.goldBright, THEME.yellowBolt, '#ffffff', '#fb923c'],
      110,
      280,
      'diamond'
    );
    sim.ripples.push({
      x: bx,
      y: by,
      radius: 18,
      maxRadius: 92,
      color: THEME.goldBright,
      life: 0,
      maxLife: 0.45,
    });
    spawnPopup(bx, by - 14, `+${reward}!`, THEME.goldBright, 32, 'BONUS COIN');
    triggerShake(4, 0.18);

    // Joyful sparkling golden chime + double haptic pulse
    gameAudio.playCoinPickup();
    gameAudio.playPowerupChime();
    triggerHaptic([15, 25, 15]);

    pushHistory(
      'bonus',
      'Caught Golden Bonus Coin',
      `Caught Golden Bonus Coin (+${reward} coins, 0 energy cost)`,
      reward,
      15,
      undefined,
      'coin'
    );
    showToast(`Golden Bonus Coin! +${reward} coins`, 'gold');

    awardCoinsAndXp(reward, 15, {
      countMissionCoins: true,
      immediateSave: true,
    });
  }, [
    awardCoinsAndXp,
    pushHistory,
    showToast,
    spawnBurstParticles,
    spawnPopup,
    triggerHaptic,
    triggerShake,
  ]);

  // --- HANDLE CENTRAL COIN TAP ---
  const performCoinTap = useCallback(
    (tapX?: number, tapY?: number) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpenRef.current ||
        isHowToPlayOpenRef.current ||
        isLeaderboardOpenRef.current ||
        isDailyOpenRef.current ||
        isMissionsOpenRef.current ||
        isSpinOpenRef.current ||
        levelUpModalRef.current !== null ||
        activePackModalRef.current !== null ||
        activeViewRef.current !== 'HOME'
      ) {
        return;
      }

      const sim = simRef.current;
      const skin = getCoinSkinDef(equippedSkinRef.current);
      const fxX = tapX ?? sim.coinCenterX + (Math.random() - 0.5) * 32;
      const fxY = tapY ?? sim.coinCenterY + (Math.random() - 0.5) * 24;

      if (energyRef.current <= 0) {
        sim.emptyEnergyPulse = 1;
        sim.coinScale = 0.94;
        sim.coinScaleVel = 1.6;
        gameAudio.playErrorBuzz();
        spawnPopup(fxX, fxY - 26, 'Low Energy!', THEME.amberAlert, 20);
        showToast('Recharging energy… or visit Shop to Refill!', 'amber');
        return;
      }

      // Spend 1 energy
      const nextEnergy = Math.max(0, energyRef.current - 1);
      energyRef.current = nextEnergy;
      setEnergy(nextEnergy);

      // Earn +1 ★ Crown Point on every manual tap
      const nextCrown = crownPointsRef.current + crownPointsPerTap;
      crownPointsRef.current = nextCrown;
      setCrownPoints(nextCrown);

      // Combo tracking (thresholds: 10->x2, 25->x3, 45+->x5)
      const comboWindow = getConfig('comboWindowSec') as number;
      const prevMult = sim.comboMultiplier;
      sim.comboStreak = Math.min(
        getConfig('comboMaxStreak') as number,
        sim.comboStreak + 1
      );
      sim.comboTimer = comboWindow;
      const nextMult = getComboMultiplier(sim.comboStreak);
      sim.comboMultiplier = nextMult;

      const hitNewTier = nextMult > prevMult;
      if (hitNewTier) {
        const tierFreq = nextMult === 5 ? 1046.5 : nextMult === 3 ? 880 : 740;
        gameAudio.playTone({
          type: 'triangle',
          freq: tierFreq * 0.75,
          freqTo: tierFreq * 1.25,
          dur: 0.16,
          gain: 0.14,
        });
        gameAudio.playTone({
          type: 'sine',
          freq: tierFreq * 1.5,
          dur: 0.22,
          gain: 0.1,
        });
        triggerShake(nextMult === 5 ? 5.5 : 3.2, 0.18);
        triggerHaptic([15, 25, 15]);
        spawnBurstParticles(
          sim.coinCenterX,
          sim.coinCenterY,
          nextMult === 5 ? 24 : 16,
          nextMult === 5
            ? ['#fef08a', '#fb923c', '#ef4444', '#ffffff']
            : ['#fde047', '#f97316', '#f59e0b'],
          120,
          290,
          'ember'
        );
        showToast(
          nextMult === 5
            ? 'BLAZING x5 COMBO!'
            : nextMult === 3
            ? 'FIRE x3 COMBO!'
            : 'COMBO x2 IGNITED!',
          nextMult >= 3 ? 'amber' : 'gold'
        );
      } else {
        triggerHaptic(10);
      }

      if (nextMult > bestComboEverRef.current) {
        bestComboEverRef.current = nextMult;
        setBestComboEver(nextMult);
      }

      // Daily mission tap + best combo progress
      const curMissions = ensureTodayMissions();
      const updatedMissions: DailyMissionsState = {
        ...curMissions,
        taps: curMissions.taps + 1,
        bestCombo: Math.max(curMissions.bestCombo, nextMult),
      };
      dailyMissionsRef.current = updatedMissions;
      setDailyMissions(updatedMissions);

      setComboUi({
        streak: sim.comboStreak,
        multiplier: nextMult,
        ratio: 1,
      });

      // Compute coin & XP gains (multiplied by active combo multiplier!)
      const baseCoins = getConfig('baseCoinsPerTap') as number;
      const coinGain = Math.max(
        1,
        (baseCoins + tapPowerRankRef.current) * nextMult
      );
      const baseXp = getConfig('baseXpPerTap') as number;
      const assistMult = assistOnRef.current
        ? (getConfig('assistXpMultiplier') as number)
        : 1;
      const xpGain = Math.max(1, Math.round(baseXp * assistMult));

      totalTapsRef.current += 1;
      setTotalTaps(totalTapsRef.current);

      // Tactile squash-and-stretch + spin flare
      sim.coinScale = 0.85;
      sim.coinScaleVel = 7.4;
      sim.coinPressGlow = 1;
      sim.coinSpinTimer = 0.58;
      sim.coinAnim = { currentAction: 'other', currentFrame: 1, timer: 0 };

      // Ripple ring & skin-matched spark burst
      sim.ripples.push({
        x: sim.coinCenterX,
        y: sim.coinCenterY,
        radius: sim.coinRadius * 0.88,
        maxRadius: sim.coinRadius * (nextMult >= 5 ? 1.85 : 1.65),
        color:
          nextMult >= 5
            ? '#fb923c'
            : nextMult >= 3
            ? '#fdba74'
            : nextMult === 2
            ? '#fde047'
            : skin.rippleColor,
        life: 0,
        maxLife: 0.42,
      });

      spawnBurstParticles(
        fxX,
        fxY,
        nextMult >= 3 ? 13 : 8,
        nextMult >= 5
          ? ['#fef08a', '#fb923c', '#ef4444', skin.accentHex]
          : nextMult >= 2
          ? ['#fef08a', '#f59e0b', ...skin.sparkPalette]
          : skin.sparkPalette,
        95,
        245,
        nextMult >= 3 ? 'ember' : 'diamond'
      );

      const popupText = nextMult >= 2 ? `+${coinGain} x${nextMult}` : `+${coinGain}`;
      const popupColor =
        nextMult >= 5
          ? '#ffedd5'
          : nextMult >= 3
          ? '#fdba74'
          : nextMult === 2
          ? '#fde047'
          : skin.popupColor;

      spawnPopup(
        fxX,
        fxY - sim.coinRadius * 0.35,
        popupText,
        popupColor,
        27 + Math.min(12, nextMult * 2.2),
        `+${crownPointsPerTap} ★`
      );

      // Rising pitch chime on rapid tap streak
      const pitchShift = 1 + Math.min(0.55, Math.min(16, sim.comboStreak - 1) * 0.032);
      gameAudio.playTone({
        type: 'triangle',
        freq: 660 * pitchShift,
        freqTo: 990 * pitchShift,
        dur: 0.08,
        gain: 0.08,
      });
      if (sim.comboStreak % 4 === 1) {
        gameAudio.playCoinPickup();
      }

      awardCoinsAndXp(coinGain, xpGain, {
        countMissionCoins: true,
        immediateSave: hitNewTier,
      });
    },
    [
      awardCoinsAndXp,
      crownPointsPerTap,
      ensureTodayMissions,
      showToast,
      spawnBurstParticles,
      spawnPopup,
      triggerHaptic,
      triggerShake,
    ]
  );

  // --- SHOP ACTIONS: COIN PACKS ---
  const handleSelectCoinPack = useCallback((pack: CoinPackDef) => {
    if (crownPointsRef.current >= pack.crownCost) {
      gameAudio.playCrispClick();
      setActivePackModal({ pack, mode: 'confirm' });
    } else {
      gameAudio.playErrorBuzz();
      setActivePackModal({ pack, mode: 'insufficient' });
    }
  }, []);

  const handleConfirmPackExchange = useCallback(() => {
    const modal = activePackModalRef.current;
    if (!modal || modal.mode !== 'confirm') return;
    const { pack } = modal;

    if (crownPointsRef.current < pack.crownCost) {
      gameAudio.playErrorBuzz();
      setActivePackModal({ pack, mode: 'insufficient' });
      return;
    }

    const nextCrown = crownPointsRef.current - pack.crownCost;
    crownPointsRef.current = nextCrown;
    setCrownPoints(nextCrown);

    if (!claimedRef.current.includes(pack.id)) {
      const nextClaimed = [...claimedRef.current, pack.id];
      claimedRef.current = nextClaimed;
      setClaimedPackIds(nextClaimed);
    }

    setActivePackModal(null);

    const sim = simRef.current;
    spawnBurstParticles(
      sim.coinCenterX,
      sim.coinCenterY,
      20,
      [THEME.yellowBolt, THEME.cyanAccent, THEME.goldBright, '#ffffff'],
      90,
      250,
      'diamond'
    );
    triggerShake(4, 0.2);

    gameAudio.playCoinPickup();
    gameAudio.playPowerupChime();

    pushHistory(
      'pack',
      `Exchanged ${pack.label}`,
      `Exchanged ${pack.label} (+${formatNumber(pack.coins)} coins for ${formatNumber(pack.crownCost)} ★)`,
      pack.coins,
      pack.xp,
      -pack.crownCost,
      'lightning'
    );

    showToast(`+${formatNumber(pack.coins)} Coins & +${pack.xp} XP!`, 'cyan');

    awardCoinsAndXp(pack.coins, pack.xp, {
      countMissionCoins: true,
      immediateSave: true,
    });
  }, [awardCoinsAndXp, pushHistory, showToast, spawnBurstParticles, triggerShake]);

  // --- SHOP ACTIONS: UPGRADES ---
  const handleUpgradeTapPower = useCallback(() => {
    const cost = getTapPowerCost(tapPowerRankRef.current);
    if (coinsRef.current < cost) {
      gameAudio.playErrorBuzz();
      showToast(`Need ${formatNumber(cost)} coins`, 'amber');
      return;
    }
    const nextCoins = coinsRef.current - cost;
    coinsRef.current = nextCoins;
    setCoins(nextCoins);

    const nextRank = tapPowerRankRef.current + 1;
    tapPowerRankRef.current = nextRank;
    setTapPowerRank(nextRank);

    gameAudio.playConfirmSelect();
    pushHistory(
      'upgrade',
      `Tap Power Lv.${nextRank}`,
      `Now earning +${(getConfig('baseCoinsPerTap') as number) + nextRank} coins per tap.`,
      -cost,
      undefined,
      undefined,
      'coin'
    );
    showToast(`Tap Power upgraded to Lv.${nextRank}!`, 'cyan');
    persistCurrentState();
  }, [persistCurrentState, pushHistory, showToast]);

  const handleUpgradeAutoTapper = useCallback(() => {
    const cost = getAutoTapperCost(autoTapperRankRef.current);
    if (coinsRef.current < cost) {
      gameAudio.playErrorBuzz();
      showToast(`Need ${formatNumber(cost)} coins`, 'amber');
      return;
    }
    const nextCoins = coinsRef.current - cost;
    coinsRef.current = nextCoins;
    setCoins(nextCoins);

    const nextRank = autoTapperRankRef.current + 1;
    autoTapperRankRef.current = nextRank;
    setAutoTapperRank(nextRank);

    gameAudio.playConfirmSelect();
    pushHistory(
      'upgrade',
      `Auto-Tapper Lv.${nextRank}`,
      `Automatically earns +${nextRank} coin/sec with zero energy cost.`,
      -cost,
      undefined,
      undefined,
      'gear'
    );
    showToast(`Auto-Tapper upgraded to Lv.${nextRank}!`, 'cyan');
    persistCurrentState();
  }, [persistCurrentState, pushHistory, showToast]);

  const handleRefillEnergy = useCallback(() => {
    if (energyRef.current >= maxEnergy) {
      gameAudio.playErrorBuzz();
      showToast('Energy is already 100% full!', 'cyan');
      return;
    }
    const cost = getConfig('energyRefillCost') as number;
    if (coinsRef.current < cost) {
      gameAudio.playErrorBuzz();
      showToast(`Need ${formatNumber(cost)} coins`, 'amber');
      return;
    }
    const nextCoins = coinsRef.current - cost;
    coinsRef.current = nextCoins;
    setCoins(nextCoins);

    energyRef.current = maxEnergy;
    setEnergy(maxEnergy);
    lastEnergyTsRef.current = Date.now();

    gameAudio.playPowerupChime();
    pushHistory(
      'refill',
      'Energy Refilled',
      `Restored energy to ${maxEnergy}/${maxEnergy}.`,
      -cost,
      undefined,
      undefined,
      'energy'
    );
    showToast('Energy restored to 100%!', 'cyan');
    persistCurrentState();
  }, [maxEnergy, persistCurrentState, pushHistory, showToast]);

  // --- SHOP ACTIONS: COIN SKINS ---
  const handleSkinAction = useCallback(
    (skin: CoinSkinDef) => {
      const isUnlocked = unlockedSkinsRef.current.includes(skin.id);
      if (isUnlocked) {
        if (equippedSkinRef.current === skin.id) return;
        equippedSkinRef.current = skin.id;
        setEquippedSkin(skin.id);
        gameAudio.playConfirmSelect();
        showToast(`Equipped ${skin.name}!`, 'cyan');
        persistCurrentState();
        return;
      }

      if (coinsRef.current < skin.coinCost) {
        gameAudio.playErrorBuzz();
        showToast(
          `Need ${formatNumber(skin.coinCost - coinsRef.current)} more coins`,
          'amber'
        );
        return;
      }

      const nextCoins = coinsRef.current - skin.coinCost;
      coinsRef.current = nextCoins;
      setCoins(nextCoins);

      const nextUnlocked = [...unlockedSkinsRef.current, skin.id];
      unlockedSkinsRef.current = nextUnlocked;
      setUnlockedSkins(nextUnlocked);

      equippedSkinRef.current = skin.id;
      setEquippedSkin(skin.id);

      gameAudio.playLevelUpStinger();
      pushHistory(
        'skin',
        `Unlocked ${skin.name}`,
        `Equipped new coin skin (${formatNumber(skin.coinCost)} earned coins).`,
        -skin.coinCost,
        undefined,
        undefined,
        'coin'
      );
      showToast(`${skin.name} unlocked & equipped!`, 'gold');
      persistCurrentState();
    },
    [persistCurrentState, pushHistory, showToast]
  );

  // --- DAILY REWARD ACTIONS ---
  const dailyCycleMs = (getConfig('dailyCycleHours') as number) * 3600 * 1000;
  const dailyRemainingSec = Math.max(
    0,
    (dailyCycleMs - (nowTs - lastDailyClaimTs)) / 1000
  );
  const canClaimDaily = dailyRemainingSec <= 0;
  const nextDailyDayIndex = dailyStreakDay >= 7 ? 0 : dailyStreakDay;

  const handleClaimDaily = useCallback(() => {
    const elapsed = Date.now() - lastDailyClaimTsRef.current;
    if (lastDailyClaimTsRef.current > 0 && elapsed < dailyCycleMs) {
      gameAudio.playErrorBuzz();
      showToast(
        `Next reward in ${formatCountdown((dailyCycleMs - elapsed) / 1000)}`,
        'amber'
      );
      return;
    }
    const idx = dailyStreakRef.current >= 7 ? 0 : dailyStreakRef.current;
    const reward = DAILY_REWARDS[idx];
    const nextStreak = idx + 1;
    const now = Date.now();
    const todayKey = getLocalDateKey(new Date(now));

    dailyStreakRef.current = nextStreak;
    lastDailyClaimTsRef.current = now;
    lastDailyClaimDateRef.current = todayKey;
    setDailyStreakDay(nextStreak);
    setLastDailyClaimTs(now);
    setLastDailyClaimDate(todayKey);

    const nextCrown = crownPointsRef.current + reward.crownPoints;
    crownPointsRef.current = nextCrown;
    setCrownPoints(nextCrown);

    const nextEnergy = Math.min(maxEnergy, energyRef.current + reward.energyRestore);
    energyRef.current = nextEnergy;
    setEnergy(nextEnergy);
    lastEnergyTsRef.current = now;

    gameAudio.playLevelUpStinger();
    pushHistory(
      'daily',
      `Daily Reward Day ${reward.day}`,
      `+${reward.coins} coins, +${reward.crownPoints} ★, +${reward.energyRestore} energy, +${reward.bonusXp} XP.`,
      reward.coins,
      reward.bonusXp,
      reward.crownPoints,
      'chest'
    );
    showToast(
      `Day ${reward.day}! +${reward.coins} Coins & +${reward.crownPoints} ★`,
      'gold'
    );
    awardCoinsAndXp(reward.coins, reward.bonusXp, {
      countMissionCoins: true,
      immediateSave: true,
    });
  }, [awardCoinsAndXp, dailyCycleMs, maxEnergy, pushHistory, showToast]);

  // --- DAILY SPIN WHEEL (Strictly Free Once Per Local Calendar Day) ---
  const todayKey = getLocalDateKey(new Date(nowTs));
  const canSpinToday = lastSpinDate !== todayKey;
  const nextSpinCountdown = formatHmsCountdown(getMsUntilNextLocalMidnight(nowTs));

  const applySpinReward = useCallback(
    (prize: SpinWheelSliceDef) => {
      const spinDateKey = getLocalDateKey();
      lastSpinDateRef.current = spinDateKey;
      setLastSpinDate(spinDateKey);
      setSpinResult(prize);

      gameAudio.playLevelUpStinger();

      if (prize.kind === 'coins') {
        pushHistory(
          'spin',
          `Daily Spin: +${prize.amount} Coins`,
          `Won ${prize.label} from your daily free spin.`,
          prize.amount,
          undefined,
          undefined,
          'coin'
        );
        showToast(`Daily Spin Won: +${prize.amount} Coins!`, 'gold');
        awardCoinsAndXp(prize.amount, 0, {
          countMissionCoins: true,
          immediateSave: true,
        });
      } else if (prize.kind === 'energy') {
        energyRef.current = maxEnergy;
        setEnergy(maxEnergy);
        lastEnergyTsRef.current = Date.now();
        pushHistory(
          'spin',
          'Daily Spin: Full Energy',
          `Energy restored to ${maxEnergy}/${maxEnergy} from daily free spin.`,
          undefined,
          undefined,
          undefined,
          'energy'
        );
        showToast('Daily Spin Won: Full Energy!', 'cyan');
        persistCurrentState();
      } else {
        const nextRank = tapPowerRankRef.current + prize.amount;
        tapPowerRankRef.current = nextRank;
        setTapPowerRank(nextRank);
        pushHistory(
          'spin',
          'Daily Spin: +1 Tap Power',
          `Tap Power permanently upgraded to Lv.${nextRank}!`,
          undefined,
          undefined,
          undefined,
          'gear'
        );
        showToast(`Daily Spin Won: Tap Power Lv.${nextRank}!`, 'gold');
        persistCurrentState();
      }
    },
    [awardCoinsAndXp, maxEnergy, persistCurrentState, pushHistory, showToast]
  );

  const handleSpinWheel = useCallback(() => {
    if (isSpinningRef.current) return;
    if (lastSpinDateRef.current === getLocalDateKey()) {
      gameAudio.playErrorBuzz();
      showToast('Daily free spin already claimed today!', 'amber');
      return;
    }

    // Weighted random pre-selection
    const totalWeight = SPIN_WHEEL_SLICES.reduce((acc, s) => acc + s.weight, 0);
    let pick = Math.random() * totalWeight;
    let winIndex = 0;
    for (let i = 0; i < SPIN_WHEEL_SLICES.length; i++) {
      pick -= SPIN_WHEEL_SLICES[i].weight;
      if (pick <= 0) {
        winIndex = i;
        break;
      }
    }

    const sliceAngle = 360 / SPIN_WHEEL_SLICES.length;
    const winCenterDeg = winIndex * sliceAngle + sliceAngle / 2;
    const targetMod = (360 - (winCenterDeg % 360)) % 360;
    const startRot = wheelRotationRef.current;
    const baseFull = Math.ceil(startRot / 360) * 360;
    const finalRot = baseFull + 6 * 360 + targetMod;
    const durationMs = 3900;
    const startTime = performance.now();

    isSpinningRef.current = true;
    setIsSpinning(true);
    setSpinResult(null);

    let lastTickSlice = Math.floor(((360 - (startRot % 360)) % 360) / sliceAngle);

    const step = (now: number) => {
      const t = clamp((now - startTime) / durationMs, 0, 1);
      // Smooth cubic ease-out deceleration
      const eased = 1 - Math.pow(1 - t, 3);
      const curRot = startRot + (finalRot - startRot) * eased;
      wheelRotationRef.current = curRot;
      setWheelRotation(curRot);

      const curSlice =
        Math.floor(((360 - (curRot % 360)) % 360) / sliceAngle) %
        SPIN_WHEEL_SLICES.length;
      if (curSlice !== lastTickSlice) {
        lastTickSlice = curSlice;
        gameAudio.playTone({
          type: 'triangle',
          freq: 760 + (1 - t) * 280,
          dur: 0.028,
          gain: 0.06,
        });
      }

      if (t < 1) {
        spinRafRef.current = requestAnimationFrame(step);
      } else {
        spinRafRef.current = null;
        isSpinningRef.current = false;
        setIsSpinning(false);
        applySpinReward(SPIN_WHEEL_SLICES[winIndex]);
      }
    };

    spinRafRef.current = requestAnimationFrame(step);
  }, [applySpinReward, showToast]);

  // --- DAILY MISSIONS CLAIM ---
  const handleClaimMission = useCallback(
    (missionId: string) => {
      const def = DAILY_MISSIONS.find((m) => m.id === missionId);
      if (!def) return;
      const cur = ensureTodayMissions();
      if (cur.claimedIds.includes(def.id)) return;

      const progress =
        def.metric === 'taps'
          ? cur.taps
          : def.metric === 'coins'
          ? cur.coinsEarned
          : cur.bestCombo;
      if (progress < def.target) {
        gameAudio.playErrorBuzz();
        return;
      }

      const nextMissions: DailyMissionsState = {
        ...cur,
        claimedIds: [...cur.claimedIds, def.id],
      };
      dailyMissionsRef.current = nextMissions;
      setDailyMissions(nextMissions);

      const sim = simRef.current;
      spawnBurstParticles(
        sim.coinCenterX,
        sim.coinCenterY,
        22,
        [THEME.goldBright, THEME.emeraldSuccess, THEME.cyanAccent, '#ffffff'],
        90,
        250,
        'diamond'
      );
      gameAudio.playPowerupChime();
      gameAudio.playCoinPickup();

      pushHistory(
        'mission',
        `Mission Complete: ${def.title}`,
        `Claimed daily mission reward (+${def.rewardCoins} coins).`,
        def.rewardCoins,
        undefined,
        undefined,
        'coin'
      );
      showToast(`Mission Reward! +${def.rewardCoins} Coins`, 'gold');

      awardCoinsAndXp(def.rewardCoins, 0, {
        countMissionCoins: false,
        immediateSave: true,
      });
    },
    [awardCoinsAndXp, ensureTodayMissions, pushHistory, showToast, spawnBurstParticles]
  );

  // --- KEYBOARD HANDLER (Space/Enter taps coin on Home; Escape closes modals / toggles Menu) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape' || e.code === 'Escape') {
        if (e.repeat) return;
        lastCancelRef.current = true;
        if (levelUpModalRef.current !== null) {
          setLevelUpModal(null);
          return;
        }
        if (activePackModalRef.current !== null) {
          setActivePackModal(null);
          return;
        }
        if (isHowToPlayOpenRef.current) {
          dismissHowToPlay();
          return;
        }
        if (isLeaderboardOpenRef.current) {
          setIsEditingName(false);
          setIsLeaderboardOpen(false);
          return;
        }
        if (isSpinOpenRef.current && !isSpinningRef.current) {
          setIsSpinOpen(false);
          return;
        }
        if (isMissionsOpenRef.current) {
          setIsMissionsOpen(false);
          return;
        }
        if (isDailyOpenRef.current) {
          setIsDailyOpen(false);
          return;
        }
        if (activeViewRef.current !== 'HOME' && !isGameMenuOpenRef.current) {
          setActiveView('HOME');
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen((open) => !open);
          return;
        }
        return;
      }

      if (
        (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') &&
        !e.repeat &&
        gameStateRef.current.status === 'PLAYING' &&
        !isGameMenuOpenRef.current &&
        !isHowToPlayOpenRef.current &&
        !isLeaderboardOpenRef.current &&
        !isDailyOpenRef.current &&
        !isMissionsOpenRef.current &&
        !isSpinOpenRef.current &&
        levelUpModalRef.current === null &&
        activePackModalRef.current === null &&
        activeViewRef.current === 'HOME'
      ) {
        const active = document.activeElement;
        const isButtonFocused =
          active instanceof HTMLElement &&
          active.matches('button:not([disabled]), input, select, textarea');
        if (!isButtonFocused) {
          e.preventDefault();
          performCoinTap();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dismissHowToPlay, performCoinTap]);

  // --- DIRECT CANVAS POINTER TAPPING (Checks Golden Bonus Coin FIRST!) ---
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        activeViewRef.current !== 'HOME' ||
        isGameMenuOpenRef.current ||
        isHowToPlayOpenRef.current ||
        isLeaderboardOpenRef.current ||
        isDailyOpenRef.current ||
        isMissionsOpenRef.current ||
        isSpinOpenRef.current ||
        levelUpModalRef.current !== null ||
        activePackModalRef.current !== null
      ) {
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const sim = simRef.current;

      // 1. Check flying Golden Bonus Coin first (generous >= 76px diameter target, 0 energy!)
      if (sim.goldenBonus.active) {
        const bDist = Math.hypot(x - sim.goldenBonus.x, y - sim.goldenBonus.y);
        if (bDist <= 42) {
          catchGoldenBonusCoin();
          return;
        }
      }

      // 2. Check central TAP coin
      const dist = Math.hypot(x - sim.coinCenterX, y - sim.coinCenterY);
      if (dist <= sim.coinRadius * 1.45) {
        performCoinTap(x, y);
      }
    },
    [catchGoldenBonusCoin, performCoinTap]
  );

  // --- SIMULATION UPDATE LOOP (dt in seconds) ---
  const update = (dt: number) => {
    const sim = simRef.current;
    sim.ambientTime += dt;
    sim.rayAngle +=
      dt * (0.14 + Math.min(0.6, (sim.comboMultiplier - 1) * 0.12));

    const isPausedByMenu =
      isGameMenuOpenRef.current ||
      isHowToPlayOpenRef.current ||
      isLeaderboardOpenRef.current;

    // 1. Coin spring-damper bounce physics
    const stiffness = 170;
    const damping = 13.5;
    const springAcc =
      (1 - sim.coinScale) * stiffness - sim.coinScaleVel * damping;
    sim.coinScaleVel += springAcc * dt;
    sim.coinScale = clamp(sim.coinScale + sim.coinScaleVel * dt, 0.78, 1.24);
    sim.coinPressGlow = Math.max(0, sim.coinPressGlow - dt * 2.4);
    sim.emptyEnergyPulse = Math.max(0, sim.emptyEnergyPulse - dt * 2.0);
    sim.autoNodeFlash = Math.max(0, sim.autoNodeFlash - dt * 3.0);

    // Coin sprite animation
    const activeRenderer = skinRenderersRef.current?.[equippedSkinRef.current];
    if (sim.coinSpinTimer > 0 && activeRenderer) {
      sim.coinSpinTimer = Math.max(0, sim.coinSpinTimer - dt);
      const speedMult = sim.coinSpinTimer > 0.2 ? 2.4 : 1.4;
      sim.coinAnim = activeRenderer.getNextState(sim.coinAnim, dt * speedMult);
      if (sim.coinSpinTimer === 0) {
        sim.coinAnim.currentAction = 'idle';
        sim.coinAnim.currentFrame = 0;
        sim.coinAnim.timer = 0;
      }
    } else if (activeRenderer) {
      if (equippedSkinRef.current === 'gold') {
        sim.coinAnim.currentFrame = 0;
      } else {
        // Let shimmering silver / diamond / fire coins gently breathe & gleam
        sim.coinAnim.currentAction = 'idle';
        sim.coinAnim = activeRenderer.getNextState(sim.coinAnim, dt * 0.85);
      }
    }

    if (crownRendererRef.current) {
      sim.crownAnim = crownRendererRef.current.getNextState(sim.crownAnim, dt);
    }

    // Screen shake decay
    if (sim.shakeTime > 0) {
      sim.shakeTime = Math.max(0, sim.shakeTime - dt);
      if (sim.shakeTime === 0) sim.shakeMagnitude = 0;
    }

    if (sim.levelUpBannerTimer > 0) {
      sim.levelUpBannerTimer = Math.max(0, sim.levelUpBannerTimer - dt);
    }

    // Combo decay & smooth draining bar update
    const comboWindow = getConfig('comboWindowSec') as number;
    if (sim.comboTimer > 0) {
      sim.comboTimer -= dt;
      if (sim.comboTimer <= 0) {
        sim.comboTimer = 0;
        sim.comboStreak = 0;
        sim.comboMultiplier = 1;
        setComboUi({ streak: 0, multiplier: 1, ratio: 0 });
      } else {
        sim.comboUiAccum += dt;
        if (sim.comboUiAccum >= 0.08) {
          sim.comboUiAccum = 0;
          setComboUi({
            streak: sim.comboStreak,
            multiplier: sim.comboMultiplier,
            ratio: clamp(sim.comboTimer / Math.max(0.1, comboWindow), 0, 1),
          });
        }
      }
    }

    // Ambient rising fire embers while combo >= x2 on Home
    if (
      sim.comboMultiplier >= 2 &&
      activeViewRef.current === 'HOME' &&
      gameStateRef.current.status === 'PLAYING' &&
      !isPausedByMenu
    ) {
      const rate =
        sim.comboMultiplier >= 5 ? 0.045 : sim.comboMultiplier >= 3 ? 0.08 : 0.14;
      sim.fireEmberAccum += dt;
      while (sim.fireEmberAccum >= rate) {
        sim.fireEmberAccum -= rate;
        const a = Math.random() * Math.PI * 2;
        const r = sim.coinRadius * (0.9 + Math.random() * 0.25);
        const ex = sim.coinCenterX + Math.cos(a) * r;
        const ey = sim.coinCenterY + Math.sin(a) * r;
        sim.particles.push({
          x: ex,
          y: ey,
          vx: (Math.random() - 0.5) * 42,
          vy: -65 - Math.random() * (sim.comboMultiplier >= 5 ? 115 : 70),
          size:
            sim.comboMultiplier >= 5
              ? 3.2 + Math.random() * 4
              : 2.4 + Math.random() * 2.8,
          color:
            sim.comboMultiplier >= 5
              ? Math.random() > 0.45
                ? '#fb923c'
                : Math.random() > 0.4
                ? '#fef08a'
                : '#ef4444'
              : sim.comboMultiplier >= 3
              ? Math.random() > 0.5
                ? '#fb923c'
                : '#fde047'
              : '#fde047',
          alpha: 0.95,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          gravity: -50,
          rotation: 0,
          vRot: 0,
          shape: 'ember',
        });
      }
    }

    // Energy regen, Auto-Tapper & Golden Bonus Coin cycle run while PLAYING
    if (gameStateRef.current.status === 'PLAYING' && !isPausedByMenu) {
      // Passive Energy Refill
      if (energyRef.current < maxEnergy) {
        const interval =
          (getConfig('energyRefillIntervalSec') as number) *
          (assistOnRef.current
            ? (getConfig('assistEnergyRegenFactor') as number)
            : 1);
        sim.energyAccumSec += dt;
        if (sim.energyAccumSec >= interval) {
          const gained = Math.floor(sim.energyAccumSec / interval);
          sim.energyAccumSec -= gained * interval;
          const nextE = Math.min(maxEnergy, energyRef.current + gained);
          energyRef.current = nextE;
          lastEnergyTsRef.current = Date.now();
          setEnergy(nextE);
          scheduleSave();
        }
      } else {
        sim.energyAccumSec = 0;
        lastEnergyTsRef.current = Date.now();
      }

      // Auto-Tapper (earns coins every second without draining energy!)
      if (autoTapperRankRef.current > 0) {
        const autoInterval = getConfig('autoTapperIntervalSec') as number;
        sim.autoTapTimer += dt;
        if (sim.autoTapTimer >= autoInterval) {
          sim.autoTapTimer -= autoInterval;
          const earned = autoTapperRankRef.current;
          const xpEarned = Math.max(1, Math.round(earned * 1.5));
          sim.autoNodeFlash = 1;
          if (activeViewRef.current === 'HOME') {
            const angle = sim.ambientTime * 1.8;
            const px =
              sim.coinCenterX + Math.cos(angle) * (sim.coinRadius * 1.18);
            const py =
              sim.coinCenterY + Math.sin(angle) * (sim.coinRadius * 1.18);
            spawnPopup(px, py, `+${earned}`, THEME.cyanAccent, 18);
            spawnBurstParticles(
              px,
              py,
              3,
              [THEME.cyanAccent, THEME.goldBright],
              35,
              95,
              'circle'
            );
          }
          awardCoinsAndXp(earned, xpEarned, { countMissionCoins: true });
        }
      }

      // Flying Golden Bonus Coin cycle (every 30s of active play, spawns on Home only)
      const bonus = sim.goldenBonus;
      const canShowBonusHere =
        activeViewRef.current === 'HOME' &&
        !isDailyOpenRef.current &&
        !isMissionsOpenRef.current &&
        !isSpinOpenRef.current &&
        !isLeaderboardOpenRef.current &&
        !activePackModalRef.current &&
        !levelUpModalRef.current;

      if (!bonus.active) {
        sim.nextBonusTimer = Math.max(0, sim.nextBonusTimer - dt);
        if (sim.nextBonusTimer <= 0 && canShowBonusHere) {
          const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
          const minY = 64;
          const maxY = Math.max(minY + 40, sim.viewportH - 220);
          bonus.active = true;
          bonus.dir = dir;
          bonus.progress = 0;
          bonus.duration = 6.2;
          bonus.baseY = minY + Math.random() * (maxY - minY);
          bonus.amp = 22 + Math.random() * 24;
          bonus.freq = 2.0 + Math.random() * 1.1;
          bonus.phase = Math.random() * Math.PI * 2;
          bonus.trailAccum = 0;
          bonus.x = dir === 1 ? -46 : sim.viewportW + 46;
          bonus.y = bonus.baseY;
        }
      } else {
        if (!canShowBonusHere) {
          // Pause gracefully if player opened a modal
        } else {
          bonus.progress += dt / bonus.duration;
          if (bonus.progress >= 1) {
            bonus.active = false;
            sim.nextBonusTimer = getConfig('goldenBonusIntervalSec') as number;
          } else {
            const startX = bonus.dir === 1 ? -46 : sim.viewportW + 46;
            const endX = bonus.dir === 1 ? sim.viewportW + 46 : -46;
            bonus.x = startX + (endX - startX) * bonus.progress;
            bonus.y =
              bonus.baseY +
              Math.sin(bonus.progress * Math.PI * 2 * bonus.freq + bonus.phase) *
                bonus.amp;

            if (bonusCoinRendererRef.current) {
              bonus.anim = bonusCoinRendererRef.current.getNextState(
                bonus.anim,
                dt * 1.5
              );
            }

            // Sparkling golden trail
            bonus.trailAccum += dt;
            if (bonus.trailAccum >= 0.045) {
              bonus.trailAccum = 0;
              sim.particles.push({
                x: bonus.x - bonus.dir * 16 + (Math.random() - 0.5) * 10,
                y: bonus.y + (Math.random() - 0.5) * 12,
                vx: -bonus.dir * (18 + Math.random() * 24),
                vy: (Math.random() - 0.5) * 28 - 10,
                size: 3 + Math.random() * 3.5,
                color: Math.random() > 0.4 ? THEME.goldBright : '#ffffff',
                alpha: 1,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.25,
                gravity: 25,
                rotation: Math.random() * Math.PI * 2,
                vRot: 4,
                shape: 'diamond',
              });
            }
          }
        }
      }
    }

    // Update Floating Popups
    for (let i = sim.popups.length - 1; i >= 0; i--) {
      const p = sim.popups[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        sim.popups.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
    }

    // Update Particles
    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        sim.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.rotation += pt.vRot * dt;
      pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
    }

    // Update Ripple Rings
    for (let i = sim.ripples.length - 1; i >= 0; i--) {
      const r = sim.ripples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        sim.ripples.splice(i, 1);
        continue;
      }
      const progress = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - progress, 3);
      r.radius =
        sim.coinRadius * 0.85 +
        (r.maxRadius - sim.coinRadius * 0.85) * eased;
    }
  };

  // --- CANVAS RENDER LOOP ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    const wrap = canvasWrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const viewW = Math.max(200, Math.floor(wrap.clientWidth));
    const viewH = Math.max(180, Math.floor(wrap.clientHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingW = Math.floor(viewW * dpr);
    const backingH = Math.floor(viewH * dpr);
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;

    const sim = simRef.current;
    const skin = getCoinSkinDef(equippedSkinRef.current);
    sim.viewportW = viewW;
    sim.viewportH = viewH;

    // Position the central coin cleanly with generous clearance above bottom bars & below combo badge
    const isShortLandscape = viewH < 320;
    const bottomReserve = isShortLandscape ? 94 : viewH < 520 ? 132 : 164;
    const usableH = Math.max(120, viewH - bottomReserve);
    const coinRadius = clamp(
      Math.min(viewW * 0.27, usableH * 0.36),
      54,
      138
    );
    const cx = viewW * 0.5;
    const cy = Math.max(coinRadius + 24, usableH * 0.52);
    sim.coinCenterX = cx;
    sim.coinCenterY = cy;
    sim.coinRadius = coinRadius;

    // Micro camera shake
    ctx.save();
    if (sim.shakeTime > 0 && sim.shakeMagnitude > 0) {
      const mag = sim.shakeMagnitude * (sim.shakeTime / 0.35);
      ctx.translate(
        (Math.random() - 0.5) * mag * 2,
        (Math.random() - 0.5) * mag * 2
      );
    }

    // 1. Full-bleed dark royal vault backdrop
    drawCoverImage(ctx, assets['bg_dark_vault'], viewW, viewH);

    // Subtle dark vignette for ultra crisp contrast
    const vig = ctx.createRadialGradient(
      cx,
      cy,
      Math.max(1, coinRadius * 0.35),
      cx,
      cy,
      Math.max(viewW, viewH) * 0.78
    );
    vig.addColorStop(0, `${skin.glowRgba}0.09)`);
    vig.addColorStop(0.45, 'rgba(13, 17, 24, 0.22)');
    vig.addColorStop(1, 'rgba(6, 9, 14, 0.7)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Rotating ambient sun-rays behind the coin
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sim.rayAngle);
    const rayCount = 12;
    const rayOuter = coinRadius * (2.35 + sim.coinPressGlow * 0.32);
    const rayAlpha =
      0.065 +
      sim.coinPressGlow * 0.09 +
      Math.min(0.11, (sim.comboMultiplier - 1) * 0.03);
    ctx.fillStyle =
      sim.comboMultiplier >= 3
        ? `rgba(251, 146, 60, ${rayAlpha.toFixed(3)})`
        : `${skin.rayRgba}${rayAlpha.toFixed(3)})`;
    for (let i = 0; i < rayCount; i++) {
      const a0 = (Math.PI * 2 * i) / rayCount;
      const a1 = a0 + Math.PI / (rayCount * 2.1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, Math.max(0, rayOuter), a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Soft glowing radial aura behind coin (tinted by equipped skin!)
    const glowRadius =
      coinRadius *
      (1.8 +
        sim.coinPressGlow * 0.28 +
        Math.sin(sim.ambientTime * 2.4) * 0.05);
    const aura = ctx.createRadialGradient(
      cx,
      cy,
      Math.max(1, coinRadius * 0.4),
      cx,
      cy,
      Math.max(2, glowRadius)
    );
    if (energyRef.current <= 0 && sim.emptyEnergyPulse > 0) {
      aura.addColorStop(0, 'rgba(245, 158, 11, 0.48)');
      aura.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
      aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
    } else {
      aura.addColorStop(
        0,
        `${skin.glowRgba}${(0.3 + sim.coinPressGlow * 0.24).toFixed(3)})`
      );
      aura.addColorStop(0.52, `${skin.glowRgba}0.12)`);
      aura.addColorStop(1, `${skin.glowRgba}0)`);
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, glowRadius), 0, Math.PI * 2);
    ctx.fill();

    // 4. Outer subtle XP progress track ring framing the coin
    const ringRadius = coinRadius * 1.12;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = Math.max(3, coinRadius * 0.042);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, ringRadius), 0, Math.PI * 2);
    ctx.stroke();

    const neededXp = Math.max(1, getXpForLevel(playerLevelRef.current));
    const xpRatio = clamp(xpRef.current / neededXp, 0, 1);
    if (xpRatio > 0.005) {
      const startA = -Math.PI / 2;
      const endA = startA + Math.PI * 2 * xpRatio;
      const ringGrad = ctx.createLinearGradient(
        cx - ringRadius,
        cy - ringRadius,
        cx + ringRadius,
        cy + ringRadius
      );
      ringGrad.addColorStop(0, skin.accentHex);
      ringGrad.addColorStop(0.55, THEME.yellowBolt);
      ringGrad.addColorStop(1, THEME.cyanAccent);
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = Math.max(3.5, coinRadius * 0.048);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, ringRadius), startA, endA);
      ctx.stroke();
    }

    // 5. Orbiting Auto-Tapper Kinetic Nodes
    const autoNodes = Math.min(8, autoTapperRankRef.current);
    if (autoNodes > 0) {
      const orbitR = ringRadius + Math.max(10, coinRadius * 0.09);
      for (let i = 0; i < autoNodes; i++) {
        const a = sim.ambientTime * 1.25 + (Math.PI * 2 * i) / autoNodes;
        const nx = cx + Math.cos(a) * orbitR;
        const ny = cy + Math.sin(a) * orbitR;
        const nodeR = 4.5 + sim.autoNodeFlash * 3.5;
        ctx.fillStyle = sim.autoNodeFlash > 0.1 ? '#e0faff' : THEME.cyanAccent;
        ctx.beginPath();
        ctx.arc(nx, ny, Math.max(0, nodeR), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. Ripple rings emitted on tap
    for (let i = 0; i < sim.ripples.length; i++) {
      const r = sim.ripples[i];
      const alpha = Math.max(0, 1 - r.life / r.maxLife) * 0.72;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.5, 4 * (1 - r.life / r.maxLife));
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(0, r.radius), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 7. FIRE EFFECT RING DIRECTLY AROUND THE COIN (active when combo >= x2!)
    const comboWindow = getConfig('comboWindowSec') as number;
    const comboRatio = clamp(sim.comboTimer / Math.max(0.1, comboWindow), 0, 1);
    drawComboFireEffect(
      ctx,
      cx,
      cy,
      coinRadius,
      sim.comboMultiplier,
      sim.ambientTime,
      comboRatio
    );

    // 8. Hero Central Coin (equipped skin animated via SpriteRenderer)
    const breathe = 1 + Math.sin(sim.ambientTime * 2.2) * 0.018;
    const drawScale = sim.coinScale * breathe;
    const drawSize = coinRadius * 2.08 * drawScale;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      coinRadius * 0.94,
      Math.max(0, coinRadius * 0.72 * drawScale),
      Math.max(0, coinRadius * 0.13),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    const activeRenderer = skinRenderersRef.current?.[equippedSkinRef.current];
    const primaryAsset =
      (assets?.[`${skin.spriteKey}_idle`]||`assets/images/${skin.spriteKey}_idle.png`) || (assets?.[`${skin.spriteKey}_other`]||`assets/images/${skin.spriteKey}_other.png`);
    if (activeRenderer && primaryAsset && primaryAsset.complete && primaryAsset.naturalWidth > 0) {
      activeRenderer.draw(
        ctx,
        sim.coinAnim,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize,
        assets,
        false
      );
    } else {
      const cg = ctx.createRadialGradient(-24, -24, 10, 0, 0, coinRadius);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.65, skin.accentHex);
      cg.addColorStop(1, '#1e293b');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, coinRadius * drawScale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = skin.pillBorder;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();

    // 9. Crisp "TAP" Pill Badge hugging lower coin rim
    if (activeViewRef.current === 'HOME' && gameStateRef.current.status === 'PLAYING') {
      const pillW = clamp(coinRadius * 0.78, 70, 98);
      const pillH = clamp(coinRadius * 0.25, 24, 30);
      const pillX = cx - pillW / 2;
      const pillY = cy + coinRadius * 0.76 - pillH / 2;
      const isEmpty = energyRef.current <= 0;

      ctx.save();
      drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = isEmpty ? 'rgba(68, 36, 8, 0.92)' : 'rgba(13, 17, 24, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isEmpty
        ? THEME.amberAlert
        : sim.comboMultiplier >= 5
        ? '#ef4444'
        : sim.comboMultiplier >= 3
        ? '#fb923c'
        : skin.pillBorder;
      ctx.stroke();

      ctx.fillStyle = isEmpty
        ? '#fcd34d'
        : sim.comboMultiplier >= 3
        ? '#fed7aa'
        : skin.pillText;
      ctx.font = `900 ${Math.round(pillH * 0.54)}px ${THEME.fontDisplay}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isEmpty
          ? 'WAIT'
          : sim.comboMultiplier >= 2
          ? `TAP x${sim.comboMultiplier}`
          : 'TAP',
        cx,
        pillY + pillH / 2 + 0.5
      );
      ctx.restore();
    }

    // 10. Flying Golden Bonus Coin (+50, 0 energy!)
    const bonus = sim.goldenBonus;
    if (bonus.active && activeViewRef.current === 'HOME') {
      const bHaloR = 46 + Math.sin(sim.ambientTime * 8) * 5;
      const bHalo = ctx.createRadialGradient(
        bonus.x,
        bonus.y,
        6,
        bonus.x,
        bonus.y,
        Math.max(10, bHaloR)
      );
      bHalo.addColorStop(0, 'rgba(255, 240, 130, 0.72)');
      bHalo.addColorStop(0.5, 'rgba(245, 185, 66, 0.32)');
      bHalo.addColorStop(1, 'rgba(245, 185, 66, 0)');
      ctx.fillStyle = bHalo;
      ctx.beginPath();
      ctx.arc(bonus.x, bonus.y, Math.max(0, bHaloR), 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(bonus.x, bonus.y);
      ctx.rotate(Math.sin(sim.ambientTime * 5) * 0.14);
      const bSize = 56;
      const gImg =
        assets['golden_tap_coin_other'] || assets['golden_tap_coin_idle'];
      if (bonusCoinRendererRef.current && gImg && gImg.complete && gImg.naturalWidth > 0) {
        bonusCoinRendererRef.current.draw(
          ctx,
          bonus.anim,
          -bSize / 2,
          -bSize / 2,
          bSize,
          bSize,
          assets,
          false
        );
      } else {
        ctx.fillStyle = THEME.goldBright;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // "+50" shimmer tag floating right under the flying bonus coin
      ctx.save();
      drawRoundedRectPath(ctx, bonus.x - 24, bonus.y + 24, 48, 19, 9);
      ctx.fillStyle = 'rgba(13, 17, 24, 0.92)';
      ctx.fill();
      ctx.strokeStyle = THEME.goldBright;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = THEME.goldBright;
      ctx.font = `900 11px ${THEME.fontMono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${getConfig('goldenBonusReward')}`, bonus.x, bonus.y + 34);
      ctx.restore();
    }

    // 11. Particles (sparks, embers & confetti)
    for (let i = 0; i < sim.particles.length; i++) {
      const pt = sim.particles[i];
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotation);
      ctx.fillStyle = pt.color;
      if (pt.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.72, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.72, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === 'confetti') {
        ctx.fillRect(-pt.size, -pt.size * 0.45, pt.size * 2, pt.size * 0.9);
      } else if (pt.shape === 'ember') {
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0, pt.size * 0.7), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0, pt.size * 0.65), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 12. Floating "+N" popups
    for (let i = 0; i < sim.popups.length; i++) {
      const p = sim.popups[i];
      const alpha = Math.max(0, 1 - Math.pow(p.life / p.maxLife, 1.4));
      const popScale = 1 + (1 - Math.min(1, p.life / 0.14)) * 0.25;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${p.size}px ${THEME.fontMono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 14, 22, 0.9)';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      if (p.subText) {
        ctx.font = `800 ${Math.max(11, Math.round(p.size * 0.46))}px ${THEME.fontMono}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(10, 14, 22, 0.92)';
        ctx.strokeText(p.subText, 0, Math.round(p.size * 0.68));
        ctx.fillStyle = THEME.cyanBright;
        ctx.fillText(p.subText, 0, Math.round(p.size * 0.68));
      }
      ctx.restore();
    }

    // 13. Subtle Level-Up Crown Flash on Canvas
    if (sim.levelUpBannerTimer > 0 && crownRendererRef.current && !levelUpModalRef.current) {
      const bannerAlpha = clamp(sim.levelUpBannerTimer / 0.55, 0, 1);
      const floatY = cy - coinRadius - 36 - (2.6 - sim.levelUpBannerTimer) * 8;
      ctx.save();
      ctx.globalAlpha = bannerAlpha;
      crownRendererRef.current.draw(
        ctx,
        sim.crownAnim,
        cx - 38,
        floatY - 38,
        76,
        46,
        assets,
        false
      );
      ctx.restore();
    }

    ctx.restore();
  };

  // --- REF-CACHED GAME LOOP ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  const drawCanvasFrame = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawRef.current(ctx);
  }, []);

  const handleCancelInput = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const cancelPressed = input.actions.cancel;
    if (cancelPressed && !lastCancelRef.current) {
      const currentStatus = gameStateRef.current.status;
      if (currentStatus === 'START') {
        exitChat({}).catch(() => {});
      }
    }
    lastCancelRef.current = cancelPressed;
  }, [exitChat, inputRef]);

  useEffect(() => {
    if (!isPageVisible) return;

    stepperRef.current = createFixedStepper(
      getConfig('stepMs') as number,
      getConfig('maxSubSteps') as number
    );
    let raf = 0;
    const loop = (time: number) => {
      handleCancelInput();
      stepperRef.current?.(time, (dt) => updateRef.current(dt));
      drawCanvasFrame();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [assetsReady, drawCanvasFrame, handleCancelInput, isPageVisible]);

  // Derived HUD metrics
  const coinsPerTap = (getConfig('baseCoinsPerTap') as number) + tapPowerRank;
  const xpNeeded = getXpForLevel(playerLevel);
  const xpPct = clamp((xp / Math.max(1, xpNeeded)) * 100, 0, 100);
  const energyPct = clamp((energy / Math.max(1, maxEnergy)) * 100, 0, 100);
  const refillInterval =
    (getConfig('energyRefillIntervalSec') as number) *
    (assistOn ? (getConfig('assistEnergyRegenFactor') as number) : 1);
  const nextEnergySec =
    energy >= maxEnergy
      ? 0
      : Math.max(1, Math.ceil(refillInterval - simRef.current.energyAccumSec));

  const affordablePackCount = useMemo(() => {
    let count = 0;
    for (const p of COIN_PACKS) {
      if (crownPoints >= p.crownCost) count += 1;
    }
    return count;
  }, [crownPoints]);

  const claimableMissionCount = useMemo(() => {
    let count = 0;
    for (const m of DAILY_MISSIONS) {
      if (dailyMissions.claimedIds.includes(m.id)) continue;
      const val =
        m.metric === 'taps'
          ? dailyMissions.taps
          : m.metric === 'coins'
          ? dailyMissions.coinsEarned
          : dailyMissions.bestCombo;
      if (val >= m.target) count += 1;
    }
    return count;
  }, [dailyMissions]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return history;
    if (historyFilter === 'bonus') {
      return history.filter(
        (e) =>
          e.category === 'bonus' ||
          e.category === 'spin' ||
          e.category === 'mission' ||
          e.category === 'skin'
      );
    }
    return history.filter((entry) => entry.category === historyFilter);
  }, [history, historyFilter]);

  // Sorted Local Royal Rankings (lifetimeCoins / totalCoinsEarned never drops on spending!)
  const { leaderboardRows, currentPlayerRow } = useMemo(() => {
    const combined: Array<{
      id: string;
      name: string;
      level: number;
      totalCoins: number;
      isPlayer: boolean;
    }> = [
      ...LEADERBOARD_RIVALS.map((r) => ({ ...r, isPlayer: false })),
      {
        id: 'current_player',
        name: playerName.trim() || 'Player',
        level: playerLevel,
        totalCoins: lifetimeCoins,
        isPlayer: true,
      },
    ];
    combined.sort((a, b) => {
      if (b.totalCoins !== a.totalCoins) return b.totalCoins - a.totalCoins;
      if (b.level !== a.level) return b.level - a.level;
      return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
    });
    const ranked: RankedLeaderboardRow[] = combined.map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
    const playerRow = ranked.find((r) => r.isPlayer) ?? ranked[ranked.length - 1];
    return { leaderboardRows: ranked, currentPlayerRow: playerRow };
  }, [lifetimeCoins, playerLevel, playerName]);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;

  const resumeButtonRef = useAutoFocus<HTMLButtonElement>(isGameMenuOpen);

  const openMenu = () => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(true);
  };

  const openLeaderboard = () => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsEditingName(false);
    setDraftName(playerNameRef.current);
    setIsLeaderboardOpen(true);
  };

  const handleToggleSound = () => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    gameAudio.setMuted(!next);
    if (next) {
      gameAudio.playConfirmSelect();
    }
    persistCurrentState();
  };

  const handleToggleVibration = () => {
    const next = !vibrationEnabledRef.current;
    vibrationEnabledRef.current = next;
    setVibrationEnabled(next);
    gameAudio.playCrispClick();
    if (next) {
      try {
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.vibrate === 'function'
        ) {
          navigator.vibrate(12);
        }
      } catch {
        // Ignore on unsupported browsers.
      }
    }
    persistCurrentState();
  };

  const handleSavePlayerName = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = draftName.trim().slice(0, 18) || 'Player';
    playerNameRef.current = cleaned;
    setPlayerName(cleaned);
    setIsEditingName(false);
    gameAudio.playConfirmSelect();
    showToast(`Name saved: ${cleaned}`, 'cyan');
    persistCurrentState();
  };

  const handleToggleAssist = () => {
    gameAudio.playCrispClick();
    setAssistOn((a) => !a);
  };

  const handleQuitToMenu = () => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsLeaderboardOpen(false);
    setIsDailyOpen(false);
    setIsMissionsOpen(false);
    setIsSpinOpen(false);
    setLevelUpModal(null);
    setActivePackModal(null);
    setActiveView('HOME');
    setGameState((prev) => ({ ...prev, status: 'START' }));
  };

  const handleRetryLevel = () => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsLeaderboardOpen(false);
    setIsDailyOpen(false);
    setIsMissionsOpen(false);
    setIsSpinOpen(false);
    setLevelUpModal(null);
    setActivePackModal(null);
    setActiveView('HOME');
    startRun(gameStateRef.current.level, levelStartScoreRef.current);
  };

  const nextComboTarget = getNextComboThreshold(comboUi.streak);

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col select-none text-slate-50"
      style={{
        backgroundColor: THEME.bgDeep,
        fontFamily: THEME.fontDisplay,
      }}>
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#0d1118] text-amber-200">
          <div className="w-12 h-12 rounded-full border-4 border-amber-400/25 border-t-amber-400 animate-spin" />
          <div className="text-sm font-bold tracking-widest uppercase">
            Loading Royal Vault...
          </div>
        </div>
      )}

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={!soundEnabled}
        volume={getConfig('defaultMusicVolume') as number}
      />

      {/* COMPACT DEDICATED TOP HUD BAR (Zero overflow at 360px, >=44px Trophy & Menu buttons) */}
      <header className="relative z-20 shrink-0 w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1 bg-[#0f131c]/92 border-b border-white/10 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
          {/* Coin Balance Pill */}
          <div
            className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#1f2430] border border-amber-400/35 whitespace-nowrap"
            title="Virtual Coin Balance">
            {assets['coin_small_icon'] ? (
              <img
                src="/tap-coin-king/assets/images/coin_small_icon.png?v=3"
                alt=""
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0"
              />
            ) : (
              <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" />
            )}
            <span
              className="text-[10px] sm:text-xs font-extrabold text-amber-300 tabular-nums"
              style={{ fontFamily: THEME.fontMono }}>
              {formatNumber(coins)}
            </span>
          </div>

          {/* Crown Points Pill */}
          <div
            className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#1f2430] border border-cyan-400/45 whitespace-nowrap"
            title="Crown Points earned by tapping, leveling up, and Daily Rewards">
            <span className="text-cyan-300 text-[10px] sm:text-[11px] leading-none">
              ★
            </span>
            <span
              className="text-[10px] sm:text-xs font-extrabold text-cyan-200 tabular-nums"
              style={{ fontFamily: THEME.fontMono }}>
              {formatNumber(crownPoints)}
            </span>
          </div>

          {/* Level Badge Pill */}
          <div
            className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#1f2430] border border-white/15 whitespace-nowrap"
            title={`Crown Mastery Target: Level ${targetVictoryLevel}`}>
            <SpriteIcon
              id="hud-crown"
              actionConfigs={CROWN_BADGE_CONFIGS}
              assets={assets}
              width={16}
              height={11}
              paused={isGameMenuOpen}
            />
            <span className="text-[10px] sm:text-xs font-extrabold text-white tabular-nums">
              Lv.{playerLevel}
              <span className="max-[460px]:hidden text-slate-400 font-semibold">
                /{targetVictoryLevel}
              </span>
            </span>
          </div>

          {/* Power Readout Pill (hidden under 460px so header stays ultra clean) */}
          <div className="max-[460px]:hidden flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#1f2430] border border-white/10 whitespace-nowrap">
            <Zap size={12} className="text-yellow-400 shrink-0" />
            <span
              className="text-[10px] sm:text-xs font-bold text-slate-200 tabular-nums"
              style={{ fontFamily: THEME.fontMono }}>
              +{coinsPerTap}
              {autoTapperRank > 0 ? ` · ${autoTapperRank}/s` : ''}
            </span>
          </div>

          {/* Compact Daily Spin Shortcut Pill */}
          {gameState.status === 'PLAYING' && (
            <button
              onClick={() => {
                gameAudio.playCrispClick();
                setSpinResult(null);
                setIsSpinOpen(true);
              }}
              data-testid="header-spin-button"
              className={`relative flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full border text-[10px] sm:text-xs font-extrabold whitespace-nowrap transition-transform active:scale-95 cursor-pointer ${
                canSpinToday
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-[#1f2430] border-white/15 text-slate-300 hover:bg-[#2a3142]'
              }`}>
              <WheelIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Spin</span>
              {canSpinToday && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              )}
            </button>
          )}
        </div>

        {/* Right Icon Cluster: Compact Trophy Leaderboard + >=44px Menu Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={openLeaderboard}
            aria-label="Open Leaderboard"
            data-testid="header-leaderboard-button"
            className="shrink-0 w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-amber-400/35 text-amber-300 transition-transform active:scale-95 cursor-pointer"
            title="Local Royal Rankings">
            <Trophy size={18} />
          </button>

          <button
            onClick={openMenu}
            aria-label="Open Game Menu"
            data-testid="menu-button"
            className="shrink-0 w-11 h-11 min-w-[44px] min-h-[44px] sm:w-auto sm:px-3 flex items-center justify-center gap-1.5 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-cyan-400/35 text-xs font-bold text-slate-100 transition-transform active:scale-95 cursor-pointer">
            <Menu size={19} className="text-cyan-300" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </header>

      {/* MAIN PLAYFIELD CONTAINER */}
      <main
        ref={canvasWrapRef}
        className="flex-1 w-full min-h-0 relative overflow-hidden">
        {assetsReady && (
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            className="block w-full h-full cursor-pointer touch-none"
            aria-label="Glowing Tap Coin Playfield"
          />
        )}

        {/* FLOATING ANIMATED COMBO BADGE & DRAINING METER (Top-center of playfield on Home) */}
        {gameState.status === 'PLAYING' &&
          activeView === 'HOME' &&
          comboUi.streak >= 1 && (
            <div
              data-testid="combo-badge"
              className="pointer-events-none absolute top-2.5 [@media(max-height:450px)]:top-1.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1">
              <div
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full border backdrop-blur-md shadow-lg transition-all duration-150 ${
                  comboUi.multiplier >= 5
                    ? 'bg-red-950/90 border-orange-300 text-amber-100 shadow-[0_0_24px_rgba(239,68,68,0.6)] scale-105'
                    : comboUi.multiplier >= 3
                    ? 'bg-orange-950/90 border-orange-400 text-orange-100 shadow-[0_0_20px_rgba(249,115,22,0.5)]'
                    : comboUi.multiplier === 2
                    ? 'bg-amber-950/90 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                    : 'bg-[#161b26]/88 border-white/15 text-slate-200'
                }`}>
                {comboUi.multiplier >= 2 ? (
                  <FlameBadgeIcon
                    className={`w-4 h-4 shrink-0 ${
                      comboUi.multiplier >= 5
                        ? 'text-yellow-300 animate-pulse'
                        : 'text-orange-400'
                    }`}
                  />
                ) : (
                  <Sparkles size={13} className="text-amber-300 shrink-0" />
                )}
                <span
                  className="text-xs sm:text-sm font-black tracking-wide whitespace-nowrap"
                  style={{ fontFamily: THEME.fontMono }}>
                  {comboUi.multiplier >= 2
                    ? `x${comboUi.multiplier} COMBO`
                    : `STREAK ${comboUi.streak}/${nextComboTarget}`}
                </span>
                {comboUi.multiplier >= 2 && comboUi.multiplier < 5 && (
                  <span className="text-[10px] font-bold text-amber-200/80 whitespace-nowrap">
                    ({comboUi.streak}/{nextComboTarget})
                  </span>
                )}
              </div>

              {/* Smooth draining combo window timer bar */}
              <div className="w-28 sm:w-36 h-1.5 rounded-full bg-black/60 border border-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${clamp(comboUi.ratio * 100, 0, 100)}%`,
                    background:
                      comboUi.multiplier >= 5
                        ? 'linear-gradient(90deg, #ef4444, #f97316, #fef08a)'
                        : comboUi.multiplier >= 3
                        ? 'linear-gradient(90deg, #ea580c, #fb923c, #fde047)'
                        : comboUi.multiplier === 2
                        ? 'linear-gradient(90deg, #d97706, #facc15, #fef08a)'
                        : 'linear-gradient(90deg, #38bdf8, #facc15)',
                  }}
                />
              </div>
            </div>
          )}

        {/* Toast Notification (non-blocking pill positioned cleanly above modals) */}
        {toastMsg && (
          <div className="pointer-events-none fixed top-24 [@media(max-height:450px)]:top-14 left-1/2 -translate-x-1/2 z-[65] px-3">
            <div
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-xl border backdrop-blur-md whitespace-nowrap ${
                toastMsg.tone === 'cyan'
                  ? 'bg-cyan-950/92 border-cyan-400/70 text-cyan-200'
                  : toastMsg.tone === 'amber'
                  ? 'bg-amber-950/92 border-amber-400/70 text-amber-200'
                  : 'bg-[#1f2430]/95 border-amber-300/80 text-amber-200'
              }`}>
              {toastMsg.text}
            </div>
          </div>
        )}

        {/* HOME LOWER HUD: XP BAR + ENERGY GAUGE + 4-BUTTON NAV DOCK */}
        {gameState.status === 'PLAYING' && activeView === 'HOME' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 [@media(max-height:450px)]:gap-1 px-2.5 sm:px-3 pb-2.5 [@media(max-height:450px)]:pb-1.5">
            {/* Progress Gauges Row */}
            <div className="w-full max-w-md flex flex-col [@media(max-height:450px)]:flex-row gap-1.5 [@media(max-height:450px)]:gap-2">
              {/* Level XP Progress Bar */}
              <div className="flex-1 bg-[#161b26]/88 border border-white/10 rounded-xl px-2.5 py-1.5 [@media(max-height:450px)]:py-1 backdrop-blur-md">
                <div className="flex items-center justify-between text-[10px] font-bold mb-1 [@media(max-height:450px)]:mb-0.5">
                  <span className="text-amber-300 uppercase tracking-wider">
                    Lv.{playerLevel}{' '}
                    <span className="text-slate-400 font-semibold normal-case">
                      → Lv.{playerLevel + 1}
                    </span>
                  </span>
                  <span
                    className="text-slate-200 tabular-nums"
                    style={{ fontFamily: THEME.fontMono }}>
                    {formatNumber(xp)} / {formatNumber(xpNeeded)} XP
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${xpPct}%`,
                      background:
                        'linear-gradient(90deg, #f59e0b 0%, #facc15 60%, #fef08a 100%)',
                    }}
                  />
                </div>
              </div>

              {/* Energy Gauge Bar */}
              <div
                className={`flex-1 bg-[#161b26]/88 border rounded-xl px-2.5 py-1.5 [@media(max-height:450px)]:py-1 backdrop-blur-md transition-colors ${
                  energy <= 0 ? 'border-amber-400/70' : 'border-cyan-400/20'
                }`}>
                <div className="flex items-center justify-between text-[10px] font-bold mb-1 [@media(max-height:450px)]:mb-0.5">
                  <span className="flex items-center gap-1 text-cyan-300 uppercase tracking-wider">
                    {assets['energy_bolt_icon'] ? (
                      <img
                        src="/tap-coin-king/assets/images/energy_bolt_icon.png?v=3"
                        alt=""
                        className="w-2.5 h-4 object-contain shrink-0"
                      />
                    ) : (
                      <Zap size={11} className="text-cyan-300" />
                    )}
                    Energy
                  </span>
                  <span
                    className={`tabular-nums ${
                      energy <= 0 ? 'text-amber-300' : 'text-slate-200'
                    }`}
                    style={{ fontFamily: THEME.fontMono }}>
                    {energy}/{maxEnergy}
                    <span className="text-slate-400 font-semibold ml-1.5">
                      {energy >= maxEnergy ? 'FULL' : `+1 in ${nextEnergySec}s`}
                    </span>
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${energyPct}%`,
                      background:
                        energy <= 0
                          ? 'linear-gradient(90deg, #b45309, #f59e0b)'
                          : 'linear-gradient(90deg, #0891b2 0%, #22d3ee 65%, #a5f3fc 100%)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Bottom Navigation Dock (Shop, Missions, Daily, History — 44px+ targets) */}
            <nav
              aria-label="Primary Game Navigation"
              className="pointer-events-auto w-full max-w-md grid grid-cols-4 gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveView('SHOP');
                }}
                data-testid="nav-shop"
                className="relative flex items-center justify-center gap-1 min-h-[44px] [@media(max-height:450px)]:min-h-[38px] px-1.5 rounded-2xl bg-[#1f2430]/95 hover:bg-[#2a3142] border border-cyan-400/40 text-[11px] sm:text-xs font-extrabold text-cyan-200 shadow-lg transition-transform active:scale-95 cursor-pointer">
                <Package size={15} className="text-cyan-300 shrink-0" />
                <span>Shop</span>
                {affordablePackCount > 0 && (
                  <span className="absolute -top-1.5 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-cyan-400 text-[#061c24] text-[10px] font-black flex items-center justify-center shadow">
                    {affordablePackCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  ensureTodayMissions();
                  setIsMissionsOpen(true);
                }}
                data-testid="nav-missions"
                className="relative flex items-center justify-center gap-1 min-h-[44px] [@media(max-height:450px)]:min-h-[38px] px-1.5 rounded-2xl bg-[#1f2430]/95 hover:bg-[#2a3142] border border-emerald-400/40 text-[11px] sm:text-xs font-extrabold text-emerald-200 shadow-lg transition-transform active:scale-95 cursor-pointer">
                <MissionsIcon className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Missions</span>
                {claimableMissionCount > 0 && (
                  <span className="absolute -top-1.5 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-400 text-[#052e16] text-[10px] font-black flex items-center justify-center shadow animate-pulse">
                    {claimableMissionCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsDailyOpen(true);
                }}
                data-testid="nav-daily"
                className="relative flex items-center justify-center gap-1 min-h-[44px] [@media(max-height:450px)]:min-h-[38px] px-1.5 rounded-2xl bg-[#1f2430]/95 hover:bg-[#2a3142] border border-amber-400/50 text-[11px] sm:text-xs font-extrabold text-amber-200 shadow-lg transition-transform active:scale-95 cursor-pointer">
                <SpriteIcon
                  id="nav-chest"
                  actionConfigs={DAILY_CHEST_CONFIGS}
                  assets={assets}
                  width={22}
                  height={17}
                  paused={!canClaimDaily || isGameMenuOpen}
                />
                <span>Daily</span>
                {canClaimDaily && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0f131c] animate-pulse" />
                )}
              </button>

              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActiveView('HISTORY');
                }}
                data-testid="nav-history"
                className="flex items-center justify-center gap-1 min-h-[44px] [@media(max-height:450px)]:min-h-[38px] px-1.5 rounded-2xl bg-[#1f2430]/95 hover:bg-[#2a3142] border border-white/15 text-[11px] sm:text-xs font-extrabold text-slate-100 shadow-lg transition-transform active:scale-95 cursor-pointer">
                <Clock size={15} className="text-amber-300 shrink-0" />
                <span>History</span>
              </button>
            </nav>
          </div>
        )}

        {/* --- SHOP SCREEN (Tabs: Packs & Upgrades | Coin Skins) --- */}
        {gameState.status === 'PLAYING' && activeView === 'SHOP' && (
          <section
            aria-label="Shop"
            className="absolute inset-0 z-30 overflow-y-auto overflow-x-hidden touch-auto bg-[#0d1118]/96 backdrop-blur-md">
            <div className="max-w-3xl mx-auto px-3 sm:px-5 py-3.5 sm:py-5 pb-12 flex flex-col gap-4">
              {/* Shop Header */}
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setActivePackModal(null);
                        setActiveView('HOME');
                      }}
                      data-testid="shop-back-button"
                      className="shrink-0 flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl font-black text-xs sm:text-sm text-[#061c24] shadow-lg transition-transform active:scale-95 cursor-pointer hover:brightness-110"
                      style={{ backgroundColor: THEME.cyanAccent }}>
                      <ArrowLeft size={16} strokeWidth={2.6} />
                      Back
                    </button>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-2xl font-black text-amber-300 leading-tight truncate">
                        Tap Coin King
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                        {shopTab === 'packs'
                          ? 'Exchange points for coins to level up faster'
                          : 'Unlock animated coin skins with earned coins'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setActiveView('HISTORY');
                    }}
                    data-testid="shop-history-button"
                    className="shrink-0 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-white/15 text-xs font-bold text-slate-200 transition-colors cursor-pointer">
                    <Clock size={14} className="text-amber-300" />
                    History
                  </button>
                </div>

                {/* Balance Strip */}
                <div className="w-full flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#151b26] border border-white/10 px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/40 whitespace-nowrap">
                      <SpriteIcon
                        id="shop-balance-crown"
                        actionConfigs={CROWN_BADGE_CONFIGS}
                        assets={assets}
                        width={20}
                        height={13}
                        paused={isGameMenuOpen}
                      />
                      <span
                        className="text-xs sm:text-sm font-black text-cyan-200 tabular-nums"
                        style={{ fontFamily: THEME.fontMono }}>
                        {formatNumber(crownPoints)} ★
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-400/12 border border-amber-400/35 whitespace-nowrap">
                      {assets['coin_small_icon'] ? (
                        <img
                          src="/tap-coin-king/assets/images/coin_small_icon.png?v=3"
                          alt=""
                          className="w-4 h-4 object-contain shrink-0"
                        />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full bg-amber-400 inline-block" />
                      )}
                      <span
                        className="text-xs sm:text-sm font-black text-amber-300 tabular-nums"
                        style={{ fontFamily: THEME.fontMono }}>
                        {formatNumber(coins)} Coins
                      </span>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">
                    {shopTab === 'packs'
                      ? `Collection: ${claimedPackIds.length}/${COIN_PACKS.length}`
                      : `Skins: ${unlockedSkins.length}/${COIN_SKINS.length}`}
                  </span>
                </div>

                {/* Clean Top Tab Pills */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#151b26] border border-white/10">
                  <button
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setShopTab('packs');
                    }}
                    data-testid="shop-tab-packs"
                    className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      shopTab === 'packs'
                        ? 'bg-[#22d3ee] text-[#061c24] shadow'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}>
                    <Zap size={15} />
                    Packs &amp; Upgrades
                  </button>
                  <button
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setShopTab('skins');
                    }}
                    data-testid="shop-tab-skins"
                    className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      shopTab === 'skins'
                        ? 'bg-amber-400 text-[#0b1220] shadow'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}>
                    <Sparkles size={15} />
                    Coin Skins
                  </button>
                </div>
              </div>

              {shopTab === 'packs' ? (
                <>
                  {/* COIN PACKS */}
                  <div className="flex flex-col gap-2.5" data-testid="coin-packs-section">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-black tracking-wide text-white flex items-center gap-1.5">
                        <Zap size={16} className="text-yellow-400 shrink-0" />
                        Coin Packs
                      </h3>
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1f2430] border border-cyan-400/35 text-[11px] font-extrabold text-cyan-200 whitespace-nowrap"
                        style={{ fontFamily: THEME.fontMono }}>
                        Balance: {formatNumber(crownPoints)} ★
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {COIN_PACKS.map((pack) => {
                        const canAfford = crownPoints >= pack.crownCost;
                        const isCollected = claimedPackIds.includes(pack.id);

                        return (
                          <div
                            key={pack.id}
                            data-testid={`coin-pack-card-${pack.id}`}
                            className="rounded-2xl bg-[#1f2430] border border-white/10 hover:border-cyan-400/40 px-3 sm:px-3.5 py-2.5 sm:py-3 flex items-center justify-between gap-3 transition-all shadow-md">
                            <div className="w-11 h-12 sm:w-12 sm:h-12 rounded-xl bg-[#161b26] border border-yellow-400/25 flex items-center justify-center shrink-0">
                              <SpriteIcon
                                id={`bolt-${pack.id}`}
                                actionConfigs={LIGHTNING_PACK_CONFIGS}
                                assets={assets}
                                width={28}
                                height={42}
                                paused={isGameMenuOpen}
                              />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-sm sm:text-base font-black text-white leading-tight truncate">
                                  {pack.label}
                                </span>
                                {isCollected && (
                                  <span
                                    title="Collected for Royal Collection"
                                    className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-black leading-none shrink-0">
                                    ✓
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                                <span
                                  className="text-amber-300 tabular-nums"
                                  style={{ fontFamily: THEME.fontMono }}>
                                  +{formatNumber(pack.xp)} XP
                                </span>
                                {!canAfford && (
                                  <span className="text-slate-400 truncate">
                                    Need {formatNumber(pack.crownCost - crownPoints)} ★
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              onClick={() => handleSelectCoinPack(pack)}
                              data-testid={`coin-pack-btn-${pack.id}`}
                              className={`shrink-0 min-w-[82px] sm:min-w-[92px] min-h-[44px] px-3 sm:px-3.5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1 shadow-lg transition-transform active:scale-95 cursor-pointer ${
                                canAfford
                                  ? 'bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24]'
                                  : 'bg-[#22d3ee]/75 hover:bg-[#22d3ee] text-[#061c24]'
                              }`}
                              style={{ fontFamily: THEME.fontMono }}>
                              <span className="tabular-nums">
                                {formatNumber(pack.crownCost)}
                              </span>
                              <span>★</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* UPGRADES */}
                  <div className="flex flex-col gap-2.5 pt-1" data-testid="upgrades-section">
                    <h3 className="text-sm sm:text-base font-black tracking-wide text-cyan-300 flex items-center gap-1.5">
                      <Sparkles size={16} className="text-cyan-400 shrink-0" />
                      Upgrades
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                      {(() => {
                        const cost = getTapPowerCost(tapPowerRank);
                        const canAfford = coins >= cost;
                        return (
                          <div className="rounded-2xl bg-[#1f2430] border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center shrink-0">
                                {assets['coin_small_icon'] ? (
                                  <img
                                    src="/tap-coin-king/assets/images/coin_small_icon.png?v=3"
                                    alt=""
                                    className="w-8 h-8 object-contain"
                                  />
                                ) : (
                                  <Star className="text-amber-400" size={24} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-black text-white">
                                  Tap Power Upgrade{' '}
                                  <span className="text-amber-300 text-xs">
                                    Lv.{tapPowerRank}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-300">
                                  +1 coin per tap ({coinsPerTap} → {coinsPerTap + 1})
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={handleUpgradeTapPower}
                              className={`w-full min-h-[44px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer ${
                                canAfford
                                  ? 'bg-amber-400 hover:bg-amber-300 text-[#0b1220]'
                                  : 'bg-slate-800 text-slate-300 border border-white/10'
                              }`}>
                              <span>Upgrade</span>
                              <span
                                className="tabular-nums"
                                style={{ fontFamily: THEME.fontMono }}>
                                ({formatNumber(cost)})
                              </span>
                            </button>
                          </div>
                        );
                      })()}

                      {(() => {
                        const cost = getAutoTapperCost(autoTapperRank);
                        const canAfford = coins >= cost;
                        return (
                          <div className="rounded-2xl bg-[#1f2430] border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
                                <SpriteIcon
                                  id="shop-auto-gear"
                                  actionConfigs={AUTO_TAPPER_CONFIGS}
                                  assets={assets}
                                  width={40}
                                  height={40}
                                  paused={isGameMenuOpen}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-black text-white">
                                  Auto-Tapper{' '}
                                  <span className="text-cyan-300 text-xs">
                                    Lv.{autoTapperRank}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-300">
                                  +{autoTapperRank} → +{autoTapperRank + 1}/sec (0 energy)
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={handleUpgradeAutoTapper}
                              className={`w-full min-h-[44px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer ${
                                canAfford
                                  ? 'bg-cyan-400 hover:bg-cyan-300 text-[#071821]'
                                  : 'bg-slate-800 text-slate-300 border border-white/10'
                              }`}>
                              <span>Upgrade</span>
                              <span
                                className="tabular-nums"
                                style={{ fontFamily: THEME.fontMono }}>
                                ({formatNumber(cost)})
                              </span>
                            </button>
                          </div>
                        );
                      })()}

                      {(() => {
                        const cost = getConfig('energyRefillCost') as number;
                        const isFull = energy >= maxEnergy;
                        const canAfford = coins >= cost && !isFull;
                        return (
                          <div className="rounded-2xl bg-[#1f2430] border border-white/10 p-3.5 flex flex-col justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-xl bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
                                {assets['energy_bolt_icon'] ? (
                                  <img
                                    src="/tap-coin-king/assets/images/energy_bolt_icon.png?v=3"
                                    alt=""
                                    className="w-5 h-8 object-contain"
                                  />
                                ) : (
                                  <Zap className="text-cyan-400" size={24} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-black text-white">
                                  Energy Refill
                                </div>
                                <div className="text-[11px] text-slate-300">
                                  Instant 100% ({energy}/{maxEnergy})
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={handleRefillEnergy}
                              disabled={isFull}
                              className={`w-full min-h-[44px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer ${
                                isFull
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 cursor-default'
                                  : canAfford
                                  ? 'bg-emerald-400 hover:bg-emerald-300 text-[#062118]'
                                  : 'bg-slate-800 text-slate-300 border border-white/10'
                              }`}>
                              {isFull ? (
                                'ENERGY FULL'
                              ) : (
                                <>
                                  <span>Refill</span>
                                  <span
                                    className="tabular-nums"
                                    style={{ fontFamily: THEME.fontMono }}>
                                    ({formatNumber(cost)})
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </>
              ) : (
                /* COIN SKINS TAB */
                <div className="flex flex-col gap-2.5" data-testid="coin-skins-section">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-black tracking-wide text-amber-300 flex items-center gap-1.5">
                      <Sparkles size={16} className="text-amber-300 shrink-0" />
                      Collectible Coin Skins
                    </h3>
                    <span className="text-[11px] font-bold text-slate-400">
                      Unlocked strictly with earned coins
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {COIN_SKINS.map((skin) => {
                      const isUnlocked = unlockedSkins.includes(skin.id);
                      const isEquipped = equippedSkin === skin.id;
                      const canAfford = coins >= skin.coinCost;

                      return (
                        <div
                          key={skin.id}
                          data-testid={`coin-skin-card-${skin.id}`}
                          className={`rounded-2xl bg-[#1f2430] border-2 ${
                            isEquipped ? skin.cardBorderClass : 'border-white/10'
                          } p-3.5 flex flex-col gap-3 shadow-lg transition-all`}>
                          <div className="flex items-center gap-3.5">
                            <div
                              className="w-20 h-20 rounded-2xl bg-[#11151d] border border-white/10 flex items-center justify-center shrink-0"
                              style={{
                                boxShadow: `0 0 24px ${skin.glowRgba}0.24)`,
                              }}>
                              <SpriteIcon
                                id={`skin-preview-${skin.id}`}
                                actionConfigs={SKIN_SPRITE_CONFIGS[skin.id]}
                                action={skin.id === 'gold' ? 'other' : 'idle'}
                                assets={assets}
                                width={66}
                                height={66}
                                paused={isGameMenuOpen}
                              />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <h4 className="text-base font-black text-white truncate">
                                  {skin.name}
                                </h4>
                                {isEquipped && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-300 shrink-0">
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-300 leading-snug">
                                {skin.tagline}
                              </p>
                              {/* Particle Spark Palette Swatch */}
                              <div className="flex items-center gap-1 pt-0.5">
                                {skin.sparkPalette.slice(0, 4).map((hex, idx) => (
                                  <span
                                    key={`${skin.id}-sw-${idx}`}
                                    className="w-3 h-3 rounded-full border border-white/25"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                                <span className="text-[10px] font-bold text-slate-400 ml-1">
                                  Spark trail
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => handleSkinAction(skin)}
                            disabled={isEquipped}
                            data-testid={`coin-skin-btn-${skin.id}`}
                            className={`w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-transform active:scale-95 ${
                              isEquipped
                                ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 cursor-default'
                                : isUnlocked
                                ? 'bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24] cursor-pointer shadow'
                                : canAfford
                                ? 'bg-amber-400 hover:bg-amber-300 text-[#0b1220] cursor-pointer shadow'
                                : 'bg-slate-800 border border-white/10 text-slate-300 cursor-pointer'
                            }`}>
                            {isEquipped ? (
                              'Equipped'
                            ) : isUnlocked ? (
                              'Equip'
                            ) : (
                              <>
                                <span>Unlock</span>
                                <span
                                  className="tabular-nums"
                                  style={{ fontFamily: THEME.fontMono }}>
                                  ({formatNumber(skin.coinCost)} Coins)
                                </span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* --- HISTORY SCREEN (Timestamped Ledger) --- */}
        {gameState.status === 'PLAYING' && activeView === 'HISTORY' && (
          <section
            aria-label="Activity History"
            className="absolute inset-0 z-30 overflow-y-auto touch-auto bg-[#0d1118]/94 backdrop-blur-md">
            <div className="max-w-2xl mx-auto px-3 sm:px-5 py-4 pb-10 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setActiveView('HOME');
                    }}
                    className="shrink-0 flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl font-black text-xs sm:text-sm text-[#071821] shadow-lg cursor-pointer"
                    style={{ backgroundColor: THEME.cyanAccent }}>
                    <ArrowLeft size={16} strokeWidth={2.5} />
                    Back
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-2xl font-black text-amber-300 leading-tight">
                      Royal Ledger
                    </h2>
                    <p className="text-xs text-slate-300">
                      {totalTaps.toLocaleString()} taps · Best Combo x{bestComboEver} ·{' '}
                      {formatNumber(lifetimeCoins)} coins earned
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setActiveView('SHOP');
                  }}
                  className="shrink-0 flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-cyan-400/30 text-xs font-bold text-cyan-200 cursor-pointer">
                  <Package size={14} />
                  Shop
                </button>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', 'All'],
                    ['bonus', 'Bonuses & Skins'],
                    ['pack', 'Packs'],
                    ['upgrade', 'Upgrades'],
                    ['daily', 'Daily'],
                    ['level', 'Levels'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setHistoryFilter(key);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      historyFilter === key
                        ? 'bg-amber-400 text-[#0b1220]'
                        : 'bg-[#1f2430] text-slate-300 border border-white/10 hover:bg-[#2a3142]'
                    }`}>
                    {label}
                  </button>
                ))}
              </div>

              {/* Ledger Panel */}
              <div className="flex flex-col gap-2">
                {filteredHistory.length === 0 ? (
                  <div className="rounded-2xl bg-[#1f2430] border border-white/10 p-6 text-center text-sm text-slate-400">
                    No activity recorded in this category yet.
                  </div>
                ) : (
                  filteredHistory.map((item) => {
                    const accentClass =
                      item.category === 'pack'
                        ? 'border-l-yellow-400'
                        : item.category === 'upgrade'
                        ? 'border-l-cyan-400'
                        : item.category === 'daily' || item.category === 'mission'
                        ? 'border-l-emerald-400'
                        : item.category === 'bonus' || item.category === 'spin'
                        ? 'border-l-orange-400'
                        : item.category === 'skin'
                        ? 'border-l-pink-400'
                        : item.category === 'refill'
                        ? 'border-l-sky-400'
                        : 'border-l-amber-400';

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl bg-[#1f2430] border border-white/10 border-l-4 ${accentClass} px-3 py-2.5 flex items-center justify-between gap-3`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.category === 'pack' ||
                          item.iconType === 'lightning' ? (
                            <div className="w-8 h-9 rounded-lg bg-[#161b26] border border-yellow-400/25 flex items-center justify-center shrink-0">
                              <SpriteIcon
                                id={`hist-bolt-${item.id}`}
                                actionConfigs={LIGHTNING_PACK_CONFIGS}
                                assets={assets}
                                width={18}
                                height={28}
                                paused
                              />
                            </div>
                          ) : item.iconType === 'coin' &&
                            assets['coin_small_icon'] ? (
                            <div className="w-8 h-9 rounded-lg bg-[#161b26] border border-amber-400/25 flex items-center justify-center shrink-0">
                              <img
                                src="/tap-coin-king/assets/images/coin_small_icon.png?v=3"
                                alt=""
                                className="w-5 h-5 object-contain"
                              />
                            </div>
                          ) : item.iconType === 'energy' &&
                            assets['energy_bolt_icon'] ? (
                            <div className="w-8 h-9 rounded-lg bg-[#161b26] border border-cyan-400/25 flex items-center justify-center shrink-0">
                              <img
                                src="/tap-coin-king/assets/images/energy_bolt_icon.png?v=3"
                                alt=""
                                className="w-3.5 h-5 object-contain"
                              />
                            </div>
                          ) : null}

                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-white truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-300 leading-snug">
                              {item.detail}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                              {formatClockTime(item.ts)}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex flex-col items-end gap-0.5">
                          {typeof item.coinDelta === 'number' &&
                            item.coinDelta !== 0 && (
                              <span
                                className={`text-xs font-black tabular-nums ${
                                  item.coinDelta > 0
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                                }`}
                                style={{ fontFamily: THEME.fontMono }}>
                                {item.coinDelta > 0 ? '+' : ''}
                                {formatNumber(item.coinDelta)}
                              </span>
                            )}
                          {typeof item.crownDelta === 'number' &&
                            item.crownDelta !== 0 && (
                              <span
                                className={`text-[10px] font-extrabold tabular-nums ${
                                  item.crownDelta > 0
                                    ? 'text-cyan-300'
                                    : 'text-sky-300'
                                }`}
                                style={{ fontFamily: THEME.fontMono }}>
                                {item.crownDelta > 0 ? '+' : ''}
                                {formatNumber(item.crownDelta)} ★
                              </span>
                            )}
                          {typeof item.xpDelta === 'number' && item.xpDelta > 0 && (
                            <span
                              className="text-[10px] font-bold text-emerald-300 tabular-nums"
                              style={{ fontFamily: THEME.fontMono }}>
                              +{item.xpDelta} XP
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* --- DAILY FREE SPIN WHEEL MODAL (1 Free Spin Per Calendar Day) --- */}
      {isSpinOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={46} backdropClassName="bg-black/75">
          <div
            data-testid="spin-wheel-modal"
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#181d27] border-2 border-amber-400/55 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/45 flex items-center justify-center text-amber-300 shrink-0">
                  <WheelIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl [@media(max-height:450px)]:text-base font-black text-amber-300 leading-tight truncate">
                    Daily Free Spin
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    1 free spin every day · Zero cost
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (isSpinning) return;
                  gameAudio.playCrispClick();
                  setIsSpinOpen(false);
                }}
                disabled={isSpinning}
                aria-label="Close Spin Wheel"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 disabled:opacity-50 cursor-pointer shrink-0">
                <X size={18} />
              </button>
            </div>

            <PrizeWheelSvg rotationDeg={wheelRotation} />

            {/* Prize Summary Banner */}
            {spinResult && !isSpinning && (
              <div className="w-full rounded-xl bg-emerald-500/15 border border-emerald-400/55 px-3 py-2 text-center">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Today&apos;s Prize Claimed!
                </div>
                <div className="text-base font-black text-white mt-0.5">
                  {spinResult.label}
                </div>
              </div>
            )}

            <button
              onClick={handleSpinWheel}
              disabled={!canSpinToday || isSpinning}
              data-testid="spin-now-button"
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl text-sm sm:text-base font-black transition-transform active:scale-95 ${
                isSpinning
                  ? 'bg-amber-500/40 text-amber-100 border border-amber-300/40 cursor-wait'
                  : canSpinToday
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-110 text-[#0b1220] shadow-lg cursor-pointer'
                  : 'bg-slate-800 text-slate-300 border border-white/10 cursor-default'
              }`}>
              {isSpinning
                ? 'Spinning...'
                : canSpinToday
                ? 'SPIN FREE NOW!'
                : `NEXT FREE SPIN IN ${nextSpinCountdown}`}
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* --- DAILY MISSIONS MODAL --- */}
      {isMissionsOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={46} backdropClassName="bg-black/75">
          <div
            data-testid="daily-missions-modal"
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#181d27] border-2 border-emerald-400/50 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/45 flex items-center justify-center text-emerald-300 shrink-0">
                  <MissionsIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl [@media(max-height:450px)]:text-base font-black text-emerald-300 leading-tight truncate">
                    Daily Missions
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    Resets in{' '}
                    <span className="font-mono text-slate-200">
                      {nextSpinCountdown}
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsMissionsOpen(false);
                }}
                aria-label="Close Daily Missions"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer shrink-0">
                <X size={18} />
              </button>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              {DAILY_MISSIONS.map((mission) => {
                const isClaimed = dailyMissions.claimedIds.includes(mission.id);
                const rawProgress =
                  mission.metric === 'taps'
                    ? dailyMissions.taps
                    : mission.metric === 'coins'
                    ? dailyMissions.coinsEarned
                    : dailyMissions.bestCombo;
                const isComplete = rawProgress >= mission.target;
                const pct =
                  mission.metric === 'combo'
                    ? isComplete
                      ? 100
                      : clamp(((Math.max(1, rawProgress) - 1) / 2) * 100, 0, 100)
                    : clamp((rawProgress / Math.max(1, mission.target)) * 100, 0, 100);
                const progressLabel =
                  mission.metric === 'combo'
                    ? `Best: x${rawProgress} / x${mission.target}`
                    : `${formatNumber(Math.min(rawProgress, mission.target))} / ${formatNumber(
                        mission.target
                      )}`;

                return (
                  <div
                    key={mission.id}
                    data-testid={`mission-card-${mission.id}`}
                    className={`rounded-xl p-3 border flex flex-col gap-2 ${
                      isClaimed
                        ? 'bg-emerald-950/35 border-emerald-400/35'
                        : isComplete
                        ? 'bg-amber-950/30 border-amber-300/60 shadow-[0_0_18px_rgba(250,204,21,0.18)]'
                        : 'bg-[#1f2430] border-white/10'
                    }`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-black text-white leading-tight">
                          {mission.title}
                        </div>
                        <div
                          className="text-[11px] font-bold text-slate-300 mt-0.5 tabular-nums"
                          style={{ fontFamily: THEME.fontMono }}>
                          {progressLabel}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#11151d] border border-amber-400/35 text-[11px] font-black text-amber-300">
                        +{mission.rewardCoins}
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-white/5">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          background: isClaimed
                            ? '#34d399'
                            : isComplete
                            ? 'linear-gradient(90deg, #f59e0b, #facc15)'
                            : 'linear-gradient(90deg, #0891b2, #22d3ee)',
                        }}
                      />
                    </div>

                    <button
                      onClick={() => handleClaimMission(mission.id)}
                      disabled={isClaimed || !isComplete}
                      data-testid={`mission-claim-${mission.id}`}
                      className={`w-full min-h-[40px] rounded-xl text-xs font-black transition-transform active:scale-95 ${
                        isClaimed
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                          : isComplete
                          ? 'bg-amber-400 hover:bg-amber-300 text-[#0b1220] cursor-pointer shadow'
                          : 'bg-slate-800/80 text-slate-400 border border-white/10 cursor-default'
                      }`}>
                      {isClaimed
                        ? 'Claimed ✓'
                        : isComplete
                        ? `Claim +${mission.rewardCoins} Coins`
                        : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* --- LEVEL UP CELEBRATION OVERLAY (+ FULL-SCREEN CONFETTI) --- */}
      {levelUpModal && gameState.status === 'PLAYING' && (
        <>
          <LevelUpConfettiCanvas />
          <MenuOverlay
            tone="neutral"
            zIndex={52}
            backdropClassName="bg-black/55">
            <div
              data-testid="level-up-modal"
              className="w-full max-w-sm max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#181d27]/95 border-2 border-amber-300 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_50px_rgba(250,204,21,0.4)]">
              <div className="[@media(max-height:450px)]:hidden flex items-center justify-center">
                <SpriteIcon
                  id="levelup-crown"
                  actionConfigs={CROWN_BADGE_CONFIGS}
                  action="other"
                  assets={assets}
                  width={84}
                  height={52}
                />
              </div>

              <div className="text-xs font-black uppercase tracking-[0.22em] text-cyan-300">
                Congratulations!
              </div>

              <h2 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black bg-gradient-to-b from-amber-200 via-yellow-300 to-amber-500 bg-clip-text text-transparent">
                LEVEL UP!
              </h2>

              <div
                className="px-4 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-lg sm:text-xl font-black text-amber-200 tabular-nums"
                style={{ fontFamily: THEME.fontMono }}>
                Level {levelUpModal.level}
              </div>

              <div className="w-full grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#11151d] border border-cyan-400/40 px-3 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Crown Bonus
                  </div>
                  <div
                    className="text-sm font-black text-cyan-300 tabular-nums"
                    style={{ fontFamily: THEME.fontMono }}>
                    +{levelUpModal.crownBonus} ★
                  </div>
                </div>
                <div className="rounded-xl bg-[#11151d] border border-emerald-400/40 px-3 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Energy Boost
                  </div>
                  <div
                    className="text-sm font-black text-emerald-300 tabular-nums"
                    style={{ fontFamily: THEME.fontMono }}>
                    +10 ⚡
                  </div>
                </div>
              </div>

              <button
                autoFocus
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  if (levelUpTimerRef.current) {
                    clearTimeout(levelUpTimerRef.current);
                    levelUpTimerRef.current = null;
                  }
                  setLevelUpModal(null);
                }}
                data-testid="level-up-dismiss"
                className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-110 text-[#0b1220] font-black text-base shadow-lg cursor-pointer transition-transform active:scale-95">
                Awesome!
              </button>
            </div>
          </MenuOverlay>
        </>
      )}

      {/* --- COIN PACK CONFIRMATION / INSUFFICIENT POINTS MODAL --- */}
      {activePackModal && gameState.status === 'PLAYING' && (
        <MenuOverlay
          tone="neutral"
          zIndex={55}
          backdropClassName="bg-black/75">
          <div
            data-testid="pack-confirmation-modal"
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#181d27] border-2 border-cyan-400/55 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-12 rounded-xl bg-[#11151d] border border-yellow-400/35 flex items-center justify-center shrink-0">
                  <SpriteIcon
                    id="modal-lightning-pack"
                    actionConfigs={LIGHTNING_PACK_CONFIGS}
                    assets={assets}
                    width={28}
                    height={42}
                    paused={isGameMenuOpen}
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-black text-white leading-tight truncate">
                    {activePackModal.mode === 'confirm'
                      ? `Confirm ${activePackModal.pack.label}`
                      : 'Need More Crown Points'}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-300">
                    {activePackModal.mode === 'confirm'
                      ? 'Exchange virtual Crown Points for coins'
                      : `${activePackModal.pack.label} · ${formatNumber(
                          activePackModal.pack.crownCost
                        )} ★`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setActivePackModal(null);
                }}
                aria-label="Close Pack Modal"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 shrink-0 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {activePackModal.mode === 'confirm' ? (
              <>
                <div className="w-full grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[#11151d] border border-amber-400/35 p-2.5 flex flex-col items-center text-center gap-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      You Receive
                    </span>
                    <div className="flex items-center gap-1.5">
                      {assets['coin_small_icon'] && (
                        <img
                          src="/tap-coin-king/assets/images/coin_small_icon.png?v=3"
                          alt=""
                          className="w-4 h-4 object-contain"
                        />
                      )}
                      <span
                        className="text-sm sm:text-base font-black text-amber-300 tabular-nums"
                        style={{ fontFamily: THEME.fontMono }}>
                        +{formatNumber(activePackModal.pack.coins)} Coins
                      </span>
                    </div>
                    <span
                      className="text-[10px] font-bold text-emerald-300 tabular-nums"
                      style={{ fontFamily: THEME.fontMono }}>
                      +{formatNumber(activePackModal.pack.xp)} XP
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#11151d] border border-cyan-400/40 p-2.5 flex flex-col items-center text-center gap-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Exchange Cost
                    </span>
                    <span
                      className="text-sm sm:text-base font-black text-cyan-300 tabular-nums"
                      style={{ fontFamily: THEME.fontMono }}>
                      {formatNumber(activePackModal.pack.crownCost)} ★
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      Crown Points
                    </span>
                  </div>
                </div>

                <div className="w-full rounded-xl bg-[#11151d] border border-white/10 p-3 flex flex-col gap-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300 font-semibold">
                      Crown Points (★)
                    </span>
                    <span
                      className="font-extrabold text-cyan-200 tabular-nums"
                      style={{ fontFamily: THEME.fontMono }}>
                      {formatNumber(crownPoints)} ★ →{' '}
                      {formatNumber(
                        Math.max(0, crownPoints - activePackModal.pack.crownCost)
                      )}{' '}
                      ★
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300 font-semibold">
                      Coin Balance
                    </span>
                    <span
                      className="font-extrabold text-amber-300 tabular-nums"
                      style={{ fontFamily: THEME.fontMono }}>
                      {formatNumber(coins)} →{' '}
                      {formatNumber(coins + activePackModal.pack.coins)}
                    </span>
                  </div>
                </div>

                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setActivePackModal(null);
                    }}
                    data-testid="pack-cancel-button"
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[#252c3b] hover:bg-[#313a4e] border border-white/15 text-slate-100 font-extrabold text-sm transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button
                    autoFocus
                    onClick={handleConfirmPackExchange}
                    data-testid="pack-confirm-button"
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24] font-black text-sm shadow-lg transition-transform active:scale-95 cursor-pointer">
                    Confirm
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="w-full rounded-xl bg-[#11151d] border border-amber-400/35 p-3.5 flex flex-col items-center text-center gap-1.5">
                  <div
                    className="text-sm sm:text-base font-black text-amber-300 tabular-nums"
                    style={{ fontFamily: THEME.fontMono }}>
                    Need{' '}
                    {formatNumber(
                      activePackModal.pack.crownCost - crownPoints
                    )}{' '}
                    more ★
                  </div>
                  <div className="text-xs text-slate-300">
                    You have{' '}
                    <strong className="text-cyan-200">
                      {formatNumber(crownPoints)} ★
                    </strong>{' '}
                    of{' '}
                    <strong className="text-white">
                      {formatNumber(activePackModal.pack.crownCost)} ★
                    </strong>{' '}
                    needed for{' '}
                    <strong className="text-white">
                      {activePackModal.pack.label}
                    </strong>{' '}
                    (+{formatNumber(activePackModal.pack.coins)} Coins).
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug pt-0.5">
                    Earn ★ by tapping the coin (+{crownPointsPerTap} ★ per tap),
                    leveling up (+{crownPointsPerLevelUp} ★ bonus), and claiming
                    Daily Rewards.
                  </p>
                </div>

                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setActivePackModal(null);
                    }}
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[#252c3b] hover:bg-[#313a4e] border border-white/15 text-slate-100 font-extrabold text-sm cursor-pointer">
                    Got It
                  </button>
                  <button
                    autoFocus
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setActivePackModal(null);
                      setActiveView('HOME');
                    }}
                    className="min-h-[48px] px-4 py-2 rounded-xl bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24] font-black text-sm shadow-lg cursor-pointer">
                    Earn ★ Now
                  </button>
                </div>
              </>
            )}
          </div>
        </MenuOverlay>
      )}

      {/* --- DAILY REWARD MODAL --- */}
      {isDailyOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#181d27] border-2 border-amber-400/50 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="w-full flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SpriteIcon
                  id="modal-chest"
                  actionConfigs={DAILY_CHEST_CONFIGS}
                  action={canClaimDaily ? 'other' : 'idle'}
                  assets={assets}
                  width={54}
                  height={42}
                  paused={isGameMenuOpen}
                />
                <div>
                  <h2 className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-black text-amber-300 leading-tight">
                    Daily Reward
                  </h2>
                  <p className="text-xs text-slate-300">
                    Streak: Day {dailyStreakDay} / 7
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsDailyOpen(false);
                }}
                aria-label="Close Daily Reward"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="w-full grid grid-cols-4 gap-1.5">
              {DAILY_REWARDS.map((r, idx) => {
                const isClaimed = idx < dailyStreakDay;
                const isCurrent = idx === nextDailyDayIndex && canClaimDaily;
                return (
                  <div
                    key={r.day}
                    className={`rounded-xl p-2 flex flex-col items-center text-center border ${
                      r.day === 7 ? 'col-span-2' : ''
                    } ${
                      isCurrent
                        ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.22)]'
                        : isClaimed
                        ? 'bg-emerald-500/15 border-emerald-400/40'
                        : 'bg-[#222836] border-white/10'
                    }`}>
                    <span className="text-[10px] font-black uppercase text-slate-300">
                      Day {r.day}
                    </span>
                    <span
                      className="text-xs font-black text-amber-300 tabular-nums mt-0.5"
                      style={{ fontFamily: THEME.fontMono }}>
                      +{r.coins}
                    </span>
                    <span className="text-[9px] text-cyan-200 font-extrabold">
                      +{r.crownPoints}★
                    </span>
                    <span className="text-[9px] text-cyan-300/80 font-bold">
                      +{r.energyRestore}⚡
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              onClick={handleClaimDaily}
              disabled={!canClaimDaily}
              data-testid="claim-daily-button"
              className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl text-sm sm:text-base font-black transition-transform active:scale-95 cursor-pointer ${
                canClaimDaily
                  ? 'bg-amber-400 hover:bg-amber-300 text-[#0b1220] shadow-lg'
                  : 'bg-slate-800 text-slate-300 border border-white/10 cursor-default'
              }`}>
              {canClaimDaily
                ? `CLAIM DAY ${DAILY_REWARDS[nextDailyDayIndex].day} (+${DAILY_REWARDS[nextDailyDayIndex].coins} · +${DAILY_REWARDS[nextDailyDayIndex].crownPoints}★)`
                : `NEXT REWARD IN ${formatCountdown(dailyRemainingSec)}`}
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* --- GAME MENU / SETTINGS MODAL --- */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={48} backdropClassName="bg-black/75">
          <div
            data-testid="game-menu-modal"
            className="tck-modal-in w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#161a24] border-2 border-cyan-400/35 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-cyan-300 bg-clip-text text-transparent">
                  Menu
                </h2>
                <p className="text-[11px] font-semibold text-slate-400 leading-tight truncate">
                  Tap Coin King · Casual Idle Clicker
                </p>
              </div>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                }}
                aria-label="Close Menu"
                className="w-10 h-10 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer shrink-0">
                <X size={18} />
              </button>
            </div>

            <button
              ref={resumeButtonRef}
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              data-testid="menu-resume-button"
              className="w-full min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-4 py-2.5 [@media(max-height:450px)]:py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-110 text-[#0b1220] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95 cursor-pointer">
              <Play size={18} fill="currentColor" />
              Resume
            </button>

            {/* Settings Toggle Switches: Sound & Vibration (all SFX + music gated by Sound!) */}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={handleToggleSound}
                data-testid="toggle-sound-button"
                aria-pressed={soundEnabled}
                className={`w-full min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#1f2430] border-cyan-400/50 hover:bg-[#262d3d]'
                    : 'bg-[#1a1e28] border-white/10 hover:bg-[#232938]'
                }`}>
                <span className="flex items-center gap-2 min-w-0">
                  {soundEnabled ? (
                    <Volume2 size={18} className="text-cyan-300 shrink-0" />
                  ) : (
                    <VolumeX size={18} className="text-rose-300 shrink-0" />
                  )}
                  <span className="text-sm font-extrabold text-slate-100 whitespace-nowrap">
                    Sound:{' '}
                    <span
                      className={
                        soundEnabled ? 'text-cyan-300' : 'text-slate-400'
                      }>
                      {soundEnabled ? 'ON' : 'OFF'}
                    </span>
                  </span>
                </span>
                <TogglePill enabled={soundEnabled} activeColor="#22d3ee" />
              </button>

              <button
                type="button"
                onClick={handleToggleVibration}
                data-testid="toggle-vibration-button"
                aria-pressed={vibrationEnabled}
                className={`w-full min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  vibrationEnabled
                    ? 'bg-[#1f2430] border-amber-400/50 hover:bg-[#262d3d]'
                    : 'bg-[#1a1e28] border-white/10 hover:bg-[#232938]'
                }`}>
                <span className="flex items-center gap-2 min-w-0">
                  <VibrateIcon
                    enabled={vibrationEnabled}
                    className={`w-[18px] h-[18px] shrink-0 ${
                      vibrationEnabled ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  />
                  <span className="text-sm font-extrabold text-slate-100 whitespace-nowrap">
                    Vibration:{' '}
                    <span
                      className={
                        vibrationEnabled ? 'text-amber-300' : 'text-slate-400'
                      }>
                      {vibrationEnabled ? 'ON' : 'OFF'}
                    </span>
                  </span>
                </span>
                <TogglePill enabled={vibrationEnabled} activeColor="#f5b942" />
              </button>
            </div>

            {/* Secondary Quick Actions in 2-col Grid */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                data-testid="menu-howtoplay-button"
                className="min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-3 py-2 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-cyan-400/35 text-slate-100 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer">
                <HelpCircle size={16} className="text-cyan-300 shrink-0" />
                <span>How to Play</span>
              </button>

              <button
                onClick={openLeaderboard}
                data-testid="menu-leaderboard-button"
                className="min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-3 py-2 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-amber-400/35 text-slate-100 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer">
                <Trophy size={16} className="text-amber-300 shrink-0" />
                <span>Leaderboard</span>
              </button>

              <button
                onClick={handleToggleAssist}
                className={`min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-3 py-2 rounded-xl border font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                  assistOn
                    ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                    : 'bg-[#1f2430] hover:bg-[#2a3142] border-white/15 text-slate-100'
                }`}>
                <Shield size={16} className="shrink-0" />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>

              <button
                onClick={handleRetryLevel}
                className="min-h-[48px] [@media(max-height:450px)]:min-h-[42px] px-3 py-2 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-white/15 text-slate-100 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer">
                <RotateCw size={15} className="text-amber-300 shrink-0" />
                <span>Try Level Again</span>
              </button>

              <button
                onClick={handleQuitToMenu}
                className="col-span-2 min-h-[46px] [@media(max-height:450px)]:min-h-[40px] px-3 py-2 rounded-xl bg-[#1f2430] hover:bg-rose-950/50 border border-white/15 hover:border-rose-400/40 text-slate-200 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer">
                <Home size={16} className="text-rose-300 shrink-0" />
                <span>Quit to Menu</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* --- HOW TO PLAY SCREEN (5 Numbered Step Cards, Auto-Shown on First Start) --- */}
      {isHowToPlayOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/80">
          <div
            data-testid="how-to-play-modal"
            className="tck-modal-in w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#161a24] border-2 border-cyan-400/50 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 shadow-[0_24px_64px_rgba(0,0,0,0.8)]">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/45 flex items-center justify-center text-cyan-300 shrink-0">
                  <HelpCircle size={20} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-black text-cyan-300 leading-tight truncate">
                    How to Play
                  </h2>
                  <p className="text-[11px] text-slate-300">
                    Casual Idle Clicker · 5 quick steps
                  </p>
                </div>
              </div>
              <button
                onClick={dismissHowToPlay}
                aria-label="Close How to Play"
                data-testid="howtoplay-close-x"
                className="w-10 h-10 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer shrink-0">
                <X size={18} />
              </button>
            </div>

            <div className="w-full flex flex-col gap-2">
              {/* Step 1: Tap the Coin */}
              <div className="rounded-xl bg-[#1f2430] border border-amber-400/25 p-2.5 flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl bg-[#11151d] border border-amber-400/35 flex items-center justify-center shrink-0">
                  <SpriteIcon
                    id="htp-coin"
                    actionConfigs={GOLDEN_COIN_CONFIGS}
                    assets={assets}
                    width={36}
                    height={36}
                    paused
                  />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-amber-400 text-[#0b1220] text-[10px] font-black flex items-center justify-center shadow">
                    1
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-amber-300 leading-tight">
                    Tap the Coin
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-snug mt-0.5">
                    Tap the glowing coin (or press Space) to earn coins, XP, and Crown Points (★). Energy refills over time.
                  </p>
                </div>
              </div>

              {/* Step 2: Build Combos */}
              <div className="rounded-xl bg-[#1f2430] border border-orange-400/30 p-2.5 flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl bg-orange-950/50 border border-orange-400/40 flex items-center justify-center shrink-0">
                  <FlameBadgeIcon className="w-7 h-7 text-orange-400" />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-orange-400 text-[#0b1220] text-[10px] font-black flex items-center justify-center shadow">
                    2
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-orange-300 leading-tight">
                    Build Combos
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-snug mt-0.5">
                    Tap fast to ignite <strong className="text-yellow-300">x2</strong>, <strong className="text-orange-400">x3</strong>, and <strong className="text-red-400">x5</strong> fire multipliers! Catch the flying Golden Bonus Coin every 30s for <strong className="text-amber-300">+50</strong> coins.
                  </p>
                </div>
              </div>

              {/* Step 3: Daily Spin Wheel */}
              <div className="rounded-xl bg-[#1f2430] border border-emerald-400/25 p-2.5 flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl bg-emerald-950/50 border border-emerald-400/40 flex items-center justify-center shrink-0">
                  <WheelIcon className="w-7 h-7 text-emerald-300" />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-emerald-400 text-[#052e16] text-[10px] font-black flex items-center justify-center shadow">
                    3
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-emerald-300 leading-tight">
                    Daily Spin Wheel
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-snug mt-0.5">
                    Open <strong className="text-white">Spin</strong> once every day for a free spin to win coins, Full Energy, or <strong className="text-pink-300">+1 Tap Power</strong>.
                  </p>
                </div>
              </div>

              {/* Step 4: Daily Missions */}
              <div className="rounded-xl bg-[#1f2430] border border-cyan-400/25 p-2.5 flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl bg-cyan-950/50 border border-cyan-400/40 flex items-center justify-center shrink-0">
                  <MissionsIcon className="w-7 h-7 text-cyan-300" />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-cyan-400 text-[#061c24] text-[10px] font-black flex items-center justify-center shadow">
                    4
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-cyan-300 leading-tight">
                    Daily Missions
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-snug mt-0.5">
                    Complete daily goals (tap 500 times, earn 1,000 coins, reach combo x3) and claim bonus coin rewards.
                  </p>
                </div>
              </div>

              {/* Step 5: Shop & Upgrades */}
              <div className="rounded-xl bg-[#1f2430] border border-yellow-400/25 p-2.5 flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl bg-[#11151d] border border-yellow-400/35 flex items-center justify-center shrink-0">
                  <SpriteIcon
                    id="htp-gear"
                    actionConfigs={AUTO_TAPPER_CONFIGS}
                    assets={assets}
                    width={36}
                    height={36}
                    paused
                  />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-yellow-400 text-[#0b1220] text-[10px] font-black flex items-center justify-center shadow">
                    5
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-yellow-300 leading-tight">
                    Shop &amp; Upgrades
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-snug mt-0.5">
                    Unlock Coin Skins (Silver, Diamond, Fire), upgrade Tap Power &amp; Auto-Tapper, refill energy, and exchange ★ for Coin Packs.
                  </p>
                </div>
              </div>
            </div>

            <button
              autoFocus
              onClick={dismissHowToPlay}
              data-testid="howtoplay-got-it-button"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24] font-black text-base flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95 cursor-pointer">
              Got It, Let&apos;s Tap!
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* --- LEADERBOARD SCREEN (Local Royal Rankings) --- */}
      {isLeaderboardOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={56}
          backdropClassName="bg-black/80">
          <div
            data-testid="leaderboard-modal"
            className="tck-modal-in w-full max-w-md max-h-[calc(100dvh-16px)] flex flex-col bg-[#161a24] border-2 border-amber-400/50 rounded-2xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-[0_24px_64px_rgba(0,0,0,0.82)] overflow-hidden">
            {/* Header */}
            <div className="w-full flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/45 flex items-center justify-center shrink-0">
                  <SpriteIcon
                    id="lb-crown"
                    actionConfigs={CROWN_BADGE_CONFIGS}
                    assets={assets}
                    width={26}
                    height={16}
                    paused
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-2xl [@media(max-height:450px)]:text-lg font-black text-amber-300 leading-tight truncate">
                    Leaderboard
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-400">
                    Local Rankings · Casual Idle Clicker
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsEditingName(false);
                  setIsLeaderboardOpen(false);
                }}
                aria-label="Close Leaderboard"
                data-testid="leaderboard-close-button"
                className="w-10 h-10 rounded-xl bg-[#1f2430] hover:bg-[#2a3142] border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer shrink-0">
                <X size={18} />
              </button>
            </div>

            {/* Inline Player Name Editor Banner */}
            <div className="w-full shrink-0 rounded-xl bg-[#1f2430] border border-cyan-400/40 px-3 py-2 flex items-center justify-between gap-2">
              {isEditingName ? (
                <form
                  onSubmit={handleSavePlayerName}
                  className="w-full flex items-center gap-2">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value.slice(0, 18))}
                    maxLength={18}
                    autoFocus
                    placeholder="Your handle"
                    data-testid="player-name-input"
                    className="flex-1 min-w-0 bg-[#11151d] border border-cyan-400/60 rounded-lg px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:ring-2 focus:ring-cyan-400/50"
                  />
                  <button
                    type="submit"
                    data-testid="player-name-save"
                    className="px-3 py-1.5 rounded-lg bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24] text-xs font-black cursor-pointer shrink-0">
                    Save
                  </button>
                </form>
              ) : (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-cyan-400/20 border border-cyan-400/50 text-[10px] font-black text-cyan-200 shrink-0">
                      #{currentPlayerRow.rank}
                    </span>
                    <span className="text-sm font-black text-white truncate">
                      {playerName}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400 shrink-0">
                      Lv.{playerLevel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setDraftName(playerName);
                      setIsEditingName(true);
                    }}
                    data-testid="player-name-edit"
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#11151d] hover:bg-[#2a3142] border border-white/15 text-[11px] font-bold text-cyan-200 cursor-pointer shrink-0">
                    <EditPencilIcon className="w-3 h-3" />
                    Edit
                  </button>
                </>
              )}
            </div>

            {/* Column Header */}
            <div className="w-full shrink-0 grid grid-cols-[36px_1fr_44px_82px] sm:grid-cols-[44px_1fr_54px_92px] items-center gap-1 px-2 sm:px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
              <span>Rank</span>
              <span>Player</span>
              <span className="text-center">Level</span>
              <span className="text-right">Coins</span>
            </div>

            {/* Scrollable Rankings List */}
            <div
              className="w-full flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pr-0.5"
              data-testid="leaderboard-list">
              {leaderboardRows.map((row) => {
                const isTop1 = row.rank === 1;
                const isTop2 = row.rank === 2;
                const isTop3 = row.rank === 3;
                const rankBadgeClass = isTop1
                  ? 'bg-gradient-to-br from-amber-300 to-yellow-500 text-[#0b1220] border-amber-200'
                  : isTop2
                  ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-[#0b1220] border-white/60'
                  : isTop3
                  ? 'bg-gradient-to-br from-orange-400 to-amber-700 text-white border-orange-300/60'
                  : 'bg-[#11151d] text-slate-300 border-white/10';

                return (
                  <div
                    key={row.id}
                    data-testid={
                      row.isPlayer ? 'leaderboard-player-row' : undefined
                    }
                    className={`w-full grid grid-cols-[36px_1fr_44px_82px] sm:grid-cols-[44px_1fr_54px_92px] items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl border transition-colors ${
                      row.isPlayer
                        ? 'tck-you-row bg-gradient-to-r from-cyan-950/75 via-[#1f293b] to-amber-950/60 border-cyan-300'
                        : 'bg-[#1f2430] border-white/10'
                    }`}>
                    {/* Rank Badge */}
                    <div className="flex items-center">
                      <span
                        className={`min-w-[30px] h-7 px-1.5 rounded-lg border text-[11px] font-black flex items-center justify-center tabular-nums ${rankBadgeClass}`}
                        style={{ fontFamily: THEME.fontMono }}>
                        {isTop1 ? '👑' : `#${row.rank}`}
                      </span>
                    </div>

                    {/* Player Name + YOU Badge */}
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span
                        className={`text-xs sm:text-sm font-extrabold truncate ${
                          row.isPlayer
                            ? 'text-cyan-200'
                            : isTop1
                            ? 'text-amber-300'
                            : 'text-white'
                        }`}>
                        {row.name}
                      </span>
                      {row.isPlayer && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-[#061c24] text-[9px] font-black tracking-wide shrink-0">
                          YOU
                        </span>
                      )}
                    </div>

                    {/* Level */}
                    <span
                      className={`text-center text-[11px] font-bold tabular-nums ${
                        row.isPlayer ? 'text-amber-200' : 'text-slate-300'
                      }`}
                      style={{ fontFamily: THEME.fontMono }}>
                      Lv.{row.level}
                    </span>

                    {/* Total Coins */}
                    <div className="flex items-center justify-end gap-1 min-w-0">
                      {assets['coin_small_icon'] && (
                        <img
                          src="/tap-coin-king/assets/images/coin_small_icon.png?v=3"
                          alt=""
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                      )}
                      <span
                        className={`text-xs font-black tabular-nums truncate ${
                          row.isPlayer ? 'text-amber-300' : 'text-slate-100'
                        }`}
                        style={{ fontFamily: THEME.fontMono }}>
                        {formatNumber(row.totalCoins)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pinned Summary Row when player ranks below Top 6 */}
            {currentPlayerRow.rank > 6 && (
              <div
                data-testid="leaderboard-sticky-summary"
                className="w-full shrink-0 rounded-xl bg-gradient-to-r from-cyan-950/90 to-amber-950/75 border-2 border-cyan-400/75 px-3 py-2 flex items-center justify-between gap-2 shadow-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-2 py-0.5 rounded-lg bg-cyan-400 text-[#061c24] text-[11px] font-black tabular-nums shrink-0"
                    style={{ fontFamily: THEME.fontMono }}>
                    #{currentPlayerRow.rank}
                  </span>
                  <span className="text-xs font-black text-white truncate">
                    {currentPlayerRow.name}
                  </span>
                  <span className="px-1 py-0.5 rounded bg-cyan-400/25 border border-cyan-400/60 text-[9px] font-black text-cyan-200 shrink-0">
                    YOU
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="text-[11px] font-bold text-slate-200 tabular-nums"
                    style={{ fontFamily: THEME.fontMono }}>
                    Lv.{currentPlayerRow.level}
                  </span>
                  <span
                    className="text-xs font-black text-amber-300 tabular-nums"
                    style={{ fontFamily: THEME.fontMono }}>
                    {formatNumber(currentPlayerRow.totalCoins)}
                  </span>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                gameAudio.playCrispClick();
                setIsEditingName(false);
                setIsLeaderboardOpen(false);
              }}
              className="w-full shrink-0 min-h-[44px] px-4 py-2 rounded-xl bg-[#22d3ee] hover:bg-[#67e8f9] text-[#061c24] font-black text-sm flex items-center justify-center gap-1.5 shadow cursor-pointer">
              <ArrowLeft size={16} strokeWidth={2.6} />
              Back to Game
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* --- START SCREEN --- */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay tone="neutral" zIndex={40} backdropClassName="bg-black/55">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#151a24]/95 border-2 border-amber-400/55 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
            <div className="[@media(max-height:450px)]:hidden flex items-center justify-center">
              <SpriteIcon
                id="start-crown"
                actionConfigs={CROWN_BADGE_CONFIGS}
                assets={assets}
                width={74}
                height={46}
              />
            </div>

            <h1 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-center bg-gradient-to-b from-amber-200 via-yellow-300 to-amber-500 bg-clip-text text-transparent">
              Tap Coin King
            </h1>

            <span className="[@media(max-height:450px)]:hidden px-3 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-[11px] font-extrabold tracking-wide text-cyan-200 whitespace-nowrap">
              Casual Idle Clicker
            </span>

            <p className="text-xs sm:text-sm text-slate-300 text-center line-clamp-2 max-w-xs">
              Build fiery combos, catch golden bonus coins, spin daily, unlock
              coin skins, and reach Level {targetVictoryLevel}.
            </p>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[48px] px-6 py-2.5 [@media(max-height:450px)]:py-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-110 text-[#0b1220] font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(245,185,66,0.35)] transition-transform active:scale-95 cursor-pointer">
                <Play size={20} fill="currentColor" />
                {lifetimeCoins > 0 && !victoryCelebrated
                  ? 'CONTINUE'
                  : 'START GAME'}
              </button>

              <button
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-[#222836] hover:bg-[#2c3446] border border-white/15 text-slate-100 font-bold text-sm sm:text-base [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 cursor-pointer">
                <HelpCircle size={18} className="text-cyan-300" />
                How to Play
              </button>
            </div>

            {!isMobile && (
              <div className="[@media(max-height:450px)]:hidden flex items-center gap-2 text-[11px] font-semibold text-slate-400">
                <Activity size={13} className="text-amber-300" />
                <span>Click the coin or press Spacebar to tap</span>
              </div>
            )}
          </div>
        </MenuOverlay>
      )}

      {/* --- VICTORY OVERLAY (Crown Mastery Level 20 + All 6 Coin Packs) --- */}
      {gameState.status === 'VICTORY' && (
        <Overlay
          title="CROWN MASTERY!"
          description={`Level ${playerLevel} · ${formatNumber(
            lifetimeCoins
          )} Coins · All 6 Packs Unlocked`}
          actionLabel="PLAY AGAIN"
          onAction={resetGame}
          icon={<Trophy size={22} />}
          tone="victory">
          <div className="w-full flex flex-col items-center gap-2.5 mt-4">
            <button
              onClick={handleContinueEndless}
              className="w-full min-h-[48px] px-6 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0b1220] font-black text-base flex items-center justify-center gap-2 shadow-lg cursor-pointer">
              <Sparkles size={18} />
              CONTINUE ENDLESS
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
