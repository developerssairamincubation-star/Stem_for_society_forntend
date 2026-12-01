import { describe, expect, it } from "vitest";
import { normaliseApiUrl } from "./apiUrl";

describe("normaliseApiUrl", () => {
  it("adds https to a bare host (the production outage)", () => {
    expect(normaliseApiUrl("stem-for-society-backend.vercel.app")).toBe(
      "https://stem-for-society-backend.vercel.app",
    );
  });

  it("keeps a full https URL as it is", () => {
    expect(normaliseApiUrl("https://sfsbackendv2-72xla.ondigitalocean.app")).toBe(
      "https://sfsbackendv2-72xla.ondigitalocean.app",
    );
  });

  it("removes trailing slashes", () => {
    expect(normaliseApiUrl("https://api.stemforsociety.org/")).toBe(
      "https://api.stemforsociety.org",
    );
  });

  it("removes wrapping quotes pasted into a dashboard", () => {
    expect(normaliseApiUrl(`"https://api.stemforsociety.org"`)).toBe(
      "https://api.stemforsociety.org",
    );
  });

  it("uses http for a bare localhost address", () => {
    expect(normaliseApiUrl("localhost:3001")).toBe("http://localhost:3001");
  });

  it("falls back to the local API when unset", () => {
    expect(normaliseApiUrl(undefined)).toBe("http://localhost:3001");
    expect(normaliseApiUrl("  ")).toBe("http://localhost:3001");
  });
});
