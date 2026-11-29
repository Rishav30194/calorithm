import { z } from 'zod/mini'

import type { PendingDeletes } from './sync/session'

const KEY = 'calorithm:pending-deletes'

const namesSchema = z.array(z.string())

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

// localStorage can throw (private mode, blocked site data); a lost entry only means a
// leftover database waits for the next sign-out, so failures read as empty.
export const pendingDeletesIn = (storage: KeyValueStorage): PendingDeletes => {
  const read = (): string[] => {
    try {
      const parsed = namesSchema.safeParse(JSON.parse(storage.getItem(KEY) ?? '[]'))
      return parsed.success ? parsed.data : []
    } catch {
      return []
    }
  }
  const write = (names: string[]) => {
    try {
      storage.setItem(KEY, JSON.stringify(names))
    } catch {
      // See above.
    }
  }
  return {
    list: read,
    add: (name) => {
      const names = read()
      if (!names.includes(name)) write([...names, name])
    },
    remove: (name) => write(read().filter((existing) => existing !== name)),
  }
}

const TARGET_VIEW_KEY = 'calorithm:target-view'

export type TargetView = 'eaten' | 'left'

// Whether the target bars show what was eaten or what's left (phase 17). A device setting, so
// a lost or blocked value reads as eaten.
export const targetViewIn = (storage: KeyValueStorage) => ({
  read: (): TargetView => {
    try {
      return storage.getItem(TARGET_VIEW_KEY) === 'left' ? 'left' : 'eaten'
    } catch {
      return 'eaten'
    }
  },
  write: (view: TargetView): void => {
    try {
      storage.setItem(TARGET_VIEW_KEY, view)
    } catch {
      // See above.
    }
  },
})

export const browserTargetView = () => {
  try {
    return targetViewIn(window.localStorage)
  } catch {
    return targetViewIn(noStorage)
  }
}

const noStorage: KeyValueStorage = { getItem: () => null, setItem: () => {} }

export const browserPendingDeletes = (): PendingDeletes => {
  try {
    // Reading the property itself throws where site data is blocked.
    return pendingDeletesIn(window.localStorage)
  } catch {
    return pendingDeletesIn(noStorage)
  }
}

// Without this, the browser may clear IndexedDB under storage pressure, losing unsent
// changes. The browser can refuse; the app works either way.
export const requestPersistentStorage = async (): Promise<void> => {
  try {
    await navigator.storage?.persist?.()
  } catch {
    // Refused or unsupported.
  }
}
