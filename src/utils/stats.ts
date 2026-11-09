// Custom card stats and the pure rules around them. Overall is implicit: every card has it, it is
// never stored as a StatDef, and higher always wins.

export const OVERALL_ID = 'overall'
export const MAX_STATS = 4
export const MAX_STAT_NAME = 16

export type StatDef = { id: string; name: string; lowerWins: boolean }

// What a round can be played on: the custom stats plus Overall
export type PlayableStat = StatDef & { abbr: string }

export const OVERALL_STAT: StatDef = { id: OVERALL_ID, name: 'Overall', lowerWins: false }

export function statAbbr(name: string) {
  return name.trim().slice(0, 3).toUpperCase()
}

// Returns an error message, or null when the name can be added next to `existing`
export function validateStatName(name: string, existing: StatDef[]): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the stat a name'
  if (trimmed.length > MAX_STAT_NAME) return `Use ${MAX_STAT_NAME} characters or fewer`
  const lower = trimmed.toLowerCase()
  if (lower === OVERALL_ID || existing.some(({ name: other }) => other.toLowerCase() === lower)) {
    return 'That stat is already there'
  }
  return null
}

// Ids are slugs of the name, so two devices reading the same config agree on them
export function statId(name: string, existing: StatDef[]) {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'stat'
  let id = base
  for (let n = 2; existing.some((stat) => stat.id === id); n++) id = `${base}-${n}`
  return id
}

// Vault records come from another device, so a bad config yields no stats instead of a crash
export function parseStats(value: unknown): StatDef[] {
  if (!Array.isArray(value)) return []
  const stats: StatDef[] = []
  for (const item of value) {
    if (
      item &&
      typeof item.id === 'string' &&
      typeof item.name === 'string' &&
      item.id !== OVERALL_ID &&
      !stats.some(({ id }) => id === item.id)
    ) {
      stats.push({ id: item.id, name: item.name, lowerWins: item.lowerWins === true })
    }
  }
  return stats.slice(0, MAX_STATS)
}

// Every stat a round can be played on, in chip order
export function playableStats(stats: StatDef[]): PlayableStat[] {
  return [...stats, OVERALL_STAT].map((stat) => ({ ...stat, abbr: statAbbr(stat.name) }))
}

// 1 when `a` wins, -1 when `b` wins, 0 on a tie (no point)
export function compare(a: number, b: number, lowerWins: boolean): 1 | -1 | 0 {
  if (a === b) return 0
  return a < b === lowerWins ? 1 : -1
}

// The host leads rounds 1, 3 and 5, the opponent leads rounds 2 and 4
export function leaderFor(round: number): 'host' | 'guest' {
  return round % 2 === 1 ? 'host' : 'guest'
}
