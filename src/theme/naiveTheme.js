/**
 * naive-ui 全局主题覆盖配置
 * 采用腾讯云 TDesign 视觉规范：品牌蓝 #0052D9、浅色中性灰、小圆角
 */
export const naiveThemeOverrides = {
  common: {
    // 品牌色（腾讯蓝）
    primaryColor: '#0052D9',
    primaryColorHover: '#366EF4',
    primaryColorPressed: '#003CAB',
    primaryColorSuppl: '#0052D9',
    infoColor: '#0052D9',
    infoColorHover: '#366EF4',
    infoColorPressed: '#003CAB',
    // 功能色
    successColor: '#2BA471',
    successColorHover: '#56C08D',
    successColorPressed: '#008858',
    warningColor: '#E37318',
    warningColorHover: '#FA9550',
    warningColorPressed: '#BE5A00',
    errorColor: '#D54941',
    errorColorHover: '#F6685D',
    errorColorPressed: '#AD352F',
    // 中性色与圆角
    borderColor: '#E5E6EB',
    borderRadius: '4px',
    fontSize: '14px',
    bodyColor: '#F5F5F5',
  },
  // 卡片：浅色边框 + 轻阴影 + 圆角
  Card: {
    borderRadius: '6px',
    borderColor: '#E5E6EB',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
  },
  // 按钮：小圆角
  Button: {
    borderRadius: '4px',
    borderRadiusSmall: '4px',
    fontWeight: '400',
  },
  // 输入框：小圆角
  Input: {
    borderRadius: '4px',
  },
  // 侧边菜单：选中态浅蓝底 + 蓝字
  Menu: {
    itemBorderRadius: '4px',
    itemColorActive: 'rgba(0, 82, 217, 0.08)',
    itemColorActiveHover: 'rgba(0, 82, 217, 0.08)',
    itemTextColorActive: '#0052D9',
    itemTextColorActiveHover: '#0052D9',
    itemIconColorActive: '#0052D9',
  },
  // 表格：浅灰表头
  DataTable: {
    thColor: '#F7F8FA',
    thTextColor: '#5E5E5E',
    thFontWeight: '500',
    borderColor: '#E5E6EB',
  },
}
