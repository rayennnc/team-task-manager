import type { Prisma } from "../app/generated/prisma/client";
import type { TaskStatus, TeamRole } from "../app/generated/prisma/enums";

type TaskListQuery = {
  teamId: string;
  userId: string;
  role: TeamRole;
  status?: TaskStatus;
  assigneeUserId?: string;
};

export function buildTaskListWhere({
  teamId,
  userId,
  role,
  status,
  assigneeUserId,
}: TaskListQuery): Prisma.TaskWhereInput {
  return {
    teamId,
    archivedAt: null,
    ...(role === "member"
      ? {
          OR: [{ createdByUserId: userId }, { assignedToUserId: userId }],
        }
      : {}),
    ...(status ? { status } : {}),
    ...(role === "lead" && assigneeUserId
      ? { assignedToUserId: assigneeUserId }
      : {}),
  };
}
