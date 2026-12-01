/**
 * Power Up Rewards - the retail "spin & win" game engine (pure, no React).
 *
 * Design: docs/plans/2026-12-01-retail-gamification.md
 *
 * Everything here is deterministic given its inputs (the random number is
 * passed in), so it is unit-tested in src/test/powerUp.test.ts.
 *
 * v1 note: prizes are drawn in the browser and redeemed with shared codes from
 * the `discounts` table. Before going live this must move to a server-side
 * draw issuing unique single-use codes (see the design doc, "Before going live").
 */
import { zonedDateString } from "@/lib/analyticsRange";

export type PrizeKind = "percent" | "flat" | "gift" | "bonus_spin";

export interface GamePrize {
  id: string;
  /** Full label, e.g. "5% OFF". */
  label: string;
  /** Short wheel text (2 lines max), e.g. "5%\nOFF". */
  wheel_text: string;
  kind: PrizeKind;
  /** Percent (kind=percent) or naira amount (kind=flat). Unused for gift/bonus_spin. */
  value: number;
  /** Cart subtotal needed before the reward can be used. */
  min_cart_ngn: number;
  /** Largest naira discount a percent reward can give. 0 = no cap. */
  max_off_ngn: number;
  /** Code in the `discounts` table that redeems this prize (percent/flat only). */
  code: string;
  /** Relative chance. 0 disables the prize without removing its segment. */
  weight: number;
  jackpot?: boolean;
  /** What the customer receives for a gift prize. */
  gift_description?: string;
}

export interface GamificationSettings {
  /** Master switch. Off by default. */
  enabled: boolean;
  headline: string;
  daily_free_spins: number;
  max_spins_per_day: number;
  whatsapp_bonus_spins: number;
  cart_bonus_spins: number;
  reward_valid_hours: number;
  /** Seconds after the first shop visit of the day before the wheel opens itself. 0 = never. */
  auto_open_delay_s: number;
  prizes: GamePrize[];
}

export const DEFAULT_PRIZES: GamePrize[] = [
  { id: "p3", label: "3% OFF", wheel_text: "3%\nOFF", kind: "percent", value: 3, min_cart_ngn: 50_000, max_off_ngn: 15_000, code: "POWER3", weight: 28 },
  { id: "p20", label: "20% OFF Jackpot", wheel_text: "20%\nJACKPOT", kind: "percent", value: 20, min_cart_ngn: 500_000, max_off_ngn: 150_000, code: "POWER20", weight: 1, jackpot: true },
  { id: "f5k", label: "₦5,000 OFF", wheel_text: "₦5,000\nOFF", kind: "flat", value: 5_000, min_cart_ngn: 100_000, max_off_ngn: 0, code: "POWER5K", weight: 20 },
  { id: "bonus", label: "Bonus Spin", wheel_text: "BONUS\nSPIN", kind: "bonus_spin", value: 0, min_cart_ngn: 0, max_off_ngn: 0, code: "", weight: 12 },
  { id: "p5", label: "5% OFF", wheel_text: "5%\nOFF", kind: "percent", value: 5, min_cart_ngn: 150_000, max_off_ngn: 30_000, code: "POWER5", weight: 18 },
  { id: "gift", label: "Mystery Gift", wheel_text: "MYSTERY\nGIFT", kind: "gift", value: 0, min_cart_ngn: 200_000, max_off_ngn: 0, code: "", weight: 8, gift_description: "A free accessory picked by our team, packed with your order" },
  { id: "p7", label: "7% OFF", wheel_text: "7%\nOFF", kind: "percent", value: 7, min_cart_ngn: 300_000, max_off_ngn: 50_000, code: "POWER7", weight: 8 },
  { id: "f20k", label: "₦20,000 OFF", wheel_text: "₦20,000\nOFF", kind: "flat", value: 20_000, min_cart_ngn: 500_000, max_off_ngn: 0, code: "POWER20K", weight: 5 },
];

export const DEFAULT_GAMIFICATION: GamificationSettings = {
  enabled: false,
  headline: "Spin & Win",
  daily_free_spins: 1,
  max_spins_per_day: 4,
  whatsapp_bonus_spins: 1,
  cart_bonus_spins: 1,
  reward_valid_hours: 48,
  auto_open_delay_s: 6,
  prizes: DEFAULT_PRIZES,
};

// ---------------------------------------------------------------------------
// Visitor state (persisted in localStorage by usePowerUp)
// ---------------------------------------------------------------------------

export interface WonReward {
  id: string;
  prize_id: string;
  label: string;
  kind: Exclude<PrizeKind, "bonus_spin">;
  value: number;
  min_cart_ngn: number;
  max_off_ngn: number;
  code: string;
  gift_description?: string;
  won_at: string;
  expires_at: string;
}

export interface GameState {
  v: 1;
  /** Lagos calendar day (YYYY-MM-DD) the daily counters belong to. */
  day: string;
  free_used: number;
  spins_today: number;
  /** Earned extra spins; they carry over until used. */
  bonus_spins: number;
  whatsapp_claimed: boolean;
  cart_bonus_day: string | null;
  auto_opened_day: string | null;
  /** The visitor chose "Hide games for today" (cleared at Lagos midnight). */
  hidden: boolean;
  rewards: WonReward[];
}

export function emptyGameState(now: Date = new Date()): GameState {
  return {
    v: 1,
    day: zonedDateString(now),
    free_used: 0,
    spins_today: 0,
    bonus_spins: 0,
    whatsapp_claimed: false,
    cart_bonus_day: null,
    auto_opened_day: null,
    hidden: false,
    rewards: [],
  };
}

/** Accepts anything (e.g. parsed localStorage) and returns a valid state. */
export function normalizeGameState(raw: unknown, now: Date = new Date()): GameState {
  const base = emptyGameState(now);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<GameState>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return {
    v: 1,
    day: typeof r.day === "string" ? r.day : base.day,
    free_used: num(r.free_used),
    spins_today: num(r.spins_today),
    bonus_spins: num(r.bonus_spins),
    whatsapp_claimed: r.whatsapp_claimed === true,
    cart_bonus_day: typeof r.cart_bonus_day === "string" ? r.cart_bonus_day : null,
    auto_opened_day: typeof r.auto_opened_day === "string" ? r.auto_opened_day : null,
    hidden: r.hidden === true,
    rewards: Array.isArray(r.rewards) ? r.rewards.filter((x) => x && typeof x.id === "string" && typeof x.expires_at === "string") : [],
  };
}

/** Resets the daily counters when the Lagos day has changed and drops expired rewards. */
export function rolloverDay(state: GameState, now: Date = new Date()): GameState {
  const today = zonedDateString(now);
  const rewards = state.rewards.filter((r) => new Date(r.expires_at).getTime() > now.getTime());
  if (state.day === today && rewards.length === state.rewards.length) return state;
  if (state.day === today) return { ...state, rewards };
  // "Hide games for today" also ends at midnight.
  return { ...state, day: today, free_used: 0, spins_today: 0, hidden: false, rewards };
}

export function spinsAvailable(state: GameState, cfg: GamificationSettings): number {
  const freeLeft = Math.max(0, cfg.daily_free_spins - state.free_used);
  const cap = Math.max(0, cfg.max_spins_per_day - state.spins_today);
  return Math.min(freeLeft + state.bonus_spins, cap);
}

/** Uses one spin: the free daily spin first, then earned bonus spins. */
export function consumeSpin(state: GameState, cfg: GamificationSettings): GameState {
  if (spinsAvailable(state, cfg) <= 0) return state;
  const freeLeft = Math.max(0, cfg.daily_free_spins - state.free_used);
  return freeLeft > 0
    ? { ...state, free_used: state.free_used + 1, spins_today: state.spins_today + 1 }
    : { ...state, bonus_spins: Math.max(0, state.bonus_spins - 1), spins_today: state.spins_today + 1 };
}

export function addBonusSpins(state: GameState, n: number): GameState {
  return n > 0 ? { ...state, bonus_spins: state.bonus_spins + n } : state;
}

// ---------------------------------------------------------------------------
// Prizes
// ---------------------------------------------------------------------------

export function activePrizes(prizes: GamePrize[]): GamePrize[] {
  return prizes.filter((p) => p.weight > 0);
}

/** Chance of each prize in percent, by id (prizes with weight 0 get 0). */
export function prizeOdds(prizes: GamePrize[]): Record<string, number> {
  const total = activePrizes(prizes).reduce((s, p) => s + p.weight, 0);
  const out: Record<string, number> = {};
  for (const p of prizes) out[p.id] = total > 0 && p.weight > 0 ? (p.weight / total) * 100 : 0;
  return out;
}

/** Weighted draw. `rand` is a number in [0, 1). Returns the index into `prizes`, or -1. */
export function pickPrizeIndex(prizes: GamePrize[], rand: number): number {
  const total = activePrizes(prizes).reduce((s, p) => s + p.weight, 0);
  if (total <= 0) return -1;
  let roll = Math.min(Math.max(rand, 0), 0.999999) * total;
  for (let i = 0; i < prizes.length; i++) {
    const w = prizes[i].weight;
    if (w <= 0) continue;
    if (roll < w) return i;
    roll -= w;
  }
  // Floating point edge: return the last active prize.
  for (let i = prizes.length - 1; i >= 0; i--) if (prizes[i].weight > 0) return i;
  return -1;
}

/** Cryptographically random [0, 1) when available. */
export function secureRandom(): number {
  try {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 2 ** 32;
  } catch {
    return Math.random();
  }
}

/** Applies a drawn prize to the visitor's state. */
export function applyPrize(state: GameState, prize: GamePrize, cfg: GamificationSettings, now: Date = new Date()): { state: GameState; reward: WonReward | null } {
  if (prize.kind === "bonus_spin") return { state: addBonusSpins(state, 1), reward: null };
  const reward: WonReward = {
    id: `${prize.id}-${now.getTime().toString(36)}`,
    prize_id: prize.id,
    label: prize.label,
    kind: prize.kind,
    value: prize.value,
    min_cart_ngn: prize.min_cart_ngn,
    max_off_ngn: prize.max_off_ngn,
    code: (prize.code || "").trim().toUpperCase(),
    gift_description: prize.gift_description,
    won_at: now.toISOString(),
    expires_at: new Date(now.getTime() + Math.max(1, cfg.reward_valid_hours) * 3_600_000).toISOString(),
  };
  // Winning the same prize again refreshes it rather than stacking duplicates.
  const rewards = [reward, ...state.rewards.filter((r) => r.prize_id !== prize.id)];
  return { state: { ...state, rewards }, reward };
}

// ---------------------------------------------------------------------------
// Rewards vs. the cart
// ---------------------------------------------------------------------------

export function isRewardActive(r: WonReward, now: Date = new Date()): boolean {
  return new Date(r.expires_at).getTime() > now.getTime();
}

/** Naira this reward takes off a cart of `subtotal` (0 if locked, a gift, or expired). */
export function rewardAmountOff(r: WonReward, subtotal: number, now: Date = new Date()): number {
  if (!isRewardActive(r, now) || subtotal < r.min_cart_ngn || subtotal <= 0) return 0;
  if (r.kind === "percent") {
    const raw = Math.round((subtotal * r.value) / 100);
    return r.max_off_ngn > 0 ? Math.min(raw, r.max_off_ngn) : raw;
  }
  if (r.kind === "flat") return Math.min(subtotal, r.value);
  return 0;
}

/** The discount reward worth the most for this cart, or null. */
export function bestDiscountReward(rewards: WonReward[], subtotal: number, now: Date = new Date()): WonReward | null {
  let best: WonReward | null = null;
  let bestOff = 0;
  for (const r of rewards) {
    if (!r.code) continue;
    const off = rewardAmountOff(r, subtotal, now);
    if (off > bestOff) { best = r; bestOff = off; }
  }
  return best;
}

/** Active gift rewards the cart qualifies for. */
export function unlockedGifts(rewards: WonReward[], subtotal: number, now: Date = new Date()): WonReward[] {
  return rewards.filter((r) => r.kind === "gift" && isRewardActive(r, now) && subtotal >= r.min_cart_ngn && subtotal > 0);
}

export interface Milestone {
  target: number;
  label: string;
  shortfall: number;
  /** 0..1 progress from the previous milestone (or 0) to this one. */
  progress: number;
  reward_id: string | null;
}

/**
 * The next thing the visitor unlocks by adding to the cart: the smallest
 * reward minimum (or the real free-delivery threshold) above the current subtotal.
 */
export function nextMilestone(rewards: WonReward[], subtotal: number, freeDeliveryThreshold = 0, now: Date = new Date()): Milestone | null {
  const goals: { target: number; label: string; reward_id: string | null }[] = [];
  for (const r of rewards) {
    if (!isRewardActive(r, now)) continue;
    goals.push({ target: r.min_cart_ngn, label: r.label, reward_id: r.id });
  }
  if (freeDeliveryThreshold > 0) goals.push({ target: freeDeliveryThreshold, label: "Free delivery", reward_id: null });
  const above = goals.filter((g) => g.target > subtotal).sort((a, b) => a.target - b.target);
  if (above.length === 0) return null;
  const next = above[0];
  const reached = goals.filter((g) => g.target <= subtotal).map((g) => g.target);
  const from = reached.length ? Math.max(...reached) : 0;
  const span = Math.max(1, next.target - from);
  return {
    target: next.target,
    label: next.label,
    shortfall: next.target - subtotal,
    progress: Math.min(1, Math.max(0, (subtotal - from) / span)),
    reward_id: next.reward_id,
  };
}

/** Returns the game prize that owns `code`, if any. */
export function prizeForCode(prizes: GamePrize[], code: string): GamePrize | null {
  const c = code.trim().toUpperCase();
  if (!c) return null;
  return prizes.find((p) => (p.code || "").trim().toUpperCase() === c) ?? null;
}

// ---------------------------------------------------------------------------
// Wheel geometry
// ---------------------------------------------------------------------------

/**
 * Rotation (degrees, clockwise) that lands segment `index` under the pointer at
 * 12 o'clock, at least `turns` full turns past `current`. `jitter` in [-1, 1]
 * moves the stop point inside the segment so it doesn't always stop dead-centre.
 */
export function wheelTargetRotation(current: number, index: number, count: number, turns = 6, jitter = 0): number {
  const seg = 360 / count;
  const centre = index * seg + seg / 2;
  const offset = Math.max(-1, Math.min(1, jitter)) * seg * 0.35;
  const desired = (((-centre - offset) % 360) + 360) % 360;
  const currentMod = ((current % 360) + 360) % 360;
  const delta = (((desired - currentMod) % 360) + 360) % 360;
  return current + turns * 360 + delta;
}

/** Which segment sits under the pointer for a given rotation. */
export function segmentAtPointer(rotation: number, count: number): number {
  const seg = 360 / count;
  const pointerAngle = (((-rotation) % 360) + 360) % 360;
  return Math.floor(pointerAngle / seg) % count;
}

export function formatNaira(n: number): string {
  return `₦${Math.round(n).toLocaleString("en-NG")}`;
}

/** One-line description of how a reward is used. */
export function rewardTerms(r: Pick<WonReward, "kind" | "min_cart_ngn" | "max_off_ngn">): string {
  const min = r.min_cart_ngn > 0 ? `on orders over ${formatNaira(r.min_cart_ngn)}` : "on any order";
  const cap = r.kind === "percent" && r.max_off_ngn > 0 ? `, up to ${formatNaira(r.max_off_ngn)} off` : "";
  return `${min}${cap}`;
}
