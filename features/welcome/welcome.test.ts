import { describe, expect, test } from "bun:test";
import { buildLeaderboardView } from "./leaderboardModal.js";
import { getWelcomePeriodStart } from "./leaderboardPeriod.js";

process.env.SLACK_SIGNING_SECRET ||= "test";
process.env.SLACK_BOT_TOKEN ||= "xoxb-test";
process.env.WELCOME_CHANNEL ||= "CWELCOME";
process.env.WELCOME_CHART_CHANNEL ||= "CCHART";
process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/test";

const { parseWelcomeGoal } = await import("./goalCommand.js");
const { isTrackableMessage } = await import("./historySync.js");
const { summarizeWelcomeReplies } = await import("./welcomeInteractions.js");

describe("welcome leaderboard periods", () => {
  test("uses an exact rolling 30-day window", () => {
    const now = new Date("2026-07-17T12:00:00.000Z");
    expect(getWelcomePeriodStart("30d", now)?.toISOString()).toBe(
      "2026-06-17T12:00:00.000Z",
    );
    expect(getWelcomePeriodStart("all", now)).toBeUndefined();
  });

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

describe("welcome history filtering", () => {
  test("accepts user messages and rejects bots and Slack subtypes", () => {
    expect(isTrackableMessage({ type: "message", ts: "1.0", user: "U1" })).toBe(
      true,
    );
    expect(
      isTrackableMessage({
        type: "message",
        ts: "1.0",
        user: "U1",
        subtype: "message_changed",
      }),
    ).toBe(false);
    expect(isTrackableMessage({ type: "message", ts: "1.0" })).toBe(false);
    expect(
      isTrackableMessage({ type: "channel_join", ts: "1.0", user: "U1" }),
    ).toBe(false);
  });
});

describe("welcome reply aggregation", () => {
  test("counts replies per helper and chooses exactly one first helper", () => {
    const sameMillisecond = new Date("2026-07-17T12:00:00.123Z");
    const summaries = summarizeWelcomeReplies([
      { ts: "2.123002", helperId: "U2", createdAt: sameMillisecond },
      { ts: "2.123003", helperId: "U1", createdAt: sameMillisecond },
      {
        ts: "3.000000",
        helperId: "U2",
        createdAt: new Date("2026-07-17T12:00:01.000Z"),
      },
    ]);

    expect(summaries).toEqual([
      {
        helperId: "U2",
        firstReplyAt: sameMillisecond,
        replyCount: 2,
        isFirstReply: true,
      },
      {
        helperId: "U1",
        firstReplyAt: sameMillisecond,
        replyCount: 1,
        isFirstReply: false,
      },
    ]);
  });
});

describe("welcome goals", () => {
  test("only accepts positive, bounded integers", () => {
    expect(parseWelcomeGoal("25")).toBe(25);
    expect(parseWelcomeGoal("0")).toBeUndefined();
    expect(parseWelcomeGoal("1.5")).toBeUndefined();
    expect(parseWelcomeGoal("100001")).toBeUndefined();
    expect(parseWelcomeGoal("not a number")).toBeUndefined();
  });
});
