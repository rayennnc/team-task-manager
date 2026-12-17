import assert from "node:assert/strict";
import test from "node:test";
import { prepareTaskReassignment } from "../lib/task-reassignment";

const reassignmentInput = {
  actorId: "lead-1",
  actorRole: "lead" as const,
  currentAssigneeUserId: "member-1",
  targetAssigneeUserId: "member-2",
  targetMembershipRole: "member" as const,
};

test("a lead can reassign an active task and notify the new assignee", () => {
  assert.deepEqual(prepareTaskReassignment(reassignmentInput), {
    ok: true,
    oldAssigneeUserId: "member-1",
    newAssigneeUserId: "member-2",
    newAssignerUserId: "lead-1",
    notificationRecipientId: "member-2",
  });
});

test("members cannot reassign tasks", () => {
  assert.deepEqual(
    prepareTaskReassignment({
      ...reassignmentInput,
      actorRole: "member",
    }),
    { ok: false, error: "not-lead" },
  );
});

test("only team members can be selected as the new assignee", () => {
  assert.deepEqual(
    prepareTaskReassignment({
      ...reassignmentInput,
      targetMembershipRole: null,
    }),
    { ok: false, error: "invalid-assignee" },
  );
  assert.deepEqual(
    prepareTaskReassignment({
      ...reassignmentInput,
      targetMembershipRole: "lead",
    }),
    { ok: false, error: "invalid-assignee" },
  );
});

test("reassigning to the current assignee is rejected", () => {
  assert.deepEqual(
    prepareTaskReassignment({
      ...reassignmentInput,
      targetAssigneeUserId: reassignmentInput.currentAssigneeUserId,
    }),
    { ok: false, error: "unchanged" },
  );
});
