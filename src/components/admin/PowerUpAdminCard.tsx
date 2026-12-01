import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Gamepad2, Loader2, Plus, RotateCcw, Save, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { invalidateSettingsCache, useSiteSetting } from "@/hooks/useSiteSetting";
import { resetPowerUpState, updatePowerUpState } from "@/hooks/usePowerUp";
import { ensurePrizeCodes } from "@/lib/powerUpAdmin";
import {
  DEFAULT_GAMIFICATION,
  DEFAULT_PRIZES,
  addBonusSpins,
  formatNaira,
  prizeOdds,
  type GamePrize,
  type GamificationSettings,
  type PrizeKind,
} from "@/lib/powerUp";

/**
 * Admin > Retail Promotions: Power Up Rewards (spin & win) settings.
 * Master switch, spin rules, the prize table with live odds, and a check that
 * every prize code exists in the Discounts table.
 */

const KIND_LABEL: Record<PrizeKind, string> = {
  percent: "% off",
  flat: "₦ off",
  gift: "Gift",
  bonus_spin: "Bonus spin",
};

const inputCls = "w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50";

export default function PowerUpAdminCard() {
  const { settings, loaded } = useSiteSetting("gamification");
  const [draft, setDraft] = useState<GamificationSettings>(DEFAULT_GAMIFICATION);
  const [saving, setSaving] = useState(false);
  const [existingCodes, setExistingCodes] = useState<Set<string> | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => { if (loaded) setDraft(settings); }, [loaded, settings]);

  const odds = useMemo(() => prizeOdds(draft.prizes), [draft.prizes]);
  const neededCodes = useMemo(
    () => Array.from(new Set(draft.prizes.filter((p) => (p.kind === "percent" || p.kind === "flat") && p.code.trim()).map((p) => p.code.trim().toUpperCase()))),
    [draft.prizes],
  );
  const missing = existingCodes ? neededCodes.filter((c) => !existingCodes.has(c)) : [];

  const loadCodes = async () => {
    if (neededCodes.length === 0) { setExistingCodes(new Set()); return; }
    const { data, error } = await supabase.from("discounts").select("code").in("code", neededCodes);
    if (error) { toast.error("Could not check discount codes", { description: error.message }); return; }
    setExistingCodes(new Set((data ?? []).map((d: { code: string }) => d.code.toUpperCase())));
  };
  useEffect(() => { void loadCodes(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [neededCodes.join(",")]);

  const persist = async (next: GamificationSettings, message: string) => {
    setSaving(true);
    const { error } = await supabase.from("site_settings").upsert(
      { key: "gamification", value: next as any, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    setSaving(false);
    if (error) { toast.error("Could not save Spin & Win", { description: error.message }); return false; }
    invalidateSettingsCache();
    toast.success(message);
    return true;
  };

  const validate = (cfg: GamificationSettings): string | null => {
    if (cfg.prizes.length < 2) return "The wheel needs at least 2 prizes.";
    if (cfg.prizes.length > 10) return "Keep the wheel to 10 prizes or fewer so the text fits.";
    if (!cfg.prizes.some((p) => p.weight > 0)) return "At least one prize needs a chance above 0.";
    for (const p of cfg.prizes) {
      if (!p.label.trim()) return "Every prize needs a label.";
      if ((p.kind === "percent" || p.kind === "flat") && (!p.code.trim() || !(p.value > 0))) return `"${p.label}" needs a value and a discount code.`;
      if (p.kind === "percent" && p.value > 50) return `"${p.label}" is over 50% off. Check the value.`;
    }
    return null;
  };

  const save = async () => {
    const err = validate(draft);
    if (err) { toast.error(err); return; }
    if (!(await persist(draft, "Spin & Win settings saved"))) return;
    if (draft.enabled) {
      const { created, error } = await ensurePrizeCodes(draft.prizes);
      if (error) toast.error("Saved, but could not create the new prize codes", { description: error });
      else if (created.length) toast.success(`Created prize codes: ${created.join(", ")}`);
      void loadCodes();
    }
  };

  const toggle = async (enabled: boolean) => {
    if (enabled) {
      // Wins must always be redeemable, so create any missing prize codes first.
      const { created, error } = await ensurePrizeCodes(settings.prizes);
      if (error) { toast.error("Could not create the prize codes", { description: error }); return; }
      if (created.length) { toast.success(`Created prize codes: ${created.join(", ")}`); void loadCodes(); }
    }
    const next = { ...settings, enabled };
    if (await persist(next, enabled ? "Spin & Win is on" : "Spin & Win is off")) setDraft((d) => ({ ...d, enabled }));
  };

  const setPrize = (i: number, patch: Partial<GamePrize>) =>
    setDraft((d) => ({ ...d, prizes: d.prizes.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

  const addPrize = () =>
    setDraft((d) => ({
      ...d,
      prizes: [...d.prizes, { id: `p${Date.now().toString(36)}`, label: "New prize", wheel_text: "NEW\nPRIZE", kind: "flat", value: 2000, min_cart_ngn: 50_000, max_off_ngn: 0, code: "", weight: 5 }],
    }));

  const createMissing = async () => {
    setCreating(true);
    const { created, error } = await ensurePrizeCodes(draft.prizes);
    setCreating(false);
    if (error) { toast.error("Could not create the codes", { description: error }); return; }
    toast.success(`Created ${created.length} discount code${created.length === 1 ? "" : "s"}`);
    void loadCodes();
  };

  const resetMine = () => {
    resetPowerUpState();
    updatePowerUpState((s) => addBonusSpins(s, 5));
    toast.success("Your game on this browser was reset", { description: `You have fresh spins (up to ${draft.max_spins_per_day} a day). Open the Retail page to play.` });
  };

  const num = (v: string) => Math.max(0, Number(v) || 0);

  return (
    <section data-testid="admin-power-up-card" className="rounded-2xl border-2 border-[#E8B53A]/50 bg-card p-5 sm:p-6 space-y-5 shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#0B1B33] text-[#FFD23F]"><Gamepad2 size={20} /></span>
          <div>
            <h2 className="font-display text-lg font-bold leading-tight text-foreground">Spin &amp; Win</h2>
            <p className="text-xs text-muted-foreground">Prize wheel, rewards wallet and cart charge meter on shop pages only.</p>
          </div>
        </div>
        <label className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
          <span className="text-sm font-semibold">{settings.enabled ? "On" : "Off"}</span>
          <Switch checked={settings.enabled} disabled={saving || !loaded} onCheckedChange={toggle} aria-label="Turn Spin & Win on or off" />
        </label>
      </div>

      {missing.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="text-foreground">
            <strong>{missing.length} prize code{missing.length === 1 ? " is" : "s are"} missing</strong> from Discounts ({missing.join(", ")}), so those wins can't be redeemed yet. Save your prize changes first, then create them.
          </p>
          <button type="button" onClick={createMissing} disabled={creating} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-60">
            {creating ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Create missing codes
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          ["daily_free_spins", "Free spins a day"],
          ["max_spins_per_day", "Max spins a day"],
          ["whatsapp_bonus_spins", "Spins for WhatsApp sign-up"],
          ["cart_bonus_spins", "Spins for first add-to-cart"],
          ["reward_valid_hours", "Rewards last (hours)"],
          ["auto_open_delay_s", "Auto-open after (sec, 0 = never)"],
        ] as [keyof GamificationSettings, string][]).map(([key, label]) => (
          <label key={key} className="space-y-1 text-[11px] font-semibold text-muted-foreground">
            <span>{label}</span>
            <input type="number" min={0} className={inputCls} value={Number(draft[key])} onChange={(e) => setDraft((d) => ({ ...d, [key]: num(e.target.value) }))} />
          </label>
        ))}
        <label className="col-span-2 space-y-1 text-[11px] font-semibold text-muted-foreground">
          <span>Wheel headline</span>
          <input className={inputCls} value={draft.headline} onChange={(e) => setDraft((d) => ({ ...d, headline: e.target.value }))} />
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-2 py-2">Label / wheel text</th>
              <th className="px-2 py-2">Type</th>
              <th className="px-2 py-2">Value</th>
              <th className="px-2 py-2">Min cart ₦</th>
              <th className="px-2 py-2">Max off ₦</th>
              <th className="px-2 py-2">Code / gift</th>
              <th className="px-2 py-2">Chance</th>
              <th className="px-2 py-2">Odds</th>
              <th className="px-2 py-2"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {draft.prizes.map((p, i) => {
              const money = p.kind === "percent" || p.kind === "flat";
              const exists = !money || !existingCodes || existingCodes.has(p.code.trim().toUpperCase());
              return (
                <tr key={p.id} className="border-t border-border align-top">
                  <td className="space-y-1 px-2 py-2">
                    <input className={inputCls} value={p.label} onChange={(e) => setPrize(i, { label: e.target.value })} aria-label="Prize label" />
                    <input className={inputCls} value={p.wheel_text.replace("\n", " / ")} onChange={(e) => setPrize(i, { wheel_text: e.target.value.split("/").map((s) => s.trim()).slice(0, 2).join("\n") })} aria-label="Wheel text, use / for a second line" placeholder="5% / OFF" />
                    <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <input type="checkbox" checked={!!p.jackpot} onChange={(e) => setPrize(i, { jackpot: e.target.checked })} /> Jackpot styling
                    </label>
                  </td>
                  <td className="px-2 py-2">
                    <select className={inputCls} value={p.kind} onChange={(e) => setPrize(i, { kind: e.target.value as PrizeKind })} aria-label="Prize type">
                      {(Object.keys(KIND_LABEL) as PrizeKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                    </select>
                  </td>
                  <td className="px-2 py-2"><input type="number" min={0} disabled={!money} className={inputCls} value={p.value} onChange={(e) => setPrize(i, { value: num(e.target.value) })} aria-label="Value" /></td>
                  <td className="px-2 py-2"><input type="number" min={0} disabled={p.kind === "bonus_spin"} className={inputCls} value={p.min_cart_ngn} onChange={(e) => setPrize(i, { min_cart_ngn: num(e.target.value) })} aria-label="Minimum cart" /></td>
                  <td className="px-2 py-2"><input type="number" min={0} disabled={p.kind !== "percent"} className={inputCls} value={p.max_off_ngn} onChange={(e) => setPrize(i, { max_off_ngn: num(e.target.value) })} aria-label="Maximum discount" /></td>
                  <td className="px-2 py-2">
                    {p.kind === "gift" ? (
                      <input className={inputCls} value={p.gift_description || ""} onChange={(e) => setPrize(i, { gift_description: e.target.value })} placeholder="What the customer gets" aria-label="Gift description" />
                    ) : (
                      <>
                        <input className={`${inputCls} font-mono uppercase`} disabled={!money} value={p.code} onChange={(e) => setPrize(i, { code: e.target.value.toUpperCase() })} aria-label="Discount code" />
                        {money && !exists && <span className="mt-0.5 block text-[10px] font-semibold text-amber-600">Not in Discounts yet</span>}
                      </>
                    )}
                  </td>
                  <td className="px-2 py-2"><input type="number" min={0} className={inputCls} value={p.weight} onChange={(e) => setPrize(i, { weight: num(e.target.value) })} aria-label="Relative chance" /></td>
                  <td className="px-2 py-2 pt-3.5 font-semibold tabular-nums">{odds[p.id] ? `${odds[p.id].toFixed(odds[p.id] < 1 ? 1 : 0)}%` : "Off"}</td>
                  <td className="px-2 py-2">
                    <button type="button" onClick={() => setDraft((d) => ({ ...d, prizes: d.prizes.filter((_, j) => j !== i) }))} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive" aria-label={`Remove ${p.label}`}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Percent prizes are capped at "Max off" at checkout, and prize codes only work for visitors who won them.
        Example: 5% on a {formatNaira(400_000)} cart = {formatNaira(20_000)} off.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save Spin &amp; Win
        </button>
        <button type="button" onClick={addPrize} disabled={draft.prizes.length >= 10} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">
          <Plus size={14} /> Add prize
        </button>
        <button type="button" onClick={() => setDraft((d) => ({ ...d, prizes: DEFAULT_PRIZES }))} className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted">
          <RotateCcw size={14} /> Default prizes
        </button>
        <button type="button" onClick={resetMine} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8B53A]/60 px-3 py-2 text-sm font-semibold hover:bg-[#FFD23F]/10">
          <Zap size={14} /> Reset my game (test)
        </button>
        <Link to="/retail" className="ml-auto text-xs font-semibold text-primary hover:underline">Open Retail Store →</Link>
      </div>
    </section>
  );
}
