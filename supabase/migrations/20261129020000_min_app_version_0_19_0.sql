-- Phase 18, release 2 (decision 0035): versions before 0.19.0 leave a check-in's goal mode and
-- target weight out of their push, so rewriting a check-in another device saved could keep
-- that device's mode beside the older app's rate. With 0.19.0 on every device (the user
-- confirmed, 2026-11-29), an older app stops syncing and asks for the update instead.
update public.app_config set min_app_version = '0.19.0';
