import assert from "node:assert/strict";
import test from "node:test";
import { prepareTaskDetailsUpdate } from "../lib/task-details";

const current = {
  title: "Original title",
  description: "Original description",
  dueDate: new Date("2026-11-30T00:00:00.000Z"),
  dueTime: new Date("1970-01-01T09:00:00.000Z"),
};

const updateInput = {
  actorId: "creator-1",
  creatorUserId: "creator-1",
  current,
  title: "  Updated title  ",
  description: "  Updated description  ",
  dueDate: "2026-12-01",
  dueTime: "10:30",
};

test("the task creator can update details and due date/time", () => {
  const result = prepareTaskDetailsUpdate(updateInput);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.oldDetails.title, "Original title");
    assert.equal(result.newDetails.title, "Updated title");
    assert.equal(result.newDetails.description, "Updated description");
    assert.equal(result.newDetails.dueDate?.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(result.newDetails.dueTime?.toISOString(), "1970-01-01T10:30:00.000Z");
  }
});

test("a user other than the task creator cannot update details", () => {
  assert.deepEqual(
    prepareTaskDetailsUpdate({
      ...updateInput,
      actorId: "another-user",
    }),
    { ok: false, error: "not-creator" },
  );
});

test("task details updates validate due date and time together", () => {
  assert.deepEqual(
    prepareTaskDetailsUpdate({
      ...updateInput,
      dueDate: "",
      dueTime: "10:30",
    }),
    { ok: false, error: "due-time-requires-date" },
  );
});

test("unchanged task details do not produce an update", () => {
  assert.deepEqual(
    prepareTaskDetailsUpdate({
      ...updateInput,
      title: current.title,
      description: current.description,
      dueDate: "2026-11-30",
      dueTime: "09:00",
    }),
    { ok: false, error: "unchanged" },
  );
});
