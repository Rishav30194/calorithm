import { useState } from 'react'

import type { FoodInput, FoodView } from '@/data/foods'
import { OPEN_FOOD_FACTS_SOURCE } from '@/data/openFoodFacts/lookup'
import { strings } from '@/strings'
import { Button } from '../kit/Button'
import { useLeaveGuard } from '../leaveGuard'
import { OpenFoodFactsCredit } from '../OpenFoodFactsCredit'
import { emptyFoodValues, FoodForm, foodValues } from './FoodForm'
import { foodFormChanged } from './forms'

type Props = {
  food: FoodView | null
  locale: string
  onSave: (input: FoodInput) => Promise<boolean>
  onSetArchived: (archived: boolean) => Promise<void>
}

export const FoodEditor = ({ food, locale, onSave, onSetArchived }: Props) => {
  const text = strings.foods.editor
  const [archiving, setArchiving] = useState(false)
  const [archiveFailed, setArchiveFailed] = useState(false)
  // What the form opened with; leaving asks first once the values differ from it.
  const [initial] = useState(() => (food ? foodValues(food, locale) : emptyFoodValues))
  const [values, setValues] = useState(initial)
  const { allowLeave } = useLeaveGuard(foodFormChanged(values, initial))

  const toggleArchived = async (archived: boolean) => {
    setArchiving(true)
    setArchiveFailed(false)
    try {
      await onSetArchived(archived)
    } catch {
      setArchiveFailed(true)
    } finally {
      setArchiving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {food?.archived && <p className="text-muted">{text.archivedNote}</p>}
      <FoodForm
        locale={locale}
        initial={initial}
        savedBarcode={food?.barcode ?? null}
        note={
          food?.catalogId === OPEN_FOOD_FACTS_SOURCE ? (
            <div>
              <p className="text-caption text-muted">{text.fromOpenFoodFacts}</p>
              <OpenFoodFactsCredit />
            </div>
          ) : (
            food?.catalogId && <p className="text-caption text-muted">{text.fromBuiltIn}</p>
          )
        }
        onValuesChange={setValues}
        onSave={async (input) => {
          const saved = await onSave(input)
          if (saved) allowLeave()
          return saved
        }}
        stickyActions
      />
      {food && (
        <>
          {archiveFailed && (
            <p role="alert" className="text-danger">
              {text.archiveFailed}
            </p>
          )}
          <Button
            disabled={archiving}
            onClick={() => void toggleArchived(!food.archived)}
            className="self-start"
          >
            {food.archived ? text.restore : text.archive}
          </Button>
        </>
      )}
    </div>
  )
}
