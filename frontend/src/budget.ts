export function rupees(raw: string) {
  if (raw === '') return null
  if (!/^\d+$/.test(raw) || Number(raw) > 2147483647) throw new Error('Enter whole rupees')
  return Number(raw)
}

export function estimate(spend: number | null, fare: number | null, limit: number | null) {
  const total = spend === null || fare === null ? null : spend + fare
  const over = limit !== null && (total ?? ((spend ?? 0) + (fare ?? 0))) > limit
  return { total, status: over ? 'over' : total === null ? 'unknown' : limit === null ? 'priced' : 'fits' }
}
