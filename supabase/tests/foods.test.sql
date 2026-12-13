begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- Two synthetic users. Tests act as one of them by setting the JWT claims PostgREST would set.
insert into auth.users (id, email)
values
  ('a0000000-0000-4000-8000-000000000001', 'alice@example.test'),
  ('b0000000-0000-4000-8000-000000000002', 'bob@example.test');

create function pg_temp.act_as(user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Row-level security and the privileges that block deletes and signed-out reads are checked in
-- privileges.test.sql.

-- Owner access ------------------------------------------------------------------------------

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.foods (id, user_id, name, serving_size, serving_unit, kcal, protein_g, client_updated_at, schema_version)
     values ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Greek yogurt', 170, 'g', 100, 17.0, '2026-11-19 10:00+00', 1) $$,
  'an owner can create a food row'
);

select is(
  (select count(*)::int from public.foods where id = 'c0000000-0000-4000-8000-000000000001'),
  1,
  'an owner can read their food row'
);

select throws_ok(
  $$ insert into public.foods (id, user_id, name, serving_size, serving_unit, kcal, protein_g, client_updated_at, schema_version)
     values ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Greek yogurt', 170, 'g', 100, 17.0, now(), 1) $$,
  '42501',
  null,
  'a user cannot create a food row for someone else'
);

-- Other users -------------------------------------------------------------------------------

select pg_temp.act_as('b0000000-0000-4000-8000-000000000002');

select is(
  (select count(*)::int from public.foods where id = 'c0000000-0000-4000-8000-000000000001'),
  0,
  'another user cannot read the row'
);

update public.foods set kcal = 120, client_updated_at = '2026-12-01 00:00+00' where id = 'c0000000-0000-4000-8000-000000000001';

reset role;
select is(
  (select kcal::text from public.foods where id = 'c0000000-0000-4000-8000-000000000001'),
  '100',
  'another user cannot change the row'
);


-- Sync triggers -----------------------------------------------------------------------------

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');

select is(
  (select updated_at from public.foods where id = 'c0000000-0000-4000-8000-000000000001'),
  now(),
  'the server sets updated_at on insert'
);

update public.foods set kcal = 120, client_updated_at = '2026-11-19 09:00+00' where id = 'c0000000-0000-4000-8000-000000000001';
select is(
  (select kcal::text from public.foods where id = 'c0000000-0000-4000-8000-000000000001'),
  '100',
  'an update with an older client_updated_at is skipped'
);

update public.foods set kcal = 130, client_updated_at = '2026-11-19 11:00+00' where id = 'c0000000-0000-4000-8000-000000000001';
select is(
  (select kcal::text from public.foods where id = 'c0000000-0000-4000-8000-000000000001'),
  '130',
  'an update with a newer client_updated_at is applied'
);

-- Constraints -------------------------------------------------------------------------------

select throws_ok(
  format('update public.foods set %s, client_updated_at = %L', change, '2026-11-20 00:00+00'),
  '23514', null, description)
from (values
  ('kcal = -1', 'negative kcal is rejected'),
  ('protein_g = -0.1', 'negative protein is rejected'),
  ('serving_size = 0', 'a zero serving size is rejected'),
  ($$name = '   '$$, 'a blank name is rejected'),
  ($$name = repeat('x', 101)$$, 'a name over 100 characters is rejected'),
  ($$serving_unit = ''$$, 'an empty serving unit is rejected'),
  ('schema_version = 0', 'schema_version must be positive')
) as t(change, description);

select * from finish();
rollback;
