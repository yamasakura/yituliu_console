<script setup>
import accessLogAPI from '/src/api/arknights/accessLog.js'
import {onBeforeUnmount, onMounted, ref, h} from "vue";
import * as echarts from "echarts";
import {dateFormat} from "/src/utils/dateUtil.js";
// naive-ui 组件
import {NButton, NCard, NDataTable, NIcon, NInput, NRadioButton, NRadioGroup} from 'naive-ui'
// naive-ui 配套图标
import {CalendarClearOutline, EyeOutline, SearchOutline} from '@vicons/ionicons5'

/** URL排名表列配置（n-data-table 配置式 columns） */
const rankColumns = [
  {
    title: '#',
    key: 'index',
    width: 60,
    align: 'center',
    render(row, index) {
      return h('span', {class: ['rank-index', index < 3 ? 'rank-top3' : '']}, index + 1)
    }
  },
  {
    title: 'URL',
    key: 'url',
    minWidth: 260,
    render(row) {
      return h('span', {class: 'rank-url'}, row.url)
    }
  },
  {
    title: '访问次数',
    key: 'totalCount',
    width: 120,
    render(row) {
      return h('span', {class: 'rank-count'}, row.totalCount.toLocaleString())
    }
  },
  {
    title: '访问占比',
    key: 'percentage',
    width: 180,
    render(row) {
      const pct = (row.percentage * 100).toFixed(2)
      return h('div', {class: 'rank-percentage'}, [
        h('span', {class: 'percentage-text'}, pct + '%'),
        h('span', {class: 'percentage-bar'}, [
          h('span', {class: 'percentage-fill', style: {width: pct + '%'}})
        ])
      ])
    }
  }
]

/** 折线图实例 */
let lineChart = void 0

/** 组件是否已卸载（防止异步回调在页面离开后操作已销毁的图表/DOM） */
let isUnmounted = false

/** 访问总结数据 */
const summaryData = ref({
  totalVisits: 0,
  dayCount: 0
})

/** URL排名列表 */
const urlRankList = ref([])

/** 搜索表单 */
const searchForm = ref({
  start: '',
  end: ''
})

/** 时间粒度：'day' 按天 | 'hour' 按小时 */
const granularity = ref('day')

/** 快速选择列表（按天/按小时共用同一套按钮） */
const quickDays = [
  {label: '今天', value: 'today'},
  {label: '昨天', value: 'yesterday'},
  {label: '本月', value: 'month'},
  {label: '上月', value: 'lastMonth'},
  {label: '最近3天', value: 3},
  {label: '最近7天', value: 7},
  {label: '最近14天', value: 14},
  {label: '最近30天', value: 30},
]

/** 当前活跃的快速选择 */
const activeQuickDay = ref(7)

/** 各粒度最大天数 */
const maxDaysMap = { day: 30, hour: 30 }

/**
 * 获取默认日期范围（最近 N 天）
 */
function getDefaultDateRange(days) {
  const end = new Date()
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000)
  return {
    start: dateFormat(start, 'yyyy-MM-dd HH:mm:ss'),
    end: dateFormat(end, 'yyyy-MM-dd HH:mm:ss')
  }
}

/**
 * 根据快速选择值计算日期范围
 * 数字表示最近 N 天；字符串表示指定区间（today/yesterday/month/lastMonth）
 */
function getRangeByQuickValue(val) {
  // 数字：最近 N 天
  if (typeof val === 'number') {
    return getDefaultDateRange(val)
  }
  const now = new Date()
  const format = (d) => dateFormat(d, 'yyyy-MM-dd HH:mm:ss')
  switch (val) {
    case 'today':
      // 今天：从今天00:00到当前时刻
      return {
        start: format(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)),
        end: format(now)
      }
    case 'yesterday':
      // 昨天：从昨天00:00到昨天23:59:59
      return {
        start: format(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0)),
        end: format(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59))
      }
    case 'month':
      // 本月：从本月1号00:00到当前时刻
      return {
        start: format(new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0)),
        end: format(now)
      }
    case 'lastMonth':
      // 上月：从上月1号00:00到上月最后一天23:59:59
      return {
        start: format(new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0)),
        end: format(new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59))
      }
    default:
      return getDefaultDateRange(7)
  }
}

/**
 * 格式化小时标签为图表可读格式（MM-dd HH:00）
 */
function formatHourLabel(period) {
  return period.slice(5, 16)
}

/**
 * 切换时间粒度
 */
function onGranularityChange(val) {
  const maxDays = maxDaysMap[val]
  // 数字预设超出新粒度最大天数时自动调整（字符串预设两个粒度都支持，直接保留）
  if (typeof activeQuickDay.value === 'number' && activeQuickDay.value > maxDays) {
    activeQuickDay.value = maxDays
  }
  const range = getRangeByQuickValue(activeQuickDay.value)
  searchForm.value.start = range.start
  searchForm.value.end = range.end
  fetchData()
}

/**
 * 快速选择日期范围
 */
function selectQuickDay(val) {
  activeQuickDay.value = val
  const range = getRangeByQuickValue(val)
  searchForm.value.start = range.start
  searchForm.value.end = range.end
  fetchData()
}

/** 已缓存的折线图原始数据，粒度切换时无需重新请求 */
let cachedTrendData = { day: [], hour: [] }

/**
 * 获取所有数据
 */
function fetchData() {
  const params = {
    start: searchForm.value.start,
    end: searchForm.value.end
  }
  if (!params.start || !params.end) return

  // 根据当前粒度请求对应接口（总访问量由 url/total 的 Top15+其他 求和得出，统计天数由趋势数据推导）
  const requests = [
    accessLogAPI.getAccessTotal(params),
  ]
  if (granularity.value === 'day') {
    requests.push(accessLogAPI.getAccessDailyTotal(params))
  } else {
    requests.push(accessLogAPI.getAccessHourly(params))
  }

  Promise.all(requests).then((results) => {
    // 页面已卸载则忽略本次结果，避免操作已销毁的图表/DOM 导致报错
    if (isUnmounted) return
    const [totalRes, trendRes] = results
    const totalData = totalRes.data || []
    const trendData = trendRes.data || []

    // 计算概要数据：总访问量 = Top15 + "其他"（接口已合并全部URL），统计天数按粒度推导
    const totalVisits = totalData.reduce((sum, item) => sum + (item.totalCount || 0), 0)
    const dayCount = granularity.value === 'day'
        ? trendData.length
        : new Set(trendData.map(d => d.period.slice(0, 10))).size
    summaryData.value = {
      totalVisits,
      dayCount
    }

    // 设置URL排名列表（附带各URL占总访问量的占比）
    urlRankList.value = totalData.map(item => ({
      ...item,
      url: stripDomain(item.url),
      percentage: totalVisits > 0 ? item.totalCount / totalVisits : 0
    }))

    // 缓存趋势数据
    cachedTrendData[granularity.value] = trendData

    // 更新折线图
    updateLineChart()
  })
}

/**
 * 根据当前粒度和缓存数据更新折线图
 */
function updateLineChart() {
  const data = cachedTrendData[granularity.value] || []
  if (granularity.value === 'day') {
    const xData = data.map(d => d.period)
    const yData = data.map(d => d.count)
    setLineOption(xData, yData, false)
  } else {
    const xData = data.map(d => formatHourLabel(d.period))
    const yData = data.map(d => d.count)
    setLineOption(xData, yData, true)
  }
}

/**
 * 去除URL中的域名，只保留路径
 */
function stripDomain(url) {
  if (url.startsWith('http')) {
    try {
      const u = new URL(url)
      return u.pathname + u.search + u.hash
    } catch { return url }
  }
  return url
}

/**
 * 设置折线图
 * 若图表实例不存在（初始化失败或已销毁）则直接忽略，避免报错
 */
function setLineOption(xData, yData, isHourly) {
  if (!lineChart) return
  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: function(params) {
        return `${params[0].name}<br/>访问量：${params[0].value}`
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: xData,
      axisLabel: {
        rotate: isHourly ? 45 : 0,
        fontSize: isHourly ? 10 : 12
      }
    },
    yAxis: {
      type: 'value',
      name: '访问量'
    },
    series: [{
      name: '总访问量',
      type: 'line',
      data: yData,
      smooth: true,
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          {offset: 0, color: 'rgba(24,103,192,0.18)'},
          {offset: 1, color: 'rgba(24,103,192,0.01)'}
        ])
      },
      lineStyle: {
        width: 2,
        color: '#1867C0'
      },
      itemStyle: {
        color: '#1867C0'
      }
    }]
  }
  lineChart.setOption(option)
}

onMounted(() => {
  // 初始化折线图（元素缺失时兜底返回空实例，避免后续操作报错）
  const chartDom = document.getElementById('arknights-line-chart')
  lineChart = chartDom ? echarts.init(chartDom) : void 0

  // 默认按天，最近7天
  const range = getDefaultDateRange(7)
  searchForm.value.start = range.start
  searchForm.value.end = range.end
  fetchData()
})

onBeforeUnmount(() => {
  // 标记已卸载，阻止异步回调继续执行
  isUnmounted = true
  // 销毁图表实例，释放事件监听与渲染循环，防止页面离开后实例泄漏导致卡顿
  if (lineChart) {
    lineChart.dispose()
    lineChart = void 0
  }
})
</script>

<template>
  <div class="arknights-access-log-page">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">访问统计</h1>
      <p class="page-desc">查看各页面访问量趋势、URL 排名与访问占比分布</p>
    </div>

    <!-- 筛选区 -->
    <n-card class="filter-card">
      <div class="filter-row">
        <!-- 快速选择 -->
        <div class="filter-quick">
          <n-button
              v-for="item in quickDays"
              :key="item.value"
              :type="activeQuickDay === item.value ? 'primary' : 'default'"
              :ghost="activeQuickDay !== item.value"
              size="small"
              @click="selectQuickDay(item.value)"
              class="quick-btn"
          >{{ item.label }}</n-button>
        </div>
        <!-- 自定义时间范围 -->
        <div class="filter-custom">
          <n-input
              v-model:value="searchForm.start"
              placeholder="开始时间 如 2026-06-01 00:00:00"
              clearable
              size="small"
              class="filter-date-input"
          ></n-input>
          <span class="filter-date-sep">—</span>
          <n-input
              v-model:value="searchForm.end"
              placeholder="结束时间 如 2026-06-20 00:00:00"
              clearable
              size="small"
              class="filter-date-input"
          ></n-input>
          <n-button type="primary" size="small" class="search-btn" @click="fetchData">
            <template #icon>
              <n-icon><SearchOutline /></n-icon>
            </template>
            查询
          </n-button>
        </div>
      </div>
    </n-card>

    <!-- 概要统计卡片 -->
    <div class="summary-cards">
      <n-card class="summary-card">
        <div class="summary-card-body">
          <div class="summary-icon summary-icon-blue">
            <n-icon size="22" color="#1867C0"><EyeOutline /></n-icon>
          </div>
          <div class="summary-info">
            <div class="summary-value">{{ summaryData.totalVisits.toLocaleString() }}</div>
            <div class="summary-label">总访问量</div>
          </div>
        </div>
      </n-card>
      <n-card class="summary-card">
        <div class="summary-card-body">
          <div class="summary-icon summary-icon-orange">
            <n-icon size="22" color="#FF7D00"><CalendarClearOutline /></n-icon>
          </div>
          <div class="summary-info">
            <div class="summary-value">{{ summaryData.dayCount }}</div>
            <div class="summary-label">统计天数</div>
          </div>
        </div>
      </n-card>
    </div>

    <!-- 折线图 - 总访问趋势（可切换按天/按小时） -->
    <n-card class="chart-card">
      <template #header>
        <div class="chart-title-row">
          <span class="chart-title">
            <span class="chart-title-bar"></span>
            总访问趋势
          </span>
          <n-radio-group v-model:value="granularity" size="small" @update:value="onGranularityChange">
            <n-radio-button value="day">按天</n-radio-button>
            <n-radio-button value="hour">按小时</n-radio-button>
          </n-radio-group>
        </div>
      </template>
      <div class="chart-container" id="arknights-line-chart"></div>
    </n-card>

    <!-- URL排名表 -->
    <n-card class="chart-card rank-card">
      <template #header>
        <span class="chart-title">
          <span class="chart-title-bar"></span>
          URL访问排名
        </span>
      </template>
      <n-data-table
          :columns="rankColumns"
          :data="urlRankList"
          :pagination="false"
          :bordered="false"
          max-height="470"
          class="rank-table"
      />
    </n-card>
  </div>
</template>

<style scoped lang="scss">
/* naive-ui 重构版样式（主色 #1867C0） */
$naive-primary: #1867C0;         /* 主色（Vuetify 默认蓝） */
$text-main: #1D2129;             /* 主文字 */
$text-secondary: #86909C;        /* 次要文字 */

.arknights-access-log-page {
  min-height: 100vh;
  padding: 24px 28px;
  background: #F7F8FA;
  max-width: 100%;
}

/* 页面标题 */
.page-header {
  margin-bottom: 16px;

  .page-title {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: $text-main;
  }

  .page-desc {
    margin: 6px 0 0;
    font-size: 13px;
    color: $text-secondary;
  }
}

/* 筛选区 */
.filter-card {
  margin-bottom: 16px;

  :deep(.n-card__content) {
    padding: 14px 20px;
  }
}

.filter-row {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-quick {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;

  .quick-btn {
    text-transform: none;
    font-size: 13px;
  }
}

.filter-custom {
  display: flex;
  align-items: center;
  gap: 8px;

  .filter-date-input {
    width: 200px;
    font-size: 13px;
  }

  .filter-date-sep {
    color: $text-secondary;
    font-size: 14px;
  }

  .search-btn {
    text-transform: none;
  }
}

/* 概要统计卡片 */
.summary-cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}

.summary-card {
  :deep(.n-card__content) {
    padding: 20px 24px;
  }

  .summary-card-body {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .summary-icon {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    &.summary-icon-blue {
      background: rgba(24, 103, 192, 0.1);
    }

    &.summary-icon-orange {
      background: rgba(255, 125, 0, 0.12);
    }
  }

  .summary-info {
    .summary-value {
      font-size: 26px;
      font-weight: 600;
      color: $text-main;
      line-height: 1.2;
    }

    .summary-label {
      margin-top: 4px;
      font-size: 13px;
      color: $text-secondary;
    }
  }
}

/* 图表/表格卡片 */
.chart-card {
  margin-bottom: 16px;

  :deep(.n-card-header) {
    padding: 12px 20px;
  }

  :deep(.n-card__content) {
    padding: 12px 20px 20px;
  }
}

.chart-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.chart-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: $text-main;

  .chart-title-bar {
    width: 3px;
    height: 14px;
    border-radius: 2px;
    background: $naive-primary;
  }
}

.chart-container {
  width: 100%;
  height: 400px;
  background-color: transparent;
}

/* 排名表 */
.rank-card {
  :deep(.n-card__content) {
    padding: 0;
  }
}

.rank-table {
  /* 表头：浅灰背景 + 加粗文字 */
  :deep(.n-data-table-th) {
    background: #FAFAFA;
    font-weight: 600;
    color: $text-main;
  }

  /* 表格边框内缩，去除最外层边框 */
  :deep(.n-data-table) {
    border-radius: 0;
  }

  .rank-index {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 600;
    background: #F2F3F5;
    color: $text-secondary;

    &.rank-top3 {
      background: rgba(24, 103, 192, 0.12);
      color: $naive-primary;
    }
  }

  .rank-url {
    font-size: 13px;
    font-family: monospace;
    word-break: break-all;
    color: $text-main;
  }

  .rank-count {
    font-size: 13px;
    font-weight: 600;
    color: $text-main;
  }

  .rank-percentage {
    display: flex;
    align-items: center;
    gap: 8px;

    .percentage-text {
      min-width: 52px;
      font-size: 13px;
      color: $text-main;
    }

    .percentage-bar {
      width: 80px;
      height: 6px;
      border-radius: 3px;
      background: #E5E6EB;
      overflow: hidden;

      .percentage-fill {
        display: block;
        height: 100%;
        border-radius: 3px;
        background: $naive-primary;
      }
    }
  }
}
</style>
