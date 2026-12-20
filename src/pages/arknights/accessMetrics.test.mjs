import test from 'node:test'
import assert from 'node:assert/strict'
import {calendarRange, selectedDates, domainParams, growth, previousRange, quickRange, seriesFor, validRange} from './accessMetrics.js'

test('presets and same-time comparisons across month and year boundaries', () => {
  const now = '2026-01-01 14:13:20'
  assert.deepEqual(quickRange(7, now), ['2025-12-26 00:00:00', now])
  assert.deepEqual(quickRange('lastMonth', now), ['2025-12-01 00:00:00', '2026-01-01 00:00:00'])
  assert.deepEqual(previousRange(quickRange(1, now)), ['2025-12-31 00:00:00', '2026-01-01 00:00:00'])
  assert.deepEqual(previousRange(quickRange('yesterday', now)), ['2025-12-30 00:00:00', '2025-12-31 00:00:00'])
  assert.equal(validRange(quickRange(35, now)), true)
  assert.equal(validRange(quickRange(36, now)), false)
})

test('heatmap averages include zeroes, exclude partial hours and preserve missing cells', () => {
  const series = seriesFor({days: [], hours: [{day:'2026-01-05', hour:1, pv:8}]},
    ['2026-01-05 00:30:00', '2026-01-12 02:15:00'])
  assert.equal(series.daily.length, 8)
  assert.equal(series.hourly.length, 171)
  assert.equal(series.heat[0][1], 4)
  assert.equal(series.heat[0][0], 0)
  const empty = seriesFor({days:[], hours:[]}, ['2026-01-05 00:30:00','2026-01-05 00:59:00'])
  assert.equal(empty.heat[0][0], null)
})

test('missing comparisons and zero baselines are distinct', () => {
  assert.equal(growth(null, 10), '—')
  assert.equal(growth(10, null), '—')
  assert.equal(growth(0, 0), '—')
  assert.equal(growth(10, 0), '新增')
  assert.equal(growth(0, 10), '-100.0%')
})

test('domain selection is canonical and keeps unknown distinct from all', () => {
  assert.deepEqual(domainParams([]), {})
  assert.deepEqual(domainParams([0]), {domainIds: '0'})
  assert.deepEqual(domainParams([9]), {domainIds: '9'})
  assert.deepEqual(domainParams([10, 3, 0, 3]), {domainIds: '0,3,10'})
})

test('only expose visitor totals within one calendar day, including zero traffic', () => {
  const report = {days: [{day: '2026-01-05', pv: 8, ips: 3}], hours: []}
  const start = '2026-01-05 15:00:00'
  assert.equal(seriesFor(report, [start, '2026-01-06 00:00:00']).singleDayIps, 3)
  assert.equal(seriesFor(report, [start, '2026-01-06 00:00:01']).singleDayIps, null)
  assert.equal(seriesFor(report, ['2026-01-06 00:00:00', '2026-01-06 16:00:00']).singleDayIps, 0)
})

test('daily IP averages and peaks count zero days but exclude missing counts and unpublished dates', () => {
  const series = seriesFor({
    days: [{day:'2026-01-01', pv:8, ips:3}, {day:'2026-01-02', pv:7, ips:2}, {day:'2026-01-03', pv:5, ips:null}],
    missingDays: ['2026-01-05'],
    hours: [{day:'2026-01-01', hour:0, pv:5, ips:2}, {day:'2026-01-01', hour:1, pv:3, ips:null}]
  }, ['2026-01-01 00:00:00', '2026-01-06 00:00:00'])
  assert.equal(series.singleDayIps, null)
  assert.equal(series.ipDays, 3)
  assert.equal(series.averageIps, 5 / 3)
  assert.equal(series.peakIps, 3)
  assert.deepEqual(series.hourly.slice(0, 3).map(row => row.ips), [2, null, 0])
  assert.equal(series.hourly.at(-1).ips, null)
})

test('inclusive calendar dates map to half-open report windows and complete previous days', () => {
  const now = '2026-12-20 15:17:00'
  const dates = ['2026-12-14','2026-12-20']
  const span = calendarRange(dates, now)
  assert.deepEqual(span, quickRange(7, now))
  assert.deepEqual(selectedDates(span), dates)
  assert.deepEqual(previousRange(span), ['2026-12-07 00:00:00', '2026-12-14 00:00:00'])
  assert.deepEqual(calendarRange(['2026-12-19','2026-12-19'], now), quickRange('yesterday', now))
})

test('missing days are gaps, missing IP is unknown, and hours stop at the snapshot', () => {
  const report = {days: [{day:'2026-12-19', pv:5, ips:null}], hours: [], missingDays:['2026-12-20'],
    asOf: '2026-12-20T00:00:00'}
  const series = seriesFor(report, ['2026-12-19 00:00:00','2026-12-20 17:35:00'])
  assert.equal(series.daily[1].pv, null)
  assert.equal(series.hourly.length, 24)
  assert.equal(series.daily[0].ips, null)
  assert.equal(seriesFor(report, ['2026-12-20 00:00:00','2026-12-20 17:35:00']).singleDayIps, null)
})
