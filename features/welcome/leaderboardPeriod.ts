export type WelcomeLeaderboardPeriod = "30d" | "all";

export function getWelcomePeriodStart(
  period: WelcomeLeaderboardPeriod,
  now = new Date(),
) {
  return period === "30d"
    ? new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    : undefined;
}
