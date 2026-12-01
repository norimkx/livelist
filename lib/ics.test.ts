import { describe, it, expect } from "vitest";
import type { Event, TicketStatus } from "@prisma/client";

import { buildIcsCalendar } from "./ics";

let seq = 0;
function makeEvent(overrides: Partial<Event> = {}): Event {
  seq += 1;
  return {
    id: `evt-${seq}`,
    userId: "user-1",
    title: "テストライブ",
    eventDate: new Date(Date.UTC(2026, 7, 14)), // Aug 14 2026 (JST calendar day)
    openTime: null,
    startTime: null,
    endTime: null,
    isOvernightEnd: false,
    venue: "Zepp Tokyo",
    ticketStatus: "NOT_PURCHASED" as TicketStatus,
    eventStatus: null,
    totalAmount: null,
    ticketCount: null,
    companions: [],
    links: [],
    memo: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// RFC 5545 line-folding inserts CRLF + a leading space/tab before continuing
// a long line; unfold before substring assertions so folding never breaks them.
function unfold(ics: string): string {
  return ics.replace(/\r\n[ \t]/g, "");
}

describe("buildIcsCalendar", () => {
  it("produces an all-day event when there is no startTime", () => {
    const ics = unfold(buildIcsCalendar([makeEvent({ startTime: null })]));
    expect(ics).toContain("DTSTART;VALUE=DATE:20260814");
    expect(ics).toContain("DURATION:P1D");
    expect(ics).not.toContain("DTEND");
  });

  it("defaults to a 2-hour duration when startTime is set but endTime is not", () => {
    const ics = unfold(buildIcsCalendar([makeEvent({ startTime: "19:00", endTime: null })]));
    expect(ics).toContain("DURATION:PT2H");
    expect(ics).not.toContain("DTEND");
  });

  it("converts JST start/end times to UTC and keeps DTEND on the same day when not overnight", () => {
    const ics = unfold(
      buildIcsCalendar([makeEvent({ startTime: "19:00", endTime: "21:00", isOvernightEnd: false })])
    );
    // JST 19:00 Aug 14 = UTC 10:00 Aug 14; JST 21:00 Aug 14 = UTC 12:00 Aug 14.
    expect(ics).toContain("DTSTART:20260814T100000Z");
    expect(ics).toContain("DTEND:20260814T120000Z");
  });

  it("rolls DTEND to the next day when isOvernightEnd is true", () => {
    const ics = unfold(
      buildIcsCalendar([makeEvent({ startTime: "23:00", endTime: "01:00", isOvernightEnd: true })])
    );
    // JST 01:00 Aug 15 = UTC 16:00 Aug 14.
    expect(ics).toContain("DTEND:20260814T160000Z");
  });

  it("emits one VEVENT per event with a matching UID", () => {
    const events = [makeEvent({ id: "a" }), makeEvent({ id: "b" })];
    const ics = unfold(buildIcsCalendar(events));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:a@livelist");
    expect(ics).toContain("UID:b@livelist");
  });

  it("prefixes the title with the ticket-status marker when one exists", () => {
    const ics = unfold(buildIcsCalendar([makeEvent({ ticketStatus: "APPLIED", title: "Applied Show" })]));
    expect(ics).toContain("SUMMARY:[申] Applied Show");
  });

  it.each([
    ["NOT_PURCHASED", "[未]"],
    ["LOST", "[落]"],
  ] as const)("prefixes the title with %s's ticket-status marker %s", (ticketStatus, marker) => {
    const ics = unfold(buildIcsCalendar([makeEvent({ ticketStatus, title: "Show" })]));
    expect(ics).toContain(`SUMMARY:${marker} Show`);
  });

  it("omits the prefix for PURCHASED (no marker configured)", () => {
    const ics = unfold(buildIcsCalendar([makeEvent({ ticketStatus: "PURCHASED", title: "Purchased Show" })]));
    expect(ics).toContain("SUMMARY:Purchased Show");
  });

  it("ends the description with the bare edit page URL when an app origin is given", () => {
    const ics = unfold(
      buildIcsCalendar([makeEvent({ id: "evt-url" })], { appOrigin: "https://livelist.example.com" })
    );
    expect(ics).toMatch(/DESCRIPTION:.*\\nhttps:\/\/livelist\.example\.com\/events\/evt-url\r\n/);
  });

  it("omits the edit URL when no app origin is given", () => {
    const ics = unfold(buildIcsCalendar([makeEvent({ id: "evt-nourl" })]));
    expect(ics).not.toContain("/events/evt-nourl");
  });

  it("never includes memo in the description, even when set", () => {
    const withMemo = unfold(buildIcsCalendar([makeEvent({ memo: "楽しみ" })]));
    expect(withMemo).not.toContain("【メモ】");
  });

  it.each([
    ["POSTPONED", "[延]"],
    ["CANCELLED", "[止]"],
    ["NOT_ATTENDED", "[不]"],
  ] as const)("prefixes the title with %s's event-status marker %s", (eventStatus, marker) => {
    const ics = unfold(
      buildIcsCalendar([makeEvent({ ticketStatus: "PURCHASED", eventStatus, title: "Show" })])
    );
    expect(ics).toContain(`SUMMARY:${marker} Show`);
  });

  it("shows only the event-status marker, not the ticket-status one, when both could apply", () => {
    // Still "未購入" but cancelled — the ticket can no longer be purchased anyway.
    const ics = unfold(
      buildIcsCalendar([makeEvent({ ticketStatus: "NOT_PURCHASED", eventStatus: "CANCELLED", title: "Show" })])
    );
    expect(ics).toContain("SUMMARY:[止] Show");
    expect(ics).not.toContain("[未]");
  });
});
