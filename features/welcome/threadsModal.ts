import type { WelcomeLeaderboardPeriod } from "./leaderboardPeriod.js";

type ThreadRow = {
  threadTs: string;
  newcomerId: string;
  replyCount: number;
  isFirstReply: boolean;
  permalink: string;
};

function buildThreadsView(
  helperDisplayName: string,
  threads: ThreadRow[],
  period: WelcomeLeaderboardPeriod,
) {
  const header = {
    type: "section" as const,
    text: {
      type: "mrkdwn" as const,
      text: `*${helperDisplayName}'s threads — ${period === "30d" ? "Past 30 days" : "All time"}*`,
    },
  };

  return {
    type: "modal" as const,
    callback_id: "welcome_helper_threads",
    title: { type: "plain_text" as const, text: "Threads" },
    close: { type: "plain_text" as const, text: "Back" },
    blocks: [
      header,
      { type: "divider" as const },
      ...(threads.length === 0
        ? [
            {
              type: "section" as const,
              text: { type: "mrkdwn" as const, text: "No threads found." },
            },
          ]
        : threads.flatMap((t, i) => {
            const section = {
              type: "section" as const,
              text: {
                type: "mrkdwn" as const,
                text: `*<@${t.newcomerId}>*${t.isFirstReply ? " first reply" : ""} - ${t.replyCount} repl${t.replyCount === 1 ? "y" : "ies"}`,
              },
              accessory: {
                type: "button" as const,
                text: { type: "plain_text" as const, text: "View thread" },
                url: t.permalink,
                action_id: "view_thread_link",
              },
            };
            return i === threads.length - 1
              ? [section]
              : [section, { type: "divider" as const }];
          })),
    ],
  };
}

export { buildThreadsView };
