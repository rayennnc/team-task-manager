import type { TaskEventType } from "../app/generated/prisma/enums";

type ActivityEvent = {
  eventType: TaskEventType;
  oldValue: unknown;
  newValue: unknown;
};

type ActivityChange = {
  label: string;
  oldValue: string;
  newValue: string;
};

type TaskActivityPresentation = {
  message: string;
  changes: ActivityChange[];
};

function asObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function getDisplayValue(
  value: unknown,
  field: string,
  userNames: Record<string, string>,
) {
  if (value === null || value === undefined || value === "") {
    return "Not set";
  }

  if (field === "assignedToUserId") {
    return typeof value === "string"
      ? userNames[value] ?? "Unknown team member"
      : "Unknown team member";
  }

  if (field === "status") {
    switch (value) {
      case "to_do":
        return "To do";
      case "in_progress":
        return "In progress";
      case "done":
        return "Done";
    }
  }

  if (
    (field === "dueDate" || field === "dueTime") &&
    typeof value === "string"
  ) {
    return field === "dueDate" ? value.slice(0, 10) : value.slice(11, 16);
  }

  return typeof value === "string" ? value : "Updated";
}

function changesForFields(
  oldValues: Record<string, unknown>,
  newValues: Record<string, unknown>,
  fields: Array<{ key: string; label: string }>,
  userNames: Record<string, string>,
): ActivityChange[] {
  return fields.flatMap(({ key, label }) => {
    const oldValue = oldValues[key];
    const newValue = newValues[key];
    const oldDisplayValue = getDisplayValue(oldValue, key, userNames);
    const newDisplayValue = getDisplayValue(newValue, key, userNames);
    if (oldDisplayValue === newDisplayValue) {
      return [];
    }

    return [{
      label,
      oldValue: oldDisplayValue,
      newValue: newDisplayValue,
    }];
  });
}

export function formatTaskActivity(
  event: ActivityEvent,
  userNames: Record<string, string>,
): TaskActivityPresentation | null {
  const oldValues = asObject(event.oldValue);
  const newValues = asObject(event.newValue);

  switch (event.eventType) {
    case "task_created":
      return {
        message: "created this task",
        changes: changesForFields(
          {},
          newValues,
          [
            { key: "title", label: "Title" },
            { key: "status", label: "Status" },
            { key: "assignedToUserId", label: "Assignee" },
            { key: "dueDate", label: "Due date" },
            { key: "dueTime", label: "Due time" },
          ],
          userNames,
        ),
      };
    case "assignment_changed":
      return {
        message: oldValues.assignedToUserId
          ? "reassigned the task"
          : "assigned the task",
        changes: changesForFields(
          oldValues,
          newValues,
          [{ key: "assignedToUserId", label: "Assignee" }],
          userNames,
        ),
      };
    case "status_changed":
      return {
        message: "changed the status",
        changes: changesForFields(
          oldValues,
          newValues,
          [{ key: "status", label: "Status" }],
          userNames,
        ),
      };
    case "details_changed":
      return {
        message: "updated task details",
        changes: changesForFields(
          oldValues,
          newValues,
          [
            { key: "title", label: "Title" },
            { key: "description", label: "Description" },
            { key: "dueDate", label: "Due date" },
            { key: "dueTime", label: "Due time" },
          ],
          userNames,
        ),
      };
    case "archived":
      return { message: "archived this task", changes: [] };
    case "restored":
      return { message: "restored this task", changes: [] };
    case "comment_added":
      return null;
  }
}
