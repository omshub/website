# OMSHub

[![license](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
![contributors count](https://img.shields.io/github/contributors/omshub/website)
![pull requests closed](https://img.shields.io/github/issues-pr-closed/omshub/website)

A website for Online Master's of Science (OMS) course reviews at Georgia Tech.

## Development

Use Node.js 26.15.1 ([`.nvmrc`](.nvmrc)) and pnpm 12.31.0
([`packageManager`](package.json)). With nvm, run `nvm install` from the
repository root. Node.js 26 no longer includes Corepack. To use pnpm without
a global install, run `npm exec --package=pnpm@12.31.0 -- sh` and continue in
that shell. For a container or Nix, see
[alternative environments](docs/development.md#alternative-environments).

Install the app and check the public course API:

```sh
pnpm install --frozen-lockfile
pnpm test:ci --runInBand --runTestsByPath app/api/course-data/route.test.js
```

Expect `PASS app/api/course-data/route.test.js`. After installation, this check
needs no network, credentials, database, or server. [Find the code and test for
your change](CONTRIBUTING.md#choose-a-change).

Run `pnpm install --frozen-lockfile` again after dependency changes.
Scripts and commit hooks reject stale installs.

### Run the site locally

Start without an environment file or service keys:

```sh
pnpm dev --hostname 127.0.0.1
```

Open <http://127.0.0.1:3000/privacy> and look for **Privacy Policy**.
Next.js downloads [Google Fonts](app/fonts.ts) at compile time. The catalog
and student tools read [public data](ARCHITECTURE.md#data-and-access-boundaries)
over the network.

- For sign-in and review changes, use [local Supabase](local/README.md) with
  synthetic data and a local inbox. This option needs Docker and the Supabase CLI.
- For component previews, follow the [Storybook setup](docs/development.md#storybook).
  The app install skips Storybook.
- See [optional development tools](docs/development.md#app-commands) for
  debugging, formatting, production previews, and hosted sign-in.

### UI rules for contributors and coding agents
- Return [PageLayout](app/_components/PageLayout.tsx) from new pages. Supply
  `badge`, `title`, and `description`. Put the content inside the layout.
  It handles the page heading, theme, width, and spacing. Use `size='xl'`
  for wide tables, as on [Courses](app/course/page.tsx).

- Reuse [React components](src/components) before adding new ones. Use Mantine
  for controls such as `Button`, `Select`, and `Drawer`. Set shared defaults
  in the [Mantine theme](src/components/providers/MantineProvider.tsx).
- Use Tailwind utilities for layout, breakpoints, and visual states. For example,
  use `className="grid gap-4 md:grid-cols-2"` for a responsive pair of fields.
  Use complete class names so Tailwind can detect them at build time.
- Keep [the Tailwind entry point](app/tailwind.css) for framework imports,
  tokens, and variants. Do not add CSS modules, custom selectors, `<style>`
  blocks, or static inline styles. Use inline values only for data that changes
  at runtime, such as a chart point's position.
- Check keyboard focus, light and dark themes, and narrow screens in a browser.
  For printable pages, also check print preview.
- Add a Storybook example for shared UI in `src/components` or `app/_components`.
  Import the component into a `src/**/*.stories.tsx` file and use it as
  `component` or render it in JSX. A story for a parent can cover its children.
  Export default metadata and at least one named story object.
- Show meaningful states with synthetic data. For interactive UI, use `play`
  to check what a student can do. Add new student workflows to the
  [coverage check](.eslint/check-stories.mjs) alongside their stories.

Run `pnpm check:stories` to find missing coverage without installing Storybook.
`pnpm check:ui` also checks styling and runs ESLint. The pre-commit hook checks
the staged version, including story deletions. CI checks the full repository
and type-checks stories, even if you skip the hook.

`omshub/prefer-mantine` flags native form controls, unstyled buttons and
custom widgets such as `<div role="dialog">`. Use `NativeSelect` for native
select behavior or `Modal` for a dialog. Hidden inputs and plain layout markup
are fine. When no shared or Mantine component fits, explain the constraint
on that control, for example `<button /* mantine-exception: the drag library requires a direct DOM handle */>`.
The same rules apply to all controls. The hook and CI reject bulk ESLint
suppressions.

## Resources

[Contact our team!](mailto:gt.omshub@gmail.com)

### OMSHub

- Production - https://omshub.org
- Storybook - https://storybook.omshub.org

### OMS program home pages

- OMS Computer Science (OMSCS) - https://omscs.gatech.edu
- OMS Cybersecurity (OMSCY) - https://pe.gatech.edu/degrees/cybersecurity
- OMS Analytics (OMSA) - https://pe.gatech.edu/degrees/analytics

## Tech stack

The site uses TypeScript, the [Next.js App Router](https://nextjs.org/),
[Mantine](https://mantine.dev/), [Tailwind CSS](https://tailwindcss.com/),
and [Supabase](https://supabase.com/).
See the [service architecture](ARCHITECTURE.md) for how Vercel serves the
site and where to request access.
