import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  handleCopyShortcut,
  hasTextSelection,
  isCopyShortcut,
  isEditableTarget,
  useCopyHotkey,
} from './useCopyHotkey'

function key(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', { cancelable: true, ...init })
}

function stubSelection(text: string): void {
  vi.spyOn(window, 'getSelection').mockReturnValue({
    toString: () => text,
  } as unknown as Selection)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('isCopyShortcut', () => {
  it('Ctrl+C / Cmd+C 命中；Alt/Shift 组合不命中', () => {
    expect(isCopyShortcut(key({ key: 'c', ctrlKey: true }))).toBe(true)
    expect(isCopyShortcut(key({ key: 'C', metaKey: true }))).toBe(true)
    expect(isCopyShortcut(key({ key: 'c', ctrlKey: true, shiftKey: true }))).toBe(false)
    expect(isCopyShortcut(key({ key: 'c', ctrlKey: true, altKey: true }))).toBe(false)
    expect(isCopyShortcut(key({ key: 'v', ctrlKey: true }))).toBe(false)
  })
})

describe('isEditableTarget', () => {
  it('输入控件 / contenteditable 判为编辑态，普通元素不是', () => {
    expect(isEditableTarget(document.createElement('input'))).toBe(true)
    expect(isEditableTarget(document.createElement('textarea'))).toBe(true)
    expect(isEditableTarget(document.createElement('select'))).toBe(true)
    const editable = document.createElement('div')
    editable.contentEditable = 'true'
    expect(isEditableTarget(editable)).toBe(true)
    expect(isEditableTarget(document.createElement('div'))).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })
})

describe('handleCopyShortcut', () => {
  it('命中：preventDefault + stopPropagation 并执行复制', () => {
    stubSelection('')
    const onCopy = vi.fn()
    const e = key({ key: 'c', ctrlKey: true })
    const stop = vi.spyOn(e, 'stopPropagation')
    expect(handleCopyShortcut(e, onCopy)).toBe(true)
    expect(e.defaultPrevented).toBe(true)
    expect(stop).toHaveBeenCalledTimes(1)
    expect(onCopy).toHaveBeenCalledTimes(1)
  })

  it('有文本选区时放行原生复制（不拦截、不复制）', () => {
    stubSelection('selected')
    const onCopy = vi.fn()
    const e = key({ key: 'c', ctrlKey: true })
    expect(handleCopyShortcut(e, onCopy)).toBe(false)
    expect(e.defaultPrevented).toBe(false)
    expect(onCopy).not.toHaveBeenCalled()
    expect(hasTextSelection()).toBe(true)
  })

  it('编辑控件内不接管', () => {
    stubSelection('')
    const onCopy = vi.fn()
    const input = document.createElement('input')
    const e = key({ key: 'c', ctrlKey: true })
    Object.defineProperty(e, 'target', { value: input })
    expect(handleCopyShortcut(e, onCopy)).toBe(false)
    expect(onCopy).not.toHaveBeenCalled()
  })

  it('enabled 为假时不接管（无选区 / 禁用对象）', () => {
    stubSelection('')
    const onCopy = vi.fn()
    const e = key({ key: 'c', ctrlKey: true })
    expect(handleCopyShortcut(e, onCopy, () => false)).toBe(false)
    expect(onCopy).not.toHaveBeenCalled()
    expect(e.defaultPrevented).toBe(false)
  })

  it('非 Ctrl+C 键位直接放行', () => {
    const onCopy = vi.fn()
    expect(handleCopyShortcut(key({ key: 'ArrowDown' }), onCopy)).toBe(false)
    expect(onCopy).not.toHaveBeenCalled()
  })
})

describe('useCopyHotkey', () => {
  it('返回可绑定的处理器，enabled 生效', () => {
    stubSelection('')
    const onCopy = vi.fn()
    const handler = useCopyHotkey({ onCopy, enabled: () => true })
    expect(handler(key({ key: 'c', ctrlKey: true }))).toBe(true)
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(handler(key({ key: 'c', ctrlKey: true }))).toBe(true)
    expect(onCopy).toHaveBeenCalledTimes(2)
  })
})
