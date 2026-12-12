import { type ReactNode, useState } from 'react'

import type { SignOutControls } from '@/data/DataProvider'
import type { ProfileView } from '@/data/profileHooks'
import type { ExportReminder } from '@/domain/backup'
import { strings } from '@/strings'

import { AboutScreen } from './AboutScreen'
import { BadgeDot } from './kit/BadgeDot'
import { IconLink } from './kit/IconButton'
import {
  CalendarCheckIcon,
  ChartLineIcon,
  PlusIcon,
  SettingsIcon,
  UtensilsIcon,
  WeightIcon,
} from './kit/icons'
import { HeaderSlotProvider, headerBar, ScreenHeader } from './kit/ScreenHeader'
import { ToastProvider } from './kit/Toast'
import { LeaveGuardProvider, useLeaveGuards } from './leaveGuard'
import {
  type FoodRoute,
  hrefFor,
  type Route,
  routeHref,
  type SettingsSection,
  type Tab,
  tabs,
  useRoute,
} from './routes'
import { useScrollMemory } from './scrollMemory'
import { Account } from './settings/Account'
import { SettingsList } from './settings/SettingsList'

type Props = {
  email: string
  signOut: SignOutControls
  // Filled by the signed-in app with live sync state; empty in tests of the shell alone.
  badge?: ReactNode
  // Sync's row in the Settings list, with its status (decision 0088); without it, the row
  // links to the Sync screen with its description.
  syncRow?: ReactNode
  // Every settings section but the account's and About, which the shell draws itself.
  settings?: (section: DataSection) => ReactNode
  // The food and recipe screens, loaded on demand by the signed-in app.
  foodScreens?: (route: FoodRoute) => ReactNode
  // The day's log; a date of null is today.
  logScreen?: (date: string | null) => ReactNode
  weightScreen?: ReactNode
  planScreen?: ReactNode
  // Whether a check-in is due, for the Plan tab's badge (decision 0083).
  checkinDue?: boolean
  // Set while a backup is due, for the Your data row's detail (decision 0085).
  backupDue?: ExportReminder | null | undefined
  // This device's copy of the profile, for the Settings list's values (decision 0087);
  // undefined while it's read, null when this device has none yet.
  profile?: ProfileView | null | undefined
  progressScreen?: ReactNode
  // The first-run setup (phase 37), loaded on demand; drawn without the tab bar.
  setupScreen?: ReactNode
  // While the setup is needed, Settings offers it at the top of its list.
  setupNeeded?: boolean
}

// The settings sections the signed-in app draws; the shell draws the rest.
export type DataSection = Exclude<SettingsSection, 'account' | 'about'>

const settingsHref = routeHref({ tab: 'settings', screen: 'settings' })
const foodsHref = routeHref({ tab: 'settings', screen: 'foods' })
const recipesHref = routeHref({ tab: 'settings', screen: 'recipes' })

const screen = (route: Route, props: Props) => {
  switch (route.screen) {
    case 'log':
      return props.logScreen?.(route.date) ?? null
    case 'foods':
    case 'recipes':
    case 'food':
    case 'recipe':
      return props.foodScreens?.(route) ?? null
    case 'weight':
      return props.weightScreen ?? null
    case 'plan':
      return props.planScreen ?? null
    case 'progress':
      return props.progressScreen ?? null
    case 'settings':
      return (
        <SettingsList
          email={props.email}
          backupDue={props.backupDue}
          profile={props.profile}
          syncRow={props.syncRow}
          setupNeeded={props.setupNeeded === true}
        />
      )
    case 'setting':
      switch (route.section) {
        case 'account':
          return <Account email={props.email} signOut={props.signOut} />
        case 'about':
          return <AboutScreen />
        default:
          return props.settings?.(route.section) ?? null
      }
    // The shell draws the setup apart, without its header and tab bar.
    case 'setup':
      return null
  }
}

const tabIcons: Record<Tab, () => ReactNode> = {
  log: UtensilsIcon,
  weight: WeightIcon,
  plan: CalendarCheckIcon,
  progress: ChartLineIcon,
  settings: SettingsIcon,
}

// Each screen's title, where back goes on inner screens, and the screen's one action.
const headerFor = (
  route: Route,
): { title: string; back?: { href: string; label: string }; action?: ReactNode } => {
  switch (route.screen) {
    case 'foods':
      return {
        title: strings.foods.title,
        back: { href: settingsHref, label: strings.foods.back },
        action: (
          <IconLink
            href={routeHref({ tab: 'settings', screen: 'food', id: null })}
            label={strings.foods.add}
          >
            <PlusIcon />
          </IconLink>
        ),
      }
    case 'recipes':
      return {
        title: strings.recipes.title,
        back: { href: settingsHref, label: strings.recipes.back },
        action: (
          <IconLink
            href={routeHref({ tab: 'settings', screen: 'recipe', id: null })}
            label={strings.recipes.add}
          >
            <PlusIcon />
          </IconLink>
        ),
      }
    case 'food': {
      const text = strings.foods.editor
      return {
        title: route.id === null ? text.newTitle : text.editTitle,
        back: { href: foodsHref, label: text.back },
      }
    }
    case 'recipe': {
      const text = strings.recipes.editor
      return {
        title: route.id === null ? text.newTitle : text.editTitle,
        back: { href: recipesHref, label: text.back },
      }
    }
    case 'setting':
      return {
        title: strings.settings.sections[route.section].title,
        back: { href: settingsHref, label: strings.settings.back },
      }
    // Drawn by the setup itself.
    case 'setup':
      return { title: strings.setup.title }
    case 'log':
    case 'weight':
    case 'plan':
    case 'progress':
    case 'settings':
      return { title: strings.tabs[route.tab] }
  }
}

export const Shell = (props: Props) => {
  const guards = useLeaveGuards()
  const route = useRoute(guards.shouldStay)
  const tab: Tab = route.tab
  const { title, back, action } = headerFor(route)
  useScrollMemory(route)
  // The log's day menu depends on the day's state, and the weight screen's + opens its own
  // sheet (decision 0081), so those screens fill this slot themselves.
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const ownsAction = route.screen === 'log' || route.screen === 'weight'
  const headerAction = ownsAction ? <div ref={setSlot} /> : action
  // The setup is a full screen with its own header and no tab bar (decision 0090).
  if (route.screen === 'setup') {
    return (
      <div className="flex min-h-dvh flex-col">
        <ToastProvider>
          <LeaveGuardProvider guards={guards}>{props.setupScreen ?? null}</LeaveGuardProvider>
        </ToastProvider>
      </div>
    )
  }
  return (
    <div className="flex min-h-dvh flex-col">
      {/* The sync badge, when there's one, gets its own row, so it never squeezes the title. */}
      <header className={headerBar}>
        <div className="self-stretch">
          <ScreenHeader
            title={title}
            {...(back && { back })}
            {...(headerAction !== undefined && { action: headerAction })}
          />
        </div>
        {props.badge}
      </header>
      <main className="flex-1 px-4 py-4 pb-24">
        <HeaderSlotProvider slot={slot}>
          <ToastProvider>
            <LeaveGuardProvider guards={guards}>{screen(route, props)}</LeaveGuardProvider>
          </ToastProvider>
        </HeaderSlotProvider>
      </main>
      <nav
        aria-label={strings.navigation}
        className="@container fixed inset-x-0 bottom-0 border-t border-divider bg-bg pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((name) => {
            const TabIcon = tabIcons[name]
            const due = name === 'plan' && props.checkinDue === true
            return (
              <li key={name}>
                {/* The icon is hidden from screen readers, so the label alone names the tab. The
                    current tab's icon sits in a pill, so it's marked by more than color. At
                    large text the labels don't fit, so they're kept for screen readers only
                    (decision 0061). A due check-in puts a dot on Plan's icon and names the tab
                    "Plan, check-in due" (decision 0083); a hidden span would join the label with
                    a space, since the link's children are flex items. */}
                <a
                  href={hrefFor(name)}
                  aria-current={name === tab ? 'page' : undefined}
                  aria-label={due ? strings.planDue(strings.tabs[name]) : undefined}
                  className="group flex min-h-14 flex-col items-center justify-center gap-0.5 text-small text-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent"
                >
                  <span className="relative flex h-7 w-12 items-center justify-center rounded-full group-aria-[current=page]:bg-surface">
                    <TabIcon />
                    {due && <BadgeDot />}
                  </span>
                  <span className="@max-[17.5rem]:sr-only">{strings.tabs[name]}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
