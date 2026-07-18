import { describe, expect, test } from "bun:test";
import { summarizeWelcomeReplies } from "./welcomeInteractions.js";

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
