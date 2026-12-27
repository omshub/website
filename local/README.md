# Run OMSHub with synthetic data

Use this setup to check course pages, email sign-in, and review changes. Run
commands from the repository root on the host, not in the app dev container.
You need Node.js 24, pnpm 10.28.0, a local Docker engine with a Unix socket or
named pipe, and Supabase CLI 2.95.4 on your `PATH`. Enable Git symlinks so the
local project can read the existing [migrations](../supabase/migrations).

Use a clean checkout and shell. The launcher refuses development environment
files, deployment settings, database overrides, and explicit Docker host or
context overrides. It does not need a Supabase login, project link, or hosted
credentials. Keep your existing settings in a separate checkout.

```sh
pnpm install --frozen-lockfile
pnpm dev:local
```

The first start creates a Docker bridge with loopback port bindings, downloads
images, applies migrations, and loads [synthetic reviews](supabase/seed.sql).
Later starts apply pending migrations and keep your edits. Use `pnpm db:start`
to start only the backend. The `omshub-website-local` project and network are
shared across checkouts on one Docker host. Use one checkout at a time.

The launcher passes the local API URL and publishable key to Next.js without
writing files. The [course snapshot](supabase/courses.json) supplies three courses
and one term. Course averages match a fresh seed. They do not change when you
write a review. Missing terms and resources return 404 instead of fetching live
data. This sample does not include student guides or tuition schedules.

## Check the setup

1. Open `http://127.0.0.1:3000/course/CS-6200`. Expect 21 reviews across three
   terms. Search for `socket` or load the second page. CS-6210 has three reviews,
   including a legacy review. CS-6250 has none.
2. Sign in with a new address such as `reader@example.test`. Get the eight-digit
   code from the [local inbox](http://127.0.0.1:55424) and enter it in the same
   browser. The seed authors have no login credentials. Google and GitHub sign-in
   are not configured locally.
3. Write a review for CS-6250. Find it under `/user/reviews`, edit it, then
   delete it. Open `/schedule` and select Fall 2025 to see the sample section.

To check the database without Next.js, run:

```sh
supabase db query --workdir local --local 'select course_id, count(*) from public.reviews group by course_id order by course_id'
```

## Stop or reset

Stop Next.js with Ctrl+C. Run `supabase stop --workdir local` to stop this
project's containers and keep the data. If startup fails, check the Docker
engine and ports 55421 (API), 55422 (Postgres), and 55424 (mail).

**Reset deletes all local accounts, reviews, and edits for this project.**
With Next.js stopped and the stack running, run:

```sh
supabase db reset --workdir local --network-id omshub-website-local --local
```

Restart with `pnpm dev:local`. Never use `--linked`, a database URL, or the
historical import scripts for local setup.
