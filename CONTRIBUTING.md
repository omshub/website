# Contribute to OMSHub

Check the issue and its assignee before you start. Coordinate with the assignee
if work is underway. Use [GitHub Discussions](https://github.com/omshub/website/discussions)
for questions or a [report template](.github/ISSUE_TEMPLATE) for a bug, a
course correction, or a feature request.

## Run your first check

For a documentation change, skip installation and check the links you edit.
For code, fork the repository, clone your fork, and create a branch off `main`.
Use Node.js 24 and pnpm 10.28.0. Run these commands from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm test:ci --runInBand --runTestsByPath app/api/course-data/route.test.js
```

Look for `PASS app/api/course-data/route.test.js`. The tests cover the public
course API without a server, Docker, or credentials. After installation, they
need no network connection. Change the test path to check the code you edit.

## Choose a development setup

- **Pages and components.** Run `pnpm dev` and open `http://localhost:3000/privacy`.
  The [app setup](README.md#run-the-site-locally) explains when you need network
  access or a nonproduction Supabase project.
- **Reviews and sign-in.** Use [local Supabase](local/README.md) for synthetic
  data, a local inbox, and reset instructions. Do not import production data.
- **Other tools.** See [Storybook and the dev container](README.md#optional-tools)
  or the [Nix shell](README.md#getting-started-nix-flake-optional).

## Submit a change

Keep the change focused on one issue. Add a test for changed behavior, run the
relevant tests, and run `pnpm lint`. Use the project's
[commit format](README.md#commit-messages). Open a pull request against `main`
with the issue number, the change, and the checks you ran. Include screenshots
for visual changes. Keep credentials, account details, and private data out of
commits, screenshots, and logs.

[CI](.github/workflows/ci.yml) runs `pnpm check:ci` for tests, lint, and the
production build. It checks story types separately. You do not need a separate
Jest workflow or a production deployment to contribute.
