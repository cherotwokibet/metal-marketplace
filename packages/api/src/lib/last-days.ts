const DAY = 86_400_000
/** Kenya keeps one time all year, three hours ahead of UTC. */
const dayOf = (at: Date | string | number) => new Date(+new Date(at) + 3 * 3_600_000).toISOString().slice(0, 10)

/** One total for each of the last `count` days in Kenya, oldest first, with a zero for quiet days. */
export function lastDays<T>(rows: T[], when: (row: T) => Date | string | null, amount: (row: T) => number, count = 30, now = Date.now()) {
  const totals = new Map(Array.from({ length: count }, (_, i) => [dayOf(now - (count - 1 - i) * DAY), 0]))
  for (const r of rows) {
    const at = when(r)
    const day = at ? dayOf(at) : ""
    if (totals.has(day)) totals.set(day, totals.get(day)! + amount(r))
  }
  return [...totals].map(([day, value]) => ({ day, value }))
}
