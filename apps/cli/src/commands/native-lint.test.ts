import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { lintNativeCases } from './native-lint'

async function makeProject(files: Record<string, string>): Promise<string> {
  const root = join(tmpdir(), `testpilot-lint-${Date.now()}`)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(join(root, file, '..'), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return root
}

test('lint:头注释/reviews 出处/env 引用三道卡', async () => {
  const root = await makeProject({
    'tests/e2e/reviews/order-coverage.md': '# 评审清单\n- TP-001 加购下单\n',
    'tests/e2e/web/order.spec.ts':
      '// 测试点: TP-001\n// 视角: charter:error-path\nconst base = process.env.TEST_BASE_URL\n',
    'tests/e2e/miniapp/member.test.ts':
      '// 测试点: TP-XXX\n// 视角: charter:nope\nconst path = process.env.MYSTERY_VAR\n',
  })
  await writeFile(join(root, '.env.testing'), 'TEST_BASE_URL=http://localhost\n')

  const report = await lintNativeCases([], { root })
  const byFile = new Map(report.files.map((item) => [item.file.replace(/\\/g, '/'), item.issues]))

  // 合规脚本零 issue:ID 在 reviews 清单、视角合法、env 已声明
  expect(byFile.get('tests/e2e/web/order.spec.ts')).toEqual([])

  const bad = byFile.get('tests/e2e/miniapp/member.test.ts') ?? []
  expect(bad.some((message) => message.includes('TP-XXX 不在 tests/e2e/reviews/ 清单中'))).toBe(true)
  expect(bad.some((message) => message.includes('charter:nope 不在枚举内'))).toBe(true)
  expect(bad.some((message) => message.includes('MYSTERY_VAR 未在'))).toBe(true)
  expect(report.issueCount).toBe(3)
})

test('lint:没有评审清单或清单解析不出 TP ID 时不得通过', async () => {
  const missingDir = await makeProject({
    'tests/e2e/web/order.spec.ts': '// 测试点: TP-001\n// 视角: charter:error-path\n',
  })
  const missing = await lintNativeCases([], { root: missingDir })
  expect(missing.files[0]?.issues.some((message) => message.includes('没有可解析的测试点清单'))).toBe(true)

  const emptyList = await makeProject({
    'tests/e2e/reviews/order-coverage.md': '# 评审清单\n尚无测试点\n',
    'tests/e2e/web/order.spec.ts': '// 测试点: TP-001\n// 视角: charter:error-path\n',
  })
  const empty = await lintNativeCases([], { root: emptyList })
  expect(empty.files[0]?.issues.some((message) => message.includes('没有可解析的测试点清单'))).toBe(true)
})

test('lint:TP ID 按完整编号匹配,不把 TP-001 当成 TP-0010', async () => {
  const root = await makeProject({
    'tests/e2e/reviews/order-coverage.md': '| TP-0010 | 超长编号 |\n',
    'tests/e2e/web/short.spec.ts': '// 测试点: TP-001\n// 视角: charter:error-path\n',
    'tests/e2e/web/long.spec.ts': '// 测试点: TP-0010\n// 视角: charter:error-path\n',
  })
  const report = await lintNativeCases([], { root })
  const byFile = new Map(report.files.map((item) => [item.file.replace(/\\/g, '/'), item.issues]))
  expect(byFile.get('tests/e2e/web/short.spec.ts')?.some((message) => message.includes('TP-001 不在'))).toBe(true)
  expect(byFile.get('tests/e2e/web/long.spec.ts')).toEqual([])
})

test('lint:父进程未设置 TESTPILOT_BASE_URL 时仍视为 CLI 已声明', async () => {
  const root = await makeProject({
    'tests/e2e/reviews/order.md': 'TP-001\nTP-002\n',
    'tests/e2e/api/health.test.ts':
      '// 测试点: TP-001\n// 视角: charter:error-path\nconst base = process.env.TESTPILOT_BASE_URL\n',
    'tests/e2e/api/account.test.ts':
      '// 测试点: TP-002\n// 视角: charter:error-path\nconst account = process.env.TESTPILOT_ACCOUNT_TEST_USER\n',
  })
  const previousBase = process.env.TESTPILOT_BASE_URL
  const previousAccount = process.env.TESTPILOT_ACCOUNT_TEST_USER
  delete process.env.TESTPILOT_BASE_URL
  delete process.env.TESTPILOT_ACCOUNT_TEST_USER
  try {
    const report = await lintNativeCases([], { root })
    const byFile = new Map(report.files.map((item) => [item.file.replace(/\\/g, '/'), item.issues]))
    expect(byFile.get('tests/e2e/api/health.test.ts')).toEqual([])
    expect(
      byFile.get('tests/e2e/api/account.test.ts')?.some((message) => message.includes('TESTPILOT_ACCOUNT_TEST_USER 未在')),
    ).toBe(true)
  } finally {
    if (previousBase === undefined) delete process.env.TESTPILOT_BASE_URL
    else process.env.TESTPILOT_BASE_URL = previousBase
    if (previousAccount === undefined) delete process.env.TESTPILOT_ACCOUNT_TEST_USER
    else process.env.TESTPILOT_ACCOUNT_TEST_USER = previousAccount
  }
})

test('lint:缺少头注释整条 evidence 链报错', async () => {
  const root = await makeProject({
    'tests/e2e/api/health.test.ts': 'import { test } from "node:test"\n',
  })
  const report = await lintNativeCases([], { root })
  const issues = report.files[0]?.issues ?? []
  expect(issues.some((message) => message.includes('缺少文件头 `// 测试点'))).toBe(true)
  expect(issues.some((message) => message.includes('缺少文件头 `// 视角'))).toBe(true)
})
