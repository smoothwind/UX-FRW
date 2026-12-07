---
'@ux/services': minor
'@ux/components': minor
'@ux/patterns': minor
---

feat(services): 剪贴板统一出口 copyText（Ctrl+C / 右键复制基础设施）

- services 新增 `copyText`（降级链：`PlatformAdapter.clipboard` → `navigator.clipboard` → execCommand）与 `createWebClipboard`；`PlatformAdapter` 增 `clipboard` 能力位
- 依赖方向修复：services 解除对 components 的反向依赖（`Command.icon` 收敛为 `string`），components 正式依赖 services（遵守依赖铁律）
- `UxDataTable`：活动单元格 + roving 键盘（↑↓←→/Home/End）；Ctrl+C（焦点守卫，有选区放行原生）；右键复制单元格/整行/本列 + 表头复制列名/本列值；`selectable` 行多选；双击复制整行；列级 `copyText` 覆盖复制取值；虚拟滚动复制取数据矩阵
- `LogPanel`：行右键「复制此条日志/详情」+ 行内 Ctrl+C + 工具栏「复制全部」（当前过滤集）；追加日志不破坏已有文本选区
- `UxTree`：节点 Ctrl+C 复制 `copyText ?? label`（`user-select: none` 下唯一可行路径）；右键默认注入「复制节点名」菜单（`copyMenu=false` 关闭，`contextMenu(node)` 自定义）
- `ErrorState` 复制详情改为走 `copyText`
- 设计文档新增 §6.6.11 复制交互约定（格式 / Ctrl+C 本地接管红线 / 虚拟滚动 / 移动端）；README 组件表同步
- 单测 +22（剪贴板降级链 6、表格复制 8、日志复制 4、树复制 4），全量 436 通过
