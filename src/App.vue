<script setup>
import Navigation from '/src/components/Navigation.vue'
import '/src/assets/css/layout.scss'
import '/src/assets/css/sprite_item.css'
import '/src/assets/css/atomic/atomic.scss'
import '/src/assets/css/common/vuetify.scss'
import {computed, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {routes} from "./router/routes.js";
import {getUserInfo, userInfo} from "./utils/userInfo.js";
import '/src/assets/css/pack.scss'
// naive-ui：全局主题配置与布局组件
import {NConfigProvider, NLayout, NLayoutHeader, NLayoutSider, NLayoutContent, NButton, NIcon, NDropdown} from 'naive-ui'
import {naiveThemeOverrides} from '/src/theme/naiveTheme.js'
// 图标（ionicons5）
import {MenuOutline, LogInOutline, PersonCircleOutline, ChevronDownOutline} from '@vicons/ionicons5'

const currentRoute = useRoute()
const router = useRouter()
// 侧边栏是否收起
let drawer = ref(false)
const authReady = ref(false)

const isLoggedOut = computed(() => userInfo.value.status < 0)

getUserInfo('app').finally(() => {
  authReady.value = true
})

watch([authReady, isLoggedOut, () => currentRoute.path], ([ready, loggedOut]) => {
  if (ready && loggedOut && currentRoute.path !== '/login') {
    router.replace('/login')
  }
}, {immediate: true})

/** 当前页面标题 */
const pageTitle = computed(() => {
  const matched = routes.find(r => r.path === currentRoute.path)
  return matched ? matched.text : '后台管理'
})

/** 用户下拉菜单选项 */
const userMenuOptions = [
  {label: '退出登录', key: 'logout'}
]

/**
 * 处理用户下拉菜单选择
 * @param {string} key 选中的菜单项 key
 */
function handleUserMenu(key) {
  if (key === 'logout') {
    logout()
  }
}

/**
 * 退出登录：清除 token 后整页刷新
 */
function logout() {
  localStorage.removeItem('USER_TOKEN')
  setTimeout(() => {
    location.reload()
  }, 1000);
}
</script>


<template>
  <n-config-provider :theme-overrides="naiveThemeOverrides">
    <n-layout class="app-shell">
      <!-- 顶部应用栏：横跨整个页面 -->
      <n-layout-header bordered class="app-header">
        <div class="app-header-left">
          <!-- 侧边栏折叠开关 -->
          <n-button v-if="!isLoggedOut" quaternary circle class="menu-toggle" @click="drawer = !drawer">
            <template #icon>
              <n-icon :component="MenuOutline" />
            </template>
          </n-button>
          <!-- 品牌标识 -->
          <img src="/image/logo.png" alt="logo" class="app-logo" />
          <span class="app-brand">一图流后台</span>
          <span class="app-brand-divider"></span>
          <div class="app-bar-title">
            <span class="app-bar-page-title">{{ pageTitle }}</span>
          </div>
        </div>

        <div class="app-header-right">
          <!-- 用户菜单 -->
          <n-dropdown v-if="userInfo.status > 0" :options="userMenuOptions" trigger="click" @select="handleUserMenu">
            <n-button quaternary class="user-btn">
              <n-icon :component="PersonCircleOutline" color="rgb(var(--v-theme-primary))" style="margin-right: 6px; font-size: 20px" />
              <span class="user-name">{{ userInfo.userName }}</span>
              <n-icon :component="ChevronDownOutline" style="margin-left: 6px; font-size: 14px" />
            </n-button>
          </n-dropdown>

          <!-- 未登录 -->
          <n-button v-else quaternary class="user-btn" @click="router.push('/login')">
            <template #icon>
              <n-icon :component="LogInOutline" />
            </template>
            未登录
          </n-button>
        </div>
      </n-layout-header>

      <!-- 主体：侧边栏在顶栏下方，左侧导航 + 右侧内容 -->
      <n-layout :has-sider="!isLoggedOut" class="app-body">
        <n-layout-sider
            v-if="!isLoggedOut"
            bordered
            collapse-mode="width"
            :collapsed-width="64"
            :width="220"
            v-model:collapsed="drawer"
            show-trigger
            class="navigation-sider"
        >
          <Navigation></Navigation>
        </n-layout-sider>

        <!-- 主内容区 -->
        <n-layout-content class="main-content" :native-scrollbar="false">
          <div class="page-container">
            <router-view></router-view>
          </div>
        </n-layout-content>
      </n-layout>
    </n-layout>
  </n-config-provider>
</template>

<style scoped lang="scss">
.app-shell {
  height: 100vh;
}

/* 顶部应用栏 */
.app-header {
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  background-color: rgb(var(--v-theme-surface));

  .app-header-left {
    display: flex;
    align-items: center;
    gap: 8px;

    .menu-toggle {
      font-size: 18px;
    }

    /* 品牌 Logo */
    .app-logo {
      height: 26px;
      width: auto;
      object-fit: contain;
      margin-left: 4px;
    }

    /* 品牌文字 */
    .app-brand {
      font-size: 16px;
      font-weight: 600;
      color: rgb(var(--v-theme-on-surface));
      margin-left: 8px;
      white-space: nowrap;
    }

    /* 品牌与页面标题之间的分隔线 */
    .app-brand-divider {
      width: 1px;
      height: 18px;
      background-color: rgb(var(--v-theme-border));
      margin: 0 12px;
    }

    .app-bar-page-title {
      font-size: 15px;
      font-weight: 500;
      color: rgb(var(--v-theme-on-surface-variant));
    }
  }

  .app-header-right {
    display: flex;
    align-items: center;
    gap: 4px;

    .user-btn {
      text-transform: none;
      font-size: 14px;

      .user-name {
        max-width: 120px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }
}

/* 主体区域（顶栏下方） */
.app-body {
  height: calc(100vh - 52px);
}

/* 侧边栏 */
.navigation-sider {
  background-color: rgb(var(--v-theme-surface));
}

/* 主内容区 */
.main-content {
  background-color: rgb(var(--v-theme-background));
}

.page-container {
  padding: 20px;
}
</style>
