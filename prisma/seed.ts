import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { DEMO_TEAM_ID } from "../lib/demo-team";

const demoTeam = {
  id: DEMO_TEAM_ID,
  name: "Demo Team",
};

const demoUsers = [
  {
    id: "00000000-0000-4000-8000-000000000002",
    displayName: "Demo Lead",
    role: "lead",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    displayName: "Demo Member",
    role: "member",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    displayName: "Demo Member 2",
    role: "member",
  },
] as const;

async function main() {
  const connectionString = process.env["DATABASE_URL"];

  if (!connectionString) {
    throw new Error("DATABASE_URL must be set to seed the database.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.team.upsert({
        where: { id: demoTeam.id },
        update: { name: demoTeam.name },
        create: demoTeam,
      });

      for (const demoUser of demoUsers) {
        await transaction.user.upsert({
          where: { id: demoUser.id },
          update: { displayName: demoUser.displayName },
          create: {
            id: demoUser.id,
            displayName: demoUser.displayName,
          },
        });

        await transaction.teamMembership.upsert({
          where: {
            teamId_userId: {
              teamId: demoTeam.id,
              userId: demoUser.id,
            },
          },
          update: { role: demoUser.role },
          create: {
            teamId: demoTeam.id,
            userId: demoUser.id,
            role: demoUser.role,
          },
        });
      }
    });

    console.info(
      `Seeded ${demoTeam.name} with ${demoUsers.length} demo accounts.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Failed to seed the database:", error);
  process.exitCode = 1;
});
