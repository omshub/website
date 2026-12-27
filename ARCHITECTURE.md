# How students find courses and reviews

A student comparing courses needs both a catalog and individual experiences.
OMSHub reads the catalog, enrollment snapshots, and averages from published
files. Supabase stores reviews and profiles. A new review can appear before
the next update to the course average.

## Request paths

Arrows point to the service or storage each part uses in production.
The browser saves plans locally and signs in with Supabase Auth. Next.js
on Vercel reads public fields from published files and accesses reviews
in Postgres through the Supabase Data API.

```mermaid
---
config:
  layout: dagre
  flowchart:
    diagramPadding: 54
    minNodeWidth: 60
    nodeSpacing: 16
    rankSpacing: 32
    padding: 6
---
flowchart TD
    accTitle: Where OMSHub keeps plans, course data and reviews
    accDescr: Plans stay in the browser. The browser uses Next.js for pages and Supabase Auth for sign-in. Next.js selects public fields from course and tuition files and uses the Supabase Data API for reviews in Postgres.
    browser(Browser<br/>Plans stay here) --> site(Next.js<br/>pages and API)
    browser --> auth(Supabase<br/>sign-in)
    site --> api(Supabase<br/>Data API)
    site --> files(Course and<br/>tuition files)
    api --> reviews[(Reviews<br/>in Postgres)]
    classDef default stroke:#808080
```

### Module ownership

- **Plans.** The [Planner](app/planner/Planner.tsx) computes progress and
  the [cost summary](app/planner/PlanCost.tsx) in the browser using
  [term pricing](app/costs/pricing.ts). The [page](app/planner/page.tsx)
  loads published rates without sending the plan or residency choice.
  [Local storage](app/planner/storage.ts) saves the plan, not the residency
  choice or calculated totals.
- **Published files.** The [home page](app/page.tsx) combines the catalog and
  statistics through [server readers](src/lib/staticData.ts). The
  [student tools](src/lib/studentResources.ts) read guides and tuition schedules.
- **Reviews.** The [course](app/course/%5Bcourseid%5D/page.tsx) and
  [recent reviews](app/recents/page.tsx) pages load the first batch from
  Postgres through the [public reader](src/lib/supabase/publicReviews.ts).
  The browser requests more from [course reviews](app/api/reviews/route.ts)
  or [recent reviews](app/api/reviews/recent/route.ts).
- **Auth.** The [auth provider](src/context/AuthContext.tsx) requests email
  codes or starts Google or GitHub sign-in. The [login drawer](src/components/LoginDrawer.tsx)
  verifies email codes. The [callback](app/auth/callback/route.ts) exchanges
  an OAuth code for a session.

### Publishing and indexing

The [schedule](app/schedule/_components/ScheduleContent.tsx) reads a term index
and enrollment snapshots. A separate collector publishes data from Georgia
Tech OSCAR. Opening the schedule does not run that collector. For stale data,
include the term, course ID, displayed timestamp, and official source in a
[course data report](.github/ISSUE_TEMPLATE/course_data.yml).

Search crawlers are clients of the public website. The
[sitemap configuration](next-sitemap.config.js) lists public pages and asks
crawlers to skip API and account paths. Robots rules do not enforce access.

## Data and access boundaries

- In production, server-rendered pages and the [course data API](app/api/course-data/%5B...path%5D/route.ts)
  share a [reader](src/lib/courseDataSource.ts) that selects public fields.
  The [file loader](src/lib/courseDataFile.ts) keeps repository credentials
  on the server. The browser requests course data from the same origin.
- In previews and ordinary development, [Next.js](next.config.js) switches
  course and student pages to the [browser reader](src/lib/courseData.ts).
  It requests [allowed paths](src/lib/courseDataUrl.ts) on `https://www.omshub.org`
  without credentials or referrers. This includes [guides and tuition](src/lib/studentResourceFields.ts).
- [Local Supabase](local/README.md) uses the same-origin API with a synthetic
  catalog and schedule. Missing files return 404 without a public fallback.
  The sample has no guides or tuition schedules. An unavailable estimate
  does not mean tuition is zero.
- Public review reads do not use the visitor's session and can share a cache.
  The publishable key is visible to the browser. It does not grant access to
  another student's account.
- The [review route](app/api/reviews/route.ts) gets the author ID from
  [verified claims](src/lib/supabase/auth.ts). [Edits and deletes](app/api/reviews/%5BreviewId%5D/route.ts)
  check ownership. [Postgres row-level security](supabase/migrations) restricts
  writes by user. Account responses use [private cache headers](src/lib/cacheHeaders.ts).

## Contributor access

[GitHub Actions](.github/workflows/ci.yml) runs the application checks.
[Chromatic](.github/workflows/chromatic.yml) publishes Storybook separately.
The [layout](app/layout.tsx) includes analytics integrations. Leave analytics
IDs unset for local development.

The [first contributor check](README.md#development) needs no
service accounts. If a change needs hosted access, use the
[team contact](README.md#resources) to request an invitation for your own
account. Include the issue, service, and minimum role needed. Never share
credentials or use real student records as fixtures.
