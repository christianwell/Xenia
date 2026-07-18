import type { SlackEventMiddlewareArgs, AllMiddlewareArgs } from "@slack/bolt";
import { env, getPrisma, upsertUser } from "../../../utils/index.js";
import { checkWelcomeGoal } from "../goals/goalCommand.js";
import { syncWelcomeThread } from "./historySync.js";
import {
  rebuildWelcomeInteractions,
  withWelcomeThreadLock,
} from "./welcomeInteractions.js";

async function replyListener({
  payload,
  client,
  logger,
}: SlackEventMiddlewareArgs<"message"> & AllMiddlewareArgs) {
  if (!payload || payload.type !== "message" || !("user" in payload)) return;
  if (payload.channel !== env.WELCOME_CHANNEL) return;
  if (payload.subtype) return;
  if (!payload.thread_ts || payload.thread_ts === payload.ts) return;

  const { user, ts, thread_ts } = payload;
  if (!user) return;

  const prisma = getPrisma();

  let thread = await prisma.welcomeThread.findUnique({
    where: { threadTs: thread_ts },
  });
  if (!thread?.replyIdentitiesSyncedAt) {
    await syncWelcomeThread(client, thread_ts);
    thread = await prisma.welcomeThread.findUnique({
      where: { threadTs: thread_ts },
    });
  }
  if (!thread?.replyIdentitiesSyncedAt) return;
  if (thread.newcomerId === user) return;

  await upsertUser(client, prisma, user);

  await withWelcomeThreadLock(thread_ts, async (tx) => {
    const inserted = await tx.welcomeReply.createMany({
      data: {
        ts,
        threadTs: thread_ts,
        helperId: user,
        createdAt: new Date(Number(ts) * 1000),
      },
      skipDuplicates: true,
    });
    if (inserted.count === 0) return;

    await rebuildWelcomeInteractions(tx, thread_ts);
  });

  try {
    await checkWelcomeGoal(client, user);
  } catch (error) {
    logger.error(`Failed to check welcome goal for ${user}`, error);
  }
}

export default replyListener;
