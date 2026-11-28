import { FINISHING_SCHOOL_CATEGORIES } from "./courseCategories";

/** Finishing School levels. The source of truth is src/lib/courseCategories.ts. */
export const courseCategories: readonly string[] = FINISHING_SCHOOL_CATEGORIES;

export type CourseCategoriesType =
  | "Seminars/Webinar/Mentorship"
  | "Certificate Program"
  | "Corporate Training"
  | "Instrumentation Hands-on";
