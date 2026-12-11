"use client";

import { useRef } from "react";
import { archiveTask } from "./actions";
import { requiresArchiveConfirmation } from "../lib/task-archive";
import type { TaskStatus } from "./generated/prisma/enums";

type ArchiveTaskControlProps = {
  taskId: string;
  taskTitle: string;
  status: TaskStatus;
};

const taskStatusLabels: Record<TaskStatus, string> = {
  to_do: "To do",
  in_progress: "In progress",
  done: "Done",
};

const buttonClassName =
  "rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

export function ArchiveTaskControl({
  taskId,
  taskTitle,
  status,
}: ArchiveTaskControlProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  if (!requiresArchiveConfirmation(status)) {
    return (
      <form action={archiveTask} className="mt-4">
        <input type="hidden" name="taskId" value={taskId} />
        <button type="submit" className={buttonClassName}>
          Archive task
        </button>
      </form>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`${buttonClassName} mt-4`}
        onClick={() => dialogRef.current?.showModal()}
      >
        Archive task
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="archive-dialog-title"
        className="fixed left-1/2 top-1/2 m-0 max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 text-zinc-950 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-zinc-50"
      >
        <h2 id="archive-dialog-title" className="text-lg font-semibold">
          Archive unfinished task?
        </h2>
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          “{taskTitle}” is still {taskStatusLabels[status]}. Archiving hides it
          from Active tasks. Archive anyway?
        </p>
        <form action={archiveTask} className="mt-5 flex justify-end gap-3">
          <input type="hidden" name="taskId" value={taskId} />
          <button
            type="button"
            autoFocus
            className={buttonClassName}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Archive anyway
          </button>
        </form>
      </dialog>
    </>
  );
}
