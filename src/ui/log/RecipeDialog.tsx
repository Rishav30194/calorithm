import { type FormEvent, useState } from 'react'

import type { RecipeFromEntries } from '@/data/log'
import { strings } from '@/strings'

import { parseRecipeName } from '../food/forms'
import { Modal } from '../Modal'
import { TextField } from '../TextField'

type Props = {
  onMake: (recipe: { name: string; servings: number }) => Promise<RecipeFromEntries>
  // Opens the new recipe, to check or change it.
  onMade: (recipeId: string) => void
  onClose: () => void
}

// Names a recipe made from the selected food entries (phase 17).
export const RecipeDialog = ({ onMake, onMade, onClose }: Props) => {
  const text = strings.log.recipe
  const [name, setName] = useState('')
  const [servings, setServings] = useState('1')
  const [errors, setErrors] = useState<{ name?: string; servings?: string }>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseRecipeName({ name, servings })
    if (!parsed.ok) {
      setErrors(parsed.errors)
      return
    }
    setErrors({})
    setProblem(null)
    setBusy(true)
    try {
      const result = await onMake({ name: parsed.name, servings: parsed.servings })
      if (result.ok) {
        onMade(result.recipeId)
        return
      }
      switch (result.reason) {
        case 'not_found':
          setProblem(strings.log.selectionChanged)
          break
        case 'not_food':
          setProblem(text.notFood)
          break
        case 'food_gone':
          setProblem(text.foodGone)
          break
        case 'too_large':
          setProblem(text.tooLarge)
          break
      }
    } catch {
      setProblem(strings.log.selectionFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={text.title} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <p className="text-muted">{text.hint}</p>
        <TextField label={text.name} value={name} onChange={setName} error={errors.name} />
        <TextField
          label={text.servings}
          value={servings}
          onChange={setServings}
          inputMode="decimal"
          error={errors.servings}
        />
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 flex-1 rounded-control bg-accent px-4 font-semibold text-accent-text disabled:opacity-60"
          >
            {text.make}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 flex-1 rounded-control border border-control px-4 font-medium"
          >
            {text.cancel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
