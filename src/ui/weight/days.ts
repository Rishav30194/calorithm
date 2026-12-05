// Formats YYYY-MM-DD days as short local dates, such as "Sat 21 Nov", with one Intl formatter
// for many days. Built from the parts so the device's time zone never moves a day.
export const dayFormatter = (locale: string): ((date: string) => string) => {
  const format = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  return (date) => {
    const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
    return format.format(new Date(year, month - 1, day))
  }
}

export const formatDay = (date: string, locale: string): string => dayFormatter(locale)(date)
