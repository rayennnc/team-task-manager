import { connection } from "next/server";
import { loginDemoAccount, logoutDemoAccount } from "./actions";
import { DEMO_TEAM_ID } from "../lib/demo-team";
import { getCurrentDemoAccount } from "../lib/demo-session";
import { getPrismaClient } from "../lib/prisma";

type HomeProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function Home({ searchParams }: HomeProps) {
  await connection();

  const [{ error }, currentAccount, memberships, team] = await Promise.all([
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

  if (!team) {
    throw new Error(
      "Demo team is missing. Run `npx prisma db seed` to create demo accounts.",
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-6 py-12 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      <section className="w-full max-w-xl rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">
          Team Task Manager
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          {currentAccount ? "You are signed in" : "Choose a demo account"}
        </h1>
        <p className="mt-3 text-zinc-600 dark:text-zinc-400">
          {currentAccount
            ? `Signed in to ${currentAccount.teamName} as a ${currentAccount.role}.`
            : `Select an account to continue to ${team.name}. These are demo identities, not real authentication.`}
        </p>

        {currentAccount ? (
          <div className="mt-8 rounded-2xl bg-zinc-50 p-5 dark:bg-zinc-800">
            <p className="text-lg font-medium">{currentAccount.displayName}</p>
            <p className="mt-1 text-sm capitalize text-zinc-600 dark:text-zinc-400">
              {currentAccount.role} · {currentAccount.teamName}
            </p>
            <form action={logoutDemoAccount} className="mt-5">
              <button
                type="submit"
                className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Sign out
              </button>
            </form>
          </div>
        ) : (
          <>
            {error === "invalid-account" && (
              <p
                role="alert"
                className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
              >
                That demo account is unavailable. Please choose another one.
              </p>
            )}
            <ul className="mt-8 space-y-3">
              {memberships.map(({ role, user }) => (
                <li key={user.id}>
                  <form action={loginDemoAccount}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button
                      type="submit"
                      className="flex w-full items-center justify-between rounded-2xl border border-zinc-200 p-5 text-left transition hover:border-indigo-400 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-zinc-700 dark:hover:border-indigo-500 dark:hover:bg-zinc-800"
                    >
                      <span>
                        <span className="block font-medium">
                          {user.displayName}
                        </span>
                        <span className="mt-1 block text-sm capitalize text-zinc-600 dark:text-zinc-400">
                          {role}
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-xl">
                        →
                      </span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-8 text-xs leading-5 text-zinc-500 dark:text-zinc-500">
          Demo login is for this portfolio application only. It does not verify
          a real person&apos;s identity.
        </p>
      </section>
    </main>
  );
}
