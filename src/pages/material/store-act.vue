<script setup>
import {onMounted, ref, watch} from 'vue'
import {NButton, NCard, NDatePicker, NInput, NInputNumber, NModal, NSelect, NTag} from 'naive-ui'
import '/src/assets/css/store.scss'
import stageApi from "/src/api/arknights/stage.js";
import ItemImage from "/src/components/sprite/ItemImage.vue";
import deepClone from "/src/utils/deepClone.js";
import {cMessage} from "/src/utils/message.js";
import {compressImage, getDataUrl} from "/src/utils/fileConversion.js";
import imageAPI from "/src/api/image.js";
import STORE_TEMPLATE from '/src/static/store_template.json'
import itemInfo from "/src/static/item_info.json";
import {dateFormat} from "/src/utils/dateUtil.js";
import {generateId} from "/src/utils/generateId.js";

//商店历史数据
let actStoreHistoryMap = ref({})
let actNameMenu = ref([])

//获取商店历史数据
function getActStoreHistory() {
  stageApi.getActStoreHistory().then(response => {
    for (const item of response.data) {
      actStoreHistoryMap.value[item.actName] = item
      actNameMenu.value.push(item.actName)
    }
  })
}


let selectedActName = ref('')

function chooseHistoryData() {
  const data = actStoreHistoryMap.value[selectedActName.value];
  const {actName, actPPRBase, actPPRStair, actTagArea, actStore, endTime} = data
  storePPRFrom.value.actName = actName
  storePPRFrom.value.actPPRBase = actPPRBase
  storePPRFrom.value.actPPRStair = actPPRStair
  storePPRFrom.value.actTagArea = actTagArea
  storePPRFrom.value.endTime = endTime

  for (const item of actStore) {
    item.index = generateId()

  }
  storePPRFrom.value.actStore = actStore.sort((a, b) => a.itemArea - b.itemArea)
}


let itemMap = ref({})

let itemCollect = ref([])


function getItemList() {
  itemCollect.value = []
  for (const item of itemInfo) {
    if (item.groupId < 50) {
      if (!itemCollect.value[item.groupId]) {
        itemCollect.value[item.groupId] = []
      }
      itemCollect.value[item.groupId].push(item)
    }
  }

}


let storePPRFrom = ref({actStore: []})

function chooseStoreTemplate(template) {
  console.log(STORE_TEMPLATE[template])
  storePPRFrom.value = STORE_TEMPLATE[template]
}

function getTagRankColor(rank) {
  if (rank === '5' || rank === 5) {
    return 'orange'
  }
  if (rank === '4' || rank === 4) {
    return 'purple'
  }
}


/**
 *更新标签
 */
function addTag() {
  if (!storePPRFrom.value.actTagArea) {
    storePPRFrom.value.actTagArea = []
  }
  storePPRFrom.value.actTagArea.push(deepClone(newTag.value))
}


let newTag = ref({
  tagText: '这是一个新tag',
  tagRank: 5
})

function deleteTag(tag) {
  storePPRFrom.value.actTagArea = storePPRFrom.value.actTagArea.filter(e => e.tagText !== tag)
}

let newGood = ref({
  itemValue: 0.75,
  itemArea: 3,
  itemId: "4003",
  itemName: "合成玉",
  itemPrice: 6,
  itemQuantity: 1,
  status: true
})


function getGoodPPR(good) {

  const {itemQuantity, itemPrice, itemId} = good
  const itemValue = itemMap.value[itemId]
  if (!itemValue) {
    return
  }
  return (itemValue.itemValue * itemQuantity / itemPrice).toFixed(2)
}

function insertGood() {
  newGood.value.index = generateId()
  for (const item of storePPRFrom.value.actStore) {
    if (item.itemId === newGood.value.itemId) {
      cMessage("重复了！", 'error')

    }
  }
  storePPRFrom.value.actStore.push(deepClone(newGood.value))
  storePPRFrom.value.actStore.sort((a, b) => {
    if (a.itemArea - b.itemArea) {
      return a.itemArea - b.itemArea
    }
    return a.itemPrice - b.itemPrice
  })
}

let insertGoodDialog = ref(false)

function deleteGood(index) {
  storePPRFrom.value.actStore = storePPRFrom.value.actStore.filter(e => e.index !== index)
}

function chooseGood(item) {
  const {itemId, itemName, itemValue} = item
  if(updateItemFlag){

    for (const item of storePPRFrom.value.actStore) {
      if (item.index === updateItemIndex) {

        item.itemId = itemId
        item.itemName = itemName
      }
    }
  }else {
    newGood.value.itemId = itemId
    newGood.value.itemName = itemName
    newGood.value.itemValue = itemValue
  }
  updateItemFlag = false
  insertGoodDialog.value = false

}

let updateItemIndex = '114514'
let updateItemFlag = false

function updateItem(index) {
  updateItemIndex = index;
  updateItemFlag = true
  insertGoodDialog.value = true
}


let imageDataUrl = ref('')
let imageFile = ref('')
let uploadImageAction = ref(false)

function fileToDataUrl() {
  const htmlInputElement = document.getElementById("fileInput114");
  if (htmlInputElement.files) {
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
  const htmlInputElement = document.getElementById("fileInput114");
  htmlInputElement.click()
}


/**
 * 更新商店性价比
 */
function updateActStore() {

  //如果有上传图片的动作，则先进行图片上传操作
  if (uploadImageAction.value) {

    //创建一个表单
    let formData = new FormData();
    //文件和文件名写入表单
    formData.append('file', imageFile.value);
    formData.append('imageName', storePPRFrom.value.actName);
    //等待文件上传执行成功
    imageAPI.uploadImage(formData)
    //将上传图片动作标记设为未读取
    uploadImageAction.value = false
  }

  storePPRFrom.value.endTime = storePPRFrom.value.endTime + 60 * 60 * 4 * 1000
  stageApi.updateActStore(storePPRFrom.value).then(response => {
    cMessage('更新成功')
  })
}

onMounted(() => {
  getItemList()
  getActStoreHistory()

  const htmlInputElement = document.getElementById("fileInput114");
  // 添加一个事件监听器来监听文件选择的变化
  htmlInputElement.addEventListener('change', fileToDataUrl);
})

let debugText = ref()


function reloadingLastData() {
  const item = localStorage.getItem('lastStoreData');
  if (item) {
    storePPRFrom.value = JSON.parse(item)
  }
}




function saveTempData() {
  let clone = deepClone(storePPRFrom.value);
  localStorage.setItem("lastStoreData", JSON.stringify(clone))
}


watch(() => storePPRFrom.value, () => {

  let clone = deepClone(storePPRFrom.value);
  let index = 10001;
  let actStore = []
  for (let item of clone.actStore) {
    index++
    const {itemId, itemName, itemValue, itemArea, itemPrice, itemQuantity} = item
    const itemVO = {
      itemId: itemId,
      itemName: itemName,
      itemValue: itemValue,
      itemArea: itemArea,
      itemPrice: itemPrice,
      itemQuantity: itemQuantity,
      index: index
    }
    actStore.push(itemVO)
  }

  clone.endDateText = dateFormat(clone.endTime, 'yyyy-MM-dd HH:mm:ss')

  clone.actStore = actStore

  debugText.value = JSON.stringify(clone)
}, {
  deep: true,
})

// setInterval(() => {
//
//   let clone = deepClone(storePPRFrom.value);
//   let index = 10001;
//   let actStore = []
//   for (let item of clone.actStore) {
//     index++
//     const {itemId, itemName, itemValue, itemArea, itemPrice, itemQuantity} = item
//     const itemVO = {
//       itemId: itemId,
//       itemName: itemName,
//       itemValue: itemValue,
//       itemArea: itemArea,
//       itemPrice: itemPrice,
//       itemQuantity: itemQuantity,
//       index: index
//     }
//     actStore.push(itemVO)
//   }
//
//   clone.endDateText = dateFormat(clone.endTime,'yyyy-MM-dd HH:mm:ss')
//
//   clone.actStore = actStore
//
//   debugText.value = JSON.stringify(clone)
//
//
// }, 1000);


</script>

<template>
  <div class="store-act-edit">
    <n-card class="store-card" style="max-width: 1000px">
      <div class="store-list-item">
        <div class="flex align-center">
          <div class="input-label">导入历史数据</div>
          <n-select v-model:value="selectedActName"
                    :options="actNameMenu.map(name => ({label: name, value: name}))"
                    size="small"
                    style="flex: 1"
                    @update:value="chooseHistoryData()"/>
        </div>
      </div>
      <div class="store-list-item">
        <div class="flex flex-wrap align-center">
          <div class="input-label">选择商店模板</div>
          <n-button type="primary" class="m-8" @click="chooseStoreTemplate('SideStory')">SideStory模板</n-button>
          <n-button type="primary" class="m-8" @click="chooseStoreTemplate('ContingencyContract')">危机合约模板</n-button>
          <n-button type="primary" class="m-8" @click="chooseStoreTemplate('SideStoryMini')">故事集模板</n-button>
          <n-button type="primary" @click="reloadingLastData()">找回临时数据</n-button>
          <n-button type="primary" @click="saveTempData()">保存临时数据</n-button>
        </div>
      </div>
      <div class="store-list-item">
        <div class="flex align-center">
          <div class="input-label">当期活动名称</div>
          <n-input v-model:value="storePPRFrom.actName" size="small" style="flex: 1"/>
        </div>
      </div>
      <div class="store-list-item">
        <div class="flex align-center">
          <div class="input-label">活动结束时间</div>
          <div class="spacer-16"></div>
          <n-date-picker v-model:value="storePPRFrom.endTime" type="date"></n-date-picker>
        </div>
      </div>
      <div class="store-list-item">
        <div class="flex align-center">
          <div class="input-label">性价比基准</div>
          <n-input-number v-model:value="storePPRFrom.actPPRBase" size="small" style="flex: 1"/>
        </div>
      </div>
      <div class="store-list-item">
        <div class="flex align-center">
          <div class="input-label">性价比阶梯</div>
          <n-input-number v-model:value="storePPRFrom.actPPRStair" size="small" style="flex: 1"/>
        </div>
      </div>

      <div class="store-list-item">
        <n-tag type="error" class="m-4">如果是新增商店数据，必须先选择一张对应的商店背景图片</n-tag>
        <div class="flex align-center">
          <div class="pack-form-label">礼包图片</div>
          <div class="spacer-12"></div>
          <input type="file" id="fileInput114" style="display: none">
          <img :src='imageDataUrl' alt="11111" style="height: 100px;display: block">
          <n-button type="primary" class="m-4" @click="chooseImage">选择本地图片</n-button>
        </div>
        <n-tag type="primary" :bordered="false">当前选择文件：{{ imageFile.name }}</n-tag>

      </div>

      <div class="store-list-item">
        <div class="font-bold">商店标签</div>
        <n-tag v-for="(tag,index) in storePPRFrom.actTagArea" :key="index" class="m-4"
               closable
               @close="deleteTag(tag.tagText)"
               :color="getTagRankColor(tag.tagRank) ? {color: getTagRankColor(tag.tagRank), textColor: '#fff'} : undefined">
          {{ tag.tagText }}
        </n-tag>
        <div class="flex align-center" style="margin: 8px 0">
          <n-input v-model:value="newTag.tagText" size="small" style="flex: 1"/>
          <n-select v-model:value="newTag.tagRank" size="small" style="width: 120px; margin: 0 8px"
                    :options="[5, 4].map(v => ({label: String(v), value: v}))"/>
          <n-button type="primary" secondary @click="addTag">新增标签</n-button>
        </div>
      </div>

      <div class="store-list-item">
        <div class="font-bold">材料信息</div>

        <n-tag type="warning" class="m-4">点击第一行的材料图标选择材料</n-tag>
        <table class="good-table">
            <thead>
            <tr>
              <th>索引</th>
              <th>材料</th>
              <th>名称</th>
              <th>售价</th>
              <th>单次兑换数量</th>
              <th>展示区域</th>
              <th>性价比</th>
              <th>操作</th>
            </tr>
            </thead>
            <thead>
            <tr>
              <th></th>
              <th>
                <ItemImage :item-id="newGood.itemId" :size="50" @click="insertGoodDialog = true"></ItemImage>
              </th>
              <th>
                {{ newGood.itemName }}
              </th>
              <th>
                <n-input-number
                    size="small"
                    v-model:value="newGood.itemPrice"
                >
                </n-input-number>
              </th>
              <th>
                <n-input-number
                    size="small"
                    v-model:value="newGood.itemQuantity"
                >
                </n-input-number>
              </th>
              <th>
                <n-input-number
                    size="small"
                    v-model:value="newGood.itemArea"
                >
                </n-input-number>
              </th>
              <th></th>
              <th>
                <n-button type="primary" @click="insertGood()">新增物品</n-button>
              </th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="(good,index) in storePPRFrom.actStore" :key="index">
              <td>
                {{ good.index }}
              </td>
              <td>
                <ItemImage :item-id="good.itemId" :size="50" @click="updateItem(good.index)"></ItemImage>
              </td>
              <td>
                {{ good.itemName }}
              </td>
              <td>
                <n-input-number
                    size="small"
                    v-model:value="good.itemPrice">
                </n-input-number>
              </td>
              <td>
                <n-input-number
                    size="small"
                    v-model:value="good.itemQuantity"
                >
                </n-input-number>
              </td>
              <td>
                <n-input-number
                    size="small"
                    v-model:value="good.itemArea">
                </n-input-number>
              </td>
              <td>{{ getGoodPPR(good) }}</td>
              <td>
                <n-button type="error" @click="deleteGood(good.index)">删除</n-button>
              </td>
            </tr>
            </tbody>
          </table>
      </div>
      <div class="store-list-item">
        <n-button type="primary" @click="updateActStore">更新商店性价比数据</n-button>
      </div>

    </n-card>

    <n-input type="textarea" v-model:value="debugText" placeholder="调试输出"></n-input>

    <n-modal v-model:show="insertGoodDialog" preset="card" title="新增材料" style="width: 600px; max-width: 90vw">
      <div v-for="(group,index) in itemCollect" v-show="group" :key="index">
        <div class="flex flex-wrap" :class="`item-collect-bg-color-${6-index}`">
          <ItemImage :item-id="item.itemId" v-for="item in group" :size="50"
                     @click="chooseGood(item)"></ItemImage>
        </div>
      </div>
    </n-modal>
  </div>
</template>

<style scoped lang="scss">
.store-act-edit {
  max-width: 1100px;
}

.store-card {
  border-radius: 6px;
}

.store-list-item {
  padding: 8px 0;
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

.input-label {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  min-width: 100px;
}
</style>


