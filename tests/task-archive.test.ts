import assert from "node:assert/strict";
import test from "node:test";
import {
  canManageTaskArchive,
  requiresArchiveConfirmation,
} from "../lib/task-archive";

test("task creators can archive and restore their tasks", () => {
  assert.equal(
    canManageTaskArchive({
      actorId: "member-1",
      actorRole: "member",
      creatorUserId: "member-1",
      assignedByUserId: "lead-1",
    }),
    true,
  );
});

test("only the lead who last assigned a task can manage its archive state", () => {
  assert.equal(
    canManageTaskArchive({
      actorId: "lead-1",
      actorRole: "lead",
      creatorUserId: "member-1",
      assignedByUserId: "lead-1",
    }),
    true,
  );
  assert.equal(
    canManageTaskArchive({
      actorId: "lead-2",
      actorRole: "lead",
      creatorUserId: "member-1",
      assignedByUserId: "lead-1",
    }),
    false,
  );
});

test("assignees and other members cannot manage another user's task archive state", () => {
  assert.equal(
    canManageTaskArchive({
      actorId: "member-2",
      actorRole: "member",
      creatorUserId: "member-1",
      assignedByUserId: "lead-1",
    }),
    false,
  );
  assert.equal(
    canManageTaskArchive({
      actorId: "lead-1",
      actorRole: "member",
      creatorUserId: "member-2",
      assignedByUserId: "lead-1",
    }),
    false,
  );
});

test("unfinished tasks require confirmation before archiving but completed tasks do not", () => {
  assert.equal(requiresArchiveConfirmation("to_do"), true);
  assert.equal(requiresArchiveConfirmation("in_progress"), true);
  assert.equal(requiresArchiveConfirmation("done"), false);
});
