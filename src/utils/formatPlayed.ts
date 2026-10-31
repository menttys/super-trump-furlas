const DAY = 24 * 60 * 60 * 1000
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

// "Today", "Yesterday", a weekday within the last week, then "Last week" and a count of weeks
export function formatPlayed(timestamp: number, now = Date.now()): string {
  const days = Math.round((startOfDay(new Date(now)) - startOfDay(new Date(timestamp))) / DAY)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return WEEKDAYS[new Date(timestamp).getDay()]
  const weeks = Math.floor(days / 7)
  if (weeks === 1) return 'Last week'
  return weeks < 5 ? `${weeks} weeks ago` : new Date(timestamp).toLocaleDateString()
}
