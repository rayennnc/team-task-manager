import { prepareTaskDue } from "./task-due";

type TaskDetails = {
  title: string;
  description: string;
  dueDate: Date | null;
  dueTime: Date | null;
};

type PrepareTaskDetailsUpdateInput = {
  actorId: string;
  creatorUserId: string;
  current: TaskDetails;
  title: string;
  description: string;
  dueDate: string;
  dueTime: string;
};

type PrepareTaskDetailsUpdateResult =
  | { ok: true; oldDetails: TaskDetails; newDetails: TaskDetails }
  | {
      ok: false;
      error:
        | "not-creator"
        | "invalid-title"
        | "invalid-due-date"
        | "invalid-due-time"
        | "due-time-requires-date"
        | "unchanged";
    };

export function prepareTaskDetailsUpdate({
  actorId,
  creatorUserId,
  current,
  title: rawTitle,
  description,
  dueDate: dueDateValue,
  dueTime: dueTimeValue,
}: PrepareTaskDetailsUpdateInput): PrepareTaskDetailsUpdateResult {
  if (actorId !== creatorUserId) {
    return { ok: false, error: "not-creator" };
  }

  const title = rawTitle.trim();
  if (!title) {
    return { ok: false, error: "invalid-title" };
  }

  const due = prepareTaskDue(dueDateValue, dueTimeValue);
  if (!due.ok) {
    return due;
  }

  const newDetails = {
    title,
    description: description.trim(),
    dueDate: due.dueDate,
    dueTime: due.dueTime,
  };
  if (
    current.title === newDetails.title &&
    current.description === newDetails.description &&
    current.dueDate?.getTime() === newDetails.dueDate?.getTime() &&
    current.dueTime?.getTime() === newDetails.dueTime?.getTime()
  ) {
    return { ok: false, error: "unchanged" };
  }

  return { ok: true, oldDetails: current, newDetails };
}
