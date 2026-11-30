import { TaskStatus } from "../app/generated/prisma/enums";

type PrepareTaskStatusChangeInput = {
  actorId: string;
  assigneeUserId: string;
  currentStatus: TaskStatus;
  requestedStatus: string;
};

type PrepareTaskStatusChangeResult =
  | {
      ok: true;
      oldStatus: TaskStatus;
      newStatus: TaskStatus;
    }
  | {
      ok: false;
      error: "not-assignee" | "invalid-status" | "unchanged";
    };

export function prepareTaskStatusChange({
  actorId,
  assigneeUserId,
  currentStatus,
  requestedStatus,
}: PrepareTaskStatusChangeInput): PrepareTaskStatusChangeResult {
  if (actorId !== assigneeUserId) {
    return { ok: false, error: "not-assignee" };
  }

  const newStatus = Object.values(TaskStatus).find(
    (status) => status === requestedStatus,
  );
  if (!newStatus) {
    return { ok: false, error: "invalid-status" };
  }

  if (newStatus === currentStatus) {
    return { ok: false, error: "unchanged" };
  }

  return {
    ok: true,
    oldStatus: currentStatus,
    newStatus,
  };
}
