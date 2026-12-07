/**
 * 复制快捷键接管（Ctrl+C）—— UxKit 唯一实现。
 *
 * 设计红线（设计方案 §6.6.11）：
 * 1. Ctrl+C 属浏览器/系统保留键位，**禁止注册为全局快捷键**（红线 15）；
 *    只允许组件内部本地接管。
 * 2. 接管条件：焦点在组件内 + 无文本选区（有选区放行原生复制）+ 有选中/活动对象 + 未禁用。
 * 3. 接管后 `preventDefault + stopPropagation`，避免宿主与上层监听重复处理。
 *
 * 组件禁止自行判 `(e.ctrlKey || e.metaKey) && e.key === 'c'`（check-copy CP2 强制）。
 */

/** Ctrl/Cmd + C（排除 Alt/Shift 组合，避免与「复制为…」类自定义键位混淆） */
export function isCopyShortcut(e: KeyboardEvent): boolean {
  return (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    !e.shiftKey &&
    (e.key === 'c' || e.key === 'C')
  )
}

/** 编辑控件内不接管键盘（输入框 / 文本域 / 下拉 / contenteditable 走原生行为） */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true
}

/** 当前是否存在文本选区（存在则放行浏览器原生复制） */
export function hasTextSelection(): boolean {
  if (typeof window === 'undefined') return false
  return (window.getSelection()?.toString() ?? '').length > 0
}

/**
 * 尝试接管一次 Ctrl+C：命中且允许时执行 `onCopy` 并返回 `true`。
 *
 * @param enabled 业务前置条件（有活动对象、未禁用等）；缺省恒可接管
 */
export function handleCopyShortcut(
  e: KeyboardEvent,
  onCopy: () => void,
  enabled?: () => boolean,
): boolean {
  if (!isCopyShortcut(e)) return false
  if (isEditableTarget(e.target)) return false
  if (hasTextSelection()) return false
  if (enabled && !enabled()) return false
  e.preventDefault()
  e.stopPropagation()
  onCopy()
  return true
}

export interface CopyHotkeyOptions {
  /** 复制动作：调用前已确认快捷键命中且可接管 */
  onCopy: () => void
  /** 业务前置条件（有选中/活动对象、未禁用等） */
  enabled?: () => boolean
}

/** 组件友好包装：`const onCopyKey = useCopyHotkey({ onCopy })` → `@keydown="onCopyKey"` */
export function useCopyHotkey(options: CopyHotkeyOptions): (e: KeyboardEvent) => boolean {
  return (e) => handleCopyShortcut(e, options.onCopy, options.enabled)
}
