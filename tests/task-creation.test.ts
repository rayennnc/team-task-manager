import assert from "node:assert/strict";
import test from "node:test";
import { prepareTaskCreation } from "../lib/task-creation";

const memberInput = {
  actorId: "member-1",
  actorRole: "member" as const,
  title: "  Prepare demo  ",
  description: "  ",
  dueDate: "",
  dueTime: "",
  today: "2026-11-30",
  submittedAssigneeUserId: "member-2",
  assigneeMembershipRole: null,
};

test("members can only create tasks assigned to themselves without assignment notifications", () => {
  const result = prepareTaskCreation(memberInput);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.task.title, "Prepare demo");
    assert.equal(result.task.assignedToUserId, "member-1");
    assert.equal(result.task.assignedByUserId, null);
    assert.equal(result.task.assignmentNotificationRecipientId, null);
  }
});

test("leads may assign tasks only to another team member and notify that assignee", () => {
  const result = prepareTaskCreation({
    ...memberInput,
    actorId: "lead-1",
    actorRole: "lead",
    submittedAssigneeUserId: "member-2",
    assigneeMembershipRole: "member",
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.task.assignedToUserId, "member-2");
    assert.equal(result.task.assignedByUserId, "lead-1");
    assert.equal(result.task.assignmentNotificationRecipientId, "member-2");
  }
});

test("leads cannot assign tasks to a non-member or themselves", () => {
  const nonMember = prepareTaskCreation({
    ...memberInput,
    actorId: "lead-1",
    actorRole: "lead",
    submittedAssigneeUserId: "outside-user",
    assigneeMembershipRole: null,
  });
  const self = prepareTaskCreation({
    ...memberInput,
    actorId: "lead-1",
    actorRole: "lead",
    submittedAssigneeUserId: "lead-1",
    assigneeMembershipRole: "lead",
  });

  assert.deepEqual(nonMember, { ok: false, error: "invalid-assignee" });
  assert.deepEqual(self, { ok: false, error: "invalid-assignee" });
});

test("due time requires a valid due date", () => {
  const result = prepareTaskCreation({
    ...memberInput,
    dueTime: "09:30",
  });

  assert.deepEqual(result, { ok: false, error: "due-time-requires-date" });
});

test("rejects due dates before the team's current date", () => {
  const result = prepareTaskCreation({
    ...memberInput,
    dueDate: "2026-11-29",
  });

  assert.deepEqual(result, { ok: false, error: "past-due-date" });
});

test("rejects impossible due dates and accepts a valid date with a due time", () => {
  const impossibleDate = prepareTaskCreation({
    ...memberInput,
    dueDate: "2026-02-30",
  });
  const validDateAndTime = prepareTaskCreation({
    ...memberInput,
    dueDate: "2026-11-30",
    dueTime: "09:30",
  });

  assert.deepEqual(impossibleDate, { ok: false, error: "invalid-due-date" });
  assert.equal(validDateAndTime.ok, true);
  if (validDateAndTime.ok) {
    assert.equal(validDateAndTime.task.dueDate?.toISOString(), "2026-11-30T00:00:00.000Z");
    assert.equal(validDateAndTime.task.dueTime?.toISOString(), "1970-01-01T09:30:00.000Z");
  }
});
