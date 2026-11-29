-- Each check-in's goal mode and the target weight it aimed at (phase 18, decision 0035). Both
-- are null for a check-in without a target weight, including every one saved before this.
-- The requested rate must match the mode: 0 while maintaining or at a reached goal, and
-- otherwise toward the target weight.
alter table public.checkins
  add column goal_mode text,
  add column target_weight_kg numeric(5, 2),
  add constraint checkins_goal_mode_values
    check (goal_mode in ('toward_goal', 'goal_reached', 'maintaining', 'returning')),
  add constraint checkins_target_weight_range check (target_weight_kg between 20 and 400),
  add constraint checkins_goal_mode_with_target
    check ((goal_mode is null) = (target_weight_kg is null)),
  add constraint checkins_goal_mode_rate check (
    goal_mode is null
    or (goal_mode in ('maintaining', 'goal_reached') and goal_rate_requested_kg_per_week = 0)
    or (
      goal_mode in ('toward_goal', 'returning')
      and goal_rate_requested_kg_per_week <> 0
      and sign(goal_rate_requested_kg_per_week) = sign(target_weight_kg - trend_weight_kg)
    )
  );
