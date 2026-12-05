import { beforeEach, describe, expect, it, vi } from "vitest";

// Supabase client double: a signed-in session whose role we control.
const state = { userId: "user-1" as string | null, isAdmin: false };
type InvokeOpts = { body?: { source?: string } };
const invoke = vi.fn(async (_name: string, _opts?: InvokeOpts) => ({ data: null, error: null }));
const rpc = vi.fn(async (_fn: string, _args: Record<string, unknown>) => ({ data: state.isAdmin, error: null }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: state.userId ? { user: { id: state.userId } } : null } }) },
    rpc: (fn: string, args: Record<string, unknown>) => rpc(fn, args),
    functions: { invoke: (name: string, opts?: InvokeOpts) => invoke(name, opts) },
    from: () => ({ insert: async () => ({ error: null }) }),
  },
}));
vi.mock("@/lib/tracking", () => ({ trackConversion: vi.fn() }));

import {
  identifyShopper,
  isAdminBrowsing,
  recordProductViewIntent,
  recordRetailBrowse,
  resetAdminCheckForTests,
  syncCartToShopperTrail,
} from "@/lib/shopperIntelligence";

const browseAlerts = () => invoke.mock.calls.filter(([, opts]) => String(opts?.body?.source || "").startsWith("retail_"));

describe("shopper browse alerts skip admins", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    invoke.mockClear();
    rpc.mockClear();
    resetAdminCheckForTests();
    state.userId = "user-1";
    state.isAdmin = false;
  });

  it("emails the sales team when a signed-in customer opens /retail", async () => {
    await identifyShopper({ user_id: "user-1", email: "customer@example.com", is_admin: false });
    await recordRetailBrowse();
    expect(browseAlerts()).toHaveLength(1);
    expect(browseAlerts()[0][1]?.body?.source).toBe("retail_browse_intent");
  });

  it("sends nothing when an admin opens /retail, views products or fills the cart", async () => {
    state.isAdmin = true;
    await identifyShopper({ user_id: "user-1", email: "admin@example.com", is_admin: true });
    await recordRetailBrowse();
    await recordProductViewIntent({ id: "a", name: "Inverter" });
    await recordProductViewIntent({ id: "b", name: "Battery" });
    await syncCartToShopperTrail([{ name: "Inverter", quantity: 1, numericPrice: 500000 }]);
    expect(browseAlerts()).toHaveLength(0);
  });

  it("checks the live role before AuthContext has flagged the admin", async () => {
    state.isAdmin = true;
    // Identity remembered from an earlier visit, before the admin flag existed.
    await identifyShopper({ user_id: "user-1", email: "admin@example.com" });
    await recordRetailBrowse();
    expect(browseAlerts()).toHaveLength(0);
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: "user-1", _role: "admin" });
  });

  it("still skips an admin who browses signed out on their own device", async () => {
    await identifyShopper({ user_id: "user-1", email: "admin@example.com", is_admin: true });
    state.userId = null;
    expect(await isAdminBrowsing()).toBe(true);
    await recordRetailBrowse();
    expect(browseAlerts()).toHaveLength(0);
  });

  it("clears the admin flag when a non-admin signs in on the same device", async () => {
    await identifyShopper({ user_id: "user-1", email: "admin@example.com", is_admin: true });
    state.userId = "user-2";
    await identifyShopper({ user_id: "user-2", email: "customer@example.com", is_admin: false });
    await recordRetailBrowse();
    expect(browseAlerts()).toHaveLength(1);
  });
});
