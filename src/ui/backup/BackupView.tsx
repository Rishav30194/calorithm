import { type ChangeEvent, useRef, useState } from 'react'

import type { ImportResult } from '@/data/backup/backup'
import type { ExportFile, ImportFailure, ParseExportResult } from '@/data/backup/format'
import { MAX_EXPORT_CHARS } from '@/data/backup/format'
import type { ExportedFile } from '@/data/backupHooks'
import type { ExportReminder as Reminder } from '@/domain/backup'
import { formatCount } from '@/domain/format'
import { strings } from '@/strings'

import { longDate, longMoment } from '../dates'
import { Button } from '../kit/Button'
import { Modal } from '../Modal'
import { ExportReminder } from './ExportReminder'

type Props = {
  // Null when this device never exported; undefined while loading.
  lastExportDay: string | null | undefined
  // Set while a backup is due; its note then takes the last-export line's place. Undefined
  // while loading.
  reminder: Reminder | null | undefined
  locale: string
  onExport: () => Promise<ExportedFile>
  // Saves the file on the device and records the export; an export counts only once this
  // succeeds.
  onSave: (file: ExportedFile) => Promise<void>
  onCheck: (text: string) => ParseExportResult
  onImport: (text: string) => Promise<ImportResult>
}

type Status =
  | { kind: 'idle' }
  | { kind: 'busy'; action: 'export' | 'import' }
  | { kind: 'exported' }
  | { kind: 'imported'; written: number; skipped: number }
  | { kind: 'error'; message: string }

const text = strings.backup

const failureMessage = (reason: ImportFailure): string => {
  switch (reason) {
    case 'too_large':
      return text.tooLarge
    case 'not_json':
      return text.notJson
    case 'not_export':
      return text.notExport
    case 'newer_version':
      return text.newerVersion
    case 'invalid':
      return text.invalid
  }
}

// Live rows only: deleted foods and recipes travel in the file only because live rows use them.
const itemCount = (file: ExportFile): number =>
  Object.values(file.tables).reduce(
    (total, rows: readonly { deleted_at: string | null }[]) =>
      total + rows.filter((row) => row.deleted_at === null).length,
    0,
  )

export const BackupView = ({
  lastExportDay,
  reminder,
  locale,
  onExport,
  onSave,
  onCheck,
  onImport,
}: Props) => {
  const fileInput = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [pending, setPending] = useState<{ text: string; file: ExportFile } | null>(null)
  const count = (value: number) => formatCount(value, locale)
  const busy = status.kind === 'busy'

  const exportData = async () => {
    setStatus({ kind: 'busy', action: 'export' })
    try {
      await onSave(await onExport())
      setStatus({ kind: 'exported' })
    } catch (error) {
      console.error('export failed', error)
      setStatus({ kind: 'error', message: text.exportFailed })
    }
  }

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    // Cleared at once, so choosing the same file again still fires a change.
    input.value = ''
    if (!file) return
    // One UTF-16 unit takes at most 3 bytes in UTF-8, so a larger file can't fit the parser's
    // limit, and isn't read into memory.
    if (file.size > MAX_EXPORT_CHARS * 3) {
      setStatus({ kind: 'error', message: text.tooLarge })
      return
    }
    try {
      const contents = await file.text()
      const checked = onCheck(contents)
      if (!checked.ok) {
        setStatus({ kind: 'error', message: failureMessage(checked.reason) })
        return
      }
      setStatus({ kind: 'idle' })
      setPending({ text: contents, file: checked.file })
    } catch (error) {
      console.error('reading the import file failed', error)
      setStatus({ kind: 'error', message: text.importFailed })
    }
  }

  const importFile = async (contents: string) => {
    setPending(null)
    setStatus({ kind: 'busy', action: 'import' })
    try {
      const result = await onImport(contents)
      setStatus(
        result.ok
          ? { kind: 'imported', written: result.written, skipped: result.skipped }
          : { kind: 'error', message: failureMessage(result.reason) },
      )
    } catch (error) {
      console.error('import failed', error)
      setStatus({ kind: 'error', message: text.importFailed })
    }
  }

  const message = () => {
    switch (status.kind) {
      case 'idle':
      case 'busy':
        return null
      case 'exported':
        return <p role="status">{text.exported}</p>
      case 'imported':
        return <p role="status">{text.imported(count(status.written), count(status.skipped))}</p>
      case 'error':
        return (
          <p role="alert" className="text-danger">
            {status.message}
          </p>
        )
    }
  }

  return (
    <section aria-label={text.title} className="flex flex-col gap-3">
      <p>{text.body}</p>
      {/* Both wait for the reminder, so the last-export line doesn't show and then give way to
          the note. */}
      {reminder ? (
        <ExportReminder reminder={reminder} locale={locale} />
      ) : (
        reminder === null &&
        lastExportDay !== undefined && (
          <p className="text-muted">
            {lastExportDay === null
              ? text.neverExported
              : text.lastExport(longDate(lastExportDay, locale))}
          </p>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void exportData()} disabled={busy} className="self-start">
          {busy && status.action === 'export' ? text.exporting : text.export}
        </Button>
        <Button onClick={() => fileInput.current?.click()} disabled={busy} className="self-start">
          {busy && status.action === 'import' ? text.importing : text.import}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          aria-label={text.fileLabel}
          onChange={(event) => void chooseFile(event)}
          hidden
        />
      </div>
      {message()}
      {pending && (
        <Modal title={text.confirmTitle} onClose={() => setPending(null)}>
          <p>
            {text.confirmBody(
              longMoment(pending.file.exported_at, locale),
              text.items(count(itemCount(pending.file)), itemCount(pending.file) === 1),
            )}
          </p>
          <div className="flex flex-col gap-2">
            <Button onClick={() => void importFile(pending.text)} variant="primary">
              {text.confirm}
            </Button>
            <Button onClick={() => setPending(null)} variant="quiet">
              {text.cancel}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}
