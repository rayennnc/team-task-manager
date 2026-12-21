import assert from "node:assert/strict";
import test from "node:test";
import { formatTaskActivity } from "../lib/task-activity";

test("activity formatting describes status changes with before and after values", () => {
  assert.deepEqual(
    formatTaskActivity(
      {
        eventType: "status_changed",
        oldValue: { status: "to_do" },
        newValue: { status: "in_progress" },
      },
      {},
    ),
    {
      message: "changed the status",
      changes: [
        { label: "Status", oldValue: "To do", newValue: "In progress" },
      ],
    },
  );
});

test("activity formatting resolves assignee IDs to team member names", () => {
  assert.deepEqual(
    formatTaskActivity(
      {
        eventType: "assignment_changed",
        oldValue: { assignedToUserId: "member-1" },
        newValue: { assignedToUserId: "member-2" },
      },
      { "member-1": "Member One", "member-2": "Member Two" },
    ),
    {
      message: "reassigned the task",
      changes: [
        { label: "Assignee", oldValue: "Member One", newValue: "Member Two" },
      ],
    },
  );
});

test("comment events are excluded from the user-visible activity timeline", () => {
  assert.equal(
    formatTaskActivity(
      {
        eventType: "comment_added",
        oldValue: null,
        newValue: { commentId: "comment-1" },
      },
      {},
    ),
    null,
  );
});
