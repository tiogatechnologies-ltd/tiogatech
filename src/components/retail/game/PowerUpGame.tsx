import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Zap } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/contexts/CartContext";
import { useCartPricing } from "@/hooks/useCartPricing";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { usePowerUpState } from "@/hooks/usePowerUp";
import { isShopRoute } from "@/lib/shopRoutes";
import { zonedDateString } from "@/lib/analyticsRange";
import { addBonusSpins, isRewardActive, spinsAvailable } from "@/lib/powerUp";
import PowerUpModal from "./PowerUpModal";
import { RewardCountdown } from "./PowerUpParts";

/** Opens the Power Wheel from anywhere (e.g. the cart drawer). */
export const OPEN_POWER_UP_EVENT = "tioga:open-power-up";
export const openPowerUp = () => window.dispatchEvent(new CustomEvent(OPEN_POWER_UP_EVENT));

/**
 * Power Up Rewards orchestrator: floating launcher, the wheel modal, the daily
 * auto-open and the add-to-cart bonus spin. Renders only on shop routes and
 * only while Admin has the game switched on (`gamification.enabled`).
 */
/**
 * Localhost preview: `?powerup=on` turns the game on for this tab without
 * touching the live setting (`?powerup=off` clears it). Ignored in production builds.
 */
function useDevPreview(search: string): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    const flag = new URLSearchParams(search).get("powerup");
    if (flag === "on") sessionStorage.setItem("tioga_powerup_preview", "1");
    if (flag === "off") sessionStorage.removeItem("tioga_powerup_preview");
    return sessionStorage.getItem("tioga_powerup_preview") === "1";
  } catch {
    return false;
  }
}

export default function PowerUpGame() {
  const { pathname, search } = useLocation();
  const onShop = isShopRoute(pathname);
  const preview = useDevPreview(search);
  const { settings: liveCfg, loaded } = useSiteSetting("gamification");
  const cfg = useMemo(() => (preview ? { ...liveCfg, enabled: true } : liveCfg), [preview, liveCfg]);
  const { settings: shipping } = useSiteSetting("shipping");
  const [state, update] = usePowerUpState();
  const { items } = useCart();
  const [open, setOpen] = useState(false);

  const live = loaded && cfg.enabled && onShop && cfg.prizes.length >= 2;
  const available = spinsAvailable(state, cfg);
  const { subtotal } = useCartPricing(); // flash-sale aware, same figure as checkout
  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const soonest = useMemo(
    () => state.rewards.filter((r) => isRewardActive(r)).sort((a, b) => a.expires_at.localeCompare(b.expires_at))[0] ?? null,
    [state.rewards],
  );

  // Open on request from other components.
  useEffect(() => {
    const onOpen = () => { if (cfg.enabled) setOpen(true); };
    window.addEventListener(OPEN_POWER_UP_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_POWER_UP_EVENT, onOpen);
  }, [cfg.enabled]);

  // Close the modal if the visitor leaves the shop.
  useEffect(() => { if (!onShop) setOpen(false); }, [onShop]);

  // Open by itself once a day, a few seconds into the first shop visit.
  useEffect(() => {
    if (!live || state.hidden || cfg.auto_open_delay_s <= 0 || available <= 0) return;
    const today = zonedDateString(new Date());
    if (state.auto_opened_day === today) return;
    const t = window.setTimeout(() => {
      update((s) => ({ ...s, auto_opened_day: zonedDateString(new Date()) }));
      setOpen(true);
    }, cfg.auto_open_delay_s * 1000);
    return () => window.clearTimeout(t);
  }, [live, state.hidden, state.auto_opened_day, cfg.auto_open_delay_s, available, update]);

  // First add-to-cart of the day earns bonus spins.
  const prevCount = useRef(count);
  useEffect(() => {
    const before = prevCount.current;
    prevCount.current = count;
    if (!live || count <= before || cfg.cart_bonus_spins <= 0) return;
    const today = zonedDateString(new Date());
    if (state.cart_bonus_day === today || state.spins_today >= cfg.max_spins_per_day) return;
    update((s) => ({ ...addBonusSpins(s, cfg.cart_bonus_spins), cart_bonus_day: today }));
    toast.success(`+${cfg.cart_bonus_spins} free spin unlocked`, {
      description: "Thanks for adding to your cart. Spin for a discount on this order.",
      action: { label: "Spin now", onClick: () => setOpen(true) },
      duration: 7000,
    });
  }, [count, live, cfg.cart_bonus_spins, cfg.max_spins_per_day, state.cart_bonus_day, state.spins_today, update]);

  if (!loaded || !cfg.enabled) return null;

  return (
    <>
      <AnimatePresence>
        {live && !state.hidden && !open && (
          <motion.button
            key="power-up-launcher"
            type="button"
            data-testid="power-up-launcher"
            onClick={() => setOpen(true)}
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            whileTap={{ scale: 0.95 }}
            style={{ bottom: "calc(5.25rem + var(--bottom-bar-h, 0px))" }}
            className="group fixed left-3.5 z-30 flex items-center gap-2 sm:left-5"
            aria-label={available > 0 ? `Spin & Win, ${available} spin${available === 1 ? "" : "s"} left` : "Open Spin & Win rewards"}
          >
            <span className="relative grid h-14 w-14 place-items-center">
              {available > 0 && <span aria-hidden className="absolute inset-0 rounded-full bg-[#FFC92E]/50 motion-safe:animate-ping" />}
              <span aria-hidden className="absolute inset-0 rounded-full bg-[conic-gradient(#FFF6E0_0_45deg,#0B8A4F_45deg_90deg,#FFC92E_90deg_135deg,#12305A_135deg_180deg,#FFF6E0_180deg_225deg,#FF8A00_225deg_270deg,#FFC92E_270deg_315deg,#12305A_315deg_360deg)] ring-[3px] ring-[#E8B53A] shadow-[0_8px_24px_rgba(0,0,0,0.35)] motion-safe:animate-[spin_9s_linear_infinite]" />
              <span className="relative grid h-7 w-7 place-items-center rounded-full bg-[#0B1B33] ring-2 ring-[#FFD23F]">
                <Zap size={14} className="fill-[#FFD23F] text-[#FFD23F]" />
              </span>
              {available > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-md bg-[#FF5A1F] px-1 text-[11px] font-bold text-white shadow">
                  {available}
                </span>
              )}
            </span>
            <span className="hidden rounded-lg bg-[#0B1B33]/95 px-2.5 py-1.5 text-left text-white shadow-lg ring-1 ring-[#FFD23F]/30 sm:block">
              <span className="block font-display text-xs font-bold leading-tight">
                {available > 0 ? "Spin & win" : soonest ? soonest.label : "Spin & Win"}
              </span>
              <span className="block text-[11px] leading-tight text-white/70">
                {available > 0 ? `${available} free spin${available === 1 ? "" : "s"}` : soonest ? (
                  <>Ends in <RewardCountdown expiresAt={soonest.expires_at} className="text-[#FFD23F]" /></>
                ) : "Earn more spins"}
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {onShop && (
        <PowerUpModal
          open={open}
          onOpenChange={setOpen}
          cfg={cfg}
          state={state}
          update={update}
          subtotal={subtotal}
          freeDeliveryThreshold={Number(shipping.free_shipping_threshold_ngn) || 0}
        />
      )}
    </>
  );
}
