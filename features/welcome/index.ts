import type {
  App,
  SlackEventMiddlewareArgs,
  AllMiddlewareArgs,
} from "@slack/bolt";
import introListener from "./tracking/introListener.js";
import replyListener from "./tracking/replyListener.js";
import leaderboardCommand, {
  leaderboardPeriodAction,
} from "./leaderboard/leaderboardCommand.js";
import chartCommand from "./chart/chartCommand.js";
import goalCommand from "./goals/goalCommand.js";
import viewHelperThreads from "./leaderboard/threadsAction.js";

async function messageListener(
  args: SlackEventMiddlewareArgs<"message"> & AllMiddlewareArgs,
) {
  await introListener(args);
  await replyListener(args);
}

function register(app: App) {
  app.command("/xenia-welcome", leaderboardCommand);
  app.command("/xenia-welcome-chart", chartCommand);
  app.command("/xenia-welcome-setgoal", goalCommand);
  app.action("welcome_leaderboard_30d", leaderboardPeriodAction);
  app.action("welcome_leaderboard_all", leaderboardPeriodAction);
  app.action("view_helper_threads", viewHelperThreads);
  app.action("view_thread_link", async ({ ack }) => {
    await ack();
  });
}

export { messageListener, register };
