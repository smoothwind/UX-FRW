import type { IconId } from '@ux/components'

/** SettingsShell 分类项 */
export interface SettingsCategory {
  id: string
  label: string
  icon?: IconId
}

/** TourGuide 步骤：target 为 CSS 选择器，缺省 = 无锚点（整屏暗化居中卡片） */
export interface TourStep {
  target?: string
  title: string
  desc: string
}

/** UxDataTable 列定义 */
export interface DataTableColumn {
  name: string
  width?: number
  align?: 'left' | 'right' | 'center'
  /**
   * 复制取值（单元格/整行/本列复制共用）；缺省按原值 String()/JSON.stringify() 输出。
   * 显示格式化只影响渲染，复制内容以本函数为准（数据工具通常需要可回填的原值）。
   */
  copyText?: (value: unknown) => string
}
