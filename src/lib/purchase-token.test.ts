import { describe, expect, it } from "vitest";
import { createPurchaseToken, hashPurchaseToken } from "@/lib/purchase-token";

describe("token público de compra", () => {
  it("genera tokens distintos y hashes estables", () => {
    const first = createPurchaseToken();
    const second = createPurchaseToken();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(30);
    expect(hashPurchaseToken(first)).toBe(hashPurchaseToken(first));
    expect(hashPurchaseToken(first)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashPurchaseToken(first)).not.toBe(first);
  });
});
