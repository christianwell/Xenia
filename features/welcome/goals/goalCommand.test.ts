import { describe, expect, test } from "bun:test";
import { parseWelcomeGoal } from "./goalCommand.js";

describe("welcome goals", () => {
  test("only accepts positive, bounded integers", () => {
    expect(parseWelcomeGoal("25")).toBe(25);
    expect(parseWelcomeGoal("0")).toBeUndefined();
    expect(parseWelcomeGoal("1.5")).toBeUndefined();
    expect(parseWelcomeGoal("100001")).toBeUndefined();
    expect(parseWelcomeGoal("not a number")).toBeUndefined();
  });
});
