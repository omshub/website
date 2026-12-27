# Optional development tools

Run commands from the repository root. For the app and a first test, use the
[standard setup](../README.md#development).

## Alternative environments

- With Docker and the VS Code Dev Containers extension, choose **Reopen in
  Container**. The [container setup](../.devcontainer/scripts/start.sh) installs
  the app dependencies. Run `pnpm dev` inside the container. Run the
  [local database setup](../local/README.md) on the host instead.
- For a [Nix](https://nixos.org/) shell, [install Nix](https://nixos.org/download/),
  enable `nix-command` and `flakes`, then run `nix develop`. The first run
  fetches the inputs in [flake.lock](../flake.lock) and builds pnpm. Run the
  standard setup inside the shell, skipping nvm and Corepack. When changing
  tool versions, update [flake.nix](../flake.nix), run `nix flake update` and
  check `node --version` and `pnpm --version` inside the shell.

## Storybook

After the app install, add the [Storybook workspace](../.storybook/package.json)
only if you need [component stories](../src/stories). On a fresh checkout,
`next typegen` creates the `next-env.d.ts` declarations needed for CSS imports
without starting the site or running a build.

```sh
pnpm --filter ./.storybook install --frozen-lockfile
pnpm exec next typegen
pnpm typecheck:stories
```

Run `pnpm storybook` to preview stories at <http://localhost:6006> or
`pnpm build-storybook` to generate `storybook-static`.

## App commands

- Use `pnpm dev:debug` instead of `pnpm dev` for the Node.js inspector.
- For a production preview, run `pnpm build` and then `pnpm start`.
- `pnpm prettier` rewrites files. `pnpm fmt` formats and then lints the project.
  `pnpm precommit` runs lint-staged on staged files. See the [Git hooks](../.husky).
- `pnpm clean` removes `.next` and `node_modules`. Reinstall before running the app.

## Hosted sign-in

Prefer [synthetic data and local email](../local/README.md). If you need to
check a hosted integration, [request access](../ARCHITECTURE.md#contributor-access)
to a nonproduction project. In a separate checkout, copy [example.env](../example.env)
to `.env.local` only if that file does not exist. Set `NEXT_PUBLIC_SUPABASE_URL`
and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, then restart `pnpm dev`. Leave
analytics and site verification unset. Never put secrets in `NEXT_PUBLIC_` variables.
