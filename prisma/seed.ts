import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Run via `prisma db seed` / `npm run prisma:seed`; .env is loaded by
// prisma.config.ts or --env-file, not by Prisma Client itself (Prisma 7).
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

function jstDate(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}

async function main() {
  // Idempotent so reseeding doesn't duplicate; only exists so seeded Event
  // rows have a valid owner for direct DB inspection. It has no passkey, so
  // logging in as this user locally still requires registering through the
  // /register UI (which then inherits these events via the first-user backfill).
  const devUser = await prisma.user.upsert({
    where: { username: "dev" },
    update: {},
    create: { username: "dev", role: "ADMIN" },
  });

  await prisma.event.deleteMany();

  await prisma.event.createMany({
    data: [
      {
        userId: devUser.id,
        title: "TOUR 2026 〜開花〜",
        eventDate: jstDate(2026, 3, 14),
        openTime: "17:00",
        startTime: "18:00",
        endTime: "20:00",
        isOvernightEnd: false,
        venue: "東京ガーデンシアター",
        ticketStatus: "PURCHASED",
        memo: "2階アリーナAブロック",
      },
      {
        userId: devUser.id,
        title: "MIDNIGHT SESSION",
        eventDate: jstDate(2026, 4, 2),
        openTime: "22:00",
        startTime: "23:00",
        endTime: "04:00",
        isOvernightEnd: true,
        venue: "Zepp Shinjuku",
        ticketStatus: "APPLIED",
        memo: null,
      },
      {
        userId: devUser.id,
        title: "SUMMER FES 2026",
        eventDate: jstDate(2026, 8, 1),
        openTime: null,
        startTime: null,
        endTime: null,
        isOvernightEnd: false,
        venue: "幕張メッセ",
        ticketStatus: "NOT_PURCHASED",
        memo: "チケット発売は7月予定",
      },
      {
        userId: devUser.id,
        title: "ワンマンライブ 抽選先行",
        eventDate: jstDate(2026, 5, 20),
        openTime: "18:00",
        startTime: "19:00",
        endTime: null,
        isOvernightEnd: false,
        venue: "Zepp DiverCity",
        ticketStatus: "LOST",
        memo: null,
      },
    ],
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
