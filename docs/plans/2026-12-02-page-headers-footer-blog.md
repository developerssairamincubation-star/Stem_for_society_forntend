# Implementation plan: page headers, blog header height, footer newsletter

Date: 2 December 2026
Branch: `version-3` (sfs_v3_forntend). All changes are in the version 3 website only.

## Requested changes

| # | Request | Where |
|---|---|---|
| 1 | Remove the newsletter from the footer | `src/sfs/components/Footer.tsx` |
| 2 | Make the community blog page header thinner so it does not take up the whole screen | `/blog` (`src/pages/Blog.tsx`), `/blogs` (`src/pages/BlogListing.tsx`) |
| 3 | Every page with a blue header gets a related background photo, for a more professional look (Academy, Institutions-related pages, Skills programmes and others) | `PageHero` in `src/sfs/components/page/PageFrame.tsx` and every page that uses it |
| 4 | When a particular programme is opened, its own cover image becomes the header background | `/course-detail/:id`, `/training/:id`, `/academy-detail/:courseId`, `/blogs/:id` |

## Approach

### 1. Footer newsletter
- Delete the `Newsletter` form component and the "Subscribe" column from the footer.
- Rebalance the footer grid from four columns to three so there is no empty gap.
- Remove the now-unused `newsletterEndpoint` import (the config value stays, harmless).

### 2. Thinner blog header
- Add a `compact` option to `PageHero`: less top/bottom padding and a smaller title.
- Use it on `/blog` and `/blogs`, so the article list starts within the first screen.
- Keep only the opening sentence of the long introduction visible; the rest folds under a "Read more" toggle
  (no text is removed). Measured on `/blog`: phone 821px → 421px, desktop 517px → 381px.

### 3. Background photos on blue headers
- Add a `background` option to `PageHero`. The photo fills the header behind a deep-blue gradient
  (strong on the text side, lighter on the right), so white text keeps its contrast and the brand blue stays.
- Photos come from images already in `public/images` (no new downloads):

| Page | Route | Photo |
|---|---|---|
| Training & Events (Academy) | `/training` | `hero-v2.jpg` |
| Industry Skills programme filter | `/training?programme=…` | `program-industry.jpg` |
| Professional Skills programme filter | `/training?programme=…` | `program-professional.jpg` |
| Finishing School programme filter | `/training?programme=…` | `program-finishing.jpg` |
| My Courses | `/courses` | `network.jpg` |
| Scientific Communication (blog) | `/blog`, `/blogs` | `institutions/digital.jpg` |
| Create your Article | `/blog-article` | `institutions/digital.jpg` |
| Campus Ambassador application | `/campus-ambassador-booking` | `institutions/campus-hero.jpg` |
| Privacy, Refund, Terms | `/privacy-policy`, `/refund-policy`, `/terms-condition` | `institutions/campus-innovate.jpg` |

- The Home, Institutions, Partner With Us, Community and Campus Ambassador landing pages already have their
  own photo or light hero (not blue), so they are left as they are.

### 4. Programme cover as header
- Course detail, training detail, academy detail and blog detail pass the item's own cover image as `background`.
- When an item has no cover, the page falls back to the plain blue header (no broken image).

## Checks
- `npx tsc --noEmit` and `npm run build` pass.
- In the browser: footer has no newsletter; `/blog` header is visibly shorter; each listed page shows its photo
  with readable white text; a programme detail page shows that programme's cover; phone width (375px) still fits.
- Nothing is committed until the user says so.
