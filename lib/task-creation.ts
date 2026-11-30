import type { TeamRole } from "../app/generated/prisma/enums";

type CreateTaskInput = {
  actorId: string;
  actorRole: TeamRole;
  title: string;
  description: string;
  dueDate: string;
  dueTime: string;
  submittedAssigneeUserId: string;
  assigneeMembershipRole: TeamRole | null;
};

type PreparedTask = {
  title: string;
  description: string;
  dueDate: Date | null;
  dueTime: Date | null;
  assignedToUserId: string;
  assignedByUserId: string | null;
  assignmentNotificationRecipientId: string | null;
};

type PrepareTaskResult =
  | { ok: true; task: PreparedTask }
  | {
      ok: false;
      error:
        | "invalid-title"
        | "invalid-due-date"
        | "due-time-requires-date"
        | "invalid-due-time"
        | "assignee-required"
        | "invalid-assignee";
    };

function parseDueDate(value: string) {
  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? undefined
    : date;
}

function parseDueTime(value: string) {
  if (!value) {
    return null;
  }

  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return undefined;
  }

  return new Date(`1970-01-01T${value}:00.000Z`);
}

export function prepareTaskCreation(
  input: CreateTaskInput,
): PrepareTaskResult {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: "invalid-title" };
  }

  const dueDate = parseDueDate(input.dueDate);
  if (dueDate === undefined) {
    return { ok: false, error: "invalid-due-date" };
  }

  const dueTime = parseDueTime(input.dueTime);
  if (dueTime === undefined) {
    return { ok: false, error: "invalid-due-time" };
  }

  if (!dueDate && dueTime) {
    return { ok: false, error: "due-time-requires-date" };
  }

  if (input.actorRole === "member") {
    return {
      ok: true,
      task: {
        title,
        description: input.description.trim(),
        dueDate,
        dueTime,
        assignedToUserId: input.actorId,
        assignedByUserId: null,
        assignmentNotificationRecipientId: null,
      },
    };
  }

  if (!input.submittedAssigneeUserId) {
    return { ok: false, error: "assignee-required" };
  }

  if (
    input.assigneeMembershipRole !== "member" ||
    input.submittedAssigneeUserId === input.actorId
  ) {
    return { ok: false, error: "invalid-assignee" };
  }

  return {
    ok: true,
    task: {
      title,
      description: input.description.trim(),
      dueDate,
      dueTime,
      assignedToUserId: input.submittedAssigneeUserId,
      assignedByUserId: input.actorId,
      assignmentNotificationRecipientId: input.submittedAssigneeUserId,
    },
  };
}
