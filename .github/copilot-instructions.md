# Project instructions

## Project

Build a portfolio full-stack team task manager. The MVP uses one demo team with sample member and team-lead accounts. Keep the agreed scope and permissions below.

Ask the user before taking any action unless the user's current request explicitly authorizes that specific action. Permission to inspect is not permission to edit, install dependencies, or run other commands. Ask before making unspecified product decisions.

## Coding principles

These are concise adaptations of the [Karpathy Guidelines](https://github.com/forrestchang/andrej-karpathy-skills/blob/main/skills/karpathy-guidelines/SKILL.md), which are described by their source as derived from Andrej Karpathy's observations:

1. **Think before coding:** State assumptions and tradeoffs. If the request is materially ambiguous, explain the uncertainty and ask instead of choosing silently.
2. **Simplicity first:** Implement the smallest solution that satisfies the request. Avoid speculative features, abstractions, and configurability.
3. **Surgical changes:** Change only what the request requires, follow existing conventions, and clean up only issues introduced by the change.
4. **Goal-driven execution:** Define observable success criteria, validate the result, and continue iterating until those criteria pass.

## MVP behavior

- Members create tasks for themselves. Team leads can create tasks for members and assign or reassign tasks.
- A task has a title, description, status, optional due date, and optional due time. If `due_date` is empty, `due_time` must also be empty.
- Task statuses are `to_do`, `in_progress`, and `done`.
- Tasks support comments and in-app notifications.
- Do not add due-date reminders, email/push notifications, team creation/invitations, or permanent task deletion to the MVP.
- Quick login lets a visitor choose a seeded demo member or team-lead account. Treat these as demo identities, not real authentication. Enforce authorization on the server for every protected operation; a client-side role choice or hidden UI is not an authorization check.

## Roles and access

- A member can see tasks they created or are currently assigned to.
- A member can edit task title, description, and due date/time only when they created the task.
- Only the task's current assignee can change its status.
- Members can comment only on tasks they can access.
- A team lead can see and filter all tasks in the team, create tasks for members, and assign or reassign tasks. Only team leads can change the assignee.
- A task creator or the team lead who most recently assigned it may archive and restore it. The current `assigned_by` value identifies that team lead. A member-created task assigned to itself may have a null `assigned_by`.
- Archived tasks are hidden from active lists. They remain viewable and restorable by the task creator or the team lead who most recently assigned them.
- Do not permanently delete tasks. Record archive and restore actions in task history.

## Notifications and activity history

- When a team lead assigns or reassigns a task, notify the new assignee. Do not send an assignment notification when a member creates a task for themselves.
- For a comment, notify the task creator and current assignee, excluding the commenter. Deduplicate recipients if the creator and assignee are the same person.
- Record task creation, assignment/reassignment, status changes, task-detail changes, archive, and restore in an activity history with actor, timestamp, and relevant before/after values.
- Comments are separate records and trigger the agreed notifications. A `comment_added` event may support notification delivery, but do not assume comments appear in the user-visible activity timeline unless the user approves.
- Show task attribution in the UI: task cards identify who assigned the task; task details distinguish creator, assigner, and assignee when they differ.
- Activity history is an in-app record, not a guarantee of tamper-proof or legal evidence.

## Data model

Use PostgreSQL with Prisma ORM 7 and `@prisma/adapter-pg`. Follow the existing Prisma configuration; ask before replacing the ORM or adding another ORM dependency.

- `teams`: `id`, `name`.
- `users`: `id`, `display_name`; demo accounts are seeded users.
- `team_memberships`: `team_id`, `user_id`, `role` (`member` or `lead`); unique membership per team/user.
- `tasks`: `id`, `team_id`, `title`, `description`, `status`, nullable `due_date`, nullable `due_time`, `created_by_user_id`, `assigned_to_user_id`, nullable `assigned_by_user_id`, `archived_at`, `archived_by_user_id`, `created_at`, `updated_at`. Keep task status separate from archive state.
- `comments`: `id`, `task_id`, `author_user_id`, `body`, `created_at`.
- `task_events`: `id`, `task_id`, `actor_user_id`, `event_type`, `old_value`, `new_value`, `created_at`. Keep history as separate events rather than overwriting prior changes.
- `notifications`: `id`, `recipient_user_id`, `task_event_id`, `read_at`, `created_at`; prevent duplicate notifications for the same event and recipient.
- Ensure task creators, assignees, assigners, commenters, and event actors belong to the relevant team. Enforce the agreed role permissions in server-side operations.

## Tech stack and workflow

- Next.js 16 App Router, TypeScript, Tailwind CSS 4, npm, PostgreSQL, and Prisma ORM 7 with `@prisma/adapter-pg`.
- Prisma configuration is in `prisma7.config.ts`, the schema is in `prisma/schema.prisma`, and the local PostgreSQL service is defined in `compose.yaml`.
- Use npm and the existing project scripts (`npm run dev`, `npm run lint`, `npm test`, `npm run build`).
- Preserve type safety. Add focused tests for new permission and notification behavior.
- Run `npm test` after behavior or test changes; run `npm run lint` and `npm run build` for relevant application changes.
- Keep `README.md` in sync with application changes. Update it in the same change when user-facing behavior, setup/configuration, commands, or documented workflows change. Skip README edits for internal changes that do not make the documentation inaccurate.
- Keep this instruction file accurate too. When a change alters the project architecture, dependencies/tooling, commands/workflow, or agreed product requirements documented here, update the affected instructions in the same change. Do not change instructions for code changes that leave them accurate, and do not silently alter agreed scope or permissions.

## Git and commits

- Do not add a `Co-authored-by: Copilot` trailer to commits.
- Keep `main` as the stable, integrated branch. Work on a descriptive feature or fix branch for each cohesive change; a branch does not need to correspond one-to-one with a milestone.
- Make focused, atomic commits on the working branch. Open a pull request to merge into `main` when the change is ready and relevant validation passes. Pull requests are recommended for this solo portfolio project, but are not mandatory for every change.
- Do not create branches, commits, pull requests, push, or merge unless the user explicitly authorizes that specific action.
- Before a commit, inspect `git status` and the relevant diff; stage only files that belong to that logical change.
- Keep commits atomic: each commit should contain one cohesive, reviewable change that can be understood and reverted independently. Split unrelated work, such as application scaffolding and documentation-only changes, into separate commits.
- Use selective staging when a file contains changes for multiple commits, then inspect the staged diff. See [Pro Git commit guidelines](https://git-scm.com/book/en/v2/Distributed-Git-Contributing-to-a-Project).
- Run relevant validation before committing, such as `npm run lint` and `npm run build` for application changes.
- Never commit secrets or credentials; verify environment files are ignored before staging.
- Conventional Commits is an optional message convention. When used, follow `<type>[optional scope]: <description>`, for example `docs: add Copilot project instructions`.
- Do not create commits, push, or add/change remotes unless the user explicitly authorizes that specific action.
