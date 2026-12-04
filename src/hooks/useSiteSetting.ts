import { useEffect, useState } from "react";
import { fetchFreshSingle } from "@/lib/freshContent";
import { DEFAULT_GAMIFICATION, type GamificationSettings } from "@/lib/powerUp";

/**
 * Generic reader for a single `site_settings` group (one jsonb row per key).
 *
 * Admin > Settings writes these rows; before this hook existed most of them were
 * written and never read, so editing them silently changed nothing on the site.
 * Every group exposed here is consumed somewhere in the app - do not add a group
 * unless something actually reads it.
 */

export interface ShippingSettings {
  free_shipping_threshold_ngn: number;
  default_shipping_fee_ngn: number;
  delivery_eta_days: string;
  /** Comma-separated states/cities that ship free (our own service areas). */
  service_areas: string;
  pickup_address: string;
}

export interface PaymentSettings {
  accept_bank_transfer: boolean;
  accept_card: boolean;
  accept_pay_on_delivery: boolean;
  allow_guest_checkout: boolean;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
}

export interface TaxSettings {
  vat_percent: number;
  vat_inclusive: boolean;
  invoice_prefix: string;
  invoice_footer: string;
}

export interface PromotionSettings {
  /** Master switch for the entire top Retail Hero Banner / Carousel on /retail. */
  show_hero_banner?: boolean;
  /** Master switch for the Flash Deals / Black Friday Promotional Countdown card below the hero. */
  show_flash_deals_bar?: boolean;
  /** Switch for the two promotional banner cards inside the Flash Deals bar. */
  show_flash_deal_cards?: boolean;
  /** Master switch for the 4-column Quick Value Props bar on /retail. */
  show_value_props_bar?: boolean;
  /** Master switch for the "Shop By Category" cards showcase grid on /retail. */
  show_category_showcase?: boolean;
  /** Master switch for all "BLACK FRIDAY" badges across products, categories, hero, and packages. */
  show_black_friday_badges?: boolean;
  /** Master switch for the WS6 real-order social proof toast on shop routes. */
  show_social_proof?: boolean;
  /** Optional curated list of product IDs to feature in the Black Friday Deals Row. */
  flash_deal_product_ids?: string[];
  /** "% OFF Prices": show the struck-through real price and % badge during a flash sale. */
  show_compare_at_price: boolean;
  /** Flash Sale master switch (real 5%-10% off, charged at checkout). */
  flash_sale_enabled?: boolean;
  /** ISO end time of the flash sale; empty = until switched off. */
  flash_sale_ends_at?: string | null;
  flash_sale_min_pct?: number;
  flash_sale_max_pct?: number;
  /** "all" items, or only `flash_deal_product_ids`. */
  flash_sale_scope?: "all" | "selected";
  /** Packages page sections (the retail switches above cover /retail). */
  packages_show_hero?: boolean;
  packages_show_flash_bar?: boolean;
  packages_show_value_props?: boolean;
  packages_show_category_showcase?: boolean;
  /** Legacy (old inflated "was" prices); ignored. */
  default_markup_pct: number;
  badge_format?: "save_pct" | "save_amount" | "pct_off";
  product_overrides?: Record<string, {
    compare_at_price?: number | null;
    discount_pct?: number | null;
    custom_badge?: string | null;
    exclude?: boolean;
  }>;
  /** Legacy (old brand-wide fake "was" prices); ignored. */
  brand_overrides?: Record<string, {
    discount_pct?: number | null;
    exclude?: boolean;
  }>;
  /** Legacy (old random fake "was" prices); ignored. */
  randomize_fallback_pct?: boolean;
}

export interface DiscountSettings {
  /** Hides the coupon input at checkout when the shop is not running promos. */
  show_code_field: boolean;
}

export interface FeatureSettings {
  ai_chat_enabled: boolean;
  ai_recommender_enabled: boolean;
  ai_solar_sizing_enabled: boolean;
  flexible_payment_enabled: boolean;
  store_enabled: boolean;
}

export interface AffiliateSettings {
  default_commission_percent: number;
  min_payout_ngn: number;
  cookie_window_days: number;
  auto_approve_applications: boolean;
  payout_schedule: string;
}

export interface SeoSettings {
  meta_title: string;
  meta_description: string;
  og_image_url: string;
  google_analytics_id: string;
  meta_pixel_id: string;
  google_tag_manager_id: string;
  google_site_verification: string;
  robots_index: boolean;
}

/**
 * Fallbacks used until the live row loads (and if it never does). These are the
 * same values Admin > Settings shows as its defaults, so the UI and the site
 * never disagree about what "unset" means.
 */
export const SETTING_DEFAULTS = {
  shipping: {
    free_shipping_threshold_ngn: 0,
    default_shipping_fee_ngn: 15000,
    delivery_eta_days: "3-7",
    service_areas: "Abuja, FCT, Jos, Plateau",
    pickup_address: "No 7, Commercial Layout, Abattoir Rd, Jos, Plateau State",
  } as ShippingSettings,
  payment: {
    accept_bank_transfer: true,
    accept_card: true,
    accept_pay_on_delivery: false,
    allow_guest_checkout: true,
    bank_name: "",
    bank_account_name: "Tioga Technologies",
    bank_account_number: "",
  } as PaymentSettings,
  tax: {
    vat_percent: 7.5,
    vat_inclusive: true,
    invoice_prefix: "TIO",
    invoice_footer: "Thank you for your business.",
  } as TaxSettings,
  features: {
    ai_chat_enabled: true,
    ai_recommender_enabled: true,
    ai_solar_sizing_enabled: true,
    flexible_payment_enabled: true,
    store_enabled: true,
  } as FeatureSettings,
  promotions: {
    show_hero_banner: true,
    show_flash_deals_bar: true,
    show_flash_deal_cards: true,
    show_value_props_bar: true,
    show_category_showcase: true,
    show_black_friday_badges: true,
    show_social_proof: true,
    flash_deal_product_ids: [],
    show_compare_at_price: true,
    flash_sale_enabled: false,
    flash_sale_ends_at: "",
    flash_sale_min_pct: 5,
    flash_sale_max_pct: 10,
    flash_sale_scope: "all",
    packages_show_hero: true,
    packages_show_flash_bar: true,
    packages_show_value_props: true,
    packages_show_category_showcase: true,
    default_markup_pct: 0,
    badge_format: "pct_off",
    product_overrides: {},
    brand_overrides: {},
    randomize_fallback_pct: false,
  } as PromotionSettings,
  discounts: {
    show_code_field: true,
  } as DiscountSettings,
  /** Power Up Rewards (retail spin & win). Read by PowerUpGame, Checkout and the admin toggles. */
  gamification: DEFAULT_GAMIFICATION as GamificationSettings,
  affiliate: {
    default_commission_percent: 10,
    min_payout_ngn: 10000,
    cookie_window_days: 60,
    auto_approve_applications: false,
    payout_schedule: "monthly",
  } as AffiliateSettings,
  seo: {
    meta_title: "Tioga Technologies - Solar, Smart Home, Security in Nigeria",
    meta_description: "Reliable solar, smart home and security systems with flexible financing across Nigeria.",
    og_image_url: "",
    google_analytics_id: "",
    meta_pixel_id: "",
    google_tag_manager_id: "",
    google_site_verification: "",
    robots_index: true,
  } as SeoSettings,
};

export type SettingGroup = keyof typeof SETTING_DEFAULTS;

const cached = new Map<string, any>();
const inflight = new Map<string, Promise<any>>();

/**
 * Localhost preview: `?flashsale=on` runs the Flash Sale in this tab without
 * touching the live setting (`?flashsale=off` clears it). Ignored in production builds.
 */
function devFlashSalePreview(): boolean {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  try {
    const flag = new URLSearchParams(window.location.search).get("flashsale");
    if (flag === "on") sessionStorage.setItem("tioga_flashsale_preview", "1");
    if (flag === "off") sessionStorage.removeItem("tioga_flashsale_preview");
    return sessionStorage.getItem("tioga_flashsale_preview") === "1";
  } catch {
    return false;
  }
}

export function loadSetting<K extends SettingGroup>(group: K): Promise<(typeof SETTING_DEFAULTS)[K]> {
  const hit = cached.get(group);
  if (hit) return Promise.resolve(hit);
  const pending = inflight.get(group);
  if (pending) return pending;

  const p = fetchFreshSingle<{ value: Record<string, unknown> }>(
    `site_settings?select=value&key=eq.${group}`,
  )
    .then(({ data }) => {
      let merged = { ...SETTING_DEFAULTS[group], ...(data?.value || {}) } as (typeof SETTING_DEFAULTS)[K];
      if (group === "promotions" && devFlashSalePreview()) {
        merged = { ...merged, flash_sale_enabled: true, flash_sale_ends_at: "", show_compare_at_price: true, show_flash_deals_bar: true, packages_show_flash_bar: true, show_flash_deal_cards: true } as (typeof SETTING_DEFAULTS)[K];
      }
      cached.set(group, merged);
      return merged;
    })
    .catch(() => SETTING_DEFAULTS[group])
    .finally(() => { inflight.delete(group); });

  inflight.set(group, p);
  return p;
}

export const SETTINGS_UPDATED_EVENT = "tioga:settings-updated";

/** Called by Admin > Settings after a save so open tabs pick the change up. */
export function invalidateSettingsCache() {
  cached.clear();
  inflight.clear();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT));
  }
}

export function useSiteSetting<K extends SettingGroup>(group: K) {
  const [value, setValue] = useState<(typeof SETTING_DEFAULTS)[K]>(
    () => cached.get(group) ?? SETTING_DEFAULTS[group],
  );
  const [loaded, setLoaded] = useState(() => cached.has(group));

  useEffect(() => {
    let alive = true;
    const run = () => {
      loadSetting(group).then((v) => {
        if (!alive) return;
        setValue(v);
        setLoaded(true);
      });
    };
    run();
    window.addEventListener(SETTINGS_UPDATED_EVENT, run);
    return () => { alive = false; window.removeEventListener(SETTINGS_UPDATED_EVENT, run); };
  }, [group]);

  return { settings: value, loaded };
}

/** Splits the admin's "service areas" list into lowercase tokens for matching. */
export function parseServiceAreas(raw: string): string[] {
  return (raw || "")
    .split(/[,\n;]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}
