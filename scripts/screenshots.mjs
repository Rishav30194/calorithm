// Screenshots every screen and the main dialogs at 360 pixels wide, in the light and dark
// themes, for reviewing UI changes before and after (decision 0046). It never fails a build;
// it's for looking at. Usage, with local Supabase running (npm run db:start):
//   npm run screenshots
// The PNGs land in screenshots/light and screenshots/dark, replaced on each run.
//
// It writes synthetic history for screens.user@calorithm.test, a seed user no test uses,
// then signs in to a development server on its own port and saves that day's check-in, once
// for each theme.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'

import { chromium } from '@playwright/test'

const port = 5199
const base = `http://localhost:${port}/calorithm/`
const outDir = 'screenshots'
const user = {
  id: 'd0000000-0000-4000-8000-000000000010',
  email: 'screens.user@calorithm.test',
  password: 'Local-Seed-Pass-2026',
}
// Local Supabase's database container, named after project_id in supabase/config.toml.
const container = 'supabase_db_calorithm'

const writeHistory = () => {
  try {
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
        '-v',
        `uid=${user.id}`,
      ],
      {
        input: readFileSync('scripts/screenshots-history.sql', 'utf8'),
        stdio: ['pipe', 'ignore', 'inherit'],
      },
    )
  } catch {
    console.error(
      'screenshots: cannot write the synthetic history. Is local Supabase running? npm run db:start',
    )
    process.exit(1)
  }
}

// The wrapper starts vite as a child of its own; killing the wrapper alone left vite serving
// the port with the build settings of the day it started.
// Safe to call twice, and once the group has already gone.
const stopServer = (server) => {
  if (server.pid === undefined) return
  try {
    process.kill(-server.pid, 'SIGTERM')
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}

const startServer = async () => {
  // A server left on the port would answer for the new one, with its own build settings.
  const leftover = await fetch(base).then(
    () => true,
    () => false,
  )
  if (leftover) {
    console.error(`screenshots: something already serves port ${port}; stop it and run again.`)
    process.exit(1)
  }
  const server = spawn(
    'node',
    ['scripts/with-local-env.mjs', 'npx', 'vite', '--port', String(port), '--strictPort'],
    // Its own process group, so stopping it stops vite too, not only the wrapper around it.
    { stdio: 'ignore', detached: true },
  )
  // In its own group, vite doesn't get the terminal's Ctrl+C, so pass it on, from the start.
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      stopServer(server)
      process.exit(130)
    })
  }
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) return server
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  stopServer(server)
  console.error(`screenshots: the development server didn't start on port ${port}.`)
  process.exit(1)
}

let failures = 0

const run = async (browser, scheme) => {
  const dir = `${outDir}/${scheme}`
  mkdirSync(dir, { recursive: true })
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
    colorScheme: scheme,
    hasTouch: true,
  })
  const page = await context.newPage()

  // A fresh load for each shot: the app uses hash routes, so going to another hash alone
  // would keep any open dialog.
  const open = async (hash) => {
    await page.goto('about:blank')
    await page.goto(`${base}${hash}`)
    await page.getByRole('navigation', { name: 'Main' }).waitFor()
    await page.waitForLoadState('networkidle')
  }
  const shot = async (name, action, fullPage = true) => {
    try {
      await action()
      await page.waitForTimeout(400)
      // A whole page is shot by making the window as tall as the page, so the fixed tab bar
      // sits at the end instead of across the middle, as Playwright's fullPage leaves it.
      if (fullPage) {
        const height = await page.evaluate(() => document.documentElement.scrollHeight)
        await page.setViewportSize({ width: 360, height })
        await page.waitForTimeout(200)
      }
      await page.screenshot({ path: `${dir}/${name}.png` })
    } catch (error) {
      failures++
      console.error(`screenshots: ${scheme} ${name} failed: ${String(error).split('\n')[0]}`)
    } finally {
      await page.setViewportSize({ width: 360, height: 780 })
    }
  }
  const pickerFor = async (meal) => {
    await open('#/log')
    await page.getByRole('button', { name: `Add to ${meal}` }).click()
    await page.getByRole('dialog').waitFor()
    // A click during the sheet's entrance finds rows still shifted down and scrolls to them.
    await page
      .getByRole('dialog')
      .evaluate((dialog) => Promise.all(dialog.getAnimations().map((a) => a.finished)))
  }

  await page.goto(base)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('navigation', { name: 'Main' }).waitFor()

  // The history has no check-in, so the first-run setup opens after the first pull (phase
  // 37): each of its steps, then Skip, which this device remembers.
  const setup = page.getByRole('heading', { level: 1, name: 'Set up Calorithm' })
  await setup.waitFor({ timeout: 15_000 })
  await page.waitForLoadState('networkidle')
  await shot('setup-units', async () => {}, false)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByLabel('Height (cm)').waitFor()
  await shot('setup-profile-first-screen', async () => {}, false)
  await shot('setup-profile', async () => {})
  // The history's profile is complete and it has weigh-ins, so Next moves on without a save.
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('heading', { level: 2, name: 'Your weight' }).waitFor()
  await shot('setup-weigh-in', async () => {}, false)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('heading', { level: 2, name: 'Your goal' }).waitFor()
  await shot('setup-goal', async () => {}, false)
  // The history has no check-in, so the last step shows the first targets; Skip leaves them
  // unsaved for the check-in shots that follow.
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('heading', { level: 2, name: 'Your first targets' }).waitFor()
  await shot('setup-targets-first-screen', async () => {}, false)
  await shot('setup-targets', async () => {})
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await setup.waitFor({ state: 'hidden' })

  // The history is new each run, so today's check-in is due; saving it sets the targets.
  // Before that, the due check-in's badge on the Plan tab (decision 0083).
  // Then each step of the guided check-in (decision 0084), saved from its last.
  await shot('plan-due-first-screen', () => open('#/plan'), false)
  await open('#/plan')
  const start = page.getByRole('button', { name: 'Start check-in' })
  if (await start.isVisible()) {
    await start.click()
    const sheet = page.getByRole('dialog', { name: 'Weekly check-in' })
    await sheet.evaluate((dialog) => Promise.all(dialog.getAnimations().map((a) => a.finished)))
    const steps = (await sheet.getByText(/^Step 1 of 2$/).count()) > 0 ? 2 : 4
    for (let step = 1; step <= steps; step++) {
      await shot(`plan-checkin-step-${step}`, async () => {}, false)
      if (step < steps) await sheet.getByRole('button', { name: 'Next' }).click()
    }
    await sheet.getByRole('button', { name: 'Save check-in' }).click()
    await page.getByText('Saved. Your targets are updated.').waitFor()
  }

  // Each screen once at the phone's height, as it first appears, and once whole.
  for (const [name, hash] of [
    ['log', '#/log'],
    ['foods', '#/log/foods'],
    ['food-new', '#/log/foods/new'],
    ['recipes', '#/log/recipes'],
    ['recipe-edit', '#/log/recipes/e0000000-0000-4000-8000-000000000001'],
    ['weight', '#/weight'],
    ['plan', '#/plan'],
    ['progress', '#/progress'],
    ['settings', '#/settings'],
    ['settings-profile', '#/settings/profile'],
    ['settings-goal', '#/settings/goal'],
    ['settings-higher-days', '#/settings/higher-days'],
    ['settings-units', '#/settings/units'],
    ['settings-sync', '#/settings/sync'],
    ['settings-data', '#/settings/data'],
    ['settings-about', '#/settings/about'],
    ['settings-account', '#/settings/account'],
  ]) {
    await shot(`${name}-first-screen`, () => open(hash), false)
    await shot(name, () => open(hash))
  }

  await shot('log-picker', () => pickerFor('Dinner'), false)
  // Phase 33: the title's menu of meals (decision 0079).
  await shot(
    'log-picker-meals',
    async () => {
      await pickerFor('Dinner')
      await page.getByRole('dialog').getByRole('heading', { level: 2 }).getByRole('button').click()
      await page.getByRole('button', { name: 'Lunch', exact: true }).waitFor()
    },
    false,
  )
  await shot(
    'log-picker-search',
    async () => {
      await pickerFor('Dinner')
      await page.getByRole('searchbox').fill('roti')
      await page.getByText('Built-in foods').waitFor()
    },
    false,
  )
  await shot(
    'log-picker-amount',
    async () => {
      await pickerFor('Dinner')
      await page.getByRole('dialog').getByRole('button', { name: /^Oats/ }).first().click()
    },
    false,
  )
  await shot(
    'log-picker-plate',
    async () => {
      await pickerFor('Dinner')
      await page
        .getByRole('button', { name: 'Add Chicken breast curry to the plate' })
        .first()
        .click()
      await page.getByRole('button', { name: 'Add Roti to the plate' }).first().click()
    },
    false,
  )
  await shot(
    'log-picker-plate-open',
    async () => {
      await pickerFor('Dinner')
      await page
        .getByRole('button', { name: 'Add Chicken breast curry to the plate' })
        .first()
        .click()
      await page.getByRole('button', { name: 'Add Roti to the plate' }).first().click()
      await page.getByRole('button', { name: /^Plate, / }).click()
    },
    false,
  )
  await shot(
    'log-picker-quick-add',
    async () => {
      await pickerFor('Snacks')
      await page.getByRole('button', { name: 'Quick add' }).click()
    },
    false,
  )
  await shot(
    'log-entry',
    async () => {
      await open('#/log')
      await page
        .getByRole('main')
        .getByRole('button', { name: /^Banana/ })
        .first()
        .click()
      await page.getByRole('dialog').waitFor()
    },
    false,
  )
  await shot(
    'log-day-menu',
    async () => {
      await open('#/log')
      await page.getByRole('button', { name: 'Day options' }).click()
    },
    false,
  )
  await shot(
    'log-select',
    async () => {
      await open('#/log')
      await page.getByRole('button', { name: 'Day options' }).click()
      await page.getByRole('button', { name: 'Select', exact: true }).click()
    },
    false,
  )
  // Phase 34: the weigh-in sheet, opened from the header's +.
  const weighInSheet = async () => {
    await open('#/weight')
    await page.getByRole('banner').getByRole('button', { name: 'Weigh in' }).click()
    await page.getByRole('dialog', { name: 'Weigh in' }).waitFor()
  }
  await shot('weight-sheet', weighInSheet, false)
  // A toast, after saving today's weigh-in again with its own value.
  await shot(
    'weight-saved-toast',
    async () => {
      await weighInSheet()
      await page.getByLabel('Weight (kg)').fill('77.5')
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await page.getByRole('main').getByRole('status').getByText('Saved.').waitFor()
    },
    false,
  )
  // The weigh-in's day field, opened from the sheet's day row.
  await shot(
    'weight-day',
    async () => {
      await weighInSheet()
      await page.getByRole('dialog').getByRole('button', { name: /^Day / }).click()
    },
    false,
  )

  // Phases 28 and 29: every screen at 200% text, as the phone's larger text settings and
  // browser zoom give.
  const textAt200 = () =>
    page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
  for (const [name, hash] of [
    ['log', '#/log'],
    ['plan', '#/plan'],
    ['progress', '#/progress'],
    ['weight', '#/weight'],
    ['foods', '#/log/foods'],
    ['food-new', '#/log/foods/new'],
    ['settings', '#/settings'],
    ['settings-profile', '#/settings/profile'],
    ['settings-data', '#/settings/data'],
  ]) {
    await shot(`${name}-text-200`, async () => {
      await open(hash)
      await textAt200()
    })
  }
  // Phase 32: Select mode's bar above the tab bar, at its tallest (decision 0077).
  await shot(
    'log-select-text-200',
    async () => {
      await open('#/log')
      await textAt200()
      await page.getByRole('button', { name: 'Day options' }).click()
      await page.getByRole('button', { name: 'Select', exact: true }).click()
    },
    false,
  )
  await shot(
    'log-picker-text-200',
    async () => {
      await open('#/log')
      await textAt200()
      await page.getByRole('button', { name: 'Add to Breakfast' }).click()
      await page.getByRole('dialog').waitFor()
    },
    false,
  )
  // Phase 33: quick add's paired fields, which stack at large text.
  await shot(
    'log-picker-quick-add-text-200',
    async () => {
      await pickerFor('Snacks')
      await textAt200()
      await page.getByRole('button', { name: 'Quick add' }).click()
      await page.getByLabel('Fat (g)').scrollIntoViewIfNeeded()
    },
    false,
  )
  // Phase 34: the weigh-in sheet with its day field open, at large text.
  await shot(
    'weight-sheet-text-200',
    async () => {
      await open('#/weight')
      await textAt200()
      await page.getByRole('banner').getByRole('button', { name: 'Weigh in' }).click()
      await page.getByRole('dialog').getByRole('button', { name: /^Day / }).click()
    },
    false,
  )
  // The amount sheet's unit choice, which the browser test's user has no food to open.
  await shot(
    'log-picker-amount-text-200',
    async () => {
      await pickerFor('Dinner')
      await textAt200()
      await page.getByRole('dialog').getByRole('button', { name: /^Oats/ }).first().click()
    },
    false,
  )

  await context.close()
}

rmSync(outDir, { recursive: true, force: true })
const server = await startServer()
let browser
try {
  browser = await chromium.launch()
  // New history for each theme, so each starts with today's check-in due and shows its badge.
  writeHistory()
  await run(browser, 'light')
  writeHistory()
  await run(browser, 'dark')
} finally {
  await browser?.close()
  stopServer(server)
}
console.log(
  `screenshots: written to ${outDir}/light and ${outDir}/dark${failures ? `, ${failures} failed` : ''}.`,
)
process.exit(failures ? 1 : 0)
