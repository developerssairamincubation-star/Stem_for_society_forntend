import { describe, expect, it } from "vitest";
import {
  dayInZone,
  IDLE_BEFORE_DAILY_SIGN_OUT_MS,
  safeAreaReturnTo,
  sessionHasLapsed,
  stampSession,
} from "./session";

const IST = "Asia/Kolkata";
// 1 Dec 2026, given in UTC; India is UTC+5:30.
const at = (iso: string) => Date.parse(iso);
const MIN = 60 * 1000;

describe("dayInZone", () => {
  it("uses the India calendar day, not UTC", () => {
    // 20:00 UTC on 30 Nov is 01:30 on 1 Dec in India.
    expect(dayInZone(at("2026-11-30T20:00:00Z"), IST)).toBe("2026-12-01");
    expect(dayInZone(at("2026-11-30T18:00:00Z"), IST)).toBe("2026-11-30");
  });

  it("falls back to India when the configured zone is invalid", () => {
    expect(dayInZone(at("2026-11-30T20:00:00Z"), "Not/AZone")).toBe("2026-12-01");
  });
});

describe("sessionHasLapsed", () => {
  const signedInAt = at("2026-12-01T04:30:00Z"); // 10:00 IST, 1 Dec
  const sessionDay = "2026-12-01";

  it("keeps the session for the rest of the day, even when idle for hours", () => {
    expect(
      sessionHasLapsed({
        sessionDay,
        signedInAt,
        lastActiveAt: signedInAt,
        now: at("2026-12-01T18:00:00Z"), // 23:30 IST
        timeZone: IST,
      }),
    ).toBe(false);
  });

  it("ends an idle session after midnight India time", () => {
    expect(
      sessionHasLapsed({
        sessionDay,
        signedInAt,
        lastActiveAt: at("2026-12-01T17:00:00Z"), // 22:30 IST
        now: at("2026-12-02T03:30:00Z"), // 09:00 IST next day
        timeZone: IST,
      }),
    ).toBe(true);
  });

  it("does not end a session someone is using across midnight", () => {
    const now = at("2026-12-01T18:40:00Z"); // 00:10 IST, 2 Dec
    expect(
      sessionHasLapsed({
        sessionDay,
        signedInAt,
        lastActiveAt: now - 5 * MIN,
        now,
        timeZone: IST,
      }),
    ).toBe(false);
  });

  it("ends it once that late work stops for the idle limit", () => {
    const lastActiveAt = at("2026-12-01T18:40:00Z"); // 00:10 IST
    expect(
      sessionHasLapsed({
        sessionDay,
        signedInAt,
        lastActiveAt,
        now: lastActiveAt + IDLE_BEFORE_DAILY_SIGN_OUT_MS - MIN,
        timeZone: IST,
      }),
    ).toBe(false);
    expect(
      sessionHasLapsed({
        sessionDay,
        signedInAt,
        lastActiveAt,
        now: lastActiveAt + IDLE_BEFORE_DAILY_SIGN_OUT_MS,
        timeZone: IST,
      }),
    ).toBe(true);
  });

  it("waits while a save or upload is still running", () => {
    expect(
      sessionHasLapsed({
        sessionDay,
        signedInAt,
        lastActiveAt: signedInAt,
        now: at("2026-12-02T03:30:00Z"),
        busy: true,
        timeZone: IST,
      }),
    ).toBe(false);
  });

  it("works out the day for sessions saved before sessionDay existed", () => {
    expect(
      sessionHasLapsed({
        signedInAt,
        now: at("2026-12-02T03:30:00Z"),
        timeZone: IST,
      }),
    ).toBe(true);
    expect(sessionHasLapsed({ now: at("2026-12-02T03:30:00Z") })).toBe(false);
  });
});

describe("stampSession", () => {
  it("records when and on which day the session started", () => {
    const now = at("2026-12-01T04:30:00Z");
    expect(stampSession({ token: "t" }, now)).toEqual({
      token: "t",
      timestamp: now,
      sessionDay: dayInZone(now),
    });
  });
});

describe("safeAreaReturnTo", () => {
  it("accepts pages inside the same dashboard", () => {
    expect(safeAreaReturnTo("/admin/students?page=2", "/admin")).toBe(
      "/admin/students?page=2",
    );
    expect(safeAreaReturnTo("/partner", "/partner")).toBe("/partner");
  });

  it("refuses other areas, look-alikes and off-site paths", () => {
    expect(safeAreaReturnTo("/partner/students", "/admin")).toBeUndefined();
    expect(safeAreaReturnTo("/administrator", "/admin")).toBeUndefined();
    expect(safeAreaReturnTo("/admin//evil.com", "/admin")).toBeUndefined();
    expect(safeAreaReturnTo("/admin/\\evil.com", "/admin")).toBeUndefined();
    expect(safeAreaReturnTo("/admin/signin", "/admin")).toBeUndefined();
    expect(safeAreaReturnTo(null, "/admin")).toBeUndefined();
  });
});
