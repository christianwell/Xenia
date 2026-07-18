import type { Prisma } from "../../../generated/prisma/client.js";
import { withAdvisoryLock } from "../../../utils/index.js";

type WelcomeReplyRow = {
  ts: string;
  helperId: string;
  createdAt: Date;
};

export function summarizeWelcomeReplies(replies: WelcomeReplyRow[]) {
  const sorted = [...replies].sort(
    (a, b) =>
      a.createdAt.getTime() - b.createdAt.getTime() || a.ts.localeCompare(b.ts),
  );
  const firstHelperId = sorted[0]?.helperId;
  const helpers = new Map<
    string,
    { helperId: string; firstReplyAt: Date; replyCount: number }
  >();

  for (const reply of sorted) {
    const helper = helpers.get(reply.helperId);
    if (helper) {
      helper.replyCount += 1;
    } else {
      helpers.set(reply.helperId, {
        helperId: reply.helperId,
        firstReplyAt: reply.createdAt,
        replyCount: 1,
      });
    }
  }

  return [...helpers.values()].map((helper) => ({
    ...helper,
    isFirstReply: helper.helperId === firstHelperId,
  }));
}

export async function rebuildWelcomeInteractions(
  tx: Prisma.TransactionClient,
  threadTs: string,
) {
  const replies = await tx.welcomeReply.findMany({
    where: { threadTs },
    orderBy: [{ createdAt: "asc" }, { ts: "asc" }],
  });
  const summaries = summarizeWelcomeReplies(replies);

  await tx.welcomeInteraction.deleteMany({ where: { threadTs } });
  await tx.welcomeInteraction.createMany({
    data: summaries.map((summary) => ({
      threadTs,
      ...summary,
    })),
  });
}

export async function withWelcomeThreadLock<T>(
  threadTs: string,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return withAdvisoryLock(`welcome-thread:${threadTs}`, operation);
}
