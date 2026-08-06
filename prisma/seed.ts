import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function jstDate(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}

async function main() {
  await prisma.event.deleteMany();

  await prisma.event.createMany({
    data: [
      {
        title: "TOUR 2026 〜開花〜",
        eventDate: jstDate(2026, 3, 14),
        openTime: "17:00",
        startTime: "18:00",
        endTime: "20:00",
        isOvernightEnd: false,
        venue: "東京ガーデンシアター",
        artists: ["トゲナシトゲアリ", "She is Legend"],
        ticketStatus: "PURCHASED",
        companions: ["ゆき"],
        memo: "2階アリーナAブロック",
      },
      {
        title: "MIDNIGHT SESSION",
        eventDate: jstDate(2026, 4, 2),
        openTime: "22:00",
        startTime: "23:00",
        endTime: "04:00",
        isOvernightEnd: true,
        venue: "Zepp Shinjuku",
        artists: ["The Night Owls"],
        ticketStatus: "APPLIED",
        companions: [],
        memo: null,
      },
      {
        title: "SUMMER FES 2026",
        eventDate: jstDate(2026, 8, 1),
        openTime: null,
        startTime: null,
        endTime: null,
        isOvernightEnd: false,
        venue: "幕張メッセ",
        artists: ["Various Artists"],
        ticketStatus: "NOT_PURCHASED",
        companions: [],
        memo: "チケット発売は7月予定",
      },
      {
        title: "ワンマンライブ 抽選先行",
        eventDate: jstDate(2026, 5, 20),
        openTime: "18:00",
        startTime: "19:00",
        endTime: null,
        isOvernightEnd: false,
        venue: "Zepp DiverCity",
        artists: ["架空バンドX"],
        ticketStatus: "LOST",
        companions: [],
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
