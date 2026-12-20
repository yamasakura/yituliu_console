<script setup>
import {computed, onBeforeUnmount, onMounted, ref} from 'vue'
import {NAlert, NButton, NCard, NDatePicker, NEmpty, NRadioButton, NRadioGroup, NSelect, NSpin, NTabPane, NTabs} from 'naive-ui'
import api from '/src/api/arknights/accessLog.js'
import {dateFormat} from '/src/utils/dateUtil.js'
import AccessTrend from './AccessTrend.vue'
import {calendarRange, domainParams, growth, previousRange, quickRange, selectedDates, seriesFor, validRange} from './accessMetrics.js'

const quick = [[1, '今天'], ['yesterday', '昨天'], ['month', '本月'], ['lastMonth', '上月'],
  [3, '近 3 天'], [7, '近 7 天'], [14, '近 14 天'], [30, '近 30 天']]
const sections = {overview: '流量趋势', pages: '页面与模块', dimension: '终端与地域'}
const dimensions = {devices: '设备类型', systems: '操作系统', browsers: '浏览器', regions: '地域'}
const ranks = {top: '访问量', rising: '增长量', falling: '下降量'}
const fmt = 'yyyy-MM-dd HH:mm:ss'
const num = n => n == null ? '—' : n.toLocaleString('zh-CN')
const pct = (value, base) => base && value != null ? (value * 100 / base).toFixed(1) + '%' : '—'
const domainIds = ref([])
const options = ref([])
const siteLabel = computed(() => domainIds.value.length
  ? domainIds.value.map(id => options.value.find(o => o.value === id)?.label ?? String(id)).join('、')
  : '全部域名')
const sitesFailed = ref(false)
let siteController
const live = ref(null)
const liveFailed = ref(false)
const tab = ref('overview')
const rank = ref('top')
const preset = ref(7)
const draft = ref(null)
const applied = ref(null)
const data = ref({})
const errors = ref({})
const busy = ref({})
const invalid = ref('')
const trend = computed(() => data.value.overview && seriesFor(data.value.overview, applied.value))
const covered = computed(() => trend.value?.daily.filter(day => day.pv != null).length)
const pv = computed(() => covered.value ? trend.value.daily.reduce((sum, item) => sum + (item.pv ?? 0), 0) : null)
const singleDayIps = computed(() => trend.value?.singleDayIps)
const activeReport = computed(() => data.value[tab.value])
const missing = computed(() => activeReport.value?.missingDays ?? [])
const today = computed(() => live.value?.serverTime?.slice(0, 10) || dateFormat(new Date(), 'yyyy-MM-dd'))
const noCoverage = computed(() => trend.value && missing.value.length === trend.value.daily.length)
const missingHistory = computed(() => missing.value.filter(day => day !== today.value))
const compare = computed(() => data.value.pages?.comparisonAvailable)
const currentRank = computed(() => compare.value ? rank.value : 'top')
const rows = computed(() => data.value.pages?.[currentRank.value] || [])
const pagePv = computed(() => data.value.pages?.modules.reduce((sum, item) => sum + item.pv, 0) ?? 0)
const showPageIps = computed(() => trend.value?.daily.length === 1 && data.value.pages?.top.some(row => row.ips != null))
const previous = computed(() => applied.value ? selectedDates(previousRange(applied.value)).join(' 至 ') : '')
const topPv = computed(() => rows.value.reduce((sum, row) => sum + row.pv, 0))
const distributions = computed(() => {
  if (!data.value.dimension) return []
  return Object.entries(dimensions).map(([key, name]) => {
    const buckets = [...data.value.dimension[key]]
    const rest = data.value.dimension.totalPv - buckets.reduce((sum, row) => sum + row.pv, 0)
    if (rest > 0) buckets.push({name: '其余', pv: rest})
    return {name, buckets}
  })
})
let controller, liveController, timer
async function load(key) {
  if (!applied.value || data.value[key] || busy.value[key]) return
  const {signal} = controller
  const [start, end] = applied.value
  busy.value[key] = true
  errors.value[key] = false
  try {
    const result = await api[key]({start, end, ...domainParams(domainIds.value)}, signal)
    if (!signal.aborted) data.value[key] = result.data
  } catch {
    if (!signal.aborted) errors.value[key] = true
  } finally {
    if (!signal.aborted) busy.value[key] = false
  }
}
function selectTab(key) {
  tab.value = key
  load(key)
}
function apply(value) {
  const now = live.value?.serverTime?.replace('T', ' ').slice(0, 19) || dateFormat(new Date(), fmt)
  const range = value == null ? calendarRange(draft.value, now) : quickRange(value, now)
  if (!validRange(range) || range[1] > now) {
    invalid.value = '请选择截至今天的有效日期，最多查询 35 天。'
    return
  }
  invalid.value = ''
  preset.value = value
  applied.value = range
  draft.value = selectedDates(range)
  reloadReports()
}
function reloadReports() {
  controller?.abort()
  controller = new AbortController()
  busy.value = {}
  data.value = {}
  errors.value = {}
  load('overview')
  if (tab.value !== 'overview') load(tab.value)
}
async function loadSites() {
  siteController?.abort()
  siteController = new AbortController()
  const {signal} = siteController
  try {
    const result = await api.sites(signal)
    if (!signal.aborted) {
      options.value = result.data
      sitesFailed.value = false
    }
  } catch {
    if (!signal.aborted) sitesFailed.value = true
  }
}
function changeSite(value) {
  domainIds.value = value ?? []
  live.value = null
  liveFailed.value = false
  invalid.value = ''
  // 在相同时间窗口下比较各站点，不采用尚未查询的日期输入。
  if (applied.value) {
    draft.value = selectedDates(applied.value)
    reloadReports()
    refreshLive()
  } else {
    refresh()
  }
}
async function refreshLive() {
  liveController?.abort()
  liveController = new AbortController()
  const {signal} = liveController
  try {
    const result = await api.realtime(domainParams(domainIds.value), signal)
    if (!signal.aborted) {
      live.value = result.data
      liveFailed.value = false
    }
  } catch {
    if (!signal.aborted) liveFailed.value = true
  }
  return !signal.aborted
}
async function refresh() {
  loadSites()
  if (!await refreshLive()) return
  if (preset.value == null && applied.value) draft.value = selectedDates(applied.value)
  apply(preset.value)
}
async function poll() {
  if (document.hidden) return
  loadSites()
  const before = live.value?.asOf
  const yesterday = live.value?.yesterdayPv
  const day = today.value
  if (!await refreshLive() || liveFailed.value || !applied.value) return
  const published = yesterday == null && live.value?.yesterdayPv != null
  if (before === live.value?.asOf && day === today.value && !published) return
  if (preset.value != null) {
    if (day !== today.value || published || !['yesterday', 'lastMonth'].includes(preset.value)) apply(preset.value)
    return
  }
  const dates = selectedDates(applied.value)
  if (dates[1] === day || (published && data.value.overview?.missingDays?.length)) {
    // 自定义区间只更新已查询的日期，保留用户正在编辑的输入。
    const now = live.value.serverTime.replace('T', ' ').slice(0, 19)
    applied.value = calendarRange(dates, now)
    reloadReports()
  }
}
onMounted(() => {
  refresh()
  timer = setInterval(poll, 60000)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  siteController?.abort()
  controller?.abort()
  liveController?.abort()
})
</script>

<template>
  <main class="analytics">
    <header class="row">
      <div class="row">
        <h1>访问统计</h1>
        <n-select :value="domainIds" :options="options" multiple clearable filterable
                  :max-tag-count="3" class="site-picker" placeholder="全部域名（可多选）" @update:value="changeSite"/>
      </div>
      <div class="row">
        <small v-if="live?.asOf">今日统计截至 {{ live.asOf.replace('T', ' ').slice(0, 19) }}</small>
        <small v-else-if="live">今日暂无缓存，已跳过今天</small>
        <n-button size="small" @click="refresh">刷新</n-button>
      </div>
    </header>
    <n-alert v-if="sitesFailed" type="warning">
      域名列表更新失败，保留当前选择。<n-button text @click="loadSites">重试</n-button>
    </n-alert>
    <small>清空选择查看全站去重后的独立 IP。选择部分域名时，无法去重的时段显示为缺失。</small>
    <small v-if="domainIds.includes(0)">未知域名包含来源不一致或无法识别的访问。</small>
    <n-alert v-if="liveFailed" type="warning">概览更新失败，请稍后刷新。</n-alert>
    <section class="grid live">
      <article>
        <span>今日浏览量 · PV</span>
        <strong>{{ num(live?.todayPv) }}</strong>
        <small v-if="live">较昨日同期 {{ growth(live.todayPv, live.yesterdaySameTime) }}</small>
      </article>
      <article>
        <span>昨日浏览量 · PV</span>
        <strong>{{ num(live?.yesterdayPv) }}</strong>
        <small v-if="live">今日较上周同期 {{ growth(live.todayPv, live.lastWeekSameTime) }}</small>
      </article>
      <article>
        <span>今日独立 IP</span>
        <strong>{{ num(live?.todayIps) }}</strong>
        <small>同一 IP 当日只计一次</small>
      </article>
      <article>
        <span><i></i>快照前 5 分钟活跃 IP</span>
        <strong>{{ num(live?.activeIps) }}</strong>
        <small>每小时整点更新</small>
      </article>
    </section>

    <div v-if="live?.history" class="history">
      <small>仅统计已汇总的历史日期</small>
      <span>累计浏览量 <b>{{ num(live.history.pv) }}</b></span>
      <span>单日峰值 <b>{{ num(live.history.peak) }}</b></span>
    </div>
    <n-card>
      <div class="row filters">
        <n-button v-for="[value, label] in quick" :key="value" size="small"
                  :type="preset === value ? 'primary' : 'default'" @click="apply(value)">{{ label }}</n-button>
      </div>
      <div class="row filters">
        <n-date-picker v-model:formatted-value="draft" type="daterange" size="small"
                       value-format="yyyy-MM-dd" format="yyyy-MM-dd" :clearable="false" @update:formatted-value="preset = null"/>
        <n-button type="primary" size="small" @click="apply(null)">查询</n-button>
        <small>含首尾日期，最长 35 天</small>
      </div>
      <n-alert v-if="invalid" type="warning">{{ invalid }}</n-alert>
      <p v-if="applied">当前区间 {{ selectedDates(applied).join(' 至 ') }} · {{ siteLabel }}</p>
      <p v-if="activeReport?.asOf?.startsWith(today) && !missing.includes(today) && selectedDates(applied)[1] === today">
        {{ sections[tab] }}统计截至 {{ activeReport.asOf.replace('T', ' ').slice(0, 19) }}
      </p>
      <n-alert v-if="missing.length" type="warning">
        <div v-if="missingHistory.length">以下日期尚未汇总，已跳过 {{ missingHistory.join('、') }}</div>
        <div v-if="missing.includes(today)">{{ sections[tab] }}暂无今日缓存，已跳过今天。<span v-if="tab !== 'overview' && data.overview && !data.overview.missingDays.includes(today)">上方区间概览包含今天。</span></div>
      </n-alert>
      <n-alert v-if="errors.overview" type="error">
        区间概览加载失败。<n-button text @click="load('overview')">重试</n-button>
      </n-alert>
      <n-spin :show="!!busy.overview">
        <div class="grid stats">
          <div><small>区间浏览量</small><b>{{ trend ? num(pv) : '—' }}</b></div>
          <template v-if="trend?.daily.length === 1">
            <div><small>独立 IP</small><b>{{ num(singleDayIps) }}</b></div>
            <div><small>每 IP 浏览量</small><b>{{ singleDayIps ? (pv / singleDayIps).toFixed(2) : '—' }}</b></div>
          </template>
          <template v-else>
            <div><small>日均独立 IP</small><b>{{ trend?.averageIps == null ? '—' : trend.averageIps.toLocaleString('zh-CN', {maximumFractionDigits: 1}) }}</b></div>
            <div><small>单日独立 IP 峰值</small><b>{{ num(trend?.peakIps) }}</b></div>
          </template>
          <div><small>覆盖天数</small><b>{{ num(covered) }}</b></div>
        </div>
        <p v-if="trend && covered && trend.daily.length > 1">
          独立 IP 按天去重，日均和峰值取自有独立 IP 数据的 {{ trend.ipDays }} 天。<span v-if="trend.daily.some(d => d.day === today && d.ips != null)">今天仅统计到最近一次快照。</span>
        </p>
        <p v-if="trend && trend.ipDays < covered">部分日期缺少独立 IP 数据，已保留浏览量。可清空域名选择或查看单个域名。</p>
      </n-spin>
      <n-tabs :value="tab" @update:value="selectTab" type="line" animated>
        <n-tab-pane v-for="(name, key) in sections" :key="key" :name="key" :tab="name" />
      </n-tabs>
      <n-alert v-if="tab !== 'overview' && errors[tab]" type="error">
        {{ sections[tab] }}加载失败。<n-button text @click="load(tab)">重试</n-button>
      </n-alert>
      <n-spin v-if="busy[tab] && tab !== 'overview'" class="loading"/>
      <access-trend v-if="tab === 'overview' && covered" :series="trend"/>
      <n-empty v-else-if="noCoverage" description="所选日期暂无统计数据"/>

      <template v-if="tab === 'pages' && data.pages && !noCoverage">
        <div class="row">
          <h3>页面排行 · Top 30</h3>
          <n-radio-group v-if="compare" v-model:value="rank" size="small">
            <n-radio-button v-for="(label, key) in ranks" :value="key" :key="key">{{ label }}</n-radio-button>
          </n-radio-group>
        </div>
        <p>按完整 URL 区分域名。<template v-if="compare">上期按完整自然日统计（{{ previous }}），涨跌按浏览量差值排序。</template>
          <template v-else>本期或上期数据不完整，暂不展示涨跌。</template></p>
        <div class="scroll" v-if="rows.length">
          <table>
            <thead><tr><th>页面 URL</th><th>浏览量</th><th v-if="showPageIps">独立 IP</th><th>占比</th>
              <template v-if="compare"><th>上期 PV</th><th>增减</th><th>增长率</th></template></tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.url">
                <td class="url">{{ row.url }}</td><td>{{ num(row.pv) }}</td><td v-if="showPageIps">{{ num(row.ips) }}</td>
                <td>{{ pct(row.pv, pagePv) }}</td>
                <template v-if="compare">
                  <td>{{ num(row.previousPv) }}</td>
                  <td :class="{up:row.pv > row.previousPv, down:row.pv < row.previousPv}">
                    {{ row.pv > row.previousPv ? '+' : '' }}{{ num(row.pv - row.previousPv) }}
                  </td>
                  <td>{{ growth(row.pv, row.previousPv) }}</td>
                </template>
              </tr>
              <tr v-if="currentRank === 'top' && pagePv > topPv"><td>其他页面</td><td>{{ num(pagePv - topPv) }}</td><td v-if="showPageIps">—</td>
                <td>{{ pct(pagePv - topPv, pagePv) }}</td><td v-if="compare" colspan="3"></td></tr>
            </tbody>
          </table>
        </div>
        <n-empty v-else description="暂无符合条件的页面"/>
        <h3>功能模块</h3>
        <p>仅统计当前范围，按页面路径归类。</p>
        <div class="bars">
          <div v-for="item in data.pages.modules" :key="item.name" class="bar">
            <span>{{ item.name }}</span><div><i :style="{width: pct(item.pv, pagePv)}"></i></div>
            <span>{{ num(item.pv) }}</span><small>{{ pct(item.pv, pagePv) }}</small>
          </div>
        </div>
      </template>

      <div v-if="tab === 'dimension' && data.dimension && !noCoverage" class="breakdown">
        <section v-for="group in distributions" :key="group.name">
          <h3>{{ group.name }}</h3>
          <div class="bars">
            <div v-for="item in group.buckets" :key="item.name" class="bar">
              <span :title="item.name">{{ item.name === 'Unknown' ? '未知' : item.name }}</span>
              <div><i :style="{width: pct(item.pv, data.dimension.totalPv)}"></i></div>
              <span>{{ num(item.pv) }}</span><small>{{ pct(item.pv, data.dimension.totalPv) }}</small>
            </div>
            <n-empty v-if="!group.buckets.length" description="暂无访问"/>
          </div>
          <p v-if="group.name === '地域'">按上报地域或代理提供的地域汇总，未提供时计入未知。</p>
        </section>
      </div>

      <p class="note">每次页面上报计为一次浏览。访客按 IP 估算，排除空值和 Unknown，共享或动态 IP 会影响结果。</p>
    </n-card>
  </main>
</template>

<style scoped>
.analytics { background: #f5f7fa; color: #1a2639; padding: 22px; font-variant-numeric: tabular-nums; }
.history { display: flex; align-items: baseline; gap: 8px 18px; flex-wrap: wrap; margin: 0 0 16px; color: #47566c; font-size: 13px; }
.history b { display: inline; font-size: inherit; }
.row { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
h1, h3 { margin: 0; font-weight: 600; }
h1 { font-size: 21px; }
.site-picker { width: min(460px, 78vw); }
h3 { font-size: 15px; margin: 16px 0 10px; }
small, p { color: #637086; font-size: 12px; line-height: 1.7; }
.grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin: 16px 0; }
article { background: white; border-radius: 7px; border: 1px solid #e1e6ef; padding: 16px 20px; }
article span { font-size: 13px; color: #46566e; }
article i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #009b87; margin-right: 7px; }
strong, b { display: block; font-weight: 600; line-height: 1.5; }
strong { font-size: clamp(20px, 2.3vw, 30px); margin: 4px 0; }
b { font-size: 21px; }
.filters { justify-content: flex-start; margin-bottom: 12px; gap: 7px; }
.stats { padding: 14px 18px; background: #f5f8fe; border-radius: 6px; }
.bar i { background: #2468da; height: 100%; display: block; }
.breakdown { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 44px; }
.bars { max-height: 355px; overflow-y: auto; }
.bar { display: grid; grid-template-columns: 105px 1fr 85px 56px; align-items: center; gap: 8px; padding: 8px 0; text-align: right; font-size: 13px; }
.bar span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.bar div { height: 8px; border-radius: 3px; overflow: hidden; background: #edf1f8; }
.scroll { overflow: auto; max-height: 465px; }
table { width: 100%; border-collapse: collapse; white-space: nowrap; text-align: right; font-size: 13px; }
td, th { padding: 12px; border-bottom: 1px solid #edf0f6; }
th { background: #f5f7fb; position: sticky; top: 0; color: #47566c; }
td:first-child, th:first-child { text-align: left; }
.url { white-space: normal; min-width: 225px; word-break: break-all; }
.up { color: #008268; }
.down { color: #c03941; }
.note { border-top: 1px solid #edf0f6; padding-top: 14px; margin: 20px 0 0; }
.loading { margin: 24px auto; display: block; width: fit-content; }
@media (max-width: 1050px) {
  .live { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .breakdown { grid-template-columns: 1fr; }
}
@media (max-width: 720px) {
  .analytics { padding: 10px; }
  .analytics :deep(.n-card__content) { padding: 14px; }
  .grid { gap: 8px; }
  .stats { grid-template-columns: 1fr 1fr; }
  article { padding: 12px; }
  .bar { grid-template-columns: 80px 1fr 70px 48px; }
  .filters :deep(.n-date-picker) { width: 100%; min-width: 0; }
}
</style>
