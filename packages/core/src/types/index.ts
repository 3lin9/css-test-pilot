/**
 * 跨包共享的运行结果模型。
 * target / action 使用 string,避免 core 反向依赖 dsl;引擎填充时来自 DSL 枚举。
 */

export type StepStatus = 'passed' | 'failed' | 'skipped' | 'warning'
export type CaseStatus = 'passed' | 'failed' | 'blocked' | 'skipped' | 'inconclusive'
export type RunStatus = CaseStatus
export type StepPhase = 'setup' | 'steps' | 'teardown'

export interface StepResult {
  index: number
  target: string
  action: string
  status: StepStatus
  phase?: StepPhase
  durationMs: number
  error?: string
  /** 三态判定依据的错误码(product / infra / unverified) */
  errorCode?: string
  /**
   * 截图。成功/失败用例为相对 `.testpilot/artifacts` 的路径 `shots/<runId>/<file>.png`。
   * 更早的结果可能仍是相对 run 目录的路径。
   */
  screenshot?: string
  /** extract 步骤捕获的变量 */
  extracted?: Record<string, string>
  /** 步骤显式指定的业务系统(testpilot.yaml systems 名称;缺省为 target 默认系统) */
  system?: string
  /** api target 的请求取证(敏感头已脱敏) */
  http?: HttpEvidence
  /** UI 动作触发的请求次数断言结果 */
  requestAssertions?: RequestAssertionEvidence[]
}

export interface RequestAssertionEvidence {
  method?: string
  urlContains: string
  count: number
  actualCount: number
  windowMs: number
  requests: Array<{ method: string; url: string }>
}

/** api target:request 步骤的取证信息(体积截断,凭据脱敏) */
export interface HttpEvidence {
  method: string
  url: string
  status: number
  requestHeaders?: Record<string, string>
  requestBody?: string
  responseSnippet?: string
}

/** UI 观测:web 用例 fixtures.ts 采集的浏览器控制台消息(console / pageerror,条数与单条长度有上限) */
export interface ConsoleEntry {
  level: string
  text: string
}

/** UI 观测:web 用例 fixtures.ts 采集的已完成网络请求(条数与 URL 长度有上限) */
export interface NetworkEntry {
  method: string
  url: string
  status: number
  /** 请求发出到响应结束的毫秒数;拿不到时省略 */
  durationMs?: number
}

export interface CaseResult {
  caseId: string
  caseName: string
  file: string
  rowId?: string
  rowIndex?: number
  /** evidence 链视角 tag(文件头 `// 视角: charter:*`,ingest 归一时从头注释带上) */
  perspective?: string
  status: CaseStatus
  steps: StepResult[]
  startedAt: string
  finishedAt: string
  durationMs: number
  /** 用例级错误(如 adapter 缺失) */
  error?: string
  /** 三态判定依据的错误码(取第一个失败来源的码) */
  errorCode?: string
  skipReason?: 'dependency-not-ready'
  missingDependencies?: string[]
  warnings?: string[]
  /** 相对 run 目录的用例录屏(仅支持录制的 adapter 产出) */
  video?: string
  /** 相对 run 目录的 trace 包(如 Playwright trace.zip,失败用例由运行器注入 retain-on-failure) */
  trace?: string
  /** 相对 run 目录的运行时诊断(仅失败用例;console 尾部/异常/页面栈/systemInfo) */
  diagnostics?: string
  /** UI 观测:控制台消息(testpilot-console attachment,经 ingest 归一) */
  consoleLog?: ConsoleEntry[]
  /** UI 观测:网络请求(testpilot-network attachment,经 ingest 归一) */
  networkLog?: NetworkEntry[]
}

export interface RunTotals {
  templates?: number
  cases: number
  passed: number
  failed: number
  /** 环境与前置问题导致的 blocked 数(有值时输出) */
  blocked?: number
  /** 规则本轮没测到的 inconclusive 数(有值时输出) */
  inconclusive?: number
  skipped?: number
  warnings?: number
  steps: number
  stepsPassed: number
  stepsFailed: number
  stepsSkipped: number
  stepsWarning?: number
}

export interface RunSummary {
  runId: string
  startedAt: string
  finishedAt: string
  durationMs: number
  status: RunStatus
  /** 因取消信号提前结束:已完成用例保留,未开始的用例不再执行 */
  cancelled?: boolean
  cases: CaseResult[]
  totals: RunTotals
}
