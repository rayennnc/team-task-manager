import type { Prisma } from "../app/generated/prisma/client";
import type { TeamRole } from "../app/generated/prisma/enums";

type TaskAccessQuery = {
  teamId: string;
  userId: string;
  role: TeamRole;
};

export function buildAccessibleTaskWhere({
  teamId,
  userId,
  role,
}: TaskAccessQuery): Prisma.TaskWhereInput {
  const archivedTaskAccess: Prisma.TaskWhereInput[] = [
    { createdByUserId: userId },
  ];
  if (role === "lead") {
    archivedTaskAccess.push({ assignedByUserId: userId });
  }

  return {
    teamId,
    OR: [
      {
        archivedAt: null,
        ...(role === "member"
          ? {
              OR: [
                { createdByUserId: userId },
                { assignedToUserId: userId },
              ],
            }
          : {}),
      },
      {
        archivedAt: { not: null },
        OR: archivedTaskAccess,
      },
    ],
  };
}

export function buildAccessibleNotificationWhere({
  teamId,
  userId,
  role,
}: TaskAccessQuery): Prisma.NotificationWhereInput {
  return {
    recipientUserId: userId,
    taskEvent: {
      is: {
        task: {
          is: buildAccessibleTaskWhere({ teamId, userId, role }),
        },
      },
    },
  };
}
