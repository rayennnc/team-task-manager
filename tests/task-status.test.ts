import assert from "node:assert/strict";
import test from "node:test";
import { TaskStatus } from "../app/generated/prisma/enums";
import { prepareTaskStatusChange } from "../lib/task-status";

const taskState = {
  actorId: "member-1",
  assigneeUserId: "member-1",
  currentStatus: TaskStatus.to_do,
  requestedStatus: TaskStatus.done,
};

test("the current assignee can change a task status", () => {
  assert.deepEqual(prepareTaskStatusChange(taskState), {
    ok: true,
    oldStatus: TaskStatus.to_do,
    newStatus: TaskStatus.done,
  });
});

test("a non-assignee cannot change a task status", () => {
  assert.deepEqual(
    prepareTaskStatusChange({
      ...taskState,
      actorId: "member-2",
    }),
    { ok: false, error: "not-assignee" },
  );
});

test("rejects unknown and unchanged statuses", () => {
  assert.deepEqual(
    prepareTaskStatusChange({
      ...taskState,
      requestedStatus: "invalid",
    }),
    { ok: false, error: "invalid-status" },
  );
  assert.deepEqual(
    prepareTaskStatusChange({
      ...taskState,
      requestedStatus: TaskStatus.to_do,
    }),
    { ok: false, error: "unchanged" },
  );
});
