begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- Two synthetic users. Tests act as one of them by setting the JWT claims PostgREST would set.
insert into auth.users (id, email)
values
  ('a0000000-0000-4000-8000-000000000001', 'alice@example.test'),
  ('b0000000-0000-4000-8000-000000000002', 'bob@example.test');

create function pg_temp.act_as(user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Parent rows for both users, written as the table owner.
insert into public.foods (id, user_id, name, serving_size, serving_unit, kcal, protein_g, client_updated_at, schema_version)
values
  ('f0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 'Oats', 40, 'g', 150, 5.0, now(), 1),
  ('f0000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-000000000002', 'Rice', 75, 'g', 270, 5.3, now(), 1);
insert into public.recipes (id, user_id, name, servings, client_updated_at, schema_version)
values
  ('e0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001', 'Porridge', 2, now(), 1),
  ('e0000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-000000000002', 'Rice bowl', 2, now(), 1);

-- Row-level security and the privileges that block deletes and signed-out reads are checked in
-- privileges.test.sql.

-- Owner access ------------------------------------------------------------------------------

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.log_entries (id, user_id, date, meal, food_id, servings, name, kcal, protein_g, kcal_per_serving, protein_g_per_serving, logged_at, client_updated_at, schema_version)
     values ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '2026-11-20', 'breakfast', 'f0000000-0000-4000-8000-00000000000a', 1.5, 'Oats', 225, 7.5, 150, 5, '2026-11-20 08:00+00', '2026-11-19 10:00+00', 1) $$,
  'an owner can create a log entry row'
);

select is(
  (select count(*)::int from public.log_entries where id = 'c0000000-0000-4000-8000-000000000001'),
  1,
  'an owner can read their log entry row'
);

select throws_ok(
  $$ insert into public.log_entries (id, user_id, date, meal, food_id, servings, name, kcal, protein_g, kcal_per_serving, protein_g_per_serving, logged_at, client_updated_at, schema_version)
     values ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', '2026-11-20', 'breakfast', 'f0000000-0000-4000-8000-00000000000a', 1.5, 'Oats', 225, 7.5, 150, 5, '2026-11-20 08:00+00', now(), 1) $$,
  '42501',
  null,
  'a user cannot create a log entry row for someone else'
);

-- Other users -------------------------------------------------------------------------------

select pg_temp.act_as('b0000000-0000-4000-8000-000000000002');

select is(
  (select count(*)::int from public.log_entries where id = 'c0000000-0000-4000-8000-000000000001'),
  0,
  'another user cannot read the row'
);

update public.log_entries set kcal = 300, client_updated_at = '2026-12-01 00:00+00' where id = 'c0000000-0000-4000-8000-000000000001';

reset role;
select is(
  (select kcal::text from public.log_entries where id = 'c0000000-0000-4000-8000-000000000001'),
  '225',
  'another user cannot change the row'
);


-- Sync triggers -----------------------------------------------------------------------------

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');

select is(
  (select updated_at from public.log_entries where id = 'c0000000-0000-4000-8000-000000000001'),
  now(),
  'the server sets updated_at on insert'
);

update public.log_entries set kcal = 300, client_updated_at = '2026-11-19 09:00+00' where id = 'c0000000-0000-4000-8000-000000000001';
select is(
  (select kcal::text from public.log_entries where id = 'c0000000-0000-4000-8000-000000000001'),
  '225',
  'an update with an older client_updated_at is skipped'
);

update public.log_entries set kcal = 310, client_updated_at = '2026-11-19 11:00+00' where id = 'c0000000-0000-4000-8000-000000000001';
select is(
  (select kcal::text from public.log_entries where id = 'c0000000-0000-4000-8000-000000000001'),
  '310',
  'an update with a newer client_updated_at is applied'
);

-- Constraints -------------------------------------------------------------------------------

-- Whether an entry needs a food or a recipe is checked in log_entries_without_source.test.sql.
select throws_ok(
  format('update public.log_entries set %s, client_updated_at = %L', change, '2026-11-20 00:00+00'),
  '23514', null, description)
from (values
  ('kcal = -1', 'negative kcal is rejected'),
  ('protein_g = -1', 'negative protein is rejected'),
  ('servings = 0', 'zero servings is rejected'),
  ($$meal = 'brunch'$$, 'an unknown meal is rejected'),
  ($$name = ''$$, 'an empty name is rejected'),
  ($$date = '1999-12-31'$$, 'a date before 2000 is rejected'),
  ('kcal_per_serving = -1', 'a negative kcal per serving is rejected'),
  ('protein_g_per_serving = -1', 'a negative protein per serving is rejected'),
  ('schema_version = 0', 'schema_version must be positive')
) as t(change, description);

-- Alice's entry may only log her own food or recipe.
select throws_ok(
  format('insert into public.log_entries (id, user_id, date, meal, food_id, recipe_id, servings, name, kcal, protein_g, kcal_per_serving, protein_g_per_serving, logged_at, client_updated_at, schema_version)
          values (gen_random_uuid(), %L, %L, %L, %L, %L, 1, %L, 270, 5.3, 270, 5.3, now(), now(), 1)',
    'a0000000-0000-4000-8000-000000000001', '2026-11-20', 'lunch', food_id, recipe_id, name),
  '23503', null, description)
from (values
  ('f0000000-0000-4000-8000-00000000000b', null, 'Rice', 'an entry cannot log another user''s food'),
  (null, 'e0000000-0000-4000-8000-00000000000b', 'Rice bowl', 'an entry cannot log another user''s recipe')
) as t(food_id, recipe_id, name, description);

select lives_ok(
  $$ insert into public.log_entries (id, user_id, date, meal, recipe_id, servings, name, kcal, protein_g, kcal_per_serving, protein_g_per_serving, logged_at, client_updated_at, schema_version)
     values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', '2026-11-20', 'dinner', 'e0000000-0000-4000-8000-00000000000a', 0.5, 'Porridge', 150, 5.0, 300, 10, now(), now(), 1) $$,
  'an entry can log the owner''s recipe'
);

select * from finish();
rollback;
