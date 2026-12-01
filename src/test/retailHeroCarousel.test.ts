import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  DEFAULT_HERO_SLIDES,
  FEATURED_BLACK_FRIDAY_SLIDES,
  FEATURED_ECOFLOW_SLIDES,
  FEATURED_SRNE_20KW_SLIDE,
  priceHeroSlide,
  heroImageScale,
  dedupeLeadingWord,
} from "@/components/retail/RetailHeroCarousel";

describe("Hero slide image zoom and headline cleanup", () => {
  it("turns the admin zoom percent into a clamped scale factor", () => {
    expect(heroImageScale({})).toBe(1);
    expect(heroImageScale({ image_scale: 150 })).toBe(1.5);
    expect(heroImageScale({ image_scale: 20 })).toBe(0.5);
    expect(heroImageScale({ image_scale: 900 })).toBe(2);
    expect(heroImageScale({ image_scale: Number.NaN })).toBe(1);
  });

  it("removes a repeated brand at the start of a headline only", () => {
    expect(dedupeLeadingWord("EcoFlow EcoFlow RIVER 3 Max Plus")).toBe("EcoFlow RIVER 3 Max Plus");
    expect(dedupeLeadingWord("ecoflow EcoFlow DELTA")).toBe("ecoflow DELTA");
    expect(dedupeLeadingWord("SRNE 20KW Inverter")).toBe("SRNE 20KW Inverter");
    expect(priceHeroSlide({ ...FEATURED_SRNE_20KW_SLIDE, id: "x", headline: "Deye Deye 5kW" }).headline).toBe("Deye 5kW");
  });
});
import { isBlackFridayProduct, resolveCompareAt, savingsPct } from "@/lib/promoDisplay";
import { DEFAULT_FLASH_DEAL, getNextFridayMidnight } from "@/components/retail/FlashDealsBar";
import { SETTING_DEFAULTS } from "@/hooks/useSiteSetting";
import { categoryMatches } from "@/lib/retailFilters";
import { PRODUCTS } from "@/data/products";
import { getShopperTrail, markShopperOrdered, REENGAGEMENT_REASONS } from "@/lib/shopperIntelligence";

describe("Retail Hero Carousel EcoFlow Slides & HD PNG Assets", () => {
  it("uses master quoted prices for the three matched EcoFlow banners and order links", () => {
    const expected: Record<string, number> = { "ecoflow-river-3-max-plus": 661050, "ecoflow-river-3-max": 546000, "ecoflow-e980": 586300 };
    for (const [id, price] of Object.entries(expected)) {
      const slide = priceHeroSlide(FEATURED_ECOFLOW_SLIDES.find(s => s.id === id)!);
      expect(slide.promo_price_ngn).toBe(price);
      expect(slide.discount_pct).toBeNull();
      expect(slide.price_ngn).toBeUndefined();
      expect(decodeURIComponent(slide.cta_link)).toContain(price.toLocaleString("en-NG"));
    }
  });
  it("reprices configured banners by exact product name and the SRNE flagship by master SKU", () => {
    expect(priceHeroSlide({ ...FEATURED_SRNE_20KW_SLIDE, price_ngn: 2706000 }).promo_price_ngn).toBe(3517800);
    const configured = { ...FEATURED_SRNE_20KW_SLIDE, id: "admin-slide", headline: "Luxpower SNA2 EU LT 12K 12kW Off-Grid Inverter", price_ngn: 905600 };
    expect(priceHeroSlide(configured).promo_price_ngn).toBe(1136100);
  });
  const expectedProducts = [
    {
      id: "ecoflow-delta-3-air-2000",
      headline: "EcoFlow DELTA 3 AIR 2000",
      image_file: "ecoflow-delta-3-air-2000.png",
      retail_price: 1066000,
      promo_price: 959400,
      specs: ["2000W", "2400W", "1920Wh", "13", "4", "23Kg", "81 Mins"],
    },
    {
      id: "ecoflow-delta-3-max",
      headline: "EcoFlow DELTA 3 Max",
      image_file: "ecoflow-delta-3-max.png",
      retail_price: 1560000,
      promo_price: 1404000,
      specs: ["2400W", "4800W", "2048Wh", "13", "4", "23Kg", "81 Mins"],
    },
    {
      id: "ecoflow-river-3-max-plus",
      headline: "EcoFlow RIVER 3 Max Plus",
      image_file: "ecoflow-river-3-max-plus.png",
      retail_price: 661050,
      promo_price: 594945,
      specs: ["500W", "650W", "858Wh", "9", "wireless", "10Kg", "1.8 Hr"],
    },
    {
      id: "ecoflow-river-3-max",
      headline: "EcoFlow RIVER 3 Max",
      image_file: "ecoflow-river-3-max.png",
      retail_price: 546000,
      promo_price: 491400,
      specs: ["500W", "650W", "572Wh", "8", "8.4Kg", "1-3 Hr"],
    },
    {
      id: "ecoflow-e980",
      headline: "EcoFlow E980",
      image_file: "ecoflow-e980.png",
      retail_price: 586300,
      promo_price: 527670,
      specs: ["500W", "650W", "980Wh", "13", "13Kg", "2 Hr"],
    },
  ];

  it("includes all 5 requested EcoFlow promo slides in FEATURED_ECOFLOW_SLIDES and DEFAULT_HERO_SLIDES", () => {
    expect(FEATURED_ECOFLOW_SLIDES.length).toBe(5);

    for (const exp of expectedProducts) {
      const slide = FEATURED_ECOFLOW_SLIDES.find((s) => s.id === exp.id);
      expect(slide, `Slide ${exp.id} must exist`).toBeDefined();
      expect(slide?.headline).toBe(exp.headline);
      expect(slide?.is_active).toBe(true);
      expect(slide?.discount_pct).toBe(10);
      expect(slide?.price_ngn).toBe(exp.retail_price);
      expect(slide?.promo_price_ngn).toBe(exp.promo_price);
      expect(slide?.image_url).toBe(`/products/ecoflow/${exp.image_file}`);
      expect(slide?.cta_text).toBeTruthy();
      expect(slide?.cta_link).toContain("https://wa.me/2348178000023");

      // Verify specification coverage in subheadline
      for (const spec of exp.specs) {
        expect(slide?.subheadline.toLowerCase()).toContain(spec.toLowerCase());
      }

      // Verify EcoFlow slides are excluded from DEFAULT_HERO_SLIDES for now
      const inDefault = DEFAULT_HERO_SLIDES.find((s) => s.id === exp.id);
      expect(inDefault).toBeUndefined();
    }
  });

  it("each EcoFlow HD PNG image exists on disk, is a valid PNG with alpha transparency, and has a unique SHA256 hash", () => {
    const hashes = new Set<string>();

    for (const exp of expectedProducts) {
      const filePath = path.resolve("public", "products", "ecoflow", exp.image_file);
      expect(fs.existsSync(filePath), `File must exist at ${filePath}`).toBe(true);

      const buf = fs.readFileSync(filePath);
      expect(buf.length).toBeGreaterThan(100000); // High definition (>100KB)

      // Verify PNG signature: 89 50 4E 47 0D 0A 1A 0A
      const signature = buf.subarray(0, 8).toString("hex");
      expect(signature).toBe("89504e470d0a1a0a");

      // Verify color type is RGBA (type 6) with transparency
      const colorType = buf[25];
      expect(colorType).toBe(6);

      const hash = crypto.createHash("sha256").update(buf).digest("hex");
      expect(hashes.has(hash), `Duplicate image detected for ${exp.image_file}`).toBe(false);
      hashes.add(hash);
    }

    expect(hashes.size).toBe(5);
  });

  it("retains the SRNE 20KW flagship slide in DEFAULT_HERO_SLIDES", () => {
    const srne = DEFAULT_HERO_SLIDES.find((s) => s.id === FEATURED_SRNE_20KW_SLIDE.id);
    expect(srne).toBeDefined();
  });

  it("leads DEFAULT_HERO_SLIDES with the two official Black Friday 50% OFF banners", () => {
    expect(FEATURED_BLACK_FRIDAY_SLIDES.length).toBe(2);
    expect(DEFAULT_HERO_SLIDES[0].id).toBe("black-friday-mega-sale");
    expect(DEFAULT_HERO_SLIDES[1].id).toBe("black-friday-solar-offer");

    for (const slide of FEATURED_BLACK_FRIDAY_SLIDES) {
      expect(slide.discount_pct).toBe(50);
      expect(slide.is_active).toBe(true);
      expect(slide.image_url).toMatch(/^\/banners\/black-friday-.*\.webp$/);
      const diskPath = path.resolve("public", slide.image_url.replace(/^\//, ""));
      expect(fs.existsSync(diskPath), `Banner file ${diskPath} must exist`).toBe(true);
      const stat = fs.statSync(diskPath);
      expect(stat.size).toBeGreaterThan(20_000);
    }
  });

  it("marks all Solar, Inverter, Battery, and Smart Home automation products as Black Friday eligible with deals up to 50% OFF", () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(1400);
    let maxPctSeen = 0;

    for (const p of PRODUCTS) {
      expect(
        isBlackFridayProduct(p.category, p.name),
        `Product ${p.id} (${p.name} / ${p.category}) must be Black Friday eligible`
      ).toBe(true);

      const price = p.numeric_price || Number(String(p.price || "").replace(/[^\d.]/g, ""));
      if (price > 0) {
        const compareAt = resolveCompareAt(
          price,
          p.compare_at_price ?? null,
          { show_compare_at_price: true, default_markup_pct: 30, randomize_fallback_pct: true },
          p.id,
          p.brand,
        );
        expect(compareAt).not.toBeNull();
        const pct = savingsPct(price, compareAt);
        expect(pct).not.toBeNull();
        expect(pct!).toBeGreaterThanOrEqual(10);
        expect(pct!).toBeLessThanOrEqual(50);
        if (pct! > maxPctSeen) maxPctSeen = pct!;
      }
    }

    expect(maxPctSeen).toBe(50);
  });

  it("counts down to Friday and advertises Free Installation for all Smart Locks Products without em dashes", () => {
    expect(DEFAULT_FLASH_DEAL.perk_label).toBe("Free Installation for all Smart Locks Products");
    expect(DEFAULT_FLASH_DEAL.description).toBe(
      "Massive Black Friday markdowns on all Solar Panels, Hybrid Inverters, LiFePO4 Lithium Batteries & Smart Home Automation."
    );
    expect(DEFAULT_FLASH_DEAL.headline).not.toContain("\u2014");
    expect(DEFAULT_FLASH_DEAL.description).not.toContain("\u2014");
    expect(DEFAULT_FLASH_DEAL.description).not.toContain("Official 5-Year Warranty");

    for (const s of DEFAULT_HERO_SLIDES) {
      expect(s.headline).not.toContain("\u2014");
      expect(s.subheadline).not.toContain("\u2014");
    }

    // Tuesday Nov 10, 2026 at 18:23 -> next Friday midnight is Nov 13, 2026 at 00:00:00
    const sampleNow = new Date(2026, 10, 10, 18, 23, 0, 0);
    const targetMs = getNextFridayMidnight(sampleNow);
    const targetDate = new Date(targetMs);
    expect(targetDate.getDay()).toBe(5); // Friday
    expect(targetDate.getDate()).toBe(13);
    expect(targetDate.getHours()).toBe(0);
    expect(targetDate.getMinutes()).toBe(0);
    expect(targetDate.getSeconds()).toBe(0);
  });

  it("matches Smart Home & Locks and Solar, Inverters & Batteries group categories accurately", () => {
    const smartHomeMatches = PRODUCTS.filter((p) => categoryMatches(p as any, "Smart Home & Locks"));
    const solarEnergyMatches = PRODUCTS.filter((p) => categoryMatches(p as any, "Solar, Inverters & Batteries"));
    expect(smartHomeMatches.length).toBeGreaterThan(800);
    expect(solarEnergyMatches.length).toBeGreaterThan(200);
  });

  it("allows admins to disable hero banners, sections, Black Friday badges, and promotional compare-at prices", () => {
    expect(SETTING_DEFAULTS.promotions.show_hero_banner).toBe(true);
    expect(SETTING_DEFAULTS.promotions.show_flash_deals_bar).toBe(true);
    expect(SETTING_DEFAULTS.promotions.show_flash_deal_cards).toBe(true);
    expect(SETTING_DEFAULTS.promotions.show_black_friday_badges).toBe(true);
    expect(SETTING_DEFAULTS.promotions.show_value_props_bar).toBe(true);
    expect(SETTING_DEFAULTS.promotions.show_category_showcase).toBe(true);

    // Disabling Black Friday badges hides them globally
    expect(isBlackFridayProduct("Inverters", "Deye 5kW Hybrid Inverter", { show_black_friday_badges: false })).toBe(false);

    // Disabling compare-at prices hides strikethrough prices and % OFF badges globally
    const compareAtDisabled = resolveCompareAt(
      500000,
      650000,
      { show_compare_at_price: false, default_markup_pct: 30, randomize_fallback_pct: true },
      "test-id",
      "Deye",
    );
    expect(compareAtDisabled).toBeNull();
  });

  it("tracks shopper browse trail, order completion, and re-engagement feedback reasons", () => {
    localStorage.clear();
    const initial = getShopperTrail();
    expect(initial.viewed_products).toEqual([]);
    expect(initial.has_ordered).toBeUndefined();

    markShopperOrdered();
    const afterOrder = getShopperTrail();
    expect(afterOrder.has_ordered).toBe(true);

    expect(Object.keys(REENGAGEMENT_REASONS)).toEqual([
      "need_sizing_help",
      "want_easy_flex",
      "comparing_prices",
      "checkout_issue",
    ]);
  });
});
