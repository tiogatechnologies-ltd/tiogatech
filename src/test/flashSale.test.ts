import { describe, expect, it } from "vitest";
import {
  flashSalePct,
  flashSalePrice,
  flashSaleRange,
  isFlashSaleLive,
  promoPricing,
  resolveCompareAt,
  type CompareAtOptions,
} from "@/lib/promoDisplay";
import { priceCartLines } from "@/hooks/useCartPricing";
import { checkOrderPrice, flashSaleAllowancePct } from "../../supabase/functions/_shared/pricing";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const base: CompareAtOptions = { show_compare_at_price: true };
const live: CompareAtOptions = { ...base, flash_sale_enabled: true, flash_sale_min_pct: 5, flash_sale_max_pct: 10, flash_sale_scope: "all" };

describe("honest pricing: no flash sale, no slashed price", () => {
  it("never invents a 'was' price, whatever the old inflation settings say", () => {
    const legacy = { ...base, randomize_fallback_pct: true, default_markup_pct: 30, brand_overrides: { SRNE: { discount_pct: 20 } } };
    expect(resolveCompareAt(500_000, 650_000, legacy, "any-id", "SRNE")).toBeNull();
    expect(promoPricing(500_000, legacy, "any-id")).toMatchObject({ now: 500_000, was: null, pct: null, onSale: false });
    expect(flashSalePrice(500_000, legacy, "any-id")).toBe(500_000);
  });
});

describe("flash sale", () => {
  it("is live only while switched on and before its end time", () => {
    expect(isFlashSaleLive(live, NOW)).toBe(true);
    expect(isFlashSaleLive({ ...live, flash_sale_enabled: false }, NOW)).toBe(false);
    expect(isFlashSaleLive({ ...live, flash_sale_ends_at: "2026-12-04T11:59:00Z" }, NOW)).toBe(false);
    expect(isFlashSaleLive({ ...live, flash_sale_ends_at: "2026-12-05T00:00:00Z" }, NOW)).toBe(true);
  });

  it("keeps every discount between 5% and 10%, even if the range is set wrongly", () => {
    expect(flashSaleRange({ flash_sale_min_pct: 2, flash_sale_max_pct: 40 })).toEqual({ min: 5, max: 10 });
    expect(flashSaleRange({ flash_sale_min_pct: 9, flash_sale_max_pct: 6 })).toEqual({ min: 6, max: 9 });
    for (let i = 0; i < 300; i++) {
      const pct = flashSalePct(live, `product-${i}`, NOW)!;
      expect(pct).toBeGreaterThanOrEqual(5);
      expect(pct).toBeLessThanOrEqual(10);
      const price = flashSalePrice(1_000_000, live, `product-${i}`, NOW);
      expect(price).toBeLessThanOrEqual(950_000);
      expect(price).toBeGreaterThanOrEqual(900_000);
    }
  });

  it("gives each item a stable %, honours admin per-item % (clamped) and exclusions", () => {
    expect(flashSalePct(live, "abc", NOW)).toBe(flashSalePct(live, "abc", NOW));
    const opts = { ...live, product_overrides: { a: { discount_pct: 7 }, b: { discount_pct: 25 }, c: { exclude: true } } };
    expect(flashSalePct(opts, "a", NOW)).toBe(7);
    expect(flashSalePct(opts, "b", NOW)).toBe(10);
    expect(flashSalePct(opts, "c", NOW)).toBeNull();
  });

  it("can be limited to selected products", () => {
    const opts = { ...live, flash_sale_scope: "selected" as const, flash_deal_product_ids: ["in-sale"] };
    expect(flashSalePct(opts, "in-sale", NOW)).not.toBeNull();
    expect(flashSalePct(opts, "not-in-sale", NOW)).toBeNull();
  });

  it("strikes through the REAL price and shows the genuine saving", () => {
    const opts = { ...live, product_overrides: { x: { discount_pct: 8 } } };
    const p = promoPricing(250_000, opts, "x");
    expect(p).toMatchObject({ now: 230_000, was: 250_000, pct: 8, saved: 20_000, onSale: true });
    // "% OFF Prices" off: still charged the sale price, just no strike-through
    expect(promoPricing(250_000, { ...opts, show_compare_at_price: false }, "x")).toMatchObject({ now: 230_000, was: null, onSale: true });
  });
});

describe("cart pricing", () => {
  const item = (refId: string, numericPrice: number | null, quantity = 1) => ({
    id: `product:${refId}`, refId, type: "product" as const, name: refId, price: null, numericPrice, quantity,
  });

  it("charges the sale price while live and the real price once it ends", () => {
    const opts = { ...live, product_overrides: { a: { discount_pct: 10 } }, flash_sale_ends_at: "2026-12-05T00:00:00Z" };
    const during = priceCartLines([item("a", 100_000, 2), item("quote", null)], opts, NOW);
    expect(during.subtotal).toBe(180_000);
    expect(during.baseSubtotal).toBe(200_000);
    expect(during.flashSavings).toBe(20_000);
    expect(during.lines[0]).toMatchObject({ unitPrice: 90_000, basePrice: 100_000, onSale: true, salePct: 10 });

    const after = priceCartLines([item("a", 100_000, 2)], opts, Date.parse("2026-12-05T00:00:01Z"));
    expect(after.subtotal).toBe(200_000);
    expect(after.flashSavings).toBe(0);
  });
});

describe("server price check during a flash sale", () => {
  const prices = { "deye 5kw hybrid inverter": 1_000_000 };
  const summary = "1. Deye 5kW Hybrid Inverter (₦900,000)";

  it("allows up to the sale's max % only while it is live (plus 30 min grace)", () => {
    expect(flashSaleAllowancePct(null)).toBe(0);
    expect(flashSaleAllowancePct({ flash_sale_enabled: true }, NOW)).toBe(10);
    expect(flashSaleAllowancePct({ flash_sale_enabled: true, flash_sale_max_pct: 50 }, NOW)).toBe(10);
    expect(flashSaleAllowancePct({ flash_sale_enabled: true, flash_sale_max_pct: 7 }, NOW)).toBe(7);
    expect(flashSaleAllowancePct({ flash_sale_enabled: true, flash_sale_ends_at: "2026-12-04T11:45:00Z" }, NOW)).toBe(10);
    expect(flashSaleAllowancePct({ flash_sale_enabled: true, flash_sale_ends_at: "2026-12-04T11:00:00Z" }, NOW)).toBe(0);
  });

  it("accepts a 10% flash price, but not more, and refuses it with no sale", () => {
    expect(checkOrderPrice({ summary, total: 900_000, prices, flashMaxPct: 10 }).status).toBe("ok");
    expect(checkOrderPrice({ summary, total: 850_000, prices, flashMaxPct: 10 }).status).toBe("underpaid");
    expect(checkOrderPrice({ summary, total: 900_000, prices }).status).toBe("underpaid");
  });
});
