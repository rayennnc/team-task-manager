"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_TEAM_ID } from "../lib/demo-team";
import { getPrismaClient } from "../lib/prisma";
import {
  createDemoSessionToken,
  SESSION_MAX_AGE_SECONDS,
} from "../lib/demo-session-token";
import {
  DEMO_SESSION_COOKIE,
  getDemoSessionSecret,
} from "../lib/demo-session";

export async function loginDemoAccount(formData: FormData) {
  const userId = formData.get("userId");
  if (typeof userId !== "string" || !userId) {
    redirect("/?error=invalid-account");
  }

  const membership = await getPrismaClient().teamMembership.findUnique({
    where: {
      teamId_userId: {
        teamId: DEMO_TEAM_ID,
        userId,
      },
    },
    select: { userId: true },
  });

  if (!membership) {
    redirect("/?error=invalid-account");
  }

  const cookieStore = await cookies();
  cookieStore.set(
    DEMO_SESSION_COOKIE,
    createDemoSessionToken(membership.userId, getDemoSessionSecret()),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  );

  redirect("/");
}

export async function logoutDemoAccount() {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_SESSION_COOKIE);
  redirect("/");
}
