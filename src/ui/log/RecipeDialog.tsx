import { type FormEvent, useState } from 'react'

import type { RecipeFromEntries } from '@/data/logSelection'
import { strings } from '@/strings'

import { parseRecipeName } from '../food/forms'
import { Button } from '../kit/Button'
import { TextField } from '../kit/TextField'
import { Modal } from '../Modal'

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
          <Button type="submit" disabled={busy} variant="primary" className="flex-1">
            {text.make}
          </Button>
          <Button onClick={onClose} className="flex-1">
            {text.cancel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
