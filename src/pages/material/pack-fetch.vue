<script setup>
import packAPI from "/src/api/arknights/pack.js";
import {computed, ref} from "vue";
import {dateFormat} from "/src/utils/dateUtil.js";
import {generateNumericId} from "/src/utils/generateId.js";
import {cMessage} from "/src/custom/message.js";
import ItemImage from "/src/components/sprite/ItemImage.vue";
import itemInfo from '/src/static/item_info.json';
import customItemInfo from '/src/static/custom_item_info.json';
// naive-ui 组件（手动导入，项目未配置自动导入）
import {
  NAlert, NButton, NCard, NDatePicker, NIcon, NInput, NInputNumber,
  NPopconfirm, NSelect, NTag
} from 'naive-ui'
// naive-ui 配套图标（@vicons/ionicons5）
import {
  AddOutline, ChevronDownOutline, ChevronUpOutline, CloseOutline,
  CloudDownloadOutline, CodeSlashOutline, CubeOutline, SaveOutline,
  SearchOutline, TicketOutline, TimeOutline, TrashOutline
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
/** 顶部统一设置的售卖开始/结束时间（时间戳 ms） */
const unifiedStart = ref(null)
const unifiedEnd = ref(null)

/** 北京时间相对 UTC 的偏移（ms） */
const BEIJING_OFFSET_MS = 8 * 3600 * 1000

/**
 * 时间戳 → NDatePicker 可显示的值
 * NDatePicker 按浏览器本地时区展示，这里统一校正为北京时间，避免非 UTC+8 浏览器出现偏移
 */
function toPickerTs(ts) {
  if (ts == null) return null
  return ts + BEIJING_OFFSET_MS + new Date().getTimezoneOffset() * 60000
}

/** NDatePicker 返回值 → 实际时间戳（toPickerTs 的逆运算） */
function fromPickerTs(ts) {
  if (ts == null) return null
  return ts - BEIJING_OFFSET_MS - new Date().getTimezoneOffset() * 60000
}

/** 按北京时间将时间戳格式化为 yyyy-MM-dd HH:mm */
function formatDateTime(ts) {
  if (!ts) return ''
  const d = new Date(ts + BEIJING_OFFSET_MS)
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes())
  return dateFormat(local, 'yyyy-MM-dd HH:mm')
}

/** 更新顶部统一开始时间 */
function setUnifiedStart(val) {
  unifiedStart.value = fromPickerTs(val)
}

/** 更新顶部统一结束时间 */
function setUnifiedEnd(val) {
  unifiedEnd.value = fromPickerTs(val)
}

/** 统一时间校验提示 */
const unifiedDateError = computed(() => {
  if (!unifiedStart.value || !unifiedEnd.value) return '请先选择统一的售卖开始时间和结束时间'
  if (unifiedEnd.value <= unifiedStart.value) return '统一的售卖结束时间必须晚于开始时间'
  return ''
})

/** 单个礼包时间校验提示 */
function packDateError(pack) {
  if (!pack.start || !pack.end) return '请补全售卖开始时间和结束时间'
  if (pack.end <= pack.start) return '售卖结束时间必须晚于开始时间'
  return ''
}

/**
 * 将顶部统一时间强制应用到全部礼包
 * 注意：会覆盖每个礼包原有的独立售卖时间
 */
function applyUnifiedDate() {
  if (unifiedDateError.value) {
    cMessage(unifiedDateError.value, 'error')
    return
  }
  const count = packDataList.value.length
  for (const pack of packDataList.value) {
    pack.start = unifiedStart.value
    pack.end = unifiedEnd.value
  }
  cMessage(`已将全部 ${count} 个礼包的售卖时间强制统一为 ${formatDateTime(unifiedStart.value)} ~ ${formatDateTime(unifiedEnd.value)}，如需差异请在下方逐个修改`, 'warn', 5000)
}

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
  (url) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
  (url) => `https://cors-anywhere.herokuapp.com/${url}`,
]

/** 判断代理返回内容是否像公告页面（过滤限流页/错误文本等 200 非 HTML 响应） */
function isNoticeHtml(text) {
  return typeof text === 'string'
      && text.length > 200
      && /(<html[\s>]|<body[\s>]|组合包|公告)/i.test(text)
}

/**
 * 通过代理获取公告页HTML（多代理回退）
 */
async function fetchHtml(url) {
  let lastError
  for (const proxyFn of CORS_PROXIES) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const proxyUrl = proxyFn(url)
      const res = await fetch(proxyUrl, { signal: controller.signal })
      if (!res.ok) {
        lastError = new Error(`代理响应异常（HTTP ${res.status}）`)
        continue
      }
      const text = await res.text()
      if (isNoticeHtml(text)) return text
      lastError = new Error('代理返回内容不是公告页面')
    } catch (e) {
      lastError = e
    } finally {
      clearTimeout(timeout)
    }
  }
  throw new Error(lastError?.message || '所有代理均不可用，请稍后重试')
}

/**
 * 识别礼包标题行：仅由 [名称]/【名称】 及可选的（限购N次）后缀组成
 * 例: "[魔法护卫组合包]"、"【魔法护卫组合包】"、"[新年寻访组合包·中坚]（限购两次）"
 * 返回清洗后的礼包名称，非标题行返回 null
 */
function parsePackTitle(line) {
  const match = line.match(/^[\[【]([^\[\]【】]+)[\]】]\s*(?:[（(]限购[^）)]*[）)])?\s*$/)
  if (!match) return null
  const name = match[1].replace(/[（(]限购[^）)]*[）)]/g, '').trim()
  return name || null
}

/**
 * 解析HTML中礼包限时上架区域的礼包
 */
function parsePacksFromHtml(html) {
  const section = extractPackSection(html)
  const publishInfo = extractPublishInfo(html)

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
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&times;/g, '×')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n')

  console.log('[parsePacksFromHtml] 提取文本:', normalized.slice(0, 800))
  debugPlainText.value = normalized

  const lines = normalized.split('\n').map(l => l.trim()).filter(Boolean)
  const packs = []

  for (let i = 0; i < lines.length; i++) {
    const name = parsePackTitle(lines[i])
    if (!name) continue

    // 步骤2: 从当前行向后查找，找到"组合包内容：xxx"和"售卖时间"行
    let contentLine = ''
    let collectingContent = false
    let packStart = null
    let packEnd = null

    for (let j = i + 1; j < lines.length; j++) {
      const cur = lines[j]
      // 如果遇到下一个礼包标题行，说明进入了下一个礼包
      if (parsePackTitle(cur)) break

      // 提取 "售卖时间： MM月DD日 HH:mm - MM月DD日 HH:mm"（允许带年份）
      if (!packStart && cur.includes('售卖时间')) {
        const timeStr = cur.split(/[：:]/).slice(1).join(':').trim()
        const range = parseSaleTimeRange(timeStr, publishInfo)
        if (range.start) {
          packStart = range.start
          packEnd = range.end
        }
      }

      // 多行"组合包内容"：冒号后为空时继续收集后续行，遇到新的字段/说明行停止
      if (collectingContent) {
        if (/[：:]/.test(cur) || /^[◆※]/.test(cur) || /^(注意|说明|备注)/.test(cur)) {
          collectingContent = false
        } else {
          contentLine += cur
          continue
        }
      }

      // 提取 "组合包内容：xxx"（支持内容换行）
      if (!contentLine && cur.includes('组合包内容')) {
        const val = cur.split(/[：:]/).slice(1).join(':').trim()
        if (val) {
          contentLine = val
        } else {
          collectingContent = true
        }
      }
    }

    // 没有物品内容但有售卖时间的礼包（如定制类礼包）也保留，物品留空由人工补充
    if (!contentLine && !packStart) continue

    // 去除 **粗体** 标记
    const cleanContent = contentLine.replace(/\*\*([^*]+)\*\*/g, '$1')

    // 步骤3: 对物品文本做类别替换
    // 例如: 头像"林间流星" → 头像，主题场景「金橡树图书馆」→ 主题场景
    const body = normalizeItemBody(cleanContent)
    console.log('[parsePacksFromHtml] 匹配到礼包:', name, '→', body)

    // 步骤4: 按顿号/逗号分割物品列表，逐个提取 物品名*数量（兼容 × / ＊）
    // 示例: "合成玉*400、头像*1、至纯源石*10" → [{name: 合成玉, count: 400}, ...]
    const parts = body ? body.split(/[、，,]/g) : []
    const items = []
    for (const part of parts) {
      const m = part.match(/(.+?)\s*[*×＊]\s*(\d+)/)
      if (m) {
        items.push({ name: m[1].trim(), count: parseInt(m[2]) })
      }
    }
    if (items.length > 0 || packStart) packs.push({ name, items, start: packStart, end: packEnd })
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
    tags: '',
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
  // 新一次爬取先清空上一次结果，避免失败时残留旧数据被误提交
  packDataList.value = []
  unifiedStart.value = null
  unifiedEnd.value = null
  debugPlainText.value = ''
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
 * 同时剥离 script/style，避免把 Next.js 内嵌整篇公告 JSON 混入纯文本与时间提取
 */
function extractPackSection(html) {
  // 匹配 "组合包限时上架" 到页面结尾
  const sectionMatch = html.match(/组合包限时上架[\s\S]*/)
  const section = sectionMatch ? sectionMatch[0] : html
  return section
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
}

/** 按北京时间（UTC+8）取时间戳对应的年份 */
function beijingYear(ts) {
  return new Date(ts + 8 * 3600 * 1000).getUTCFullYear()
}

/**
 * 从公告HTML中提取发布时间（页面内嵌的 displayTime 秒级时间戳）
 * 用于推断未写年份的日期，提取失败时退回当前时间
 */
function extractPublishInfo(html) {
  const match = html.match(/displayTime\\?":\s*(\d{10})/)
  if (match) {
    const timestamp = Number(match[1]) * 1000
    return { year: beijingYear(timestamp), timestamp }
  }
  const now = Date.now()
  return { year: beijingYear(now), timestamp: now }
}

/**
 * 将 "MM月DD日 HH:mm" 或 "YYYY年MM月DD日 HH:mm" 转为 UTC 时间戳(ms)（按北京时间 UTC+8 解析）
 * @param {string} timeStr 例: "07月10日 12:00" / "2027年01月01日 00:00"
 * @param {number} fallbackYear 未写年份时使用的年份
 * @returns {number|null}
 */
function parsePackTime(timeStr, fallbackYear) {
  const match = timeStr.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2})/)
  if (!match) return null
  const year = match[1] ? Number(match[1]) : fallbackYear
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  return Date.UTC(year, month - 1, day, hour - 8, minute)
}

/**
 * 解析售卖时间段 "开始 - 结束"（支持带年份/不带年份混写）
 * - 开始时间未写年份：以公告发布年份为基准，若已明显早于发布时间则顺延一年
 * - 结束时间未写年份：以开始时间所在年份为基准，若早于开始时间则顺延一年
 * @returns {{start: number|null, end: number|null}}
 */
function parseSaleTimeRange(timeStr, publishInfo) {
  const rangeMatch = timeStr.match(/((?:\d{4}年)?\d{1,2}月\d{1,2}日\s+\d{1,2}:\d{2})\s*[-~至]\s*((?:\d{4}年)?\d{1,2}月\d{1,2}日\s+\d{1,2}:\d{2})/)
  if (!rangeMatch) return {start: null, end: null}
  const startRaw = rangeMatch[1]
  const endRaw = rangeMatch[2]

  let startYear = publishInfo.year
  let start = parsePackTime(startRaw, startYear)
  if (start == null) return {start: null, end: null}
  // 未写年份且换算后已早于公告发布时间 1 天以上，视为跨年
  if (!/^\d{4}年/.test(startRaw) && start < publishInfo.timestamp - 24 * 3600 * 1000) {
    startYear += 1
    start = parsePackTime(startRaw, startYear)
  }

  let endYear = beijingYear(start)
  let end = parsePackTime(endRaw, endYear)
  if (end != null && !/^\d{4}年/.test(endRaw) && end < start) {
    endYear += 1
    end = parsePackTime(endRaw, endYear)
  }
  return {start, end}
}

/**
 * 从组合包区域内提取活动时间（全局兜底）
 * 格式: 活动时间： MM月DD日 HH:mm - MM月DD日 HH:mm
 */
function extractActivityTime(sectionHtml, publishInfo) {
  const text = sectionHtml.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
  const index = text.search(/活动时间[：:]/)
  if (index < 0) return null
  const tail = text.slice(index).replace(/^活动时间[：:]\s*/, '')
  const range = parseSaleTimeRange(tail, publishInfo)
  if (!range.start || !range.end || range.end <= range.start) return null
  return {start: range.start, end: range.end}
}

/** 北京时间当天 00:00 对应的时间戳（ms） */
function startOfBeijingToday() {
  const beijingNow = new Date(Date.now() + BEIJING_OFFSET_MS)
  return Date.UTC(beijingNow.getUTCFullYear(), beijingNow.getUTCMonth(), beijingNow.getUTCDate()) - BEIJING_OFFSET_MS
}

/**
 * 解析爬取结果并赋值packDataList（handleFetch和手动解析共用）
 */
function parsePackData(html) {
  const section = extractPackSection(html)
  const publishInfo = extractPublishInfo(html)
  const packs = parsePacksFromHtml(html)
  if (packs.length === 0) {
    // 清空旧结果，避免用户误提交上一次解析的数据
    packDataList.value = []
    unifiedStart.value = null
    unifiedEnd.value = null
    cMessage('未匹配到礼包，请确认HTML内容是否正确', 'error')
    return
  }

  // 尝试从组合包区域内提取活动时间（仅作为缺少售卖时间的礼包兜底）
  let activityTime = extractActivityTime(section, publishInfo)
  if (activityTime) {
    console.log('[parsePackData] 解析到活动时间:', new Date(activityTime.start), '~', new Date(activityTime.end))
  } else {
    console.warn('[parsePackData] 未匹配到活动时间，使用默认值')
    const start = startOfBeijingToday()
    activityTime = {
      start,
      end: start + 21 * 86400 * 1000
    }
  }

  const { start: startTimestamp, end: endTimestamp } = activityTime
  // 使用与后端风格一致的 16 位数字 ID，同一毫秒内也不会重复
  const baseId = generateNumericId()
  packDataList.value = packs.map((pack, index) => convertPackToForm(pack, index, baseId, startTimestamp, endTimestamp))

  // 顶部统一时间默认取全部礼包的最早开始/最晚结束，避免使用与礼包无关的活动时间
  const starts = packDataList.value.map(p => p.start).filter(ts => ts > 0)
  const ends = packDataList.value.map(p => p.end).filter(ts => ts > 0)
  unifiedStart.value = starts.length ? Math.min(...starts) : startTimestamp
  unifiedEnd.value = ends.length ? Math.max(...ends) : endTimestamp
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
 * 修改礼包名称：若显示名称尚未被单独修改（与礼包名称一致），则联动同步
 */
function updateOfficialName(pack, val) {
  if (pack.displayName === pack.officialName) {
    pack.displayName = val
  }
  pack.officialName = val
}

/**
 * 提交单个礼包到后端
 */
async function submitPack(pack) {
  if (submitting.value.has(pack.id)) return
  const dateError = packDateError(pack)
  if (dateError) {
    cMessage(`「${pack.officialName}」${dateError}`, 'error')
    return
  }
  if (!pack.officialName || !pack.officialName.trim()) {
    cMessage('礼包名称不能为空', 'error')
    return
  }
  if (!pack.displayName || !pack.displayName.trim()) {
    cMessage(`「${pack.officialName}」显示名称不能为空`, 'error')
    return
  }
  if (pack.price == null || !(pack.price > 0)) {
    cMessage(`「${pack.officialName}」请填写大于 0 的售卖价格`, 'error')
    return
  }
  if (!pack.imageLink || !pack.imageLink.trim()) {
    cMessage(`「${pack.officialName}」请填写图片链接`, 'error')
    return
  }

  // 组装提交数据：tags 按后端契约转为逗号分隔字符串，过滤空物品并去掉空 itemId
  const payload = {
    ...pack,
    officialName: pack.officialName.trim(),
    displayName: pack.displayName.trim(),
    price: Number(pack.price),
    imageLink: pack.imageLink.trim(),
    tags: (Array.isArray(pack.tags) ? pack.tags.join(',') : (pack.tags || '')).trim(),
    packContent: pack.packContent
        .filter(c => c.itemName && c.itemName.trim())
        .map(c => ({
          itemName: c.itemName.trim(),
          itemId: String(c.itemId || '0'),
          quantity: Number(c.quantity) || 0
        }))
  }

  submitting.value.add(pack.id)
  try {
    await packAPI.updatePack(payload)
    cMessage(`「${payload.officialName}」保存成功`)
  } catch (e) {
    cMessage(`「${payload.officialName}」保存失败: ${e?.msg || e?.message || '网络异常，请稍后重试'}`, 'error')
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

      <!-- 顶部统一设置售卖时间（强制覆盖全部礼包，慎用） -->
      <div v-if="packDataList.length > 0" class="unified-date-panel">
        <n-alert type="warning" title="慎用：统一设置会强制覆盖全部礼包日期" class="unified-date-alert">
          点击「应用到全部礼包」后，下方所有礼包的售卖开始/结束时间都会被<strong>强制改写为同一组时间</strong>，各礼包原有的独立日期将被覆盖<strong>且无法撤销</strong>。仅在确认所有礼包售卖时间完全一致时使用；个别礼包时间不同，请在下方对应礼包中单独修改。
        </n-alert>
        <div class="unified-date-row">
          <span class="unified-date-label">
            <n-icon :component="TimeOutline" :size="16" class="mr-1" />
            统一售卖时间
          </span>
          <n-date-picker
              :value="toPickerTs(unifiedStart)"
              @update:value="setUnifiedStart"
              type="datetime"
              format="yyyy-MM-dd HH:mm"
              :clearable="false"
              size="small"
              class="unified-date-picker"
              placeholder="统一开始时间"
          />
          <span class="unified-date-sep">至</span>
          <n-date-picker
              :value="toPickerTs(unifiedEnd)"
              @update:value="setUnifiedEnd"
              type="datetime"
              format="yyyy-MM-dd HH:mm"
              :clearable="false"
              size="small"
              class="unified-date-picker"
              placeholder="统一结束时间"
          />
          <n-popconfirm @positive-click="applyUnifiedDate">
            <template #trigger>
              <n-button
                  type="warning"
                  secondary
                  size="small"
                  :disabled="!!unifiedDateError"
                  style="border-radius: 4px"
              >
                应用到全部礼包
              </n-button>
            </template>
            <div class="unified-confirm-text">
              <div><strong>确认强制统一全部礼包的售卖时间？</strong></div>
              <div class="mt-1">将把全部 <strong>{{ packDataList.length }}</strong> 个礼包的售卖时间强制改为：</div>
              <div class="mt-1"><strong>{{ formatDateTime(unifiedStart) }} 至 {{ formatDateTime(unifiedEnd) }}</strong></div>
              <div class="mt-1">各礼包原有的独立日期会被覆盖且无法撤销，需逐个手动改回。请确认后再继续。</div>
            </div>
          </n-popconfirm>
        </div>
        <div v-if="unifiedDateError" class="unified-date-error">{{ unifiedDateError }}</div>
        <div v-else class="unified-date-tip">统一应用后，仍可在下方单个礼包中单独修改该礼包的售卖时间。</div>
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
            <n-input
                :value="pack.officialName"
                @update:value="val => updateOfficialName(pack, val)"
                size="small"
                class="form-field-input"
            ></n-input>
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

          <!-- 售卖时间（每个礼包可单独修改） -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">售卖开始时间</div>
            <n-date-picker
                :value="toPickerTs(pack.start)"
                @update:value="val => pack.start = fromPickerTs(val)"
                type="datetime"
                format="yyyy-MM-dd HH:mm"
                :clearable="false"
                size="small"
                class="form-field-input"
                style="width: 100%"
                placeholder="选择售卖开始时间"
            ></n-date-picker>
          </div>
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">售卖结束时间</div>
            <n-date-picker
                :value="toPickerTs(pack.end)"
                @update:value="val => pack.end = fromPickerTs(val)"
                type="datetime"
                format="yyyy-MM-dd HH:mm"
                :clearable="false"
                size="small"
                class="form-field-input"
                style="width: 100%"
                placeholder="选择售卖结束时间"
            ></n-date-picker>
          </div>
          <div v-if="packDateError(pack)" class="pack-grid-col-12 pack-time-error">
            {{ packDateError(pack) }}
          </div>

          <!-- 标签 -->
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">标签</div>
            <n-input
                v-model:value="pack.tags"
                size="small"
                placeholder="多个标签用英文逗号分隔，如 activity,lmd"
                class="form-field-input"
            ></n-input>
          </div>
          <div class="pack-grid-col-12 d-flex align-center form-field-row">
            <div class="form-field-label">备注</div>
            <n-input v-model:value="pack.note" size="small" class="form-field-input"></n-input>
          </div>
        </div>

        <!-- 抽卡资源区域（使用普通区块，避免嵌套 n-card 造成样式层级冲突） -->
        <div class="pack-section mt-4">
          <div class="pack-section-header">
            <div class="pack-section-title">
              <n-icon :component="TicketOutline" :size="18" class="mr-1"></n-icon>
              抽卡资源
            </div>
          </div>
          <div class="pack-section-body">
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
          </div>
        </div>

        <!-- 其他物品 -->
        <div class="pack-section mt-4">
          <div class="pack-section-header">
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
          </div>
          <div class="pack-section-body">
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
          </div>
        </div>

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

/* 顶部统一设置售卖时间 */
.unified-date-panel {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid rgb(var(--v-theme-warning));
  border-radius: 6px;
  background: rgba(227, 115, 24, 0.04);
}

.unified-date-alert {
  margin-bottom: 12px;
}

.unified-date-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-left: 8px;
}

.unified-date-label {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface-variant));
  white-space: nowrap;
  margin-right: 4px;
}

.unified-date-picker {
  width: 190px;
}

.unified-date-sep {
  font-size: 13px;
  color: rgb(var(--v-theme-on-surface-variant));
}

.unified-date-error {
  margin-top: 8px;
  padding-left: 8px;
  font-size: 12px;
  color: rgb(var(--v-theme-error));
}

.unified-date-tip {
  margin-top: 8px;
  padding-left: 8px;
  font-size: 12px;
  color: rgb(var(--v-theme-on-surface-variant));
}

.unified-confirm-text {
  font-size: 13px;
  line-height: 1.6;
  max-width: 260px;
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
  min-width: 0;
}

.pack-time-error {
  padding-left: 112px;
  font-size: 12px;
  line-height: 1.4;
  color: rgb(var(--v-theme-error));
}

.pack-edit-body {
  background: transparent;
}

.pack-section {
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  padding: 12px 16px;

  .pack-section-header {
    display: flex;
    align-items: center;
    margin-bottom: 12px;
  }

  .pack-section-title {
    display: flex;
    align-items: center;
    width: 100%;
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
