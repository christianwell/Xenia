import { describe, expect, test } from "bun:test";
import { getWelcomePeriodStart } from "./welcomePeriod.js";

describe("welcome leaderboard periods", () => {
  test("uses an exact rolling 30-day window", () => {
    const now = new Date("2026-07-17T12:00:00.000Z");
    expect(getWelcomePeriodStart("30d", now)?.toISOString()).toBe(
      "2026-06-17T12:00:00.000Z",
    );
    expect(getWelcomePeriodStart("all", now)).toBeUndefined();
  });
});
