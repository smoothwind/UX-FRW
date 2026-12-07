<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { UxIcon, notify, openContextMenu } from '@ux/components'
import { useVirtualRows } from '@ux/composables'
import { copyText, tryUseI18n } from '@ux/services'
import type { DataTableColumn } from '../types'

const props = withDefaults(
  defineProps<{
    columns: DataTableColumn[]
    /** 行矩阵（引用切片，不投影拷贝） */
    rows: unknown[][]
    /** 行高（px）；缺省消费 --ux-row-h（coarse 触控档整档提升，§3.2） */
    rowHeight?: number
    sortable?: boolean
    /** 允许行多选（Ctrl/Shift + 单击）；默认关闭，框架原语不预设编辑态语义 */
    selectable?: boolean
    /** 无障碍名称（红线 10） */
    label?: string
  }>(),
  { sortable: true, selectable: false },
)

const emit = defineEmits<{
  cellContext: [payload: { row: number; col: number; value: unknown; x: number; y: number }]
  rowCopy: [row: number]
}>()

const i18n = tryUseI18n()
function tr(key: string, fallback: string): string {
  if (!i18n) return fallback
  const value = i18n.t(key)
  return value === key ? fallback : value
}

const sortCol = ref(-1)
const sortDir = ref<'asc' | 'desc'>('asc')

function toggleSort(col: number): void {
  if (!props.sortable) return
  if (sortCol.value === col) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortCol.value = col
    sortDir.value = 'asc'
  }
}

/** 排序保持原始行号（事件上报原始索引）；null/undefined 恒排最前 */
const sorted = computed(() => {
  const indexed = props.rows.map((r, i) => ({ cells: r, index: i }))
  if (!props.sortable || sortCol.value < 0) return indexed
  const col = sortCol.value
  const dir = sortDir.value === 'asc' ? 1 : -1
  return indexed.sort((a, b) => {
    const av = a.cells[col]
    const bv = b.cells[col]
    if (av === null || av === undefined) return -dir
    if (bv === null || bv === undefined) return dir
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir
    return String(av).localeCompare(String(bv)) * dir
  })
})

/* ---------- 行高令牌模式（移动端规范 §3.2 实施注意：行高切档 remeasure 路径） ---------- */

/** --ux-row-h 字面量（patterns 不依赖 @ux/tokens，字面量以常量收口） */
const ROW_H_TOKEN = '--ux-row-h'
/** 样式表未加载（隔离单测环境）时的兜底行高 = layout.css 桌面档 */
const FALLBACK_ROW_H = 26

/** 生效行高：显式 prop 优先（确定性消费方）；否则消费 --ux-row-h，随触控档切档 */
const resolvedRowHeight = ref(props.rowHeight ?? FALLBACK_ROW_H)

let viewportAttrObserver: MutationObserver | null = null

function readTokenRowHeight(): void {
  if (props.rowHeight !== undefined) return
  const raw = getComputedStyle(document.documentElement).getPropertyValue(ROW_H_TOKEN).trim()
  const parsed = Number.parseFloat(raw)
  if (Number.isFinite(parsed) && parsed > 0) resolvedRowHeight.value = parsed
}

watch(
  () => props.rowHeight,
  (value) => {
    if (value !== undefined) resolvedRowHeight.value = value
    else readTokenRowHeight()
  },
)

onMounted(() => {
  readTokenRowHeight()
  // 视口通道触发 remeasure（D-5 红线：组件不裸 matchMedia，监听根属性变化）
  if (props.rowHeight === undefined && typeof MutationObserver !== 'undefined') {
    viewportAttrObserver = new MutationObserver(readTokenRowHeight)
    viewportAttrObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-ux-viewport'],
    })
  }
})

onBeforeUnmount(() => {
  viewportAttrObserver?.disconnect()
  viewportAttrObserver = null
})

const virtual = useVirtualRows({
  count: () => sorted.value.length,
  rowHeight: () => resolvedRowHeight.value,
})

const visibleRows = computed(() => sorted.value.slice(virtual.startIndex.value, virtual.endIndex.value))

const colWidths = computed(() => props.columns.map((c) => c.width ?? 160))

function display(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function ariaSort(col: number): 'ascending' | 'descending' | 'none' {
  if (sortCol.value !== col) return 'none'
  return sortDir.value === 'asc' ? 'ascending' : 'descending'
}

/* ---------- 选中模型（活动单元格 + 可选行多选） ---------- */

interface CellPos {
  /** 原始行索引（与 emit 上报一致，排序后仍稳定） */
  row: number
  col: number
}

const activeCell = ref<CellPos | null>(null)
/** 多选行（原始行索引，视图顺序由 sorted 决定） */
const selectedRows = ref<number[]>([])
let selectionAnchor: number | null = null

/** 原始行号 → 当前视图下标（方向键导航/区间选择） */
const viewIndexOf = computed(() => {
  const map = new Map<number, number>()
  sorted.value.forEach((r, i) => map.set(r.index, i))
  return map
})

/** 焦点守卫：编辑控件内不接管 Ctrl+C/方向键 */
function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true
}

function focusTable(): void {
  virtual.containerRef.value?.focus({ preventScroll: true })
}

function ensureRowVisible(viewIndex: number): void {
  const el = virtual.containerRef.value
  if (!el) return
  const h = resolvedRowHeight.value
  const top = viewIndex * h
  const bottom = top + h
  if (top < el.scrollTop) el.scrollTop = top
  else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight
}

function setActiveCell(row: number, col: number): void {
  activeCell.value = { row, col }
}

function moveActive(dRow: number, dCol: number): void {
  const view = sorted.value
  if (view.length === 0) return
  const maxCol = Math.max(0, props.columns.length - 1)
  let vi = activeCell.value ? (viewIndexOf.value.get(activeCell.value.row) ?? 0) : 0
  let ci = activeCell.value?.col ?? 0
  vi = Math.min(view.length - 1, Math.max(0, vi + dRow))
  ci = Math.min(maxCol, Math.max(0, ci + dCol))
  activeCell.value = { row: view[vi].index, col: ci }
  ensureRowVisible(vi)
}

function onCellClick(e: MouseEvent, row: number, col: number): void {
  setActiveCell(row, col)
  focusTable()
  if (!props.selectable) {
    selectedRows.value = []
    selectionAnchor = row
    return
  }
  if (e.shiftKey && selectionAnchor !== null) {
    const a = viewIndexOf.value.get(selectionAnchor)
    const b = viewIndexOf.value.get(row)
    if (a !== undefined && b !== undefined) {
      const [lo, hi] = a <= b ? [a, b] : [b, a]
      selectedRows.value = sorted.value.slice(lo, hi + 1).map((r) => r.index)
    }
    return
  }
  if (e.ctrlKey || e.metaKey) {
    const next = new Set(selectedRows.value)
    if (next.has(row)) next.delete(row)
    else next.add(row)
    selectedRows.value = [...next]
    selectionAnchor = row
    return
  }
  selectedRows.value = []
  selectionAnchor = row
}

/* ---------- 复制（统一走 services/clipboard，格式见设计方案 §7.1） ---------- */

function cellText(value: unknown, col?: number): string {
  const custom = col !== undefined ? props.columns[col]?.copyText : undefined
  if (custom) return custom(value)
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function rowText(cells: unknown[]): string {
  return cells.map((v, ci) => cellText(v, ci)).join('\t')
}

/** 多选/整行按当前视图顺序输出，行间换行 */
function rowsInViewOrder(list: number[]): unknown[][] {
  const wanted = new Set(list)
  return sorted.value.filter((r) => wanted.has(r.index)).map((r) => r.cells)
}

async function writeClipboard(text: string, okMessage: string): Promise<void> {
  const ok = await copyText(text)
  notify({
    type: ok ? 'success' : 'danger',
    message: ok ? okMessage : tr('patterns.dt.copyFailed', '复制失败'),
  })
}

function copyCell(pos: CellPos): void {
  const cells = props.rows[pos.row]
  if (!cells) return
  void writeClipboard(cellText(cells[pos.col], pos.col), tr('patterns.dt.copiedCell', '已复制单元格'))
}

function copyRows(list: number[]): void {
  const rows = rowsInViewOrder(list)
  if (rows.length === 0) return
  const message =
    rows.length > 1
      ? tr('patterns.dt.copiedRows', '已复制选中行')
      : tr('patterns.dt.copiedRow', '已复制整行')
  void writeClipboard(rows.map(rowText).join('\n'), message)
}

function copyColumn(col: number): void {
  const text = sorted.value.map((r) => cellText(r.cells[col], col)).join('\n')
  void writeClipboard(text, tr('patterns.dt.copiedColumn', '已复制本列'))
}

function onKeydown(e: KeyboardEvent): void {
  if (isEditableTarget(e.target)) return
  const isCopy =
    (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'c' || e.key === 'C')
  if (isCopy) {
    // 有文本选区 → 放行浏览器原生复制（不抢宿主/编辑器的行为）
    if ((window.getSelection()?.toString() ?? '').length > 0) return
    if (selectedRows.value.length > 0) {
      e.preventDefault()
      e.stopPropagation()
      copyRows(selectedRows.value)
      return
    }
    if (activeCell.value) {
      e.preventDefault()
      e.stopPropagation()
      copyCell(activeCell.value)
    }
    return
  }
  switch (e.key) {
    case 'ArrowUp':
      e.preventDefault()
      moveActive(-1, 0)
      break
    case 'ArrowDown':
      e.preventDefault()
      moveActive(1, 0)
      break
    case 'ArrowLeft':
      e.preventDefault()
      moveActive(0, -1)
      break
    case 'ArrowRight':
      e.preventDefault()
      moveActive(0, 1)
      break
    case 'Home':
      e.preventDefault()
      moveActive(0, -props.columns.length)
      break
    case 'End':
      e.preventDefault()
      moveActive(0, props.columns.length)
      break
  }
}

function onCellContext(e: MouseEvent, row: number, col: number, value: unknown): void {
  e.preventDefault()
  setActiveCell(row, col)
  emit('cellContext', { row, col, value, x: e.clientX, y: e.clientY })
  openContextMenu(e, [
    {
      id: 'copy-cell',
      label: tr('patterns.dt.copyCell', '复制单元格'),
      shortcut: 'Ctrl+C', // shortcut-exempt 菜单展示提示，非全局快捷键注册
      run: () => copyCell({ row, col }),
    },
    {
      id: 'copy-row',
      label: tr('patterns.dt.copyRowMenu', '复制整行'),
      run: () => copyRows(selectedRows.value.includes(row) ? selectedRows.value : [row]),
    },
    {
      id: 'copy-col',
      label: tr('patterns.dt.copyColumn', '复制本列'),
      run: () => copyColumn(col),
    },
  ])
}

function onRowDblclick(row: number): void {
  emit('rowCopy', row)
  // 移动端规范：双击是一等复制加速器（不是唯一路径，右键/按钮同样可用）
  copyRows([row])
}

function onHeadContext(e: MouseEvent, col: number): void {
  e.preventDefault()
  const name = props.columns[col]?.name ?? ''
  openContextMenu(e, [
    {
      id: 'copy-col-name',
      label: tr('patterns.dt.copyColumnName', '复制列名'),
      run: () => void writeClipboard(name, tr('patterns.dt.copiedColumnName', '已复制列名')),
    },
    {
      id: 'copy-col-values',
      label: tr('patterns.dt.copyColumnValues', '复制本列值'),
      run: () => copyColumn(col),
    },
    { type: 'separator' },
    {
      id: 'clear-sort',
      label: tr('patterns.dt.clearSort', '取消排序'),
      disabled: sortCol.value < 0,
      run: () => {
        sortCol.value = -1
      },
    },
  ])
}
</script>

<template>
  <div
    :ref="virtual.containerRef"
    class="ux-dt"
    data-ux="data-table"
    role="grid"
    tabindex="0"
    :aria-label="label ?? 'Data Table'"
    :aria-multiselectable="selectable ? 'true' : undefined"
    @scroll="virtual.onScroll"
    @keydown="onKeydown"
  >
    <div class="ux-dt__head" data-ux-part="table-head" role="row">
      <button
        v-for="(col, ci) in columns"
        :key="col.name"
        class="ux-dt__th"
        :class="[`ux-dt__th--${col.align ?? 'left'}`, { 'is-sorted': sortCol === ci }]"
        role="columnheader"
        :aria-sort="sortable ? ariaSort(ci) : undefined"
        :style="{ width: `${colWidths[ci]}px` }"
        type="button"
        :disabled="!sortable"
        @click="toggleSort(ci)"
        @contextmenu="onHeadContext($event, ci)"
      >
        <span class="ux-dt__th-name">{{ col.name }}</span>
        <UxIcon
          v-if="sortable"
          name="act-chevron-down"
          class="ux-dt__sort"
          :class="{ 'ux-dt__sort--desc': sortCol === ci && sortDir === 'desc', 'ux-dt__sort--idle': sortCol !== ci }"
        />
      </button>
    </div>
    <div class="ux-dt__body" data-ux-part="table-body">
      <div class="ux-dt__spacer" :style="{ height: `${virtual.totalHeight.value}px` }">
        <div
          v-for="(row, vi) in visibleRows"
          :key="row.index"
          class="ux-dt__row"
          :class="{ 'is-selected': selectedRows.includes(row.index) }"
          role="row"
          :aria-selected="selectable ? selectedRows.includes(row.index) : undefined"
          :style="{ top: `${(virtual.startIndex.value + vi) * resolvedRowHeight}px`, height: `${resolvedRowHeight}px` }"
        >
          <div
            v-for="(value, ci) in row.cells"
            :key="ci"
            class="ux-dt__td"
            :class="[
              `ux-dt__td--${columns[ci]?.align ?? 'left'}`,
              {
                'is-null': value === null || value === undefined,
                'is-active': activeCell?.row === row.index && activeCell?.col === ci,
              },
            ]"
            role="gridcell"
            :aria-selected="activeCell?.row === row.index && activeCell?.col === ci ? 'true' : undefined"
            :style="{ width: `${colWidths[ci]}px` }"
            :title="display(value)"
            @click="onCellClick($event, row.index, ci)"
            @contextmenu="onCellContext($event, row.index, ci, value)"
            @dblclick="onRowDblclick(row.index)"
          >
            {{ display(value) }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
