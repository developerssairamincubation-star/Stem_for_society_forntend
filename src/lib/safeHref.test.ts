import { describe, expect, it } from "vitest";
import { safeHref } from "./safeHref";

describe("safeHref", () => {
  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    " javascript:fetch('//x?'+localStorage.adminAuth)",
    "java\tscript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "not a link",
    "",
    "   ",
    null,
    undefined,
  ])("rejects %j", (value) => {
    expect(safeHref(value as string | null | undefined)).toBeUndefined();
  });

  it("keeps normal web and mail links", () => {
    expect(safeHref("https://www.linkedin.com/in/someone")).toBe(
      "https://www.linkedin.com/in/someone",
    );
    expect(safeHref("http://example.org/a?b=1#c")).toBe("http://example.org/a?b=1#c");
    expect(safeHref("mailto:info@example.org")).toBe("mailto:info@example.org");
  });

  it("adds https to a bare address", () => {
    expect(safeHref("meet.google.com/abc-defg-hij")).toBe(
      "https://meet.google.com/abc-defg-hij",
    );
    expect(safeHref("//zoom.us/j/123")).toBe("https://zoom.us/j/123");
  });
});
