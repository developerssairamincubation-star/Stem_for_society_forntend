/**
 * Background photos for the blue page headers (PageHero `background`). All are local files in public/images.
 * Detail pages (a single course, training, academy course or blog post) use that item's own cover instead.
 */
export const headerImages = {
  /** Training & Events / Our Academy listing. Each programme filter uses its own picture from `programs`. */
  academy: '/images/hero-v2.jpg',
  /** A signed-in student's enrolled courses. */
  myCourses: '/images/network.jpg',
  /** Scientific Communication (blog listing and article writing). */
  blog: '/images/institutions/digital.jpg',
  /** Campus Ambassador application form. */
  campusAmbassador: '/images/institutions/campus-hero.jpg',
  /** Privacy, refund and terms pages. */
  policy: '/images/institutions/campus-innovate.jpg',
} as const
