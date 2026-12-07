import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import UxDataTable from './UxDataTable.vue'
import type { DataTableColumn } from '../types'
import { describeCopyContract } from '../../../../test-utils/copyContract'

class ResizeObserverStub {
  static instances: ResizeObserverStub[] = []
  callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
    ResizeObserverStub.instances.push(this)
  }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  trigger(): void {
    this.callback([], this as unknown as ResizeObserver)
  }
}

const columns: DataTableColumn[] = [
  { name: 'id', width: 80, align: 'right' },
  { name: 'score', width: 110, align: 'right' },
]

/** id 列 = 原始行号 + 1，score 列含 null（null 恒排最前） */
const rows: unknown[][] = [
  [3, 30], // index 0
  [1, 10], // index 1
  [2, null], // index 2
  [4, 20], // index 3
]

async function mountTable(props: Record<string, unknown> = {}) {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)

  const wrapper = mount(UxDataTable, {
    props: { columns, rows, rowHeight: 28, ...props },
  })

  const table = wrapper.find('[data-ux="data-table"]')
  Object.defineProperty(table.element, 'clientHeight', { value: 280, configurable: true })
  ResizeObserverStub.instances[ResizeObserverStub.instances.length - 1].trigger()
  await nextTick()
  return wrapper
}

function bodyRows(wrapper: VueWrapper) {
  return wrapper.find('[data-ux-part="table-body"]').findAll('[role="row"]')
}

function rowTexts(wrapper: VueWrapper) {
  return bodyRows(wrapper).map((row) =>
    row.findAll('[role="gridcell"]').map((cell) => cell.text()),
  )
}

describe('UxDataTable', () => {
  beforeEach(() => {
    ResizeObserverStub.instances = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('虚拟滚动：只渲染视口窗口，占位高度 = 行数 × 行高', async () => {
    const big = Array.from({ length: 500 }, (_, i) => [i + 1, i])
    const wrapper = await mountTable({ rows: big })

    // clientHeight 280 / 28 = 10 行可见，+1 + overscan 6*2 = 23 行窗口
    expect(bodyRows(wrapper)).toHaveLength(23)
    expect(wrapper.find('.ux-dt__spacer').attributes('style')).toContain('height: 14000px')
    // 首行从 index 0 开始
    expect(rowTexts(wrapper)[0]).toEqual(['1', '0'])
  })

  it('滚动后窗口平移，渲染行顶部偏移对齐 startIndex', async () => {
    const big = Array.from({ length: 500 }, (_, i) => [i + 1, i])
    const wrapper = await mountTable({ rows: big })
    const table = wrapper.find('[data-ux="data-table"]')

    table.element.scrollTop = 2800 // 100 行
    await table.trigger('scroll')
    await nextTick()

    // startIndex = 100 - 6(overscan) = 94 → 首行是原始第 95 行
    expect(rowTexts(wrapper)[0]).toEqual(['95', '94'])
    const firstRow = bodyRows(wrapper)[0]
    expect(firstRow.attributes('style')).toContain('top: 2632px') // 94 * 28
  })

  it('点击列头排序：数字列升/降序切换，aria-sort 同步', async () => {
    const wrapper = await mountTable()
    const scoreHeader = wrapper.findAll('[role="columnheader"]')[1]

    expect(scoreHeader.attributes('aria-sort')).toBe('none')

    await scoreHeader.trigger('click')
    expect(scoreHeader.attributes('aria-sort')).toBe('ascending')
    // 升序：null(2) 最前，然后 10(1) / 20(3) / 30(0)
    expect(rowTexts(wrapper).map((r) => r[0])).toEqual(['2', '1', '4', '3'])
    expect(scoreHeader.classes()).toContain('is-sorted')

    await scoreHeader.trigger('click')
    expect(scoreHeader.attributes('aria-sort')).toBe('descending')
    expect(rowTexts(wrapper).map((r) => r[0])).toEqual(['3', '4', '1', '2'])

    // 未排序列保持 none
    expect(wrapper.findAll('[role="columnheader"]')[0].attributes('aria-sort')).toBe('none')
  })

  it('排序后事件上报原始行号（cellContext / rowCopy）', async () => {
    const wrapper = await mountTable()
    const scoreHeader = wrapper.findAll('[role="columnheader"]')[1]
    await scoreHeader.trigger('click') // 升序：[2,null] 排第一
    await scoreHeader.trigger('click') // 降序：index 0（id=3）排第一

    const firstCell = bodyRows(wrapper)[0].findAll('[role="gridcell"]')[0]
    await firstCell.trigger('contextmenu', { clientX: 11, clientY: 22 })

    const ctx = wrapper.emitted('cellContext')?.[0][0] as {
      row: number
      col: number
      value: unknown
      x: number
      y: number
    }
    expect(ctx).toEqual({ row: 0, col: 0, value: 3, x: 11, y: 22 })

    await firstCell.trigger('dblclick')
    expect(wrapper.emitted('rowCopy')?.[0]).toEqual([0])
  })

  it('null 单元格渲染为空 + is-null 标记，对象走 JSON 序列化', async () => {
    const wrapper = await mountTable({
      rows: [
        [1, { a: 1 }], // index 0
        [2, null], // index 1
      ],
    })
    const texts = rowTexts(wrapper)
    expect(texts[0][1]).toBe('{"a":1}')
    expect(texts[1][1]).toBe('')

    const nullCell = bodyRows(wrapper)[1].findAll('[role="gridcell"]')[1]
    expect(nullCell.classes()).toContain('is-null')
  })

  it('sortable=false：列头禁用且点击不排序', async () => {
    const wrapper = await mountTable({ sortable: false })
    const headers = wrapper.findAll('[role="columnheader"]')

    for (const header of headers) {
      expect(header.attributes('disabled')).toBeDefined()
      expect(header.attributes('aria-sort')).toBeUndefined()
    }

    await headers[1].trigger('click')
    expect(headers[1].attributes('aria-sort')).toBeUndefined()
    // 保持原始顺序
    expect(rowTexts(wrapper).map((r) => r[0])).toEqual(['3', '1', '2', '4'])
  })

  it('列宽走 column.width，缺省 160', async () => {
    const wrapper = await mountTable()
    const cells = bodyRows(wrapper)[0].findAll('[role="gridcell"]')
    expect(cells[0].attributes('style')).toContain('width: 80px')
    expect(cells[1].attributes('style')).toContain('width: 110px')

    const wrapper2 = await mountTable({ columns: [{ name: 'only' }], rows: [['x']] })
    expect(
      bodyRows(wrapper2)[0].findAll('[role="gridcell"]')[0].attributes('style'),
    ).toContain('width: 160px')
  })
})

describe('UxDataTable 行高令牌模式（§3.2，rowHeight 缺省消费 --ux-row-h）', () => {
  /** 受控令牌值：getComputedStyle stub 读取此变量，测试中改值模拟触控档切换 */
  let tokenRowH: string
  let tokenSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    ResizeObserverStub.instances = []
    tokenRowH = '40px'
    tokenSpy = vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) => (name === '--ux-row-h' ? tokenRowH : ''),
    } as CSSStyleDeclaration)
    document.documentElement.removeAttribute('data-ux-viewport')
  })

  afterEach(() => {
    tokenSpy.mockRestore()
    document.documentElement.removeAttribute('data-ux-viewport')
  })

  async function mountTokenTable(rowsCount = 500) {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    vi.stubGlobal('ResizeObserver', ResizeObserverStub)
    const big = Array.from({ length: rowsCount }, (_, i) => [i + 1, i])
    const wrapper = mount(UxDataTable, { props: { columns, rows: big } })
    const table = wrapper.find('[data-ux="data-table"]')
    Object.defineProperty(table.element, 'clientHeight', { value: 280, configurable: true })
    ResizeObserverStub.instances[ResizeObserverStub.instances.length - 1].trigger()
    await nextTick()
    return wrapper
  }

  it('缺省消费 --ux-row-h（coarse 档 40px）：窗口/占位按 40 重算', async () => {
    const wrapper = await mountTokenTable()
    // clientHeight 280 / 40 = 7 行可见，+1 + overscan 12 = 20 行窗口
    expect(bodyRows(wrapper)).toHaveLength(20)
    expect(wrapper.find('.ux-dt__spacer').attributes('style')).toContain('height: 20000px')
    expect(bodyRows(wrapper)[0].attributes('style')).toContain('height: 40px')
    wrapper.unmount()
  })

  it('样式表缺失（隔离单测环境）回退桌面档 26px', async () => {
    tokenRowH = ''
    const wrapper = await mountTokenTable()
    expect(bodyRows(wrapper)[0].attributes('style')).toContain('height: 26px')
    expect(wrapper.find('.ux-dt__spacer').attributes('style')).toContain('height: 13000px')
    wrapper.unmount()
  })

  it('data-ux-viewport 根属性变化 → 重读令牌 remeasure（不裸 matchMedia）', async () => {
    const wrapper = await mountTokenTable()
    expect(bodyRows(wrapper)[0].attributes('style')).toContain('height: 40px')

    tokenRowH = '36px'
    document.documentElement.setAttribute('data-ux-viewport', 'sm coarse portrait')
    // MutationObserver 回调走微任务，宏任务兜底等一拍
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(bodyRows(wrapper)[0].attributes('style')).toContain('height: 36px')
    wrapper.unmount()
  })

  it('显式 rowHeight prop 优先，令牌变化不干扰（确定性消费方）', async () => {
    const wrapper = await mount(UxDataTable, {
      props: { columns, rows: [[1, 10]], rowHeight: 28 },
    })
    expect(bodyRows(wrapper)[0].attributes('style')).toContain('height: 28px')

    document.documentElement.setAttribute('data-ux-viewport', 'sm coarse portrait')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(bodyRows(wrapper)[0].attributes('style')).toContain('height: 28px')
    wrapper.unmount()
  })
})

describe('UxDataTable 复制（选中模型 + Ctrl+C + 右键菜单）', () => {
  beforeEach(() => {
    ResizeObserverStub.instances = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function stubClipboard() {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    return writeText
  }

  function keydownCtrlC(wrapper: VueWrapper) {
    return wrapper.find('[data-ux="data-table"]').trigger('keydown', { key: 'c', ctrlKey: true })
  }

  it('单击单元格后 Ctrl+C 复制原值（null 复制为空串）', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable()

    // 视图顺序 [3,1,2,4]：第 3 行 id=2 / score=null
    const cells = bodyRows(wrapper)[2].findAll('[role="gridcell"]')
    await cells[0].trigger('click')
    await keydownCtrlC(wrapper)
    expect(writeText).toHaveBeenLastCalledWith('2')

    await cells[1].trigger('click')
    await keydownCtrlC(wrapper)
    expect(writeText).toHaveBeenLastCalledWith('')
  })

  it('有文本选区时不接管 Ctrl+C（放行浏览器原生复制）', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable()
    await bodyRows(wrapper)[0].findAll('[role="gridcell"]')[0].trigger('click')

    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'selected text',
    } as unknown as Selection)
    await keydownCtrlC(wrapper)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('双击复制整行（Tab 分隔），同时保留 rowCopy 事件', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable()

    await bodyRows(wrapper)[0].findAll('[role="gridcell"]')[0].trigger('dblclick')
    expect(writeText).toHaveBeenCalledWith('3\t30')
    expect(wrapper.emitted('rowCopy')?.[0]).toEqual([0])
  })

  it('selectable：Ctrl+单击多选行后 Ctrl+C 按视图顺序整行复制', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable({ selectable: true })

    const rows = bodyRows(wrapper)
    await rows[0].findAll('[role="gridcell"]')[0].trigger('click', { ctrlKey: true })
    await rows[1].findAll('[role="gridcell"]')[0].trigger('click', { ctrlKey: true })
    await rows[2].findAll('[role="gridcell"]')[0].trigger('click', { ctrlKey: true })
    expect(rows[0].classes()).toContain('is-selected')
    expect(rows[1].classes()).toContain('is-selected')

    await keydownCtrlC(wrapper)
    expect(writeText).toHaveBeenLastCalledWith('3\t30\n1\t10\n2\t')
  })

  it('方向键移动活动单元格并按原始行号定位（排序后仍稳定）', async () => {
    stubClipboard()
    const wrapper = await mountTable()
    const table = wrapper.find('[data-ux="data-table"]')

    await table.trigger('keydown', { key: 'ArrowDown' })
    await table.trigger('keydown', { key: 'ArrowRight' })
    const active = wrapper.find('.ux-dt__td.is-active')
    // 视图第 2 行（原始 index 1）+ 第 2 列
    expect(active.text()).toBe('10')
  })

  it('表头右键菜单：复制列名 / 复制本列值 / 取消排序', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable()
    const { UxContextMenuHost, closeContextMenu } = await import('@ux/components')
    const host = mount(UxContextMenuHost, { attachTo: document.body })

    const header = wrapper.findAll('[role="columnheader"]')[0]
    await header.trigger('contextmenu')
    await nextTick()
    const items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'))
    expect(items.map((el) => el.textContent?.trim())).toEqual(['复制列名', '复制本列值', '取消排序'])
    // 未排序时「取消排序」禁用
    expect(items[2].disabled).toBe(true)

    items[0].click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('id'))

    await header.trigger('contextmenu')
    await nextTick()
    const again = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'))
    again[1].click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('3\n1\n2\n4'))

    closeContextMenu()
    host.unmount()
  })

  it('单元格右键菜单：复制单元格 / 复制整行 / 复制本列', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable()
    const { UxContextMenuHost, closeContextMenu } = await import('@ux/components')
    const host = mount(UxContextMenuHost, { attachTo: document.body })

    const cell = bodyRows(wrapper)[1].findAll('[role="gridcell"]')[1]
    await cell.trigger('contextmenu')
    await nextTick()
    const items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'))
    expect(items.map((el) => el.querySelector('.ux-menu__item-label')?.textContent?.trim())).toEqual([
      '复制单元格',
      '复制整行',
      '复制本列',
    ])

    items[0].click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('10'))

    await cell.trigger('contextmenu')
    await nextTick()
    document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]')[1].click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('1\t10'))

    await cell.trigger('contextmenu')
    await nextTick()
    document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]')[2].click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('30\n10\n\n20'))

    closeContextMenu()
    host.unmount()
  })

  it('列级 copyText 覆盖复制取值（显示仍是 display）', async () => {
    const writeText = stubClipboard()
    const wrapper = await mountTable({
      columns: [
        { name: 'id' },
        { name: 'score', copyText: (v: unknown) => `score=${String(v)}` },
      ],
      rows: [[1, 10]],
    })

    await bodyRows(wrapper)[0].findAll('[role="gridcell"]')[1].trigger('click')
    await keydownCtrlC(wrapper)
    expect(writeText).toHaveBeenLastCalledWith('score=10')
    // 渲染不受 copyText 影响
    expect(rowTexts(wrapper)[0][1]).toBe('10')
  })
})

// 共享复制契约（设计方案 §6.6.11）：Ctrl+C 写入 + 有选区放行原生
describeCopyContract({
  name: 'UxDataTable',
  async mount() {
    const wrapper = await mountTable()
    await bodyRows(wrapper)[0].findAll('[role="gridcell"]')[0].trigger('click')
    return wrapper
  },
  pressCopy: (wrapper) =>
    wrapper.find('[data-ux="data-table"]').trigger('keydown', { key: 'c', ctrlKey: true }),
  expected: '3',
})


