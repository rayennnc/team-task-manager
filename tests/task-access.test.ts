import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAccessibleNotificationWhere,
  buildAccessibleTaskWhere,
} from "../lib/task-access";

const teamId = "team-1";
const memberId = "member-1";

test("members can access active tasks they created or are assigned to and archived tasks they created", () => {
  assert.deepEqual(
    buildAccessibleTaskWhere({
      teamId,
      userId: memberId,
      role: "member",
    }),
    {
      teamId,
      OR: [
        {
          archivedAt: null,
          OR: [
            { createdByUserId: memberId },
            { assignedToUserId: memberId },
          ],
        },
        {
          archivedAt: { not: null },
          OR: [{ createdByUserId: memberId }],
        },
      ],
    },
  );
});

test("leads can access every active task and archived tasks they created or last assigned", () => {
  assert.deepEqual(
    buildAccessibleTaskWhere({
      teamId,
      userId: "lead-1",
      role: "lead",
    }),
    {
      teamId,
      OR: [
        { archivedAt: null },
        {
          archivedAt: { not: null },
          OR: [
            { createdByUserId: "lead-1" },
            { assignedByUserId: "lead-1" },
          ],
        },
      ],
    },
  );
});

test("inbox queries restrict notifications to the recipient and currently accessible tasks", () => {
  assert.deepEqual(
    buildAccessibleNotificationWhere({
      teamId,
      userId: memberId,
      role: "member",
    }),
    {
      recipientUserId: memberId,
      taskEvent: {
        is: {
          task: {
            is: buildAccessibleTaskWhere({
              teamId,
              userId: memberId,
              role: "member",
            }),
          },
        },
      },
    },
  );
});
