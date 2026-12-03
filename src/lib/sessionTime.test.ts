import { describe, expect, it } from "vitest";
import { istBadge, istDate, istTime, sessionStatus, timeRange } from "./sessionTime";

// 10:30 IST on 3 Dec 2026 is 05:00 UTC.
const START = "2026-12-03T05:00:00.000Z";
const END = "2026-12-10T05:00:00.000Z";

describe("IST formatting", () => {
  it("formats dates and times in IST whatever the browser zone", () => {
    expect(istDate(START)).toBe("Thu, 03 Dec 2026");
    expect(istTime(START)).toBe("10:30 AM");
    expect(istBadge(START)).toEqual({ month: "Dec", day: "3" });
  });

  it("crosses midnight correctly: 20:00 UTC is the next day in IST", () => {
    expect(istDate("2026-12-03T20:00:00.000Z")).toBe("Fri, 04 Dec 2026");
    expect(istTime("2026-12-03T20:00:00.000Z")).toBe("01:30 AM");
  });

  it("builds a time range labelled IST", () => {
    expect(timeRange(START, "2026-12-03T10:30:00.000Z")).toBe("10:30 AM to 04:00 PM IST");
    expect(timeRange(START)).toBe("10:30 AM IST");
  });

  it("gives no time for a date-only value (midnight IST) or a missing date", () => {
    expect(timeRange("2026-12-02T18:30:00.000Z", END)).toBeNull();
    expect(timeRange(undefined, END)).toBeNull();
    expect(istDate(null)).toBeNull();
    expect(istDate("not a date")).toBeNull();
  });
});

describe("sessionStatus", () => {
  it("is upcoming before the start, ongoing between start and end, ended after", () => {
    expect(sessionStatus(START, END, new Date("2026-12-03T04:59:00Z"))).toBe("upcoming");
    expect(sessionStatus(START, END, new Date("2026-12-03T08:30:00Z"))).toBe("ongoing");
    expect(sessionStatus(START, END, new Date("2026-12-10T05:00:00Z"))).toBe("ongoing");
    expect(sessionStatus(START, END, new Date("2026-12-10T05:01:00Z"))).toBe("ended");
  });

  it("runs a session with no end date until midnight IST of its start day", () => {
    expect(sessionStatus(START, null, new Date("2026-12-03T18:29:00Z"))).toBe("ongoing");
    expect(sessionStatus(START, null, new Date("2026-12-03T18:31:00Z"))).toBe("ended");
  });

  it("is unscheduled without a valid start", () => {
    expect(sessionStatus(undefined, END)).toBe("unscheduled");
  });
});
