import actStore from "/src/pages/material/store-act.vue";
import login from "/src/pages/login.vue"
import pack from "/src/pages/material/pack-page.vue"
import packItem from '/src/pages/material/custom-item.vue'
import packFetch from '/src/pages/material/pack-fetch.vue'

import endfieldView from '/src/pages/endfield/view.vue'
import arknightsAccessLog from '/src/pages/arknights/accessLog.vue'

const routes = [
    {
        path: '/login',
        text: '登录页',
        name:'Login',
        display: false,
        icon: 'mdi-login',
        component: login
    },
    {
        path: '/',
        text: '商店性价比',
        name:'ActStore',
        display: false,
        icon: 'mdi-store',
        component: actStore
    },
    {
        path: '/store/act',
        text: '商店性价比',
        name:'ActStoreEdit',
        display: true,
        icon: 'mdi-store-outline',
        group: '明日方舟',
        component: actStore
    },
    {
        path: '/store/pack',
        text: '礼包性价比',
        name:'Pack',
        display: true,
        icon: 'mdi-gift-outline',
        group: '明日方舟',
        component: pack
    },
    {
        path: '/store/pack/item',
        text: '礼包自定义材料表',
        name:'PackItem',
        display: false,
        icon: 'mdi-package-variant-closed',
        component: packItem,
    },
    {
        path: '/store/pack/fetch',
        text: '爬取活动礼包',
        name:'PackFetch',
        display: true,
        icon: 'mdi-spider-web',
        group: '明日方舟',
        component: packFetch,
    },
    {
        path: '/arknights/access-log',
        text: '访问统计',
        name:'ArknightsAccessLog',
        display: true,
        icon: 'mdi-chart-bar',
        group: '明日方舟',
        component: arknightsAccessLog,
    },
    {
        path: '/endfield/view',
        text: '访问统计',
        name:'EndfieldView',
        display: true,
        icon: 'mdi-chart-line',
        group: '终末地',
        component: endfieldView,
    }
]

let routeMap = new Map()
const LinkedTable = {
    material: {
        path: '/',
        text: "材料收益",
        child: []
    },
    tools: {
        path: '/',
        text: "一图流工具箱",
        child: []
    },
    survey: {
        path: '/',
        text: "调查与统计",
        child: []
    },
    information: {
        path: '/',
        text: "信息一览",
        child: []
    },
    about: {
        path: '/',
        text: "其他信息",
        child: []
    },
    backend: {
        path: '/',
        text: "后台导航",
        child: []
    }
}

let routeList = []

for(const id in routes){
    routeList.push(routes[id])
}


for (const route of routes) {

    routeMap.set(route.path, route.text)

    if (!route.module) {
        LinkedTable.backend.child.push(route)
        continue
    }

    if (!route.display) {
        LinkedTable.backend.child.push(route)
        continue
    }

    LinkedTable[route.module].child.push(route)
}

export {
    routes, LinkedTable,routeList
}
