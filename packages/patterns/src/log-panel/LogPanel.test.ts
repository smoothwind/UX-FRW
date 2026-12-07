import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import LogPanel from './LogPanel.vue'
import { useActivityLog } from '@ux/composables'
import { describeCopyContract } from '../../../../test-utils/copyContract'

const FIXED_NOW = new Date(2026, 9, 19, 9, 5, 7).getTime()

async function mountPanel() {
  const log = useActivityLog({ now: () => FIXED_NOW })
  log.push('info', '连接已建立', 'host=127.0.0.1\nport=3306')
  log.push('warn', '慢查询 1.2s')
  log.push('error', 'SQL 执行失败', 'Error: duplicate key')

  // 预置滚动几何：scrollHeight 800 / clientHeight 200，便于断言自动滚动
  const wrapper = mount(LogPanel, { props: { log, label: '活动日志' } })
  const list = wrapper.find('[data-ux-part="log-body"]')
  Object.defineProperty(list.element, 'scrollHeight', { value: 800, configurable: true })
  Object.defineProperty(list.element, 'clientHeight', { value: 200, configurable: true })
  await nextTick()
  return { wrapper, log, list }
}

function rows(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('.ux-log__row')
}

describe('LogPanel', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('渲染条目：级别图标行、时间 HH:mm:ss、detail 行可聚焦', async () => {
    const { wrapper } = await mountPanel()

    expect(rows(wrapper)).toHaveLength(3)
    expect(wrapper.find('[data-ux="log-panel"]').attributes('aria-label')).toBe('活动日志')

    const first = rows(wrapper)[0]
    expect(first.find('.ux-log__time').text()).toBe('09:05:07')
    expect(first.find('.ux-log__title').text()).toBe('连接已建立')
    expect(first.classes()).toContain('ux-log__row--info')
    expect(first.attributes('role')).toBe('button')
    expect(first.attributes('tabindex')).toBe('0')

    // 无 detail 的行不可交互
    expect(rows(wrapper)[1].attributes('role')).toBeUndefined()
    // 级别过滤计数 chip
    expect(wrapper.find('.ux-chip').text()).toBe('3')
  })

  it('级别过滤：只显示对应级别，计数跟随变化', async () => {
    const { wrapper } = await mountPanel()
    const radios = wrapper.findAll('[role="radio"]')

    await radios[1].trigger('click') // 错误
    await nextTick()

    const visible = rows(wrapper)
    expect(visible).toHaveLength(1)
    expect(visible[0].find('.ux-log__title').text()).toBe('SQL 执行失败')
    expect(visible[0].classes()).toContain('ux-log__row--error')
    expect(wrapper.find('.ux-chip').text()).toBe('1')

    await radios[0].trigger('click') // 全部
    await nextTick()
    expect(rows(wrapper)).toHaveLength(3)
  })

  it('详情展开/折叠：点击与 Enter/Space 均可切换', async () => {
    const { wrapper } = await mountPanel()
    const first = rows(wrapper)[0]

    expect(wrapper.find('.ux-log__detail').exists()).toBe(false)

    await first.trigger('click')
    const detail = wrapper.find('.ux-log__detail')
    expect(detail.exists()).toBe(true)
    expect(detail.text()).toContain('host=127.0.0.1')

    await rows(wrapper)[0].trigger('keydown.space')
    expect(wrapper.find('.ux-log__detail').exists()).toBe(false)

    await rows(wrapper)[0].trigger('keydown.enter')
    expect(wrapper.find('.ux-log__detail').exists()).toBe(true)
  })

  it('自动滚动：新日志写入时贴底；关闭后不再贴底，滚回底部自动恢复', async () => {
    const { wrapper, log, list } = await mountPanel()

    // mount 后已贴底（scrollHeight 800）
    expect(list.element.scrollTop).toBe(800)

    log.push('info', '新日志')
    // watch 里是 nextTick(scrollToBottom)，需两拍才落地
    await nextTick()
    await nextTick()
    expect(list.element.scrollTop).toBe(800)

    // 滚离底部（800 - 100 - 200 = 500 ≥ 4）→ 自动滚动关闭
    list.element.scrollTop = 100
    await list.trigger('scroll')
    await nextTick()
    const toggle = wrapper.find('button[aria-pressed]')
    expect(toggle.attributes('aria-pressed')).toBe('false')

    // 关闭后写入不再贴底
    log.push('info', '离底期间日志')
    await nextTick()
    await nextTick()
    expect(list.element.scrollTop).toBe(100)

    // 滚回底部（800 - 800 - 200 < 4）→ 自动恢复并立即贴底
    list.element.scrollTop = 800
    await list.trigger('scroll')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    await nextTick()
    await nextTick()
    expect(list.element.scrollTop).toBe(800)
  })

  it('挂载即 markOpened：未读错误清零；清空按钮清空并显示空态', async () => {
    const log = useActivityLog({ now: () => FIXED_NOW })
    log.push('error', '错误一')
    log.push('error', '错误二')
    expect(log.unreadErrors.value).toBe(2)

    const wrapper = mount(LogPanel, { props: { log } })
    await nextTick()
    expect(log.unreadErrors.value).toBe(0)

    await wrapper.find('button[aria-label="清空"]').trigger('click')
    expect(log.entries.value).toHaveLength(0)
    expect(wrapper.find('.ux-log__empty').text()).toBe('暂无日志')
  })
})

describe('LogPanel 复制', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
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

  async function mountWithHost() {
    const { UxContextMenuHost } = await import('@ux/components')
    const panel = await mountPanel()
    const host = mount(UxContextMenuHost, { attachTo: document.body })
    return { ...panel, host }
  }

  it('行右键：复制此条日志（时间 [级别] 标题 + 详情）', async () => {
    const writeText = stubClipboard()
    const { wrapper, host } = await mountWithHost()

    await rows(wrapper)[0].trigger('contextmenu')
    await nextTick()
    const items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'))
    expect(items.map((el) => el.querySelector('.ux-menu__item-label')?.textContent?.trim())).toEqual([
      '复制此条日志',
      '复制日志详情',
    ])

    items[0].click()
    await vi.waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        '09:05:07 [INFO] 连接已建立\nhost=127.0.0.1\nport=3306',
      ),
    )
    host.unmount()
  })

  it('行内 Ctrl+C 复制该条；有文本选区时放行原生复制', async () => {
    const writeText = stubClipboard()
    const { wrapper } = await mountPanel()

    await rows(wrapper)[1].trigger('keydown', { key: 'c', ctrlKey: true })
    expect(writeText).toHaveBeenLastCalledWith('09:05:07 [WARN] 慢查询 1.2s')

    writeText.mockClear()
    vi.spyOn(window, 'getSelection').mockReturnValue({
      toString: () => 'selected',
    } as unknown as Selection)
    await rows(wrapper)[1].trigger('keydown', { key: 'c', ctrlKey: true })
    expect(writeText).not.toHaveBeenCalled()
  })

  it('工具栏复制全部：按当前级别过滤集输出，行间换行', async () => {
    const writeText = stubClipboard()
    const { wrapper } = await mountPanel()

    await wrapper.find('button[aria-label="复制全部"]').trigger('click')
    expect(writeText).toHaveBeenLastCalledWith(
      '09:05:07 [INFO] 连接已建立\nhost=127.0.0.1\nport=3306\n09:05:07 [WARN] 慢查询 1.2s\n09:05:07 [ERROR] SQL 执行失败\nError: duplicate key',
    )

    // 过滤到「错误」后只复制一条
    await wrapper.findAll('[role="radio"]')[1].trigger('click')
    await nextTick()
    await wrapper.find('button[aria-label="复制全部"]').trigger('click')
    expect(writeText).toHaveBeenLastCalledWith(
      '09:05:07 [ERROR] SQL 执行失败\nError: duplicate key',
    )
  })

  it('展开详情右键复制详情；无详情条目该项禁用', async () => {
    const writeText = stubClipboard()
    const { wrapper, host } = await mountWithHost()

    // 无 detail 的行：复制详情禁用
    await rows(wrapper)[1].trigger('contextmenu')
    await nextTick()
    let items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'))
    expect(items[1].disabled).toBe(true)

    await rows(wrapper)[0].trigger('click')
    await nextTick()
    await wrapper.find('.ux-log__detail').trigger('contextmenu')
    await nextTick()
    items = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]'))
    items[1].click()
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('host=127.0.0.1\nport=3306'))

    host.unmount()
  })
})

// 共享复制契约（设计方案 §6.6.11）：Ctrl+C 写入 + 有选区放行原生
describeCopyContract({
  name: 'LogPanel',
  async mount() {
    const { wrapper } = await mountPanel()
    return wrapper
  },
  pressCopy: (wrapper) =>
    rows(wrapper as ReturnType<typeof mount>)[0].trigger('keydown', { key: 'c', ctrlKey: true }),
  expected: '09:05:07 [INFO] 连接已建立\nhost=127.0.0.1\nport=3306',
})
