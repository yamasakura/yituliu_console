<script setup>
import packAPI from "/src/api/arknights/pack.js";
import '/src/assets/css/pack.scss'
import {h, onMounted, ref} from "vue";
import {dateFormat} from "/src/utils/dateUtil.js";
import {cMessage} from "/src/custom/message.js";
import {useRouter} from "vue-router";
// naive-ui 组件
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NDatePicker,
  NIcon,
  NInput,
  NInputNumber,
  NList,
  NListItem,
  NModal,
  NSelect,
  NTable
} from 'naive-ui'
// naive-ui 配套图标
import {AddOutline} from '@vicons/ionicons5'
import ItemImage from "/src/components/sprite/ItemImage.vue";
import CUSTOM_ITEM_INFO from "/src/static/custom_item_info.json";

import itemInfo from '/src/static/item_info.json'
import deepClone from "/src/utils/deepClone.js";
import {generateId, generateNumericId} from "/src/utils/generateId.js";
import {compressImage, getDataUrl} from "../../utils/fileConversion.js";
import imageAPI from "../../api/image.js";
import {arrayToString, stringToArray} from "../../utils/stringUtils.js";

const router = useRouter();

//礼包类型表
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

const packTagTable = [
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


//礼包表格列配置（n-data-table 配置式 columns）
const headers = [
  {title: '官方名称', key: 'officialName'},
  {title: '价格', key: 'price', sorter: 'default'},
  {title: '类型', key: 'saleType', sorter: 'default'},
  {title: '下架时间', key: 'end', sorter: 'default', render: (row) => row.end ? dateFormat(row.end) : '-'},
  {
    title: '礼包图片',
    key: 'image',
    render: (row) => h('img', {src: row.imageLink ? getImageLink(row.imageLink) : '', alt: '', style: 'height: 80px'})
  },
  {title: '描述', key: 'note', sorter: 'default'},
  {title: '标签', key: 'tags'},
  {
    title: '操作',
    key: 'actions',
    render: (row) => h('div', {class: 'flex'}, [
      h(NButton, {type: 'primary', onClick: () => editPack(row)}, {default: () => '编辑'}),
      h(NButton, {
        type: 'error',
        onClick: () => {
          deletePackDialog.value = true
          deletePack.value = row
        }
      }, {default: () => '删除'})
    ])
  }
]


let displayPackList = ref([])
let packList = ref([])
let packMap = ref(new Map())

//从服务器获取所有礼包
function getPackList() {
  packAPI.getPackList().then(response => {
    packList.value = response.data
    packMap.value = new Map()

    for (const item of response.data) {
      packMap.value.set(item.id, item)
    }
    // console.log(packMap.value)
    filterPack()
  }).catch(() => {})
}

let selectedPackType = ref(['activity'])

//根据礼包类型过滤礼包
function filterPack() {
  displayPackList.value = []
  for (const pack of packList.value) {
    const {saleType, saleStatus} = pack
    if (selectedPackType.value) {
      if (selectedPackType.value.indexOf(saleType) < 0) {
        continue
      }
    }
    displayPackList.value.push(pack)
  }
  displayPackList.value.sort((a, b) => b.end - a.end)
}


function getImageLink(link) {
  return 'https://cos.yituliu.cn/' + link;
}

//删除礼包
function deletePackInfoById(id) {
  packAPI.deletePackInfoById(id).then(response => {
    cMessage(response.data)
    deletePackDialog.value = false
    getPackList()
  })
}


let packTemplate = {
  id: '',
  officialName: "新人适应补给包",
  displayName: "新人适应补给包",
  price: 6,
  saleType: "activity",
  tags: [],
  imageName: "新人适应补给包.jpg",
  gachaTicket: 0,
  tenGachaTicket: 0,
  originium: 0,
  orundum: 0,
  packContent: [],
  start: 1685894400000,
  end: 4102329600000,
  note: ""
}

const editPackDialog = ref(false)
const editPackId = ref('')
let packInfoForm = ref(deepClone(packTemplate))

/**
 * 编辑礼包
 * @param pack
 */
function editPack(pack) {
  // router.push({
  //   name: 'EditPack',
  //   query: {
  //     packId: id,
  //     action: '更新'
  //   }
  // })
  if (!pack) return
  editPackDialog.value = true

  editPackId.value = pack.id
  packInfoForm.value = deepClone(pack)
  const rawTags = Array.isArray(pack.tags) ? pack.tags.join(',') : pack.tags
  packInfoForm.value.tags = stringToArray(rawTags)
  // 从克隆后的表单对象取 packContent 并生成前端 key，避免直接修改列表原始数据
  packInfoForm.value.packContent = (packInfoForm.value.packContent || []).map(item => ({
    ...item,
    index: generateId()
  }))

  imageFile.value = ''
  uploadImageAction.value = false
  imageDataUrl.value = pack.imageLink ? `https://cos.yituliu.cn/${pack.imageLink}` : ''
}

function createPack() {
  editPackDialog.value = true
  editPackId.value = generateNumericId()
  packInfoForm.value = deepClone(packTemplate)
  packInfoForm.value.id = editPackId.value
  packInfoForm.value.officialName = '新礼包'
  packInfoForm.value.displayName = '新礼包'
  packInfoForm.value.tags = []
  packInfoForm.value.packContent = []
  imageDataUrl.value = ''
  imageFile.value = ''
  uploadImageAction.value = false
  const htmlInputElement = document.getElementById('fileInput')
  if (htmlInputElement) htmlInputElement.value = ''
}

const deletePack = ref({})
const deletePackDialog = ref(false)







let itemTableDialog = ref(false)
let itemCollect = ref([])

for (const item of itemInfo) {
  if (item.groupId < 50) {
    if (!itemCollect.value[item.groupId]) {
      itemCollect.value[item.groupId] = []
    }
    itemCollect.value[item.groupId].push(item)
  }
}

let packContentItem = ref({itemName: '龙门币', itemId: '4001', quantity: 100000})

function chooseItem(item) {
  const {itemId, itemName} = item
  packContentItem.value.itemId = itemId
  packContentItem.value.itemName = itemName
  itemTableDialog.value = false
}

function deletePackContent(index) {
  if (!index) {
    return
  }
  packInfoForm.value.packContent = packInfoForm.value.packContent.filter(e => e.index !== index)
}


/**
 * 新增礼包物品
 */
function insertPackContent() {
  if (!packInfoForm.value.packContent) {
    packInfoForm.value.packContent = []
  }
  // 给礼包物品赋予一个唯一id
  packContentItem.value.index = generateId()

  packInfoForm.value.packContent.push(deepClone(packContentItem.value))
}


let imageDataUrl = ref('')
let imageFile = ref('')
let uploadImageAction = ref(false)

/**
 * 将文件转为dataUrl方便预览
 */
function fileToDataUrl() {
  const htmlInputElement = document.getElementById("fileInput");
  if (htmlInputElement.files && htmlInputElement.files.length > 0) {
    const file = htmlInputElement.files[0]
    compressImage(file).then(compressedFile => {
      imageFile.value = compressedFile
      getDataUrl(compressedFile).then(dataUrl => {
        uploadImageAction.value = true
        imageDataUrl.value = dataUrl
      })
    });

  }
}


function chooseImage() {
  const htmlInputElement = document.getElementById("fileInput");
  htmlInputElement.click()
}


function checkInput() {
  if (!packInfoForm.value.originium) {
    packInfoForm.value.originium = 0
  }
  if (!packInfoForm.value.orundum) {
    packInfoForm.value.orundum = 0
  }
  if (!packInfoForm.value.gachaTicket) {
    packInfoForm.value.gachaTicket = 0
  }
  if (!packInfoForm.value.tenGachaTicket) {
    packInfoForm.value.tenGachaTicket = 0
  }
}


/** 保存中状态（防止重复提交） */
const saving = ref(false)

/**
 * 保存/另存礼包
 * @param newFlag true=另存为新礼包（生成新 ID），false=更新当前礼包
 */
async function uploadPackInfo(newFlag) {
  if (saving.value) return
  if (!packInfoForm.value.officialName || !packInfoForm.value.officialName.trim()) {
    cMessage('礼包名称不能为空', 'error')
    return
  }
  saving.value = true
  try {
    // 如果有上传图片的动作，先等待图片上传完成再保存礼包
    if (uploadImageAction.value) {
      if (!imageFile.value) {
        cMessage('请选择要上传的图片', 'error')
        return
      }
      const formData = new FormData()
      formData.append('file', imageFile.value)
      formData.append('imageName', packInfoForm.value.officialName)
      await imageAPI.uploadImage(formData)
      uploadImageAction.value = false
    }

    checkInput()
    // 组装提交数据，不直接修改表单：tags 按后端契约转为逗号分隔字符串
    const payload = deepClone(packInfoForm.value)
    payload.id = newFlag ? generateNumericId() : editPackId.value
    payload.displayName = payload.officialName
    payload.tags = arrayToString(Array.isArray(payload.tags) ? payload.tags : stringToArray(payload.tags))
    payload.packContent = (payload.packContent || []).map(({index, ...rest}) => rest)

    await packAPI.updatePack(payload)
    cMessage(newFlag ? '新礼包保存成功' : '上传成功')
    editPackDialog.value = false
    getPackList()
  } catch (e) {
    cMessage(`保存失败: ${e?.msg || e?.message || '网络异常，请稍后重试'}`, 'error')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  getPackList()

  const htmlInputElement = document.getElementById("fileInput");

  // 添加一个事件监听器来监听文件选择的变化
  htmlInputElement.addEventListener('change', fileToDataUrl);
})

</script>

<template>
  <div class="pack">

    <!-- 礼包类型筛选 -->
    <n-card class="filter-card">
      <div class="py-3">
        <div class="flex justify-between flex-wrap justify-center align-center">
          <div class="flex flex-wrap align-center">
            <div class="font-bold mr-4">礼包类型</div>
            <n-checkbox-group v-model:value="selectedPackType" @update:value="filterPack()"
                              style="display: inline-flex; flex-wrap: wrap; align-items: center;">
              <n-checkbox v-for="item in packTypeTable" :label="item.label" :value="item.value" class="mr-2"/>
            </n-checkbox-group>
          </div>
          <n-button type="primary" rounded @click="createPack()">
            <template #icon>
              <n-icon :component="AddOutline"/>
            </template>
            新增礼包
          </n-button>
        </div>
      </div>
    </n-card>

    <n-card class="m-a">
      <n-data-table
          :columns="headers"
          :data="displayPackList"
          :bordered="false"
      />
    </n-card>

    <n-modal v-model:show="editPackDialog" preset="card" class="pack-edit-dialog" style="width: 800px" :bordered="false" :closable="false">
      <table class="pack-edit-from">
        <tbody>
        <tr>
          <td class="pack-edit-from-label">
            礼包名称
          </td>
          <td colspan="2">
            <n-input v-model:value="packInfoForm.officialName"/>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            售卖价格
          </td>
          <td colspan="2">
            <n-input-number v-model:value="packInfoForm.price" :show-button="false" style="width: 100%"/>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            售卖类型
          </td>
          <td colspan="2">
            <n-select v-model:value="packInfoForm.saleType" :options="packTagTable"/>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            售卖时间
          </td>
          <td>
            <div class="flex align-center">
              <n-date-picker v-model:value="packInfoForm.start" type="date"></n-date-picker>
              <span class="p-4">至</span>
              <n-date-picker v-model:value="packInfoForm.end" type="date"></n-date-picker>
            </div>
          </td>
          <td>
            <div style="width: 200px">
              <n-button size="small" type="primary" class="m-4" @click="packInfoForm.start=Date.now()">售卖开始时间（今日）</n-button>
              <n-button size="small" type="primary" class="m-4"
                        @click="packInfoForm.end=(packInfoForm.start+60*60*24*14*1000)">售卖结束时间（14日后）</n-button>
              <n-button size="small" type="primary" class="m-4"
                        @click="packInfoForm.end=(packInfoForm.start+60*60*24*21*1000)">售卖结束时间（21日后）</n-button>
              <n-button size="small" type="primary" class="m-4"
                        @click="packInfoForm.end=(packInfoForm.start+60*60*24*28*1000)">售卖结束时间（28日后）</n-button>
            </div>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            礼包描述
          </td>
          <td colspan="2">
            <n-input v-model:value="packInfoForm.note" type="textarea"/>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            礼包Tag
          </td>
          <td colspan="2">
            <n-select v-model:value="packInfoForm.tags" :options="packTagTable" multiple/>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            礼包图片
          </td>
          <td colspan="2">
            <img :src='imageDataUrl' alt="" style="height: 100px;display: block">
            <n-button type="primary" class="m-4" @click="chooseImage">选择本地图片</n-button>

          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            抽卡资源
          </td>
          <td colspan="2">
            <n-card class="m-8-0" :bordered="false">
              <n-table :bordered="false" :single-line="false">
                <tbody>
                <tr>
                  <td>
                    <ItemImage item-id="4003" size="50"></ItemImage>
                  </td>
                  <td>
                    <n-input-number v-model:value="packInfoForm.orundum" :show-button="false" style="width: 100%"/>
                  </td>
                </tr>
                <tr>
                  <td>
                    <ItemImage item-id="4002" size="50"></ItemImage>
                  </td>
                  <td>
                    <n-input-number v-model:value="packInfoForm.originium" :show-button="false" style="width: 100%"/>
                  </td>
                </tr>
                <tr>
                  <td>
                    <ItemImage item-id="7003" size="50"></ItemImage>
                  </td>
                  <td>
                    <n-input-number v-model:value="packInfoForm.gachaTicket" :show-button="false" style="width: 100%"/>
                  </td>
                </tr>
                <tr>
                  <td>
                    <ItemImage item-id="7004" size="50"></ItemImage>
                  </td>
                  <td>
                    <n-input-number v-model:value="packInfoForm.tenGachaTicket" :show-button="false" style="width: 100%"/>
                  </td>
                </tr>
                </tbody>
              </n-table>
            </n-card>
          </td>
        </tr>
        <tr>
          <td class="pack-edit-from-label">
            其他物品
          </td>
          <td colspan="2">
            <n-card class="m-8-0" :bordered="false">
              <div class="flex align-center">
                <n-button type="primary" @click="itemTableDialog=true">选择材料</n-button>
                <ItemImage :item-id="packContentItem.itemId" size="50" class="m-0-8"></ItemImage>
                <div class="m-0-8">{{ packContentItem.itemName }}</div>
                <n-input-number v-model:value="packContentItem.quantity" :show-button="false"
                                style="width: 150px" class="m-0-8"/>
                <n-button type="primary" @click="insertPackContent()">新增物品</n-button>
              </div>
            </n-card>
            <n-card class="m-8-0" :bordered="false">
              <n-table class="good-table" :bordered="false" :single-line="false">
                <thead>
                <tr>
                  <th>材料</th>
                  <th>名称</th>
                  <th>数量</th>
                  <th>操作</th>
                </tr>
                </thead>
                <tbody>
                <tr v-for="item in packInfoForm.packContent" :key="item.index">
                  <td>
                    <ItemImage :item-id="item.itemId" size="50" ></ItemImage>
                  </td>
                  <td>{{ item.itemName }}</td>
                  <td>
                    <n-input-number v-model:value="item.quantity" :show-button="false" style="width: 150px"/>
                  </td>
                  <td>
                    <n-button type="error" @click="deletePackContent(item.index)">删除</n-button>
                  </td>
                </tr>
                </tbody>
              </n-table>
            </n-card>
          </td>
        </tr>
        </tbody>
      </table>
      <div class="flex justify-center">
        <n-button type="success" class="m-8" :loading="saving" :disabled="saving" @click="uploadPackInfo(false)">更新礼包信息</n-button>
        <n-button type="primary" class="m-8" :loading="saving" :disabled="saving" @click="uploadPackInfo(true)">另存为新礼包</n-button>
        <n-button class="m-8" :disabled="saving" @click="editPackDialog=false">取消</n-button>
      </div>

    </n-modal>


    <n-modal v-model:show="itemTableDialog" preset="card" style="width: 800px" :bordered="false" :closable="false">
      <n-list>
        <n-list-item v-for="(group, groupIndex) in itemCollect" :key="groupIndex" v-show="group">
          <div class="flex flex-wrap">
            <ItemImage :item-id="item.itemId" v-for="(item, itemIndex) in group" :key="item.itemId || itemIndex" size="50"
                       @click="chooseItem(item)"></ItemImage>
          </div>
        </n-list-item>
        <n-list-item>
          <n-table class="table-striped" :bordered="false" :single-line="false">
            <thead>
            <tr>
              <th>
                材料
              </th>
              <th>
                名称
              </th>
              <th>
                描述
              </th>
              <th>
                选择
              </th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="(item,itemId) in CUSTOM_ITEM_INFO" :key="itemId">
              <ItemImage :item-id="item.itemId" size="50" ></ItemImage>
              <td>
                {{ item.itemName }}
              </td>
              <td>
                {{ item.description }}
              </td>
              <td>
                <n-button type="primary" @click="chooseItem(item)">添加</n-button>
              </td>
            </tr>
            </tbody>
          </n-table>

        </n-list-item>
      </n-list>
    </n-modal>

    <n-modal v-model:show="deletePackDialog" preset="card" style="width: 400px" :bordered="false" :closable="false">
      <n-alert type="error" class="m-12">是否删除礼包——{{ deletePack.officialName }}</n-alert>
      <div class="flex m-20-a">
        <n-button type="error" class="m-8" @click="deletePackInfoById(deletePack.id)">确认</n-button>
        <n-button type="primary" class="m-8" @click="deletePackDialog=false">取消</n-button>
      </div>
    </n-modal>


    <input type="file" id="fileInput" style="display: none">
  </div>
</template>

<style scoped lang="scss">
.filter-card {
  margin-bottom: 20px;
  border-radius: 6px;
}

.pack-edit-from-label {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  white-space: nowrap;
  padding-right: 16px;
  width: 100px;
}

.pack-edit-from {
  :deep(td) {
    padding: 6px 4px;
  }
}

.good-table {
  :deep(th) {
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    padding: 8px 12px !important;
  }

  :deep(td) {
    vertical-align: middle;
    padding: 6px 12px !important;
  }
}
</style>