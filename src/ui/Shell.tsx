import { type ReactNode, useState } from 'react'

import type { SignOutControls } from '@/data/DataProvider'
import { strings } from '@/strings'

import { DeleteAccountDialog } from './DeleteAccountDialog'
import { Button, ButtonLink } from './kit/Button'
import {
  CalendarCheckIcon,
  ChartLineIcon,
  SettingsIcon,
  UtensilsIcon,
  WeightIcon,
} from './kit/icons'
import { LinkRow } from './kit/ListRow'
import { HeaderSlotProvider, ScreenHeader } from './kit/ScreenHeader'
import { ToastProvider } from './kit/Toast'
import { LeaveGuardProvider, useLeaveGuards } from './leaveGuard'
import {
  type FoodRoute,
  hrefFor,
  type Route,
  routeHref,
  type SettingsSection,
  settingsSections,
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
  // Every settings section but the account's, which the shell draws itself.
  settings?: (section: Exclude<SettingsSection, 'account'>) => ReactNode
  // The food and recipe screens, loaded on demand by the signed-in app.
  foodScreens?: (route: FoodRoute) => ReactNode
  // The day's log; a date of null is today.
  logScreen?: (date: string | null) => ReactNode
  weightScreen?: ReactNode
  checkinScreen?: ReactNode
  progressScreen?: ReactNode
}

const settingsHref = routeHref({ tab: 'settings', screen: 'settings' })

const SettingsList = ({ email }: { email: string }) => (
  <ul className="flex flex-col divide-y divide-divider">
    {settingsSections.map((section) => (
      <LinkRow
        key={section}
        title={strings.settings.sections[section].title}
        detail={section === 'account' ? email : strings.settings.sections[section].detail}
        href={routeHref({ tab: 'settings', screen: 'setting', section })}
      />
    ))}
  </ul>
)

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
    case 'checkin':
      return props.checkinScreen ?? null
    case 'progress':
      return props.progressScreen ?? null
    case 'settings':
      return <SettingsList email={props.email} />
    case 'setting':
      return route.section === 'account' ? (
        <Account {...props} />
      ) : (
        (props.settings?.(route.section) ?? null)
      )
  }
}

const tabIcons: Record<Tab, () => ReactNode> = {
  log: UtensilsIcon,
  weight: WeightIcon,
  checkin: CalendarCheckIcon,
  progress: ChartLineIcon,
  settings: SettingsIcon,
}

const foodsHref = routeHref({ tab: 'log', screen: 'foods' })
const recipesHref = routeHref({ tab: 'log', screen: 'recipes' })

// Each screen's title, where back goes on inner screens, and the screen's one action.
const headerFor = (
  route: Route,
): { title: string; back?: { href: string; label: string }; action?: ReactNode } => {
  switch (route.screen) {
    case 'foods':
      return {
        title: strings.foods.title,
        back: {
          href: routeHref({ tab: 'log', screen: 'log', date: null }),
          label: strings.foods.back,
        },
        action: (
          <ButtonLink
            href={routeHref({ tab: 'log', screen: 'food', id: null })}
            variant="primary"
            compact
          >
            {strings.foods.add}
          </ButtonLink>
        ),
      }
    case 'recipes':
      return {
        title: strings.recipes.title,
        back: {
          href: routeHref({ tab: 'log', screen: 'log', date: null }),
          label: strings.recipes.back,
        },
        action: (
          <ButtonLink
            href={routeHref({ tab: 'log', screen: 'recipe', id: null })}
            variant="primary"
            compact
          >
            {strings.recipes.add}
          </ButtonLink>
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
    case 'log':
    case 'weight':
    case 'checkin':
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
  // The log's day menu depends on the day's state, so the log screen fills this slot itself.
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const headerAction = route.screen === 'log' ? <div ref={setSlot} /> : action
  return (
    <div className="flex min-h-dvh flex-col">
      {/* The sync badge, when there's one, gets its own row, so it never squeezes the title. */}
      <header className="flex flex-col items-start gap-2 border-b border-divider px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 [.update-banner_&]:pt-3">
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
            return (
              <li key={name}>
                {/* The icon is hidden from screen readers, so the label alone names the tab. The
                    current tab's icon sits in a pill, so it's marked by more than color. At
                    large text the labels don't fit, so they're kept for screen readers only
                    (decision 0061). */}
                <a
                  href={hrefFor(name)}
                  aria-current={name === tab ? 'page' : undefined}
                  className="group flex min-h-14 flex-col items-center justify-center gap-0.5 text-small text-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent"
                >
                  <span className="flex h-7 w-12 items-center justify-center rounded-full group-aria-[current=page]:bg-surface">
                    <TabIcon />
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
