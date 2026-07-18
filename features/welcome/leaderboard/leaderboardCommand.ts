import type {
  BlockAction,
  SlackActionMiddlewareArgs,
  SlackCommandMiddlewareArgs,
  AllMiddlewareArgs,
} from "@slack/bolt";
import { getPrisma } from "../../../utils/index.js";
import { buildLeaderboardView } from "./leaderboardModal.js";
import {
  getWelcomePeriodStart,
  type WelcomeLeaderboardPeriod,
} from "../welcomePeriod.js";

async function getLeaderboard(period: WelcomeLeaderboardPeriod) {
  const start = getWelcomePeriodStart(period);
  const rows = await getPrisma().welcomeInteraction.groupBy({
    by: ["helperId"],
    where: start ? { firstReplyAt: { gte: start } } : undefined,
    _count: { threadTs: true },
    orderBy: { _count: { threadTs: "desc" } },
    take: 10,
  });

  return rows.map((row) => ({
    helperId: row.helperId,
    count: row._count.threadTs,
  }));
}

async function leaderboardCommand({
  ack,
  body,
  client,
}: SlackCommandMiddlewareArgs & AllMiddlewareArgs) {
  await ack();

  const period = "30d";
  const ranked = await getLeaderboard(period);

  await client.views.open({
    trigger_id: body.trigger_id,
    view: buildLeaderboardView(ranked, period),
  });
}

async function leaderboardPeriodAction({
  ack,
  body,
  client,
}: SlackActionMiddlewareArgs<BlockAction> & AllMiddlewareArgs) {
  await ack();

  const actionId = body.actions[0]?.action_id;
  const period: WelcomeLeaderboardPeriod =
    actionId === "welcome_leaderboard_all" ? "all" : "30d";
  const ranked = await getLeaderboard(period);
  if (!body.view) return;

  await client.views.update({
    view_id: body.view.id,
    hash: body.view.hash,
    view: buildLeaderboardView(ranked, period),
  });
}

export { leaderboardPeriodAction };
export default leaderboardCommand;
