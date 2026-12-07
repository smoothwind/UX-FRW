#!/usr/bin/env node
/**
 * check-copy —— 复制纪律校验（设计方案 §6.6.11 / PRINCIPLES 规则 15）
 *
 * CP1 禁直连剪贴板（错误）：组件/模式/宿主壳不得直接调 navigator.clipboard
 *     或 execCommand('copy')，必须走 @ux/services#copyText。
 *     唯一实现白名单：packages/services/src/clipboard.ts、platform.ts。
 * CP2 禁手写 Ctrl+C 接管（错误）：必须用 @ux/composables#handleCopyShortcut /
 *     useCopyHotkey（保留键禁止全局注册，且选区/编辑控件放行逻辑必须单一来源）。
 * CP3 禁手拼复制格式（错误）：Tab 分隔/换行拼接必须用 services 的
 *     formatCopyRows / formatCopyColumn / formatLogEntries（格式单一来源）。
 * CP4 菜单提示必须标注（错误）：`shortcut: 'Ctrl+C'` 所在行须带 `shortcut-exempt`
 *     注释（菜单展示提示 ≠ 全局快捷键注册）。
 * CP5 失败提示必须走 i18n（错误）：UI 层 `message: '<中文字面量>'` 违反文案单一来源。
 * CP6 非键盘入口（警告）：使用复制快捷键的文件应同时提供右键菜单或显式按钮
 *     （触屏无 Ctrl+C，加速器不得是唯一路径）。
 *
 * 行级豁免：`copy-exempt`（用于确实需要直连剪贴板/特殊格式的受控场景）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const SCAN_DIRS = ['packages', 'apps']
const EXTS = new Set(['.vue', '.ts', '.tsx', '.js', '.mjs'])
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.vite', 'coverage'])
const SKIP_FILE_RE = /\.(test|spec)\.[jt]sx?$/
const EXEMPT_MARK = 'copy-exempt'
const COMMENT_LINE_RE = /^\s*(\*|\/\/|\/\*)/

/** 剪贴板唯一出口实现（services 层） */
const CLIPBOARD_IMPL = new Set([
  'packages/services/src/clipboard.ts',
  'packages/services/src/platform.ts',
])
/** 复制交互层（组件 / 模式 / 宿主壳 / 演示应用） */
const UI_SCOPES = ['packages/components', 'packages/patterns', 'packages/shell', 'apps']
/** 需要强制文案 i18n 的库内 UI 层（演示应用允许示例字面量） */
const I18N_SCOPES = ['packages/components', 'packages/patterns', 'packages/shell']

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
    } else if (EXTS.has(name.slice(name.lastIndexOf('.'))) && !SKIP_FILE_RE.test(name)) {
      out.push(full)
    }
  }
  return out
}

const inScope = (rel, scopes) => scopes.some((s) => rel === s || rel.startsWith(`${s}/`))
const isComment = (line) => COMMENT_LINE_RE.test(line)

const CP1_RE = /navigator\.clipboard|document\.execCommand\(\s*['"`]copy['"`]/
const CP2_RE = /\.key\s*===\s*['"`]c['"`]|\.key\.toLowerCase\(\)\s*===\s*['"`]c['"`]/i
const CP3_TAB_RE = /\.join\(\s*['"`]\\t['"`]\s*\)/
const CP3_NL_RE = /\.join\(\s*['"`]\\n['"`]\s*\)/
const COPY_CONTEXT_RE = /copyText|writeClipboard|formatCopy|formatLog/
const CP4_RE = /shortcut\s*:\s*['"`]Ctrl\+C['"`]/
const CP5_RE = /message\s*:\s*['"`][^'"`]*[\u4e00-\u9fa5]/
const CP6_RE = /handleCopyShortcut|useCopyHotkey/

const files = SCAN_DIRS.flatMap((d) => {
  try {
    return walk(join(ROOT, d))
  } catch {
    return []
  }
})

const errors = []
const warnings = []
const push = (rule, file, line, message, hint) => {
  errors.push({ rule, where: `${file}:${line}`, message, hint })
}

let copyHotkeyFiles = 0
let scanned = 0

for (const abs of files) {
  const file = relative(ROOT, abs).replace(/\\/g, '/')
  let source
  try {
    source = readFileSync(abs, 'utf8')
  } catch {
    continue
  }
  scanned++
  const lines = source.split(/\r?\n/)

  const copyHotkey = CP6_RE.test(source)
  if (copyHotkey && inScope(file, UI_SCOPES)) {
    copyHotkeyFiles++
    if (!/contextmenu/i.test(source) && !/aria-label=.*copy/i.test(source) && !/icon="act-copy"/.test(source)) {
      warnings.push(
        `CP6  ${file}  使用复制快捷键但未发现右键菜单/显式复制按钮（触屏无 Ctrl+C）`,
      )
    }
  }

  lines.forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.includes(EXEMPT_MARK)) return
    const n = i + 1

    // CP1 剪贴板唯一出口
    if (!CLIPBOARD_IMPL.has(file) && !isComment(raw) && CP1_RE.test(raw)) {
      push('CP1', file, n, '直连剪贴板', '改用 @ux/services#copyText（设计方案 §6.6.11）')
    }

    if (!inScope(file, UI_SCOPES)) return

    // CP2 Ctrl+C 接管单一来源
    if (!isComment(raw) && CP2_RE.test(raw)) {
      push(
        'CP2',
        file,
        n,
        '手写 Ctrl+C 判定',
        '改用 @ux/composables#handleCopyShortcut / useCopyHotkey（保留键禁止全局注册）',
      )
    }

    // CP3 复制格式单一来源
    if (!isComment(raw)) {
      const tabJoin = CP3_TAB_RE.test(raw)
      const nlJoin = CP3_NL_RE.test(raw) && COPY_CONTEXT_RE.test(source)
      if (tabJoin || nlJoin) {
        push(
          'CP3',
          file,
          n,
          '手拼复制格式（join 制表符/换行）',
          '改用 services#formatCopyRows / formatCopyColumn / formatLogEntries',
        )
      }
    }

    // CP5 复制失败提示走 i18n
    if (inScope(file, I18N_SCOPES) && !isComment(raw) && CP5_RE.test(raw)) {
      push('CP5', file, n, 'notify 文案为字面量', '走 i18n key（红线 16）')
    }
  })

  // CP4 菜单快捷键提示必须标注豁免（按行判定）
  lines.forEach((raw, i) => {
    if (raw.includes(EXEMPT_MARK) || raw.includes('shortcut-exempt') || isComment(raw)) return
    if (CP4_RE.test(raw)) {
      push(
        'CP4',
        file,
        i + 1,
        "菜单项 shortcut: 'Ctrl+C' 未标注 shortcut-exempt",
        '菜单展示提示必须注明「非全局快捷键注册」，否则 check-shortcuts 会误判为占用',
      )
    }
  })
}

if (warnings.length > 0) {
  console.warn(`⚠ check-copy 警告：${warnings.length} 处\n`)
  for (const w of warnings) console.warn(`  ${w}`)
  console.warn('')
}

if (errors.length > 0) {
  console.error(`\n✗ check-copy 失败：${errors.length} 处复制纪律违规\n`)
  for (const e of errors) {
    console.error(`  ${e.rule}  ${e.where}  ${e.message}`)
    console.error(`        修复：${e.hint}`)
  }
  console.error('\n规则依据：设计方案 §6.6.11 复制交互约定；速查见 docs/PRINCIPLES.md 规则 15。')
  process.exit(1)
}

console.log(
  `✓ check-copy 通过：扫描 ${scanned} 个文件，${copyHotkeyFiles} 处复制快捷键接入，无违规`,
)
