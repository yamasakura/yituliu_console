// 按服务端日历计算，避免浏览器时区改变已上报的日期及星期。
const HOUR = 3600000
const DAY = HOUR * 24
const stamp = text => Date.parse(text.replace(' ', 'T') + 'Z')
const format = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')

export function quickRange(value, now) {
  const today = Math.floor(stamp(now) / DAY) * DAY
  const month = new Date(today)
  month.setUTCDate(1)
  if (value === 'yesterday') return [format(today - DAY), format(today)]
  if (value === 'month') return [format(+month), now]
  if (value === 'lastMonth') {
    const end = format(+month)
    return [format(month.setUTCMonth(month.getUTCMonth() - 1)), end]
  }
  return [format(today - (value - 1) * DAY), now]
}

export function validRange(range) {
  if (!range?.[0] || !range[1]) return false
  const duration = stamp(range[1]) - stamp(range[0])
  return duration > 0 && duration <= 35 * DAY
}

// 日期选择器的首尾日期均包含，接口结束时间不包含。
export function calendarRange(dates, now) {
  if (!dates?.[0] || !dates[1]) return null
  return [dates[0] + ' 00:00:00', dates[1] === now.slice(0, 10)
    ? now : format(stamp(dates[1] + ' 00:00:00') + DAY)]
}

export function selectedDates([start, end]) {
  return [start.slice(0, 10), format(stamp(end) - 1).slice(0, 10)]
}

export function previousRange([start, end]) {
  const span = Math.ceil(stamp(end) / DAY) - Math.floor(stamp(start) / DAY)
  return [format(stamp(start) - span * DAY), start]
}

export function seriesFor(report, [start, end]) {
  const missing = new Set(report.missingDays || [])
  const days = new Map(report.days.map(d => [d.day, d]))
  const hours = new Map(report.hours.map(h => [h.day + '-' + h.hour, h]))
  const daily = [], hourly = []
  const heat = Array.from({length: 7}, () => Array.from({length: 24}, () => ({count: 0, sum: 0})))
  const first = stamp(start), last = stamp(end)
  for (let t = Math.floor(first / DAY) * DAY; t < last; t += DAY) {
    const day = format(t).slice(0, 10)
    daily.push(missing.has(day) ? {day, pv: null, ips: null} : days.get(day) ?? {day, pv: 0, ips: 0})
  }
  const cutoff = report.asOf ? Math.min(last, stamp(report.asOf)) : last
  for (let t = Math.floor(first / HOUR) * HOUR; t < cutoff; t += HOUR) {
    const label = format(t), hour = new Date(t).getUTCHours()
    if (missing.has(label.slice(0, 10))) {
      hourly.push({label: label.slice(5, 16), pv: null, ips: null})
      continue
    }
    const row = hours.get(label.slice(0, 10) + '-' + hour)
    const pv = row?.pv ?? 0
    hourly.push({label: label.slice(5, 16), pv, ips: row ? row.ips ?? null : 0})
    // 热力图只平均完整小时，保留无访问的小时与未覆盖时段的区别。
    if (t < first || t + HOUR > cutoff) continue
    const cell = heat[(new Date(t).getUTCDay() + 6) % 7][hour]
    cell.sum += pv
    cell.count++
  }
  // 按查询覆盖的自然日判断，不能用有访问记录的天数判断。
  const singleDayIps = daily.length === 1 ? daily[0].ips : null
  // 仅对有去重结果的日期求日均值，保留零访问日和今天的整点快照。
  const counts = daily.map(row => row.ips).filter(value => value != null)
  const averageIps = counts.length ? counts.reduce((sum, n) => sum + n, 0) / counts.length : null
  const peakIps = counts.length ? Math.max(...counts) : null
  return {daily, hourly, singleDayIps, averageIps, peakIps, ipDays: counts.length, heat: heat.map(row => row.map(c => c.count ? c.sum / c.count : null))}
}

export function growth(current, previous) {
  if (current == null || previous == null) return '—'
  if (!previous) return current ? '新增' : '—'
  const percent = (current - previous) * 100 / previous
  return (percent > 0 ? '+' : '') + percent.toFixed(1) + '%'
}

// 用逗号分隔 ID，避免数组被序列化为 domainIds[]。未知域名的 0 也要保留。
export function domainParams(ids) {
  return ids.length ? {domainIds: [...new Set(ids)].sort((a, b) => a - b).join(',')} : {}
}
