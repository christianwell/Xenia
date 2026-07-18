import { describe, expect, test } from "bun:test";
import { isTrackableMessage } from "./historySync.js";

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
