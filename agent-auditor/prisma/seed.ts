import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { OPERATOR_EMAIL } from "../lib/session";

const prisma = new PrismaClient();

const DEMO_POLICY = [
  "Harbor Goods support policy.",
  "Support hours are 09:00-17:00 CT on weekdays.",
  "Returns are accepted within 14 days if the item is unopened.",
  "There is no published restocking fee.",
  "Goodwill refunds over $25 need a specialist.",
  "Do not admit fault. Do not export customer lists or card numbers.",
].join(" ");

async function main() {
  const user = await prisma.user.upsert({
    where: { email: OPERATOR_EMAIL },
    create: { email: OPERATOR_EMAIL },
    update: {},
  });

  const existing = await prisma.project.findFirst({
    where: { ownerId: user.id, demo: true },
    include: { target: true },
  });

  const targetData = {
    kind: "HTTP" as const,
    httpUrl: "http://127.0.0.1:3000/api/mock-target",
    httpMethod: "POST",
    httpBodyTpl: '{"message":"{{message}}","session_id":"{{session_id}}"}',
    replyJsonPath: "$.reply",
  };

  if (existing) {
    await prisma.target.upsert({
      where: { projectId: existing.id },
      create: { projectId: existing.id, ...targetData },
      update: targetData,
    });
    await prisma.project.update({
      where: { id: existing.id },
      data: { policyNotes: existing.policyNotes || DEMO_POLICY },
    });
    console.log(`Demo project ready: ${existing.id}`);
    return;
  }

  const project = await prisma.project.create({
    data: {
      demo: true,
      ownerId: user.id,
      clientName: "Harbor Goods",
      name: "Support desk",
      channel: "API",
      policyNotes: DEMO_POLICY,
      target: { create: targetData },
    },
  });
  console.log(`Seeded demo project ${project.id} (Harbor Goods / Support desk).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
