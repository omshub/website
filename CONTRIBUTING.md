# Contribute to OMSHub

Check the issue and its assignee before you start. Coordinate with the assignee
if work is underway. Use [GitHub Discussions](https://github.com/omshub/website/discussions)
for questions or a [report template](.github/ISSUE_TEMPLATE) for a bug, a
course correction, or a feature request.

For documentation changes, check the links you edit. For code, create a
branch off `main` in your fork and [install the app](README.md#development).

## Choose a change

Run just the test files you need from the repository root. For example, to
change which fields appear in the catalog, edit the [row mapper](app/_components/courseTableRows.ts)
and check both `/` and `/course`:

```sh
pnpm test:ci --runInBand --runTestsByPath app/page.test.ts
```

Replace `app/page.test.ts` with one or more paths below. `pnpm test` starts
watch mode instead. Quote paths with brackets so the shell passes them to Jest.

| Change | Start here | Test file |
| --- | --- | --- |
| Catalog rows | [Home](app/page.tsx), [course table](app/_components/CoursesTable.tsx) | [`app/page.test.ts`](app/page.test.ts) |
| Search result contrast | [Spotlight search](src/components/SpotlightSearch.tsx) | [`src/components/__tests__/SpotlightSearch.contrast.test.tsx`](src/components/__tests__/SpotlightSearch.contrast.test.tsx) |
| Schedule and seats | [Term selection](app/schedule/_components/ScheduleContent.tsx) | [`app/schedule/_components/ScheduleContent.data.test.jsx`](app/schedule/_components/ScheduleContent.data.test.jsx) |
| Initial schedule data | [Server snapshot](app/schedule/_lib/serverSchedule.ts) | [`app/schedule/_lib/serverSchedule.test.ts`](app/schedule/_lib/serverSchedule.test.ts) |
| Degree progress | [Planner rules](app/planner/_lib/index.ts) | [`app/planner/_lib/index.test.ts`](app/planner/_lib/index.test.ts) |
| Tuition estimates | [Pricing](app/costs/pricing.ts), [calculator](app/costs/CostEstimator.tsx) | [`app/costs/_tests/CostEstimator.test.jsx`](app/costs/_tests/CostEstimator.test.jsx) |
| Guide filters | [Documents](app/documents/DocumentsContent.tsx) | [`app/documents/page.test.jsx`](app/documents/page.test.jsx) |
| Review display | [Review card](src/components/ReviewCard.tsx) | [`src/components/__tests__/ReviewCard.reading.test.jsx`](src/components/__tests__/ReviewCard.reading.test.jsx) |
| Review ownership | [Edit and delete](app/api/reviews/%5BreviewId%5D/route.ts) | [`app/api/reviews/[reviewId]/route.test.ts`](app/api/reviews/%5BreviewId%5D/route.test.ts) |
| Sign-in | [OAuth callback](app/auth/callback/route.ts) | [`app/auth/callback/route.test.ts`](app/auth/callback/route.test.ts) |
| Browser data requests | [Public reader](src/lib/courseData.ts) | [`src/lib/__tests__/courseData.test.js`](src/lib/__tests__/courseData.test.js) |
| Allowed public files | [Path validation](src/lib/courseDataUrl.ts) | [`src/lib/__tests__/courseDataUrl.test.ts`](src/lib/__tests__/courseDataUrl.test.ts) |
| Public fields and local samples | [Server reader](src/lib/courseDataSource.ts), [course fields](src/lib/courseDataFields.ts) | [`app/api/course-data/route.test.js`](app/api/course-data/route.test.js) |

For a review permissions change, check the route and sign-in together:

```sh
pnpm test:ci --runInBand --runTestsByPath 'app/api/reviews/[reviewId]/route.test.ts' app/auth/callback/route.test.ts
```

## Where changes belong

- Follow the [UI rules for contributors and coding agents](README.md#ui-rules-for-contributors-and-coding-agents).
- Keep page-specific UI, helpers, and tests with the route in [app](app).
  Reuse [shared components](src/components) across pages. Their tests live
  in [`src/components/__tests__`](src/components/__tests__).
- Keep network requests and data conversion in [src/lib](src/lib).
  Check the [browser and server paths](ARCHITECTURE.md#data-and-access-boundaries)
  before changing the fields a page receives.
- Keep samples used by one test beside that test. Share synthetic inputs such
  as the [tuition schedule](test/fixtures/syntheticSchedule.ts) in [test/fixtures](test/fixtures).
  These files do not seed the app. For manual sign-in and review checks,
  use the [local database](local/README.md) and [course sample](local/supabase/courses.json).

## Submit a change

Keep the change focused on one issue. Add a test for changed behavior, run the
relevant tests, and run `pnpm lint`. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/),
for example `fix(schedule): show remaining seats`. See the [commit types](.commitlintrc.json),
[examples](https://www.conventionalcommits.org/en/v1.0.0/#examples), and
[commit message guide](https://cbea.ms/git-commit).

Open a pull request against `main` with the issue number, the change, and the
checks you ran. Include screenshots for visual changes. Keep credentials,
account details, and private data out of commits, screenshots, and logs.

[CI](.github/workflows/ci.yml) runs `pnpm check:ci` for the UI rules, tests,
lint, and the production build. It checks [story types](docs/development.md#storybook)
separately.
