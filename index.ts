import { App, SlackEventMiddlewareArgs, AllMiddlewareArgs } from "@slack/bolt";
import { receiver, startExpressServer } from "./endpoints/index.js";
import { features } from "./features/index.js";
import { refreshWelcomeCharts } from "./features/welcome/chart/chartCommand.js";
import { checkAllWelcomeGoals } from "./features/welcome/goals/goalCommand.js";
import { syncWelcomeHistory } from "./features/welcome/tracking/historySync.js";
import { env } from "./utils/index.js";

const CHART_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

const isDevMode = env.NODE_ENV === "development";
const devChannel = env.DEV_CHANNEL;

const app = new App({
  token: env.SLACK_BOT_TOKEN,
  signingSecret: env.SLACK_SIGNING_SECRET,
  receiver: isDevMode ? undefined : receiver,
  socketMode: isDevMode,
  appToken: env.SLACK_APP_TOKEN,
  port: Number(env.PORT) || 3000,
});

for (const feature of features) {
  if (feature.register) {
    feature.register(app);
  }
}

type MessageListener = (
  args: SlackEventMiddlewareArgs<"message"> & AllMiddlewareArgs,
) => Promise<void>;

const messageListeners: MessageListener[] = features
  .filter(
    (f): f is typeof f & { messageListener: MessageListener } =>
      "messageListener" in f,
  )
  .map((f) => f.messageListener);

app.event("message", async (args) => {
  const { body } = args;
  const { event } = body;
  if (!event || event.type !== "message") return;
  const { channel } = event;

  if (isDevMode && channel !== devChannel) return;

  await Promise.all(messageListeners.map((listener) => listener(args)));
});

const port = env.PORT || 3000;

async function start() {
  if (isDevMode) {
    startExpressServer();
  }

  await app.start(port);
  app.logger.info(`Bolt is running on port ${port}`);

  app.logger.info("Syncing welcome channel history in the background...");
  void syncWelcomeHistory(app.client)
    .then((history) => {
      app.logger.info(
        `Welcome history synced: ${history.scanned} messages scanned, ${history.updated} threads updated`,
      );
    })
    .catch((error) => {
      app.logger.error(
        "Welcome history sync failed; live tracking is still active",
        error,
      );
    });

  try {
    await checkAllWelcomeGoals(app.client);
  } catch (error) {
    app.logger.error("Welcome goal check failed", error);
  }

  const refreshChart = async () => {
    try {
      const charts = await refreshWelcomeCharts(app.client);
      app.logger.info(
        `Welcome charts updated at messages ${charts.map((chart) => chart.messageTs).join(", ")}`,
      );
    } catch (error) {
      app.logger.error("Welcome chart update failed", error);
    }
  };

  await refreshChart();
  setInterval(refreshChart, CHART_REFRESH_INTERVAL_MS);
}

start().catch((error) => {
  app.logger.error("Failed to start Xenia", error);
  process.exitCode = 1;
});
