<script setup>
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {NRadioButton, NRadioGroup} from 'naive-ui'
import * as echarts from 'echarts'

const props = defineProps({series: {type: Object, required: true}})
const mode = ref('day')
const element = ref()
let chart, resize
const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const peak = computed(() => Math.max(1, ...props.series.heat.flat().filter(n => n != null)))
function color(value) {
  if (value == null) return '#f1f3f6'
  return 'rgba(0,82,217,' + (0.08 + 0.9 * value / peak.value) + ')'
}
function draw() {
  if (!chart) return
  const daily = mode.value === 'day'
  const rows = daily ? props.series.daily : props.series.hourly
  const line = (name, key, color) => ({
    type: 'line', name, data: rows.map(d => d[key]), showSymbol: rows.length < 16,
    symbolSize: 7, lineStyle: {width: 2}, itemStyle: {color},
    areaStyle: key === 'pv' ? {color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
      {offset: 0, color: '#d8e7ff'}, {offset: 1, color: 'rgba(216,231,255,0.03)'}
    ])} : undefined
  })
  const lines = [line('浏览量', 'pv', '#0052d9')]
  if (rows.some(row => row.ips != null)) {
    lines.push(line(daily ? '每日独立 IP' : '每小时独立 IP', 'ips', '#009b87'))
  }
  chart.setOption({
    animationDuration: 250,
    grid: {left: 10, top: 44, right: 18, bottom: 12, containLabel: true},
    tooltip: {trigger: 'axis', confine: true},
    legend: {left: 4, top: 0, itemWidth: 16, itemHeight: 8},
    xAxis: {type: 'category', data: rows.map(d => daily ? d.day.slice(5) : d.label),
      axisTick: {show: false}, axisLabel: {hideOverlap: true, color: '#697589'}},
    yAxis: {type: 'value', minInterval: 1, splitLine: {lineStyle: {color: '#eef1f6'}}},
    series: lines
  }, true)
}
onMounted(() => {
  chart = echarts.init(element.value)
  resize = new ResizeObserver(() => chart?.resize())
  resize.observe(element.value)
  draw()
})
watch([mode, () => props.series], draw)
onBeforeUnmount(() => {
  resize?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="heading">
    <h3>访问趋势</h3>
    <n-radio-group v-model:value="mode" size="small">
      <n-radio-button value="day">按天</n-radio-button>
      <n-radio-button value="hour">按小时</n-radio-button>
    </n-radio-group>
  </div>
  <div ref="element" style="height: 288px"></div>
  <p v-if="mode === 'hour'">同一 IP 在每小时内只计一次，跨小时访问会分别计入各小时。</p>
  <div class="heading">
    <h3>每周访问热力图</h3>
    <span class="legend">低 <i v-for="n in 5" :key="n" :style="{background:color((n - 1) * peak / 4)}"></i> 高</span>
  </div>
  <div class="scroll">
    <div class="heat">
      <span></span><span v-for="n in 24" :key="n">{{ n - 1 }}</span>
      <template v-for="(row, i) in series.heat" :key="i">
        <span>{{ weekdays[i] }}</span>
        <div v-for="(value, hour) in row" :key="hour" :style="{background:color(value)}"
             :title="weekdays[i] + ' ' + hour + ' 时 · ' + (value == null ? '无完整小时' : '平均 ' + value.toFixed(1) + ' PV')"></div>
      </template>
    </div>
  </div>
  <p>每格为该星期、该小时的平均浏览量。灰色表示所选区间未覆盖完整小时。</p>
</template>

<style scoped>
.heading, .legend { display: flex; align-items: center; justify-content: space-between; gap: 5px; }
.heading { margin: 18px 0 12px; }
h3 { margin: 0; font-size: 15px; }
.scroll { overflow-x: auto; }
.heat { display:grid; grid-template-columns: 38px repeat(24, 1fr); min-width: 565px; gap: 4px; text-align: center; }
.heat div { height: 21px; border-radius: 3px; }
.heat div:hover { outline: 1px solid #0052d9; }
i { width: 13px; height: 11px; border-radius: 2px; }
span,p { color: #667489; font-size: 12px; }
p { margin: 12px 0 0; }
</style>
