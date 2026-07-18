import type { SlackEventMiddlewareArgs, AllMiddlewareArgs } from "@slack/bolt";
import { env, getPrisma, upsertUser } from "../../../utils/index.js";

async function introListener({
  payload,
  client,
}: SlackEventMiddlewareArgs<"message"> & AllMiddlewareArgs) {
  if (!payload || payload.type !== "message" || !("user" in payload)) return;
  if (payload.channel !== env.WELCOME_CHANNEL) return;
  if (payload.subtype) return;
  if (payload.thread_ts && payload.thread_ts !== payload.ts) return;

  const { user, ts } = payload;
  if (!user) return;

  const prisma = getPrisma();

  await upsertUser(client, prisma, user);

  await prisma.welcomeThread.upsert({
    where: { threadTs: ts },
    update: {},
    create: {
      threadTs: ts,
      newcomerId: user,
      createdAt: new Date(Number(ts) * 1000),
    },
  });
}

export default introListener;
