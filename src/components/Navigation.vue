<script setup>
import {routeList} from "/src/router/routes.js";
import {computed, h, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {NMenu, NIcon, NTag, NDivider} from 'naive-ui'
// 图标（ionicons5）：对应原 mdi 图标
import {StorefrontOutline, GiftOutline, GitNetworkOutline, ServerOutline, BarChartOutline, TrendingUpOutline} from '@vicons/ionicons5'

const buildTime = import.meta.env.BUILD_TIME;
const currentRoute = useRoute();
const router = useRouter();

/** mdi 图标名 -> ionicons5 组件映射 */
const iconMap = {
  'mdi-store-outline': StorefrontOutline,
  'mdi-gift-outline': GiftOutline,
  'mdi-spider-web': GitNetworkOutline,
  'mdi-database-outline': ServerOutline,
  'mdi-chart-bar': BarChartOutline,
  'mdi-chart-line': TrendingUpOutline,
}

/**
 * 渲染菜单项图标（naive-ui n-menu 的 render 函数形式）
 * @param {string} iconName 路由中的 mdi 图标名
 * @returns {Function} 返回图标渲染函数
 */
function renderIcon(iconName) {
  const IconComp = iconMap[iconName] || BarChartOutline
  return () => h(NIcon, null, {default: () => h(IconComp)})
}

/** 当前展开的分组 key 列表，默认全部展开 */
const expandedKeys = ref(
  [...new Set(routeList.filter(r => r.display).map(r => r.group || '其他'))]
);

/**
 * 当前菜单激活的 key：
 * 首页路由 / 不在侧边菜单中，但其组件与商店性价比相同，故映射到菜单项 /store/act
 */
const activeMenuKey = computed(() => {
  if (currentRoute.path === '/') return '/store/act'
  return currentRoute.path
})

/**
 * 将路由列表按 group 字段分组，用于边栏分组显示
 */
const groupedRoutes = computed(() => {
  const groups = {};
  routeList.forEach(route => {
    if (!route.display) return;
    const groupName = route.group || '其他';
    if (!groups[groupName]) {
      groups[groupName] = [];
    }
    groups[groupName].push(route);
  });
  return groups;
});

/**
 * n-menu 选项：按分组生成 group 类型子菜单
 */
const menuOptions = computed(() => {
  return Object.entries(groupedRoutes.value).map(([groupName, items]) => ({
    label: groupName,
    key: groupName,
    type: 'group',
    children: items.map(item => ({
      label: item.text,
      key: item.path,
      icon: renderIcon(item.icon)
    }))
  }));
});

/**
 * 菜单点击：跳转到对应路由
 * @param {string} key 选中的菜单项 key（即路由 path）
 */
function handleMenuSelect(key) {
  if (key !== currentRoute.path) {
    router.push(key);
  }
}
</script>
<template>
  <div class="navigation">
    <!-- 导航菜单 -->
    <n-menu
        class="nav-menu"
        :options="menuOptions"
        :value="activeMenuKey"
        v-model:expanded-keys="expandedKeys"
        :indent="18"
        @update:value="handleMenuSelect"
    />

    <!-- 底部版本信息 -->
    <div class="nav-footer">
      <n-divider class="nav-footer-divider" />
      <n-tag size="small" type="primary" class="nav-build-chip">
        {{ buildTime }}
      </n-tag>
    </div>
  </div>
</template>

<style scoped lang="scss">
.navigation {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* 导航菜单 */
.nav-menu {
  flex: 1;
  overflow-y: auto;
  padding: 4px 8px;
}

/* 底部版本信息 */
.nav-footer {
  padding: 4px 8px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;

  .nav-footer-divider {
    margin: 4px 0 8px;
    width: 100%;
  }

  .nav-build-chip {
    font-size: 11px;
  }
}
</style>
