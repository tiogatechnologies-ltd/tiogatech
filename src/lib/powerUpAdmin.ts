import { supabase } from "@/integrations/supabase/client";
import type { GamePrize } from "@/lib/powerUp";

/**
 * Makes sure every Spin & Win discount prize has its code in the `discounts`
 * table, so a win can always be redeemed at checkout. Admin-only (RLS).
 * Returns the codes it created.
 */
export async function ensurePrizeCodes(prizes: GamePrize[]): Promise<{ created: string[]; error: string | null }> {
  const money = prizes.filter((p) => (p.kind === "percent" || p.kind === "flat") && p.code.trim() && p.value > 0);
  const codes = Array.from(new Set(money.map((p) => p.code.trim().toUpperCase())));
  if (codes.length === 0) return { created: [], error: null };

  const { data, error } = await supabase.from("discounts").select("code").in("code", codes);
  if (error) return { created: [], error: error.message };
  const have = new Set((data ?? []).map((d: { code: string }) => d.code.toUpperCase()));

  const seen = new Set<string>();
  const rows = money
    .filter((p) => {
      const c = p.code.trim().toUpperCase();
      if (have.has(c) || seen.has(c)) return false;
      seen.add(c);
      return true;
    })
    .map((p) => ({
      code: p.code.trim().toUpperCase(),
      description: `Spin & Win reward: ${p.label}`,
      type: p.kind,
      value: p.value,
      min_cart_ngn: p.min_cart_ngn,
      per_customer_cap: 1,
      active: true,
      applies_to: "all",
    }));
  if (rows.length === 0) return { created: [], error: null };

  const { error: insertError } = await supabase.from("discounts").insert(rows as never);
  if (insertError) return { created: [], error: insertError.message };
  return { created: rows.map((r) => r.code), error: null };
}
