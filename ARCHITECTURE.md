# How students find courses and reviews

A student comparing courses needs both a catalog and individual experiences.
OMSHub reads the catalog, enrollment snapshots, and averages from published
files. Supabase stores reviews and profiles. A new review can appear before
the next update to the course average.

## Request paths

Each arrow points to the service that receives a request.

```text
Browser --> Next.js on Vercel --> Published course files
Browser --> Next.js on Vercel --> Supabase Data API --> Postgres
Browser --> Supabase Auth (email code or OAuth)
Search crawler --> Next.js on Vercel (public pages and sitemap)
```

The [home page](app/page.tsx) combines catalog and statistics files. A
[course page](app/course/%5Bcourseid%5D/page.tsx) also reads the first page of
reviews. The browser requests more through `/api/reviews`. The
[recent reviews page](app/recents/page.tsx) uses `/api/reviews/recent` for
additional pages. [Public review reads](src/lib/supabase/publicReviews.ts)
do not use the visitor's session and can share a cache.

The [schedule](app/schedule/_components/ScheduleContent.tsx) reads a term index
and enrollment snapshots. A separate collector publishes data from Georgia
Tech OSCAR. Opening the schedule does not run that collector. For stale data,
include the term, course ID, displayed timestamp, and official source in a
[course data report](.github/ISSUE_TEMPLATE/course_data.yml).

Search crawlers are clients of the public website. The
[sitemap configuration](next-sitemap.config.js) lists public pages and asks
crawlers to skip API and account paths. Robots rules do not enforce access.

## Data and access boundaries

- Production renders course and student pages on the server. Browser requests
  use [allowlisted paths](src/lib/courseDataUrl.ts) on the same origin.
  In previews and ordinary development, the browser reads those paths on
  `https://www.omshub.org` without credentials or referrers. The
  [local option](local/README.md) uses same-origin synthetic files instead.
  The [server reader](src/lib/courseDataSource.ts) selects public fields.
  Repository credentials stay on the server.
- For student tools that use published guides or tuition schedules, check the
  file reader rather than the reviews database. The local sample does not
  provide those files. An unavailable estimate does not mean tuition is zero.
- [Supabase Auth](src/context/AuthContext.tsx) handles email codes and Google
  or GitHub sign-in. The [callback](app/auth/callback/route.ts) exchanges an
  OAuth code for a session. A browser can see the publishable key. It does
  not grant access to another student's account.
- The [review route](app/api/reviews/route.ts) gets the author ID from
  [verified claims](src/lib/supabase/auth.ts). [Edits and deletes](app/api/reviews/%5BreviewId%5D/route.ts)
  check ownership. [Postgres row-level security](supabase/migrations) restricts
  writes by user. Account responses use [private cache headers](src/lib/cacheHeaders.ts).

## Contributor access

[GitHub Actions](.github/workflows/ci.yml) runs the application checks.
[Chromatic](.github/workflows/chromatic.yml) publishes Storybook separately.
The [layout](app/layout.tsx) includes analytics integrations. Leave analytics
IDs unset for local development.

The [first contributor check](CONTRIBUTING.md#run-your-first-check) needs no
service accounts. If a change needs hosted access, use the
[team contact](README.md#resources) to request an invitation for your own
account. Include the issue, service, and minimum role needed. Never share
credentials or use real student records as fixtures.
