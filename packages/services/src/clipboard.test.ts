import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './clipboard'
import { setPlatformAdapter } from './platform'

describe('copyText 降级链', () => {
  afterEach(() => {
    setPlatformAdapter(null)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('优先走宿主剪贴板（PlatformAdapter.clipboard）', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    setPlatformAdapter({ name: 'tauri', clipboard: { writeText } })

    await expect(copyText('hello')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith('hello')
  })

  it('宿主剪贴板失败 → 降级 navigator.clipboard', async () => {
    const hostWrite = vi.fn().mockRejectedValue(new Error('host denied'))
    const navWrite = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    setPlatformAdapter({ name: 'tauri', clipboard: { writeText: hostWrite } })
    vi.stubGlobal('navigator', { clipboard: { writeText: navWrite } })

    await expect(copyText('fallback')).resolves.toBe(true)
    expect(hostWrite).toHaveBeenCalledWith('fallback')
    expect(navWrite).toHaveBeenCalledWith('fallback')
  })

  it('无宿主时走 navigator.clipboard', async () => {
    const navWrite = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText: navWrite } })

    await expect(copyText('web')).resolves.toBe(true)
    expect(navWrite).toHaveBeenCalledWith('web')
  })

  it('navigator 失败 → 旧式 execCommand 兜底', async () => {
    const navWrite = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText: navWrite } })
    const exec = vi.fn().mockReturnValue(true)
    Object.defineProperty(document, 'execCommand', { value: exec, configurable: true })

    await expect(copyText('legacy')).resolves.toBe(true)
    expect(exec).toHaveBeenCalledWith('copy')
    // 兜底 textarea 已清理
    expect(document.querySelector('textarea[readonly]')).toBeNull()
  })

  it('所有路径失败返回 false', async () => {
    const navWrite = vi.fn().mockRejectedValue(new Error('denied'))
    vi.stubGlobal('navigator', { clipboard: { writeText: navWrite } })
    const exec = vi.fn().mockReturnValue(false)
    Object.defineProperty(document, 'execCommand', { value: exec, configurable: true })

    await expect(copyText('nope')).resolves.toBe(false)
  })

  it('空文本同样走通（清空剪贴板语义）', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    setPlatformAdapter({ name: 'electron', clipboard: { writeText } })
    await expect(copyText('')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith('')
  })
})
