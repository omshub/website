begin;
set local plpgsql.check_asserts = on;
insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":false}';

do $$
declare
  payload jsonb := '{"program":"cs","track":"ai","items":[]}';
  saved public.planner_plans;
begin
  insert into public.planner_plans (name, plan) values ('First', payload) returning * into saved;
  assert saved.owner_id = auth.uid() and saved.revision = 1;
  insert into public.planner_plans (name, plan) values ('Second', payload);
  assert (select count(*) = 2 from public.planner_plans);

  update public.planner_plans set name = 'Renamed' where id = saved.id and revision = 1;
  assert (select revision = 2 and name = 'Renamed' from public.planner_plans where id = saved.id);
  update public.planner_plans set plan = payload where id = saved.id and revision = 1;
  assert not found;
  delete from public.planner_plans where id = saved.id and revision = 1;
  assert not found;
  update public.planner_plans set plan = payload where id = saved.id and revision = 2;
  assert found;
  delete from public.planner_plans where id = saved.id and revision = 3;
  assert found;

  begin
    insert into public.planner_plans (owner_id, name, plan)
      values ('00000000-0000-4000-8000-000000000002', 'Forged', payload);
    raise exception 'owner override accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.planner_plans set owner_id = '00000000-0000-4000-8000-000000000002';
    raise exception 'owner change accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.planner_plans set revision = 1;
    raise exception 'revision override accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.planner_plans (name, plan) values (' ', payload);
    raise exception 'empty name accepted';
  exception when check_violation then null;
  end;
  begin
    update public.planner_plans set plan = '{}';
    raise exception 'invalid plan accepted';
  exception when check_violation then null;
  end;
  begin
    update public.planner_plans set plan = payload || jsonb_build_object('track', repeat('x', 32768));
    raise exception 'oversized plan accepted';
  exception when check_violation then null;
  end;
end;
$$;

-- These are direct operations without owner or revision filters from the API.
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","is_anonymous":false}';
do $$
begin
  assert not exists (select from public.planner_plans);
  update public.planner_plans set name = 'Other account';
  assert not found;
  delete from public.planner_plans;
  assert not found;
end;
$$;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":true}';
do $$
begin
  assert not exists (select from public.planner_plans);
  update public.planner_plans set name = 'Guest';
  assert not found;
  delete from public.planner_plans;
  assert not found;
  begin
    insert into public.planner_plans (name, plan) values ('Guest', '{"program":"cs","track":"ai","items":[]}');
    raise exception 'anonymous insert accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
do $$
begin
  assert not has_table_privilege('anon', 'public.planner_plans', 'select,insert,update,delete,truncate');
  assert not has_any_column_privilege('anon', 'public.planner_plans', 'select,insert,update');
  assert not has_table_privilege('service_role', 'public.planner_plans', 'select,insert,update,delete,truncate');
  assert not has_any_column_privilege('service_role', 'public.planner_plans', 'select,insert,update');
  assert not has_table_privilege('authenticated', 'public.planner_plans', 'truncate,references,trigger');
  assert not has_column_privilege('authenticated', 'public.planner_plans', 'updated_at', 'insert,update');
  assert not has_column_privilege('authenticated', 'public.planner_plans', 'id', 'insert,update');
  assert not has_column_privilege('authenticated', 'public.planner_plans', 'revision', 'insert,update');
  assert not has_column_privilege('authenticated', 'public.planner_plans', 'owner_id', 'insert,update');
  assert not has_function_privilege('anon', 'private.bump_plan_revision()', 'execute');
  assert not has_function_privilege('service_role', 'private.bump_plan_revision()', 'execute');
  assert not has_function_privilege('authenticated', 'private.bump_plan_revision()', 'execute');
  assert exists (select from public.planner_plans where name = 'Second');
  delete from auth.users where id = '00000000-0000-4000-8000-000000000001';
  assert not exists (select from public.planner_plans where owner_id = '00000000-0000-4000-8000-000000000001');
end;
$$;
rollback;
