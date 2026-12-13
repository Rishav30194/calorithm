begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- Row-level security and privileges, which keep signed-in users from changing the config, are
-- checked in privileges.test.sql.

set local role anon;
select is(
  (select min_app_version from public.app_config),
  '0.19.0',
  'a signed-out request can read the minimum app version'
);
reset role;

select throws_ok(statement, '23514', null, description)
from (values
  ($$ insert into public.app_config (id, min_app_version) values (2, '1.0.0') $$,
   'the table holds a single row'),
  ($$ update public.app_config set min_app_version = '1.0' $$,
   'the minimum app version must be MAJOR.MINOR.PATCH')
) as t(statement, description);

update public.app_config set min_app_version = '0.0.1';
select is(
  (select updated_at from public.app_config),
  now(),
  'changing the config stamps updated_at'
);

select * from finish();
rollback;
