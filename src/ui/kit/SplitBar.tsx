import { type Macro, macros } from '@/domain/nutrition'

// Static class names, so Tailwind finds each one in the source.
const fillClass: Record<Macro, string> = {
  protein: 'bg-protein',
  carbs: 'bg-carbs',
  fat: 'bg-fat',
}

// One bar split into each macro's share, in the order protein, carbs, fat, with a 2-pixel gap
// in the card's color between segments and no track (decision 0068). It's sized from the
// whole percentages the legend shows, so a macro shown as 0% draws nothing and no gap
// doubles. It repeats the legend, so it's hidden from screen readers.
export const SplitBar = ({ percents }: { percents: Record<Macro, number> }) => (
  <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
    {macros
      .filter((macro) => percents[macro] > 0)
      .map((macro) => (
        <div
          key={macro}
          data-segment={macro}
          className={`h-full basis-0 ${fillClass[macro]}`}
          style={{ flexGrow: percents[macro] }}
        />
      ))}
  </div>
)

// A macro's color as a small square beside its name in a legend; the name carries the meaning.
export const MacroSwatch = ({ macro }: { macro: Macro }) => (
  <span
    aria-hidden="true"
    className={`inline-block size-2.5 shrink-0 rounded-sm ${fillClass[macro]}`}
  />
)
