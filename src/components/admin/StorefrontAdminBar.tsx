import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Settings, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { invalidateSettingsCache, useSiteSetting } from "@/hooks/useSiteSetting";
import { ensurePrizeCodes } from "@/lib/powerUpAdmin";
import { flashSaleRange, isFlashSaleLive } from "@/lib/promoDisplay";

/**
 * "Admin Section Controls" bar shown to admins on the Retail and Packages pages.
 *
 * - Page switches control that page's own sections (hero, flash sale bar,
 *   value props, category grid).
 * - Store-wide switches (Flash Sale, promo cards, % OFF prices, Black Friday
 *   badges, Spin & Win, Easy Flex) are shared, so both pages always agree.
 *
 * Every switch saves to `site_settings` and takes effect for all visitors at once.
 */

type Page = "retail" | "packages";

const PAGE_KEYS: Record<Page, { key: string; label: string }[]> = {
  retail: [
    { key: "show_hero_banner", label: "Hero Banner" },
    { key: "show_flash_deals_bar", label: "Flash Sale Banner" },
    { key: "show_value_props_bar", label: "Value Props Bar" },
    { key: "show_category_showcase", label: "Category Grid" },
  ],
  packages: [
    { key: "packages_show_hero", label: "Hero Banner" },
    { key: "packages_show_flash_bar", label: "Flash Sale Banner" },
    { key: "packages_show_value_props", label: "Value Props Bar" },
    { key: "packages_show_category_showcase", label: "Category Grid" },
  ],
};

/** Display switches turned on whenever a flash sale starts, so the discount is visible. */
export const SHOW_SALE = {
  show_compare_at_price: true,
  show_flash_deals_bar: true,
  packages_show_flash_bar: true,
};

const SHARED_KEYS = [
  { key: "show_compare_at_price", label: "% OFF Prices" },
  { key: "show_black_friday_badges", label: "Black Friday Badges" },
];

const chip = (active: boolean) =>
  `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
    active
      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
      : "bg-muted/60 border-border text-muted-foreground"
  }`;

export default function StorefrontAdminBar({ page }: { page: Page }) {
  const { isAdmin } = useAuth();
  const { settings: promos } = useSiteSetting("promotions");
  const { settings: features } = useSiteSetting("features");
  const { settings: gamification } = useSiteSetting("gamification");
  const [saving, setSaving] = useState(false);
  const hideKey = `tioga_hide_${page}_admin_bar`;
  const [hidden, setHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem(hideKey) === "1";
    } catch {
      return false;
    }
  });

  if (!isAdmin) return null;

  const setBarHidden = (h: boolean) => {
    setHidden(h);
    try {
      if (h) localStorage.setItem(hideKey, "1");
      else localStorage.removeItem(hideKey);
    } catch {
      /* ignore */
    }
  };

  const save = async (key: "promotions" | "features" | "gamification", value: unknown, message: string) => {
    setSaving(true);
    const { error } = await supabase.from("site_settings").upsert(
      { key, value: value as never, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    setSaving(false);
    if (error) {
      toast.error("Could not save that change", { description: error.message });
      return false;
    }
    invalidateSettingsCache();
    toast.success(message);
    return true;
  };

  const promo = promos as unknown as Record<string, unknown>;
  const isOn = (key: string) => promo?.[key] !== false;
  const togglePromo = (patch: Record<string, boolean>) => save("promotions", { ...promos, ...patch }, "Storefront updated");

  const flashLive = isFlashSaleLive(promos);
  const { min, max } = flashSaleRange(promos);
  const flashExpired = !!promos?.flash_sale_enabled && !flashLive;
  const toggleFlashSale = () => {
    const next = !promos?.flash_sale_enabled || flashExpired;
    const patch: Record<string, unknown> = { flash_sale_enabled: next };
    // Starting a sale also shows it (struck-through price, % badge, flash bars on both pages).
    if (next) Object.assign(patch, SHOW_SALE);
    // Re-enabling after the end time passed would do nothing, so clear the old end time.
    if (next && flashExpired) patch.flash_sale_ends_at = "";
    return save(
      "promotions",
      { ...promos, ...patch },
      next ? `Flash Sale is ON: ${min === max ? `${min}%` : `${min}-${max}%`} off, charged at checkout` : "Flash Sale is OFF: regular prices",
    );
  };

  const toggleGamification = async () => {
    const next = !gamification?.enabled;
    if (next) {
      setSaving(true);
      const { created, error } = await ensurePrizeCodes(gamification.prizes);
      setSaving(false);
      if (error) {
        toast.error("Could not create the Spin & Win prize codes", { description: error });
        return;
      }
      if (created.length) toast.success(`Created prize codes: ${created.join(", ")}`);
    }
    await save("gamification", { ...gamification, enabled: next }, next ? "Spin & Win is on" : "Spin & Win is off");
  };

  const easyFlexOn = features?.flexible_payment_enabled !== false;
  const pageKeys = PAGE_KEYS[page];
  const allPromoKeys = [...pageKeys.map((k) => k.key), ...SHARED_KEYS.map((k) => k.key)];
  const setAllPromos = (on: boolean) => togglePromo(Object.fromEntries(allPromoKeys.map((k) => [k, on])));
  const pageName = page === "retail" ? "Retail" : "Packages";

  if (hidden) {
    return (
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          data-testid={`admin-${page}-show-bar-btn`}
          onClick={() => setBarHidden(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card border border-border hover:border-primary/40 text-[11px] font-semibold text-muted-foreground hover:text-foreground shadow-xs transition-all"
        >
          <Settings size={13} className="text-primary" />
          <span>Show Admin Controls</span>
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid={`admin-${page}-visibility-bar`}
      className="mb-4 sm:mb-6 p-3.5 sm:p-4 rounded-2xl bg-card border-2 border-primary/35 shadow-sm space-y-3"
    >
      <div className="flex items-start sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
            <Settings size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-display font-bold uppercase tracking-wider text-foreground">
                Admin Section Controls · {pageName} page
              </span>
              <Link to="/admin/retail-promotions" className="text-[11px] font-semibold text-primary hover:underline">
                Open Full Promo Settings →
              </Link>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Changes apply immediately for every visitor. Store-wide switches affect the Retail and Packages pages together.
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid={`admin-${page}-hide-bar-btn`}
          onClick={() => setBarHidden(true)}
          title="Hide Admin Controls"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-muted hover:bg-muted/80 text-[11px] font-semibold text-muted-foreground hover:text-foreground shrink-0"
        >
          <X size={13} />
          <span>Hide</span>
        </button>
      </div>

      {/* Flash Sale: the one store-wide price switch */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-2.5 ${flashLive ? "border-red-500/40 bg-red-500/10" : "border-border bg-muted/30"}`}>
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <Zap size={15} className={flashLive ? "text-red-600 fill-red-600" : "text-muted-foreground"} />
          <span className="font-bold text-foreground">Flash Sale</span>
          <span className="text-muted-foreground">
            {flashLive
              ? `ON · ${min === max ? `${min}%` : `${min}-${max}%`} off real prices${promos?.flash_sale_ends_at ? ` · ends ${new Date(promos.flash_sale_ends_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}` : " · until switched off"}`
              : flashExpired
                ? "Ended (end time passed)"
                : "OFF · regular prices, nothing struck through"}
          </span>
        </div>
        <button
          type="button"
          data-testid="admin-toggle-flash-sale"
          disabled={saving}
          onClick={toggleFlashSale}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all disabled:opacity-60 ${
            flashLive ? "bg-card border border-border text-foreground hover:bg-muted" : "bg-red-600 text-white hover:bg-red-500"
          }`}
        >
          {flashLive ? <><EyeOff size={13} /> Turn Flash Sale off</> : <><Zap size={13} /> Start Flash Sale</>}
        </button>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mr-1">This page:</span>
        {pageKeys.map((item) => {
          const active = isOn(item.key);
          return (
            <button key={item.key} type="button" disabled={saving} onClick={() => togglePromo({ [item.key]: !active })} className={chip(active)}>
              {active ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mr-1">Store-wide:</span>
        {SHARED_KEYS.map((item) => {
          const active = isOn(item.key);
          return (
            <button key={item.key} type="button" disabled={saving} onClick={() => togglePromo({ [item.key]: !active })} className={chip(active)}>
              {active ? <Eye size={12} /> : <EyeOff size={12} />}
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          data-testid="admin-toggle-gamification"
          disabled={saving}
          onClick={toggleGamification}
          title="Spin & Win: prize wheel, rewards wallet and cart progress meter (shop pages)"
          className={chip(!!gamification?.enabled)}
        >
          {gamification?.enabled ? <Eye size={12} /> : <EyeOff size={12} />}
          <span>Spin &amp; Win</span>
        </button>
        <button
          type="button"
          data-testid="admin-toggle-easy-flex"
          disabled={saving}
          onClick={() => save("features", { ...features, flexible_payment_enabled: !easyFlexOn }, !easyFlexOn ? "Easy Flex payment enabled" : "Easy Flex payment hidden")}
          className={chip(easyFlexOn)}
        >
          {easyFlexOn ? <Eye size={12} /> : <EyeOff size={12} />}
          <span>Easy Flex</span>
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => setAllPromos(false)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/30 transition-all"
        >
          <EyeOff size={12} />
          <span>Hide All Promos</span>
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => setAllPromos(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 transition-all"
        >
          <Eye size={12} />
          <span>Show All Promos</span>
        </button>
      </div>
    </div>
  );
}
