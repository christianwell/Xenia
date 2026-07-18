import { describe, expect, test } from "bun:test";
import { buildLeaderboardView } from "./leaderboardModal.js";

describe("welcome leaderboard modal", () => {
  test("keeps the selected period in thread button values", () => {
    const view = buildLeaderboardView([{ helperId: "U1", count: 2 }], "30d");
    const ranking = view.blocks.find(
      (block) => block.type === "section" && "accessory" in block,
    );
    const value = ranking
      ? (ranking as unknown as { accessory: { value: string } }).accessory.value
      : undefined;
    expect(value).toBe(JSON.stringify({ helperId: "U1", period: "30d" }));
  });
});
