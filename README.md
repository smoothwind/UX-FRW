# UX-FRW / UxKit

[![CI](https://github.com/smoothwind/UX-FRW/actions/workflows/ci.yml/badge.svg)](https://github.com/smoothwind/UX-FRW/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

统一桌面交互框架（组件库）。提炼自 `PersonalDb` 与 `MdReader` 两个桌面项目验证过的 UX 模式，
结合业界方案（Fluent 2 / shadcn / VSCode Workbench / Primer）设计。

完整设计方案见 [docs/UxKit-设计方案.md](docs/UxKit-设计方案.md)；规范速查与 CI 对照见 [docs/PRINCIPLES.md](docs/PRINCIPLES.md)，存量应用增量接入见 [docs/MIGRATION.md](docs/MIGRATION.md)，贡献与模式晋升流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。

在线预览（playground 由 GitHub Actions 发布到 Pages）：<https://smoothwind.github.io/UX-FRW/>

## 包结构（依赖单向：上层 → 下层）

| 包 | 职责 | 状态 |
|----|------|------|
| `@ux/tokens` | 三层设计令牌（primitives / semantic / layout）+ TS 主题工具（三主题 + `data-ux-fx` 特效通道 + `data-ux-material` 常驻材质通道 + 着色表面注册 `registerTint`（AA 强制）+ 粗指针触控档） | ✅ M1/M8 + P2-1/P2-3 |
| `@ux/composables` | headless 逻辑（useFocusTrap / useOverflowPosition / useDismiss / useHoverIntent / useTabs / useVirtualRows / useActivityLog / useNotify / useConfirm 等） | ✅ M2/M4 + P1-2 |
| `@ux/services` | Command / Shortcut / Preferences / I18n / Platform | ✅ M3/M4 |
| `@ux/components` | 原子组件（Button / Input / Dialog / ContextMenu / Toast / Icon / Segmented / FilterChips…） | ✅ M2 |
| `@ux/shell` | 工作台布局壳（AppShell / TitleBar / DockWorkbench / Panel / FloatPanel / ActivityBar / StatusBar / Splitter） | ✅ M4 |
| `@ux/patterns` | 复合模式（CommandPalette / EmptyState / ErrorState / SettingsShell / TourGuide / UxDataTable / LogPanel / UxSplash / UxConfigList） | ✅ M3/M5/M8 |

`apps/playground`：组件演示与验收场景（check-tokens 的管辖范围）。

## 快速开始

```bash
pnpm install
pnpm dev              # 启动 playground（令牌 / 原子组件 / 系统服务 / 布局壳 / 复合模式 五 Tab）
pnpm check            # 全部红线校验（下面六项串联）
pnpm check:tokens     # 令牌纪律：R1 禁裸色值 / R2 间距走令牌 / R3 禁字面量 z/圆角/字号/阴影 / R4 行级选中禁实心主色 / R5 背板模糊走材质令牌
pnpm check:icons      # 图标纪律：语义/形状唯一 + 易困惑组合黑名单
pnpm check:shortcuts  # 快捷键：键位唯一占用 + 命令注册禁占保留键（错误）+ 菜单提示保留键（警告）
pnpm check:i18n       # 国际化：同目录所有语言包叶子 key 完全对齐
pnpm check:commands   # 命令：引用完整性（悬空 id）+ PlatformAdapter 契约两端比对
pnpm check:copy       # 复制纪律：剪贴板唯一出口 / 禁手写 Ctrl+C / 格式原语 / 提示豁免 / 非键盘入口
pnpm check:changeset  # PR 门禁：packages/*/src 改动须附 .changeset/*.md（本地自动跳过）
pnpm typecheck        # vue-tsc 全量类型检查（packages + playground）
pnpm test             # vitest 单元测试（headless 逻辑 + 组件交互 + 系统服务）
pnpm test:coverage    # 单测 + 覆盖率（阈值锁定在 vitest.config.ts，低于阈值即失败）
pnpm build            # 各包 lib 构建（dist/：ESM + d.ts，vue/@ux/* 外置）
pnpm size             # dist 产物体积报告（M6「包体积不增」基线工具）
pnpm size --check     # 体积红线：gzip 超预算（scripts/size-budget.json + 2KB 余量）即失败
pnpm size --update    # 确认体积增长合理后刷新预算基准（随 PR 评审）
pnpm test:e2e         # Playwright 端到端（含 axe-core 无障碍；自动拉起 playground，先跑一次 pnpm exec playwright install chromium）
pnpm verify           # 一键全量门禁：check + typecheck + lint + 单测 + e2e（本机稳定化参数已内置：单测 --no-file-parallelism、e2e --workers=1）
pnpm tokens:table     # 从 tokens CSS 自动生成令牌参考表（docs/generated/token-table.md，构建产物勿手改）
pnpm changeset        # 记录本次改动（发版流程，见「发版流程」一节）
```

## 已交付组件与 API

| 组件 / 函数 | 说明 |
|-------------|------|
| `UxIcon` | 语义唯一图标（`obj-* / act-* / st-* / file-*` 四族注册表，84 个）；`label` 供读屏 |
| `UxButton` | variant：primary/secondary/ghost/danger；size：sm/md/lg；`:loading`；仅图标必须给 `label` |
| `UxInput` | 自动 `id` + `label` 关联；`hint`/`error`/`disabled` 态；`aria-invalid` |
| `UxCheckbox` / `UxSwitch` | 原生 checkbox 底座（Space 切换零 JS）：Checkbox 半选（`indeterminate` 横杠）、Switch `role=switch`；label 关联 + `hint`/`error` + `aria-invalid` |
| `UxTextarea` / `UxSelect` / `UxSlider` | Input 同构包装（`rows`/`maxlength`）；Select 原生 select 底座 + chevron 装饰（键盘/触屏行为零实现，默认插槽放 `option`）；Slider 原生 range + 填充轨道（`--ux-slider-fill`）+ `showValue`；控件高度统一消费 `--ux-control-h-*`（触控档自动提升 44px） |
| `UxKbd` | 快捷键展示 |
| `UxSegmented` | 分段单选：`role=radiogroup` + roving tabindex + ←→/↑↓/Home/End；size `sm/md`；禁用项跳过；选中主色淡底 |
| `UxFilterChips` | 多选筛选药丸：`role=group` + 逐项 `aria-pressed`（空集合 = 全部）；选中 subtle 底 + accent-fg；sm/md；可禁用项；复用 `SegmentedOption` |
| `UxTooltip` | 120ms hover 延迟 + 焦点即显 + Esc 关闭 + 视口翻转；`role=tooltip` + `aria-describedby` |
| `UxBadge` / `UxChip` | 计数/圆点角标（`max` 封顶、可包裹触发元素）；状态胶囊（`tone` + `dot`） |
| `UxDialog` | `v-model:open`；focus trap + Esc + 遮罩 + aria-modal + 焦点归还 |
| `UxContextMenuHost` + `openContextMenu(e, items)` / `openContextMenuAt(x, y, items)` | 单例右键菜单：`role=menu/menuitem/menuitemcheckbox/menuitemradio/separator`；全类型项 `item/separator/label/checkbox/radio/submenu`（二级子菜单）；防溢出定位 + ↑↓/←→/Home/End/Enter/Space/Esc/首字母 + hover 跟随；危险项/禁用项（仍可聚焦）；菜单源可为数组或 getter（复选/单选实时勾选）。规范见 [§6.6](docs/UxKit-设计方案.md) |
| `UxMenuBar` | 工具菜单栏：`role=menubar` + roving tabindex + ←→ 切顶级项 + ↓/Enter/Space 展开 + Home/End/首字母；下拉复用 `MenuPanel`（含子菜单/复选/单选）；Esc 关闭并归还焦点 |
| `UxDropdown` | 菜单按钮（APG menubutton）：`aria-haspopup=menu` + `aria-expanded`；点击 / ↓ / Enter / Space 打开、Esc 关闭并归还焦点、Tab 只进出一次、外部点击关闭、`checkable` 项激活不关闭；复用 `MenuPanel`（全类型项/子菜单），层级 `--ux-z-dropdown`；`v-model:open` 可选受控；`matchTriggerWidth` 对齐触发按钮 |
| `UxPopover` | 通用锚定浮层：默认插槽=触发元素（点击开合，或 `trigger="manual"` 纯 API）；`#content` 插槽=浮层内容；`useOverflowPosition` 视口翻转 + 钳制；外部点击 / Esc 关闭（可分别开关）；`role`/`ariaLabel`/`focusOnOpen`/`matchTriggerWidth`；`v-model:open` 可选受控 + expose `open()/close()/toggle()` |
| `UxToastHost` + `notify()` / `notifyOnce(key, ...)` | aria-live 通知 + 5 秒去重 + 可点击动作 + 主体 `onClick`（动作按钮不冒泡触发）；headless 核心为 `useNotify`（composables，实例级队列，无组件包可独立用） |
| `useConfirm`（composables） | Promise 化确认框 headless 状态机：`confirm()` 返回 `Promise<boolean>`、Esc=取消、新请求顶替未结算旧请求、卸载防悬挂；视图可用 `UxDialog` 组装 |
| `useFocusTrap` / `useOverflowPosition` / `useDismiss` / `useHoverIntent` | headless 逻辑，可独立用于任意浮层（`useHoverIntent`：hover 意图延迟走廊 ~120ms） |
| `CommandPalette`（patterns） | Ctrl+K 命令面板：注册表实时联动 + 过滤 + ↑↓/Enter/Esc + combobox aria |
| `registerCommand` / `runCommand` / `getAvailableCommands`（services） | 命令注册表：`when` 能力驱动显隐、`danger`、`category` |
| `shortcuts`（ShortcutController） | 键序归一化 + `allowInInput` + 用户改键覆盖 + 冲突检测 + 录制暂停 |
| `createPreferences`（services） | 版本化偏好存储：单 key + 迁移链 + 防抖持久化 + 缺省兜底 |
| `createI18n` / `provideI18n` / `useI18n` / `tryUseI18n`（services） | 轻量 i18n：点分查找 + `{name}` 插值 + 回落链，CI 对齐校验 |
| `useDockLayout`（composables） | 停靠状态机：面板归属/尺寸/开合/让位/`lastZone` + 拖拽换区（交换语义）+ 悬浮几何/置焦/最小化层叠 + 防抖持久化 |
| `useTabs`（composables） | 页签状态机：open（dedupe 去重激活）/close（邻位激活）/closeOthers·Left·Right·All/cycle 循环切换/move 拖拽排序/快照导入导出；`max` 上限 + `onLimit` + `guardClose` 守卫 |
| `UxAppShell` | 应用骨架：titlebar / menubar / body / statusbar 插槽，垂直满高布局 |
| `UxTitleBar` | 32px 标题栏：拖拽区 + 窗控按钮（自 `PlatformAdapter.windowControls`，含最大化态切换） |
| `UxActivityBar` | 活动栏/Rail：图标项 + 选中态（主色图标 + 淡主色底 + 左缘 2px 指示条）+ 隐藏态压暗 + `aria-pressed`；`badge` 未读徽标、`pinned` 常驻主区（tooltip 追加）、`item.active` 多面板可见；语义标签必填 |
| `UxPanelToolbar` | 面板工具栏三段式：`#lead`（视图切换）｜`.ux-sep`｜`#monitor`（监视/过滤）｜`.ux-spacer`｜`#actions`（动作/状态）；`role=toolbar` + `aria-label`；`--ux-band-bg` 带底 |
| `UxDockWorkbench` | 停靠工作区：`layout` + `panels` + activity / panel / center 插槽；自动分隔条 + VSCode 风格拖拽遮罩（边缘停靠 / 中央悬浮）+ 浮动层 + 最小化层叠条 |
| `UxPanel` | 面板容器：可拖拽头部（HTML5 DnD / 指针）+ 停靠⇄悬浮 / 最小化 / 关闭按钮 |
| `UxFloatPanel` | 悬浮窗：绝对定位 + 标题栏指针拖动 + 右下 resize 手柄 + z 置焦 |
| `UxStatusBar` | 26px 状态栏：左/右插槽 |
| `UxTabs` | 页签栏：tablist/tab 语义 + 中键关闭 + dirty 圆点（hover 换关闭钮）+ 拖拽排序（插入指示线）+ 右键批量关闭 + ←→/Home/End/Delete 键盘；`item.status` 三态（on/lost 红/off 灰化）+ `subtitle` 双行 + `accent` 标识色点 + `#actions` 右侧动作区插槽（页签列表/分屏控件，图标化） |
| `UxSplitPane` | 分屏容器：`v-model:ratio`（默认 20%–80% 钳制）+ 第一/第二窗格插槽，复用 UxSplitter（指针+键盘） |
| `UxTabList` | 页签列表 popover（页签栏动作区）：过滤输入 + 选项（标识色点/图标/标题/副标题/关闭）+ 当前项高亮；↑↓/Enter/Esc + 视口翻转定位 |
| `EmptyState`（patterns） | 全应用唯一空态：icon + title + hint + action 插槽 + compact 尺寸；`filtered` 变体（icon 缺省时切 `act-search` 搜索语义，配合「清除筛选」动作，供筛选过严的空态） |
| `ErrorState`（patterns） | `role=alert`；`looksLikeConnError` 启发式自动区分 重试/重连；`summary` 一行可操作摘要 + 原始详情折叠展开；复制详情（clipboard+toast）；可选查看日志 |
| `SettingsShell`（patterns） | 左分类导航（`aria-current` + ↑↓/Home/End）+ 右内容插槽 + footnote「即时生效」；窄屏横排 |
| `TourGuide`（patterns） | 聚光遮罩（锚点外扩 6px）+ 无锚点整屏暗化居中；不可见锚点剔除；←→/Enter/Esc；storageKey 记忆；expose `start()`；`auto=false` 关闭自动启动（纯按钮触发） |
| `UxDataTable`（patterns） | 10 万行虚拟滚动（useVirtualRows 固定行高窗口）；表头排序（null 恒排首、保持原始行号、`aria-sort`）；活动单元格 + roving 键盘（↑↓←→/Home/End）；Ctrl+C 复制单元格（焦点守卫，有选区放行原生）；右键复制单元格/整行/本列 + 表头复制列名/本列值；`selectable` 开启 Ctrl/Shift 行多选；列级 `copyText` 覆盖复制取值（原值 vs 展示值解耦）；双击复制整行 |
| `UxConfigList`（patterns） | 配置目录化编辑器：分组折叠（disclosure aria）+ facet 多选（UxFilterChips）+ 覆盖状态筛选 + 三路搜索 + 筛选反馈条（条件×匹配数+清除）+ 空态语义区分 + 脏跟踪 + 批量保存/恢复（保存仅携带非空覆盖）；展开状态经 `storageKey` → createPreferences 记忆，默认展开有覆盖的组；条目 usage 主标题、key 降级 meta（可读性优先） |
| `useVirtualRows`（composables） | 固定行高虚拟窗口：overscan + ResizeObserver 视口测量 + rAF 滚动节流 |
| `UxTree`（components） | 树形控件（APG Tree View）：↑↓/←→（展开·进子级·回父级）/Home/End/Enter/首字母 + roving tabindex；`role=tree/treeitem` + `aria-level/expanded/selected`；搜索过滤（命中保留祖先链并强制展开）；懒加载（`lazyLoad` 结果缓存于组件内部，loading 态）；右键 `node-contextmenu`（业务用 `openContextMenuAt` 承接）+ 默认注入「复制节点名」菜单（`copyMenu=false` 关闭，`contextMenu(node)` 自定义）；Ctrl+C 复制选中节点（`copyText` 可覆盖为全路径，禁选样式下的唯一复制路径）；双击 `node-dblclick` 上报（`{ node, event }`；双击目录仍切换展开，业务可据此「打开」）；拖拽防守式校验（`canDrop` + 内建禁拖自身/自身子树，before/after/inside 三区投放指示）；`status` 三态红点/灰化 + `badge` 计数角标（99+ 封顶）；`data-ux="tree"` |
| `useActivityLog`（composables） | 活动日志环形缓冲（会话内存）：`limit` 上限、`unreadErrors` 未读错误累计、`markOpened` 清零、`clear`；配 `LogPanel` |
| `LogPanel`（patterns） | 活动日志面板：级别过滤（全部/错误/警告/信息）+ 计数 chip + 自动滚动（上翻暂停）+ 行展开完整详情 + 清空；复制行右键「复制此条日志/详情」+ 行内 Ctrl+C + 工具栏「复制全部」（按当前过滤集），追加日志不破坏已有文本选区 |
| `UxSplash`（patterns） | 启动页：亮点聚点 → SVG 描边旋转扫出窗体 → 内容落位 → 整体淡出四阶段出场；`waiting` 巡游等宿主 `finish()`、`minDuration` 最短展示、Esc 跳过、reduced-motion 直达；收场调 `PlatformAdapter.closeSplash` 关闭原生启动窗 |
| `openContextMenuAt(x, y, items)`（components） | 坐标版右键菜单（虚拟滚动/画布场景） |
| 稳定标注 `data-ux` / `data-ux-part` / `data-ux-tab-id`（shell + patterns） | 所有布局壳/模式组件根与关键区域带稳定语义属性，作为 TourGuide 锚点、E2E 选择器与「用户描述定位」的统一约定（如 `[data-ux="titlebar"]`、`[data-ux-part="dock-left"]`、`[data-ux-part="statusbar-right"]`） |
| `UxSplitter` | 分隔条：指针拖拽（4px 宽 + 6px 命中区）+ 键盘（←↑↓→ / Shift 加速 / Home / End）+ `role=separator` |
| `setPlatformAdapter` / `getPlatformAdapter` / `createWebWindowControls` / `createWebClipboard` / `copyText`（services） | 宿主适配：注入 Electron/Tauri 窗控 + `closeSplash`（UxSplash 收场时关闭原生启动窗）；剪贴板统一出口 `copyText`（适配器 → `navigator.clipboard` → execCommand 降级链），`createWebClipboard` 为浏览器实现 |
| `useCopyHotkey` / `handleCopyShortcut` / `isCopyShortcut`（composables） | 复制快捷键接管唯一实现：Ctrl/Cmd+C 判定 + 编辑控件/文本选区放行 + `preventDefault`/`stopPropagation`；组件禁止手写键位判定（check-copy CP2） |
| `formatCopyCell` / `formatCopyRows` / `formatCopyColumn` / `formatLogEntry` / `formatLogEntries`（services） | 复制文本格式单一来源：单元格（列级 `copyText` 覆盖、null 空串、对象 JSON）、多行列间 Tab/行间换行、日志 `HH:mm:ss [级别] 标题` + 详情 |
| `applyTheme` + `FX_SHEEN` / `FX_FROST` / `FX_METAL`（tokens） | 三主题切换（`light` / `dark` / `dark-silk` / `system`，三通道同步 + 240ms 颜色过渡）；`fx` 选项显式叠加主题无关视觉特效——sheen 丝光（`--ux-sheen-strength` 可调）/ metal 金属拉丝 / frost 磨砂（`--ux-frost-opacity` 可调，浮层 backdrop-blur） |

> 图标按钮配套约定：仅图标按钮必须给 `label`（aria，红线 14），并建议用 `UxTooltip` 补充文字说明；截断文本用 `UxTooltip` 呈现全文。**单状态单图标**（红线 13）：同一按钮/触发器在同一状态下最多呈现一个图标，图标与 loading、展开箭头互斥。
>
> 功能带（chrome）约定：菜单栏 / 标题栏 / 工具栏 / 页签栏 / 面板头 / 状态栏统一 `background: var(--ux-band-bg)` + 边线 `var(--ux-band-border)`，形成「带=chrome、内容=画布」层次语言（提炼自 PersonalDb SPEC-UI-25）；面板内工具栏用 `UxPanelToolbar`（lead/monitor/actions 三段），段间竖线用 `.ux-sep`、弹性占位用 `.ux-spacer`。

## 设计红线（CI 强制）

**令牌纪律**（check-tokens）：

1. 颜色只准用语义层：`var(--ux-fg)`、`var(--ux-accent)`…（禁止 hex/rgb 字面量）
2. 间距只用 `--ux-sp-1…6`（4px 网格）
3. z-index / 圆角 / 字号 / 阴影只用令牌；新增浮层层级必须在 `packages/tokens/src/layout.css` 登记新档
4. 暗色适配只允许发生在 `semantic.css` 的 `.dark` 块内
5. 数据配色（图表/画布）用行内注释 `tokens-exempt` 豁免
6. **选中态分层**：控件级（按钮/页签/分段控件）选中用 `--ux-bg-selected` + `--ux-fg-on-accent`；行级（`*__row`、`tr`、`role=row|option|treeitem|menuitem`）只允许 `--ux-accent-subtle` 底 + `--ux-accent-fg` 字（check-tokens R4 强制，参照 `UxTree` 行选中）

**图标纪律**（check-icons，随 UxIcon 落地）：

7. **禁止不同语义使用相同图标**——iconId ↔ 语义一对一注册（`obj-*` 对象 / `act-*` 动作 / `st-*` 状态 / `file-*` 文件类型），放大镜只能=查找，软盘只能=保存
8. **禁止易困惑图标**——`×` 只作关闭/清除（删除必须垃圾桶+danger 色）、箭头不得一箭两义、`+/-` 只作增减、近形图标禁止同屏异义；图标达意不足必须配文字 tooltip + aria-label

**快捷键纪律**（check-shortcuts，随服务层落地）：

9. **同一键位只准绑定一个命令**（首个独占；冲突时相关命令自动挂起，命令面板仍可运行）；输入框/编辑器聚焦时默认不触发，需 `allowInInput` 显式放行；避开浏览器/系统保留键位（Ctrl+C/V/X/A/Z/Y/F/P/W/T/N、F5/F11/F12）

**国际化纪律**（check-i18n）：

10. 同一 locales 目录下所有语言包的叶子 key **完全对齐**（禁缺 key / 多 key）；所有面向用户的文案一律走 i18n key，禁止散落硬编码

**复制纪律**（check-copy，详见设计文档 §6.6.11）：

11. **剪贴板唯一出口** `@ux/services#copyText`，禁止组件直连 `navigator.clipboard` / `execCommand('copy')`；**Ctrl+C 只允许组件内本地接管**（`@ux/composables#handleCopyShortcut`，禁止注册全局快捷键），有文本选区/编辑控件时放行原生；复制文本格式统一走 `formatCopy*` / `formatLogEntries`；菜单里的 `shortcut: 'Ctrl+C'` 仅为展示提示，须标注 `shortcut-exempt`

## 端到端测试（Playwright）

单元测试（vitest + happy-dom）覆盖不到「真实浏览器里的布局、滚动、焦点与指针命中」，这部分由 Playwright 在 playground 上验证：

- **组织**：`e2e/` 下按主题拆分——`playground.spec.ts`（外壳 / 五分区 / 主题切换与黑暗持久化 / 视觉特效（丝光·金属·磨砂·滑块）/ UxSplash / 语言持久化 / 无控制台错误）、`keyboard.spec.ts`（Ctrl+K 面板、菜单按钮、页签方向键）、`overlays.spec.ts`（浮层开合与外部点击、对话框焦点陷阱、通知）、`data-table.spec.ts`（10 万行虚拟滚动、列头排序）、`config-list.spec.ts`（UxConfigList 渲染/展开记忆/筛选反馈条）、`tour.spec.ts`（首次访问自动导览、键盘推进、完成记忆）、`a11y.spec.ts`（axe-core：浅色主页面 / 组件分区、暗色、黑暗主题组件分区、命令面板均无 serious/critical 违规）。
- **无障碍门槛**：`a11y.spec.ts` 只阻断 `serious` / `critical` 级违规（当前覆盖 color-contrast 等规则）；令牌层已按 WCAG AA（≥4.5:1）校准功能色前景（`--ux-*-fg`）与 `--ux-fg-subtle`，新增配色须保持该基线。
- **选择器约定**：一律走 `data-ux` / `data-ux-part` 稳定锚点（对应设计文档 §6.3 的 `form`/`slot`/`state`/`a11y` 契约），不依赖样式类名与文案；playground 自身同样补齐锚点：导航 `data-ux="pg-nav"`、分区按钮 `data-ux-tab`、主题按钮 `data-ux-theme`、语言按钮 `data-ux-locale`、内容区 `data-ux="pg-body"` + `data-ux-section`。
- **首次访问导览**：`playwright.config.ts` 用 `storageState` 预置 `uxkit.playground.tour=1`，避免 PatternsDemo 的 TourGuide 自动全屏启动（遮罩会拦截点击，`onReflow` 会在滚动时反复 `scrollIntoView` 让元素永不稳定）；导览自身行为由 `tour.spec.ts` 显式清除标记后单独覆盖。
- **CI**：`ci.yml` 的 `e2e` job 安装 chromium 后运行 `pnpm test:e2e`（webServer 自动拉起 playground），失败时上传 `playwright-report/` 与 `test-results/`。

## 菜单设计规范（右键菜单 / 工具菜单）

依据 WAI-ARIA APG **Menu & Menubar Pattern** 与 Windows/Fluent「Menus vs Context menus」约定，完整规范见 [设计文档 §6.6](docs/UxKit-设计方案.md)。

**边界**：工具菜单（菜单栏/下拉/菜单按钮）宿主是命令元素本身、左键触发、锚定宿主、层级 `--ux-z-dropdown`；右键菜单宿主是有主职责的元素、右键/`Shift+F10`/菜单键触发、按坐标定位、层级 `--ux-z-menu`。

**关键规则**：

1. **单入口**：全局拦截原生 `contextmenu`（`preventDefault`），一律 `openContextMenu` / `openContextMenuAt`（红线 9）。
2. **命令驱动**：菜单项引用命令注册表（`{ command }`）或内联 `run`（纯视图动作）；label/icon/shortcut/when/danger 取自注册表，一处注册、四类入口一致（红线 2）。
3. **键盘完备**：`menu` ↑↓ 循环、`menubar` ←→ 切顶级项、子菜单 ←→ 进出、Enter/Space 执行或展开、Home/End 首末、A–Z 首字母、Esc 关闭并归还焦点（红线 8）。
4. **无障碍**：`role=menu|menubar|menuitem|menuitemcheckbox|menuitemradio|separator`；禁用项 `aria-disabled` 仍可聚焦；子菜单父项 `aria-haspopup`+`aria-expanded`；容器 `aria-label`（红线 10）。
5. **分组与顺序**：常用在前、破坏性垫底并加分隔线；无关命令直接隐藏，常用不可用项 disabled 展示（APG）。
6. **子菜单**：最多 2 级，父项 chevron-right，右缘不足翻转左侧，hover 走廊延迟。
7. **视觉**：全走语义令牌（`--ux-bg-overlay`/`--ux-elev-2`/`--ux-radius-md`），图标 16px 语义唯一、快捷键列右对齐、删除必须垃圾桶 + danger（红线 13/14）。

**当前状态**：`MenuPanel` + `UxContextMenuHost`（单例，含全类型项/子菜单/复选/单选/组标题、数组或 getter 菜单源）、`UxMenuBar`（`role=menubar`）与 `UxDropdown`（menubutton，锚定宿主 + APG 键盘/Esc 归还焦点）已交付并验证；`UxPopover` 提供通用锚定浮层底座（视口翻转 + 外部/Esc 关闭 + 受控/非受控）；`check-commands`（命令引用完整性 + PlatformAdapter 契约）、子菜单 `useHoverIntent` 延迟走廊（~120ms）、`Shift+F10` / 菜单键显式绑定（原生优先 + 兜底合成）均已落地。菜单项 `{ command }` 内置映射仍由应用层按注册表生成 `MenuItem[]`（组件层不反向依赖 services）。

## 面板列表/浏览器布局规范（侧栏 SFTP 类）

依据「单行行布局 + 功能分组 + 状态克制」原则，完整规范见 [设计文档 §6.7 与红线 17/18](docs/UxKit-设计方案.md)。适用于侧栏内的路径型浏览器（SFTP、日志目录、备份文件等）与侧栏列表分区（页签列表等）。

**关键规则**：

1. **四带结构**：位置带（上级 + 路径输入 + 刷新）→ 工具带（过滤 + 视图开关 ｜ 动作，组间 `ux-sep` 分隔）→ 列表带 → 传输带（有传输才出现）；禁止功能无分组平铺成字形按钮堆（红线 17）。**工具带可整体折叠**：位置带尾部 chevron（`aria-expanded`，单图标旋转表达朝向），折叠后保留位置带与恢复入口，偏好持久化、默认展开。
2. **单行行布局**：`[类型图标] 名称 …… 大小右对齐`，行高常量 26px；目录/文件类型由图标承担，不只靠颜色/斜杠；权限串、修改时间等机器信息进 tooltip 不占版面；禁止装饰性数据图形（相对大小条）。
3. **开关可发现**：视图开关必须 `aria-pressed` + 激活药丸底色，与动作按钮分组隔离。
4. **hover 行动作 ≤2 个**（下载/删除等最高频），全量操作走右键菜单（红线 9）。
5. **状态克制（红线 18）**：正常态零图标（或中性微点），loading/失败才显示语义图标；选中强调 ≤2 信号（背景 + 左缘线），文字保持前景色；分区头 = 标题 + 计数徽标，不放图标（父级 rail 已带）。
6. **图标全注册表化**：淘汰 `.*` `⇧` `＋` `↻` `↑` 等字形；使用 `act-level-up` / `act-eye` / `act-link` / `obj-folder-plus` / `act-download` / `act-upload`（红线 13）。

## 发版流程（changesets）

`@ux/*` 各包的版本号与 CHANGELOG 由 [changesets](https://github.com/changesets/changesets) 管理（配置见 [`.changeset/config.json`](.changeset/config.json)，说明见 [`.changeset/README.md`](.changeset/README.md)）。

- **开发时**：`pnpm changeset` 记录改动（选包 + major/minor/patch + 说明），生成的 `.changeset/*.md` **随功能提交**；禁止手改 `version`。
- **发版时**：功能合并进 `master` 后，[`release.yml`](.github/workflows/release.yml) 自动开启/更新 **「chore: version packages」版本 PR**（消费 changeset、提升版本号、更新内部依赖区间、写 CHANGELOG）；合并该 PR 即完成发版。
- **npm 发布（可选）**：仓库配置 `NPM_TOKEN` 后，在 `release.yml` 的 changesets action 补 `publish: pnpm release` 即可推送 `@ux/*`；未配置时流程止步于版本 PR。
- `@ux/playground` 已 `ignore`（演示应用不参与版本管理）；被依赖包发版时内部依赖区间按 `updateInternalDependencies: patch` 自动跟随。
- **前提**：工作流已声明 `contents: write` + `pull-requests: write`，但仓库设置会封顶该权限——需在 `Settings → Actions → General` 选择 **Read and write permissions** 并勾选 **Allow GitHub Actions to create and approve pull requests**，否则版本 PR 步骤会失败（详见 [`.changeset/README.md`](.changeset/README.md)）。

## 主题切换
```ts
import { applyTheme, FX_SHEEN, getToken } from '@ux/tokens'

applyTheme('dark')                        // 三通道同步：data-color-mode + .dark + color-scheme
applyTheme('dark-silk')                   // 第三主题「黑暗」：data-color-mode=dark-silk + .dark/.dark-silk 双类（平台通道归入 dark）
applyTheme('light', { fx: [FX_SHEEN] })   // 视觉特效通道与主题解耦：任意主题可显式叠加丝光/金属/磨砂（dark-silk 默认携带 sheen）
applyTheme('system', { syncPlatform })    // 跟随系统，并回写 Electron nativeTheme / Tauri set_theme
getToken('--ux-accent')                   // JS 场景运行时读令牌（图表/画布），禁止 JS 硬编码颜色
```
