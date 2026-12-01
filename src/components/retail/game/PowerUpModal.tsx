import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { Gift, Loader2, MessageCircle, RotateCw, ShoppingBag, Sparkles, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toNigerianE164 } from "@/lib/customerWhatsapp";
import { attributionForLead } from "@/lib/attribution";
import { trackConversion } from "@/lib/tracking";
import { startOfZonedDay, zonedDateString } from "@/lib/analyticsRange";
import {
  addBonusSpins,
  applyPrize,
  consumeSpin,
  formatNaira,
  isRewardActive,
  pickPrizeIndex,
  prizeOdds,
  rewardTerms,
  secureRandom,
  spinsAvailable,
  wheelTargetRotation,
  type GamePrize,
  type GameState,
  type GamificationSettings,
  type WonReward,
} from "@/lib/powerUp";
import PowerWheel from "./PowerWheel";
import { ChargeMeter, ConfettiBurst, RewardCountdown, RewardRow } from "./PowerUpParts";

type View = "wheel" | "rewards" | "rules";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  cfg: GamificationSettings;
  state: GameState;
  update: (fn: (s: GameState) => GameState) => void;
  subtotal: number;
  freeDeliveryThreshold: number;
}

export default function PowerUpModal({ open, onOpenChange, cfg, state, update, subtotal, freeDeliveryThreshold }: Props) {
  const reduce = useReducedMotion();
  const prizes = cfg.prizes;
  const rotation = useMotionValue(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [result, setResult] = useState<{ prize: GamePrize; reward: WonReward | null } | null>(null);
  const [burst, setBurst] = useState(0);
  const [view, setView] = useState<View>("wheel");

  // The prize is saved the moment the wheel starts; keep it out of sight until it stops.
  const [pendingRewardId, setPendingRewardId] = useState<string | null>(null);
  const available = spinsAvailable(state, cfg);
  const activeRewards = useMemo(
    () => state.rewards.filter((r) => isRewardActive(r) && r.id !== pendingRewardId),
    [state.rewards, pendingRewardId],
  );
  const odds = useMemo(() => prizeOdds(prizes), [prizes]);
  const today = zonedDateString(new Date());
  const topPrize = useMemo(
    () => prizes.filter((p) => p.weight > 0 && p.kind === "percent").reduce((m, p) => Math.max(m, p.value), 0),
    [prizes],
  );

  useEffect(() => {
    if (open) {
      setView("wheel");
      setResult(null);
      setWinner(null);
    }
  }, [open]);

  const spin = async () => {
    if (spinning || available <= 0 || prizes.length < 2) return;
    const idx = pickPrizeIndex(prizes, secureRandom());
    if (idx < 0) return;
    const prize = prizes[idx];

    // Save the spin and its prize before the animation, so closing the tab
    // mid-spin can neither lose the prize nor give a free re-spin.
    const box: { won: WonReward | null } = { won: null };
    update((s) => {
      const r = applyPrize(consumeSpin(s, cfg), prize, cfg);
      box.won = r.reward;
      return r.state;
    });
    setPendingRewardId(box.won?.id ?? null);

    setResult(null);
    setWinner(null);
    setSpinning(true);
    const target = wheelTargetRotation(rotation.get(), idx, prizes.length, reduce ? 2 : 6, secureRandom() * 2 - 1);
    await animate(rotation, target, { duration: reduce ? 1.2 : 5.4, ease: [0.1, 0.7, 0.08, 1] });
    setSpinning(false);
    setPendingRewardId(null);
    setWinner(idx);
    setResult({ prize, reward: box.won });
    setBurst((b) => b + 1);
    trackConversion("powerup_spin", { prize: prize.id, kind: prize.kind });
  };

  const close = (v: boolean) => {
    if (!v && spinning) return; // let the wheel finish
    onOpenChange(v);
  };

  const hideForToday = () => {
    update((s) => ({ ...s, hidden: true }));
    onOpenChange(false);
    toast("Spin & Win hidden for today", { description: "Your rewards still apply at checkout." });
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        data-testid="power-up-modal"
        className="w-[calc(100vw-1.5rem)] max-w-[420px] max-h-[94vh] overflow-y-auto overflow-x-hidden border-0 bg-transparent p-0 shadow-none [&>button]:hidden"
      >
        <div className="relative overflow-hidden rounded-3xl bg-[radial-gradient(120%_70%_at_50%_0%,#21507F_0%,#0B1B33_55%,#060E1C_100%)] px-4 pb-4 pt-5 text-white ring-1 ring-[#FFD23F]/30 sm:px-6">
          {/* Drifting sparks */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32">
            {Array.from({ length: 12 }, (_, i) => (
              <span
                key={i}
                className="absolute h-1 w-1 rounded-full bg-[#FFE58A] motion-safe:animate-pulse"
                style={{ left: `${(i * 37 + 5) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 5) * 0.4}s`, opacity: 0.45 }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => close(false)}
            aria-label="Close"
            className="absolute right-3 top-3 z-30 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 hover:text-white disabled:opacity-40"
            disabled={spinning}
          >
            <X size={16} />
          </button>

          {/* Header */}
          <div className="relative text-center">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#FFD23F]">
              <Zap size={12} className="fill-current" /> Free daily spin
            </p>
            <DialogTitle className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-[28px]">
              {cfg.headline || "Spin & Win"}
            </DialogTitle>
            <DialogDescription className="mx-auto mt-1 max-w-xs text-[13px] text-white/70">
              Win {topPrize > 0 ? `up to ${topPrize}% OFF, ` : ""}cash coupons and mystery gifts on your order.
            </DialogDescription>
          </div>

          {/* Tabs */}
          <div className="relative mt-3 grid grid-cols-3 gap-1 rounded-xl bg-white/[0.07] p-1 text-xs font-semibold" role="tablist">
            {([
              ["wheel", "Wheel"],
              ["rewards", `My rewards${activeRewards.length ? ` (${activeRewards.length})` : ""}`],
              ["rules", "Rules & odds"],
            ] as [View, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={view === key}
                disabled={spinning}
                onClick={() => setView(key)}
                className={`rounded-lg px-2 py-1.5 transition-colors duration-200 ${view === key ? "bg-[#FFD23F] text-[#0B1B33] shadow-[0_2px_10px_rgba(255,210,63,0.35)]" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {view === "wheel" && (
            <div className="relative mt-4">
              <SpinsLeft available={available} />
              <div className="relative mt-3 px-2">
                <PowerWheel
                  prizes={prizes}
                  rotation={rotation}
                  spinning={spinning}
                  winnerIndex={winner}
                  canSpin={available > 0}
                  onSpin={spin}
                  hubLabel={spinning ? "..." : "SPIN"}
                />
                {burst > 0 && result && result.prize.kind !== "bonus_spin" && <ConfettiBurst key={burst} />}
              </div>

              <AnimatePresence mode="wait">
                {result ? (
                  <ResultCard
                    key={`r-${burst}`}
                    result={result}
                    available={available}
                    onSpinAgain={spin}
                    onShop={() => onOpenChange(false)}
                  />
                ) : available > 0 || spinning ? (
                  <motion.button
                    key="spin"
                    type="button"
                    onClick={spin}
                    disabled={spinning}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative mt-4 w-full overflow-hidden rounded-xl bg-gradient-to-r from-[#FF8A00] via-[#FFB800] to-[#FFD23F] py-3.5 font-display text-base font-extrabold text-[#0B1B33] shadow-[0_10px_30px_rgba(255,184,0,0.35)] disabled:opacity-80"
                  >
                    <span className="relative inline-flex items-center gap-2">
                      {spinning ? <><Loader2 size={18} className="animate-spin" /> Spinning...</> : <><Zap size={18} className="fill-current" /> Spin now</>}
                    </span>
                    {!spinning && <span aria-hidden className="absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-20deg] bg-white/40 motion-safe:animate-[pu-shine_2.4s_ease-in-out_infinite]" />}
                  </motion.button>
                ) : (
                  <EarnSpins key="earn" cfg={cfg} state={state} update={update} today={today} onBrowse={() => onOpenChange(false)} />
                )}
              </AnimatePresence>

              {activeRewards.length > 0 && !result && !spinning && (
                <div className="mt-3">
                  <ChargeMeter subtotal={subtotal} rewards={activeRewards} freeDeliveryThreshold={freeDeliveryThreshold} tone="dark" />
                </div>
              )}
            </div>
          )}

          {view === "rewards" && (
            <div className="relative mt-4 space-y-3">
              {activeRewards.length === 0 ? (
                <p className="rounded-xl bg-white/[0.05] p-4 text-center text-sm text-white/70">No rewards yet. Spin the wheel to win one.</p>
              ) : (
                <>
                  <ChargeMeter subtotal={subtotal} rewards={activeRewards} freeDeliveryThreshold={freeDeliveryThreshold} tone="dark" />
                  <ul className="space-y-2">
                    {activeRewards.map((r) => <RewardRow key={r.id} reward={r} subtotal={subtotal} />)}
                  </ul>
                  <p className="text-[11px] text-white/55">Your best unlocked reward is applied automatically at checkout. One discount code per order.</p>
                </>
              )}
            </div>
          )}

          {view === "rules" && <Rules cfg={cfg} odds={odds} />}

          <div className="relative mt-4 flex items-center justify-between text-[11px] text-white/50">
            <span>Odds are random and shown in Rules.</span>
            <button type="button" onClick={hideForToday} disabled={spinning} className="underline-offset-2 hover:text-white hover:underline">
              Hide games for today
            </button>
          </div>
        </div>
        <style>{`@keyframes pu-shine { 0% { left: -35%; } 60%, 100% { left: 120%; } }`}</style>
      </DialogContent>
    </Dialog>
  );
}

function SpinsLeft({ available }: { available: number }) {
  const cells = Math.max(3, available);
  return (
    <div className="flex items-center justify-center gap-2 text-xs font-semibold text-white/80" aria-live="polite">
      <span>Spins left</span>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: cells }, (_, i) => (
          <span key={i} className={`h-3 w-2 rounded-[2px] ${i < available ? "bg-[#FFD23F] shadow-[0_0_6px_#FFD23F]" : "bg-white/15"}`} />
        ))}
      </span>
      <span className="tabular-nums text-[#FFD23F]">{available}</span>
    </div>
  );
}

function ResultCard({
  result,
  available,
  onSpinAgain,
  onShop,
}: {
  result: { prize: GamePrize; reward: WonReward | null };
  available: number;
  onSpinAgain: () => void;
  onShop: () => void;
}) {
  const { prize, reward } = result;
  const isBonus = prize.kind === "bonus_spin";
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="relative mt-4 overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFF6E0] to-[#FFE08A] p-4 text-center text-[#0B1B33] shadow-[0_12px_40px_rgba(255,201,46,0.35)]"
      aria-live="assertive"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8A5A00]">
        {isBonus ? "Lucky you" : prize.jackpot ? "Jackpot!" : "You won"}
      </p>
      <p className="mt-0.5 flex items-center justify-center gap-2 font-display text-2xl font-extrabold">
        {prize.kind === "gift" ? <Gift size={22} /> : isBonus ? <RotateCw size={22} /> : <Sparkles size={22} />}
        {isBonus ? "Bonus spin!" : prize.label}
      </p>
      {reward ? (
        <>
          <p className="mt-1 text-xs text-[#0B1B33]/75">
            {reward.kind === "gift" ? `${reward.gift_description || "Free gift"}, ` : ""}
            {rewardTerms(reward)}
          </p>
          <p className="mt-1 text-xs font-semibold">
            Use within <RewardCountdown expiresAt={reward.expires_at} className="text-[#B4500A]" />
          </p>
          {reward.code && (
            <p className="mx-auto mt-2 w-fit rounded-md border border-dashed border-[#0B1B33]/40 bg-white/60 px-3 py-1 font-mono text-sm font-bold tracking-widest">
              {reward.code}
            </p>
          )}
          <p className="mt-1 text-[11px] text-[#0B1B33]/60">Saved to My rewards. We apply it for you at checkout.</p>
        </>
      ) : (
        <p className="mt-1 text-xs text-[#0B1B33]/75">The wheel is yours again. Good luck!</p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onShop}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B1B33] py-2.5 text-sm font-bold text-white hover:bg-[#12305A]"
        >
          <ShoppingBag size={15} /> {reward ? "Shop & save" : "Keep shopping"}
        </button>
        <button
          type="button"
          onClick={onSpinAgain}
          disabled={available <= 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF8A00] to-[#FFB800] py-2.5 text-sm font-bold text-[#0B1B33] disabled:from-[#0B1B33]/15 disabled:to-[#0B1B33]/15 disabled:text-[#0B1B33]/50"
        >
          <Zap size={15} /> {available > 0 ? `Spin again (${available})` : "No spins left"}
        </button>
      </div>
    </motion.div>
  );
}

function EarnSpins({
  cfg,
  state,
  update,
  today,
  onBrowse,
}: {
  cfg: GamificationSettings;
  state: GameState;
  update: (fn: (s: GameState) => GameState) => void;
  today: string;
  onBrowse: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const capReached = state.spins_today >= cfg.max_spins_per_day;
  const canWhatsapp = !state.whatsapp_claimed && cfg.whatsapp_bonus_spins > 0 && !capReached;
  const canCart = state.cart_bonus_day !== today && cfg.cart_bonus_spins > 0 && !capReached;
  const midnight = startOfZonedDay(new Date(), 1).toISOString();

  const claimWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    const e164 = toNigerianE164(phone);
    if (name.trim().length < 2) return toast.error("Please enter your name");
    if (!/^\+234\d{10}$/.test(e164)) return toast.error("Please enter a valid Nigerian WhatsApp number");
    if (!consent) return toast.error("Please tick the box so we can message you");
    setBusy(true);
    try {
      const { error } = await supabase.from("leads").insert({
        full_name: name.trim(),
        phone: e164,
        email: null,
        location: "Not provided",
        products: ["Retail Store"],
        main_goal: "Spin & Win: extra spin",
        appliances: [],
        budget: null,
        timeline: null,
        notes: "[Spin & Win] WhatsApp sign-up on the retail spin wheel",
        consent: true,
        ...attributionForLead(),
      } as never);
      if (error) throw error;
      update((s) => ({ ...addBonusSpins(s, cfg.whatsapp_bonus_spins), whatsapp_claimed: true }));
      trackConversion("lead_submitted", { source: "power_up_whatsapp" });
      toast.success(`+${cfg.whatsapp_bonus_spins} spin unlocked`, { description: "Spin the wheel now." });
    } catch {
      toast.error("Could not save that right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="mt-4 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10"
    >
      <p className="font-display text-sm font-bold">
        {capReached ? "That's all the spins for today" : "Out of spins? Charge up more"}
      </p>
      <p className="mt-0.5 text-[11px] text-white/60">
        Free spin recharges in <RewardCountdown expiresAt={midnight} className="font-semibold text-[#FFD23F]" />
      </p>

      {canWhatsapp && (
        <form onSubmit={claimWhatsapp} className="mt-3 space-y-2 rounded-xl bg-white/[0.05] p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <MessageCircle size={14} className="text-[#34D399]" /> Get {cfg.whatsapp_bonus_spins} extra spin for your WhatsApp
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="First name"
              aria-label="First name"
              autoComplete="given-name"
              className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#FFD23F]/60 focus:outline-none"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="WhatsApp number"
              aria-label="WhatsApp number"
              inputMode="tel"
              autoComplete="tel"
              className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[#FFD23F]/60 focus:outline-none"
            />
          </div>
          <label className="flex items-start gap-2 text-[11px] text-white/65">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#FFD23F]" />
            Tioga can send me deals and order updates on WhatsApp. I can opt out anytime.
          </label>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#25D366] py-2 text-sm font-bold text-[#0B1B33] hover:brightness-105 disabled:opacity-70"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} className="fill-current" />} Unlock my extra spin
          </button>
        </form>
      )}

      {canCart && (
        <button
          type="button"
          onClick={onBrowse}
          className="mt-2 flex w-full items-center gap-2 rounded-xl bg-white/[0.05] p-3 text-left text-xs hover:bg-white/[0.09]"
        >
          <ShoppingBag size={15} className="shrink-0 text-[#FFD23F]" />
          <span className="flex-1">
            <strong className="font-semibold">Add any item to your cart today</strong> and get {cfg.cart_bonus_spins} more spin
          </span>
          <span className="text-[#FFD23F]">Shop</span>
        </button>
      )}
    </motion.div>
  );
}

function Rules({ cfg, odds }: { cfg: GamificationSettings; odds: Record<string, number> }) {
  return (
    <div className="relative mt-4 space-y-3 text-xs">
      <div className="overflow-hidden rounded-xl ring-1 ring-white/10">
        <table className="w-full text-left">
          <thead className="bg-white/[0.08] text-[11px] uppercase tracking-wider text-white/60">
            <tr>
              <th className="px-3 py-2 font-semibold">Prize</th>
              <th className="px-3 py-2 font-semibold">Odds</th>
              <th className="px-3 py-2 font-semibold">Use on orders over</th>
            </tr>
          </thead>
          <tbody>
            {cfg.prizes.map((p) => (
              <tr key={p.id} className="border-t border-white/10">
                <td className="px-3 py-2 font-semibold">
                  {p.label}
                  {p.kind === "percent" && p.max_off_ngn > 0 && <span className="block text-[10px] font-normal text-white/55">up to {formatNaira(p.max_off_ngn)} off</span>}
                </td>
                <td className="px-3 py-2 tabular-nums">{odds[p.id] ? `${odds[p.id] < 1 ? odds[p.id].toFixed(1) : Math.round(odds[p.id])}%` : "Off"}</td>
                <td className="px-3 py-2 tabular-nums">{p.kind === "bonus_spin" ? "-" : p.min_cart_ngn > 0 ? formatNaira(p.min_cart_ngn) : "Any"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-disc space-y-1 pl-4 text-white/70">
        <li>Every prize is drawn at random using the odds above. No purchase is needed to spin.</li>
        <li>You get {cfg.daily_free_spins} free spin a day (resets at midnight, Nigerian time) and can spin up to {cfg.max_spins_per_day} times a day.</li>
        <li>Rewards last {cfg.reward_valid_hours} hours and work on orders above the amount shown.</li>
        <li>One discount code per order. Your best unlocked reward is applied automatically at checkout. Gifts are packed with your order.</li>
        <li>Rewards are saved on this device and browser.</li>
        <li>Tioga may change or end this promotion. Rewards you have already won are honoured until they expire.</li>
      </ul>
    </div>
  );
}
