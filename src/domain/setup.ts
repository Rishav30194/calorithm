// Whether the first-run setup is needed (phase 37). It's done once a check-in exists, with no
// flag stored (decision 0091). An empty check-ins table means nothing until this device has
// pulled check-ins once, as for the Plan tab's badge (decision 0083).
export type SetupStatus =
  | { kind: 'waiting' }
  | { kind: 'done' }
  // Skipped on this device: the setup no longer opens by itself, but Settings still offers it.
  | { kind: 'needed'; skipped: boolean }

export const setupStatus = ({
  pulled,
  hasCheckin,
  skipped,
}: {
  pulled: boolean
  hasCheckin: boolean
  skipped: boolean
}): SetupStatus => {
  if (hasCheckin) return { kind: 'done' }
  if (!pulled) return { kind: 'waiting' }
  return { kind: 'needed', skipped }
}

// Whether the app opens the setup by itself at start.
export const opensSetup = (status: SetupStatus): boolean => {
  switch (status.kind) {
    case 'needed':
      return !status.skipped
    case 'waiting':
    case 'done':
      return false
  }
}
