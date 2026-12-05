import { type ReactNode, useId, useState } from 'react'
import { LinkRow } from '../kit/ListRow'
import { SegmentedControl } from '../kit/SegmentedControl'
import { TextField } from '../kit/TextField'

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
    noMatch: string
  }
  items: CatalogItem[]
  // More matches for the search, below the list, such as the built-in foods. With them the
  // search shows even when the list is empty. Shown under Active only.
  extra?: (query: string, shown: number) => ReactNode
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

  const status = (() => {
    if (shown.length > 0) return null
    if (items.length === 0) return text.empty
    if (inFilter.length === 0) return filter === 'archived' ? text.noneArchived : text.allArchived
    // Under Active, the extra matches say when nothing matches at all.
    if (showExtra) return null
    return text.noMatch
  })()

  if (items.length === 0 && !extra) return <p className="text-muted">{text.empty}</p>

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={text.search}
        value={query}
        onChange={(value) => {
          setQuery(value)
          onSearch?.(value)
        }}
        type="search"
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
      {status !== null && <p className="text-muted">{status}</p>}
      {shown.length > 0 && (
        <ul className="flex flex-col divide-y divide-divider border-y border-divider">
          {shown.map((item) => (
            <LinkRow key={item.id} title={item.name} detail={item.detail} href={item.href} />
          ))}
        </ul>
      )}
      {showExtra && extra(query, shown.length)}
    </div>
  )
}
