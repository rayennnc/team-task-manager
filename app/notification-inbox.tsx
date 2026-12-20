import type { TaskEventType } from "./generated/prisma/enums";
import { DEMO_TEAM_TIME_ZONE } from "../lib/demo-team";
import { markNotificationRead } from "./actions";

type InboxNotification = {
  id: string;
  readAt: Date | null;
  createdAt: Date;
  taskEvent: {
    eventType: TaskEventType;
    actor: { displayName: string };
    task: { title: string };
  };
};

function getNotificationMessage(eventType: TaskEventType) {
  switch (eventType) {
    case "assignment_changed":
      return "assigned you this task";
    case "comment_added":
      return "commented on this task";
    default:
      return "updated this task";
  }
}

export function NotificationInbox({
  notifications,
  unreadCount,
}: {
  notifications: InboxNotification[];
  unreadCount: number;
}) {
  return (
    <section className="mt-8 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-xl font-semibold">
        Notification inbox
        <span className="ml-2 text-sm font-normal text-zinc-500">
          {unreadCount} unread
        </span>
      </h2>
      {notifications.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          No notifications yet.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${
                notification.readAt
                  ? "border-zinc-200 dark:border-zinc-800"
                  : "border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40"
              }`}
            >
              <div>
                <p className="text-sm">
                  <span className="font-medium">
                    {notification.taskEvent.actor.displayName}
                  </span>{" "}
                  {getNotificationMessage(notification.taskEvent.eventType)}{" "}
                  <span className="font-medium">
                    “{notification.taskEvent.task.title}”
                  </span>
                </p>
                <time
                  dateTime={notification.createdAt.toISOString()}
                  className="mt-1 block text-xs text-zinc-500"
                >
                  {notification.createdAt.toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: DEMO_TEAM_TIME_ZONE,
                  })}
                </time>
              </div>
              {!notification.readAt && (
                <form action={markNotificationRead}>
                  <input
                    type="hidden"
                    name="notificationId"
                    value={notification.id}
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900"
                  >
                    Mark as read
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
