// Where a guided flow is: a dot per step, the current one filled, and "Step 2 of 5" for screen
// readers in place of the dots, which are hidden from them.
export const StepDots = ({
  count,
  current,
  label,
}: {
  count: number
  // Counted from 0.
  current: number
  label: string
}) => (
  <p className="flex items-center gap-2">
    <span className="sr-only">{label}</span>
    {Array.from({ length: count }, (_, at) => (
      <span
        // The dots never reorder, so the position is their identity.
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        key={at}
        aria-hidden="true"
        data-step-dot={at === current ? 'current' : 'other'}
        className={`size-2 rounded-full ${at === current ? 'bg-text' : 'bg-track'}`}
      />
    ))}
  </p>
)
