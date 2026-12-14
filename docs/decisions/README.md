# Decision records

Each file records one significant choice: the context, the decision, the alternatives, and the
consequences. Records are never edited after they're accepted, except for status and links. To
change a decision, write a new record that supersedes the old one.

## When to write one

- Choosing between real alternatives: a library, a protocol, a data shape, a host.
- Loosening a rule in `CLAUDE.md` or a hook.
- Accepting a known risk.

## How

1. Copy `template.md` to `NNNN-short-title.md`, using the next number.
2. Fill it in, with status `Proposed`.
3. Merge it in the PR that implements it; the status becomes `Accepted`.

## Index

| Number | Decision | Status |
|---|---|---|
| [0001](0001-record-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-supabase-for-sync-and-auth.md) | Supabase for sync and sign-in | Accepted |
| [0003](0003-local-first-with-dexie.md) | Local-first storage with Dexie | Accepted |
| [0004](0004-sync-protocol.md) | Sync with an outbox, last write wins, and pull overlap | Accepted |
| [0005](0005-calculations-in-a-pure-domain-module.md) | Calculations in a pure domain module | Accepted |
| [0006](0006-static-hosting-on-github-pages.md) | Static hosting on GitHub Pages with hash routes | Accepted |
| [0007](0007-email-and-password-sign-in.md) | Email and password sign-in | Accepted |
| [0008](0008-biome-for-lint-and-format.md) | Biome for lint and format | Accepted |
| [0009](0009-safety-limits-on-targets.md) | Safety limits on targets | Accepted |
| [0010](0010-ai-development-guardrails.md) | Guardrails for AI-assisted development | Accepted |
| [0011](0011-typescript-7.md) | TypeScript 7 | Accepted |
| [0012](0012-publishable-api-key.md) | Publishable API key | Accepted |
| [0013](0013-pull-cursor-as-postgres-text.md) | Pull cursor kept as Postgres's timestamp text | Accepted |
| [0014](0014-push-error-classes.md) | Push error classes and shared backoff | Accepted |
| [0015](0015-resync-pulls-before-removing.md) | Full resync pulls before removing anything | Accepted |
| [0016](0016-one-retry-policy.md) | One retry policy: the sync engine's | Accepted |
| [0017](0017-delete-local-data-before-signing-out.md) | Delete the local database before signing out | Accepted |
| [0018](0018-day-ids-from-user-and-date.md) | Day ids derived from the user and date, checked by the database | Accepted |
| [0019](0019-hold-children-of-failed-parents.md) | Hold rows whose parent has a failed change | Accepted |
| [0020](0020-weight-ids-from-user-and-date.md) | Weigh-in ids derived from the user and date | Accepted |
| [0021](0021-weekly-check-in-rules.md) | Weekly check-in rules | Accepted |
| [0022](0022-export-file-and-import-merge.md) | Export file format and how import merges | Accepted |
| [0023](0023-account-deletion-needs-a-recent-password-sign-in.md) | Account deletion needs a recent password sign-in | Accepted |
| [0024](0024-public-repository-for-github-pages.md) | Public repository for GitHub Pages | Accepted |
| [0025](0025-carbs-and-fat-nullable.md) | Carbs and fat as nullable columns | Accepted |
| [0026](0026-ranking-foods-by-recent-use.md) | Ranking foods by recent use | Accepted |
| [0027](0027-built-in-foods-from-usda.md) | Built-in foods from USDA FoodData Central | Accepted |
| [0028](0028-barcode-stored-form.md) | One stored form per barcode | Accepted |
| [0029](0029-open-food-facts-lookup.md) | Open Food Facts for unknown barcodes | Accepted |
| [0030](0030-reading-nutrition-labels.md) | Reading nutrition labels on the device, leaving doubtful values empty | Accepted; photo reading removed by 0041 |
| [0031](0031-amount-step-for-weighed-foods.md) | An amount step for foods measured by weight | Accepted |
| [0032](0032-built-in-items-beyond-usda.md) | Built-in items beyond USDA: CoFID values and labelled estimates | Accepted |
| [0033](0033-higher-calorie-days.md) | Higher-calorie days as a fixed extra, worked out when shown | Accepted |
| [0034](0034-quick-add-entries-without-a-source.md) | Quick adds as log entries with no food or recipe | Accepted |
| [0035](0035-goal-weight-and-maintenance-band.md) | Goal weight and a maintenance band, chosen at each check-in | Accepted |
| [0036](0036-week-strip-targets.md) | Each day in the week strip measured against the check-in in effect that day | Accepted |
| [0037](0037-progress-averages.md) | Progress averages count only logged days | Accepted |
| [0038](0038-quarterly-package-updates.md) | Package updates every 3 months, with a monthly audit of shipped packages | Accepted |
| [0039](0039-label-photos-read-twice.md) | Label photos read in two page modes, merged field by field | Superseded by 0041 |
| [0040](0040-labels-through-live-text.md) | Nutrition labels read through Live Text and Paste, with photo reading as a fallback | Accepted; fallback removed by 0041 |
| [0041](0041-label-photo-reading-removed.md) | Label photo reading removed; Live Text and Paste is the only way to read a label | Accepted |
| [0042](0042-scanned-food-unit-chosen-by-hand.md) | A scanned food's g or ml chosen by hand, not guessed | Accepted |
| [0043](0043-ounces-and-us-fluid-ounces.md) | Ounces and US fluid ounces, converted only within weight or volume | Accepted |
| [0044](0044-first-load-budget-250-kb.md) | First-load JavaScript budget raised to 250 kB | Accepted |
| [0045](0045-icons-copied-from-lucide.md) | Icons copied from Lucide into the repository | Accepted |
| [0046](0046-screenshot-gallery-for-review.md) | A screenshot gallery for review, not screenshot tests | Accepted |
| [0047](0047-toasts-confirm-errors-stay-inline.md) | Toasts confirm; errors stay inline; no undo | Accepted |
| [0048](0048-day-menu-is-a-disclosure.md) | The day menu is a disclosure in the header | Accepted |
| [0049](0049-sheet-is-a-modal-dialog.md) | The sheet is a modal dialog | Accepted |
| [0050](0050-one-amount-field-with-a-unit-choice.md) | One amount field with a unit choice | Accepted; the unit choice's place superseded by 0070 |
| [0051](0051-asking-before-leaving-a-changed-form.md) | Asking before leaving a changed form | Accepted |
| [0052](0052-settings-as-sections.md) | Settings as sections, each saving its own fields | Accepted |
| [0053](0053-active-or-archived-and-shorter-list-rows.md) | Active or archived, and shorter list rows | Accepted |
| [0054](0054-weight-screen-layout.md) | Weight screen: a trend card, a one-row weigh-in, and weigh-ins by month | Accepted; weigh-in now a sheet (0081), weigh-ins now rows (0082) |
| [0055](0055-checkin-layout-and-goal-start.md) | Check-in: the targets as the main card, and a goal line from where the goal began | Accepted; the export reminder moved to Settings by 0085 |
| [0056](0056-week-rows-and-habit-today.md) | This week stays a table, days ahead are dimmed with the muted color, and today's habit square is ringed | Accepted |
| [0057](0057-chart-readout-as-a-slider.md) | A chart's value readout is a slider, and its lines keep the text and muted colors | Accepted |
| [0058](0058-weight-chart-readout-and-gridlines.md) | The weight chart reads the nearest day, with gridlines no closer than half a unit | Accepted |
| [0059](0059-skeletons-and-empty-states.md) | Skeletons after a short delay, and empty states without their own button | Accepted |
| [0060](0060-entrance-only-motion.md) | Entrances only, as CSS keyframes behind reduced motion | Accepted |
| [0061](0061-dynamic-type-and-large-text-layouts.md) | Follow the iPhone's text size, and switch layouts by width in rem | Accepted |
| [0062](0062-stacked-tables-at-large-text.md) | At large text, tables stack into day blocks and keep their table roles | Accepted |
| [0063](0063-installed-app-colors-without-launch-images.md) | The installed app takes the page color for its bar and launch, without launch images | Accepted |
| [0064](0064-one-verb-per-action.md) | One verb per action across screens | Accepted |
| [0065](0065-color-roles.md) | Teal marks actions only, and data is drawn in ink | Accepted |
| [0066](0066-neutral-over-with-a-band.md) | Past the kcal target: no red, a band up to 5% over, and a meter that runs to the amount eaten | Accepted |
| [0067](0067-protein-as-a-goal.md) | Protein is a goal: met at or past its target, with no band below | Accepted |
| [0068](0068-energy-split-and-macro-colors.md) | The day's energy split by macro, with carbs and fat recolored to stay apart without full color vision | Accepted |
| [0069](0069-dark-palette-and-increased-contrast.md) | A softer dark palette on the page's hue, a track token, and colors for increased contrast | Accepted |
| [0070](0070-segmented-control-as-one-track.md) | The segmented control as one track with equal segments and a selected pill | Accepted |
| [0071](0071-search-field.md) | A search field with a magnifier, a placeholder for its label, and its own clear button | Accepted |
| [0072](0072-header-plus-and-chevron-disclosure.md) | Add as a header plus, and disclosures with a chevron | Accepted |
| [0073](0073-stepper-switch-row-and-kit-axe.md) | A stepper, a switch row, row values, and axe on the kit in the unit tests | Accepted |
| [0074](0074-day-title-opens-the-date-picker.md) | The log's day title opens the date picker, and a Today pill returns from any day | Accepted |
| [0075](0075-week-strip-dots-and-rings.md) | The week strip: a dot under each logged day, and a ring only where there's a target | Accepted |
| [0076](0076-meal-cards-tonal-add-and-day-complete-switch.md) | Meal cards lead with a tonal +, and Day complete is a switch | Accepted |
| [0077](0077-select-mode-bar-above-the-tab-bar.md) | Select mode's actions in a bar above the tab bar, and Done in the header | Accepted |
| [0078](0078-foods-and-recipes-in-settings.md) | Foods and Recipes belong to Settings, in a Library group | Accepted |
| [0079](0079-picker-title-switches-the-meal.md) | The picker's title is a menu that switches the meal | Accepted |
| [0080](0080-amount-stepper-steps.md) | The amount steps by half a serving, 10 g or ml, or half an oz or fl oz | Accepted |
| [0081](0081-weigh-in-sheet.md) | The weigh-in opens as a sheet from the header's + and a card for today | Accepted |
| [0082](0082-weigh-ins-as-rows.md) | Weigh-ins are list rows that open the weigh-in sheet | Accepted |
| [0083](0083-plan-tab-and-check-in-badge.md) | The Check-in tab becomes Plan, with a badge while a check-in is due | Accepted |
| [0084](0084-guided-check-in.md) | The weekly check-in is a guided sheet in four steps | Accepted |
| [0085](0085-backup-reminder-in-settings.md) | The backup reminder lives in Settings, on the Your data row and screen | Accepted |
| [0086](0086-weekday-chips.md) | Higher-calorie days are weekday chips that wrap as four and three | Accepted |
| [0087](0087-settings-groups-and-values.md) | Settings are grouped lists that show each plan setting's value | Accepted |
| [0088](0088-sync-status-in-its-row.md) | Sync's Settings row shows the status and opens the screen only for a problem | Accepted |
| [0089](0089-about-screen.md) | About holds the version, the data credits, and a short privacy note | Accepted |
| [0090](0090-first-run-setup-screen.md) | The first-run setup is a full screen that opens once after the first pull | Accepted |
| [0091](0091-setup-done-and-skip.md) | The setup is done at the first check-in, and a skip stays on the device | Accepted |
| [0092](0092-setup-weigh-in-before-goal.md) | The setup asks for a weigh-in before the goal, and only the goal's own fields | Accepted |
| [0093](0093-setup-ends-in-first-targets.md) | The setup ends by saving the first targets on Log, and Continue setup starts at Units | Accepted |
| [0094](0094-desktop-browser-tests.md) | Browser tests run on the phone project, and on desktop only for what a wide window changes | Accepted |
