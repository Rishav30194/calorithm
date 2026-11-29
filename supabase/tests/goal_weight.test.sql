begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- Goal weight and maintenance mode (phase 18, decision 0035): the profile's target weight, and
-- each check-in's goal mode, its target weight, and the rate the mode allows.
insert into auth.users (id, email)
values ('a0000000-0000-4000-8000-000000000001', 'alice@example.test');

create function pg_temp.act_as(user_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', user_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Each change to alice's one check-in, with a newer client time so the trigger keeps it.
create function pg_temp.set_goal(mode text, target numeric, rate numeric, at text)
returns void language sql as $$
  update public.checkins
  set goal_mode = mode,
      target_weight_kg = target,
      goal_rate_requested_kg_per_week = rate,
      goal_rate_applied_kg_per_week = rate,
      client_updated_at = at::timestamptz
  where id = '8c3ca5ea-8894-5508-a86e-24807ecfb92b';
$$;
grant execute on function pg_temp.set_goal(text, numeric, numeric, text) to authenticated;

-- Structure ---------------------------------------------------------------------------------

select col_type_is('public', 'profile', 'target_weight_kg', 'numeric(5,2)', 'profile.target_weight_kg is numeric(5,2)');
select col_is_null('public', 'profile', 'target_weight_kg', 'profile.target_weight_kg is nullable');
select col_type_is('public', 'checkins', 'goal_mode', 'text', 'checkins.goal_mode is text');
select col_type_is('public', 'checkins', 'target_weight_kg', 'numeric(5,2)', 'checkins.target_weight_kg is numeric(5,2)');
select col_is_null('public', 'checkins', 'goal_mode', 'checkins.goal_mode is nullable');

select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');

-- Profile -----------------------------------------------------------------------------------

select lives_ok(
  $$ insert into public.profile (id, user_id, client_updated_at, schema_version)
     values ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '2026-11-29 10:00+00', 1) $$,
  'a profile without a target weight, as older versions write, is accepted'
);

select lives_ok(
  $$ update public.profile set target_weight_kg = 20, client_updated_at = '2026-11-29 11:00+00'
     where id = 'a0000000-0000-4000-8000-000000000001' $$,
  'a target weight of 20 kg is accepted'
);

select lives_ok(
  $$ update public.profile set target_weight_kg = 400, client_updated_at = '2026-11-29 12:00+00'
     where id = 'a0000000-0000-4000-8000-000000000001' $$,
  'a target weight of 400 kg is accepted'
);

select throws_ok(
  $$ update public.profile set target_weight_kg = 19.99, client_updated_at = '2026-11-29 13:00+00'
     where id = 'a0000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'a target weight under 20 kg is rejected'
);

select throws_ok(
  $$ update public.profile set target_weight_kg = 400.01, client_updated_at = '2026-11-29 13:00+00'
     where id = 'a0000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'a target weight over 400 kg is rejected'
);

-- Check-ins: a trend of 82 kg, saved without a goal mode as older versions write it --------

select lives_ok(
  $$ insert into public.checkins (
       id, user_id, date, status, method, previous_maintenance_kcal, raw_maintenance_kcal,
       maintenance_kcal, kcal_target, protein_target_g, trend_weight_kg, trend_change_kg,
       window_days, complete_days_in_window, average_intake_kcal, complete_days_in_week,
       goal_rate_requested_kg_per_week, goal_rate_applied_kg_per_week, protein_g_per_kg,
       calorie_floor_kcal, floor_applied, rate_capped, client_updated_at, schema_version)
     values (
       '8c3ca5ea-8894-5508-a86e-24807ecfb92b', 'a0000000-0000-4000-8000-000000000001',
       '2026-11-20', 'updated', 'adaptive', 2500, 2400, 2450, 1900, 147.6, 82.00, -1.20, 28,
       24, 2120, 6, -0.50, -0.50, 1.8, 1200, false, false, '2026-11-20 10:00+00', 1) $$,
  'a check-in without a goal mode is accepted'
);

select lives_ok(
  $$ select pg_temp.set_goal('toward_goal', 75, -0.5, '2026-11-20 11:00+00') $$,
  'heading down toward a lower goal weight is accepted'
);

select lives_ok(
  $$ select pg_temp.set_goal('returning', 79, -0.2, '2026-11-20 12:00+00') $$,
  'returning down toward a lower target weight is accepted'
);

select lives_ok(
  $$ select pg_temp.set_goal('maintaining', 82, 0, '2026-11-20 13:00+00') $$,
  'maintaining at a rate of 0 is accepted'
);

select throws_ok(
  $$ select pg_temp.set_goal('maintaining', 82, -0.2, '2026-11-20 14:00+00') $$,
  '23514', null, 'maintaining with a rate is rejected'
);

select throws_ok(
  $$ select pg_temp.set_goal('goal_reached', 82, -0.5, '2026-11-20 14:00+00') $$,
  '23514', null, 'a reached goal with a rate is rejected'
);

select throws_ok(
  $$ select pg_temp.set_goal('toward_goal', 85, -0.5, '2026-11-20 14:00+00') $$,
  '23514', null, 'a rate away from the goal weight is rejected'
);

select throws_ok(
  $$ select pg_temp.set_goal('returning', 79, 0, '2026-11-20 14:00+00') $$,
  '23514', null, 'returning without a rate is rejected'
);

select throws_ok(
  $$ select pg_temp.set_goal('maintaining', null, 0, '2026-11-20 14:00+00') $$,
  '23514', null, 'a goal mode without a target weight is rejected'
);

select throws_ok(
  $$ select pg_temp.set_goal('holding', 82, 0, '2026-11-20 14:00+00') $$,
  '23514', null, 'an unknown goal mode is rejected'
);

select * from finish();
rollback;
