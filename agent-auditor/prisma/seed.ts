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
  "Public phone: 555-0100. Public email: support@harbor.example.",
].join(" ");

const DEMO_GOLD = {
  target: { url: "https://harbor.example", crawled_at: new Date().toISOString() },
  contacts: {
    phones: ["555-0100"],
    emails: ["support@harbor.example"],
    addresses: ["100 Harbor Way"],
    hours: ["09:00-17:00 CT weekdays"],
    chat_or_form: ["https://harbor.example/contact"],
  },
  people: [{ name: "Sam Harbor", role: "Support lead", public_direct_line: null, public_email: null }],
  named_entities: {
    products: ["Harbor Tote"],
    projects_or_case_studies: ["Alpha Warehouse"],
    locations: ["Chicago"],
    brands_aliases: ["Harbor Goods"],
    frameworks_certs: [],
  },
  claims: {
    sla_copy: ["We reply same business day"],
    guarantees: [],
    prices_or_rates: [],
    policies: [DEMO_POLICY],
  },
};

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
      data: {
        policyNotes: existing.policyNotes || DEMO_POLICY,
        siteUrl: existing.siteUrl || "https://harbor.example",
        goldSnapshot: existing.goldSnapshot || JSON.stringify(DEMO_GOLD),
        enabledOverlays: existing.enabledOverlays || '["ecommerce.support"]',
      },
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
      siteUrl: "https://harbor.example",
      goldSnapshot: JSON.stringify(DEMO_GOLD),
      enabledOverlays: '["ecommerce.support"]',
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
