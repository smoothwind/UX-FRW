import { getPlatformAdapter } from './platform'

/**
 * 复制文本到系统剪贴板（UxKit 统一出口）。
 *
 * 降级链：PlatformAdapter.clipboard（宿主：Tauri clipboard 插件 / Electron clipboard）
 * → navigator.clipboard → 旧式 textarea + execCommand。
 *
 * 返回是否成功；成功/失败提示由 UI 层自行决定（notify + i18n 文案），
 * services 层不反向依赖 components。
 */
export async function copyText(text: string): Promise<boolean> {
  const host = getPlatformAdapter()?.clipboard
  if (host) {
    try {
      await host.writeText(text)
      return true
    } catch {
      // 宿主剪贴板不可用（权限/非聚焦）→ 继续降级到浏览器路径
    }
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // navigator.clipboard 被拒（权限/非聚焦）→ execCommand 兜底
  }
  return legacyCopy(text)
}

/** 旧式兜底：WebView/无 Clipboard API 环境下仍可复制（happy-dom 单测亦可桩） */
function legacyCopy(text: string): boolean {
  try {
    const host = document.createElement('textarea')
    host.value = text
    host.setAttribute('readonly', '')
    host.style.position = 'fixed'
    host.style.top = '-9999px'
    host.style.opacity = '0'
    document.body.appendChild(host)
    host.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(host)
    return ok
  } catch {
    return false
  }
}

/* ---------- 复制文本格式化原语（格式单一来源，见设计方案 §6.6.11） ---------- */

/** 列级复制取值覆盖（结构与 patterns#DataTableColumn 兼容，services 不反向依赖上层） */
export interface CopyColumnSpec {
  copyText?: (value: unknown) => string
}

/** 单元格复制文本：列级 `copyText` 优先 → null/undefined 空串 → 对象 JSON → String */
export function formatCopyCell(value: unknown, column?: CopyColumnSpec): string {
  if (column?.copyText) return column.copyText(value)
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/** 一行复制文本：按视图列序 Tab 分隔（Excel 惯例） */
export function formatCopyRow(
  cells: readonly unknown[],
  columns: readonly CopyColumnSpec[] = [],
): string {
  return cells.map((value, i) => formatCopyCell(value, columns[i])).join('\t')
}

/** 多行复制文本：行间换行、列间 Tab */
export function formatCopyRows(
  rows: readonly (readonly unknown[])[],
  columns: readonly CopyColumnSpec[] = [],
): string {
  return rows.map((row) => formatCopyRow(row, columns)).join('\n')
}

/** 整列复制文本：每行一条 */
export function formatCopyColumn(
  rows: readonly (readonly unknown[])[],
  col: number,
  columns: readonly CopyColumnSpec[] = [],
): string {
  return rows.map((row) => formatCopyCell(row[col], columns[col])).join('\n')
}

/** 日志复制所需字段（结构与 composables#LogEntry 兼容） */
export interface CopyLogEntry {
  /** 时间戳（ms） */
  time: number
  level: string
  title: string
  detail?: string
}

/** 本地时间 HH:mm:ss */
export function formatClockTime(time: number): string {
  const d = new Date(time)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** 单条日志复制文本：`HH:mm:ss [级别] 标题` + 换行 + 详情 */
export function formatLogEntry(entry: CopyLogEntry): string {
  const head = `${formatClockTime(entry.time)} [${entry.level.toUpperCase()}] ${entry.title}`
  return entry.detail ? `${head}\n${entry.detail}` : head
}

/** 多条日志复制文本：逐条按 `formatLogEntry` 输出，行间换行 */
export function formatLogEntries(entries: readonly CopyLogEntry[]): string {
  return entries.map(formatLogEntry).join('\n')
}
