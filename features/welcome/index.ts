import type {
  App,
  SlackEventMiddlewareArgs,
  AllMiddlewareArgs,
} from "@slack/bolt";
import introListener from "./introListener.js";
import replyListener from "./replyListener.js";
import leaderboardCommand, {
  leaderboardPeriodAction,
} from "./leaderboardCommand.js";
import chartCommand from "./chartCommand.js";
import goalCommand from "./goalCommand.js";
import viewHelperThreads from "./threadsAction.js";

async function messageListener(
  args: SlackEventMiddlewareArgs<"message"> & AllMiddlewareArgs,
) {
  await introListener(args);
  await replyListener(args);
}

function register(app: App) {
  app.command("/xenia-welcome", leaderboardCommand);
  app.command("/xenia-welcome-chart", chartCommand);
  app.command("/welcome-setgoal", goalCommand);
  app.action("welcome_leaderboard_30d", leaderboardPeriodAction);
  app.action("welcome_leaderboard_all", leaderboardPeriodAction);
  app.action("view_helper_threads", viewHelperThreads);
  app.action("view_thread_link", async ({ ack }) => {
    await ack();
  });
}

export { messageListener, register };
