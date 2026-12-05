<script setup>
import packAPI from "/src/api/arknights/pack.js";
import {ref} from "vue";
import {dateFormat} from "/src/utils/dateUtil.js";
import {cMessage} from "/src/custom/message.js";
import ItemImage from "/src/components/sprite/ItemImage.vue";
import itemInfo from '/src/static/item_info.json';
import customItemInfo from '/src/static/custom_item_info.json';
// naive-ui 组件（手动导入，项目未配置自动导入）
import {NButton, NCard, NIcon, NInput, NInputNumber, NSelect, NTag} from 'naive-ui'
// naive-ui 配套图标（@vicons/ionicons5）
import {
  AddOutline, ChevronDownOutline, ChevronUpOutline, CloseOutline,
  CloudDownloadOutline, CodeSlashOutline, CubeOutline, SaveOutline,
  SearchOutline, TicketOutline, TrashOutline
} from '@vicons/ionicons5'

/** 活动公告URL输入 */
const activityUrl = ref('')
/** 爬取中状态 */
const loading = ref(false)
/** 爬取的礼包数据列表 */
const packDataList = ref([])
/** 手动粘贴HTML模式 */
const manualMode = ref(false)
/** 手动粘贴的HTML源码 */
const manualHtml = ref('')
/** 去标签后的纯文本（调试用） */
const debugPlainText = ref('')

/** 礼包类型选项 */
const packTypeTable = [
  {label: "活动礼包", value: "activity"},
  {label: "头像", value: "avatar"},
  {label: "芯片礼包", value: "chip"},
  {label: "直升礼包", value: "elite"},
  {label: "干员等级礼包", value: "level"},
  {label: "龙门币礼包", value: "lmd"},
  {label: "福袋", value: "luckyBag"},
  {label: "含有模组块", value: "mod"},
  {label: "新人礼包", value: "newbie"},
  {label: "定向抽卡类礼包", value: "operator"},
  {label: "绝版礼包", value: "outOfPrint"},
  {label: "周期性礼包", value: "periodically"},
  {label: "含有无法计价之物品", value: "special"},
  {label: "回归礼包", value: "return"},
  {label: "家具礼包", value: "furniture"},
]

/** 编辑中的表单引用（提交按钮loading用） */
const submitting = ref(new Set())

/**
 * 构建 itemName → itemId 映射表，优先从导入的静态 JSON 文件加载
 */
function buildItemNameToIdMap() {
  const map = new Map()
  itemInfo.forEach(i => { if (i.itemName && i.itemId) map.set(i.itemName, i.itemId) })
  for (const [key, item] of Object.entries(customItemInfo)) {
    if (item.itemName && item.itemId) map.set(item.itemName, item.itemId)
  }
  return map
}

/** 物品名称→itemId映射（静态加载，无异步等待） */
const itemNameToIdMap = buildItemNameToIdMap()

/**
 * 根据物品名称获取 itemId，未匹配返回 0
 */
function getItemIdByName(itemName) {
  return itemNameToIdMap.get(itemName) || '0'
}

/** 可用的CORS代理列表，按优先级尝试 */
const CORS_PROXIES = [
  (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
  (url) => `https://cors-anywhere.herokuapp.com/${url}`,
]

/**
 * 通过代理获取公告页HTML（多代理回退）
 */
async function fetchHtml(url) {
  let lastError
  for (const proxyFn of CORS_PROXIES) {
    try {
      const proxyUrl = proxyFn(url)
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 15000)
      const res = await fetch(proxyUrl, { signal: controller.signal })
      clearTimeout(timeout)
      if (res.ok) {
        const text = await res.text()
        if (text && text.length > 200) return text
      }
    } catch (e) {
      lastError = e
    }
  }
  throw new Error(lastError?.message || '所有代理均不可用，请稍后重试')
}

/**
 * 解析HTML中礼包限时上架区域的礼包
 */
function parsePacksFromHtml(html) {
  const section = extractPackSection(html)

  // 去标签得到纯文本（块级标签插入换行保留结构）
  const normalized = section
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h\d>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n')

  console.log('[parsePacksFromHtml] 提取文本:', normalized.slice(0, 800))
  debugPlainText.value = normalized

  const lines = normalized.split('\n').map(l => l.trim()).filter(Boolean)
  const packs = []
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // 步骤1: 找到礼包名称行。礼包名称以 [中文名称] 格式出现在独立一行
    // 格式示例: [魔法护卫组合包]
    if (!line.startsWith('[') || !/[\u4e00-\u9fa5]/.test(line)) continue

    // 去掉首尾的 [ 和 ] ，只保留中间的名称文本，同时去除（限购N次）后缀
    const name = line.replace(/^\[/, '').replace(/\]$/, '').trim()
      .replace(/（限购[^）]*）/, '').replace(/\(限购[^)]*\)/, '').trim()
    if (!name) continue

    // 步骤2: 从当前行向后查找，找到"组合包内容：xxx"和"售卖时间"行
    let contentLine = ''
    let packStart = null
    let packEnd = null
    const now = new Date()
    const year = now.getFullYear()

    for (let j = i + 1; j < lines.length; j++) {
      const cur = lines[j]
      // 如果遇到下一个 [中文名称] 行，说明进入了下一个礼包
      if (cur.startsWith('[') && /[\u4e00-\u9fa5]/.test(cur)) break

      // 提取 "售卖时间： MM月DD日 HH:mm - MM月DD日 HH:mm"
      if (!packStart && cur.includes('售卖时间')) {
        const timeStr = cur.split(/[：:]/).slice(1).join(':').trim()
        const timeMatch = timeStr.match(/(\d{1,2}月\d{1,2}日\s+\d{1,2}:\d{2})\s*-\s*(\d{1,2}月\d{1,2}日\s+\d{1,2}:\d{2})/)
        if (timeMatch) {
          packStart = parsePackTime(timeMatch[1], year)
          packEnd = parsePackTime(timeMatch[2], year)
        }
      }

      // 提取 "组合包内容：xxx"
      if (!contentLine && cur.includes('组合包内容')) {
        contentLine = cur.split(/[：:]/).slice(1).join(':').trim()
      }
    }

    if (!contentLine) continue

    // 去除 **粗体** 标记
    const cleanContent = contentLine.replace(/\*\*([^*]+)\*\*/g, '$1')

    // 步骤3: 对物品文本做类别替换
    // 例如: 头像"林间流星" → 头像，主题场景「金橡树图书馆」→ 主题场景
    const body = normalizeItemBody(cleanContent)
    console.log('[parsePacksFromHtml] 匹配到礼包:', name, '→', body)

    // 步骤4: 按顿号/逗号分割物品列表，逐个提取 物品名*数量
    // 示例: "合成玉*400、头像*1、至纯源石*10" → [{name: 合成玉, count: 400}, ...]
    const parts = body.split(/[、，,]/g)
    const items = []
    for (const part of parts) {
      const m = part.match(/(.+?)\*(\d+)/)
      if (m) {
        items.push({ name: m[1].trim(), count: parseInt(m[2]) })
      }
    }
    if (items.length > 0) packs.push({ name, items, start: packStart, end: packEnd })
  }

  return packs
}

/**
 * 将物品文本中的具体名称替换为类别名
 * 如 头像"林间流星" → 头像，主题场景「金橡树图书馆」 → 主题场景
 */
function normalizeItemBody(text) {
  return text
    .replace(/头像“[^”]+”/g, '头像')
    .replace(/头像「[^」]+」/g, '头像')
    .replace(/主题场景「[^」]+」/g, '主题场景')
    .replace(/名片主题「[^」]+」/g, '名片主题')
    .replace(/播放器「[^」]+」/g, '播放器')
    .replace(/家具「[^」]+」/g, '家具')
}

/** 特殊物品写入顶层字段，不进入packContent */
const SPECIAL_ITEMS = {
  '至纯源石': 'originium',
  '合成玉': 'orundum',
  '寻访凭证': 'gachaTicket',
  '十连寻访凭证': 'tenGachaTicket',
}

/**
 * 将解析出的礼包转换为编辑表单对象
 */
function convertPackToForm(pack, index, baseId, defaultStart, defaultEnd) {
  const result = {
    id: baseId + index,
    officialName: pack.name,
    displayName: pack.name,
    price: 0,
    saleType: 'activity',
    tags: [],
    imageLink: '',
    gachaTicket: 0,
    tenGachaTicket: 0,
    originium: 0,
    orundum: 0,
    draws: null,
    drawPrice: null,
    packedOriginium: null,
    packedOriginiumPrice: null,
    drawEfficiency: null,
    packEfficiency: null,
    drawsKernel: null,
    drawPriceKernel: null,
    packedOriginiumKernel: null,
    packedOriginiumPriceKernel: null,
    drawEfficiencyKernel: null,
    packEfficiencyKernel: null,
    packContent: [],
    // 优先用该礼包自身的售卖时间，否则用全局活动时间兜底
    start: pack.start || defaultStart,
    end: pack.end || defaultEnd,
    note: '',
  }
  for (const { name, count } of pack.items) {
    if (SPECIAL_ITEMS[name]) {
      result[SPECIAL_ITEMS[name]] += count
    } else {
      const itemId = getItemIdByName(name)
      result.packContent.push({ itemName: name, itemId, quantity: count })
    }
  }
  return result
}

/**
 * 点击爬取按钮
 */
async function handleFetch() {
  if (!activityUrl.value.trim()) {
    cMessage('请输入活动公告URL', 'error')
    return
  }
  loading.value = true
  try {
    const html = await fetchHtml(activityUrl.value.trim())
    parsePackData(html)
  } catch (e) {
    cMessage(`爬取失败: ${e.message}`, 'error')
  } finally {
    loading.value = false
  }
}

/**
 * 从手动粘贴的HTML解析礼包
 */
function parseFromManualHtml() {
  if (!manualHtml.value.trim()) {
    cMessage('请先粘贴HTML源码', 'error')
    return
  }
  try {
    parsePackData(manualHtml.value)
    manualMode.value = false
  } catch (e) {
    cMessage(`解析失败: ${e.message}`, 'error')
  }
}

/**
 * 从HTML中提取"组合包限时上架"区域（通常为页面最后一个section）
 */
function extractPackSection(html) {
  // 匹配 "组合包限时上架" 到页面结尾
  const sectionMatch = html.match(/组合包限时上架[\s\S]*/)
  return sectionMatch ? sectionMatch[0] : html
}

/**
 * 将 "MM月DD日 HH:mm" 格式的时间转为 UTC 时间戳(ms)
 * @param {string} timeStr 例: "07月10日 12:00"
 * @param {number} year 年份
 * @returns {number}
 */
function parsePackTime(timeStr, year) {
  const match = timeStr.match(/(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2})/)
  if (!match) return Date.now() + 21 * 86400 * 1000
  const [, month, day, hour, minute] = match.map(Number)
  return Date.UTC(year, month - 1, day, hour - 8, minute)
}

/**
 * 从组合包区域内提取活动时间（全局兜底）
 * 格式: 活动时间： MM月DD日 HH:mm - MM月DD日 HH:mm
 */
function extractActivityTime(sectionHtml) {
  const text = sectionHtml.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
  const match = text.match(/活动时间[：:]\s*(\d{1,2}月\d{1,2}日\s+\d{1,2}:\d{2})\s*-\s*(\d{1,2}月\d{1,2}日\s+\d{1,2}:\d{2})/)
  if (!match) return null
  const now = new Date()
  const year = now.getFullYear()
  return {
    start: parsePackTime(match[1], year),
    end: parsePackTime(match[2], year)
  }
}

/**
 * 解析爬取结果并赋值packDataList（handleFetch和手动解析共用）
 */
function parsePackData(html) {
  const section = extractPackSection(html)
  const packs = parsePacksFromHtml(html)
  if (packs.length === 0) {
    cMessage('未匹配到礼包，请确认HTML内容是否正确', 'error')
    return
  }

  // 尝试从组合包区域内提取活动时间
  let activityTime = extractActivityTime(section)
  if (activityTime) {
    console.log('[parsePackData] 解析到活动时间:', new Date(activityTime.start), '~', new Date(activityTime.end))
  } else {
    console.warn('[parsePackData] 未匹配到活动时间，使用默认值')
    const now = new Date()
    activityTime = {
      start: new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - 8 * 3600 * 1000,
      end: Date.now() + 21 * 86400 * 1000
    }
  }

  const { start: startTimestamp, end: endTimestamp } = activityTime
  const baseId = parseInt(startTimestamp.toString().slice(0, 10) + '01', 10)
  packDataList.value = packs.map((pack, index) => convertPackToForm(pack, index, baseId, startTimestamp, endTimestamp))
  cMessage(`成功解析 ${packs.length} 个礼包`)
}

/**
 * 向packContent添加新物品行
 */
function addPackContentItem(pack) {
  pack.packContent.push({
    itemName: '',
    itemId: '',
    quantity: 0
  })
}

/**
 * 删除packContent中指定物品
 */
function removePackContentItem(pack, index) {
  pack.packContent.splice(index, 1)
}

/**
 * 提交单个礼包到后端
 */
async function submitPack(pack) {
  submitting.value.add(pack.id)
  try {
    await packAPI.updatePack(pack)
    cMessage(`「${pack.officialName}」保存成功`)
  } catch (e) {
    cMessage(`「${pack.officialName}」保存失败: ${e.msg || e.message}`, 'error')
  } finally {
    submitting.value.delete(pack.id)
  }
}
</script>

<template>
  <div class="pack-fetch-page">
    <!-- 爬取输入区 -->
    <n-card class="fetch-input-card">
      <div class="fetch-input-row">
        <n-input
            v-model:value="activityUrl"
            placeholder="活动公告URL，如：https://ak.hypergryph.com/news/xxxxx"
            size="small"
            class="fetch-url-input"
        ></n-input>
        <n-button
            type="primary"
            :loading="loading"
            @click="handleFetch"
            style="border-radius: 4px"
        >
          <template #icon>
            <n-icon :component="CloudDownloadOutline" />
          </template>
          爬取礼包数据
        </n-button>
      </div>
      <div v-if="packDataList.length > 0" class="fetch-result-info">
        共爬取 <strong>{{ packDataList.length }}</strong> 个礼包，请编辑后逐个提交
      </div>

      <!-- 手动粘贴HTML -->
      <div class="fetch-manual-toggle mt-3">
        <n-button
            text
            size="small"
            :type="manualMode ? 'primary' : 'default'"
            @click="manualMode = !manualMode"
        >
          <template #icon>
            <n-icon :component="manualMode ? ChevronUpOutline : ChevronDownOutline" />
          </template>
          {{ manualMode ? '收起手动粘贴' : '代理不可用？手动粘贴HTML源码' }}
        </n-button>
      </div>
      <div v-if="manualMode" class="fetch-manual-area">
        <n-input
            v-model:value="manualHtml"
            type="textarea"
            :rows="8"
            placeholder="在公告页按 F12 → Elements → 右键 <html> → Copy → Copy outerHTML，粘贴到这里"
            class="mb-3"
        ></n-input>
        <n-button
            type="primary"
            @click="parseFromManualHtml"
            style="border-radius: 4px"
        >
          <template #icon>
            <n-icon :component="CodeSlashOutline" />
          </template>
          从粘贴板解析
        </n-button>
      </div>
    </n-card>

    <!-- 礼包编辑表单列表 -->
    <div v-if="packDataList.length > 0" class="pack-form-list">
      <n-card
          v-for="pack in packDataList"
          :key="pack.id"
          class="pack-form-card"
      >
        <template #header>
          <div class="pack-form-title">
            <span class="pack-form-name">{{ pack.officialName }}</span>
            <n-tag :type="pack.price > 0 ? 'success' : 'warning'" size="small" class="ml-2">
              {{ pack.price > 0 ? '¥' + pack.price : '未定价' }}
            </n-tag>
          </div>
        </template>

        <div class="pack-grid">
          <!-- 礼包名称 -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">礼包名称</div>
            <n-input v-model:value="pack.officialName" size="small" class="form-field-input"></n-input>
          </div>
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">显示名称</div>
            <n-input v-model:value="pack.displayName" size="small" class="form-field-input"></n-input>
          </div>

          <!-- 售卖价格 -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">售卖价格</div>
            <n-input-number v-model:value="pack.price" size="small" class="form-field-input"></n-input-number>
          </div>
          <!-- 售卖类型 -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">售卖类型</div>
            <n-select v-model:value="pack.saleType" :options="packTypeTable" size="small" class="form-field-input"></n-select>
          </div>
          <!-- 图片链接 -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">图片链接</div>
            <n-input v-model:value="pack.imageLink" size="small" class="form-field-input"></n-input>
          </div>

          <!-- 时间显示（只读） -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">售卖开始时间</div>
            <n-input
                :value="pack.start ? dateFormat(new Date(pack.start), 'yyyy-MM-dd HH:mm') : ''"
                readonly
                size="small"
                class="form-field-input"
            ></n-input>
          </div>
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">售卖结束时间</div>
            <n-input
                :value="pack.end ? dateFormat(new Date(pack.end), 'yyyy-MM-dd HH:mm') : ''"
                readonly
                size="small"
                class="form-field-input"
            ></n-input>
          </div>

          <!-- 标签 -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">标签</div>
            <n-input v-model:value="pack.tags" size="small" class="form-field-input"></n-input>
          </div>
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">备注</div>
            <n-input v-model:value="pack.note" size="small" class="form-field-input"></n-input>
          </div>
        </div>

        <!-- 抽卡资源区域 -->
        <n-card size="small" class="pack-section mt-4">
          <template #header>
            <div class="pack-section-title">
              <n-icon :component="TicketOutline" :size="18" class="mr-1"></n-icon>
              抽卡资源
            </div>
          </template>
          <div class="pack-grid">
            <div class="pack-grid-col-3 d-flex align-center">
              <ItemImage item-id="4003" size="40" class="mr-2"></ItemImage>
              <span class="text-caption">合成玉</span>
            </div>
            <div class="pack-grid-col-3">
              <n-input-number v-model:value="pack.orundum" size="small" style="width: 100%"></n-input-number>
            </div>
            <div class="pack-grid-col-3 d-flex align-center">
              <ItemImage item-id="4002" size="40" class="mr-2"></ItemImage>
              <span class="text-caption">至纯源石</span>
            </div>
            <div class="pack-grid-col-3">
              <n-input-number v-model:value="pack.originium" size="small" style="width: 100%"></n-input-number>
            </div>
            <div class="pack-grid-col-3 d-flex align-center">
              <ItemImage item-id="7003" size="40" class="mr-2"></ItemImage>
              <span class="text-caption">寻访凭证</span>
            </div>
            <div class="pack-grid-col-3">
              <n-input-number v-model:value="pack.gachaTicket" size="small" style="width: 100%"></n-input-number>
            </div>
            <div class="pack-grid-col-3 d-flex align-center">
              <ItemImage item-id="7004" size="40" class="mr-2"></ItemImage>
              <span class="text-caption">十连寻访凭证</span>
            </div>
            <div class="pack-grid-col-3">
              <n-input-number v-model:value="pack.tenGachaTicket" size="small" style="width: 100%"></n-input-number>
            </div>
          </div>
        </n-card>

        <!-- 其他物品 -->
        <n-card size="small" class="pack-section mt-4">
          <template #header>
            <div class="pack-section-title">
              <n-icon :component="CubeOutline" :size="18" class="mr-1"></n-icon>
              其他物品
              <div class="ml-auto"></div>
              <n-button secondary type="primary" size="tiny" @click="addPackContentItem(pack)">
                <template #icon>
                  <n-icon :component="AddOutline" />
                </template>
                添加物品
              </n-button>
            </div>
          </template>
          <table class="pack-content-table" v-if="pack.packContent.length > 0">
            <thead>
              <tr>
                <th style="width: 60px">图标</th>
                <th>名称</th>
                <th>itemId</th>
                <th style="width: 100px">数量</th>
                <th style="width: 60px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(content, idx) in pack.packContent" :key="idx">
                <td>
                  <ItemImage v-if="content.itemId" :item-id="content.itemId" size="36"></ItemImage>
                </td>
                <td>
                  <n-input
                      v-model:value="content.itemName"
                      @update:value="content.itemId = getItemIdByName(content.itemName)"
                      size="small"
                  ></n-input>
                </td>
                <td>
                  <n-input v-model:value="content.itemId" size="small"></n-input>
                </td>
                <td>
                  <n-input-number v-model:value="content.quantity" size="small" style="width: 100%"></n-input-number>
                </td>
                <td>
                  <n-button text circle size="small" type="error" @click="removePackContentItem(pack, idx)">
                    <template #icon>
                      <n-icon :component="TrashOutline" />
                    </template>
                  </n-button>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="text-body-2 text-disabled pa-2">暂无物品</div>
        </n-card>

        <!-- 提交按钮 -->
        <div class="pack-submit-bar">
          <n-button
              type="primary"
              :loading="submitting.has(pack.id)"
              @click="submitPack(pack)"
              style="border-radius: 4px"
          >
            <template #icon>
              <n-icon :component="SaveOutline" />
            </template>
            提交此礼包
          </n-button>
        </div>
      </n-card>
    </div>

    <!-- 空状态 -->
    <n-card v-else-if="!loading && !debugPlainText" class="fetch-empty-card">
      <div class="text-center py-10">
        <n-icon :component="SearchOutline" :size="48" class="text-disabled mb-2"></n-icon>
        <p class="text-body-1 text-disabled">请输入活动公告URL并点击爬取</p>
      </div>
    </n-card>

    <!-- 去标签纯文本（调试用） -->
    <n-card v-if="debugPlainText" class="debug-plain-text-card">
      <template #header>
        <div class="d-flex align-center">
          <n-icon :component="CodeSlashOutline" :size="18" class="mr-2"></n-icon>
          去标签纯文本（调试）
          <div class="ml-auto"></div>
          <n-button text circle size="small" @click="debugPlainText = ''">
            <template #icon>
              <n-icon :component="CloseOutline" />
            </template>
          </n-button>
        </div>
      </template>
      <pre class="debug-plain-text">{{ debugPlainText }}</pre>
    </n-card>
  </div>
</template>

<style scoped lang="scss">
.pack-fetch-page {
  max-width: 100%;
}

.fetch-input-card {
  margin-bottom: 20px;
  border-radius: 6px;
}

.fetch-input-row {
  display: flex;
  align-items: center;
  gap: 12px;

  .fetch-url-input {
    flex: 1;
  }
}

.fetch-result-info {
  margin-top: 10px;
  font-size: 13px;
  color: rgb(var(--v-theme-on-surface-variant));
}

.pack-form-list {
  margin-bottom: 24px;
}

.pack-form-card {
  margin-bottom: 16px;
  border-radius: 6px;

  :deep(.n-card-header) {
    padding-bottom: 0;
  }
}

.pack-form-title {
  display: flex;
  align-items: center;

  .pack-form-name {
    font-size: 15px;
    font-weight: 600;
  }
}

/* 模拟 v-row/v-col 栅格 */
.pack-grid {
  display: flex;
  flex-wrap: wrap;
  row-gap: 12px;
}

.pack-grid-col-12 {
  width: 100%;
  box-sizing: border-box;
}

.pack-grid-col-3 {
  width: 25%;
  padding: 0 6px;
  box-sizing: border-box;
}

.form-field-label {
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface-variant));
  min-width: 100px;
  margin-right: 12px;
  white-space: nowrap;
  line-height: 40px;
}

.form-field-input {
  flex: 1;
}

.pack-edit-body {
  background: transparent;
}

.pack-section {
  border-radius: 8px;

  .pack-section-title {
    display: flex;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
  }
}

/* 其他物品表格（模拟原 v-table） */
.pack-content-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 6px 8px;
    text-align: left;
    border-bottom: 1px solid rgb(var(--v-theme-border));
  }

  th {
    font-weight: 600;
    color: rgb(var(--v-theme-on-surface-variant));
    white-space: nowrap;
  }
}

.pack-submit-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid rgb(var(--v-theme-border));
}

.fetch-empty-card {
  border-radius: 12px;
}

.debug-plain-text-card {
  margin-top: 24px;
  border-radius: 12px;
}

.debug-plain-text {
  font-size: 12px;
  font-family: monospace;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 300px;
  overflow-y: auto;
  color: rgb(var(--v-theme-on-surface-variant));
  background: rgb(var(--v-theme-surface-variant));
  padding: 12px;
  border-radius: 8px;
  margin: 0;
}

/* 原子工具类（兼容移除 Vuetify 后的布局兜底） */
.d-flex {
  display: flex;
}

.align-center {
  align-items: center;
}

.text-center {
  text-align: center;
}

.ml-auto {
  margin-left: auto;
}

.mt-3 {
  margin-top: 12px;
}

.mt-4 {
  margin-top: 16px;
}

.mb-2 {
  margin-bottom: 8px;
}

.mb-3 {
  margin-bottom: 12px;
}

.mr-1 {
  margin-right: 4px;
}

.mr-2 {
  margin-right: 8px;
}

.ml-2 {
  margin-left: 8px;
}

.pa-2 {
  padding: 8px;
}

.py-10 {
  padding-top: 40px;
  padding-bottom: 40px;
}

.text-body-1 {
  font-size: 14px;
  line-height: 1.5;
}

.text-body-2 {
  font-size: 13px;
  line-height: 1.5;
}

.text-caption {
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface-variant));
}

.text-disabled {
  color: rgb(var(--v-theme-on-surface-variant));
  opacity: 0.6;
}
</style>
