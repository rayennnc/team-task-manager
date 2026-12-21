import { DEMO_TEAM_TIME_ZONE } from "../lib/demo-team";
import { formatTaskActivity } from "../lib/task-activity";

type TaskActivityEvent = Parameters<typeof formatTaskActivity>[0] & {
  id: string;
  createdAt: Date;
  actor: { displayName: string };
};

export function TaskActivity({
  events,
  userNames,
}: {
  events: TaskActivityEvent[];
  userNames: Record<string, string>;
}) {
  const visibleEvents = events.flatMap((event) => {
    const presentation = formatTaskActivity(event, userNames);
    return presentation ? [{ ...event, presentation }] : [];
  });

  return (
    <details className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
      <summary className="cursor-pointer text-sm font-medium">
        Activity ({visibleEvents.length})
      </summary>
      {visibleEvents.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          No activity yet.
        </p>
      ) : (
        <ol className="mt-3 grid gap-3">
          {visibleEvents.map((event) => (
            <li
              key={event.id}
              className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950"
            >
              <p className="text-sm">
                <span className="font-medium">{event.actor.displayName}</span>{" "}
                {event.presentation.message}
              </p>
              {event.presentation.changes.length > 0 && (
                <dl className="mt-2 grid gap-2 text-sm">
                  {event.presentation.changes.map((change) => (
                    <div key={change.label}>
                      <dt className="text-xs font-medium text-zinc-500">
                        {change.label}
                      </dt>
                      <dd className="whitespace-pre-wrap break-words">
                        {change.oldValue} <span aria-hidden="true">&rarr;</span>{" "}
                        {change.newValue}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <time
                dateTime={event.createdAt.toISOString()}
                className="mt-2 block text-xs text-zinc-500"
              >
                {event.createdAt.toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: DEMO_TEAM_TIME_ZONE,
                })}
              </time>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
