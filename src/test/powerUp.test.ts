import { describe, expect, it } from "vitest";
import {
  DEFAULT_GAMIFICATION,
  DEFAULT_PRIZES,
  applyPrize,
  bestDiscountReward,
  consumeSpin,
  emptyGameState,
  nextMilestone,
  normalizeGameState,
  pickPrizeIndex,
  prizeForCode,
  prizeOdds,
  rewardAmountOff,
  rolloverDay,
  segmentAtPointer,
  spinsAvailable,
  unlockedGifts,
  wheelTargetRotation,
  type GamePrize,
} from "@/lib/powerUp";

const cfg = DEFAULT_GAMIFICATION;
const NOW = new Date("2026-12-01T10:00:00Z"); // 11:00 in Lagos
const prize = (id: string) => DEFAULT_PRIZES.find((p) => p.id === id)!;

describe("spin allowance", () => {
  it("gives one free spin a day, then uses bonus spins, up to the daily cap", () => {
    let s = emptyGameState(NOW);
    expect(spinsAvailable(s, cfg)).toBe(1);
    s = consumeSpin(s, cfg);
    expect(spinsAvailable(s, cfg)).toBe(0);
    s = { ...s, bonus_spins: 10 };
    expect(spinsAvailable(s, cfg)).toBe(cfg.max_spins_per_day - 1);
    for (let i = 0; i < 10; i++) s = consumeSpin(s, cfg);
    expect(s.spins_today).toBe(cfg.max_spins_per_day);
    expect(s.bonus_spins).toBe(10 - (cfg.max_spins_per_day - 1));
    expect(spinsAvailable(s, cfg)).toBe(0);
  });

  it("resets daily counters at Lagos midnight but keeps bonus spins", () => {
    let s = consumeSpin(emptyGameState(NOW), cfg);
    s = { ...s, bonus_spins: 2 };
    const sameDay = rolloverDay(s, new Date("2026-12-01T22:59:00Z")); // 23:59 Lagos
    expect(sameDay.free_used).toBe(1);
    const nextDay = rolloverDay(s, new Date("2026-12-01T23:01:00Z")); // 00:01 Lagos, 2 Dec
    expect(nextDay.day).toBe("2026-12-02");
    expect(nextDay.free_used).toBe(0);
    expect(nextDay.bonus_spins).toBe(2);
  });

  it("normalises junk from localStorage", () => {
    const s = normalizeGameState({ free_used: -3, bonus_spins: "9", rewards: [null, { id: 1 }] }, NOW);
    expect(s.free_used).toBe(0);
    expect(s.bonus_spins).toBe(0);
    expect(s.rewards).toEqual([]);
    expect(normalizeGameState(null, NOW).day).toBe("2026-12-01");
  });
});

describe("prize draw", () => {
  it("publishes odds that add up to 100%", () => {
    const odds = prizeOdds(DEFAULT_PRIZES);
    const total = Object.values(odds).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(100, 6);
    expect(odds.p20).toBeCloseTo(1, 6);
  });

  it("maps the random number onto weights and skips disabled prizes", () => {
    const prizes: GamePrize[] = [
      { ...prize("p3"), weight: 1 },
      { ...prize("p5"), weight: 0 },
      { ...prize("f5k"), weight: 3 },
    ];
    expect(pickPrizeIndex(prizes, 0)).toBe(0);
    expect(pickPrizeIndex(prizes, 0.24)).toBe(0);
    expect(pickPrizeIndex(prizes, 0.26)).toBe(2);
    expect(pickPrizeIndex(prizes, 0.9999999)).toBe(2);
    expect(pickPrizeIndex(prizes.map((p) => ({ ...p, weight: 0 })), 0.5)).toBe(-1);
  });

  it("matches the configured odds over many draws", () => {
    const counts = new Array(DEFAULT_PRIZES.length).fill(0);
    const n = 100_000;
    for (let i = 0; i < n; i++) counts[pickPrizeIndex(DEFAULT_PRIZES, (i + 0.5) / n)]++;
    const odds = prizeOdds(DEFAULT_PRIZES);
    DEFAULT_PRIZES.forEach((p, i) => expect((counts[i] / n) * 100).toBeCloseTo(odds[p.id], 1));
  });

  it("turns a bonus-spin prize into an extra spin and a discount into a timed reward", () => {
    const s0 = emptyGameState(NOW);
    const bonus = applyPrize(s0, prize("bonus"), cfg, NOW);
    expect(bonus.reward).toBeNull();
    expect(bonus.state.bonus_spins).toBe(1);

    const win = applyPrize(s0, prize("p5"), cfg, NOW);
    expect(win.reward?.code).toBe("POWER5");
    expect(new Date(win.reward!.expires_at).getTime() - NOW.getTime()).toBe(48 * 3_600_000);

    const again = applyPrize(win.state, prize("p5"), cfg, new Date(NOW.getTime() + 1000));
    expect(again.state.rewards.filter((r) => r.prize_id === "p5")).toHaveLength(1);
  });
});

describe("rewards against the cart", () => {
  const won = (id: string) => applyPrize(emptyGameState(NOW), prize(id), cfg, NOW).reward!;

  it("locks a reward below its minimum and caps percent rewards", () => {
    const p5 = won("p5"); // 5%, min 150k, cap 30k
    expect(rewardAmountOff(p5, 149_999, NOW)).toBe(0);
    expect(rewardAmountOff(p5, 200_000, NOW)).toBe(10_000);
    expect(rewardAmountOff(p5, 5_000_000, NOW)).toBe(30_000);
    expect(rewardAmountOff(p5, 200_000, new Date(NOW.getTime() + 49 * 3_600_000))).toBe(0);
  });

  it("picks the reward worth the most for the cart", () => {
    const rewards = [won("p3"), won("f5k"), won("p5"), won("gift")];
    expect(bestDiscountReward(rewards, 60_000, NOW)?.prize_id).toBe("p3"); // 1,800
    expect(bestDiscountReward(rewards, 120_000, NOW)?.prize_id).toBe("f5k"); // 5,000 > 3,600
    expect(bestDiscountReward(rewards, 400_000, NOW)?.prize_id).toBe("p5"); // 20,000
    expect(bestDiscountReward(rewards, 10_000, NOW)).toBeNull();
    expect(unlockedGifts(rewards, 250_000, NOW).map((r) => r.prize_id)).toEqual(["gift"]);
  });

  it("points at the next unlock, including free delivery", () => {
    const rewards = [won("p5"), won("gift")];
    const m = nextMilestone(rewards, 100_000, 120_000, NOW)!;
    expect(m.label).toBe("Free delivery");
    expect(m.shortfall).toBe(20_000);
    const m2 = nextMilestone(rewards, 130_000, 120_000, NOW)!;
    expect(m2.label).toBe("5% OFF");
    expect(m2.progress).toBeCloseTo(10_000 / 30_000, 5);
    expect(nextMilestone(rewards, 900_000, 120_000, NOW)).toBeNull();
  });

  it("recognises game codes", () => {
    expect(prizeForCode(DEFAULT_PRIZES, " power20 ")?.id).toBe("p20");
    expect(prizeForCode(DEFAULT_PRIZES, "BLACKFRIDAY")).toBeNull();
  });
});

describe("wheel geometry", () => {
  it("lands every segment under the pointer, with jitter, after the full turns", () => {
    const count = 8;
    for (let i = 0; i < count; i++) {
      for (const jitter of [-1, 0, 1]) {
        for (const start of [0, 123.4, 2000]) {
          const r = wheelTargetRotation(start, i, count, 6, jitter);
          expect(r - start).toBeGreaterThanOrEqual(6 * 360);
          expect(r - start).toBeLessThan(7 * 360);
          expect(segmentAtPointer(r, count)).toBe(i);
        }
      }
    }
  });
});
