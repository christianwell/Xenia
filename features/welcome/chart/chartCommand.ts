import type {
  AllMiddlewareArgs,
  SlackCommandMiddlewareArgs,
} from "@slack/bolt";
import type { WebClient } from "@slack/web-api";
import { env, getPrisma, withAdvisoryLock } from "../../../utils/index.js";
import {
  getWelcomePeriodStart,
  type WelcomeLeaderboardPeriod,
} from "../welcomePeriod.js";

type HelperStats = {
  helperId: string;
  newcomersHelped: number;
  replies: number;
  firstReplies: number;
};

async function getChartData(period: WelcomeLeaderboardPeriod) {
  const prisma = getPrisma();
  const start = getWelcomePeriodStart(period);
  const [interactions, welcomeThreads] = await Promise.all([
    prisma.welcomeInteraction.findMany({
      where: start ? { firstReplyAt: { gte: start } } : undefined,
      select: { helperId: true, replyCount: true, isFirstReply: true },
    }),
    prisma.welcomeThread.count({
      where: start ? { createdAt: { gte: start } } : undefined,
    }),
  ]);

  const statsByHelper = new Map<string, HelperStats>();
  for (const interaction of interactions) {
    const stats = statsByHelper.get(interaction.helperId) ?? {
      helperId: interaction.helperId,
      newcomersHelped: 0,
      replies: 0,
      firstReplies: 0,
    };
    stats.newcomersHelped += 1;
    stats.replies += interaction.replyCount;
    if (interaction.isFirstReply) stats.firstReplies += 1;
    statsByHelper.set(interaction.helperId, stats);
  }

  return {
    welcomeThreads,
    interactions: interactions.length,
    replies: interactions.reduce((total, row) => total + row.replyCount, 0),
    helpers: [...statsByHelper.values()]
      .sort(
        (a, b) =>
          b.newcomersHelped - a.newcomersHelped || b.replies - a.replies,
      )
      .slice(0, 10),
  };
}

async function getHelperLabels(client: WebClient, helpers: HelperStats[]) {
  const names = await Promise.all(
    helpers.map(async (helper) => {
      try {
        const result = await client.users.info({ user: helper.helperId });
        return (
          result.user?.profile?.display_name ||
          result.user?.real_name ||
          result.user?.name ||
          helper.helperId
        );
      } catch {
        return helper.helperId;
      }
    }),
  );

  const used = new Set<string>();
  return names.map((name, index) => {
    const base = name.trim().slice(0, 20) || helpers[index].helperId;
    let label = base;
    let suffix = 2;
    while (used.has(label)) {
      const ending = ` ${suffix++}`;
      label = `${base.slice(0, 20 - ending.length)}${ending}`;
    }
    used.add(label);
    return label;
  });
}

export async function postWelcomeChart(
  client: WebClient,
  period: WelcomeLeaderboardPeriod,
) {
  return withAdvisoryLock(
    `welcome-chart:${env.WELCOME_CHART_CHANNEL}:${period}`,
    async (tx) => {
      const chart = await getChartData(period);
      const labels = await getHelperLabels(client, chart.helpers);
      const periodLabel = period === "30d" ? "Past 30 Days" : "All Time";
      const text = chart.helpers.length
        ? `Welcome Leaderboard — ${periodLabel}: ${chart.helpers.map((helper, index) => `${index + 1}. ${labels[index]} (${helper.newcomersHelped})`).join(", ")}`
        : `No welcome helpers have been tracked for ${periodLabel.toLowerCase()}.`;
      const blocks = chart.helpers.length
        ? [
            {
              type: "data_visualization",
              title: `Welcome Leaderboard — ${periodLabel}`,
              chart: {
                type: "bar",
                series: [
                  {
                    name: "Newcomers Helped",
                    data: chart.helpers.map((helper, index) => ({
                      label: labels[index],
                      value: helper.newcomersHelped,
                    })),
                  },
                ],
                axis_config: {
                  categories: labels,
                  x_label: "Welcomers",
                  y_label: "Newcomers Helped",
                },
              },
            } as never,
          ]
        : undefined;

      const state = await tx.welcomeChartState.findUnique({
        where: {
          channelId_period: {
            channelId: env.WELCOME_CHART_CHANNEL,
            period,
          },
        },
      });
      let messageTs = state?.messageTs;

      if (messageTs) {
        try {
          await client.chat.update({
            channel: env.WELCOME_CHART_CHANNEL,
            ts: messageTs,
            text,
            blocks,
          });
        } catch (error) {
          const slackError = (error as { data?: { error?: string } }).data
            ?.error;
          if (
            slackError !== "message_not_found" &&
            slackError !== "cant_update_message"
          ) {
            throw error;
          }
          messageTs = undefined;
        }
      }

      if (!messageTs) {
        const message = await client.chat.postMessage({
          channel: env.WELCOME_CHART_CHANNEL,
          text,
          blocks,
        });
        if (!message.ts) {
          throw new Error("Slack did not return a chart message timestamp");
        }
        messageTs = message.ts;
      }

      await tx.welcomeChartState.upsert({
        where: {
          channelId_period: {
            channelId: env.WELCOME_CHART_CHANNEL,
            period,
          },
        },
        update: { messageTs },
        create: { channelId: env.WELCOME_CHART_CHANNEL, period, messageTs },
      });

      return { ...chart, messageTs, period };
    },
  );
}

export async function refreshWelcomeCharts(client: WebClient) {
  const charts = [];
  for (const period of ["all", "30d"] as const) {
    charts.push(await postWelcomeChart(client, period));
  }
  return charts;
}

async function chartCommand({
  ack,
  client,
}: SlackCommandMiddlewareArgs & AllMiddlewareArgs) {
  await ack();
  await refreshWelcomeCharts(client);
}

export default chartCommand;
