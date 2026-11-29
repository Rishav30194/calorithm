import { type ChangeEvent, type FormEvent, useEffect, useId, useRef, useState } from 'react'

import type { FoodInput } from '@/data/foods'
import { type LabelReading, mergeReadings, parseNutritionLabel } from '@/domain/label'
import { strings } from '@/strings'

import { emptyFoodValues, FoodForm } from '../food/FoodForm'
import type { FoodFormValues } from '../food/forms'
import { editableNumber } from '../food/forms'
import { TextField } from '../TextField'

type Props = {
  // Kept on the saved food when the label is read after an unknown barcode.
  barcode: string | null
  // What was typed in the form before reading the label; values read from it replace these.
  draft?: FoodFormValues
  locale: string
  onLogNew: (input: FoodInput) => Promise<boolean>
  onBack: () => void
  backLabel?: string
  // After the food is logged, the picker closes.
  onDone: () => void
  // Reads a photo's text, once per way of reading it, stopping when the signal aborts; tests
  // pass their own.
  readPhoto?: ReadPhoto
  // Reads the copied text; rejects when the browser refuses. Tests pass their own.
  readClipboard?: () => Promise<string>
}

// Safari asks before a page reads the clipboard, and the read rejects if the user declines.
const readSystemClipboard = (): Promise<string> =>
  'clipboard' in navigator && typeof navigator.clipboard.readText === 'function'
    ? navigator.clipboard.readText()
    : Promise.reject(new Error('no clipboard access'))

type PasteProblem = 'failed' | 'empty'

type ReadPhoto = (
  photo: Blob,
  onProgress: (progress: number) => void,
  signal: AbortSignal,
) => Promise<string[]>

const readWithTesseract: ReadPhoto = async (photo, onProgress, signal) => {
  const { readLabelPhoto } = await import('./labelReader')
  return readLabelPhoto(photo, onProgress, signal)
}

type Step = { kind: 'paste' } | { kind: 'form'; reading: LabelReading | null }

const valuesOf = (
  reading: LabelReading | null,
  base: FoodFormValues,
  locale: string,
): FoodFormValues => {
  if (!reading) return base
  const show = (value: number | null, typed: string) =>
    value === null ? typed : editableNumber(value, locale)
  return {
    ...base,
    servingSize: reading.basis ? editableNumber(reading.basis.size, locale) : base.servingSize,
    servingUnit: reading.basis?.unit ?? base.servingUnit,
    kcal: show(reading.kcal, base.kcal),
    proteinG: show(reading.proteinG, base.proteinG),
    carbsG: show(reading.carbsG, base.carbsG),
    fatG: show(reading.fatG, base.fatG),
  }
}

const valuesRead = (reading: LabelReading) =>
  [reading.kcal, reading.proteinG, reading.carbsG, reading.fatG].filter((value) => value !== null)
    .length

// Reads a nutrition label's text into the food form, for the user to name and check.
export const LabelPanel = ({
  barcode,
  draft,
  locale,
  onLogNew,
  onBack,
  backLabel,
  onDone,
  readPhoto = readWithTesseract,
  readClipboard = readSystemClipboard,
}: Props) => {
  const text = strings.log.label
  const [step, setStep] = useState<Step>({ kind: 'paste' })
  const [labelText, setLabelText] = useState('')
  const [error, setError] = useState<string | undefined>(undefined)
  // Progress from 0 to 1 while a photo is read; null otherwise.
  const [progress, setProgress] = useState<number | null>(null)
  const [photoFailed, setPhotoFailed] = useState(false)
  const [pasteProblem, setPasteProblem] = useState<PasteProblem | null>(null)
  // While Safari's paste prompt waits, nothing else may start and replace what it reads.
  const [pasting, setPasting] = useState(false)
  // A photo still being read when the panel closes is stopped, and its text ignored.
  const reading = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      reading.current?.abort()
    },
    [],
  )

  const showReading = (reading: LabelReading) => {
    if (valuesRead(reading) === 0) {
      setError(text.nothingRead)
      return
    }
    setError(undefined)
    setStep({ kind: 'form', reading })
  }

  // The copied text goes into the box too, which shows when it reads nothing, for correcting.
  const paste = async () => {
    setError(undefined)
    setPasteProblem(null)
    setPhotoFailed(false)
    setPasting(true)
    const copied = await readClipboard().catch(() => null)
    setPasting(false)
    if (copied === null) {
      setPasteProblem('failed')
      return
    }
    if (copied.trim() === '') {
      setPasteProblem('empty')
      return
    }
    setLabelText(copied)
    showReading(parseNutritionLabel(copied))
  }

  const read = (event: FormEvent) => {
    event.preventDefault()
    setPasteProblem(null)
    showReading(parseNutritionLabel(labelText))
  }

  // The form gets the readings merged (decision 0039). When they read nothing, the text box
  // gets the longer text, so a misread can be corrected and read again.
  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const photo = event.target.files?.[0]
    event.target.value = ''
    if (!photo) return
    setError(undefined)
    setPhotoFailed(false)
    setPasteProblem(null)
    setProgress(0)
    const controller = new AbortController()
    reading.current = controller
    const recognized = await readPhoto(photo, setProgress, controller.signal).catch(() => null)
    if (controller.signal.aborted) return
    setProgress(null)
    if (recognized === null) {
      setPhotoFailed(true)
      return
    }
    const merged = mergeReadings(recognized.map(parseNutritionLabel))
    if (valuesRead(merged) === 0) {
      setLabelText(
        recognized.reduce((longest, text) => (text.length > longest.length ? text : longest), ''),
      )
    }
    showReading(merged)
  }

  // A photo or a paste in progress holds every other way in.
  const busy = progress !== null || pasting
  const photoHintId = useId()
  const stepsId = useId()

  const percent = (value: number) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(value)

  // The form shows its own error when this returns false.
  const logNew = async (input: FoodInput): Promise<boolean> => {
    const ok = await onLogNew(input)
    if (ok) onDone()
    return ok
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-11 items-center self-start text-accent"
      >
        {backLabel ?? text.back}
      </button>
      {step.kind === 'paste' && (
        <form onSubmit={read} noValidate className="flex flex-col gap-3">
          <section aria-labelledby={stepsId} className="flex flex-col gap-2">
            <h3 id={stepsId} className="font-semibold">
              {text.steps}
            </h3>
            <ol className="list-decimal pl-5 text-muted">
              <li>{text.stepCamera}</li>
              <li>{text.stepCopy}</li>
              <li>{text.stepPaste}</li>
            </ol>
            <button
              type="button"
              onClick={() => void paste()}
              disabled={busy}
              className="min-h-11 rounded-lg bg-accent px-4 font-semibold text-accent-text disabled:opacity-60"
            >
              {text.paste}
            </button>
            {pasteProblem && (
              <p role="alert" className="text-danger">
                {pasteProblem === 'failed' ? text.pasteFailed : text.pasteEmpty}
              </p>
            )}
          </section>
          <TextField
            label={text.text}
            hint={text.textHint}
            value={labelText}
            onChange={(value) => {
              setLabelText(value)
              setError(undefined)
              setPasteProblem(null)
            }}
            error={error}
            rows={8}
            // Text from a photo or a paste replaces the box's contents, so it waits meanwhile.
            disabled={busy}
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 rounded-lg border border-border px-4 font-semibold disabled:opacity-60"
          >
            {text.read}
          </button>
          {error && (
            <button
              type="button"
              onClick={() => setStep({ kind: 'form', reading: null })}
              className="min-h-11 self-start rounded-lg border border-border px-3 font-medium"
            >
              {text.enterByHand}
            </button>
          )}
          <h3 className="text-sm font-semibold text-muted">{text.or}</h3>
          <div className="flex flex-col gap-1">
            <label
              aria-disabled={busy}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border px-4 font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent aria-disabled:cursor-default aria-disabled:opacity-60"
            >
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(event) => void choosePhoto(event)}
                aria-describedby={photoHintId}
                className="sr-only"
              />
              {text.photo}
            </label>
            <p id={photoHintId} className="text-sm text-muted">
              {text.photoHint}
            </p>
          </div>
          {progress !== null && (
            <p role="status" className="text-muted">
              {text.reading(percent(progress))}
            </p>
          )}
          {photoFailed && (
            <p role="alert" className="text-danger">
              {text.photoFailed}
            </p>
          )}
        </form>
      )}
      {step.kind === 'form' && (
        <>
          {step.reading && (
            <p role="status">
              {text.check}
              {valuesRead(step.reading) < 4 || step.reading.basis === null
                ? ` ${text.partial}`
                : ''}
            </p>
          )}
          <FoodForm
            initial={valuesOf(
              step.reading,
              draft ?? { ...emptyFoodValues, barcode: barcode ?? '' },
              locale,
            )}
            savedBarcode={null}
            submitLabel={strings.log.barcode.saveAndLog}
            onSave={logNew}
          />
        </>
      )}
    </div>
  )
}
