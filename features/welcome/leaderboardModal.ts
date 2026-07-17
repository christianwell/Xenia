import type { WelcomeLeaderboardPeriod } from "./leaderboardPeriod.js";

function buildLeaderboardView(
  rows: { helperId: string; count: number }[],
  period: WelcomeLeaderboardPeriod,
) {
  const rankingBlocks =
    rows.length === 0
      ? [
          {
            type: "section" as const,
            text: {
              type: "mrkdwn" as const,
              text:
                period === "30d"
                  ? "No welcome helpers tracked in the past 30 days."
                  : "No welcome helpers tracked yet.",
            },
          },
        ]
      : rows.flatMap((row, index) => {
          const section = {
            type: "section" as const,
            text: {
              type: "mrkdwn" as const,
              text: `*${index + 1}.* <@${row.helperId}> - ${row.count} newcomer${row.count === 1 ? "" : "s"} helped`,
            },
            accessory: {
              type: "button" as const,
              text: { type: "plain_text" as const, text: "View threads" },
              action_id: "view_helper_threads",
              value: JSON.stringify({ helperId: row.helperId, period }),
            },
          };
          return index === rows.length - 1
            ? [section]
            : [section, { type: "divider" as const }];
        });

  return {
    type: "modal" as const,
    callback_id: "welcome_leaderboard",
    title: { type: "plain_text" as const, text: "Welcome Leaderboard" },
    close: { type: "plain_text" as const, text: "Close" },
    blocks: [
      {
        type: "actions" as const,
        elements: [
          {
            type: "button" as const,
            text: {
              type: "plain_text" as const,
              text: period === "30d" ? "✓ Past 30 days" : "Past 30 days",
            },
            action_id: "welcome_leaderboard_30d",
            ...(period === "30d" ? { style: "primary" as const } : {}),
          },
          {
            type: "button" as const,
            text: {
              type: "plain_text" as const,
              text: period === "all" ? "✓ All time" : "All time",
            },
            action_id: "welcome_leaderboard_all",
            ...(period === "all" ? { style: "primary" as const } : {}),
          },
        ],
      },
      {
        type: "context" as const,
        elements: [
          {
            type: "mrkdwn" as const,
            text:
              period === "30d"
                ? "*Top helpers from the past 30 days*"
                : "*Top helpers across all available history*",
          },
        ],
      },
      { type: "divider" as const },
      ...rankingBlocks,
    ],
  };
}

export { buildLeaderboardView };
