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

  describe("eventStatus", () => {
    it("defaults to null when omitted", () => {
      const parsed = eventFormSchema.safeParse(baseInput);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.eventStatus).toBeNull();
    });

    it("rejects an unknown enum value", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, eventStatus: "FOO" });
      expect(parsed.success).toBe(false);
    });

    it("accepts POSTPONED/CANCELLED regardless of ticketStatus", () => {
      const postponed = eventFormSchema.safeParse({
        ...baseInput,
        ticketStatus: "NOT_PURCHASED",
        eventStatus: "POSTPONED",
      });
      expect(postponed.success).toBe(true);

      const cancelled = eventFormSchema.safeParse({
        ...baseInput,
        ticketStatus: "APPLIED",
        eventStatus: "CANCELLED",
      });
      expect(cancelled.success).toBe(true);
    });

    it("accepts NOT_ATTENDED when ticketStatus is PURCHASED", () => {
      const parsed = eventFormSchema.safeParse({
        ...baseInput,
        ticketStatus: "PURCHASED",
        eventStatus: "NOT_ATTENDED",
      });
      expect(parsed.success).toBe(true);
    });

    it("rejects NOT_ATTENDED when ticketStatus is not PURCHASED", () => {
      const parsed = eventFormSchema.safeParse({
        ...baseInput,
        ticketStatus: "NOT_PURCHASED",
        eventStatus: "NOT_ATTENDED",
      });
      expect(parsed.success).toBe(false);
      if (parsed.success) return;
      expect(parsed.error.flatten().fieldErrors.eventStatus?.[0]).toBe(
        "「不参加」はチケット状況が購入済みの場合のみ選択できます"
      );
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

  describe("totalAmount / ticketCount", () => {
    it("collapses empty string and undefined to null", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, totalAmount: "", ticketCount: undefined });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.totalAmount).toBeNull();
      expect(parsed.data.ticketCount).toBeNull();
    });

    it("coerces a valid numeric string", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, totalAmount: "12000", ticketCount: "3" });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.totalAmount).toBe(12000);
      expect(parsed.data.ticketCount).toBe(3);
    });

    it("rejects zero and negative values", () => {
      expect(eventFormSchema.safeParse({ ...baseInput, totalAmount: 0 }).success).toBe(false);
      expect(eventFormSchema.safeParse({ ...baseInput, totalAmount: -100 }).success).toBe(false);
    });

    it("rejects a non-numeric string", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, totalAmount: "abc" });
      expect(parsed.success).toBe(false);
    });

    it("rejects totalAmount without ticketCount", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, totalAmount: "12000", ticketCount: "" });
      expect(parsed.success).toBe(false);
      if (parsed.success) return;
      expect(parsed.error.flatten().fieldErrors.ticketCount?.[0]).toBe(
        "金額を入力した場合はチケット枚数も入力してください"
      );
    });

    it("accepts totalAmount with ticketCount", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, totalAmount: "12000", ticketCount: "1" });
      expect(parsed.success).toBe(true);
    });

    it("accepts ticketCount without totalAmount", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, totalAmount: "", ticketCount: "2" });
      expect(parsed.success).toBe(true);
    });

    it("accepts both totalAmount and ticketCount omitted", () => {
      const parsed = eventFormSchema.safeParse(baseInput);
      expect(parsed.success).toBe(true);
    });
  });

  describe("companions", () => {
    it("defaults to an empty array when omitted", () => {
      const parsed = eventFormSchema.safeParse(baseInput);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.companions).toEqual([]);
    });

    it("accepts a valid companion and defaults reimbursed to false", () => {
      const parsed = eventFormSchema.safeParse({
        ...baseInput,
        companions: [{ id: "c1", name: "山田太郎" }],
      });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.companions).toEqual([
        { id: "c1", name: "山田太郎", reimbursed: false, amountOverride: null },
      ]);
    });

    it("accepts an unnamed companion slot (auto-generated rows may be left blank)", () => {
      const parsed = eventFormSchema.safeParse({ ...baseInput, companions: [{ id: "c1", name: "" }] });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.companions).toEqual([{ id: "c1", name: "", reimbursed: false, amountOverride: null }]);
    });

    it("rejects more than 50 companions", () => {
      const companions = Array.from({ length: 51 }, (_, i) => ({ id: `c${i}`, name: `person${i}` }));
      const parsed = eventFormSchema.safeParse({ ...baseInput, companions });
      expect(parsed.success).toBe(false);
    });

    describe("amountOverride", () => {
      it("collapses empty string and undefined to null", () => {
        const parsed = eventFormSchema.safeParse({
          ...baseInput,
          companions: [{ id: "c1", name: "山田太郎", amountOverride: "" }],
        });
        expect(parsed.success).toBe(true);
        if (!parsed.success) return;
        expect(parsed.data.companions[0].amountOverride).toBeNull();
      });

      it("accepts 0 (a comped/invited ticket)", () => {
        const parsed = eventFormSchema.safeParse({
          ...baseInput,
          companions: [{ id: "c1", name: "山田太郎", amountOverride: 0 }],
        });
        expect(parsed.success).toBe(true);
        if (!parsed.success) return;
        expect(parsed.data.companions[0].amountOverride).toBe(0);
      });

      it("coerces a valid numeric string", () => {
        const parsed = eventFormSchema.safeParse({
          ...baseInput,
          companions: [{ id: "c1", name: "山田太郎", amountOverride: "7590" }],
        });
        expect(parsed.success).toBe(true);
        if (!parsed.success) return;
        expect(parsed.data.companions[0].amountOverride).toBe(7590);
      });

      it("rejects a negative value", () => {
        const parsed = eventFormSchema.safeParse({
          ...baseInput,
          companions: [{ id: "c1", name: "山田太郎", amountOverride: -100 }],
        });
        expect(parsed.success).toBe(false);
      });

      it("rejects a non-numeric string", () => {
        const parsed = eventFormSchema.safeParse({
          ...baseInput,
          companions: [{ id: "c1", name: "山田太郎", amountOverride: "abc" }],
        });
        expect(parsed.success).toBe(false);
      });
    });
  });

  describe("links", () => {
    it("defaults to an empty array when omitted", () => {
      const parsed = eventFormSchema.safeParse(baseInput);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.links).toEqual([]);
    });

    it("accepts a valid link", () => {
      const parsed = eventFormSchema.safeParse({
        ...baseInput,
        links: [{ id: "l1", url: "https://example.com", label: "HP" }],
      });
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data.links).toEqual([{ id: "l1", url: "https://example.com", label: "HP" }]);
    });

    it("rejects an invalid URL with the Japanese error message", () => {
      const parsed = eventFormSchema.safeParse({
        ...baseInput,
        links: [{ id: "l1", url: "not-a-url", label: "HP" }],
      });
      expect(parsed.success).toBe(false);
      if (parsed.success) return;
      expect(parsed.error.issues.some((issue) => issue.message === "URLの形式が正しくありません")).toBe(true);
    });

    it("rejects a link with an empty label", () => {
      const parsed = eventFormSchema.safeParse({
        ...baseInput,
        links: [{ id: "l1", url: "https://example.com", label: "" }],
      });
      expect(parsed.success).toBe(false);
    });

    it("rejects more than 20 links", () => {
      const links = Array.from({ length: 21 }, (_, i) => ({
        id: `l${i}`,
        url: "https://example.com",
        label: "HP",
      }));
      const parsed = eventFormSchema.safeParse({ ...baseInput, links });
      expect(parsed.success).toBe(false);
    });
  });
});
