import type { CourseMode } from "./CourseDetailLayout";

/** The standard terms for a course, by how it is delivered. */
export function courseTerms(mode: CourseMode = "ONLINE"): [string, string][] {
  if (mode === "OFFLINE")
    return [
      ["Attendance:", "Arrive at the venue 20 minutes early for check-in and material collection."],
      ["Fees:", "Registration fees and refunds are processed strictly as per the Refund Policy."],
      ["Property:", "Participants are liable for any damage caused to venue equipment or tools."],
      ["Privacy:", "Personal info shared with STEM for Society and providers for registration."],
      ["Safety:", "Must follow all onsite safety protocols and venue-specific guidelines."],
    ];
  if (mode === "HYBRID")
    return [
      ["Access:", "Class link and venue details will be shared prior to the session. Join or arrive early."],
      ["Requirements:", "Stable internet for online; follow onsite safety protocols for offline attendance."],
      ["Fees:", "Registration fees and refunds are processed strictly as per the Refund Policy."],
      ["Privacy:", "Data shared with STEM for Society and providers per data protection laws."],
      ["Conduct:", "Unauthorized recording or distribution of digital content is prohibited."],
    ];
  return [
    ["Access:", "Link shared on session day; join 10 minutes early for tech checks."],
    ["Requirements:", "Stable internet connection and functional audio/video hardware required."],
    ["Fees:", "Registration fees and refunds are processed strictly as per the Refund Policy."],
    ["Privacy:", "Data shared with STEM for Society and providers per data protection laws."],
    ["Conduct:", "Unauthorized recording or distribution of digital content is prohibited."],
  ];
}
