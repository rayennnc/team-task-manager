import type { TeamRole } from "../app/generated/prisma/enums";
import { canManageTaskArchive } from "./task-archive";

type PrepareTaskCommentInput = {
  actorId: string;
  actorRole: TeamRole;
  creatorUserId: string;
  assigneeUserId: string;
  assignedByUserId: string | null;
  archived: boolean;
  body: string;
};

type PrepareTaskCommentResult =
  | {
      ok: true;
      body: string;
      notificationRecipientIds: string[];
    }
  | { ok: false; error: "invalid-comment" | "not-authorized" };

export function prepareTaskComment(
  input: PrepareTaskCommentInput,
): PrepareTaskCommentResult {
  const body = input.body.trim();
  if (!body) {
    return { ok: false, error: "invalid-comment" };
  }

  const canAccessTask = input.archived
    ? canManageTaskArchive({
        actorId: input.actorId,
        actorRole: input.actorRole,
        creatorUserId: input.creatorUserId,
        assignedByUserId: input.assignedByUserId,
      })
    : input.actorRole === "lead" ||
      input.actorId === input.creatorUserId ||
      input.actorId === input.assigneeUserId;

  if (!canAccessTask) {
    return { ok: false, error: "not-authorized" };
  }

  const notificationRecipientIds = [
    ...new Set([input.creatorUserId, input.assigneeUserId]),
  ].filter((recipientId) => recipientId !== input.actorId);

  return { ok: true, body, notificationRecipientIds };
}
