import { Fragment, type ReactNode, useId, useState } from 'react'

import type { SignOutControls } from '@/data/DataProvider'
import type { ProfileView } from '@/data/profileHooks'
import type { ExportReminder } from '@/domain/backup'
import { strings } from '@/strings'

import { AboutScreen } from './AboutScreen'
import { DeleteAccountDialog } from './DeleteAccountDialog'
import { longDate } from './dates'
import { BadgeDot } from './kit/BadgeDot'
import { Button } from './kit/Button'
import { IconLink } from './kit/IconButton'
import {
  CalendarCheckIcon,
  ChartLineIcon,
  PlusIcon,
  SettingsIcon,
  UtensilsIcon,
  WeightIcon,
} from './kit/icons'
import { LinkRow } from './kit/ListRow'
import { HeaderSlotProvider, headerBar, ScreenHeader } from './kit/ScreenHeader'
import { ToastProvider } from './kit/Toast'
import { LeaveGuardProvider, useLeaveGuards } from './leaveGuard'
import { type SettingsValues, settingsValues } from './profile/summary'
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
import { SignOutDialog } from './SignOutDialog'
import { useScrollMemory } from './scrollMemory'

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
const setupHref = routeHref({ tab: 'settings', screen: 'setup' })

const sectionDetail = (
  section: SettingsSection,
  email: string,
  backupDue: ExportReminder | null | undefined,
): string | undefined => {
  if (section === 'account') return email
  // About always shows the version as its value.
  if (section === 'about') return undefined
  if (section === 'data' && backupDue) {
    return backupDue.kind === 'never'
      ? strings.exportReminder.rowNever
      : strings.exportReminder.rowStale(longDate(backupDue.lastExportDay, navigator.language))
  }
  return strings.settings.sections[section].detail
}

// The settings after the library, in their groups (decision 0087).
const settingsGroups: readonly {
  title: keyof typeof strings.settings.groups
  sections: readonly SettingsSection[]
}[] = [
  { title: 'plan', sections: ['profile', 'goal', 'higherDays'] },
  { title: 'app', sections: ['units', 'sync', 'data', 'about'] },
  { title: 'account', sections: ['account'] },
]

// The row's value, where it has one and this device has the profile; the row shows its detail
// in place of a value.
const sectionValue = (
  section: SettingsSection,
  values: SettingsValues | null,
): string | undefined => {
  switch (section) {
    case 'profile':
    case 'goal':
    case 'higherDays':
    case 'units':
      return values?.[section]
    // The version, which needs no profile (decision 0089).
    case 'about':
      return __APP_VERSION__
    case 'sync':
    case 'data':
    case 'account':
      return undefined
  }
}

// A titled group of rows: a region named by its heading.
const SettingsGroup = ({ title, children }: { title: string; children: ReactNode }) => {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h2 id={id} className="text-heading font-semibold">
        {title}
      </h2>
      <ul className="flex flex-col divide-y divide-divider">{children}</ul>
    </section>
  )
}

// The setup while it's needed (phase 37), then the library (decision 0078), then the settings
// in their groups, each with its current value where it has one (decision 0087).
const SettingsList = ({
  email,
  backupDue,
  profile,
  syncRow,
  setupNeeded,
}: {
  email: string
  backupDue: ExportReminder | null | undefined
  profile: ProfileView | null | undefined
  syncRow: ReactNode
  setupNeeded: boolean
}) => {
  const library = strings.settings.library
  const values = profile ? settingsValues(profile, navigator.language) : null
  return (
    <div className="flex flex-col gap-6">
      {setupNeeded && (
        <ul>
          <LinkRow
            title={strings.setup.row.title}
            detail={strings.setup.row.detail}
            href={setupHref}
          />
        </ul>
      )}
      <SettingsGroup title={library.title}>
        <LinkRow title={library.foods.title} detail={library.foods.detail} href={foodsHref} />
        <LinkRow title={library.recipes.title} detail={library.recipes.detail} href={recipesHref} />
      </SettingsGroup>
      {settingsGroups.map((group) => (
        <SettingsGroup key={group.title} title={strings.settings.groups[group.title]}>
          {group.sections.map((section) => {
            if (section === 'sync' && syncRow !== undefined) {
              return <Fragment key={section}>{syncRow}</Fragment>
            }
            const value = sectionValue(section, values)
            const href = routeHref({ tab: 'settings', screen: 'setting', section })
            const title = strings.settings.sections[section].title
            return value === undefined ? (
              <LinkRow
                key={section}
                title={title}
                detail={sectionDetail(section, email, backupDue)}
                href={href}
              />
            ) : (
              <LinkRow key={section} title={title} value={value} href={href} stack />
            )
          })}
        </SettingsGroup>
      ))}
    </div>
  )
}

// Signing out, and deleting the account last, set apart.
const Account = ({ email, signOut }: Props) => {
  const { state } = signOut
  const busy = state.step === 'syncing' || state.step === 'deleting'
  const [deleting, setDeleting] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <p>
        <span className="text-muted">{strings.settings.signedInAs} </span>
        <span className="font-medium wrap-anywhere">{email}</span>
      </p>
      {state.step === 'failed' && (
        <p role="alert" className="text-danger">
          {strings.settings.signOutFailed}
        </p>
      )}
      <Button onClick={() => void signOut.start()} disabled={busy} className="self-start">
        {busy ? strings.settings.signingOut : strings.settings.signOut}
      </Button>
      <div className="mt-6 flex flex-col gap-2 border-t border-divider pt-6">
        <p className="text-caption text-muted">{strings.settings.deleteHint}</p>
        <Button
          onClick={() => setDeleting(true)}
          disabled={busy}
          tone="danger"
          className="self-start"
        >
          {strings.deleteAccount.open}
        </Button>
      </div>
      {deleting && (
        <DeleteAccountDialog
          email={email}
          onDelete={signOut.deleteAccount}
          onClose={() => setDeleting(false)}
        />
      )}
      {state.step === 'confirm' && (
        <SignOutDialog
          count={state.count}
          locale={navigator.language}
          onExport={signOut.unsentFile}
          onConfirm={signOut.confirm}
          onCancel={signOut.cancel}
        />
      )}
    </div>
  )
}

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
          return <Account {...props} />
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
