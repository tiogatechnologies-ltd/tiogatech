import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  normalizeGameState,
  rolloverDay,
  type GameState,
} from "@/lib/powerUp";

/**
 * Visitor-side state for Power Up Rewards (spins used, earned spins, won
 * rewards), kept in localStorage and shared across components and tabs.
 */

const STORAGE_KEY = "tioga_powerup_v1";
const listeners = new Set<() => void>();
let current: GameState | null = null;

function read(): GameState {
  if (current) return current;
  let raw: unknown = null;
  try {
    const s = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    raw = s ? JSON.parse(s) : null;
  } catch {
    raw = null;
  }
  current = rolloverDay(normalizeGameState(raw));
  return current;
}

function write(next: GameState) {
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* private mode / storage full: state still works for this page view */
  }
  listeners.forEach((l) => l());
}

export function getPowerUpState(): GameState {
  return read();
}

export function updatePowerUpState(fn: (s: GameState) => GameState) {
  write(fn(rolloverDay(read())));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    current = null; // re-read the other tab's write
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePowerUpState(): [GameState, (fn: (s: GameState) => GameState) => void] {
  const state = useSyncExternalStore(subscribe, read, read);

  // Roll the day over / drop expired rewards once a minute while the page is open.
  useEffect(() => {
    const id = window.setInterval(() => {
      const before = read();
      const after = rolloverDay(before);
      if (after !== before) write(after);
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const update = useCallback((fn: (s: GameState) => GameState) => updatePowerUpState(fn), []);
  return [state, update];
}

/** Clears this browser's game (admin "reset my game" button). */
export function resetPowerUpState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  current = null;
  listeners.forEach((l) => l());
}
