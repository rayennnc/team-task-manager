import type { TeamRole } from "../app/generated/prisma/enums";

type PrepareTaskReassignmentInput = {
  actorId: string;
  actorRole: TeamRole;
  currentAssigneeUserId: string;
  targetAssigneeUserId: string;
  targetMembershipRole: TeamRole | null;
};

type PrepareTaskReassignmentResult =
  | {
      ok: true;
      oldAssigneeUserId: string;
      newAssigneeUserId: string;
      newAssignerUserId: string;
      notificationRecipientId: string;
    }
  | {
      ok: false;
      error: "not-lead" | "invalid-assignee" | "unchanged";
    };

export function prepareTaskReassignment({
  actorId,
  actorRole,
  currentAssigneeUserId,
  targetAssigneeUserId,
  targetMembershipRole,
}: PrepareTaskReassignmentInput): PrepareTaskReassignmentResult {
  if (actorRole !== "lead") {
    return { ok: false, error: "not-lead" };
  }

  if (
    !targetAssigneeUserId ||
    targetMembershipRole !== "member"
  ) {
    return { ok: false, error: "invalid-assignee" };
  }

  if (targetAssigneeUserId === currentAssigneeUserId) {
    return { ok: false, error: "unchanged" };
  }

  return {
    ok: true,
    oldAssigneeUserId: currentAssigneeUserId,
    newAssigneeUserId: targetAssigneeUserId,
    newAssignerUserId: actorId,
    notificationRecipientId: targetAssigneeUserId,
  };
}
