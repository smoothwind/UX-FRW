#!/usr/bin/env node
/**
 * check-changeset —— 变更集门禁（PR 专用）
 *
 * 改到 `packages/<pkg>/src/**` 的源码，必须随 PR 附带 `.changeset/*.md`
 * （CONTRIBUTING「提交前门禁」）。本地/主分支推送自动跳过：
 *   - 仅当存在基线（`CHANGESET_BASE` 或 CI 的 `GITHUB_BASE_REF`）时校验；
 *   - 基线不可解析（浅克隆/无远端）时降级为警告，不阻断。
 *
 * 绕过：`CHANGESET_SKIP=1`。
 */
import { execFileSync } from 'node:child_process'

const SKIP = process.env.CHANGESET_SKIP === '1'
const rawBase = process.env.CHANGESET_BASE || process.env.GITHUB_BASE_REF

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function skip(message) {
  console.warn(`⚠ check-changeset 跳过：${message}`)
  process.exit(0)
}

if (SKIP) skip('CHANGESET_SKIP=1')
if (!rawBase) skip('未指定基线（本地开发或非 PR 流程）')

const base = rawBase.includes('/') || /^[0-9a-f]{7,40}$/i.test(rawBase) ? rawBase : `origin/${rawBase}`

let changed
try {
  changed = git(['diff', '--name-only', `${base}...HEAD`]).split(/\r?\n/).filter(Boolean)
} catch {
  skip(`无法解析基线 ${base}（浅克隆或缺少远端引用）`)
}

const SOURCE_RE = /^packages\/[^/]+\/src\//
const TEST_RE = /\.(test|spec)\.[jt]sx?$/
const CHANGESET_RE = /^\.changeset\/[^/]+\.md$/

const sourceFiles = changed.filter((f) => SOURCE_RE.test(f) && !TEST_RE.test(f))
const changesets = changed.filter((f) => CHANGESET_RE.test(f))

if (sourceFiles.length === 0) {
  console.log('✓ check-changeset 通过：无 packages/*/src 源码变更')
  process.exit(0)
}
if (changesets.length > 0) {
  console.log(
    `✓ check-changeset 通过：${sourceFiles.length} 个源码文件变更，附带 changeset ${changesets.join(', ')}`,
  )
  process.exit(0)
}

console.error(`\n✗ check-changeset 失败：${sourceFiles.length} 个源码文件变更但缺少 .changeset/*.md\n`)
for (const f of sourceFiles.slice(0, 20)) console.error(`  ${f}`)
if (sourceFiles.length > 20) console.error(`  … 另有 ${sourceFiles.length - 20} 个文件`)
console.error('\n修复：`pnpm changeset` 记录受影响包与变更级别（patch/minor/major），随提交一并提交。')
console.error('依据：CONTRIBUTING「提交前门禁」；changesets 为 @ux/* 版本与 CHANGELOG 的单一来源。')
process.exit(1)
