-- Local fixtures only. No passwords, external identities, or deliverable email.
-- The auth trigger creates the corresponding public profiles.
insert into auth.users (id, created_at, updated_at)
select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       '2024-01-01 00:00:00+00', '2024-01-01 00:00:00+00'
from generate_series(1, 23) as n
on conflict (id) do nothing;

update public.users as profile
set created_at = account.created_at, updated_at = account.updated_at
from auth.users as account
where account.id = profile.id
  and account.id between '00000000-0000-4000-8000-000000000001' and '00000000-0000-4000-8000-000000000023'
  and profile.created_at <> account.created_at;

-- Include a second page of reviews, an edited review, and a legacy review without an author.
with samples (n, course, term, hours, difficulty, overall, body) as (
  values
    ( 1, 'CS-6200', 'sp', 10, 3, 5, 'Writing a tiny file server made the socket lectures click.'),
    ( 2, 'CS-6200', 'sp', 14, 4, 4, 'I needed two evenings to get comfortable with pointers again.'),
    ( 3, 'CS-6200', 'sp', 18, 5, 3, 'The concurrency bugs were harder to reproduce than I expected.'),
    ( 4, 'CS-6200', 'sp', 12, 4, 5, 'Office hours helped me track down a leak in my worker pool.'),
    ( 5, 'CS-6200', 'sp', 16, 5, 4, 'I paired this with a seminar and had little time left on weekends.'),
    ( 6, 'CS-6200', 'sp', 14, 3, 3, 'I learned more from the projects than from the quizzes.'),
    ( 7, 'CS-6200', 'sp', 15, 4, 4, 'Drawing each thread on paper helped me reason about locks.'),
    ( 8, 'CS-6200', 'sm', 16, 5, 5, 'The short summer term left no room to start a project late.'),
    ( 9, 'CS-6200', 'sm', 11, 3, 3, 'My background in C helped, but the exam still took preparation.'),
    (10, 'CS-6200', 'sm', 12, 3, 4, 'I kept a notebook of system calls for the final.'),
    (11, 'CS-6200', 'sm', 14, 4, 3, 'The shared memory project took most of my study time.'),
    (12, 'CS-6200', 'sm', 16, 5, 5, 'Stress tests caught a race that my smaller examples missed.'),
    (13, 'CS-6200', 'sm', 20, 5, 3, 'I would take this alone during a shorter term.'),
    (14, 'CS-6200', 'sm',  8, 3, 5, 'Working with Linux every day made the first half familiar.'),
    (15, 'CS-6200', 'fa', 14, 4, 4, 'Tracing a request across processes was the most useful exercise.'),
    (16, 'CS-6200', 'fa', 11, 3, 5, 'I used a study group to review scheduling algorithms.'),
    (17, 'CS-6200', 'fa', 17, 5, 3, 'It took a full weekend to debug the last timeout.'),
    (18, 'CS-6200', 'fa', 14, 4, 4, 'Build a small test client before you work on the server.'),
    (19, 'CS-6200', 'fa', 12, 4, 5, 'The lectures on virtual memory changed how I read profiler output.'),
    (20, 'CS-6200', 'fa', 13, 3, 3, 'I liked the labs but wanted more written feedback.'),
    (21, 'CS-6200', 'fa', 17, 5, 4, 'Start with the socket examples. I found the second project much easier after that.'),
    (22, 'CS-6210', 'sp', 18, 4, 4, 'Reading each paper before the lecture made discussion more useful.'),
    (23, 'CS-6210', 'sm', 22, 5, 2, 'Keeping up with papers while finishing the labs was difficult.'),
    (24, 'CS-6210', 'fa', 14, 3, 3, 'I enjoyed comparing the performance of different barriers.')
), reviews as (
  select *, array_position(array['sp', 'sm', 'fa'], term) as term_number,
         case term when 'sp' then '2025-05-01'::date
                   when 'sm' then '2025-08-01'::date
                   else '2025-12-01'::date end + n as review_date
  from samples
)
insert into public.reviews (
  id, course_id, reviewer_id, year, semester, workload, difficulty, overall,
  body, is_legacy, upvotes, downvotes, created_at, modified_at
)
select concat_ws('-', course, 2025, term_number, extract(epoch from review_date)::bigint * 1000),
       course, case when n <> 24 then ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid end,
       2025, term, hours, difficulty, overall, body, n = 24, n % 7, n % 2,
       review_date::timestamp at time zone 'UTC',
       case when n = 21 then '2025-12-23 16:00:00+00'::timestamptz end
from reviews
on conflict (id) do nothing;
