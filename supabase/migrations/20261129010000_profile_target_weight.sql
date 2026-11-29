-- Goal weight and maintenance mode (phase 18, decision 0035): with a goal rate, the weight to
-- reach; with a rate of 0, the weight to keep. Null means not set, for profiles saved before
-- this, and the app never sends it as null (decision 0025).
alter table public.profile
  add column target_weight_kg numeric(5, 2),
  add constraint profile_target_weight_range check (target_weight_kg between 20 and 400);
