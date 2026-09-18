import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { OPERATOR_EMAIL, SESSION_COOKIE, verifySession } from "@/lib/session";

export { OPERATOR_EMAIL, SESSION_COOKIE } from "@/lib/session";
export { signSession, verifySession, passwordsMatch } from "@/lib/session";

export async function getSessionUser() {
  const jar = await cookies();
  const subject = verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!subject) return null;
  return prisma.user.findUnique({ where: { email: subject } });
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

export async function ensureOperatorUser() {
  return prisma.user.upsert({
    where: { email: OPERATOR_EMAIL },
    create: { email: OPERATOR_EMAIL },
    update: {},
  });
}

export async function projectForUser(projectId: string, userId: string) {
  return prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
    include: {
      target: true,
      runs: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
}
