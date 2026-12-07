import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  copyText,
  formatCopyCell,
  formatCopyColumn,
  formatCopyRows,
  formatLogEntries,
  formatLogEntry,
} from './clipboard'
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

describe('复制文本格式化原语', () => {
  it('单元格：null/undefined 空串、对象 JSON、列级 copyText 覆盖', () => {
    expect(formatCopyCell(null)).toBe('')
    expect(formatCopyCell(undefined)).toBe('')
    expect(formatCopyCell(0)).toBe('0')
    expect(formatCopyCell({ a: 1 })).toBe('{"a":1}')
    expect(formatCopyCell('raw', { copyText: () => 'custom' })).toBe('custom')
  })

  it('多行多列：列间 Tab、行间换行，列级 copyText 按列生效', () => {
    const columns = [{ name: 'id' }, { name: 'score', copyText: (v: unknown) => `${String(v)}分` }]
    expect(
      formatCopyRows(
        [
          [1, 10],
          [2, null],
        ],
        columns,
      ),
    ).toBe('1\t10分\n2\tnull分')
  })

  it('整列：每行一条，缺列取空串', () => {
    const rows = [[1, 10], [2, 20]]
    expect(formatCopyColumn(rows, 1)).toBe('10\n20')
    expect(formatCopyColumn(rows, 2)).toBe('\n')
  })

  it('日志：HH:mm:ss [级别] 标题 + 详情；多条按换行拼接', () => {
    const base = new Date(2026, 0, 1, 9, 5, 7).getTime()
    expect(formatLogEntry({ time: base, level: 'info', title: '连接已建立' })).toBe(
      '09:05:07 [INFO] 连接已建立',
    )
    expect(
      formatLogEntry({ time: base, level: 'error', title: '失败', detail: 'ORA-1\ndetail' }),
    ).toBe('09:05:07 [ERROR] 失败\nORA-1\ndetail')
    expect(
      formatLogEntries([
        { time: base, level: 'info', title: 'a' },
        { time: base, level: 'warn', title: 'b', detail: 'd' },
      ]),
    ).toBe('09:05:07 [INFO] a\n09:05:07 [WARN] b\nd')
  })
})
