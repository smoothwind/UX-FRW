#!/usr/bin/env node
/**
 * check-shortcuts —— UxKit 快捷键纪律校验
 *
 * S1  重复键位（错误）：同一规范键序被两个命令/组件绑定（首个独占原则）。
 * S2  保留键位（警告）：命中浏览器/系统保留键位（Ctrl+C/V/X/A/Z/Y/F/P/W/T/N、F5/F11/F12），
 *     会劫持宿主行为；确需使用可加行内 `shortcut-exempt` 豁免。
 * S3  命令注册占用保留键位（错误）：`registerCommand({...})` / `Command[]` 声明内的
 *     `shortcut` 属全局注册，命中保留键位直接失败（红线 15；Ctrl+C 等只能在组件内本地接管）。
 *     `shortcut-exempt` 只豁免菜单展示提示，不能豁免全局注册。
 *
 * 静态扫描 `shortcut:` / `hotkey:` 字符串字面量；运行时冲突由
 * services 的 findShortcutIssues() 兜底（动态注册只有运行时可见）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const SCAN_DIRS = ['packages', 'apps']
const EXTS = new Set(['.vue', '.ts', '.tsx', '.js', '.mjs'])
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.vite', 'coverage'])
// 单测 fixture 会故意声明冲突/保留键序（覆盖 findShortcutIssues），不属于应用键位声明
const SKIP_FILE_RE = /\.(test|spec)\.[jt]sx?$/
const EXEMPT_MARK = 'shortcut-exempt'

const MOD_ALIASES = {
  ctrl: 'Ctrl',
  control: 'Ctrl',
  shift: 'Shift',
  alt: 'Alt',
  option: 'Alt',
  meta: 'Meta',
  cmd: 'Meta',
  win: 'Meta',
}
const KEY_ALIASES = {
  esc: 'Escape',
  escape: 'Escape',
  enter: 'Enter',
  return: 'Enter',
  space: 'Space',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  del: 'Delete',
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
}
const MOD_ORDER = ['Ctrl', 'Shift', 'Alt', 'Meta']
const RESERVED = [
  'Ctrl+C',
  'Ctrl+V',
  'Ctrl+X',
  'Ctrl+A',
  'Ctrl+Z',
  'Ctrl+Y',
  'Ctrl+F',
  'Ctrl+P',
  'Ctrl+W',
  'Ctrl+T',
  'Ctrl+N',
  'F5',
  'F11',
  'F12',
]

function normalizeKey(raw) {
  const lower = raw.toLowerCase()
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower]
  if (raw.length === 1) return raw.toUpperCase()
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

function normalize(input) {
  const parts = input.split('+').map((p) => p.trim()).filter(Boolean)
  const mods = new Set()
  let key = ''
  for (const part of parts) {
    const alias = MOD_ALIASES[part.toLowerCase()]
    if (alias) mods.add(alias)
    else key = normalizeKey(part)
  }
  const modStr = MOD_ORDER.filter((m) => mods.has(m)).join('+')
  return modStr ? `${modStr}+${key}` : key
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(full, out)
    } else if (
      EXTS.has(name.slice(name.lastIndexOf('.'))) &&
      !SKIP_FILE_RE.test(name)
    ) {
      out.push(full)
    }
  }
  return out
}

const LITERAL_RE = /\b(?:shortcut|hotkey)\s*:\s*'([^']+)'/g

/* ---------- S3 命令注册区域识别（命令声明内的 shortcut = 全局注册） ---------- */

const COMMAND_REGION_STARTS = [
  { re: /registerCommand\s*\(/g, open: '(' },
  { re: /\bCommand\[\]\s*=/g, open: '[' },
  { re: /\bCommand\s*=\s*\{/g, open: '{' },
]
const CLOSERS = { '(': ')', '[': ']', '{': '}' }

/** 返回 [start, end) 区间列表（start 为开括号下标） */
function findCommandRanges(source) {
  const ranges = []
  for (const { re, open } of COMMAND_REGION_STARTS) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(source))) {
      const start = source.indexOf(open, m.index)
      if (start < 0) continue
      let depth = 0
      for (let i = start; i < source.length; i++) {
        const ch = source[i]
        if (ch === open) depth++
        else if (ch === CLOSERS[open]) {
          depth--
          if (depth === 0) {
            ranges.push([start, i + 1])
            break
          }
        }
      }
    }
  }
  return ranges
}

const files = SCAN_DIRS.flatMap((d) => {
  try {
    return walk(join(ROOT, d))
  } catch {
    return []
  }
})

const occurrences = []
/** S3 用：命令区域内全部声明（含 shortcut-exempt，豁免对全局注册无效） */
const commandOccurrences = []
for (const file of files) {
  let source
  try {
    source = readFileSync(file, 'utf8')
  } catch {
    continue
  }
  const ranges = findCommandRanges(source)
  const inCommand = (offset) => ranges.some(([a, b]) => offset > a && offset < b)
  const lines = source.split(/\r?\n/)
  let offset = 0
  lines.forEach((line, i) => {
    LITERAL_RE.lastIndex = 0
    let m
    while ((m = LITERAL_RE.exec(line))) {
      const occ = {
        combo: normalize(m[1]),
        raw: m[1],
        file: relative(ROOT, file),
        line: i + 1,
        offset: offset + m.index,
      }
      if (inCommand(occ.offset)) {
        commandOccurrences.push(occ)
        if (line.includes(EXEMPT_MARK)) continue
      }
      if (line.includes(EXEMPT_MARK)) continue
      occurrences.push(occ)
    }
    offset += line.length + 1
  })
}

const errors = []
const warnings = []

const byCombo = new Map()
for (const occ of occurrences) {
  byCombo.set(occ.combo, [...(byCombo.get(occ.combo) ?? []), occ])
}
for (const [combo, list] of byCombo) {
  if (list.length > 1) {
    errors.push(
      `S1  键位 ${combo} 被绑定 ${list.length} 次：\n` +
        list.map((o) => `        ${o.file}:${o.line}  '${o.raw}'`).join('\n'),
    )
  }
}
const commandSet = new Set(commandOccurrences)
for (const occ of commandOccurrences) {
  if (RESERVED.includes(occ.combo)) {
    errors.push(
      `S3  命令注册使用保留键位 ${occ.combo}  ${occ.file}:${occ.line}\n` +
        '        全局注册会劫持宿主行为；Ctrl+C 等保留键只允许组件内本地接管（@ux/composables#handleCopyHotkey）',
    )
  }
}
for (const occ of occurrences) {
  if (commandSet.has(occ)) continue
  if (RESERVED.includes(occ.combo)) {
    warnings.push(`S2  使用保留键位 ${occ.combo}  ${occ.file}:${occ.line}`)
  }
}

if (errors.length > 0) {
  console.error(`\n✗ check-shortcuts 失败：${errors.length} 处冲突\n`)
  for (const e of errors) console.error(`  ${e}\n`)
  console.error('修复方式：为命令分配独占键位；菜单展示提示可加行内注释 shortcut-exempt 豁免（全局注册不可豁免）。')
  console.error('规则依据：红线 15（快捷键唯一占用）— docs/UxKit-设计方案.md §5 规则 15；速查见 docs/PRINCIPLES.md。')
  process.exit(1)
}

if (warnings.length > 0) {
  console.warn(`⚠ check-shortcuts 警告：${warnings.length} 处保留键位（不阻断）`)
  for (const w of warnings) console.warn(`  ${w}`)
}

console.log(
  `✓ check-shortcuts 通过：扫描 ${files.length} 个文件，${occurrences.length} 处快捷键声明，无重复占用`,
)
