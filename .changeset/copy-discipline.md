---
'@ux/composables': minor
'@ux/services': minor
'@ux/components': patch
'@ux/patterns': patch
---

feat(composables): 复制纪律原语与静态检查（check-copy）

- composables 新增 `useCopyHotkey` / `handleCopyShortcut` / `isCopyShortcut` / `isEditableTarget` / `hasTextSelection`；`services` 快捷键的编辑态判定改为复用同一实现（依赖方向 services → composables）
- services 新增复制格式原语 `formatCopyCell` / `formatCopyRow` / `formatCopyRows` / `formatCopyColumn` / `formatClockTime` / `formatLogEntry` / `formatLogEntries`
- `UxDataTable` / `LogPanel` / `UxTree` 与 playground 示例改用原语（行为不变，消除三处重复实现）
- 新增 `scripts/check-copy.mjs`（CP1 剪贴板唯一出口 / CP2 禁手写 Ctrl+C / CP3 格式原语 / CP4 菜单提示豁免 / CP5 提示 i18n / CP6 非键盘入口）并接入 `pnpm check`
- `check-shortcuts` 新增 S3：命令注册占用保留键位 = 错误（`shortcut-exempt` 对全局注册无效）
- 新增共享契约测试 `test-utils/copyContract.ts`（每个可复制组件跑同一套 Ctrl+C 断言）
- 新增 `scripts/check-changeset.mjs`：PR 改 `packages/*/src` 未附 changeset 即失败
- 文档：设计方案 §6.1/§6.6.11/§7、PRINCIPLES、README、CONTRIBUTING 同步
