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
