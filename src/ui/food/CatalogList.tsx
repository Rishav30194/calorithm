import { type ReactNode, useId, useState } from 'react'

import { strings } from '@/strings'

import { EmptyState } from '../kit/EmptyState'
import { LinkRow } from '../kit/ListRow'
import { SearchField } from '../kit/SearchField'
import { SegmentedControl } from '../kit/SegmentedControl'

export type CatalogItem = {
  id: string
  name: string
  archived: boolean
  detail: string
  href: string
}

type Filter = 'active' | 'archived'

// The screen's title, back link, and add button live in the shell's header.
type Props = {
  text: {
    search: string
    filter: string
    active: string
    archived: string
    empty: string
    noneArchived: string
    allArchived: string
    archivedMatch: string
    noMatch: string
  }
  items: CatalogItem[]
  // More matches for the search, below the list, such as the built-in foods. With them the
  // search shows even when the list is empty. Shown under Active only; `own` counts your
  // matching items, archived ones included, so it can tell when nothing matches at all.
  extra?: (query: string, own: number) => ReactNode
  // Told of each search, so the extra matches can load on the first one.
  onSearch?: (query: string) => void
}

const matches = (name: string, query: string) =>
  name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())

// The food and recipe lists: search, then Active or Archived, then one link per row.
export const CatalogList = ({ text, items, extra, onSearch }: Props) => {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('active')
  const filterName = useId()
  const inFilter = items.filter((item) => item.archived === (filter === 'archived'))
  const shown = inFilter.filter((item) => matches(item.name, query))
  const showExtra = extra !== undefined && filter === 'active'
  const searching = query.trim() !== ''
  // An archived item matching under Active, such as a built-in food copied and then archived,
  // which the built-in matches no longer offer: say where it is.
  const archivedMatches =
    filter === 'active' && searching
      ? items.filter((item) => item.archived && matches(item.name, query)).length
      : 0

  const status = (() => {
    if (shown.length > 0) return null
    if (items.length === 0) return text.empty
    if (archivedMatches > 0) return null
    // Under Active, the extra matches say when a search matches nothing at all.
    if (showExtra && searching) return null
    if (inFilter.length === 0) return filter === 'archived' ? text.noneArchived : text.allArchived
    if (showExtra) return null
    return text.noMatch
  })()

  if (items.length === 0 && !extra) return <EmptyState message={text.empty} />

  return (
    <div className="flex flex-col gap-4">
      <SearchField
        label={text.search}
        clearLabel={strings.clearSearch}
        value={query}
        onChange={(value) => {
          setQuery(value)
          onSearch?.(value)
        }}
      />
      {items.length > 0 && (
        <SegmentedControl
          legend={text.filter}
          name={filterName}
          options={[
            { value: 'active', label: text.active },
            { value: 'archived', label: text.archived },
          ]}
          value={filter}
          onChange={setFilter}
        />
      )}
      {status !== null && <EmptyState message={status} />}
      {archivedMatches > 0 && <p className="text-muted">{text.archivedMatch}</p>}
      {shown.length > 0 && (
        <ul className="flex flex-col divide-y divide-divider border-y border-divider">
          {shown.map((item) => (
            <LinkRow
              key={item.id}
              title={item.name}
              detail={item.detail}
              href={item.href}
              oneLine
            />
          ))}
        </ul>
      )}
      {showExtra && extra(query, shown.length + archivedMatches)}
    </div>
  )
}
