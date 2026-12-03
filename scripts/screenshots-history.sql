-- Synthetic history for the screenshot gallery's user (scripts/screenshots.mjs), local only.
-- Run with psql -v uid=<user id>. It replaces the user's rows each run, so the six weeks
-- always end today. The check-in isn't written here: the script saves it through the app,
-- so its numbers come from the app's own calculation.
begin;

delete from public.log_entries where user_id = :'uid';
delete from public.days where user_id = :'uid';
delete from public.weights where user_id = :'uid';
delete from public.checkins where user_id = :'uid';
delete from public.recipe_items where user_id = :'uid';
delete from public.recipes where user_id = :'uid';
delete from public.foods where user_id = :'uid';
delete from public.profile where user_id = :'uid';

insert into public.profile (
  id, user_id, height_cm, birth_date, sex, activity_level, units, goal_rate_kg_per_week,
  protein_g_per_kg, calorie_floor_kcal, target_weight_kg, client_updated_at, schema_version
)
values (:'uid', :'uid', 175, '1992-05-01', 'male', 'moderate', 'metric', -0.5, 1.8, 1500, 72, now(), 3);

create temp table gallery_foods (
  id uuid, name text, size numeric, unit text, kcal int, protein numeric, carbs numeric, fat numeric
) on commit drop;
insert into gallery_foods values
  (gen_random_uuid(), 'Oats', 40, 'g', 150, 5.2, 26.8, 2.8),
  (gen_random_uuid(), 'Whey protein', 30, 'g', 120, 24, 3, 1.5),
  (gen_random_uuid(), 'Chicken breast curry', 1, 'bowl', 320, 34, 9, 16),
  (gen_random_uuid(), 'Roti', 1, 'piece', 110, 3.5, 18, 3),
  (gen_random_uuid(), 'Dal tadka', 1, 'bowl', 210, 11, 27, 6.5),
  (gen_random_uuid(), 'Paneer bhurji', 1, 'plate', 290, 17, 6, 22),
  (gen_random_uuid(), 'Banana', 1, 'medium', 105, 1.3, 27, 0.4),
  (gen_random_uuid(), 'Greek yogurt', 170, 'g', 100, 17, 6, 0.7);

insert into public.foods (
  id, user_id, name, serving_size, serving_unit, kcal, protein_g, carbs_g, fat_g,
  client_updated_at, schema_version
)
select id, :'uid', name, size, unit, kcal, protein, carbs, fat, now(), 4 from gallery_foods;

-- One recipe, so the recipes list and the picker's recipe rows have something to show.
insert into public.recipes (id, user_id, name, servings, client_updated_at, schema_version)
values ('e0000000-0000-4000-8000-000000000001', :'uid', 'Dal and roti', 1, now(), 1);
insert into public.recipe_items (
  id, user_id, recipe_id, food_id, servings, client_updated_at, schema_version
)
select gen_random_uuid(), :'uid', 'e0000000-0000-4000-8000-000000000001', id, servings, now(), 1
from gallery_foods
join (values ('Dal tadka', 1), ('Roti', 2)) as items (food, servings) on items.food = name;

create temp table gallery_day (position int, meal text, food text, servings numeric) on commit drop;
insert into gallery_day values
  (1, 'breakfast', 'Oats', 2), (2, 'breakfast', 'Whey protein', 1), (3, 'breakfast', 'Banana', 1),
  (4, 'lunch', 'Dal tadka', 1), (5, 'lunch', 'Roti', 3), (6, 'lunch', 'Greek yogurt', 1),
  (7, 'dinner', 'Chicken breast curry', 1), (8, 'dinner', 'Roti', 2),
  (9, 'snacks', 'Paneer bhurji', 1);

-- Six weeks up to yesterday: snacks doubled at weekends and skipped on some days, so the
-- days differ. Today has breakfast and lunch only.
insert into public.log_entries (
  id, user_id, date, meal, food_id, servings, name, kcal, protein_g, carbs_g, fat_g,
  kcal_per_serving, protein_g_per_serving, carbs_g_per_serving, fat_g_per_serving,
  serving_size, serving_unit, logged_at, client_updated_at, schema_version
)
select
  gen_random_uuid(), :'uid', day::date, plan.meal, food.id, amount.servings, food.name,
  round(food.kcal * amount.servings), round(food.protein * amount.servings, 1),
  round(food.carbs * amount.servings, 1), round(food.fat * amount.servings, 1),
  food.kcal, food.protein, food.carbs, food.fat, food.size, food.unit,
  -- A minute apart, so entries keep the same order in every run.
  day + interval '9 hours' + plan.position * interval '1 minute', now(), 3
from generate_series(current_date - 42, current_date, interval '1 day') as day
cross join gallery_day as plan
join gallery_foods as food on food.name = plan.food
cross join lateral (
  select case
    when extract(isodow from day) in (6, 7) and plan.meal = 'snacks' then 2
    else plan.servings
  end as servings
) as amount
where (day < current_date or plan.meal in ('breakfast', 'lunch'))
  and not (extract(day from day)::int % 9 = 0 and plan.meal = 'snacks');

-- Most past days marked complete; ids follow the days table's rule (user id and date).
insert into public.days (id, user_id, date, complete, client_updated_at, schema_version)
select
  extensions.uuid_generate_v5(
    '55e70c90-e7ae-4176-b16f-2c8bfcbdef11', :'uid' || '/' || to_char(day, 'YYYY-MM-DD')
  ),
  :'uid', day::date, extract(day from day)::int % 11 <> 0, now(), 1
from generate_series(current_date - 42, current_date - 1, interval '1 day') as day;

-- A weigh-in most days, drifting down about 0.5 kg a week with day-to-day noise.
insert into public.weights (id, user_id, date, weight_kg, client_updated_at, schema_version)
select
  extensions.uuid_generate_v5(
    '927e1d10-0ca5-4624-ba33-d19a9497f975', :'uid' || '/' || to_char(day, 'YYYY-MM-DD')
  ),
  :'uid', day::date,
  round((77 + 0.07 * (current_date - day::date) + 0.6 * sin((current_date - day::date) * 1.7))::numeric, 2),
  now(), 1
from generate_series(current_date - 42, current_date, interval '1 day') as day
where extract(isodow from day) <> 3 or current_date - day::date < 7;

commit;
