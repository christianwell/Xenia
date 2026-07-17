function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

try {
  process.loadEnvFile();
} catch (e) {}

const nodeEnv = process.env.NODE_ENV || "production";
if (
  nodeEnv !== "development" &&
  nodeEnv !== "production" &&
  nodeEnv !== "test"
) {
  throw new Error("NODE_ENV must be development, production, or test");
}

const welcomeChannel = requireEnv("WELCOME_CHANNEL");

export const env = {
  SLACK_SIGNING_SECRET: requireEnv("SLACK_SIGNING_SECRET"),
  SLACK_BOT_TOKEN: requireEnv("SLACK_BOT_TOKEN"),
  SLACK_APP_TOKEN: process.env.SLACK_APP_TOKEN,
  WELCOME_CHANNEL: welcomeChannel,
  WELCOME_CHART_CHANNEL: requireEnv("WELCOME_CHART_CHANNEL"),
  DATABASE_URL: requireEnv("DATABASE_URL"),
  PORT: process.env.PORT,
  NODE_ENV: nodeEnv,
  DEV_CHANNEL: process.env.DEV_CHANNEL || welcomeChannel,
};
