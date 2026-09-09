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

// z.coerce.number() turns "" into NaN, which .optional() alone can't guard
// against, so the empty-string case is handled explicitly before coercion.
const optionalPositiveInt = z
  .union([z.literal(""), z.coerce.number().int().positive()])
  .optional()
  .nullable()
  .transform((v) => (v === "" || v == null ? null : v));

// Same as optionalPositiveInt but allows 0, for amountOverride — a comped/
// invited companion can legitimately owe ¥0.
const optionalNonNegativeInt = z
  .union([z.literal(""), z.coerce.number().int().nonnegative()])
  .optional()
  .nullable()
  .transform((v) => (v === "" || v == null ? null : v));

const companionSchema = z.object({
  id: z.string().min(1),
  // Rows are auto-generated from ticketCount (see syncCompanionsToTicketCount
  // in lib/format.ts), so the user may leave a slot unnamed and still track
  // its reimbursed status.
  name: z.string().trim().max(100),
  reimbursed: z.boolean().default(false),
  // Overrides the equal-split settlement amount for this companion (see
  // companionAmounts in lib/format.ts). Left null, the amount falls back to
  // an even split of the remaining total.
  amountOverride: optionalNonNegativeInt,
});

const linkSchema = z.object({
  id: z.string().min(1),
  url: z.string().trim().min(1, "URLを入力してください").url("URLの形式が正しくありません").max(2000),
  label: z.string().trim().min(1, "ラベルを入力してください").max(50),
});

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, "タイトルを入力してください").max(200),
    eventDate: z.coerce
      .date({ errorMap: () => ({ message: "開催日を選択してください" }) })
      .transform(toJstMidnightUtc),
    openTime: optionalTime,
    startTime: optionalTime,
    endTime: optionalTime,
    isOvernightEnd: z.boolean().default(false),
    venue: z.string().trim().min(1, "会場を入力してください").max(200),
    ticketStatus: z.enum(["PURCHASED", "APPLIED", "NOT_PURCHASED", "LOST"]).default("NOT_PURCHASED"),
    eventStatus: z
      .enum(["POSTPONED", "CANCELLED", "NOT_ATTENDED"])
      .optional()
      .nullable()
      .transform((v) => v ?? null),
    totalAmount: optionalPositiveInt,
    ticketCount: optionalPositiveInt,
    companions: z.array(companionSchema).max(50).default([]),
    links: z.array(linkSchema).max(20).default([]),
    memo: z.string().trim().max(4000).optional().nullable().transform((v) => (v ? v : null)),
  })
  .superRefine((data, ctx) => {
    if (data.totalAmount != null && data.ticketCount == null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ticketCount"],
        message: "金額を入力した場合はチケット枚数も入力してください",
      });
    }
    if (data.eventStatus === "NOT_ATTENDED" && data.ticketStatus !== "PURCHASED") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["eventStatus"],
        message: "「不参加」はチケット状況が購入済みの場合のみ選択できます",
      });
    }
  });

export type EventFormInput = z.input<typeof eventFormSchema>;
export type EventFormValues = z.output<typeof eventFormSchema>;
