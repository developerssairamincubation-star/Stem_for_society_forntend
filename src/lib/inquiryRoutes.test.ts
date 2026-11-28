import { describe, expect, it } from "vitest";
import { legacyInquiriesRedirect } from "./inquiryRoutes";

const redirect = (query: string) =>
  legacyInquiriesRedirect(new URLSearchParams(query));

describe("legacyInquiriesRedirect", () => {
  it("sends the bare list to the Institutions page", () => {
    expect(redirect("")).toBe("/admin/institutions");
    expect(redirect("kind=institution")).toBe("/admin/institutions");
  });

  it("keeps institution filters as they are", () => {
    expect(redirect("plan=foundation&status=new&page=2")).toBe(
      "/admin/institutions?plan=foundation&status=new&page=2",
    );
  });

  it("sends partner inquiries to the registrations tab with prefixed filters", () => {
    expect(redirect("kind=partner")).toBe("/admin/partners?tab=registrations");
    expect(redirect("kind=partner&status=new&q=acme&plan=foundation")).toBe(
      "/admin/partners?tab=registrations&rstatus=new&rq=acme",
    );
  });

  it("drops params the lists do not use", () => {
    expect(redirect("foo=bar&owner=a1")).toBe("/admin/institutions?owner=a1");
  });
});
