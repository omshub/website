# OMSHub

[![license](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
![contributors count](https://img.shields.io/github/contributors/omshub/website)
![pull requests closed](https://img.shields.io/github/issues-pr-closed/omshub/website)

A website for Online Master's of Science (OMS) course reviews at Georgia Tech.

## Resources

[Contact our team!](mailto:gt.omshub@gmail.com)

### OMSHub

- Production - https://omshub.org
- Storybook - https://storybook.omshub.org

### OMS program home pages

- OMS Computer Science (OMSCS) - https://omscs.gatech.edu
- OMS Cybersecurity (OMSCY) - https://pe.gatech.edu/degrees/cybersecurity
- OMS Analytics (OMSA) - https://pe.gatech.edu/degrees/analytics

### Other

- How to Write a Git Commit Message - https://cbea.ms/git-commit

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router)
- **UI Components**: [Mantine 7](https://mantine.dev/)
- **Database & Auth**: [Supabase](https://supabase.com/)
- **Language**: TypeScript
- **Styling**: Mantine CSS-in-JS + CSS Variables
- **Deployment**: Vercel

See the [service architecture](ARCHITECTURE.md) for how the site reads courses
and reviews and where to request access.

## Development

Start with the [contributor guide](CONTRIBUTING.md) for a first check without
credentials, a database, or a running server.

### Run the site locally

Use Node.js 24 (`.nvmrc`) and pnpm 10.28.0 (`packageManager` in `package.json`).
With nvm and the Corepack bundled with Node.js 24, run `nvm install` and `corepack enable pnpm`
from the repository root.

For synthetic courses, reviews, and email sign-in, follow the
[local Supabase guide](local/README.md). This host-only setup needs Docker
and the Supabase CLI. Use a checkout without environment files.

For the standard app without a local database, run:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000/privacy` and look for the Privacy Policy heading.
Both app modes use [Google Fonts](app/fonts.ts) at compile time. The standard
app also reads public course data over the network. For reviews and sign-in,
copy `example.env` to `.env.local` if you don't already have one.
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for
a **nonproduction** project, then restart `pnpm dev`. Leave analytics and site
verification unset. Never put private keys in `NEXT_PUBLIC_` variables.

Reuse the installation until dependencies change. For source-only reviews, skip
installation entirely.

### Optional tools

- **Debugger:** Use `pnpm dev:debug` instead of `pnpm dev` to enable the Node.js inspector.
- **Storybook:** After the app install, run `pnpm --filter ./.storybook install --frozen-lockfile`,
  then `pnpm storybook` and open `http://localhost:6006`. Run `pnpm typecheck:stories` to check
  types or `pnpm build-storybook` to produce `storybook-static`. Chromatic publishes on push.
- **Production preview:** Run `pnpm build` and then `pnpm start`. The required
  `Test, lint, and build` check runs `pnpm check:ci` for pull requests to `main`.
- **Dev container:** Open the project in VS Code with the Dev Containers extension and Docker.
  Choose **Reopen in Container**. The container installs app dependencies on creation.
  Set up `.env.local` as above and run `pnpm dev` in the container.

### Getting started (Nix flake, optional)

A [Nix](https://nixos.org/) flake provides Node.js 24 and pnpm 10.28.0 in a development shell without
installing them globally or changing the existing devcontainer and Node.js/pnpm workflows.

1. [Install Nix](https://nixos.org/download/) and enable the `nix-command` and `flakes` experimental
   features.
2. From the repository root, run `nix develop`. The first run fetches the pinned nixpkgs inputs and
   builds the pinned pnpm version, so it needs network access and may take a few minutes.
3. Inside the shell, install and run the project with the usual commands, for example
   `pnpm install --frozen-lockfile` and `pnpm dev`.

The shell pins Node.js to `nodejs_24` (matching `.nvmrc`) and pnpm to the exact version in
`package.json`'s `packageManager` field. `flake.lock` pins the nixpkgs revision used to build them.
To update the lock file, run `nix flake update` and verify that `node --version` and `pnpm --version`
inside `nix develop` still satisfy `.nvmrc` and `package.json`. When either project version changes,
update the matching Node.js package or the `pnpm` override's version and hash in `flake.nix`, then
refresh `flake.lock`.

### pnpm development scripts

- `pnpm dev` — Starts the application in development mode at `http://localhost:3000`.
- `pnpm build` — Creates an optimized production build of your application.
- `pnpm start` — Starts the application in production mode.
- `pnpm clean` — Removes `.next` and `node_modules` directories.
- `pnpm lint` — Runs ESLint for all files in the project.
- `pnpm prettier` — Runs Prettier for all files in the project.
- `pnpm fmt` - Run `pnpm prettier` and `pnpm lint` successively.
- `pnpm precommit` — Run lint-staged on staged files.

### Directory structure

- [`.github`](.github) — GitHub configuration including the CI workflow.
- [`.husky`](.husky) — Husky configuration and hooks.
- [`app`](./app) — Next.js App Router pages and API routes.
- [`public`](./public) — Static assets such as robots.txt, images, and favicon.
- [`src`](./src) — Application source code, including components, lib, and utilities.
  - [`src/components`](./src/components) — React components.
  - [`src/context`](./src/context) — React context providers.
  - [`src/lib`](./src/lib) — Library code including Supabase client, types, and utilities.

### Commit messages

#### Committing using Git CLI:

Using `git commit` will bring up a prompt that will fill out commit messages to the repo's commit connvention.

#### Committing using Git GUI:

Commit messages must conform to the [Conventional Commits specification](https://www.conventionalcommits.org/en/v1.0.0/).

The commit message should be structured as follows:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

`<type>` must be one of the following:

| type     | description                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| build    | Changes that affect the build system or external dependencies (example scopes: gulp, broccoli, npm)         |
| chore    | Changes that do not affect production; e.x., updating grunt tasks, etc.                                     |
| ci       | Changes to our CI configuration files and scripts (example scopes: Travis, Circle, BrowserStack, SauceLabs) |
| docs     | Documentation only changes                                                                                  |
| feat     | A new feature                                                                                               |
| fix      | A bug fix                                                                                                   |
| perf     | A code change that improves performance                                                                     |
| refactor | A code change that neither fixes a bug nor adds a feature                                                   |
| revert   | A commit that reverts a previous commit                                                                     |
| style    | Changes that do not affect the meaning of the code (white-space, formatting, missing semi-colons, etc)      |
| test     | Adding missing tests or correcting existing tests                                                           |

See the [Conventional Commits specification](https://www.conventionalcommits.org/en/v1.0.0/#examples) for examples of valid commit messages.
