import { connection } from "next/server";
import {
  createTask,
  loginDemoAccount,
  logoutDemoAccount,
  reassignTask,
  restoreTask,
  updateTaskDetails,
  updateTaskStatus,
} from "./actions";
import { ArchiveTaskControl } from "./archive-task-control";
import { DEMO_TEAM_ID } from "../lib/demo-team";
import { getDemoTeamToday } from "../lib/demo-team-time";
import { getCurrentDemoAccount } from "../lib/demo-session";
import { getPrismaClient } from "../lib/prisma";
import {
  buildArchivedTaskListWhere,
  buildTaskListWhere,
} from "../lib/task-list-query";
import { buildAccessibleNotificationWhere } from "../lib/task-access";
import { canManageTaskArchive } from "../lib/task-archive";
import { TaskStatus } from "./generated/prisma/enums";
import { NotificationInbox } from "./notification-inbox";
import { TaskActivity } from "./task-activity";
import { TaskComments } from "./task-comments";

const taskStatuses = [
  { value: TaskStatus.to_do, label: "To do" },
  { value: TaskStatus.in_progress, label: "In progress" },
  { value: TaskStatus.done, label: "Done" },
] as const;

type HomeProps = {
  searchParams: Promise<{
    error?: string | string[];
    status?: string | string[];
    assignee?: string | string[];
    created?: string | string[];
    createError?: string | string[];
    statusUpdated?: string | string[];
    statusError?: string | string[];
    detailsUpdated?: string | string[];
    detailsError?: string | string[];
    archiveUpdated?: string | string[];
    archiveError?: string | string[];
    reassigned?: string | string[];
    reassignmentError?: string | string[];
    commentAdded?: string | string[];
    commentError?: string | string[];
    notificationRead?: string | string[];
    notificationError?: string | string[];
  }>;
};

function getSingleValue(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

const createTaskErrors: Record<string, string> = {
  "invalid-title": "Enter a task title.",
  "invalid-due-date": "Enter a valid due date.",
  "past-due-date": "Choose today or a future date.",
  "due-time-requires-date": "Choose a due date before adding a due time.",
  "invalid-due-time": "Enter a valid due time.",
  "assignee-required": "Choose a team member for this task.",
  "invalid-assignee": "The selected assignee is not a team member.",
};

const taskStatusErrors: Record<string, string> = {
  "task-unavailable": "This task is unavailable.",
  "not-assignee": "Only the current assignee can change this task's status.",
  "invalid-status": "Choose a valid task status.",
  unchanged: "This task already has that status.",
  "task-changed": "The task changed while you were updating it. Try again.",
};

const taskDetailsErrors: Record<string, string> = {
  "task-unavailable": "This task is unavailable.",
  "not-creator": "Only the task creator can edit its details.",
  "invalid-title": "Enter a task title.",
  "invalid-due-date": "Enter a valid due date.",
  "invalid-due-time": "Enter a valid due time.",
  "due-time-requires-date": "Choose a due date before adding a due time.",
  unchanged: "No task details were changed.",
  "task-changed": "The task changed while you were editing it. Try again.",
};

const taskArchiveErrors: Record<string, string> = {
  "task-unavailable": "This task is unavailable.",
  "not-authorized":
    "Only the task creator or the lead who last assigned it can archive or restore this task.",
  "task-changed": "The task changed while you were updating it. Try again.",
};

const taskReassignmentErrors: Record<string, string> = {
  "task-unavailable": "This active task is unavailable.",
  "not-lead": "Only team leads can reassign tasks.",
  "invalid-assignee": "Choose a member of this team.",
  unchanged: "Choose someone other than the current assignee.",
  "task-changed": "The task changed while you were updating it. Try again.",
};

const taskCommentErrors: Record<string, string> = {
  "task-unavailable": "This task is unavailable.",
  "not-authorized": "You cannot comment on this task.",
  "invalid-comment": "Enter a comment before posting.",
};

const notificationErrors: Record<string, string> = {
  "notification-unavailable": "This notification is unavailable.",
};

function formatDueDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatDueTime(time: Date) {
  return time.toISOString().slice(11, 16);
}

export default async function Home({ searchParams }: HomeProps) {
  await connection();
  const teamToday = getDemoTeamToday();

  const [query, currentAccount, memberships, team] = await Promise.all([
    searchParams,
    getCurrentDemoAccount(),
    getPrismaClient().teamMembership.findMany({
      where: { teamId: DEMO_TEAM_ID },
      select: {
        role: true,
        user: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
      orderBy: { user: { displayName: "asc" } },
    }),
    getPrismaClient().team.findUnique({
      where: { id: DEMO_TEAM_ID },
      select: { name: true },
    }),
  ]);
  const {
    error,
    status,
    assignee,
    created,
    createError,
    statusUpdated,
    statusError,
    detailsUpdated,
    detailsError,
    archiveUpdated,
    archiveError,
    reassigned,
    reassignmentError,
    commentAdded,
    commentError,
    notificationRead,
    notificationError,
  } = query;

  if (!team) {
    throw new Error(
      "Demo team is missing. Run `npx prisma db seed` to create demo accounts.",
    );
  }

  const taskCreated = getSingleValue(created) === "1";
  const createTaskError = getSingleValue(createError);
  const taskStatusUpdated = getSingleValue(statusUpdated) === "1";
  const taskStatusError = getSingleValue(statusError);
  const taskDetailsUpdated = getSingleValue(detailsUpdated) === "1";
  const taskDetailsError = getSingleValue(detailsError);
  const taskArchiveUpdated = getSingleValue(archiveUpdated);
  const taskArchiveError = getSingleValue(archiveError);
  const taskReassigned = getSingleValue(reassigned) === "1";
  const taskReassignmentError = getSingleValue(reassignmentError);
  const taskCommentAdded = getSingleValue(commentAdded) === "1";
  const taskCommentError = getSingleValue(commentError);
  const taskNotificationRead = getSingleValue(notificationRead) === "1";
  const taskNotificationError = getSingleValue(notificationError);
  const selectedStatus = taskStatuses.find(
    (taskStatus) => taskStatus.value === getSingleValue(status),
  )?.value;

  const selectedAssignee =
    currentAccount?.role === "lead"
      ? memberships.find(
          ({ user }) => user.id === getSingleValue(assignee),
        )?.user.id
      : undefined;
  const teamMemberNames = Object.fromEntries(
    memberships.map(({ user }) => [user.id, user.displayName]),
  );

  const [tasks, archivedTasks, notifications, unreadNotificationCount] =
    currentAccount
      ? await Promise.all([
        getPrismaClient().task.findMany({
          where: buildTaskListWhere({
            teamId: DEMO_TEAM_ID,
            userId: currentAccount.id,
            role: currentAccount.role,
            status: selectedStatus,
            assigneeUserId: selectedAssignee,
          }),
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            dueDate: true,
            dueTime: true,
            createdAt: true,
            createdByUserId: true,
            assignedToUserId: true,
            assignedByUserId: true,
            creator: { select: { displayName: true } },
            assignee: { select: { displayName: true } },
            assigner: { select: { displayName: true } },
            comments: {
              select: {
                id: true,
                body: true,
                createdAt: true,
                author: { select: { displayName: true } },
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            },
            events: {
              where: { eventType: { not: "comment_added" } },
              select: {
                id: true,
                eventType: true,
                oldValue: true,
                newValue: true,
                createdAt: true,
                actor: { select: { displayName: true } },
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            },
          },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        }),
        getPrismaClient().task.findMany({
          where: buildArchivedTaskListWhere({
            teamId: DEMO_TEAM_ID,
            userId: currentAccount.id,
            role: currentAccount.role,
          }),
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            dueDate: true,
            dueTime: true,
            createdByUserId: true,
            assignedByUserId: true,
            creator: { select: { displayName: true } },
            assignee: { select: { displayName: true } },
            assigner: { select: { displayName: true } },
            comments: {
              select: {
                id: true,
                body: true,
                createdAt: true,
                author: { select: { displayName: true } },
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            },
            events: {
              where: { eventType: { not: "comment_added" } },
              select: {
                id: true,
                eventType: true,
                oldValue: true,
                newValue: true,
                createdAt: true,
                actor: { select: { displayName: true } },
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            },
          },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        }),
        getPrismaClient().notification.findMany({
          where: buildAccessibleNotificationWhere({
            teamId: DEMO_TEAM_ID,
            userId: currentAccount.id,
            role: currentAccount.role,
          }),
          select: {
            id: true,
            readAt: true,
            createdAt: true,
            taskEvent: {
              select: {
                eventType: true,
                actor: { select: { displayName: true } },
                task: { select: { title: true } },
              },
            },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        }),
        getPrismaClient().notification.count({
          where: {
            readAt: null,
            ...buildAccessibleNotificationWhere({
              teamId: DEMO_TEAM_ID,
              userId: currentAccount.id,
              role: currentAccount.role,
            }),
          },
        }),
        ])
      : [[], [], [], 0];

  return (
    <main className="min-h-screen bg-zinc-100 px-5 py-10 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <header className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">
              Team Task Manager
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              {currentAccount ? team.name : "Choose a demo account"}
            </h1>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">
              {currentAccount
                ? `Signed in as ${currentAccount.displayName} · ${currentAccount.role}`
                : `Select an account to continue to ${team.name}. These are demo identities, not real authentication.`}
            </p>
          </div>
          {currentAccount && (
            <form action={logoutDemoAccount}>
              <button
                type="submit"
                className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Sign out
              </button>
            </form>
          )}
        </header>

        {currentAccount ? (
          <section className="mt-10">
            {taskCommentAdded && (
              <p
                role="status"
                className="mt-6 text-sm text-green-700 dark:text-green-300"
              >
                Comment posted.
              </p>
            )}
            {taskCommentError && (
              <p
                role="alert"
                className="mt-6 text-sm text-red-700 dark:text-red-300"
              >
                {taskCommentErrors[taskCommentError] ??
                  "The comment could not be posted."}
              </p>
            )}
            {taskNotificationRead && (
              <p
                role="status"
                className="mt-6 text-sm text-green-700 dark:text-green-300"
              >
                Notification marked as read.
              </p>
            )}
            {taskNotificationError && (
              <p
                role="alert"
                className="mt-6 text-sm text-red-700 dark:text-red-300"
              >
                {notificationErrors[taskNotificationError] ??
                  "The notification could not be updated."}
              </p>
            )}
            <NotificationInbox
              notifications={notifications}
              unreadCount={unreadNotificationCount}
            />
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <h2 className="text-xl font-semibold">Active tasks</h2>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {currentAccount.role === "lead"
                    ? "Tasks across the demo team."
                    : "Tasks you created or are currently assigned to."}
                </p>
              </div>
              <form
                method="get"
                className="flex flex-wrap items-end gap-3"
                aria-label="Filter tasks"
              >
                <label className="grid gap-1 text-sm font-medium">
                  Status
                  <select
                    name="status"
                    defaultValue={selectedStatus ?? ""}
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <option value="">All statuses</option>
                    {taskStatuses.map((taskStatus) => (
                      <option key={taskStatus.value} value={taskStatus.value}>
                        {taskStatus.label}
                      </option>
                    ))}
                  </select>
                </label>
                {currentAccount.role === "lead" && (
                  <label className="grid gap-1 text-sm font-medium">
                    Assignee
                    <select
                      name="assignee"
                      defaultValue={selectedAssignee ?? ""}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <option value="">All assignees</option>
                      {memberships.map(({ user }) => (
                        <option key={user.id} value={user.id}>
                          {user.displayName}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Apply filters
                </button>
              </form>
            </div>

            {taskStatusUpdated && (
              <p
                role="status"
                className="mt-4 text-sm text-green-700 dark:text-green-300"
              >
                Task status updated.
              </p>
            )}
            {taskStatusError && (
              <p
                role="alert"
                className="mt-4 text-sm text-red-700 dark:text-red-300"
              >
                {taskStatusErrors[taskStatusError] ??
                  "The task status could not be updated."}
              </p>
            )}
            {taskDetailsUpdated && (
              <p
                role="status"
                className="mt-4 text-sm text-green-700 dark:text-green-300"
              >
                Task details updated.
              </p>
            )}
            {taskDetailsError && (
              <p
                role="alert"
                className="mt-4 text-sm text-red-700 dark:text-red-300"
              >
                {taskDetailsErrors[taskDetailsError] ??
                  "The task details could not be updated."}
              </p>
            )}
            {taskArchiveUpdated && (
              <p
                role="status"
                className="mt-4 text-sm text-green-700 dark:text-green-300"
              >
                {taskArchiveUpdated === "archived"
                  ? "Task archived."
                  : taskArchiveUpdated === "restored"
                    ? "Task restored."
                    : "Task archive state updated."}
              </p>
            )}
            {taskArchiveError && (
              <p
                role="alert"
                className="mt-4 text-sm text-red-700 dark:text-red-300"
              >
                {taskArchiveErrors[taskArchiveError] ??
                  "The task could not be archived or restored."}
              </p>
            )}
            {taskReassigned && (
              <p
                role="status"
                className="mt-4 text-sm text-green-700 dark:text-green-300"
              >
                Task reassigned and the new assignee was notified.
              </p>
            )}
            {taskReassignmentError && (
              <p
                role="alert"
                className="mt-4 text-sm text-red-700 dark:text-red-300"
              >
                {taskReassignmentErrors[taskReassignmentError] ??
                  "The task could not be reassigned."}
              </p>
            )}

            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="font-semibold">Create a task</h3>
              {taskCreated && (
                <p
                  role="status"
                  className="mt-3 text-sm text-green-700 dark:text-green-300"
                >
                  Task created.
                </p>
              )}
              {createTaskError && (
                <p
                  role="alert"
                  className="mt-3 text-sm text-red-700 dark:text-red-300"
                >
                  {createTaskErrors[createTaskError] ??
                    "The task could not be created."}
                </p>
              )}
              <form action={createTask} className="mt-4 grid gap-4">
                <label className="grid gap-1 text-sm font-medium">
                  Title
                  <input
                    name="title"
                    required
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Description
                  <textarea
                    name="description"
                    rows={3}
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </label>
                {currentAccount.role === "lead" && (
                  <label className="grid gap-1 text-sm font-medium">
                    Assign to
                    <select
                      name="assigneeUserId"
                      required
                      defaultValue=""
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <option value="" disabled>
                        Choose a team member
                      </option>
                      {memberships
                        .filter(({ role }) => role === "member")
                        .map(({ user }) => (
                          <option key={user.id} value={user.id}>
                            {user.displayName}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-medium">
                    Due date
                    <input
                      type="date"
                      name="dueDate"
                      min={teamToday}
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    Due time
                    <input
                      type="time"
                      name="dueTime"
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="justify-self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Create task
                </button>
              </form>
            </div>

            {tasks.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
                <p className="font-medium">No active tasks found</p>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  Try changing the filters or check back after tasks are
                  created.
                </p>
              </div>
            ) : (
              <ul className="mt-6 grid gap-4 md:grid-cols-2">
                {tasks.map((task) => {
                  const statusLabel =
                    taskStatuses.find(
                      (taskStatus) => taskStatus.value === task.status,
                    )?.label ?? task.status;

                  return (
                    <li
                      key={task.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold">{task.title}</h3>
                        <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {statusLabel}
                        </span>
                      </div>
                      {task.description && (
                        <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
                          {task.description}
                        </p>
                      )}
                      {(task.dueDate || task.dueTime) && (
                        <p className="mt-4 text-sm">
                          <span className="font-medium">Due:</span>{" "}
                          {[
                            task.dueDate && formatDueDate(task.dueDate),
                            task.dueTime && formatDueTime(task.dueTime),
                          ]
                            .filter(Boolean)
                            .join(" at ")}
                        </p>
                      )}
                      {currentAccount.id === task.createdByUserId && (
                        <details className="mt-4">
                          <summary className="cursor-pointer text-sm font-medium text-indigo-700 dark:text-indigo-300">
                            Edit task details
                          </summary>
                          <form
                            action={updateTaskDetails}
                            className="mt-3 grid gap-3"
                          >
                            <input
                              type="hidden"
                              name="taskId"
                              value={task.id}
                            />
                            <label className="grid gap-1 text-sm font-medium">
                              Title
                              <input
                                name="title"
                                required
                                defaultValue={task.title}
                                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                              />
                            </label>
                            <label className="grid gap-1 text-sm font-medium">
                              Description
                              <textarea
                                name="description"
                                rows={3}
                                defaultValue={task.description}
                                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                              />
                            </label>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="grid gap-1 text-sm font-medium">
                                Due date
                                <input
                                  type="date"
                                  name="dueDate"
                                  defaultValue={
                                    task.dueDate
                                      ? formatDueDate(task.dueDate)
                                      : ""
                                  }
                                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                                />
                              </label>
                              <label className="grid gap-1 text-sm font-medium">
                                Due time
                                <input
                                  type="time"
                                  name="dueTime"
                                  defaultValue={
                                    task.dueTime
                                      ? formatDueTime(task.dueTime)
                                      : ""
                                  }
                                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                                />
                              </label>
                            </div>
                            <button
                              type="submit"
                              className="justify-self-start rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                              Save details
                            </button>
                          </form>
                        </details>
                      )}
                      {currentAccount.id === task.assignedToUserId && (
                        <form
                          action={updateTaskStatus}
                          className="mt-4 flex flex-wrap items-end gap-3"
                        >
                          <input
                            type="hidden"
                            name="taskId"
                            value={task.id}
                          />
                          <label className="grid gap-1 text-sm font-medium">
                            Change status
                            <select
                              name="status"
                              defaultValue={task.status}
                              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                            >
                              {taskStatuses.map((taskStatus) => (
                                <option
                                  key={taskStatus.value}
                                  value={taskStatus.value}
                                >
                                  {taskStatus.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="submit"
                            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            Update status
                          </button>
                        </form>
                      )}
                      {currentAccount.role === "lead" && (
                        <form
                          action={reassignTask}
                          className="mt-4 flex flex-wrap items-end gap-3"
                        >
                          <input
                            type="hidden"
                            name="taskId"
                            value={task.id}
                          />
                          <label className="grid gap-1 text-sm font-medium">
                            Reassign to
                            <select
                              name="assigneeUserId"
                              required
                              defaultValue=""
                              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                            >
                              <option value="" disabled>
                                Choose a team member
                              </option>
                              {memberships
                                .filter(
                                  ({ role, user }) =>
                                    role === "member" &&
                                    user.id !== task.assignedToUserId,
                                )
                                .map(({ user }) => (
                                  <option key={user.id} value={user.id}>
                                    {user.displayName}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <button
                            type="submit"
                            disabled={
                              !memberships.some(
                                ({ role, user }) =>
                                  role === "member" &&
                                  user.id !== task.assignedToUserId,
                              )
                            }
                            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                          >
                            Reassign task
                          </button>
                        </form>
                      )}
                      <dl className="mt-5 grid gap-2 border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
                        <div className="flex justify-between gap-4">
                          <dt className="text-zinc-500">Created by</dt>
                          <dd className="text-right">{task.creator.displayName}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-zinc-500">Assigned by</dt>
                          <dd className="text-right">
                            {task.assigner?.displayName ??
                              `${task.creator.displayName} (self-assigned)`}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-zinc-500">Assigned to</dt>
                          <dd className="text-right">
                            {task.assignee.displayName}
                          </dd>
                        </div>
                      </dl>
                      <TaskActivity
                        events={task.events}
                        userNames={teamMemberNames}
                      />
                      <TaskComments taskId={task.id} comments={task.comments} />
                      {canManageTaskArchive({
                        actorId: currentAccount.id,
                        actorRole: currentAccount.role,
                        creatorUserId: task.createdByUserId,
                        assignedByUserId: task.assignedByUserId,
                      }) && (
                        <ArchiveTaskControl
                          taskId={task.id}
                          taskTitle={task.title}
                          status={task.status}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-semibold">Archived tasks</h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Tasks you created or, as a lead, most recently assigned.
              </p>
              {archivedTasks.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
                  No archived tasks.
                </p>
              ) : (
                <ul className="mt-4 grid gap-4 md:grid-cols-2">
                  {archivedTasks.map((task) => {
                    const statusLabel =
                      taskStatuses.find(
                        (taskStatus) => taskStatus.value === task.status,
                      )?.label ?? task.status;

                    return (
                      <li
                        key={task.id}
                        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-semibold">{task.title}</h3>
                          <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {statusLabel}
                          </span>
                        </div>
                        {task.description && (
                          <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
                            {task.description}
                          </p>
                        )}
                        {(task.dueDate || task.dueTime) && (
                          <p className="mt-4 text-sm">
                            <span className="font-medium">Due:</span>{" "}
                            {[
                              task.dueDate && formatDueDate(task.dueDate),
                              task.dueTime && formatDueTime(task.dueTime),
                            ]
                              .filter(Boolean)
                              .join(" at ")}
                          </p>
                        )}
                        <TaskComments
                          taskId={task.id}
                          comments={task.comments}
                        />
                        <TaskActivity
                          events={task.events}
                          userNames={teamMemberNames}
                        />
                        <dl className="mt-5 grid gap-2 border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
                          <div className="flex justify-between gap-4">
                            <dt className="text-zinc-500">Created by</dt>
                            <dd className="text-right">
                              {task.creator.displayName}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-4">
                            <dt className="text-zinc-500">Assigned by</dt>
                            <dd className="text-right">
                              {task.assigner?.displayName ??
                                `${task.creator.displayName} (self-assigned)`}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-4">
                            <dt className="text-zinc-500">Assigned to</dt>
                            <dd className="text-right">
                              {task.assignee.displayName}
                            </dd>
                          </div>
                        </dl>
                        {canManageTaskArchive({
                          actorId: currentAccount.id,
                          actorRole: currentAccount.role,
                          creatorUserId: task.createdByUserId,
                          assignedByUserId: task.assignedByUserId,
                        }) && (
                          <form action={restoreTask} className="mt-4">
                            <input
                              type="hidden"
                              name="taskId"
                              value={task.id}
                            />
                            <button
                              type="submit"
                              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                              Restore task
                            </button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </section>
        ) : (
          <section className="mt-10">
            {error === "invalid-account" && (
              <p
                role="alert"
                className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
              >
                That demo account is unavailable. Please choose another one.
              </p>
            )}
            <ul className="grid gap-3 sm:grid-cols-3">
              {memberships.map(({ role, user }) => (
                <li key={user.id}>
                  <form action={loginDemoAccount}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button
                      type="submit"
                      className="w-full rounded-2xl border border-zinc-200 bg-white p-5 text-left transition hover:border-indigo-400 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-indigo-500 dark:hover:bg-zinc-800"
                    >
                      <span className="block font-medium">
                        {user.displayName}
                      </span>
                      <span className="mt-1 block text-sm capitalize text-zinc-600 dark:text-zinc-400">
                        {role}
                      </span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs leading-5 text-zinc-500">
              Demo login is for this portfolio application only. It does not
              verify a real person&apos;s identity.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
