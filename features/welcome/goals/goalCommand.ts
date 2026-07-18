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
  const prisma = getPrisma();
  const target = parseWelcomeGoal(body.text);

  if (!target) {
    const goal = await prisma.welcomeGoal.findUnique({
      where: { userId: body.user_id },
    });
    if (!goal) {
      await ack({
        response_type: "ephemeral",
        text: "Use `/xenia-welcome-setgoal <number>` with a goal between 1 and 100,000, for example `/xenia-welcome-setgoal 25`.",
      });
      return;
    }

    const helped = await prisma.welcomeInteraction.count({
      where: { helperId: body.user_id },
    });
    await ack({
      response_type: "ephemeral",
      text: `Your welcome goal is *${goal.target} newcomers*. You're currently at *${helped}*. Use \`/xenia-welcome-setgoal <number>\` with a number between 1 and 100,000 to change it.`,
    });
    return;
  }

  const helped = await prisma.welcomeInteraction.count({
    where: { helperId: body.user_id },
  });
  if (target <= helped) {
    await ack({
      response_type: "ephemeral",
      text: `You've already helped *${helped} newcomers*, so a goal of *${target}* is already met. Set a higher number to make it count.`,
    });
    return;
  }

  await ack();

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

  await respond({
    response_type: "ephemeral",
    text: `Your welcome goal is now *${target} newcomers*. You're currently at *${helped}*.`,
  });
  await checkWelcomeGoal(client, body.user_id);
}

export default goalCommand;
