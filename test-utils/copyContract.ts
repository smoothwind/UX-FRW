import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'

/**
 * 复制行为契约（设计方案 §6.6.11）——任何新增可复制组件都应跑这一套。
 *
 * 固定断言两条行为红线：
 * 1. Ctrl+C 写入统一格式的复制文本（组件内部已选中/活动对象）；
 * 2. 存在文本选区时放行浏览器原生复制，不得抢占。
 *
 * 用法（在各组件 *.test.ts 内）：
 * ```ts
 * describeCopyContract({
 *   name: 'UxDataTable',
 *   mount: async () => {
 *     const w = await mountTable()
 *     await firstCell(w).trigger('click') // 置为可复制状态
 *     return w
 *   },
 *   pressCopy: (w) => table(w).trigger('keydown', { key: 'c', ctrlKey: true }),
 *   expected: '3',
 * })
 * ```
 */
export interface CopyContractSample {
  /** 组件名（describe 标题） */
  name: string
  /** 挂载组件并把选中/活动对象置于可复制状态 */
  mount: () => VueWrapper | Promise<VueWrapper>
  /** 在可复制状态下派发 Ctrl+C */
  pressCopy: (wrapper: VueWrapper) => Promise<unknown> | unknown
  /** 期望写入剪贴板的文本 */
  expected: string
}

export function describeCopyContract(sample: CopyContractSample): void {
  describe(`${sample.name} 复制契约`, () => {
    let wrapper: VueWrapper | null = null
    let writeText: ReturnType<typeof vi.fn>

    beforeEach(() => {
      writeText = vi.fn().mockResolvedValue(undefined)
      vi.stubGlobal('navigator', { clipboard: { writeText } })
    })

    afterEach(() => {
      wrapper?.unmount()
      wrapper = null
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    it('Ctrl+C 写入统一格式的复制文本', async () => {
      wrapper = await sample.mount()
      await sample.pressCopy(wrapper)
      expect(writeText).toHaveBeenCalledWith(sample.expected)
    })

    it('有文本选区时放行原生复制（不写入剪贴板）', async () => {
      wrapper = await sample.mount()
      vi.spyOn(window, 'getSelection').mockReturnValue({
        toString: () => 'selected text',
      } as unknown as Selection)

      await sample.pressCopy(wrapper)
      expect(writeText).not.toHaveBeenCalled()
    })
  })
}
