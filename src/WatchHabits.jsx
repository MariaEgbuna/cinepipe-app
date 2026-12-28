export const DEVICES = [
  { id: 'Phone' },
  { id: 'Laptop' },
  { id: 'Both' },
]

export const WATCH_TYPES = [
  { id: 'Binge' },
  { id: 'Casual' },
  { id: 'Daily' },
  { id: 'Batch' },
  { id: 'Live' },
  { id: 'Background' },
]

// How many watches have each value, with whole percentages that add up to 100
export function shares(watches, field, options) {
  const counted = options.map((o) => ({
    ...o,
    count: watches.filter((w) => w[field] === o.id).length,
  }))
  const total = counted.reduce((sum, o) => sum + o.count, 0)
  if (total === 0) return []

  const exact = counted.map((o) => (o.count / total) * 100)
  const percents = exact.map(Math.floor)
  // hand the points lost to rounding down to the largest remainders
  const spare = 100 - percents.reduce((sum, p) => sum + p, 0)
  exact
    .map((value, i) => [value - percents[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, spare)
    .forEach(([, i]) => (percents[i] += 1))

  return counted.map((o, i) => ({ ...o, percent: percents[i] }))
}
