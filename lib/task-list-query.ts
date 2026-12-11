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

export function buildArchivedTaskListWhere({
  teamId,
  userId,
  role,
}: Pick<TaskListQuery, "teamId" | "userId" | "role">): Prisma.TaskWhereInput {
  return {
    teamId,
    archivedAt: { not: null },
    OR: [
      { createdByUserId: userId },
      ...(role === "lead" ? [{ assignedByUserId: userId }] : []),
    ],
  };
}
