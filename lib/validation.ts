import { z } from "zod";
import { isValidTime } from "./time";
import { toJstMidnightUtc } from "./format";

const optionalTime = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || isValidTime(v), { message: "時刻は HH:mm 形式で入力してください" })
  .transform((v) => (v ? v : null));

export const eventFormSchema = z.object({
  title: z.string().trim().min(1, "タイトルを入力してください").max(200),
  eventDate: z.coerce
    .date({ errorMap: () => ({ message: "開催日を選択してください" }) })
    .transform(toJstMidnightUtc),
  openTime: optionalTime,
  startTime: optionalTime,
  endTime: optionalTime,
  isOvernightEnd: z.boolean().default(false),
  venue: z.string().trim().min(1, "会場名を入力してください").max(200),
  artists: z.array(z.string().trim().min(1)).default([]),
  ticketStatus: z.enum(["PURCHASED", "APPLIED", "NOT_PURCHASED", "LOST"]).default("NOT_PURCHASED"),
  companions: z.array(z.string().trim().min(1)).default([]),
  memo: z.string().trim().max(4000).optional().nullable().transform((v) => (v ? v : null)),
});

export type EventFormInput = z.input<typeof eventFormSchema>;
export type EventFormValues = z.output<typeof eventFormSchema>;
