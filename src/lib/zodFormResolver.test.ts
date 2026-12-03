import { describe, expect, it } from "vitest";
import * as z from "zod";
import { zodFormResolver } from "./zodFormResolver";

const schema = z.object({
  title: z.string().min(3, "Title is required"),
  startDate: z.date({ error: "Start date is required" }),
  lessons: z.array(z.object({ title: z.string().min(3, "Lesson title is required") })),
});
const validate = zodFormResolver(schema);

describe("zodFormResolver", () => {
  it("returns no errors for valid values", () => {
    expect(validate({ title: "Intro", startDate: new Date(), lessons: [{ title: "One" }] })).toEqual({});
  });

  it("keys errors by field path, nested ones with dots", () => {
    const errors = validate({ title: "", startDate: new Date(), lessons: [{ title: "ok!" }, { title: "" }] });
    expect(errors).toEqual({ title: "Title is required", "lessons.1.title": "Lesson title is required" });
  });

  it("uses the custom message when a date is missing", () => {
    // The form holds null until a date is picked.
    expect(validate({ title: "Intro", startDate: null, lessons: [] }).startDate).toBe("Start date is required");
  });
});
