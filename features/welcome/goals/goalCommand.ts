import type {
  AllMiddlewareArgs,
  SlackCommandMiddlewareArgs,
} from "@slack/bolt";
import type { WebClient } from "@slack/web-api";
import { getPrisma } from "../../../utils/index.js";

const CONGRATS_GIF =
  "https://media.giphy.com/media/26tOZ42Mg6pbTUPHW/giphy.gif";

export function parseWelcomeGoal(text: string) {
  const input = text.trim();
  if (!/^\d+$/.test(input)) return undefined;

  const target = Number(input);
  return Number.isSafeInteger(target) && target >= 1 && target <= 100_000
    ? target
    : undefined;
}

export async function checkWelcomeGoal(client: WebClient, userId: string) {
  const prisma = getPrisma();

  const goal = await prisma.welcomeGoal.findUnique({ where: { userId } });
  if (!goal || goal.notifiedAt) return false;

  const helped = await prisma.welcomeInteraction.count({
    where: { helperId: userId },
  });
  if (helped < goal.target) return false;

  const claim = await prisma.welcomeGoal.updateMany({
    where: { userId, target: goal.target, notifiedAt: null },
    data: { notifiedAt: new Date() },
  });
  if (claim.count === 0) return false;

  try {
    const dm = await client.conversations.open({ users: userId });
    if (!dm.channel?.id) throw new Error("Slack did not return a DM channel");

    await client.chat.postMessage({
      channel: dm.channel.id,
      text: `🎉 You hit your welcome goal of ${goal.target}! You've helped ${helped} newcomers.`,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `🎉 *You hit your welcome goal of ${goal.target}!*\nYou've now helped *${helped} newcomers*. Thank you for making everyone feel welcome! 💚`,
          },
        },
        {
          type: "image",
          image_url: CONGRATS_GIF,
          alt_text: "Celebration fireworks",
        },
      ],
    });
  } catch (error) {
    await prisma.welcomeGoal.updateMany({
      where: { userId, target: goal.target },
      data: { notifiedAt: null },
    });
    throw error;
  }

  return true;
}

export async function checkAllWelcomeGoals(client: WebClient) {
  const goals = await getPrisma().welcomeGoal.findMany({
    where: { notifiedAt: null },
    select: { userId: true },
  });
  const failures: unknown[] = [];
  for (const goal of goals) {
    try {
      await checkWelcomeGoal(client, goal.userId);
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length > 0) {
    throw new AggregateError(failures, "Some welcome goal checks failed");
  }
}

async function goalCommand({
  ack,
  body,
  client,
  respond,
}: SlackCommandMiddlewareArgs & AllMiddlewareArgs) {
  const target = parseWelcomeGoal(body.text);
  if (!target) {
    await ack({
      response_type: "ephemeral",
      text: "Use `/welcome-setgoal <number>` with a goal between 1 and 100,000, for example `/welcome-setgoal 25`.",
    });
    return;
  }

  await ack();

  const prisma = getPrisma();
  await prisma.$transaction(async (tx) => {
    await tx.welcomeGoal.createMany({
      data: { userId: body.user_id, target },
      skipDuplicates: true,
    });
    await tx.welcomeGoal.updateMany({
      where: { userId: body.user_id, target: { not: target } },
      data: { target, notifiedAt: null },
    });
  });
  const helped = await prisma.welcomeInteraction.count({
    where: { helperId: body.user_id },
  });

  await respond({
    response_type: "ephemeral",
    text: `Your welcome goal is now *${target} newcomers*. You're currently at *${helped}*.`,
  });
  await checkWelcomeGoal(client, body.user_id);
}

export default goalCommand;
