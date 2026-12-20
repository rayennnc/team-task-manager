import assert from "node:assert/strict";
import test from "node:test";
import { prepareTaskComment } from "../lib/task-comments";

const task = {
  actorId: "member-1",
  actorRole: "member" as const,
  creatorUserId: "member-1",
  assigneeUserId: "member-2",
  assignedByUserId: "lead-1",
  archived: false,
  body: "  Looks good  ",
};

test("a member with task access can comment and notifies the other participant", () => {
  assert.deepEqual(prepareTaskComment(task), {
    ok: true,
    body: "Looks good",
    notificationRecipientIds: ["member-2"],
  });
});

test("the current assignee can comment on an active task", () => {
  assert.deepEqual(
    prepareTaskComment({
      ...task,
      actorId: "member-2",
    }),
    {
      ok: true,
      body: "Looks good",
      notificationRecipientIds: ["member-1"],
    },
  );
});

test("a lead can comment on any active team task", () => {
  assert.deepEqual(
    prepareTaskComment({
      ...task,
      actorId: "lead-2",
      actorRole: "lead",
      creatorUserId: "member-1",
    }),
    {
      ok: true,
      body: "Looks good",
      notificationRecipientIds: ["member-1", "member-2"],
    },
  );
});

test("members without task access cannot comment", () => {
  assert.deepEqual(
    prepareTaskComment({
      ...task,
      actorId: "member-3",
    }),
    { ok: false, error: "not-authorized" },
  );
});

test("archived tasks allow comments only from their creator or last assigning lead", () => {
  assert.equal(
    prepareTaskComment({
      ...task,
      actorId: "member-2",
      archived: true,
    }).ok,
    false,
  );
  assert.equal(
    prepareTaskComment({
      ...task,
      actorId: "member-1",
      archived: true,
    }).ok,
    true,
  );
  assert.equal(
    prepareTaskComment({
      ...task,
      actorId: "lead-1",
      actorRole: "lead",
      archived: true,
    }).ok,
    true,
  );
  assert.equal(
    prepareTaskComment({
      ...task,
      actorId: "lead-2",
      actorRole: "lead",
      archived: true,
    }).ok,
    false,
  );
});

test("notification recipients are deduplicated and exclude the commenter", () => {
  assert.deepEqual(
    prepareTaskComment({
      ...task,
      creatorUserId: "member-1",
      assigneeUserId: "member-1",
    }),
    {
      ok: true,
      body: "Looks good",
      notificationRecipientIds: [],
    },
  );
  assert.deepEqual(
    prepareTaskComment({
      ...task,
      actorId: "lead-2",
      actorRole: "lead",
      creatorUserId: "member-2",
      assigneeUserId: "member-2",
    }),
    {
      ok: true,
      body: "Looks good",
      notificationRecipientIds: ["member-2"],
    },
  );
});

test("blank comments are rejected", () => {
  assert.deepEqual(
    prepareTaskComment({ ...task, body: "   \n " }),
    { ok: false, error: "invalid-comment" },
  );
});
