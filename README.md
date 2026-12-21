This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Database setup

Copy `.env.example` to `.env`, replace the local database password, and set `DEMO_SESSION_SECRET` to a random value of at least 32 characters. Keep the password in `DATABASE_URL` in sync with `POSTGRES_PASSWORD`. Generate a session secret with:

```powershell
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `.env` as `DEMO_SESSION_SECRET`. Then start PostgreSQL and apply the Prisma schema:

```powershell
docker compose up -d
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

The seed creates one demo team with a lead and two members. It is safe to run again.

Demo accounts are selectable identities, not real authentication. The server loads each account's team role from the database.

After signing in, leads can view and filter active team tasks by status and assignee. Members see active tasks they created or are assigned to.
Members can create tasks for themselves, while leads can create tasks for a team member and reassign active tasks to another team member. Reassignment records the previous and new assignee and assigner in task history, and creates an in-app notification for the new assignee. Task creators and current assignees can comment on tasks they can access; leads can comment on active team tasks. Archived tasks allow comments only from the creator or the lead who most recently assigned them. Comment notifications go to the task creator and current assignee, excluding the commenter and duplicate recipients. The notification inbox shows notifications for tasks the current user can still access and lets recipients mark them as read. New task due dates cannot be earlier than today in the Demo Team time zone (Asia/Makassar). Task creators can edit active task titles, descriptions, and due dates/times. Current assignees can update task status. A task creator or the lead who most recently assigned it can archive and restore it; archived tasks are hidden from active lists and remain visible to those authorized users. Archiving a task that is still to do or in progress requires confirmation; completed tasks can be archived directly. Task creation, assignment/reassignment, detail edits, status changes, archive, and restore are recorded in task history and shown in each task's activity timeline. Comments remain separate from the user-visible activity timeline.

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Validation

Run the test suite with:

```bash
npm test
```

Run linting and a production build with:

```bash
npm run lint
npm run build
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
