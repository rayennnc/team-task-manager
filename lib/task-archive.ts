import type {
  TaskStatus,
  TeamRole,
} from "../app/generated/prisma/enums";

type CanManageTaskArchiveInput = {
  actorId: string;
  actorRole: TeamRole;
  creatorUserId: string;
  assignedByUserId: string | null;
};

export function canManageTaskArchive({
  actorId,
  actorRole,
  creatorUserId,
  assignedByUserId,
}: CanManageTaskArchiveInput) {
  return (
    actorId === creatorUserId ||
    (actorRole === "lead" && actorId === assignedByUserId)
  );
}

export function requiresArchiveConfirmation(status: TaskStatus) {
  return status !== "done";
}
