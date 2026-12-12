import { execFileSync } from 'node:child_process'

import { deleteMeUser, setupUser } from './helpers'

// Local Supabase's database container, named after project_id in supabase/config.toml. Only
// the local stack is ever touched: the test signs up no one, and the hosted project is never
// reachable from here.
const container = 'supabase_db_calorithm'

// Values go in as psql variables (:'name' quotes them), never spliced into the SQL text.
const runSql = (sql: string, variables: Record<string, string>): string =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      container,
      'psql',
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-q',
      '-tA',
      ...Object.entries(variables).flatMap(([name, value]) => ['-v', `${name}=${value}`]),
    ],
    { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] },
  ).trim()

// Rows a user owns on the server, across every user table, plus their auth user.
export const serverRowsOf = (userId: string): number =>
  Number(
    runSql(
      `
      select
        (select count(*) from auth.users where id = :'id') +
        (select count(*) from public.profile where user_id = :'id') +
        (select count(*) from public.foods where user_id = :'id') +
        (select count(*) from public.recipes where user_id = :'id') +
        (select count(*) from public.recipe_items where user_id = :'id') +
        (select count(*) from public.days where user_id = :'id') +
        (select count(*) from public.log_entries where user_id = :'id') +
        (select count(*) from public.weights where user_id = :'id') +
        (select count(*) from public.checkins where user_id = :'id');
      `,
      { id: userId },
    ),
  )

// Puts back the user the account deletion test deletes, as supabase/seed.sql creates it. Sign-ups
// are off, so there's no other way to get the account back between runs.
export const restoreDeleteMeUser = (): void => {
  const { id, email, password } = deleteMeUser
  void runSql(
    `
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    )
    values (
      '00000000-0000-0000-0000-000000000000', :'id', 'authenticated', 'authenticated',
      :'email', extensions.crypt(:'password', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
    )
    on conflict (id) do nothing;

    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    )
    select
      gen_random_uuid(), u.id, u.id::text, 'email',
      json_build_object('sub', u.id, 'email', u.email, 'email_verified', true),
      now(), now(), now()
    from auth.users u
    where u.id = :'id'
      and not exists (select 1 from auth.identities i where i.user_id = u.id);
    `,
    { id, email, password },
  )
}

// Removes a user's copies of one built-in food, with anything that uses them, so the item is
// offered again (built-in items hide once copied).
export const removeBuiltInCopies = (userId: string, catalogId: string): void => {
  runSql(
    `
    delete from public.log_entries
      where food_id in (select id from public.foods where user_id = :'id' and catalog_id = :'catalog');
    delete from public.recipe_items
      where food_id in (select id from public.foods where user_id = :'id' and catalog_id = :'catalog');
    delete from public.foods where user_id = :'id' and catalog_id = :'catalog';
    `,
    { id: userId, catalog: catalogId },
  )
}

// The barcode the server holds for a user's food, by name; empty when it has none.
export const serverBarcodeOf = (userId: string, name: string): string =>
  runSql(
    `select coalesce(barcode, '') from public.foods where user_id = :'id' and name = :'name';`,
    { id: userId, name },
  )

// Deletes a user's log entries, day marks, and weigh-ins between two days, inclusive, on the
// local server, so a test that counts what's logged in a window starts from an empty one.
export const clearDaysOf = (userId: string, first: string, last: string): void => {
  void runSql(
    `
    delete from public.log_entries where user_id = :'id' and date between :'first' and :'last';
    delete from public.days where user_id = :'id' and date between :'first' and :'last';
    delete from public.weights where user_id = :'id' and date between :'first' and :'last';
    `,
    { id: userId, first, last },
  )
}

// Gives the layout user a synthetic history in the 30 days up to today, the test machine's
// local day, which the browser shares (the database's own day is UTC): one food, an entry
// most days, weigh-ins, days marked complete, and a complete profile, so the progress and
// weight screens have bars, squares, ranges, and a chart to lay out.
// Fixed ids and `on conflict do nothing` keep it to one copy of each row, however many runs
// and parallel workers write it. The log fit test uses far-past days, which this never
// touches.
export const writeLayoutHistory = (userId: string): void => {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  void runSql(
    `
    begin;
    insert into public.foods (
      id, user_id, name, serving_size, serving_unit, kcal, protein_g, carbs_g, fat_g,
      client_updated_at, schema_version
    )
    values (
      'f0000000-0000-4000-8000-000000000011', :'id', 'Layout dal', 1, 'bowl', 1850, 132.5, 210,
      48, now(), 4
    )
    on conflict do nothing;
    insert into public.log_entries (
      id, user_id, date, meal, food_id, servings, name, kcal, protein_g, carbs_g, fat_g,
      kcal_per_serving, protein_g_per_serving, carbs_g_per_serving, fat_g_per_serving,
      serving_size, serving_unit, logged_at, client_updated_at, schema_version
    )
    select
      extensions.uuid_generate_v5(
        'b1c0e7a2-5d6f-4e8a-9c3b-2a7d4f1e6c50', :'id' || '/' || to_char(day, 'YYYY-MM-DD')
      ),
      :'id', day::date, 'lunch', 'f0000000-0000-4000-8000-000000000011', 1, 'Layout dal',
      1850, 132.5, 210, 48, 1850, 132.5, 210, 48, 1, 'bowl', day + interval '13 hours', now(), 3
    from generate_series((:'today')::date - 30, (:'today')::date, interval '1 day') as day
    where extract(day from day)::int % 7 <> 0
    on conflict do nothing;
    insert into public.days (id, user_id, date, complete, client_updated_at, schema_version)
    select
      extensions.uuid_generate_v5(
        '55e70c90-e7ae-4176-b16f-2c8bfcbdef11', :'id' || '/' || to_char(day, 'YYYY-MM-DD')
      ),
      :'id', day::date, extract(day from day)::int % 5 <> 0, now(), 1
    from generate_series((:'today')::date - 30, (:'today')::date - 1, interval '1 day') as day
    on conflict do nothing;
    insert into public.weights (id, user_id, date, weight_kg, client_updated_at, schema_version)
    select
      extensions.uuid_generate_v5(
        '927e1d10-0ca5-4624-ba33-d19a9497f975', :'id' || '/' || to_char(day, 'YYYY-MM-DD')
      ),
      :'id', day::date, round((78 + 0.05 * ((:'today')::date - day::date))::numeric, 2), now(), 1
    from generate_series((:'today')::date - 30, (:'today')::date, interval '1 day') as day
    where extract(day from day)::int % 4 <> 0
    on conflict do nothing;
    -- A complete profile, so the setup's steps move on without a save (phase 37).
    insert into public.profile (
      id, user_id, height_cm, birth_date, sex, activity_level, units, goal_rate_kg_per_week,
      protein_g_per_kg, calorie_floor_kcal, target_weight_kg, client_updated_at, schema_version
    )
    values (
      :'id', :'id', 175, '1990-06-01', 'female', 'moderate', 'metric', -0.5, 1.8, 1500, 72,
      now(), 3
    )
    on conflict do nothing;
    commit;
    `,
    { id: userId, today },
  )
}

// Puts the setup user back as supabase/seed.sql creates it, with no profile and no check-in,
// so the setup opens with empty fields on every run.
export const resetSetupUser = (): void => {
  void runSql(
    `
    delete from public.checkins where user_id = :'id';
    delete from public.weights where user_id = :'id';
    delete from public.profile where user_id = :'id';
    `,
    { id: setupUser.id },
  )
}
