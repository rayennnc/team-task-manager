import "server-only";
import { cookies } from "next/headers";
import { DEMO_TEAM_ID } from "./demo-team";
import { getPrismaClient } from "./prisma";
import { verifyDemoSessionToken } from "./demo-session-token";

export const DEMO_SESSION_COOKIE = "demo-session";

export function getDemoSessionSecret() {
  const secret = process.env["DEMO_SESSION_SECRET"];
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error(
      "DEMO_SESSION_SECRET must be set to at least 32 characters.",
    );
  }
  return secret;
}

export async function getCurrentDemoAccount() {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const session = verifyDemoSessionToken(
    token,
    getDemoSessionSecret(),
  );

  if (!session) {
    return null;
  }

  const membership = await getPrismaClient().teamMembership.findUnique({
    where: {
      teamId_userId: {
        teamId: DEMO_TEAM_ID,
        userId: session.userId,
      },
    },
    select: {
      role: true,
      user: {
        select: {
          id: true,
          displayName: true,
        },
      },
      team: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!membership) {
    return null;
  }

  return {
    id: membership.user.id,
    displayName: membership.user.displayName,
    role: membership.role,
    teamName: membership.team.name,
  };
}
