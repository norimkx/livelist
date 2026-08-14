import { describe, it, expect } from "vitest";

import { eventFormSchema } from "./validation";

const baseInput = {
  title: "テストライブ",
  eventDate: "2026-08-14",
  venue: "Zepp Tokyo",
};

describe("eventFormSchema", () => {
  it("applies defaults for a minimal valid input", () => {
    const parsed = eventFormSchema.safeParse(baseInput);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.ticketStatus).toBe("NOT_PURCHASED");
    expect(parsed.data.openTime).toBeNull();
    expect(parsed.data.startTime).toBeNull();
    expect(parsed.data.endTime).toBeNull();
    expect(parsed.data.memo).toBeNull();
    expect(parsed.data.isOvernightEnd).toBe(false);
  });

  it("normalizes eventDate through the JST-midnight transform", () => {
    const parsed = eventFormSchema.safeParse({ ...baseInput, eventDate: "2026-08-13T20:00:00Z" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    // UTC 20:00 = JST 05:00 the next day, so the JST calendar day is Aug 14.
    expect(parsed.data.eventDate.toISOString()).toBe("2026-08-14T00:00:00.000Z");
  });

  it("rejects a missing/invalid eventDate with the Japanese error message", () => {
    const parsed = eventFormSchema.safeParse({ ...baseInput, eventDate: "not-a-date" });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(parsed.error.flatten().fieldErrors.eventDate?.[0]).toBe("開催日を選択してください");
  });

  describe("optional time fields", () => {
    it("collapses empty string and undefined to null", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, openTime: "", startTime: undefined });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.openTime).toBeNull();
      expect(parsed.data.startTime).toBeNull();
    });

    it("rejects a badly formatted time", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, startTime: "9:00" });
      expect(parsed.success).toBe(false);
      if (parsed.success) return;
      expect(parsed.error.flatten().fieldErrors.startTime?.[0]).toBe("時刻は HH:mm 形式で入力してください");
    });

    it("accepts a valid HH:mm time", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, startTime: "09:00" });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.startTime).toBe("09:00");
    });
  });

  describe("title / venue", () => {
    it("requires a non-empty (post-trim) title", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, title: "   " });
      expect(parsed.success).toBe(false);
      if (parsed.success) return;
      expect(parsed.error.flatten().fieldErrors.title?.[0]).toBe("タイトルを入力してください");
    });

    it("requires a non-empty (post-trim) venue", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, venue: "" });
      expect(parsed.success).toBe(false);
      if (parsed.success) return;
      expect(parsed.error.flatten().fieldErrors.venue?.[0]).toBe("会場を入力してください");
    });

    it("rejects a title over the max length", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, title: "あ".repeat(201) });
      expect(parsed.success).toBe(false);
    });
  });

  describe("ticketStatus", () => {
    it("rejects an unknown enum value", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, ticketStatus: "FOO" });
      expect(parsed.success).toBe(false);
    });

    it("defaults to NOT_PURCHASED when omitted", () => {
      const parsed = eventFormSchema.safeParse(baseInput);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.ticketStatus).toBe("NOT_PURCHASED");
    });
  });

  describe("memo", () => {
    it("collapses empty/whitespace-only to null", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, memo: "   " });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.memo).toBeNull();
    });

    it("trims a provided memo", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, memo: "  note  " });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.memo).toBe("note");
    });

    it("rejects a memo over the max length", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, memo: "あ".repeat(4001) });
      expect(parsed.success).toBe(false);
    });
  });
});
