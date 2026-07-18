import type { WebClient } from "@slack/web-api";
import { env, getPrisma } from "../../../utils/index.js";
import {
  rebuildWelcomeInteractions,
  withWelcomeThreadLock,
} from "./welcomeInteractions.js";

type SlackMessage = {
  type?: string;
  subtype?: string;
  user?: string;
  ts?: string;
  thread_ts?: string;
  reply_count?: number;
  latest_reply?: string;
};

export function isTrackableMessage(
  message: SlackMessage,
): message is SlackMessage & {
  user: string;
  ts: string;
} {
  return (
    message.type === "message" &&
    !message.subtype &&
    Boolean(message.user) &&
    Boolean(message.ts)
  );
}

async function getThreadReplies(client: WebClient, threadTs: string) {
  const replies: SlackMessage[] = [];
  let cursor: string | undefined;

  do {
    const result = await client.conversations.replies({
      channel: env.WELCOME_CHANNEL,
      ts: threadTs,
      limit: 200,
      cursor,
    });
    replies.push(...((result.messages ?? []) as SlackMessage[]));
    cursor = result.response_metadata?.next_cursor || undefined;
  } while (cursor);

  return replies;
}

async function syncThread(client: WebClient, root: SlackMessage) {
  if (!isTrackableMessage(root)) return false;
  if (root.thread_ts && root.thread_ts !== root.ts) return false;

  const prisma = getPrisma();
  const replyCount = root.reply_count ?? 0;
  const latestReplyTs = root.latest_reply ?? null;
  const existing = await prisma.welcomeThread.findUnique({
    where: { threadTs: root.ts },
  });

  const alreadyCurrent =
    existing?.historySyncedAt &&
    existing.replyIdentitiesSyncedAt &&
    existing.historyReplyCount === replyCount &&
    existing.historyLatestReplyTs === latestReplyTs;

  if (alreadyCurrent) {
    if (existing.newcomerId !== root.user) {
      await prisma.welcomeThread.update({
        where: { threadTs: root.ts },
        data: { newcomerId: root.user },
      });
    }
    return false;
  }

  await withWelcomeThreadLock(root.ts, async (tx) => {
    // Hold the same lock used by live events while taking the Slack snapshot so
    // a reply cannot be inserted into the database and then removed as stale.
    const replies = await getThreadReplies(client, root.ts);
    const userIds = new Set([root.user]);
    const trackedReplies: { ts: string; helperId: string; createdAt: Date }[] =
      [];

    for (const reply of replies) {
      if (!isTrackableMessage(reply)) continue;
      if (reply.ts === root.ts || reply.thread_ts !== root.ts) continue;
      userIds.add(reply.user);
      if (reply.user === root.user) continue;
      trackedReplies.push({
        ts: reply.ts,
        helperId: reply.user,
        createdAt: new Date(Number(reply.ts) * 1000),
      });
    }

    await tx.user.createMany({
      data: [...userIds].map((id) => ({ id })),
      skipDuplicates: true,
    });
    await tx.welcomeThread.upsert({
      where: { threadTs: root.ts },
      update: {
        newcomerId: root.user,
      },
      create: {
        threadTs: root.ts,
        newcomerId: root.user,
        createdAt: new Date(Number(root.ts) * 1000),
      },
    });

    await tx.welcomeReply.deleteMany({
      where: {
        threadTs: root.ts,
        ts: trackedReplies.length
          ? { notIn: trackedReplies.map((reply) => reply.ts) }
          : undefined,
      },
    });
    await tx.welcomeReply.createMany({
      data: trackedReplies.map((reply) => ({
        ...reply,
        threadTs: root.ts,
      })),
      skipDuplicates: true,
    });
    await rebuildWelcomeInteractions(tx, root.ts);
    await tx.welcomeThread.update({
      where: { threadTs: root.ts },
      data: {
        historyReplyCount: replyCount,
        historyLatestReplyTs: latestReplyTs,
        historySyncedAt: new Date(),
        replyIdentitiesSyncedAt: new Date(),
      },
    });
  });

  return true;
}

export async function syncWelcomeThread(client: WebClient, threadTs: string) {
  const result = await client.conversations.replies({
    channel: env.WELCOME_CHANNEL,
    ts: threadTs,
    limit: 1,
  });
  const root = result.messages?.[0] as SlackMessage | undefined;
  return root ? syncThread(client, root) : false;
}

export async function syncWelcomeHistory(client: WebClient) {
  let cursor: string | undefined;
  let scanned = 0;
  let updated = 0;

  do {
    const result = await client.conversations.history({
      channel: env.WELCOME_CHANNEL,
      limit: 200,
      cursor,
    });

    for (const message of (result.messages ?? []) as SlackMessage[]) {
      scanned += 1;
      if (await syncThread(client, message)) updated += 1;
    }

    cursor = result.response_metadata?.next_cursor || undefined;
  } while (cursor);

  return { scanned, updated };
}
