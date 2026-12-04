import { useEffect, useState } from "react";
import { Loader2, Save, Zap } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { SHOW_SALE } from "@/components/admin/StorefrontAdminBar";
import { FLASH_SALE_CEILING_PCT, FLASH_SALE_FLOOR_PCT, flashSaleRange, isFlashSaleLive } from "@/lib/promoDisplay";

/**
 * Admin > Retail Promotions: Flash Sale settings.
 * Flash sales are REAL discounts (5%-10% off the regular price) that customers
 * are charged at checkout, on the Retail and Packages pages. Outside a flash
 * sale nothing is struck through anywhere.
 */

export interface FlashSaleFields {
  [key: string]: unknown;
  flash_sale_enabled?: boolean;
  flash_sale_ends_at?: string | null;
  flash_sale_min_pct?: number;
  flash_sale_max_pct?: number;
  flash_sale_scope?: "all" | "selected";
  show_compare_at_price: boolean;
}

const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : "");
const ngn = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

export default function FlashSaleSettingsPanel({
  settings,
  saving,
  onApply,
}: {
  settings: FlashSaleFields;
  saving: boolean;
  onApply: (patch: Partial<FlashSaleFields>) => void | Promise<void>;
}) {
  const range = flashSaleRange(settings);
  const [minPct, setMinPct] = useState(range.min);
  const [maxPct, setMaxPct] = useState(range.max);
  const [endsAt, setEndsAt] = useState(toLocalInput(settings.flash_sale_ends_at));
  const [scope, setScope] = useState<"all" | "selected">(settings.flash_sale_scope === "selected" ? "selected" : "all");

  useEffect(() => {
    const r = flashSaleRange(settings);
    setMinPct(r.min);
    setMaxPct(r.max);
    setEndsAt(toLocalInput(settings.flash_sale_ends_at));
    setScope(settings.flash_sale_scope === "selected" ? "selected" : "all");
  }, [settings.flash_sale_min_pct, settings.flash_sale_max_pct, settings.flash_sale_ends_at, settings.flash_sale_scope]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = isFlashSaleLive(settings);
  const expired = !!settings.flash_sale_enabled && !live;
  const draft = flashSaleRange({ flash_sale_min_pct: minPct, flash_sale_max_pct: maxPct });
  const endsInPast = !!endsAt && new Date(endsAt).getTime() <= Date.now();
  const setEndsIn = (hours: number) => setEndsAt(toLocalInput(new Date(Date.now() + hours * 3_600_000).toISOString()));

  const apply = (extra: Partial<FlashSaleFields> = {}) =>
    onApply({
      flash_sale_min_pct: draft.min,
      flash_sale_max_pct: draft.max,
      flash_sale_ends_at: fromLocalInput(endsAt),
      flash_sale_scope: scope,
      ...extra,
    });

  const numCls = "w-20 rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";

  return (
    <section data-testid="admin-flash-sale-panel" className={`rounded-2xl border-2 p-5 sm:p-6 space-y-5 shadow-sm bg-card ${live ? "border-red-500/50" : "border-border"}`}>
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${live ? "bg-red-600 text-white" : "bg-muted text-muted-foreground"}`}>
            <Zap size={20} className={live ? "fill-current" : ""} />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold leading-tight text-foreground">Flash Sale</h2>
            <p className="text-xs text-muted-foreground">
              Real {FLASH_SALE_FLOOR_PCT}%-{FLASH_SALE_CEILING_PCT}% off regular prices on the Retail and Packages pages, charged at checkout.
            </p>
          </div>
        </div>
        <label className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
          <span className="text-sm font-semibold">{live ? "Running" : expired ? "Ended" : "Off"}</span>
          <Switch
            checked={live}
            disabled={saving || (!live && endsInPast)}
            onCheckedChange={(on) => apply(on ? { flash_sale_enabled: true, ...SHOW_SALE } : { flash_sale_enabled: false })}
            aria-label="Turn the flash sale on or off"
          />
        </label>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-2">
          <p className="text-xs font-bold text-foreground">Discount range</p>
          <div className="flex items-center gap-2 text-sm">
            <input type="number" min={FLASH_SALE_FLOOR_PCT} max={FLASH_SALE_CEILING_PCT} value={minPct} onChange={(e) => setMinPct(Number(e.target.value))} className={numCls} aria-label="Smallest discount %" />
            <span className="text-muted-foreground">to</span>
            <input type="number" min={FLASH_SALE_FLOOR_PCT} max={FLASH_SALE_CEILING_PCT} value={maxPct} onChange={(e) => setMaxPct(Number(e.target.value))} className={numCls} aria-label="Largest discount %" />
            <span className="text-muted-foreground">% off</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Always kept within {FLASH_SALE_FLOOR_PCT}%-{FLASH_SALE_CEILING_PCT}%. Each item gets its own fixed % in this range, or the % you set for it in Product-Specific Overrides below.
          </p>
          <p className="text-[11px] font-semibold text-foreground">
            Example: a {ngn(1_000_000)} item sells for {ngn(1_000_000 * (1 - draft.max / 100))}
            {draft.min !== draft.max ? ` to ${ngn(1_000_000 * (1 - draft.min / 100))}` : ""}.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-foreground">Ends</p>
          <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground" aria-label="Flash sale end time" />
          <div className="flex flex-wrap gap-1.5">
            {[["24 hours", 24], ["3 days", 72], ["7 days", 168]].map(([label, h]) => (
              <button key={label} type="button" onClick={() => setEndsIn(h as number)} className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted">
                {label}
              </button>
            ))}
            <button type="button" onClick={() => setEndsAt("")} className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted">
              No end time
            </button>
          </div>
          <p className={`text-[11px] ${endsInPast ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
            {endsInPast
              ? "That time has already passed. Pick a future time or clear it."
              : endsAt
                ? "Shoppers see a countdown. Prices return to normal automatically at this time."
                : "No countdown is shown; the sale runs until you switch it off."}
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-foreground">What is on sale</p>
          {([
            ["all", "Whole store", "Every priced product and package (except items you exclude below)."],
            ["selected", "Selected items only", "Only items with a Flash % set in Product-Specific Overrides below."],
          ] as const).map(([value, title, desc]) => (
            <label key={value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs ${scope === value ? "border-primary bg-primary/5" : "border-border"}`}>
              <input type="radio" name="flash-scope" checked={scope === value} onChange={() => setScope(value)} className="mt-0.5 accent-primary" />
              <span>
                <span className="block font-semibold text-foreground">{title}</span>
                <span className="text-muted-foreground">{desc}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <button
          type="button"
          onClick={() => apply()}
          disabled={saving || endsInPast}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save flash sale settings
        </button>
        <p className="text-[11px] text-muted-foreground">
          The struck-through price shown to shoppers is always the real regular price. "% OFF Prices" controls whether the struck-through price and % badge are shown.
        </p>
      </div>
    </section>
  );
}
