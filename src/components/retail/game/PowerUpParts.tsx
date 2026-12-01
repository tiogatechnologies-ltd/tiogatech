import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Gift, Lock, Zap } from "lucide-react";
import { useSharedCountdown } from "@/lib/countdownTicker";
import {
  bestDiscountReward,
  formatNaira,
  isRewardActive,
  nextMilestone,
  rewardAmountOff,
  rewardTerms,
  type WonReward,
} from "@/lib/powerUp";

/** Small building blocks shared by the Power Up modal, cart drawer and launcher. */

const pad = (n: number) => String(n).padStart(2, "0");

/** "47:59:08" style countdown to a reward's expiry. */
export function RewardCountdown({ expiresAt, className = "" }: { expiresAt: string; className?: string }) {
  const c = useSharedCountdown(expiresAt);
  if (c.expired) return <span className={className}>Expired</span>;
  const hours = c.d * 24 + c.h;
  return (
    <span className={`tabular-nums ${className}`} role="timer" aria-live="off">
      {pad(hours)}:{pad(c.m)}:{pad(c.s)}
    </span>
  );
}

/**
 * Battery-style progress towards the next unlock. Renders nothing when there is
 * nothing to unlock and nothing unlocked.
 */
export function ChargeMeter({
  subtotal,
  rewards,
  freeDeliveryThreshold = 0,
  tone = "light",
}: {
  subtotal: number;
  rewards: WonReward[];
  freeDeliveryThreshold?: number;
  tone?: "light" | "dark";
}) {
  const active = rewards.filter((r) => isRewardActive(r));
  const milestone = nextMilestone(active, subtotal, active.length ? freeDeliveryThreshold : 0);
  const best = bestDiscountReward(active, subtotal);
  const saving = best ? rewardAmountOff(best, subtotal) : 0;
  if (!milestone && !best) return null;

  const dark = tone === "dark";
  const pct = milestone ? Math.round(milestone.progress * 100) : 100;

  return (
    <div
      data-testid="power-up-charge-meter"
      className={`rounded-xl border p-3 ${dark ? "border-white/15 bg-white/[0.06] text-white" : "border-accent/40 bg-accent/10 text-foreground"}`}
    >
      <div className="flex items-center gap-2.5">
        {/* Battery */}
        <div className={`relative h-6 w-11 shrink-0 rounded-md border-2 ${dark ? "border-white/70" : "border-foreground/70"}`} aria-hidden>
          <span className={`absolute -right-[5px] top-1/2 h-2.5 w-[3px] -translate-y-1/2 rounded-r-sm ${dark ? "bg-white/70" : "bg-foreground/70"}`} />
          <motion.span
            className="absolute inset-y-0.5 left-0.5 rounded-sm bg-gradient-to-r from-[#0B8A4F] to-[#FFC92E]"
            initial={false}
            animate={{ width: `calc(${Math.max(8, pct)}% - 4px)` }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
          />
          <Zap size={12} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow" />
        </div>
        <div className="min-w-0 flex-1 text-xs leading-snug">
          {milestone ? (
            <p>
              Add <strong className="font-bold">{formatNaira(milestone.shortfall)}</strong> more to unlock{" "}
              <strong className="font-bold">{milestone.label}</strong>
            </p>
          ) : null}
          {best && (
            <p className={milestone ? `mt-0.5 ${dark ? "text-white/70" : "text-muted-foreground"}` : ""}>
              <strong className="font-bold">{best.label}</strong> unlocked, saving {formatNaira(saving)} at checkout
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** One won reward in the wallet. */
export function RewardRow({ reward, subtotal }: { reward: WonReward; subtotal: number }) {
  const [copied, setCopied] = useState(false);
  const off = rewardAmountOff(reward, subtotal);
  const unlocked = reward.kind === "gift" ? subtotal >= reward.min_cart_ngn && subtotal > 0 : off > 0;
  const shortfall = Math.max(0, reward.min_cart_ngn - subtotal);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reward.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <li className="rounded-xl border border-white/12 bg-white/[0.05] p-3 text-white">
      <div className="flex items-start gap-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${reward.kind === "gift" ? "bg-[#0B8A4F]" : "bg-[#FFC92E] text-[#0B1B33]"}`}>
          {reward.kind === "gift" ? <Gift size={17} /> : <Zap size={17} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-display text-sm font-bold">{reward.label}</p>
            <p className="text-[11px] text-white/60">
              Ends in <RewardCountdown expiresAt={reward.expires_at} className="font-semibold text-[#FFD23F]" />
            </p>
          </div>
          <p className="text-[11px] text-white/65">{reward.kind === "gift" ? `${reward.gift_description || "Free gift"}, ` : ""}{rewardTerms(reward)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {unlocked ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0B8A4F]/30 px-2 py-0.5 text-[11px] font-semibold text-[#9BF0C3]">
                <Check size={11} /> {reward.kind === "gift" ? "Unlocked, added at checkout" : `Unlocked, saves ${formatNaira(off)}`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/80">
                <Lock size={11} /> Add {formatNaira(shortfall)} more
              </span>
            )}
            {reward.code && (
              <button
                type="button"
                onClick={copy}
                className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#FFD23F]/60 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-[#FFD23F] hover:bg-[#FFD23F]/10"
                aria-label={`Copy code ${reward.code}`}
              >
                {copied ? <Check size={11} /> : <Copy size={11} />} {reward.code}
              </button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

const CONFETTI_COLORS = ["#FFD23F", "#FFC92E", "#0B8A4F", "#34D399", "#FFFFFF", "#FF8A00"];

/** Lightweight confetti burst (framer only, no canvas). Re-key it to replay. */
export function ConfettiBurst({ pieces = 44 }: { pieces?: number }) {
  const reduce = useReducedMotion();
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => {
        const angle = (i / pieces) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 110 + Math.random() * 150;
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 60,
          r: Math.random() * 540 - 270,
          w: 5 + Math.random() * 6,
          h: 8 + Math.random() * 8,
          c: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          d: Math.random() * 0.15,
        };
      }),
    [pieces],
  );
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/3 z-20">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-[2px]"
          style={{ width: b.w, height: b.h, background: b.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 260], opacity: [1, 1, 0], rotate: b.r, scale: 1 }}
          transition={{ duration: 1.8, delay: b.d, ease: [0.2, 0.8, 0.4, 1] }}
        />
      ))}
    </div>
  );
}
