import { describe, it, expect } from "vitest";
import type { people_v1 } from "googleapis";

import { isExpiredSyncToken, normalize } from "./google";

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

const person = (p: people_v1.Schema$Person) => p;

describe("normalize (birthday extraction)", () => {
  it("extracts a full birthday", () => {
    const c = normalize(
      person({
        resourceName: "people/1",
        names: [{ displayName: "Ada Lovelace" }],
        birthdays: [{ date: { year: 1990, month: 12, day: 10 } }],
      }),
    );
    expect(c).toMatchObject({
      externalId: "people/1",
      displayName: "Ada Lovelace",
      birthdayMonth: 12,
      birthdayDay: 10,
      birthdayYear: 1990,
    });
  });

  it("handles a birthday with no year", () => {
    const c = normalize(
      person({
        resourceName: "people/2",
        names: [{ displayName: "Grace" }],
        birthdays: [{ date: { month: 3, day: 14 } }],
      }),
    );
    expect(c?.birthdayYear).toBeNull();
    expect(c?.birthdayMonth).toBe(3);
  });

  it("skips contacts with no birthday", () => {
    expect(normalize(person({ resourceName: "people/3", names: [{ displayName: "No BD" }] }))).toBeNull();
  });

  it("skips a year-only birthday (can't schedule without month/day)", () => {
    expect(
      normalize(person({ resourceName: "people/4", birthdays: [{ date: { year: 1980 } }] })),
    ).toBeNull();
  });

  it("prefers a dated birthday over a text-only one", () => {
    const c = normalize(
      person({
        resourceName: "people/5",
        names: [{ displayName: "Multi" }],
        birthdays: [{ text: "sometime" }, { date: { month: 6, day: 1 } }],
      }),
    );
    expect(c).toMatchObject({ birthdayMonth: 6, birthdayDay: 1 });
  });

  it("falls back to given/family name", () => {
    const c = normalize(
      person({
        resourceName: "people/6",
        names: [{ givenName: "Alan", familyName: "Turing" }],
        birthdays: [{ date: { month: 6, day: 23 } }],
      }),
    );
    expect(c?.displayName).toBe("Alan Turing");
  });
});
