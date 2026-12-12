import type { ReactNode } from 'react'

import { formatCount, formatKcal, formatProtein } from '@/domain/format'
import { scaleNutrients, sumNutrients } from '@/domain/nutrition'
import { strings } from '@/strings'

import { Button } from '../kit/Button'
import { Card } from '../kit/Card'
import { SheetBack } from '../kit/Sheet'
import type { PlateEntry } from './pickerRows'
import { SourcesNote } from './SourcesNote'

const text = strings.log.plate

// The plate's kcal and protein, as its bar and its view show them.
const plateTotal = (plate: readonly PlateEntry[], locale: string): string => {
  const nutrients = sumNutrients(
    plate.flatMap(({ row, servings: amount }) =>
      row.perServing ? [scaleNutrients(row.perServing, amount)] : [],
    ),
  )
  return `${formatKcal(nutrients.kcal, locale)} · ${text.protein(
    formatProtein(nutrients.proteinG, locale),
  )}`
}

// The plate's bar in the picker's footer (phase 26): its count and total open its own view.
export const PlateBar = ({
  plate,
  locale,
  busy,
  onOpen,
  onLogAll,
}: {
  plate: readonly PlateEntry[]
  locale: string
  busy: boolean
  onOpen: () => void
  onLogAll: () => void
}) => (
  <div className="flex items-center gap-2">
    {/* Named by its two lines, so the name holds what it shows. */}
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-control text-left"
    >
      <span className="font-semibold">
        {text.bar(formatCount(plate.length, locale), plate.length === 1)}
      </span>{' '}
      <span className="text-caption text-muted">{plateTotal(plate, locale)}</span>
    </button>
    <Button disabled={busy} onClick={onLogAll} variant="primary">
      {text.logAll}
    </Button>
  </div>
)

// The question in the picker's footer before closing drops the plate.
export const DiscardPrompt = ({
  onKeep,
  onDiscard,
}: {
  onKeep: () => void
  onDiscard: () => void
}) => (
  <div className="flex flex-col gap-2">
    <p role="alert">{text.discardPrompt}</p>
    <div className="flex flex-wrap gap-2">
      <Button onClick={onKeep} variant="primary">
        {text.keep}
      </Button>
      <Button onClick={onDiscard} tone="danger">
        {text.discard}
      </Button>
    </div>
  </div>
)

// The plate's own view (phase 26): each item's amount, a change or a removal, and the total.
export const PlateView = ({
  plate,
  locale,
  alert,
  detailOf,
  onBack,
  onEdit,
  onRemove,
}: {
  plate: readonly PlateEntry[]
  locale: string
  // The alert for a plate that wasn't logged.
  alert: ReactNode
  detailOf: (entry: PlateEntry) => string
  onBack: () => void
  onEdit: (entry: PlateEntry) => void
  onRemove: (id: number) => void
}) => (
  <>
    <SheetBack label={strings.log.label.back} onBack={onBack} />
    {alert}
    <Card as="section" label={text.title} className="flex flex-col gap-2">
      <h3 className="font-semibold">{text.title}</h3>
      <ul className="flex flex-col divide-y divide-divider">
        {plate.map((entry) => (
          <li key={entry.id} className="flex items-center gap-2 py-1">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">{entry.row.name}</span>
              <span className="text-caption text-muted">{detailOf(entry)}</span>
            </span>
            <Button
              aria-label={text.edit(entry.row.name)}
              onClick={() => onEdit(entry)}
              variant="quiet"
              tone="accent"
            >
              {text.editShort}
            </Button>
            <Button
              aria-label={text.remove(entry.row.name)}
              onClick={() => onRemove(entry.id)}
              variant="quiet"
              tone="danger"
            >
              {text.removeShort}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-caption">{text.total(plateTotal(plate, locale))}</p>
      {plate.some((entry) => 'builtIn' in entry.row.pick) && <SourcesNote linkAbout={false} />}
    </Card>
  </>
)
