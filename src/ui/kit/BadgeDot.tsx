// A dot at the top right of an icon that says something waits there, such as a due check-in
// on the Plan tab (decision 0083). It's drawn for sight only: the owner adds the same news to
// its control's name. It sits inside a `relative` box, and its ring takes the bar's color, or
// the selected tab's pill when inside an `aria-current="page"` group.
export const BadgeDot = () => (
  <span
    aria-hidden="true"
    data-badge="due"
    className="absolute top-0.5 right-2.5 size-2.5 rounded-full bg-accent ring-2 ring-bg group-aria-[current=page]:ring-surface"
  />
)
