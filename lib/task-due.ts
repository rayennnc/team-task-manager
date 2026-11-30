type PreparedTaskDue =
  | {
      ok: true;
      dueDate: Date | null;
      dueTime: Date | null;
    }
  | {
      ok: false;
      error:
        | "invalid-due-date"
        | "invalid-due-time"
        | "due-time-requires-date";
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

export function prepareTaskDue(
  dueDateValue: string,
  dueTimeValue: string,
): PreparedTaskDue {
  const dueDate = parseDueDate(dueDateValue);
  if (dueDate === undefined) {
    return { ok: false, error: "invalid-due-date" };
  }

  const dueTime = parseDueTime(dueTimeValue);
  if (dueTime === undefined) {
    return { ok: false, error: "invalid-due-time" };
  }

  if (!dueDate && dueTime) {
    return { ok: false, error: "due-time-requires-date" };
  }

  return { ok: true, dueDate, dueTime };
}
