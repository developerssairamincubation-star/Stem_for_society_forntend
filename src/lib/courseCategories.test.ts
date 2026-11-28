import { describe, expect, it } from "vitest";
import {
  ACADEMY_SKILL_PATHS,
  academyCoursePath,
  programmePath,
  academySkillOf,
  ACADEMY_SKILLS,
  courseFieldsFor,
  finishingSchoolLevelOf,
  categoriesFor,
  categoryOptions,
  COURSE_TYPES,
  FINISHING_SCHOOL_CATEGORIES,
  isCourseType,
  isValidCategory,
  needsCategory,
  SKILL_DEVELOPMENT_CATEGORIES,
} from "./courseCategories";
import { courseCategories } from "./data";

describe("course types and categories", () => {
  it("lists the two course types of Our Academics", () => {
    expect(COURSE_TYPES).toEqual(["Skill Development", "Finishing School"]);
    expect(isCourseType("Skill Development")).toBe(true);
    expect(isCourseType("skill development")).toBe(false);
    expect(isCourseType(undefined)).toBe(false);
  });

  it("gives Skill Development the two skills and Finishing School the four levels", () => {
    expect(categoriesFor("Skill Development")).toEqual([
      "Industry Skills",
      "Professional Skills",
    ]);
    expect(categoriesFor("Finishing School")).toEqual([
      "Class 8 - 10",
      "Class 11 - 12",
      "Undergraduate",
      "Postgraduate",
    ]);
    expect(categoriesFor("Workshop")).toEqual([]);
    expect(categoriesFor(null)).toEqual([]);
  });

  it("accepts only exact pairs", () => {
    expect(isValidCategory("Skill Development", "Industry Skills")).toBe(true);
    expect(isValidCategory("Finishing School", "Undergraduate")).toBe(true);
    // Right value, wrong type.
    expect(isValidCategory("Finishing School", "Industry Skills")).toBe(false);
    expect(isValidCategory("Skill Development", "Postgraduate")).toBe(false);
    // Case and spacing matter: the Our Academics menus filter on these exact strings.
    expect(isValidCategory("Skill Development", "industry skills")).toBe(false);
    expect(isValidCategory("Finishing School", "Class 8-10")).toBe(false);
    expect(isValidCategory("Skill Development", "")).toBe(false);
    expect(isValidCategory(undefined, "Industry Skills")).toBe(false);
  });

  it("flags legacy free-text categories as needing a fix", () => {
    expect(needsCategory({ courseType: "Skill Development", category: "Technology" })).toBe(true);
    expect(needsCategory({ courseType: "Skill Development", category: null })).toBe(true);
    expect(needsCategory({ courseType: null, category: "Industry Skills" })).toBe(true);
    expect(needsCategory({ courseType: "Skill Development", category: "Professional Skills" })).toBe(false);
  });

  it("builds Select options for a type", () => {
    expect(categoryOptions("Skill Development")).toEqual(
      SKILL_DEVELOPMENT_CATEGORIES.map((c) => ({ value: c, label: c })),
    );
    expect(categoryOptions("nope")).toEqual([]);
  });

  it("keeps the older data.ts export in step with the shared module", () => {
    expect(courseCategories).toEqual(FINISHING_SCHOOL_CATEGORIES);
  });
});

describe("Our Academy programmes", () => {
  it("are the three programmes", () => {
    expect(ACADEMY_SKILLS).toEqual(["Industry Skills", "Professional Skills", "Finishing School"]);
  });

  it("derives the programme from the stored pair", () => {
    expect(academySkillOf({ courseType: "Skill Development", category: "Industry Skills" })).toBe("Industry Skills");
    expect(academySkillOf({ courseType: "Skill Development", category: "Professional Skills" })).toBe("Professional Skills");
    expect(academySkillOf({ course_type: "Finishing School", category: "Class 8 - 10" })).toBe("Finishing School");
    expect(academySkillOf({ courseType: "Skill Development", category: "Technology" })).toBeNull();
    expect(academySkillOf({ courseType: "Finishing School", category: "Industry Skills" })).toBeNull();
    expect(academySkillOf({ academySkill: "Professional Skills" })).toBe("Professional Skills");
  });

  it("reads the Finishing School level", () => {
    expect(finishingSchoolLevelOf({ courseType: "Finishing School", category: "Postgraduate" })).toBe("Postgraduate");
    expect(finishingSchoolLevelOf({ courseType: "Skill Development", category: "Industry Skills" })).toBeNull();
    expect(finishingSchoolLevelOf({ courseType: "Finishing School", category: "Technology" })).toBeNull();
  });

  it("turns a programme choice back into the stored pair", () => {
    expect(courseFieldsFor("Industry Skills")).toEqual({ courseType: "Skill Development", category: "Industry Skills" });
    expect(courseFieldsFor("Professional Skills", "Undergraduate")).toEqual({ courseType: "Skill Development", category: "Professional Skills" });
    expect(courseFieldsFor("Finishing School", "Class 11 - 12")).toEqual({ courseType: "Finishing School", category: "Class 11 - 12" });
    expect(courseFieldsFor("Finishing School")).toEqual({ courseType: "Finishing School", category: "" });
  });

  it("round-trips every valid pair", () => {
    for (const skill of ACADEMY_SKILLS) {
      const levels = skill === "Finishing School" ? FINISHING_SCHOOL_CATEGORIES : [null];
      for (const level of levels) {
        const fields = courseFieldsFor(skill, level);
        expect(academySkillOf(fields)).toBe(skill);
      }
    }
  });
});

describe("one page for every programme", () => {
  it("links each programme to Upcoming Training & Events with its filter", () => {
    expect(programmePath()).toBe("/training");
    expect(programmePath(null)).toBe("/training");
    expect(programmePath("Industry Skills")).toBe("/training?programme=Industry%20Skills");
    expect(programmePath("Finishing School")).toBe("/training?programme=Finishing%20School");
    for (const skill of ACADEMY_SKILLS) {
      const url = new URL(ACADEMY_SKILL_PATHS[skill], "https://example.org");
      expect(url.pathname).toBe("/training");
      expect(url.searchParams.get("programme")).toBe(skill);
    }
  });

  it("opens an Our Academy course on its detail page", () => {
    expect(academyCoursePath("abc")).toBe("/academy-detail/abc");
  });
});
