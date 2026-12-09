# @ux/components

## 0.5.0

### Minor Changes

- 420a0a3: feat(services): 剪贴板统一出口 copyText（Ctrl+C / 右键复制基础设施）
  
  - services 新增 `copyText`（降级链：`PlatformAdapter.clipboard` → `navigator.clipboard` → execCommand）与 `createWebClipboard`；`PlatformAdapter` 增 `clipboard` 能力位
  - 依赖方向修复：services 解除对 components 的反向依赖（`Command.icon` 收敛为 `string`），components 正式依赖 services（遵守依赖铁律）
  - `UxDataTable`：活动单元格 + roving 键盘（↑↓←→/Home/End）；Ctrl+C（焦点守卫，有选区放行原生）；右键复制单元格/整行/本列 + 表头复制列名/本列值；`selectable` 行多选；双击复制整行；列级 `copyText` 覆盖复制取值；虚拟滚动复制取数据矩阵
  - `LogPanel`：行右键「复制此条日志/详情」+ 行内 Ctrl+C + 工具栏「复制全部」（当前过滤集）；追加日志不破坏已有文本选区
  - `UxTree`：节点 Ctrl+C 复制 `copyText ?? label`（`user-select: none` 下唯一可行路径）；右键默认注入「复制节点名」菜单（`copyMenu=false` 关闭，`contextMenu(node)` 自定义）
  - `ErrorState` 复制详情改为走 `copyText`
  - 设计文档新增 §6.6.11 复制交互约定（格式 / Ctrl+C 本地接管红线 / 虚拟滚动 / 移动端）；README 组件表同步
  - 单测 +22（剪贴板降级链 6、表格复制 8、日志复制 4、树复制 4），全量 436 通过
- 5eb729d: feat(composables): 新增 useNotify / useConfirm（改进提案 P1-2）
  
  - useNotify：headless 通知队列（实例级，适配 Tauri 多窗口每窗口一份）+ notifyOnce(key, windowMs=5000) 去重 + 主体 onClick 点击回调 + duration<=0 常驻档
  - useConfirm：Promise 化确认框 headless 状态机，confirm() 返回 Promise<boolean>，Esc=取消（规则 8）；新请求顶替未结算旧请求按取消结算；作用域卸载时结算 pending 防 await 悬挂；视图可用 UxDialog 组装
  - @ux/components 的 toast service 重构为 useNotify 转发层（核心下沉到 composables，依赖单向 components → composables）：notify / notifyOnce / dismissToast / toastState 对外 API 不变，ToastHost 渲染不变
  - UxToastHost 新增主体 onClick 绑定（ux-toast--clickable 指针样式）；动作按钮点击 .stop 阻断冒泡，不重复触发 onClick
  - 单测 +14（composables 9 + ToastHost 2 + 去重/竞态覆盖）
- 0171392: feat(components): 补齐表单控件组五件（设计方案 §6.3 规格落地，改进提案 P1-1 首批）
  
  - UxCheckbox：原生 checkbox 底座，半选（indeterminate 横杠）+ hint/error + aria-invalid
  - UxSwitch：role=switch 轨道滑块，Space 切换零 JS 状态机
  - UxTextarea：UxInput 同构包装（label 关联 / placeholder / rows / maxlength）
  - UxSelect：原生 select 底座 + 注册表 chevron 装饰（键盘与触屏行为零实现）
  - UxSlider：原生 range + 填充轨道（--ux-slider-fill）+ showValue 当前值 output
  - tokens 新增触控档：pointer:coarse 下 --ux-control-h-* 整档提升为 36/44/48（桌面零影响；移动端设计规范 §3.2 首项落地）

### Patch Changes

- 43ab6aa: feat(composables): 复制纪律原语与静态检查（check-copy）
  
  - composables 新增 `useCopyHotkey` / `handleCopyShortcut` / `isCopyShortcut` / `isEditableTarget` / `hasTextSelection`；`services` 快捷键的编辑态判定改为复用同一实现（依赖方向 services → composables）
  - services 新增复制格式原语 `formatCopyCell` / `formatCopyRow` / `formatCopyRows` / `formatCopyColumn` / `formatClockTime` / `formatLogEntry` / `formatLogEntries`
  - `UxDataTable` / `LogPanel` / `UxTree` 与 playground 示例改用原语（行为不变，消除三处重复实现）
  - 新增 `scripts/check-copy.mjs`（CP1 剪贴板唯一出口 / CP2 禁手写 Ctrl+C / CP3 格式原语 / CP4 菜单提示豁免 / CP5 提示 i18n / CP6 非键盘入口）并接入 `pnpm check`
  - `check-shortcuts` 新增 S3：命令注册占用保留键位 = 错误（`shortcut-exempt` 对全局注册无效）
  - 新增共享契约测试 `test-utils/copyContract.ts`（每个可复制组件跑同一套 Ctrl+C 断言）
  - 新增 `scripts/check-changeset.mjs`：PR 改 `packages/*/src` 未附 changeset 即失败
  - 文档：设计方案 §6.1/§6.6.11/§7、PRINCIPLES、README、CONTRIBUTING 同步
- Updated dependencies [420a0a3]
- Updated dependencies [5eb729d]
- Updated dependencies [43ab6aa]
- Updated dependencies [0171392]
- Updated dependencies [d12eb9d]
- Updated dependencies [29d0af7]
- Updated dependencies [f18555b]
- Updated dependencies [dca450b]
- Updated dependencies [8a6e9c5]
  - @ux/services@0.3.0
  - @ux/composables@0.2.0
  - @ux/tokens@0.3.0

## 0.4.0

### Minor Changes

- 5221b69: 新增 `@ux/patterns` **UxConfigList** 配置目录化编辑器 pattern（提炼自 PersonalDb SQL 模板设置页改版）：数据驱动分组折叠（`ConfigListGroup`，组头 disclosure 语义 `aria-expanded`/`aria-controls` + 完整 aria-label「名称 + 条数 + 覆盖数」）+ facet 多选筛选 + 覆盖状态筛选（全部/已覆盖/内置）+ 三路搜索（key/用途/值）+ 筛选反馈条（条件 × 匹配数 + 一键清除）+ 空态语义区分（筛选过严 → EmptyState `filtered` 变体 + 清除动作）+ 脏跟踪（未保存计数徽标）+ 批量保存（仅携带非空覆盖）/恢复全部内置（确认归宿主）；展开状态记忆：`storageKey` → `createPreferences` 版本化存储，默认展开「有覆盖」的组、无覆盖展开首组；条目 `usage` 为主标题、`key` 降级 meta 行（可读性优先），facet 筛选生效时隐藏 tag 徽标降噪。配套 `ConfigListEntry` / `ConfigListGroup` / `ConfigListFacet` 类型。
  
  新增 `@ux/components` **UxFilterChips** 多选筛选药丸原子组件：`role=group` + 逐项 `aria-pressed`（空集合 = 全部），选中态 = subtle 底 + accent-fg（同 UxSegmented 惯例），`sm/md` 两档，复用 `SegmentedOption` 选项类型；替代 el-select multiple 折叠标签类的多选筛选交互。
  
  `EmptyState` 新增 `filtered` 变体：`icon` 缺省时切换 `act-search`（搜索语义，红线 14/C6），配合「清除筛选」动作插槽，供筛选过严的空态使用。
  
  Playground PatternsDemo 新增 SQL 模板场景演示（分组/facet/覆盖筛选/脏跟踪/保存与恢复 + 展开记忆）；playground 双语 locales 补 `patterns.configList.*` 与 `patterns.clist.*`。E2E 新增 `e2e/config-list.spec.ts`（渲染/展开记忆/筛选反馈条）；playwright.config 支持 `PW_BASE_URL` 环境变量覆盖本地端口冲突。
  
  体积基准扩容：`scripts/size-budget.json` totalGzip 78822 → 97723（UxConfigList/UxFilterChips 新增 + 此前 windowPlacement 提交的既有增量）。

### Patch Changes

- Updated dependencies [c54594a]
- Updated dependencies [152c6f0]
  - @ux/tokens@0.2.0

## 0.3.0

### Minor Changes

- 8a496a8: UxTree 新增 `node-dblclick` 事件（payload `{ node, event }`）：双击既有「目录展开/收起」行为不变，业务可借此实现「打开文件/详情」等语义
- 1e9e503: UxTree 内建指针拖拽兜底：Tauri(Windows) WebView2 默认 `dragDropEnabled` 会接管 HTML5 拖拽（文件拖入依赖它，宿主通常不能关闭），`draggable` 行的 dragstart/dragover/drop 不再派发，且 Chromium 启动原生拖拽循环时终止指针流（pointercancel），两条路径同时失效。现在行元素**不再设置 draggable**，拖拽完全由指针手势承担——主键按住位移 ≥5px 激活，`elementFromPoint` 定位落点行，before/after/inside 分区与「指示即所得」语义与原生路径一致；`pointercancel`（系统中断）清场，触屏排除。拖拽激活期间根节点挂 `is-pointer-dragging` 类（`user-select: none` + grabbing 光标）；dragstart/dragover/drop 监听保留供宿主合成事件使用。新增 6 条指针兜底测试，设计文档 §11「平台集成指引」同步。宿主若曾自行合成 DragEvent 驱动 UxTree，升级后应移除以避免双路径叠加。

## 0.2.0

### Minor Changes

- aa7cf06: 新增 `UxDropdown`（APG menubutton 语义的菜单按钮：点击/↓/Enter/Space 打开、Esc 关闭并归还焦点、Tab 只进出一次、外部点击关闭、`checkable` 项激活不关闭，复用 `MenuPanel` 挂载全类型菜单项与子菜单）与 `UxPopover`（通用锚定浮层：触发元素 + `#content` 插槽、`useOverflowPosition` 视口翻转与钳制、外部点击/Esc 关闭可分别开关、`v-model:open` 受控或 expose `open()/close()/toggle()`）。二者均支持 `v-model:open` 受控/非受控双模。

### Patch Changes

- f07f51b: 修复无障碍对比度：令牌层按 WCAG AA 校准 `--ux-fg-subtle` 与功能色前景（新增 `--ux-*-fg`、`--ux-accent-fg`），主色填充改为 600 档保证白字 ≥4.5:1；组件文本色改用前景令牌
- Updated dependencies [f07f51b]
  - @ux/tokens@0.1.1
