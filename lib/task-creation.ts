import type { TeamRole } from "../app/generated/prisma/enums";
import { prepareTaskDue } from "./task-due";

type CreateTaskInput = {
  actorId: string;
  actorRole: TeamRole;
  title: string;
  description: string;
  dueDate: string;
  dueTime: string;
  today: string;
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
        | "past-due-date"
        | "assignee-required"
        | "invalid-assignee";
    };

export function prepareTaskCreation(
  input: CreateTaskInput,
): PrepareTaskResult {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, error: "invalid-title" };
  }

  const due = prepareTaskDue(input.dueDate, input.dueTime);
  if (!due.ok) {
    return due;
  }

  if (due.dueDate && due.dueDate.toISOString().slice(0, 10) < input.today) {
    return { ok: false, error: "past-due-date" };
  }

  if (input.actorRole === "member") {
    return {
      ok: true,
      task: {
        title,
        description: input.description.trim(),
        dueDate: due.dueDate,
        dueTime: due.dueTime,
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
      dueDate: due.dueDate,
      dueTime: due.dueTime,
      assignedToUserId: input.submittedAssigneeUserId,
      assignedByUserId: input.actorId,
      assignmentNotificationRecipientId: input.submittedAssigneeUserId,
    },
  };
}
