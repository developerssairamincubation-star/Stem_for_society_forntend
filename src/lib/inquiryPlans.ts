import { trainingPlans } from "../sfs/data/trainingPlans";
import type { InquiryPlan } from "../types/inquiry";

/**
 * Display names for inquiry plan ids. The four institution plans take their
 * titles from the public plan data, so a rename there shows up in the admin
 * too; "custom" is the Discuss custom needs form.
 */
export function inquiryPlanTitle(plan: InquiryPlan | null | undefined): string | null {
  if (!plan) return null;
  // The Discuss Custom Needs form (and the FAQ's Contact Support) on the Institutions page.
  if (plan === "custom") return "Custom needs";
  return trainingPlans.find((p) => p.id === plan)?.title ?? plan;
}

/** "Plan 1" ... "Plan 4", or null for custom / unknown. */
export function inquiryPlanCategory(plan: InquiryPlan | null | undefined): string | null {
  if (!plan) return null;
  return trainingPlans.find((p) => p.id === plan)?.category ?? null;
}
