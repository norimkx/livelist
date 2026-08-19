import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type Client = PrismaClient | Prisma.TransactionClient;

export async function isRegistrationOpen(client: Client = prisma): Promise<boolean> {
  const settings = await client.appSettings.findFirst();
  return settings?.registrationOpen ?? true;
}
