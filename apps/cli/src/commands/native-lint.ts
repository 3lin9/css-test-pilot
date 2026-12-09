import { readFile, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { collectNativeCases, loadProjectConfig, resolveRoot, type ProjectOptions } from '@testpilot/sdk'
import { parseNativeCaseHeader, PERSPECTIVE_LABELS } from '@testpilot/reporter'
import { CLI_INJECTED_ENV_NAMES } from './run-environment'

/** native.md 约定的视角取值(与评审清单一致) */
export const PERSPECTIVES = [
  'charter:persona',
  'charter:edge-input',
  'charter:numbers-copy',
  'charter:state-recovery',
  'charter:error-path',
  'charter:inverse',
] as const

export interface NativeLintFile {
  /** 相对项目根的脚本路径 */
  file: string
  issues: string[]
}

export interface NativeLintReport {
  files: NativeLintFile[]
  issueCount: number
}

/**
 * 原生脚本 lint:no-invention 的残留硬卡。
 * 1) 头注释 evidence 链(测试点 ID + 视角枚举)
 * 2) 测试点 ID 必须精确出现在 tests/e2e/reviews/ 解析出的 TP ID 中。目录不存在、没有清单文件或解析不到 ID 时不得通过
 * 3) process.env.* 引用必须在 .env.testing / testpilot.yaml 中声明
 */
export async function lintNativeCases(paths: readonly string[], options: ProjectOptions = {}): Promise<NativeLintReport> {
  const root = resolveRoot(options.root)
  const files = paths.length > 0 ? paths : await collectNativeCases([], { root })

  const reviewIds = await readReviewTestPointIds(root)
  const knownEnv = await collectKnownEnvNames(root)
  const report: NativeLintFile[] = []
  let issueCount = 0

  for (const file of files) {
    const issues: string[] = []
    const source = await readFile(file, 'utf8').catch(() => '')

    // 头注释 evidence 链与 ingest 用同一份解析,避免两份正则漂移
    const header = parseNativeCaseHeader(source)
    const testPointId = header.testPointId
    if (!testPointId) {
      issues.push('缺少文件头 `// 测试点: <ID>`(evidence 链起点)')
    } else if (reviewIds.size === 0) {
      issues.push('tests/e2e/reviews/ 没有可解析的测试点清单——目录不存在、清单为空或未写出 TP ID 时不得生成用例')
    } else if (!reviewIds.has(testPointId)) {
      issues.push(`测试点 ${testPointId} 不在 tests/e2e/reviews/ 清单中——清单里没有的 ID 不得生成用例`)
    }

    const perspective = header.perspective
    if (!perspective) {
      issues.push('缺少文件头 `// 视角: charter:*`')
    } else if (!(PERSPECTIVES as readonly string[]).includes(perspective)) {
      issues.push(
        `视角 ${perspective} 不在枚举内(${PERSPECTIVES.map((tag) => `${tag}(${PERSPECTIVE_LABELS[tag] ?? tag})`).join(' / ')})`,
      )
    }

    for (const match of source.matchAll(/process\.env\.([A-Z0-9_]+)/g)) {
      if (!knownEnv.has(match[1])) {
        issues.push(`环境变量 ${match[1]} 未在 .env.testing / testpilot.yaml 中声明`)
      }
    }

    issueCount += issues.length
    report.push({ file: relative(root, file) || file, issues })
  }
  return { files: report, issueCount }
}

/** 从评审清单正文提取精确 TP ID。`TP-001` 不会命中 `TP-0010`。 */
export function parseReviewTestPointIds(text: string): Set<string> {
  return new Set(text.match(/\bTP-\d+\b/g) ?? [])
}

async function readReviewTestPointIds(root: string): Promise<Set<string>> {
  const dir = join(root, 'tests', 'e2e', 'reviews')
  if (!existsSync(dir)) return new Set()
  const entries = await readdir(dir).catch(() => [])
  const texts = await Promise.all(
    entries
      .filter((entry) => /\.(md|yaml|yml|json)$/i.test(entry))
      .map((entry) => readFile(join(dir, entry), 'utf8').catch(() => '')),
  )
  const ids = new Set<string>()
  for (const text of texts) {
    for (const id of parseReviewTestPointIds(text)) ids.add(id)
  }
  return ids
}

async function collectKnownEnvNames(root: string): Promise<Set<string>> {
  const names = new Set<string>(['NODE_ENV', 'CI', ...CLI_INJECTED_ENV_NAMES])
  // 调用方已经放进父进程的 TESTPILOT_*(账号、Server 等)也算已声明
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('TESTPILOT_')) names.add(key)
  }
  // .env.testing 的 KEY=...(本地直接填值的文件)
  const envTesting = await readFile(join(root, '.env.testing'), 'utf8').catch(() => '')
  for (const match of envTesting.matchAll(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=/gm)) {
    names.add(match[1])
  }
  // testpilot.yaml 的 ${VAR} 引用(配置里出现的变量即已声明)
  if (existsSync(join(root, 'testpilot.yaml'))) {
    await loadProjectConfig(root).catch(() => undefined)
    const raw = await readFile(join(root, 'testpilot.yaml'), 'utf8').catch(() => '')
    for (const match of raw.matchAll(/\$\{([A-Z0-9_]+)\}/g)) {
      names.add(match[1])
    }
  }
  return names
}
