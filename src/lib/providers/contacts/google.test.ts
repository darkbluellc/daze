import { describe, it, expect } from "vitest";

import { isExpiredSyncToken } from "./google";

describe("isExpiredSyncToken", () => {
  it("matches HTTP 410", () => {
    expect(isExpiredSyncToken({ code: 410 })).toBe(true);
    expect(isExpiredSyncToken({ code: "410" })).toBe(true);
  });

  it("matches the 400 EXPIRED_SYNC_TOKEN reason", () => {
    expect(
      isExpiredSyncToken({
        code: 400,
        errors: [{ reason: "EXPIRED_SYNC_TOKEN", message: "..." }],
      }),
    ).toBe(true);
  });

  it("matches the People API message (any status)", () => {
    expect(
      isExpiredSyncToken({
        code: 400,
        message:
          "Sync token is expired. Clear local cache and retry call without the sync token.",
      }),
    ).toBe(true);
    expect(
      isExpiredSyncToken({
        response: {
          data: { error: { status: "INVALID_ARGUMENT", message: "Sync token is expired." } },
        },
      }),
    ).toBe(true);
  });

  it("ignores unrelated errors", () => {
    expect(isExpiredSyncToken({ code: 500, message: "Internal error" })).toBe(false);
    expect(isExpiredSyncToken(new Error("network timeout"))).toBe(false);
    expect(isExpiredSyncToken(null)).toBe(false);
  });
});
