-- Synthetic local data only. Never put real data here.
--
-- Signed-up users for local development and the end-to-end tests, all with the password
-- Local-Seed-Pass-2026:
--   seed.user@calorithm.test     d0000000-0000-4000-8000-000000000001
--   second.user@calorithm.test   d0000000-0000-4000-8000-000000000002 (two users on one
--                                device, and sign-out tests that change its profile)
--   weight.user@calorithm.test   d0000000-0000-4000-8000-000000000003 (weight tests; its
--                                units never change)
--   units.user@calorithm.test    d0000000-0000-4000-8000-000000000004 (the units switch test)
--   profile.user@calorithm.test  d0000000-0000-4000-8000-000000000005 (the profile form test)
--   checkin.user@calorithm.test  d0000000-0000-4000-8000-000000000006 (the check-in tests)
--   import.user@calorithm.test   d0000000-0000-4000-8000-000000000007 (receives imports)
--   delete.me@calorithm.test     d0000000-0000-4000-8000-000000000008 (the account deletion
--                                test deletes it; e2e/database.ts puts it back first)
--   limits.user@calorithm.test   d0000000-0000-4000-8000-000000000009 (the limits
--                                integration test; its deleted rows build up between runs)
--   screens.user@calorithm.test  d0000000-0000-4000-8000-000000000010 (the screenshot
--                                gallery, `npm run screenshots`, which writes its synthetic
--                                history each run; no test uses it)
--   layout.user@calorithm.test   d0000000-0000-4000-8000-000000000011 (the log screen's fit
--                                test; one check-in, so today shows its target bars)
--   setup.user@calorithm.test    d0000000-0000-4000-8000-000000000012 (the first-run setup
--                                tests; no profile and no check-in, so the setup opens)
--
-- Sign-ups are off, so the user is written straight into the auth schema. Auth needs the
-- matching auth.identities row to sign in, and empty strings rather than nulls in the token
-- columns.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'seed.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'second.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'weight.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000004',
    'authenticated',
    'authenticated',
    'units.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000005',
    'authenticated',
    'authenticated',
    'profile.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000006',
    'authenticated',
    'authenticated',
    'checkin.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000007',
    'authenticated',
    'authenticated',
    'import.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000008',
    'authenticated',
    'authenticated',
    'delete.me@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000009',
    'authenticated',
    'authenticated',
    'limits.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000010',
    'authenticated',
    'authenticated',
    'screens.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000011',
    'authenticated',
    'authenticated',
    'layout.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'd0000000-0000-4000-8000-000000000012',
    'authenticated',
    'authenticated',
    'setup.user@calorithm.test',
    extensions.crypt('Local-Seed-Pass-2026', extensions.gen_salt('bf')),
    now(),
    '{"provider": "email", "providers": ["email"]}',
    '{}',
    now(),
    now(),
    '', '', '', ''
  );

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id, u.id::text, 'email',
  json_build_object('sub', u.id, 'email', u.email, 'email_verified', true),
  now(), now(), now()
from auth.users u
where u.email like '%@calorithm.test';

-- The layout user's one check-in, on the first day the database keeps a check-in for, so its
-- targets are in effect on any later day. The id follows the app's rule (decision 0020); the
-- namespace is CHECKINS_NAMESPACE in src/data/dayId.ts.
insert into public.checkins (
  id, user_id, date, status, method, raw_maintenance_kcal, maintenance_kcal, kcal_target,
  protein_target_g, trend_weight_kg, complete_days_in_week, goal_rate_requested_kg_per_week,
  goal_rate_applied_kg_per_week, protein_g_per_kg, calorie_floor_kcal, floor_applied,
  rate_capped, client_updated_at, schema_version
)
values (
  extensions.uuid_generate_v5(
    '7211687f-5471-4201-a682-62b6fde94019',
    'd0000000-0000-4000-8000-000000000011/2000-01-01'
  ),
  'd0000000-0000-4000-8000-000000000011', '2000-01-01', 'updated', 'formula', 2500, 2500, 2000,
  144.0, 80.00, 0, -0.50, -0.50, 1.8, 1500, false, false, now(), 2
);
