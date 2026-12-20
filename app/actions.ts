"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { DEMO_TEAM_ID } from "../lib/demo-team";
import { getDemoTeamToday } from "../lib/demo-team-time";
import { getCurrentDemoAccount } from "../lib/demo-session";
import { getPrismaClient } from "../lib/prisma";
import { canManageTaskArchive } from "../lib/task-archive";
import { buildAccessibleNotificationWhere } from "../lib/task-access";
import { prepareTaskCreation } from "../lib/task-creation";
import { prepareTaskDetailsUpdate } from "../lib/task-details";
import { prepareTaskComment } from "../lib/task-comments";
import { prepareTaskReassignment } from "../lib/task-reassignment";
import { prepareTaskStatusChange } from "../lib/task-status";
import {
  createDemoSessionToken,
  SESSION_MAX_AGE_SECONDS,
} from "../lib/demo-session-token";
import {
  DEMO_SESSION_COOKIE,
  getDemoSessionSecret,
} from "../lib/demo-session";

export async function loginDemoAccount(formData: FormData) {
  const userId = formData.get("userId");
  if (typeof userId !== "string" || !userId) {
    redirect("/?error=invalid-account");
  }

  const membership = await getPrismaClient().teamMembership.findUnique({
    where: {
      teamId_userId: {
        teamId: DEMO_TEAM_ID,
        userId,
      },
    },
    select: { userId: true },
  });

  if (!membership) {
    redirect("/?error=invalid-account");
  }

  const cookieStore = await cookies();
  cookieStore.set(
    DEMO_SESSION_COOKIE,
    createDemoSessionToken(membership.userId, getDemoSessionSecret()),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  );

  redirect("/");
}

export async function logoutDemoAccount() {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_SESSION_COOKIE);
  redirect("/");
}

function getFormString(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function createTask(formData: FormData) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to create a task.");
  }

  const submittedAssigneeUserId = getFormString(
    formData,
    "assigneeUserId",
  );
  const assigneeMembership =
    currentAccount.role === "lead" && submittedAssigneeUserId
      ? await getPrismaClient().teamMembership.findUnique({
          where: {
            teamId_userId: {
              teamId: DEMO_TEAM_ID,
              userId: submittedAssigneeUserId,
            },
          },
          select: { role: true },
        })
      : null;

  const prepared = prepareTaskCreation({
    actorId: currentAccount.id,
    actorRole: currentAccount.role,
    title: getFormString(formData, "title"),
    description: getFormString(formData, "description"),
    dueDate: getFormString(formData, "dueDate"),
    dueTime: getFormString(formData, "dueTime"),
    today: getDemoTeamToday(),
    submittedAssigneeUserId,
    assigneeMembershipRole: assigneeMembership?.role ?? null,
  });

  if (!prepared.ok) {
    redirect(`/?createError=${prepared.error}`);
  }

  const prisma = getPrismaClient();
  await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.create({
      data: {
        teamId: DEMO_TEAM_ID,
        title: prepared.task.title,
        description: prepared.task.description,
        dueDate: prepared.task.dueDate,
        dueTime: prepared.task.dueTime,
        createdByUserId: currentAccount.id,
        assignedToUserId: prepared.task.assignedToUserId,
        assignedByUserId: prepared.task.assignedByUserId,
      },
    });

    await transaction.taskEvent.create({
      data: {
        taskId: task.id,
        actorUserId: currentAccount.id,
        eventType: "task_created",
        newValue: {
          title: task.title,
          description: task.description,
          status: task.status,
          dueDate: task.dueDate?.toISOString() ?? null,
          dueTime: task.dueTime?.toISOString() ?? null,
          assignedToUserId: task.assignedToUserId,
          assignedByUserId: task.assignedByUserId,
        },
      },
    });

    if (prepared.task.assignmentNotificationRecipientId) {
      const assignmentEvent = await transaction.taskEvent.create({
        data: {
          taskId: task.id,
          actorUserId: currentAccount.id,
          eventType: "assignment_changed",
          newValue: {
            assignedToUserId: prepared.task.assignedToUserId,
          },
        },
      });

      await transaction.notification.create({
        data: {
          recipientUserId:
            prepared.task.assignmentNotificationRecipientId,
          taskEventId: assignmentEvent.id,
        },
      });
    }
  });

  revalidatePath("/");
  redirect("/?created=1");
}

export async function reassignTask(formData: FormData) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to reassign a task.");
  }

  const taskId = getFormString(formData, "taskId");
  const targetAssigneeUserId = getFormString(
    formData,
    "assigneeUserId",
  );
  const prisma = getPrismaClient();
  const result = await prisma.$transaction(async (transaction) => {
    const actorMembership = await transaction.teamMembership.findUnique({
      where: {
        teamId_userId: {
          teamId: DEMO_TEAM_ID,
          userId: currentAccount.id,
        },
      },
      select: { role: true },
    });

    if (!actorMembership || actorMembership.role !== "lead") {
      return { ok: false as const, error: "not-lead" };
    }

    const task = await transaction.task.findFirst({
      where: {
        id: taskId,
        teamId: DEMO_TEAM_ID,
        archivedAt: null,
      },
      select: {
        id: true,
        assignedToUserId: true,
        assignedByUserId: true,
      },
    });

    if (!task) {
      return { ok: false as const, error: "task-unavailable" };
    }

    const targetMembership = targetAssigneeUserId
      ? await transaction.teamMembership.findUnique({
          where: {
            teamId_userId: {
              teamId: DEMO_TEAM_ID,
              userId: targetAssigneeUserId,
            },
          },
          select: { role: true },
        })
      : null;

    const prepared = prepareTaskReassignment({
      actorId: currentAccount.id,
      actorRole: actorMembership.role,
      currentAssigneeUserId: task.assignedToUserId,
      targetAssigneeUserId,
      targetMembershipRole: targetMembership?.role ?? null,
    });
    if (!prepared.ok) {
      return prepared;
    }

    const update = await transaction.task.updateMany({
      where: {
        id: task.id,
        teamId: DEMO_TEAM_ID,
        archivedAt: null,
        assignedToUserId: task.assignedToUserId,
        assignedByUserId: task.assignedByUserId,
      },
      data: {
        assignedToUserId: prepared.newAssigneeUserId,
        assignedByUserId: prepared.newAssignerUserId,
      },
    });

    if (update.count !== 1) {
      return { ok: false as const, error: "task-changed" };
    }

    const assignmentEvent = await transaction.taskEvent.create({
      data: {
        taskId: task.id,
        actorUserId: currentAccount.id,
        eventType: "assignment_changed",
        oldValue: {
          assignedToUserId: prepared.oldAssigneeUserId,
          assignedByUserId: task.assignedByUserId,
        },
        newValue: {
          assignedToUserId: prepared.newAssigneeUserId,
          assignedByUserId: prepared.newAssignerUserId,
        },
      },
    });

    await transaction.notification.create({
      data: {
        recipientUserId: prepared.notificationRecipientId,
        taskEventId: assignmentEvent.id,
      },
    });

    return { ok: true as const };
  });

  if (!result.ok) {
    redirect(`/?reassignmentError=${result.error}`);
  }

  revalidatePath("/");
  redirect("/?reassigned=1");
}

export async function updateTaskStatus(formData: FormData) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to update a task.");
  }

  const taskId = getFormString(formData, "taskId");
  const requestedStatus = getFormString(formData, "status");
  const prisma = getPrismaClient();
  const result = await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.findFirst({
      where: {
        id: taskId,
        teamId: DEMO_TEAM_ID,
        archivedAt: null,
      },
      select: {
        id: true,
        status: true,
        assignedToUserId: true,
      },
    });

    if (!task) {
      return { ok: false as const, error: "task-unavailable" };
    }

    const prepared = prepareTaskStatusChange({
      actorId: currentAccount.id,
      assigneeUserId: task.assignedToUserId,
      currentStatus: task.status,
      requestedStatus,
    });
    if (!prepared.ok) {
      return prepared;
    }

    const update = await transaction.task.updateMany({
      where: {
        id: task.id,
        teamId: DEMO_TEAM_ID,
        assignedToUserId: currentAccount.id,
        archivedAt: null,
        status: prepared.oldStatus,
      },
      data: { status: prepared.newStatus },
    });

    if (update.count !== 1) {
      return { ok: false as const, error: "task-changed" };
    }

    await transaction.taskEvent.create({
      data: {
        taskId: task.id,
        actorUserId: currentAccount.id,
        eventType: "status_changed",
        oldValue: { status: prepared.oldStatus },
        newValue: { status: prepared.newStatus },
      },
    });

    return { ok: true as const };
  });

  if (!result.ok) {
    redirect(`/?statusError=${result.error}`);
  }

  revalidatePath("/");
  redirect("/?statusUpdated=1");
}

export async function updateTaskDetails(formData: FormData) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to edit a task.");
  }

  const taskId = getFormString(formData, "taskId");
  const prisma = getPrismaClient();
  const result = await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.findFirst({
      where: {
        id: taskId,
        teamId: DEMO_TEAM_ID,
        archivedAt: null,
      },
      select: {
        id: true,
        createdByUserId: true,
        title: true,
        description: true,
        dueDate: true,
        dueTime: true,
      },
    });

    if (!task) {
      return { ok: false as const, error: "task-unavailable" };
    }

    const prepared = prepareTaskDetailsUpdate({
      actorId: currentAccount.id,
      creatorUserId: task.createdByUserId,
      current: {
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
      },
      title: getFormString(formData, "title"),
      description: getFormString(formData, "description"),
      dueDate: getFormString(formData, "dueDate"),
      dueTime: getFormString(formData, "dueTime"),
    });
    if (!prepared.ok) {
      return prepared;
    }

    const update = await transaction.task.updateMany({
      where: {
        id: task.id,
        teamId: DEMO_TEAM_ID,
        createdByUserId: currentAccount.id,
        archivedAt: null,
        title: prepared.oldDetails.title,
        description: prepared.oldDetails.description,
        dueDate: prepared.oldDetails.dueDate,
        dueTime: prepared.oldDetails.dueTime,
      },
      data: prepared.newDetails,
    });

    if (update.count !== 1) {
      return { ok: false as const, error: "task-changed" };
    }

    await transaction.taskEvent.create({
      data: {
        taskId: task.id,
        actorUserId: currentAccount.id,
        eventType: "details_changed",
        oldValue: {
          title: prepared.oldDetails.title,
          description: prepared.oldDetails.description,
          dueDate: prepared.oldDetails.dueDate?.toISOString() ?? null,
          dueTime: prepared.oldDetails.dueTime?.toISOString() ?? null,
        },
        newValue: {
          title: prepared.newDetails.title,
          description: prepared.newDetails.description,
          dueDate: prepared.newDetails.dueDate?.toISOString() ?? null,
          dueTime: prepared.newDetails.dueTime?.toISOString() ?? null,
        },
      },
    });

    return { ok: true as const };
  });

  if (!result.ok) {
    redirect(`/?detailsError=${result.error}`);
  }

  revalidatePath("/");
  redirect("/?detailsUpdated=1");
}

type TaskArchiveAction = "archive" | "restore";

async function changeTaskArchiveState(
  formData: FormData,
  action: TaskArchiveAction,
) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to archive or restore a task.");
  }

  const taskId = getFormString(formData, "taskId");
  const prisma = getPrismaClient();
  const result = await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.findFirst({
      where: {
        id: taskId,
        teamId: DEMO_TEAM_ID,
        archivedAt: action === "archive" ? null : { not: null },
      },
      select: {
        id: true,
        createdByUserId: true,
        assignedByUserId: true,
        archivedAt: true,
        archivedByUserId: true,
      },
    });

    if (!task) {
      return { ok: false as const, error: "task-unavailable" };
    }

    if (
      !canManageTaskArchive({
        actorId: currentAccount.id,
        actorRole: currentAccount.role,
        creatorUserId: task.createdByUserId,
        assignedByUserId: task.assignedByUserId,
      })
    ) {
      return { ok: false as const, error: "not-authorized" };
    }

    const changedAt = action === "archive" ? new Date() : null;
    const update = await transaction.task.updateMany({
      where: {
        id: task.id,
        teamId: DEMO_TEAM_ID,
        archivedAt: task.archivedAt,
        archivedByUserId: task.archivedByUserId,
      },
      data:
        action === "archive"
          ? {
              archivedAt: changedAt,
              archivedByUserId: currentAccount.id,
            }
          : { archivedAt: null, archivedByUserId: null },
    });

    if (update.count !== 1) {
      return { ok: false as const, error: "task-changed" };
    }

    await transaction.taskEvent.create({
      data: {
        taskId: task.id,
        actorUserId: currentAccount.id,
        eventType: action === "archive" ? "archived" : "restored",
        oldValue: {
          archivedAt: task.archivedAt?.toISOString() ?? null,
          archivedByUserId: task.archivedByUserId,
        },
        newValue:
          action === "archive"
            ? {
                archivedAt: changedAt?.toISOString() ?? null,
                archivedByUserId: currentAccount.id,
              }
            : { archivedAt: null, archivedByUserId: null },
      },
    });

    return { ok: true as const };
  });

  if (!result.ok) {
    redirect(`/?archiveError=${result.error}`);
  }

  revalidatePath("/");
  redirect(`/?archiveUpdated=${action === "archive" ? "archived" : "restored"}`);
}

export async function archiveTask(formData: FormData) {
  await changeTaskArchiveState(formData, "archive");
}

export async function restoreTask(formData: FormData) {
  await changeTaskArchiveState(formData, "restore");
}

export async function addTaskComment(formData: FormData) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to comment on a task.");
  }

  const taskId = getFormString(formData, "taskId");
  const body = getFormString(formData, "body");
  const prisma = getPrismaClient();
  const result = await prisma.$transaction(async (transaction) => {
    const task = await transaction.task.findFirst({
      where: {
        id: taskId,
        teamId: DEMO_TEAM_ID,
      },
      select: {
        id: true,
        createdByUserId: true,
        assignedToUserId: true,
        assignedByUserId: true,
        archivedAt: true,
      },
    });

    if (!task) {
      return { ok: false as const, error: "task-unavailable" };
    }

    const prepared = prepareTaskComment({
      actorId: currentAccount.id,
      actorRole: currentAccount.role,
      creatorUserId: task.createdByUserId,
      assigneeUserId: task.assignedToUserId,
      assignedByUserId: task.assignedByUserId,
      archived: task.archivedAt !== null,
      body,
    });
    if (!prepared.ok) {
      return prepared;
    }

    const comment = await transaction.comment.create({
      data: {
        taskId: task.id,
        authorUserId: currentAccount.id,
        body: prepared.body,
      },
    });

    const commentEvent = await transaction.taskEvent.create({
      data: {
        taskId: task.id,
        actorUserId: currentAccount.id,
        eventType: "comment_added",
        newValue: { commentId: comment.id },
      },
    });

    if (prepared.notificationRecipientIds.length > 0) {
      await transaction.notification.createMany({
        data: prepared.notificationRecipientIds.map((recipientUserId) => ({
          recipientUserId,
          taskEventId: commentEvent.id,
        })),
      });
    }

    return { ok: true as const };
  });

  if (!result.ok) {
    redirect(`/?commentError=${result.error}`);
  }

  revalidatePath("/");
  redirect("/?commentAdded=1");
}

export async function markNotificationRead(formData: FormData) {
  const currentAccount = await getCurrentDemoAccount();
  if (!currentAccount) {
    throw new Error("You must be signed in to update notifications.");
  }

  const notificationId = getFormString(formData, "notificationId");
  const update = await getPrismaClient().notification.updateMany({
    where: {
      id: notificationId,
      readAt: null,
      ...buildAccessibleNotificationWhere({
        teamId: DEMO_TEAM_ID,
        userId: currentAccount.id,
        role: currentAccount.role,
      }),
    },
    data: { readAt: new Date() },
  });

  if (update.count !== 1) {
    redirect("/?notificationError=notification-unavailable");
  }

  revalidatePath("/");
  redirect("/?notificationRead=1");
}
