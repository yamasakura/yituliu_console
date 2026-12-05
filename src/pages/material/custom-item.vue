<script setup>
import {onMounted, ref} from "vue";
import packAPI from '/src/api/arknights/pack.js'
import {cMessage} from "../../custom/message.js";
import ItemImage from "../../components/sprite/ItemImage.vue";
import {NButton, NCard, NInput, NInputNumber, NModal} from 'naive-ui'


let itemList = ref([])

function getItemList() {
  packAPI.getItemList().then(response => {
    itemList.value = response.data
  })
}

let newItem = ref({
  itemId: "114514",
  itemName: "自定义材料",
  itemValue: 114.514,
  combination: ["4001", "30013"],
  groupId: "自定义",
  description: "",
})

let itemCombinationDialog = ref(false)


function saveOrUpdateItem(item) {
  packAPI.saveOrUpdateItem(item).then(response => {
    cMessage('更新成功')
    for (const index in itemList.value) {
      const item = itemList.value[index]
      if (item.itemId === response.data.itemId) {
        itemList.value[index] = response.data
        return;
      }
    }
    itemList.value.unshift(response.data)
  })
}

function deleteItem(itemId) {
  packAPI.deleteItem(itemId).then(response => {
    itemList.value = itemList.value.filter(e => e.itemId !== itemId)
    cMessage("删除成功")
  })
}

function editItem(item){

}


onMounted(() => {
  getItemList()
})

const headers = [
  {title: '材料id', align: 'start', sortable: false, key: 'id'},
  {title: '材料名称', align: 'start', sortable: false, key: 'name'},
  {title: '材料价值', align: 'start', sortable: true, key: 'value'},
  {title: '操作', align: 'start', sortable: false, key: 'actions'}
]

</script>
<template>

  <n-card>
    <table class="custom-table">
      <thead>
      <tr>
        <th>材料id</th>
        <th>材料名称</th>
        <th>材料价值</th>
        <th>材料组合</th>
        <th>分组</th>
        <th>描述</th>
        <th>操作</th>
      </tr>
      </thead>

      <thead>
      <tr>
        <th>{{ newItem.itemId }}</th>
        <th>
          <n-input
              size="small"
              v-model:value="newItem.itemName"
              placeholder="材料名称"
              style="width: 150px"
          ></n-input>
        </th>
        <th>
          <n-input-number
              size="small"
              v-model:value="newItem.itemValue"
              style="width: 150px"
          ></n-input-number>
        </th>
        <th>
          <div class="flex flex-wrap">
            <ItemImage v-for="c in  newItem.combination" :item-id="c">

            </ItemImage>
          </div>

        </th>
        <th>
          <n-input
              size="small"
              v-model:value="newItem.groupId"
              style="width: 150px"
          ></n-input>
        </th>
        <th>
          <n-input
              size="small"
              v-model:value="newItem.description"
          ></n-input>
        </th>
        <th>
          <n-button type="primary" size="small" @click="saveOrUpdateItem(newItem)">新增</n-button>
        </th>

      </tr>
      </thead>


      <tbody>
      <tr v-for="(item,index) in itemList" :key="index">
        <td> {{ item.itemId }}</td>
        <td>
          <n-input
              size="small"
              v-model:value="item.itemName"
              style="width: 200px"
          ></n-input>
        </td>
        <td>
          <n-input-number
              size="small"
              v-model:value="item.itemValue"
              style="width: 150px"
          ></n-input-number>
        </td>
        <td>
          <ItemImage v-for="c in  item.combination" :item-id="c">

          </ItemImage>
        </td>
        <td>
          <n-input
              size="small"
              v-model:value="item.groupId"
              style="width: 150px"
          ></n-input>
        </td>
        <td>
          <n-input
              size="small"
              v-model:value="item.description"
              style="width: 300px"
          ></n-input>
        </td>
        <td>
          <n-button type="primary" size="small" @click="editItem(item)" class="m-2">编辑</n-button>
          <n-button type="primary" size="small" @click="saveOrUpdateItem(item)" class="m-2">更新</n-button>
          <n-button type="error" size="small" @click="deleteItem(item.itemId)" class="m-2">删除</n-button>
        </td>
      </tr>
      </tbody>
    </table>
  </n-card>


  <n-modal v-model:show="itemCombinationDialog" preset="card"></n-modal>


</template>

<style scoped lang="scss">
.custom-table {
  border-collapse: collapse;
  width: 100%;

  :deep(th) {
    background-color: rgb(var(--v-theme-surface-variant));
    font-size: 13px;
    font-weight: 600;
    color: rgb(var(--v-theme-on-surface-variant));
    padding: 10px 16px;
    border-bottom: 2px solid rgb(var(--v-theme-border));
    white-space: nowrap;
  }

  :deep(td) {
    padding: 8px 16px;
    border-bottom: 1px solid rgb(var(--v-theme-border));
    font-size: 13px;
    vertical-align: middle;
  }

  :deep(tr:hover) {
    background-color: rgb(var(--v-theme-primary), 0.03);
  }
}
</style>
