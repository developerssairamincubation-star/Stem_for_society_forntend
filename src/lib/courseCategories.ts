/**
 * The one list of valid course types and categories.
 *
 * Our Academics is three skills. Industry Skills and Professional Skills are
 * "Skill Development" courses told apart by category; Finishing School is its
 * own course type whose category is a level. The backend validates the same
 * pairs on create and update, so Create Course, Edit Course and the admin
 * pages must all read from here rather than keep their own copies.
 */

export const COURSE_TYPES = ["Skill Development", "Finishing School"] as const;
export type CourseType = (typeof COURSE_TYPES)[number];

export const SKILL_DEVELOPMENT_CATEGORIES = [
  "Industry Skills",
  "Professional Skills",
] as const;

export const FINISHING_SCHOOL_CATEGORIES = [
  "Class 8 - 10",
  "Class 11 - 12",
  "Undergraduate",
  "Postgraduate",
] as const;

export type SkillDevelopmentCategory =
  (typeof SKILL_DEVELOPMENT_CATEGORIES)[number];
export type FinishingSchoolCategory =
  (typeof FINISHING_SCHOOL_CATEGORIES)[number];
export type CourseCategory = SkillDevelopmentCategory | FinishingSchoolCategory;

export const CATEGORIES_BY_COURSE_TYPE: Record<
  CourseType,
  readonly CourseCategory[]
> = {
  "Skill Development": SKILL_DEVELOPMENT_CATEGORIES,
  "Finishing School": FINISHING_SCHOOL_CATEGORIES,
};

export const DEFAULT_COURSE_TYPE: CourseType = "Skill Development";

export function isCourseType(value: unknown): value is CourseType {
  return (
    typeof value === "string" &&
    (COURSE_TYPES as readonly string[]).includes(value)
  );
}

/** Categories allowed for a course type; empty for an unknown type. */
export function categoriesFor(
  courseType: string | null | undefined,
): readonly CourseCategory[] {
  return isCourseType(courseType) ? CATEGORIES_BY_COURSE_TYPE[courseType] : [];
}

/** True only for an exact, valid course type and category pair. */
export function isValidCategory(
  courseType: string | null | undefined,
  category: string | null | undefined,
): boolean {
  if (!category) return false;
  return (categoriesFor(courseType) as readonly string[]).includes(category);
}

/**
 * Older courses were saved with free-text categories (or none). The admin
 * flags these so they can be corrected.
 */
export function needsCategory(course: {
  courseType?: string | null;
  category?: string | null;
}): boolean {
  return !isValidCategory(course.courseType, course.category);
}

/** Select options for a course type's categories. */
export function categoryOptions(courseType: string | null | undefined) {
  return categoriesFor(courseType).map((c) => ({ value: c, label: c }));
}

export const COURSE_TYPE_OPTIONS = COURSE_TYPES.map((t) => ({
  value: t,
  label: t,
}));

/**
 * The three Our Academy programmes. A course's programme is derived from its
 * stored pair, never stored itself:
 *   Skill Development + Industry Skills     -> Industry Skills
 *   Skill Development + Professional Skills -> Professional Skills
 *   Finishing School  + a level             -> Finishing School (the level is the audience)
 * Partners and admins choose a programme (and, for Finishing School, a level);
 * courseFieldsFor turns that back into the pair the API stores.
 */
export const ACADEMY_SKILLS = [
  "Industry Skills",
  "Professional Skills",
  "Finishing School",
] as const;
export type AcademySkill = (typeof ACADEMY_SKILLS)[number];

export const ACADEMY_SKILL_OPTIONS = ACADEMY_SKILLS.map((s) => ({
  value: s,
  label: s,
}));

/** Finishing School levels as Select options. */
export const FINISHING_SCHOOL_LEVEL_OPTIONS = FINISHING_SCHOOL_CATEGORIES.map(
  (l) => ({ value: l, label: l }),
);

/**
 * One page lists every Our Academy course: Upcoming Training & Events at
 * /training. The programme is a query parameter, so the home page, the Our
 * Academy menu, the programme cards and the footer all land on the same page
 * with the right heading and filter.
 */
export const ACADEMY_PAGE_PATH = "/training";
export const PROGRAMME_PARAM = "programme";

export function programmePath(skill?: AcademySkill | null): string {
  return skill
    ? `${ACADEMY_PAGE_PATH}?${PROGRAMME_PARAM}=${encodeURIComponent(skill)}`
    : ACADEMY_PAGE_PATH;
}

/** Where each programme's courses are listed on the public site. */
export const ACADEMY_SKILL_PATHS: Record<AcademySkill, string> = {
  "Industry Skills": programmePath("Industry Skills"),
  "Professional Skills": programmePath("Professional Skills"),
  "Finishing School": programmePath("Finishing School"),
};

/** The course detail page for an Our Academy course (it handles free enrolment as well as payment). */
export const academyCoursePath = (id: string) => `/academy-detail/${id}`;

export function isAcademySkill(value: unknown): value is AcademySkill {
  return (
    typeof value === "string" &&
    (ACADEMY_SKILLS as readonly string[]).includes(value)
  );
}

/** The programme of a course, or null when its pair is not a valid one (older courses). */
export function academySkillOf(course: {
  academySkill?: string | null;
  courseType?: string | null;
  course_type?: string | null;
  category?: string | null;
}): AcademySkill | null {
  if (isAcademySkill(course.academySkill)) return course.academySkill;
  const courseType = course.courseType ?? course.course_type;
  if (!isValidCategory(courseType, course.category)) return null;
  if (courseType === "Finishing School") return "Finishing School";
  return isAcademySkill(course.category) ? course.category : null;
}

/** The Finishing School level of a course (its audience), or null. */
export function finishingSchoolLevelOf(course: {
  courseType?: string | null;
  course_type?: string | null;
  category?: string | null;
}): FinishingSchoolCategory | null {
  const courseType = course.courseType ?? course.course_type;
  if (courseType !== "Finishing School") return null;
  return (FINISHING_SCHOOL_CATEGORIES as readonly string[]).includes(
    course.category ?? "",
  )
    ? (course.category as FinishingSchoolCategory)
    : null;
}

/**
 * The stored pair for a chosen programme. Finishing School needs a level;
 * without one the category is empty and fails validation.
 */
export function courseFieldsFor(
  skill: AcademySkill,
  level?: string | null,
): { courseType: CourseType; category: string } {
  if (skill === "Finishing School") {
    return { courseType: "Finishing School", category: level ?? "" };
  }
  return { courseType: "Skill Development", category: skill };
}
