import { describe, it, expect } from "vitest";
import {
  createInitialSnowBank,
  depositSnowflake,
  relaxSnowBank,
} from "@/components/HeroSnowfall";

describe("HeroSnowfall snowbank accumulation physics", () => {
  it("seeds a smooth initial snow dusting across the hero base", () => {
    const bank = createInitialSnowBank(40, 5);
    expect(bank.length).toBe(40);
    for (let i = 0; i < bank.length; i++) {
      expect(bank[i]).toBeGreaterThanOrEqual(2);
      expect(bank[i]).toBeLessThan(12);
    }
  });

  it("piles snow organically when flakes land and caps cleanly at maxHeight", () => {
    const bank = createInitialSnowBank(40, 4);
    const beforeCenter = bank[20];
    depositSnowflake(bank, 20, 2, 20);
    expect(bank[20]).toBeGreaterThan(beforeCenter);
    // Neighbor columns also rise softly via Gaussian spread
    expect(bank[19]).toBeGreaterThan(4);
    expect(bank[21]).toBeGreaterThan(4);

    // Repeated landings never exceed maxHeight
    for (let k = 0; k < 50; k++) {
      depositSnowflake(bank, 20, 3, 20);
    }
    expect(bank[20]).toBeLessThanOrEqual(20);
  });

  it("relaxes sharp peaks into smooth snowdrifts", () => {
    const bank = new Float32Array(20).fill(5);
    bank[10] = 18;
    relaxSnowBank(bank, 2);
    expect(bank[10]).toBeLessThan(18);
    expect(bank[9]).toBeGreaterThan(5);
    expect(bank[11]).toBeGreaterThan(5);
  });
});
