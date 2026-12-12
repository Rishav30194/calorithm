import { Fragment, type ReactNode, useId } from 'react'

import type { ProfileView } from '@/data/profileHooks'
import type { ExportReminder } from '@/domain/backup'
import { strings } from '@/strings'

import { longDate } from '../dates'
import { LinkRow } from '../kit/ListRow'
import { type SettingsValues, settingsValues } from '../profile/summary'
import { routeHref, type SettingsSection } from '../routes'

// The settings sections the signed-in app draws; the shell draws the rest.
export type DataSection = Exclude<SettingsSection, 'account' | 'about'>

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
export const SettingsList = ({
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
