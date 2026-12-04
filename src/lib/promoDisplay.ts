/**
 * Promo pricing shared by every product and package listing, the cart and checkout.
 *
 * HONEST PRICING (Dec 2026): a struck-through "was" price is shown ONLY while
 * an admin-run Flash Sale is live, and the "was" price is always the item's
 * real selling price. Customers are genuinely charged 5%-10% less.
 *
 * The old behaviour inflated an invented "was" price above the real price
 * (random 15-50% fallbacks, brand-wide "20% off", a storewide markup) while
 * still charging the real price. That is gone: outside a flash sale there is
 * no strike-through at all.
 *
 * Flash sale settings live in `site_settings.promotions` (flash_sale_*), so the
 * storefront and the server price check (supabase/functions/_shared/pricing.ts)
 * read the same switch.
 */

export interface ProductPromoOverride {
  /** Legacy field, no longer used to show a "was" price. */
  compare_at_price?: number | null;
  /** Flash sale % for this product, clamped to the sale's 5%-10% range. */
  discount_pct?: number | null;
  custom_badge?: string | null;
  /** Leave this product out of flash sales. */
  exclude?: boolean;
}

/** Legacy brand policy type, kept so old saved settings still parse. Not used for pricing. */
export interface BrandPromoOverride {
  discount_pct?: number | null;
  exclude?: boolean;
}

export interface CompareAtOptions {
  /** "% OFF Prices": show the struck-through price and % badge during a flash sale. */
  show_compare_at_price: boolean;
  show_black_friday_badges?: boolean;
  badge_format?: "save_pct" | "save_amount" | "pct_off";
  product_overrides?: Record<string, ProductPromoOverride>;
  /** Products in the flash sale when `flash_sale_scope` is "selected". */
  flash_deal_product_ids?: string[];
  /** Flash Sale master switch. */
  flash_sale_enabled?: boolean;
  /** ISO end time. Empty = runs until switched off (no countdown is shown). */
  flash_sale_ends_at?: string | null;
  flash_sale_min_pct?: number;
  flash_sale_max_pct?: number;
  /** "all" = every priced item, "selected" = only `flash_deal_product_ids`. */
  flash_sale_scope?: "all" | "selected";
  /** Legacy settings from the old inflated pricing; ignored. */
  default_markup_pct?: number;
  brand_overrides?: Record<string, BrandPromoOverride>;
  randomize_fallback_pct?: boolean;
}

/** Company policy: flash sale discounts are always between 5% and 10%. */
export const FLASH_SALE_FLOOR_PCT = 5;
export const FLASH_SALE_CEILING_PCT = 10;

/**
 * Determines whether a product belongs to the Black Friday campaign categories.
 * (Badge display only; it never changes a price.)
 */
export const isBlackFridayProduct = (
  category?: string | null,
  name?: string | null,
  opts?: { show_black_friday_badges?: boolean } | null,
): boolean => {
  if (opts && opts.show_black_friday_badges === false) return false;
  const c = (category || "").toLowerCase();
  const n = (name || "").toLowerCase();
  if (!c && !n) return true;
  return (
    /solar|inverter|batter|smart|automation|lock|switch|socket|panel|sensor|alarm|curtain|blind|motor|light|track|hub|gateway|audio|speaker|intercom|cctv|camera|security|charge|mppt|ess|power|breaker|climate|thermostat|hotel|remote|doorbell|appliance|kit|package|accessory|mount|all-in-one|system|energy|kw|kwh|zigbee|wifi|tuya|dali|knx|poe|nvr|dvr|ups|avr|stabilizer|controller|pump|generator|cable|rack|cabinet/i.test(
      `${c} ${n}`,
    )
  );
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The sale's discount range, always inside 5%-10%. */
export function flashSaleRange(opts?: Pick<CompareAtOptions, "flash_sale_min_pct" | "flash_sale_max_pct"> | null): { min: number; max: number } {
  const rawMin = Number(opts?.flash_sale_min_pct);
  const rawMax = Number(opts?.flash_sale_max_pct);
  let min = clamp(Number.isFinite(rawMin) && rawMin > 0 ? rawMin : FLASH_SALE_FLOOR_PCT, FLASH_SALE_FLOOR_PCT, FLASH_SALE_CEILING_PCT);
  let max = clamp(Number.isFinite(rawMax) && rawMax > 0 ? rawMax : FLASH_SALE_CEILING_PCT, FLASH_SALE_FLOOR_PCT, FLASH_SALE_CEILING_PCT);
  if (min > max) [min, max] = [max, min];
  return { min, max };
}

/** True while the flash sale is switched on and its end time (if any) has not passed. */
export function isFlashSaleLive(opts?: CompareAtOptions | null, now: number = Date.now()): boolean {
  if (!opts?.flash_sale_enabled) return false;
  const end = opts.flash_sale_ends_at ? Date.parse(opts.flash_sale_ends_at) : NaN;
  if (Number.isFinite(end) && end <= now) return false;
  return true;
}

/** Stable whole number in [min, max] from a seed, so an item keeps the same % on every page. */
const seededPct = (seed: string, min: number, max: number): number => {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash >>>= 0;
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi <= lo) return lo;
  return lo + (hash % (hi - lo + 1));
};

/** This item's flash sale % (5-10), or null when it is not on sale right now. */
export function flashSalePct(opts: CompareAtOptions | null | undefined, productId: string | null | undefined, now: number = Date.now()): number | null {
  if (!productId || !isFlashSaleLive(opts, now)) return null;
  const override = opts?.product_overrides?.[productId];
  if (override?.exclude) return null;
  const set = Number(override?.discount_pct);
  const hasOwnPct = Number.isFinite(set) && set > 0;
  // "Selected items only": items given a Flash % in Product-Specific Overrides, or on the curated deal list.
  if (opts?.flash_sale_scope === "selected" && !hasOwnPct && !(opts.flash_deal_product_ids ?? []).includes(productId)) return null;
  const { min, max } = flashSaleRange(opts);
  if (hasOwnPct) return clamp(set, min, max);
  return seededPct(productId, min, max);
}

/**
 * What the customer pays: the real price less this item's flash sale %, rounded
 * to the nearest ₦10 (never above the real price). Returns the real price when
 * there is no sale, and passes through missing/zero prices untouched.
 */
export function flashSalePrice<T extends number | null | undefined>(price: T, opts: CompareAtOptions | null | undefined, productId: string | null | undefined, now: number = Date.now()): T {
  const real = Number(price);
  if (!Number.isFinite(real) || real <= 0) return price;
  const pct = flashSalePct(opts, productId, now);
  if (pct === null) return price;
  const sale = Math.round((real * (1 - pct / 100)) / 10) * 10;
  return Math.min(Math.round(real), sale) as T;
}

/**
 * The price to strike through: the item's REAL price, and only while it is in
 * a live flash sale and "% OFF Prices" is on. `price` is the real price.
 * (`_recorded` and `_brand` are accepted for older call sites and ignored.)
 */
export const resolveCompareAt = (
  price: number | null | undefined,
  _recorded?: number | string | null | undefined,
  opts?: CompareAtOptions,
  productId?: string,
  _brand?: string | null,
): number | null => {
  if (!opts || opts.show_compare_at_price === false) return null;
  const real = Number(price);
  if (!Number.isFinite(real) || real <= 0) return null;
  if (flashSalePct(opts, productId) === null) return null;
  return Math.round(real);
};

/** Same as resolveCompareAt: there is only one honest source of a "was" price now. */
export const resolveRealCompareAt = resolveCompareAt;

/**
 * Everything a listing needs in one call. `price` is the real price.
 * `now` is what the customer pays; `was`/`pct`/`saved` are set only during a live sale.
 */
export function promoPricing(
  price: number | null | undefined,
  opts: CompareAtOptions | null | undefined,
  productId: string | null | undefined,
): { now: number | null; was: number | null; pct: number | null; saved: number | null; onSale: boolean } {
  const real = Number(price);
  if (!Number.isFinite(real) || real <= 0) return { now: price ?? null, was: null, pct: null, saved: null, onSale: false };
  const now = flashSalePrice(real, opts, productId);
  const onSale = now < real;
  const showWas = onSale && opts?.show_compare_at_price !== false;
  return {
    now,
    was: showWas ? Math.round(real) : null,
    pct: showWas ? savingsPct(now, real) : null,
    saved: showWas ? Math.round(real) - now : null,
    onSale,
  };
}

/**
 * Resolves any custom promotional badge assigned to this product by the admin
 */
export const resolvePromoBadge = (
  productId?: string,
  opts?: CompareAtOptions,
  defaultBadge?: string,
): string | null => {
  if (productId && opts?.product_overrides && opts.product_overrides[productId]) {
    const override = opts.product_overrides[productId];
    if (override.custom_badge && override.custom_badge.trim().length > 0) {
      return override.custom_badge.trim();
    }
  }
  return defaultBadge || null;
};

/** The reference price, or null when it is missing or not actually higher. */
export const wasPrice = (
  price: number | null | undefined,
  compareAt: number | null | undefined,
): number | null => {
  const now = Number(price);
  const before = Number(compareAt);
  if (!Number.isFinite(now) || !Number.isFinite(before)) return null;
  if (now <= 0 || before <= now) return null;
  return Math.round(before);
};

/** Amount saved against the reference price, or null. */
export const savedAmount = (
  price: number | null | undefined,
  compareAt: number | null | undefined,
): number | null => {
  const before = wasPrice(price, compareAt);
  return before === null ? null : before - Math.round(Number(price));
};

/** Percentage off the reference price, rounded. Null when there is none. */
export const savingsPct = (
  price: number | null | undefined,
  compareAt: number | null | undefined,
): number | null => {
  const before = wasPrice(price, compareAt);
  if (before === null) return null;
  return Math.round(((before - Number(price)) / before) * 100);
};
