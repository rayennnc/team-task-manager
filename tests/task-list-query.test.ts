import assert from "node:assert/strict";
import test from "node:test";
import {
  buildArchivedTaskListWhere,
  buildTaskListWhere,
} from "../lib/task-list-query";

const teamId = "team-1";
const memberId = "member-1";
const anotherMemberId = "member-2";

test("members only see tasks they created or are assigned to", () => {
  assert.deepEqual(
    buildTaskListWhere({
      teamId,
      userId: memberId,
      role: "member",
    }),
    {
      teamId,
      archivedAt: null,
      OR: [
        { createdByUserId: memberId },
        { assignedToUserId: memberId },
      ],
    },
  );
});

test("leads can see all team tasks and narrow by status and assignee", () => {
  assert.deepEqual(
    buildTaskListWhere({
      teamId,
      userId: "lead-1",
      role: "lead",
      status: "in_progress",
      assigneeUserId: anotherMemberId,
    }),
    {
      teamId,
      archivedAt: null,
      status: "in_progress",
      assignedToUserId: anotherMemberId,
    },
  );
});

test("every role excludes archived tasks and members cannot filter into another assignee's tasks", () => {
  assert.deepEqual(
    buildTaskListWhere({
      teamId,
      userId: memberId,
      role: "member",
      assigneeUserId: anotherMemberId,
    }),
    {
      teamId,
      archivedAt: null,
      OR: [
        { createdByUserId: memberId },
        { assignedToUserId: memberId },
      ],
    },
  );
});

test("members only see archived tasks they created", () => {
  assert.deepEqual(
    buildArchivedTaskListWhere({
      teamId,
      userId: memberId,
      role: "member",
    }),
    {
      teamId,
      archivedAt: { not: null },
      OR: [{ createdByUserId: memberId }],
    },
  );
});

test("leads see archived tasks they created or most recently assigned", () => {
  assert.deepEqual(
    buildArchivedTaskListWhere({
      teamId,
      userId: "lead-1",
      role: "lead",
    }),
    {
      teamId,
      archivedAt: { not: null },
      OR: [
        { createdByUserId: "lead-1" },
        { assignedByUserId: "lead-1" },
      ],
    },
  );
});
