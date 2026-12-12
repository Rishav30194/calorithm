// Carbs and fat in one line, for the full macro line and the day summary; null when not set.
const carbsAndFat = (carbs: string | null, fat: string | null) =>
  [
    carbs === null ? 'carbs not set' : `${carbs} carbs`,
    fat === null ? 'fat not set' : `${fat} fat`,
  ].join(' · ')

// All interface text. Screens import from here so translation later is one new file.
export const strings = {
  // kcal, protein, carbs, and fat in one line; carbs or fat is null when not set.
  macros: (kcal: string, protein: string, carbs: string | null, fat: string | null) =>
    [kcal, `${protein} protein`, carbsAndFat(carbs, fat)].join(' · '),

  appName: 'Calorithm',
  loading: 'Loading…',
  clearSearch: 'Clear search',

  configError: {
    title: 'The app is not configured',
    body: 'These settings are missing or invalid:',
  },

  signIn: {
    title: 'Sign in',
    email: 'Email',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    failures: {
      invalid_input: 'Enter a valid email address and your password.',
      invalid_credentials: 'That email and password don’t match. Check both and try again.',
      rate_limited: 'Too many attempts. Wait a minute, then try again.',
      network: 'Can’t reach the server. Check your connection and try again.',
      unknown: 'Something went wrong. Try again.',
    },
  },

  tabs: {
    log: 'Log',
    weight: 'Weight',
    plan: 'Plan',
    progress: 'Progress',
    settings: 'Settings',
  },
  // The Plan tab's name while its badge shows (decision 0083); it starts with the visible label.
  planDue: (tab: string) => `${tab}, check-in due`,
  navigation: 'Main',

  // Asked before leaving a form with unsaved changes (decision 0051).
  leave: {
    title: 'Leave without saving?',
    body: 'Your changes here aren’t saved yet.',
    stay: 'Keep editing',
    leave: 'Leave',
  },

  log: {
    previousDay: 'Previous day',
    nextDay: 'Next day',
    // Phase 25: the menu holding Select and Copy a day from….
    dayMenu: 'Day options',
    today: 'Today',
    yesterday: 'Yesterday',
    dayTotal: 'Day total',
    // Phase 25: the summary card; amounts arrive formatted with their units.
    summary: {
      target: (target: string) => `Target ${target}`,
      kcalLeft: (amount: string) => `${amount} left`,
      kcalOver: (amount: string) => `${amount} over`,
      // Phase 30: kcal up to 5% past the target (decision 0066).
      onTarget: 'On target',
      carbsAndFat,
      // Phase 30: the split bar's legend, each macro's share of energy (decision 0068).
      // Read before the percentages on the line that opens the split bar; not shown.
      energySplit: 'Share of energy:',
      macros: { protein: 'Protein', carbs: 'Carbs', fat: 'Fat' },
      share: (macro: string, percent: string) => `${macro} ${percent}`,
    },
    meals: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' },
    addTo: (meal: string) => `Add to ${meal}`,
    // The menu beside a meal's + button, holding Copy from….
    mealMenu: (meal: string) => `${meal} options`,
    copyFrom: 'Copy from…',
    // Starts with the visible text, so speech control users can say what they see.
    copyFromLabel: (meal: string) => `Copy from… into ${meal}`,
    copyInto: (meal: string) => `Copy into ${meal}`,
    // An empty meal's add row (phase 32); its name says which meal, as the + does.
    addFood: 'Add food',
    addFoodTo: (meal: string) => `Add food to ${meal}`,
    servings: (amount: string, one: boolean) => (one ? `${amount} serving` : `${amount} servings`),
    // A count of pieces, as "3 × piece", or "2 × 2 slice" when a serving is more than one; the
    // unit is free text, so no plural is guessed.
    count: (servings: string, size: string | null, unit: string) =>
      size === null ? `${servings} × ${unit}` : `${servings} × ${size} ${unit}`,
    kcalAndProtein: (kcal: string, protein: string) => `${kcal} · ${protein} protein`,
    // Read between an entry row's name, amount, kcal, and protein; not shown.
    partSeparator: ',',
    proteinOnly: (protein: string) => `${protein} protein`,
    missingCarbsOrFat: 'Some foods here have no carbs or fat set, so those totals are partial.',
    complete: 'I logged everything I ate this day',
    completeHint: 'Only complete days count toward your weekly estimate.',
    completeFailed: 'Couldn’t save that. Try again.',
    // Phase 17: the week strip and picking a day.
    week: 'This week',
    // Added after the visible weekday and day, so the name starts with what's shown.
    weekDay: (eaten: string, target: string) => `, ${eaten} of ${target}`,
    weekDayNoTarget: (eaten: string) => `, ${eaten}`,
    // The strip's dot: an entry of any kcal, or the day marked complete.
    weekLogged: ', logged',
    weekToday: ', today',
    // Added after the title to name the date field over it, so the name starts with what's
    // shown (decision 0074).
    pickDayName: ', pick a day',
    // Phase 24: toasts after a change to the log; counts arrive formatted with Intl.
    done: {
      copied: (count: string, one: boolean) =>
        one ? `Copied ${count} entry.` : `Copied ${count} entries.`,
      moved: (count: string, one: boolean) =>
        one ? `Moved ${count} entry.` : `Moved ${count} entries.`,
      removed: (count: string, one: boolean) =>
        one ? `Removed ${count} entry.` : `Removed ${count} entries.`,
      recipeMade: 'Recipe made.',
    },
    // Phase 17: selecting entries.
    select: 'Select',
    selectDone: 'Done',
    selection: 'Selected entries',
    selected: (count: string, one: boolean) =>
      one ? `${count} entry selected` : `${count} entries selected`,
    selectHint: 'Tick the entries to copy, move, or remove.',
    copyTo: 'Copy to…',
    moveTo: 'Move to…',
    remove: 'Remove',
    removeConfirm: (count: string, one: boolean) =>
      one ? `Remove ${count} entry?` : `Remove ${count} entries?`,
    keep: 'Keep',
    selectionFailed: 'Couldn’t do that. Try again.',
    selectionChanged: 'Some of these entries changed on another device. Select them again.',
    makeRecipe: 'Make a recipe',
    makeRecipeFoodsOnly: 'Only foods can go in a recipe. Untick recipes and quick adds.',
    recipe: {
      title: 'Make a recipe',
      hint: 'Each food goes in at the servings logged, with its values as they are now. The entries stay as they are.',
      name: 'Recipe name',
      servings: 'Servings it makes',
      make: 'Make recipe',
      cancel: 'Cancel',
      tooLarge: 'One of these foods adds up to more than 1,000 servings.',
      notFood: 'Only foods can go in a recipe.',
      foodGone: 'One of these foods was removed, so it can’t go in a recipe. Untick it.',
    },
    copyDay: 'Copy a day from…',
    copyDayTitle: 'Copy a day into this one',
    copyDayHint: 'Each meal goes into the same meal here, after what’s already logged.',
    copyDayFrom: 'From date',
    copyDayCount: (count: string, one: boolean) =>
      one ? `${count} entry to copy` : `${count} entries to copy`,
    copyDayNone: 'Nothing logged on that day.',
    copyDaySame: 'Pick another day to copy from.',
    copyDayInvalid: 'Pick a day from 2000 up to this one.',
    to: {
      copyTitle: (count: string, one: boolean) =>
        one ? `Copy ${count} entry to…` : `Copy ${count} entries to…`,
      moveTitle: (count: string, one: boolean) =>
        one ? `Move ${count} entry to…` : `Move ${count} entries to…`,
      date: 'Day',
      meal: 'Meal',
      copy: 'Copy',
      move: 'Move',
      cancel: 'Cancel',
      invalidDate: 'Pick a day from 2000 on.',
      alreadyThere: 'They’re in that meal already. Pick another day or meal.',
    },
    // Phase 16: a meal logged by its numbers.
    quickAdd: {
      open: 'Quick add',
      title: 'Quick add',
      hint: 'For a meal you won’t log again. It isn’t saved as a food, so it won’t show in search.',
      name: 'Name',
      kcal: 'kcal',
      protein: 'Protein (g)',
      carbs: 'Carbs (g)',
      fat: 'Fat (g)',
      // Phase 33: the hint under carbs and fat, which may be left empty.
      optional: 'Optional',
      log: 'Log',
      errors: {
        name: 'Enter a name of up to 100 characters.',
        kcal: 'Enter a whole number from 0 to 10000.',
        grams: 'Enter grams from 0 to 1000, with up to two decimals.',
      },
    },
    // Phase 15: a meal built up before logging it at once.
    plate: {
      title: 'Plate',
      add: (name: string) => `Add ${name} to the plate`,
      edit: (name: string) => `Change the amount of ${name}`,
      editShort: 'Change',
      remove: (name: string) => `Remove ${name} from the plate`,
      removeShort: 'Remove',
      update: 'Update plate',
      useIngredients: 'Use the ingredients instead',
      noIngredients: 'This recipe has none of its foods left, so it stays as it is.',
      protein: (amount: string) => `${amount} protein`,
      total: (nutrients: string) => `Total: ${nutrients}`,
      logAll: 'Log all',
      // The bar at the bottom of the picker (phase 26).
      bar: (count: string, one: boolean) => `Plate, ${count} ${one ? 'item' : 'items'}`,
      back: 'Back to plate',
      tooLarge: (name: string) =>
        `${name} is more than one entry can hold. Change its amount, or remove it.`,
      missing: (name: string) =>
        `${name} is no longer in your foods or recipes. Remove it from the plate, then log the rest.`,
      discardPrompt: 'Discard the plate? Nothing on it is logged yet.',
      keep: 'Keep the plate',
      discard: 'Discard',
    },
    picker: {
      // Phase 33: the hint on the picker's title, which switches the meal (decision 0079).
      changeMeal: 'Change meal',
      // Phase 32: the foot of the list, linking to Foods in Settings (decision 0078).
      manageFoods: 'Manage foods',
      recent: 'Recent',
      mostUsed: 'Most used',
      // Phase 15: what the meal being added to usually holds.
      usual: {
        breakfast: 'Usually for breakfast',
        lunch: 'Usually for lunch',
        dinner: 'Usually for dinner',
        snacks: 'Usual snacks',
      },
      loggedBefore: 'Logged before',
      yours: 'Your other foods and recipes',
      search: 'Search foods and recipes',
      all: 'All foods and recipes',
      recipe: 'Recipe',
      recipeDetail: (nutrients: string) => `Recipe · ${nutrients}`,
      // A row's amount and what it comes to (phase 26).
      rowDetail: (amount: string, kcalAndProtein: string | null) =>
        kcalAndProtein === null ? amount : `${amount} · ${kcalAndProtein}`,
      empty:
        'No foods or recipes yet. Search the built-in foods, or add your own from Foods and Recipes in the log’s day menu.',
      builtIn: 'Built-in foods',
      builtInLoading: 'Loading built-in foods…',
      builtInFailed: 'Built-in foods couldn’t load.',
      builtInRetry: 'Try again',
      builtInSource:
        'Built-in values from USDA FoodData Central and the UK’s CoFID, which contains public sector information licensed under the Open Government Licence v3.0. Items marked “estimate” are worked out from USDA values. Picking one adds it to your foods.',
      noMatch: 'Nothing matches your search.',
      close: 'Close',
      failed: 'Couldn’t log that. Try again.',
      scan: 'Scan barcode',
      enter: 'Enter barcode',
      label: 'Read nutrition label',
      // Under each source's icon; each full name above contains its caption (WCAG 2.5.3).
      captions: { scan: 'Scan', enter: 'Enter', label: 'Label' },
      sources: 'Sources',
      aboutLink: 'All sources and licences, in About',
    },
    barcode: {
      back: 'Back to search',
      camera: 'Camera view',
      startingCamera: 'Starting the camera…',
      aim: 'Hold the barcode inside the frame.',
      code: 'Barcode',
      codeHint: 'The digits under the bars on the pack',
      lookUp: 'Look up',
      lookingUp: 'Looking up…',
      denied:
        'Camera access is off for this app. Allow it in your browser’s settings, or enter the barcode.',
      noCamera: 'No camera was found. Enter the barcode instead.',
      cameraFailed: 'The scanner couldn’t start. Enter the barcode instead.',
      saved: 'Your foods with this barcode',
      archived: 'Archived; logging it restores it',
      found: 'Found on Open Food Facts. Check the values against the pack, then save.',
      notFound: 'Open Food Facts doesn’t have this barcode. Enter the food from its label.',
      unreachable:
        'Couldn’t reach Open Food Facts. Check your connection, or enter the food from its label.',
      saveAndLog: 'Save and log',
      lookupFailed: 'Couldn’t look that up. Try again.',
      readLabel: 'Read nutrition label',
      backToForm: 'Back to form',
      tryAgain: 'Try again',
    },
    label: {
      back: 'Back to search',
      // Copying with Live Text reads the label with the iPhone's own text recognition, which
      // read every value on the user's test photos (decisions 0040 and 0041).
      steps: 'Copy the label with Live Text',
      stepCamera:
        'Open the Camera app and point it at the nutrition table, or open a photo of it in Photos.',
      stepCopy: 'Tap the Live Text button, then Copy All.',
      stepPaste: 'Come back here and tap Paste.',
      paste: 'Paste',
      pasteFailed:
        'Couldn’t read what you copied. Paste it into the box below yourself, then tap Read label.',
      pasteEmpty: 'Nothing is copied yet. Copy the label’s text first, then tap Paste.',
      text: 'Label text',
      textHint: 'If Paste doesn’t work, paste the text here yourself.',
      read: 'Read label',
      nothingRead:
        'No nutrition values found in that text. Check it’s the nutrition label, or enter the food by hand.',
      enterByHand: 'Enter by hand',
      check:
        'Read from the label. Name the food and check each value against the label, then save.',
      partial: 'Some values couldn’t be read. They’re left empty for you to type.',
    },
    amount: {
      servings: 'Servings',
      amount: (unit: string) => `Amount (${unit})`,
      unit: 'Unit',
      units: { g: 'g', oz: 'oz', ml: 'ml', 'fl oz': 'fl oz' },
      // The unit choice's option for servings, set like the units beside it.
      servingsUnit: 'servings',
      // One serving's weight, beside the servings field.
      perServing: (amount: string) => `1 serving is ${amount}`,
      weight: (amount: string, unit: string) => `${amount} ${unit}`,
      // Phase 33: the stepper's − and + (decision 0080), named for what they change.
      lessServings: 'Half a serving less',
      moreServings: 'Half a serving more',
      less: (step: string) => `${step} less`,
      more: (step: string) => `${step} more`,
      // Under the amount's preview, on a day with targets (phase 26).
      leftAfter: (kcal: string, protein: string) => `After this: ${kcal} · ${protein}`,
      proteinLeft: (amount: string) => `${amount} protein left`,
      // Phase 30: protein at or past its target (decision 0067).
      proteinMet: 'Protein target met',
      error: 'Enter servings from 0.01 to 1000, or an amount that comes to that.',
      tooLarge: 'That’s more than one entry can hold. Enter less, or log it as two entries.',
      // An entry saved before the app checked the limits, whose one serving is already past them.
      cannotKeep:
        'This entry holds more than the server accepts, so it can’t sync. Remove it and log it again.',
      log: 'Log',
    },
    entry: {
      servings: 'Servings',
      save: 'Save',
      remove: 'Remove',
      cancel: 'Cancel',
      failed: 'Couldn’t save that. Try again.',
    },
    copy: {
      date: 'From date',
      meal: 'From meal',
      count: (count: string, one: boolean) =>
        one ? `${count} entry to copy` : `${count} entries to copy`,
      none: 'Nothing to copy from that meal.',
      sameMeal: 'Pick another day or meal to copy from.',
      future: 'Pick a day no later than the one you’re copying into.',
      copy: 'Copy',
      cancel: 'Cancel',
      failed: 'Couldn’t copy. Try again.',
    },
  },

  screenError: {
    title: 'Something went wrong',
    body: 'This screen couldn’t load its data.',
    retry: 'Try again',
  },

  foods: {
    title: 'Foods',
    back: 'Back to settings',
    add: 'Add food',
    search: 'Search foods',
    filter: 'Foods to show',
    active: 'Active',
    archived: 'Archived',
    empty: 'No foods of your own yet. Search the built-in foods, or add the foods you eat often.',
    noneArchived: 'No archived foods.',
    allArchived: 'All your foods are archived.',
    archivedMatch: 'Archived foods match too. Pick Archived to see them.',
    noMatch: 'No foods match your search.',
    serving: (size: string, unit: string) => `${size} ${unit}`,
    addBuiltInFailed: 'Couldn’t add that food. Try again.',
    editor: {
      newTitle: 'New food',
      editTitle: 'Edit food',
      back: 'Back to foods',
      name: 'Name',
      servingSize: 'Serving size',
      servingUnit: 'Serving unit',
      servingUnitHint: 'For example g, ml, or slice',
      // The four values sit under perServing, so their labels stay short (phase 29).
      perServing: 'Per serving',
      kcal: 'kcal',
      proteinG: 'Protein (g)',
      carbsG: 'Carbs (g)',
      fatG: 'Fat (g)',
      barcode: 'Barcode (optional)',
      barcodeHint: 'The digits under the bars on the pack',
      save: 'Save',
      saving: 'Saving…',
      archive: 'Archive',
      restore: 'Restore',
      archivedNote: 'Archived. It stays on past days and in recipes, but not in pickers.',
      fromBuiltIn:
        'Added from the built-in foods: USDA FoodData Central, or the UK’s CoFID, which contains public sector information licensed under the Open Government Licence v3.0. Check the values against your pack.',
      fromOpenFoodFacts: 'Values from Open Food Facts.',
      measuredBy: 'Measured by',
      measuredByHint:
        'Open Food Facts lists some drinks in g. This changes only the unit, not the values.',
      byWeight: 'Weight (g)',
      byVolume: 'Volume (ml)',
      notFound: 'This food isn’t on this device. It may have been removed on another device.',
      saveFailed: 'Couldn’t save that. Try again.',
      archiveFailed: 'Couldn’t change that. Try again.',
    },
    errors: {
      name: 'Enter a name of up to 100 characters.',
      servingSize: 'Enter a serving size from 0.01 to 10000, with up to two decimals.',
      servingUnit: 'Enter a unit of up to 20 characters, such as g.',
      kcal: 'Enter whole kcal from 0 to 10000, without separators.',
      proteinG: 'Enter protein from 0 to 1000 g, with up to two decimals.',
      carbsG: 'Enter carbs from 0 to 1000 g.',
      fatG: 'Enter fat from 0 to 1000 g.',
      barcode: 'Enter the 8, 12, 13, or 14 digits under the bars.',
      barcodeCheckDigit: 'That barcode’s last digit doesn’t match the others. Check the digits.',
      barcodeKept: 'A saved barcode can be changed but not removed.',
    },
  },

  // Phase 36 (decision 0089): Settings, About. Each privacy fact matches what the code does;
  // a change that sends data anywhere new must change them.
  about: {
    version: 'Version',
    versionLine: (version: string) => `Calorithm ${version}`,
    data: {
      title: 'Food data',
      usda: {
        name: 'USDA FoodData Central',
        use: 'The built-in foods. Items marked “estimate” are worked out from its values.',
        license: 'CC0 1.0 Universal',
        licenseNote: ', public domain',
      },
      cofid: {
        name: 'CoFID 2021',
        use: 'A few built-in foods, from the UK’s composition of foods dataset.',
        // The Open Government Licence's attribution statement, around its link.
        statementBefore: 'Contains public sector information licensed under the ',
        license: 'Open Government Licence v3.0',
        statementAfter: '.',
      },
      openFoodFacts: {
        name: 'Open Food Facts',
        use: 'Foods found by barcode.',
      },
    },
    privacy: {
      title: 'Privacy',
      facts: [
        'Your log, weigh-ins, foods, recipes, and plan are stored on this device and in Calorithm’s database, so they sync between your devices. The database lets only your account read them.',
        'Your email address is your sign-in.',
        'There are no ads, analytics, or trackers.',
        'Looking up a barcode sends only the barcode to Open Food Facts. Reading a nutrition label sends nothing: you copy it with the iPhone’s Live Text and paste it.',
        'Your data, in Settings, exports everything. Signing out removes your data from this device, and deleting your account removes it from the server and this device.',
      ],
      notPolicy:
        'This is a short summary of how the app handles your data, not a legal privacy policy.',
    },
  },

  openFoodFacts: {
    credit: '© Open Food Facts contributors',
    license: 'Open Database License',
  },

  recipes: {
    title: 'Recipes',
    back: 'Back to settings',
    add: 'Add recipe',
    search: 'Search recipes',
    filter: 'Recipes to show',
    active: 'Active',
    archived: 'Archived',
    empty: 'No recipes yet. Build one from your foods to log it in one tap.',
    noneArchived: 'No archived recipes.',
    allArchived: 'All your recipes are archived.',
    archivedMatch: 'Archived recipes match too. Pick Archived to see them.',
    noMatch: 'No recipes match your search.',
    missingCarbsOrFat:
      'Some ingredients have no carbs or fat set, so this recipe’s carbs and fat aren’t set either.',
    editor: {
      newTitle: 'New recipe',
      editTitle: 'Edit recipe',
      back: 'Back to recipes',
      name: 'Name',
      servings: 'Servings it makes',
      ingredients: 'Ingredients',
      noIngredients: 'No ingredients yet.',
      addIngredient: 'Add ingredient',
      ingredientServings: (name: string) => `Servings of ${name}`,
      remove: (name: string) => `Remove ${name}`,
      removeLabel: 'Remove',
      totals: 'Whole recipe',
      perServing: 'Per serving',
      save: 'Save',
      saving: 'Saving…',
      archive: 'Archive',
      restore: 'Restore',
      archivedNote: 'Archived. It stays on past days, but not in pickers.',
      notFound: 'This recipe isn’t on this device. It may have been removed on another device.',
      saveFailed: 'Couldn’t save that. Try again.',
      archiveFailed: 'Couldn’t change that. Try again.',
      noPerServing: '–',
    },
    picker: {
      title: 'Add an ingredient',
      search: 'Search foods',
      empty: 'No more of your foods to add. Search to find built-in foods.',
      noMatch: 'No foods match your search.',
      close: 'Close',
    },
    errors: {
      name: 'Enter a name of up to 100 characters.',
      servings: 'Enter servings from 0.01 to 1000, with up to two decimals.',
      items: 'Add at least one ingredient.',
      itemServings: 'Enter servings from 0.01 to 1000, with up to two decimals.',
    },
  },

  weight: {
    add: 'Weigh in',
    close: 'Close',
    // Phase 34: at the top of the screen while today has no weigh-in.
    todayCard: {
      title: 'Today’s weigh-in',
      detail: 'Not weighed in yet today.',
    },
    day: 'Day',
    today: 'Today',
    weight: (unit: string) => `Weight (${unit})`,
    save: 'Save',
    saved: 'Saved.',
    replaces: 'This replaces the weigh-in already saved for this day.',
    // In the first-run setup's weigh-in step (phase 37); the day is null for today.
    latest: (weight: string, day: string | null) =>
      `Latest weigh-in: ${weight}, ${day ?? 'today'}. Leave the field empty to keep it.`,
    failed: 'Couldn’t save that. Try again.',
    errors: {
      day: 'Pick a day from 2000 up to today.',
      weight: (min: string, max: string) => `Enter a weight between ${min} and ${max}.`,
    },
    trend: (weight: string) => `Trend ${weight}`,
    down: (amount: string) => `Down ${amount} in the last 7 days`,
    up: (amount: string) => `Up ${amount} in the last 7 days`,
    steady: 'No change in the last 7 days',
    chartTitle: 'Weight chart',
    // Read by screen readers instead of the chart, which shows the same data as the list.
    chartSummary: (from: string, to: string, low: string, high: string) =>
      `Chart from ${from} to ${to}: weigh-ins between ${low} and ${high}, and the trend line.`,
    // The slider that picks one day of the chart to read (decisions 0057 and 0058).
    chartDay: 'Day in the chart',
    // One day's values, read aloud as the slider's value and shown over the chart. Each is a
    // formatted weight; weighIn is null for a day without one.
    readout: (day: string, weighIn: string | null, trend: string) =>
      `${day}: ${weighIn === null ? 'no weigh-in' : `weighed ${weighIn}`}, trend ${trend}`,
    // The same day on one line over the chart (phase 34), such as "Wed, Dec 9 · 77 kg · trend
    // 77.8 kg"; screen readers hear readout instead.
    readoutLine: (day: string, weighIn: string | null, trend: string) =>
      [day, weighIn, `trend ${trend}`].filter((part) => part !== null).join(' · '),
    legendWeighIns: 'Weigh-ins',
    legendTrend: 'Trend',
    history: 'Weigh-ins',
    monthCount: (count: string, one: boolean) => (one ? `${count} weigh-in` : `${count} weigh-ins`),
    empty: 'No weigh-ins yet. Weigh in to start your trend.',
    noneRecent: 'No weigh-ins in the last 90 days.',
    range: 'Range',
    // short shows on the button; long is what screen readers say.
    ranges: {
      '1w': { short: '1W', long: '1 week' },
      '1m': { short: '1M', long: '1 month' },
      '3m': { short: '3M', long: '3 months' },
      '6m': { short: '6M', long: '6 months' },
      '1y': { short: '1Y', long: '1 year' },
      all: { short: 'All', long: 'All weigh-ins' },
    },
    rangeAverage: (weight: string) => `Average ${weight}`,
    rangeDown: (amount: string) => `Down ${amount} over this range`,
    rangeUp: (amount: string) => `Up ${amount} over this range`,
    rangeSteady: 'No change over this range',
    noneInRange: 'None in this range. Pick a longer range to see earlier weigh-ins.',
    // The weigh-in sheet's title when it opens from a listed weigh-in (decision 0082).
    editTitle: (day: string) => `Weigh-in for ${day}`,
    remove: 'Remove',
  },

  checkin: {
    // Phase 35: the card at the top of Plan while a check-in is due.
    readyTitle: 'Your check-in is ready',
    readyBody: 'Go through this week’s numbers, then save them to update your targets.',
    blockedTitle: 'Your check-in is due',
    // Phase 35, PR 3: the guided check-in sheet (decision 0084).
    guided: {
      start: 'Start check-in',
      title: 'Weekly check-in',
      close: 'Close',
      back: 'Back',
      next: 'Next',
      step: (step: string, of: string) => `Step ${step} of ${of}`,
      steps: {
        week: 'Your week',
        estimate: 'The new estimate',
        targets: 'The new targets by day',
        save: 'Save your check-in',
      },
      trendWeight: 'Trend weight',
      trendChange: (days: string) => `Trend change over the last ${days} days`,
      changeDown: (amount: string) => `Down ${amount}`,
      changeUp: (amount: string) => `Up ${amount}`,
      changeFlat: 'Unchanged',
      averageIntake: 'Average intake',
      intakeDays: (days: string, window: string) =>
        `On ${days} complete days of the last ${window}`,
      completeDays: 'Complete days in the last 7',
      completeOf: (days: string) => `${days} of 7`,
      sameTargets: 'Your targets stay the same this week.',
      saveSkipped: 'Saving records this week as skipped and keeps these targets.',
    },
    save: 'Save check-in',
    saving: 'Saving…',
    saved: 'Saved. Your targets are updated.',
    failed: 'Couldn’t save that. Try again.',
    last: (date: string) => `Last check-in: ${date}`,
    next: (date: string) => `Next check-in: ${date}`,
    estimate: 'Maintenance estimate',
    perDay: (amount: string) => `${amount} a day`,
    // Phase 28: a short label beside the estimate.
    first: 'First estimate',
    up: (amount: string, from: string) => `Up ${amount} from ${from}`,
    down: (amount: string, from: string) => `Down ${amount} from ${from}`,
    unchanged: (from: string) => `Unchanged from ${from}`,
    howWorkedOut: 'How this was worked out',
    formula:
      'From the starting formula, using your profile and trend weight. Your own intake takes over once there are 2 weeks of weigh-ins and at least 4 complete days in the last week.',
    adaptive: (days: string, window: string, change: string) =>
      `From your intake on ${days} complete days out of the last ${window}, with your trend weight ${change}.`,
    trendDown: (amount: string) => `down ${amount}`,
    trendUp: (amount: string) => `up ${amount}`,
    trendFlat: 'unchanged',
    targets: 'Daily targets',
    kcalTarget: 'Calories',
    proteinTarget: 'Protein',
    floorApplied: (floor: string) =>
      `Your calorie target was raised to your calorie floor of ${floor}.`,
    rateCapped: (rate: string) =>
      `Your goal rate was capped at ${rate} a week, 1% of your trend weight.`,
    week: 'By day',
    weekHint: 'Your higher-calorie days get more; the week’s total is the same.',
    weekNone:
      'Your calorie target is at your calorie floor, so this week every day gets the same target, with no higher-calorie days.',
    weekTrimmed: (extra: string) =>
      `Your calorie floor allows ${extra} extra on each higher-calorie day at this target, less than you set.`,
    goal: 'Goal',
    towardGoal: (target: string, rate: string) => `Heading for ${target} at ${rate} a week.`,
    projected: (date: string) => `Projected to reach it around ${date}.`,
    started: (weight: string, date: string) =>
      `Started from a trend weight of ${weight} at the ${date} check-in.`,
    lineStart: (weight: string) => `Start ${weight}`,
    lineGoal: (weight: string) => `Goal ${weight}`,
    lineTrend: (weight: string) => `Trend ${weight}`,
    goalReached: (target: string, low: string, high: string) =>
      `You’ve reached your goal of ${target}. From now on the check-in keeps your trend weight between ${low} and ${high}. You can change this in Settings, Goal and targets.`,
    maintaining: (trend: string, low: string, high: string) =>
      `Your trend weight of ${trend} is between ${low} and ${high}, so your calorie target is your maintenance.`,
    returningDown: (trend: string, high: string, rate: string) =>
      `Your trend weight of ${trend} is above ${high}, so this week’s target brings it back slowly, at ${rate} a week.`,
    returningUp: (trend: string, low: string, rate: string) =>
      `Your trend weight of ${trend} is below ${low}, so this week’s target brings it back slowly, at ${rate} a week.`,
    skipped: (complete: string) =>
      `Skipped this week: only ${complete} of the last 7 days are marked complete, and the check-in needs at least 4. Your targets stay the same.`,
    noWeighIns: 'Weigh in first: the check-in needs at least one weigh-in.',
    goToWeight: 'Go to Weight',
    profileIncomplete:
      'Fill in your height, birth date, sex, and activity in your profile: the first estimate needs them.',
    goToProfile: 'Go to Profile',
  },

  targets: {
    progress: (eaten: string, target: string) => `${eaten} of ${target}`,
    // Phase 17: eaten or left.
    view: 'Show',
    eaten: 'Eaten',
    left: 'Left',
    leftOf: (left: string, target: string) => `${left} left of ${target}`,
    // Phase 30: protein at or past its target, beside the Protein label (decision 0067).
    met: 'Target met',
    none: 'Save a weekly check-in to set your daily targets.',
    goToPlan: 'Go to Plan',
    trimmed:
      'Your calorie floor leaves less for your higher-calorie days this week than you set. Plan shows each day.',
  },

  profile: {
    title: 'Profile',
    intro: 'The weekly check-in uses these to estimate your maintenance and set your targets.',
    heightCm: 'Height (cm)',
    height: 'Height',
    feet: 'Feet',
    inches: 'Inches',
    birthDate: 'Birth date',
    sex: 'Sex',
    sexHint: 'The starting estimate’s formula differs by sex.',
    female: 'Female',
    male: 'Male',
    activity: 'Activity',
    activityLevels: {
      sedentary: 'Sedentary: little or no exercise',
      light: 'Light: exercise 1 to 3 days a week',
      moderate: 'Moderate: exercise 3 to 5 days a week',
      active: 'Active: exercise 6 or 7 days a week',
      very_active: 'Very active: hard daily exercise or a physical job',
    },
    goal: 'Goal',
    lose: 'Lose weight',
    maintain: 'Keep my weight',
    gain: 'Gain weight',
    // Each goal's segment shows a short word that `lose`, `maintain`, or `gain` contains
    // (WCAG 2.5.3).
    goalShort: { lose: 'Lose', maintain: 'Keep', gain: 'Gain' },
    goalAmount: (unit: string) => `Amount a week (${unit})`,
    goalHint: 'The check-in caps the rate at 1% of your trend weight a week.',
    goalWeight: (unit: string) => `Goal weight (${unit})`,
    keepWeight: (unit: string) => `Weight to keep (${unit})`,
    keepWeightHint:
      'The check-in keeps your trend weight within 1.5% of this, and at least 1 kg (2.2 lb), either side.',
    goalPreview: 'With this goal',
    previewKcal: (kcal: string) => `About ${kcal} a day, from your latest maintenance estimate.`,
    previewDate: (weight: string, date: string) => `Projected to reach ${weight} around ${date}.`,
    previewBand: (low: string, high: string) =>
      `Your trend weight stays between ${low} and ${high}.`,
    previewLater: 'Your daily calories and projected date show here after your first check-in.',
    previewIncomplete: 'Enter your goal and a weight to see your daily calories here.',
    previewNoTrend: 'Weigh in to see your daily calories and projected date here.',
    protein: 'Protein (g per kg of body weight)',
    calorieFloor: 'Calorie floor (kcal)',
    calorieFloorHint: 'Your calorie target never goes below this.',
    higherDays: 'Days that get more',
    higherDaysHint:
      'Eat more on the days you pick. The other days get less, so the week’s total stays the same. Protein stays the same every day.',
    higherExtra: 'Extra kcal on each of these days',
    week: 'Your week',
    weekLater: 'Each day’s target shows here after your first check-in.',
    save: 'Save',
    saved: 'Saved.',
    failed: 'Couldn’t save that. Try again.',
    offline: 'Can’t save the profile until this device has synced once. Connect and try again.',
    unavailable: 'Can’t load your profile until this device connects once.',
    retry: 'Try again',
    errors: {
      heightCm: 'Enter a height from 100 to 250 cm.',
      heightImperial: 'Enter a height from 3 ft 4 in to 8 ft 2 in, in whole feet and inches.',
      birthDate: 'Pick a date from 1900 up to yesterday.',
      // The setup asks for every body field (phase 37).
      sex: 'Choose one.',
      activity: 'Choose one.',
      goalRate: {
        kg: 'Enter an amount above 0, up to 2 kg a week.',
        lb: 'Enter an amount above 0, up to 4.4 lb a week.',
      },
      targetWeight: {
        kg: 'Enter a weight from 20 to 400 kg.',
        lb: 'Enter a weight from 44.1 to 881.8 lb.',
      },
      targetWeightBelow: (trend: string) =>
        `To lose weight, pick a goal below your trend weight of ${trend}.`,
      targetWeightAbove: (trend: string) =>
        `To gain weight, pick a goal above your trend weight of ${trend}.`,
      protein: 'Pick a setting from the list.',
      calorieFloor: 'Enter a whole number from 1000 to 3000.',
      calorieDays: 'Enter a whole number from 1 to 5000.',
      calorieDaysMax: (max: string) =>
        `With your calorie floor, each of these days can get up to ${max} more.`,
      calorieDaysNone:
        'Your target is at your calorie floor, so no day can give up any kcal. Pick no days, or lower the floor.',
      // A new floor checked against the saved higher-calorie days, set in their own section.
      calorieFloorDays: (max: string) =>
        `At this floor, each higher-calorie day can get up to ${max} more. Lower their extra in Higher-calorie days first.`,
      calorieFloorDaysNone:
        'At this floor, no day can give up any kcal. Pick no higher-calorie days first, or keep a lower floor.',
    },
  },

  units: {
    legend: 'Units',
    metric: 'Metric (kg)',
    imperial: 'Imperial (lb)',
    offline: 'Can’t change units until this device has synced once. Connect and try again.',
    failed: 'Couldn’t save that. Try again.',
  },

  sync: {
    title: 'Sync',
    syncing: 'Syncing…',
    neverSynced: 'Not synced yet',
    lastSynced: (ago: string) => `Last synced ${ago}`,
    // Counts arrive formatted with Intl; `one` picks the singular.
    waiting: (count: string, one: boolean) =>
      one ? `${count} change waiting to sync` : `${count} changes waiting to sync`,
    allSynced: 'Everything is synced',
    checking: 'Checking for changes waiting to sync…',
    outboxFailed: 'Couldn’t check for changes waiting to sync.',
    retry: 'Try again',
    offline: 'Offline. Changes are saved on this device and sync when you’re back online.',
    signedOut: 'Your session expired. Sign out and sign in again to resume syncing.',
    failedTitle: 'Changes the server refused',
    failedReason: (message: string) => `Reason: ${message}`,
    discard: 'Discard change',
    discarding: 'Discarding…',
    discardOffline: 'Can’t discard while offline. Try again when you’re connected.',
    badge: {
      syncing: 'Syncing',
      // Null when nothing is waiting.
      offline: (waiting: string | null) => (waiting ? `Offline · ${waiting} waiting` : 'Offline'),
      failed: (count: string, one: boolean) =>
        one ? `${count} sync problem` : `${count} sync problems`,
      signedOut: 'Sync paused',
      unknown: 'Sync status unknown',
    },
    // Sync's row in Settings while all is well (decision 0088); its problems use the badge's.
    row: {
      synced: (ago: string) => `Synced ${ago}`,
      // Under a minute, where the time would read "now" and the row "Synced now", like a command.
      justSynced: 'Synced just now',
      // While the changes waiting load, before the row can say all of them synced.
      checking: 'Checking…',
      waiting: (count: string) => `${count} waiting`,
    },
  },

  update: {
    title: 'Update required',
    body: 'This version of Calorithm is too old to sync. Update to keep your data in step across devices.',
    button: 'Update now',
    updating: 'Updating…',
    // The Update available banner, for a new deployment the app never loads on its own.
    region: 'Update available',
    available:
      'A new version of Calorithm is ready. Update when you aren’t in the middle of an entry.',
    reload: 'Update',
    later: 'Later',
  },

  // Phase 37: the first-run setup, a full screen without the tab bar.
  setup: {
    title: 'Set up Calorithm',
    // The row at the top of Settings until the first check-in is saved.
    row: { title: 'Set up Calorithm', detail: 'Your profile and first targets' },
    back: 'Previous step',
    skip: 'Skip',
    next: 'Next',
    done: 'Done',
    step: (step: string, of: string) => `Step ${step} of ${of}`,
    steps: {
      units: 'Units',
      profile: 'About you',
      weighIn: 'Your weight',
      goal: 'Your goal',
      targets: 'Your first targets',
    },
    unitsIntro: 'For your weight and height. You can change this later in Settings.',
    weighInIntro: 'Your weigh-ins make a trend, which your targets follow.',
    goalIntro: 'You can set protein and the calorie floor in Settings, Goal and targets.',
    targetsIntro: 'From your profile, weight, and goal. Each weekly check-in updates them.',
    saveTargets: 'Save targets',
    targetsSet: 'Your targets are already set.',
    // Phase 37: in place of the links to Plan, Weight, and Profile until the first check-in.
    continue: 'Continue setup',
  },
  settings: {
    // Each section is its own screen (phase 27); the account's detail is the email.
    sections: {
      profile: { title: 'Profile', detail: 'Height, birth date, sex, and activity' },
      goal: { title: 'Goal and targets', detail: 'Goal weight, protein, and calorie floor' },
      higherDays: { title: 'Higher-calorie days', detail: 'More kcal on the days you pick' },
      units: { title: 'Units', detail: 'Kilograms or pounds' },
      sync: { title: 'Sync', detail: 'What has synced and what’s waiting' },
      data: { title: 'Your data', detail: 'Export and import' },
      about: { title: 'About' },
      account: { title: 'Account' },
    },
    // Phase 32: Foods and Recipes, at the top of the list (decision 0078).
    library: {
      title: 'Library',
      foods: { title: 'Foods', detail: 'Add, edit, and archive foods' },
      recipes: { title: 'Recipes', detail: 'Add, edit, and archive recipes' },
    },
    // Phase 36 (decision 0087): the list's groups after the library, and each row's value.
    groups: { plan: 'Your plan', app: 'App', account: 'Account' },
    values: {
      incomplete: 'Incomplete',
      profile: (height: string, activity: string) => `${height}, ${activity}`,
      heightCm: (cm: string) => `${cm} cm`,
      heightFeet: (feet: string, inches: string) => `${feet} ft ${inches} in`,
      activity: {
        sedentary: 'Sedentary',
        light: 'Light',
        moderate: 'Moderate',
        active: 'Active',
        very_active: 'Very active',
      },
      lose: (amount: string) => `Lose ${amount} a week`,
      gain: (amount: string) => `Gain ${amount} a week`,
      keep: (weight: string) => `Keep ${weight}`,
      keepUnset: 'Keep',
      off: 'Off',
      dayCount: (count: string) => `${count} days`,
      units: { kg: 'kg', lb: 'lb' },
    },
    back: 'Back to settings',
    deleteHint: 'Deletes your account and everything in it, from the server and this device.',
    signedInAs: 'Signed in as',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
    signOutFailed: 'Couldn’t sign out. Check your connection and try again.',
  },

  backup: {
    title: 'Your data',
    body: 'Download everything as a file you keep, and restore it from that file, here or in another account.',
    lastExport: (date: string) => `Last exported on this device: ${date}`,
    neverExported: 'Not exported from this device yet.',
    export: 'Export data',
    exporting: 'Exporting…',
    exported:
      'Exported. Keep the file somewhere safe that isn’t this phone, such as cloud storage.',
    exportFailed: 'Couldn’t export your data. Try again.',
    import: 'Import data',
    importing: 'Importing…',
    fileLabel: 'Export file to import',
    confirmTitle: 'Import this file?',
    confirmBody: (date: string, items: string) =>
      `Exported on ${date}, with ${items}. An item replaces the one on this device only if it was changed later. Nothing is deleted.`,
    items: (count: string, one: boolean) => (one ? `${count} item` : `${count} items`),
    confirm: 'Import',
    cancel: 'Cancel',
    imported: (written: string, skipped: string) =>
      `Imported. Added or updated: ${written}. Already up to date: ${skipped}.`,
    tooLarge: 'This file is too large to be a Calorithm export.',
    notJson: 'This file isn’t a Calorithm export: it can’t be read as JSON.',
    notExport: 'This file isn’t a Calorithm export.',
    newerVersion:
      'This file comes from a newer version of Calorithm. Update the app, then try again.',
    invalid: 'This file is damaged or was edited, so nothing was imported.',
    importFailed: 'Couldn’t import the file. Nothing was changed. Try again.',
  },

  exportReminder: {
    never: 'You haven’t exported your data from this device yet. An export is your backup.',
    stale: (date: string) =>
      `Your last export from this device was on ${date}. Export again to keep your backup current.`,
    // The Settings list's Your data row while a backup is due (decision 0085).
    rowNever: 'Not exported yet',
    rowStale: (date: string) => `Last exported ${date}`,
  },

  deleteAccount: {
    open: 'Delete account',
    title: 'Delete your account?',
    body: 'This deletes your account and everything in it, from the server and from this device: your log, foods, recipes, weigh-ins, check-ins, and profile. It can’t be undone.',
    exportFirst:
      'To keep a copy, cancel and use Export data first. The export includes changes that haven’t synced yet.',
    password: 'Password',
    confirm: 'Delete account',
    deleting: 'Deleting…',
    cancel: 'Cancel',
    failures: {
      invalid_credentials: 'That password isn’t right. Nothing was deleted.',
      rate_limited: 'Too many attempts. Wait a minute, then try again. Nothing was deleted.',
      network: 'Can’t reach the server. Check your connection and try again.',
      not_recent:
        'Couldn’t confirm your password with the server. Check your device’s date and time, then try again. Nothing was deleted.',
      unknown: 'Couldn’t delete your account. Try again.',
    },
  },

  progress: {
    week: 'This week',
    day: 'Day',
    kcal: 'Calories',
    protein: 'Protein',
    ofTarget: (target: string) => `of ${target}`,
    target: (target: string) => `Target ${target}`,
    notLogged: 'Not logged',
    average: 'Average',
    averageOver: (days: string, one: boolean) =>
      one ? `Average of ${days} logged day.` : `Average of ${days} logged days.`,
    nothingThisWeek: 'Nothing logged this week yet.',
    // Only days still ahead are logged, and the average counts up to today.
    nothingSoFar: 'Nothing logged up to today yet.',
    intake: 'Last 30 days',
    intakeNone: 'Nothing logged in the 30 days before today.',
    intakeAverage: (kcal: string, days: string, one: boolean) =>
      one
        ? `Average ${kcal} over ${days} logged day.`
        : `Average ${kcal} over ${days} logged days.`,
    // amount is a formatted kcal; the line is "target" or "maintenance".
    under: (amount: string, line: string) => `${amount} under ${line} on average`,
    over: (amount: string, line: string) => `${amount} over ${line} on average`,
    on: (line: string) => `On ${line} on average`,
    // Added when only some of the logged days had the line, as before the first check-in.
    onSomeDays: (days: string, total: string) => `, from ${days} of ${total} logged days`,
    targetLine: 'target',
    maintenanceLine: 'maintenance',
    noCheckinYet: 'Your target and maintenance show here after your first check-in.',
    noLinesYet: 'The comparison with your target and maintenance starts from your first check-in.',
    // A check-in gives a day both lines, so a chart has both or neither.
    intakeChartSummary: (from: string, to: string, withLines: boolean) =>
      `Bar chart of kcal eaten each day from ${from} to ${to}${
        withLines ? ', with the target and maintenance as lines' : ''
      }. The table under “Show each day” lists the same values.`,
    // The slider that picks one day of a chart to read (decision 0057).
    chartDay: 'Day in the chart',
    // One day's values, read aloud as the slider's value and shown over the chart. Each
    // amount is a formatted kcal; eaten is null for a day not logged, a line null without one.
    readout: (
      day: string,
      eaten: string | null,
      target: string | null,
      maintenance: string | null,
    ) =>
      `${day}: ${eaten === null ? 'not logged' : `${eaten} eaten`}${
        target === null ? '' : `, target ${target}`
      }${maintenance === null ? '' : `, maintenance ${maintenance}`}`,
    legendEaten: 'Eaten',
    legendTarget: 'Target',
    legendMaintenance: 'Maintenance',
    showDays: 'Show each day',
    date: 'Date',
    eatenColumn: 'Eaten',
    targetColumn: 'Target',
    maintenanceColumn: 'Maintenance',
    noValue: 'None',
    habits: 'Habits',
    weighInsHabit: 'Weigh-ins',
    completeHabit: 'Days marked complete',
    habitSummary: (week: string, range: string, total: string) =>
      `${week} of 7 this week · ${range} of the last ${total} days`,
    weighedIn: (day: string) => `${day}, weighed in`,
    notWeighedIn: (day: string) => `${day}, no weigh-in`,
    markedComplete: (day: string) => `${day}, marked complete`,
    notMarkedComplete: (day: string) => `${day}, not marked complete`,
    today: ', today',
  },

  signOutWarning: {
    title: 'Sign out and lose unsent changes?',
    body: (count: string, one: boolean) =>
      one
        ? `${count} change hasn’t reached the server. Signing out deletes it from this device. Export it first to keep a copy.`
        : `${count} changes haven’t reached the server. Signing out deletes them from this device. Export them first to keep a copy.`,
    export: 'Export changes',
    confirm: 'Sign out anyway',
    cancel: 'Cancel',
  },
} as const
