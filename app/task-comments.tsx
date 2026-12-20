import { DEMO_TEAM_TIME_ZONE } from "../lib/demo-team";
import { addTaskComment } from "./actions";

type TaskComment = {
  id: string;
  body: string;
  createdAt: Date;
  author: { displayName: string };
};

export function TaskComments({
  taskId,
  comments,
}: {
  taskId: string;
  comments: TaskComment[];
}) {
  return (
    <details className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
      <summary className="cursor-pointer text-sm font-medium">
        Comments ({comments.length})
      </summary>
      {comments.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          No comments yet.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950"
            >
              <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
              <p className="mt-2 text-xs text-zinc-500">
                {comment.author.displayName} ·{" "}
                <time dateTime={comment.createdAt.toISOString()}>
                  {comment.createdAt.toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: DEMO_TEAM_TIME_ZONE,
                  })}
                </time>
              </p>
            </li>
          ))}
        </ul>
      )}
      <form action={addTaskComment} className="mt-3 grid gap-2">
        <input type="hidden" name="taskId" value={taskId} />
        <label className="grid gap-1 text-sm font-medium">
          Add a comment
          <textarea
            name="body"
            required
            rows={2}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>
        <button
          type="submit"
          className="justify-self-start rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Post comment
        </button>
      </form>
    </details>
  );
}
