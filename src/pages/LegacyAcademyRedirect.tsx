import { Navigate, useSearchParams } from "react-router-dom";
import {
  type AcademySkill,
  FINISHING_SCHOOL_CATEGORIES,
  isAcademySkill,
  programmePath,
} from "../lib/courseCategories";

/**
 * The old Skill Development and Finishing School pages now live on Upcoming
 * Training & Events (/training), filtered by programme. Old links and bookmarks
 * land on the matching programme:
 *   /skill-development?category=Industry Skills -> Industry Skills
 *   /skill-development                          -> all programmes
 *   /finishing-school                           -> Finishing School
 */
export default function LegacyAcademyRedirect({
  programme,
}: {
  programme?: AcademySkill;
}) {
  const [params] = useSearchParams();
  const category = params.get("category");
  const fromCategory: AcademySkill | null = isAcademySkill(category)
    ? category
    : category &&
        (FINISHING_SCHOOL_CATEGORIES as readonly string[]).includes(category)
      ? "Finishing School"
      : null;
  return <Navigate to={programmePath(programme ?? fromCategory)} replace />;
}
