import { useEffect, useMemo, useState } from "react";
import { useCart, type CartItem } from "@/contexts/CartContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { flashSalePrice, isFlashSaleLive, savingsPct } from "@/lib/promoDisplay";
import { formatRetailPrice } from "@/lib/retailPricing";

/**
 * Prices the cart as of right now. Cart items always store the item's REAL
 * price (`numericPrice`); the flash sale discount is applied here, so the
 * cart drawer, checkout and the order all agree with the product pages, and a
 * sale that ends while items sit in the cart reverts to the real price.
 */

export interface PricedCartLine extends CartItem {
  /** Real price per unit (what the item normally sells for). */
  basePrice: number | null;
  /** What the customer pays per unit right now. */
  unitPrice: number | null;
  /** "₦1,234" label for unitPrice (falls back to the stored label). */
  unitLabel: string | null;
  lineTotal: number;
  onSale: boolean;
  salePct: number | null;
}

export function priceCartLines(items: CartItem[], promos: Parameters<typeof flashSalePrice>[1], now: number = Date.now()) {
  const lines: PricedCartLine[] = items.map((i) => {
    const base = typeof i.numericPrice === "number" && i.numericPrice > 0 ? i.numericPrice : null;
    const unit = base === null ? null : flashSalePrice(base, promos, i.refId, now);
    const onSale = base !== null && unit !== null && unit < base;
    return {
      ...i,
      basePrice: base,
      unitPrice: unit,
      unitLabel: unit !== null ? formatRetailPrice(unit) : i.price,
      lineTotal: (unit ?? 0) * i.quantity,
      onSale,
      salePct: onSale ? savingsPct(unit, base) : null,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const baseSubtotal = lines.reduce((s, l) => s + (l.basePrice ?? 0) * l.quantity, 0);
  return { lines, subtotal, baseSubtotal, flashSavings: Math.max(0, baseSubtotal - subtotal) };
}

export function useCartPricing() {
  const { items } = useCart();
  const { settings: promos } = useSiteSetting("promotions");
  const live = isFlashSaleLive(promos);

  // Re-price once a minute during a sale, so the cart reverts as soon as it ends.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, [live]);

  return useMemo(() => priceCartLines(items, promos), [items, promos, tick]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * For product lists that show a single price: returns the price a shopper pays
 * right now (flash sale applied) for a real price and item id.
 */
export function useFlashPrice() {
  const { settings: promos } = useSiteSetting("promotions");
  return useMemo(
    () => <T extends number | null | undefined>(price: T, id: string | null | undefined): T => flashSalePrice(price, promos, id),
    [promos],
  );
}
