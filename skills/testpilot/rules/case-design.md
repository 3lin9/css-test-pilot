# Case 设计规范

## 用例属于业务项目,并且是原生脚本

- Web 用例放 `tests/e2e/web/*.spec.ts`。
- 小程序用例放 `tests/e2e/miniapp/*.test.ts`。
- API 用例放 `tests/e2e/api/*.test.ts`。
- 不要把用例写进 csspilot 仓库,也不要再写 `tests/e2e/cases/*.yaml`。
- 一个文件覆盖一个测试点。文件名是 kebab-case,与测试点对应,例如 `order-create.spec.ts`。

## 各端用自己的框架

- Web 用 `@playwright/test`。
- 小程序用 `miniprogram-automator`。
- API 用 `node:test` 和 `fetch`。
- 同一条业务跨端时写成多份脚本,每份只调用该端的 API。不要用一份中间步骤指望两端行为一致。

## 跨端与跨系统配合

- 用例执行中要查**另一个系统**的信息(如小程序用例去 Web 后台核对订单)时,优先直接调对方的**查询接口**(`fetch` + 环境变量地址):在 `testpilot.yaml` 的 `systems:` 段登记该系统(`doctor` 逐系统探测可达性),地址放 `.env.testing`,凭据走 `TESTPILOT_ACCOUNT_<REF>`。只读核对,不写对方系统的业务数据。
- 必须走对方 **UI** 才能查的,拆成两个测试点、两份脚本:前一份把关键值写进 `tests/e2e/data/`,后一份读取后核对。不要在一端脚本里起另一端的框架(如小程序脚本里起 Playwright)。
- 两个 TP 需要按顺序接力时,用 run 的 paths 参数显式给顺序:`npx csspilot run tests/e2e/miniapp tests/e2e/web`。
- 评审文件第 2 节写系统盘点,表下紧跟流程图。其它系统只画交接,本次需求的步骤要展开。地址、入口、角色和造数方式同时写入资料准备清单。评审不定下来,执行层就是缺口。

## AI 不能凭空生成测试

```text
用户需求 → 测试点清单 → Playwright MCP / wechatide MCP 观察真实界面 → 操作路径方案(先方案后转录) → 该端原生脚本 → csspilot run
```

csspilot 不设中间格式与翻译层(YAML 链路已退役)。编写时用 MCP 看真实界面,再把确认过的操作写成脚本。回归执行脚本,不重放 MCP 会话。MCP 未接入时,证据改为项目里的页面、组件或接口代码。看到「测试登录」就写一个不存在的按钮定位,仍然是错的。

写脚本分两段:先逐条输出操作路径方案(定位取自 MCP 观察,断言照抄 Then 原文),P0 与含不确定点的方案经确认后再落代码;然后照方案逐条转录,一条走完 validate 与 run 再下一条。方案段吸收理解与路径判断,转录段近乎机械,降低生成漂移。方案是生成步骤,不是用例格式——不落盘、不被 validate/run 消费。

不要调用 `csspilot list`、`--tag`、`discover`、`rehearse`、`ready-certificate`。这些命令已退役。按视角或名称过滤用 `npx csspilot run --grep`。不要写 `action:` 或 `locator:` 字段。

测试点清单交给写脚本时,每条必须带 Given、When、Then、数据和证据。脚本实现这些字段。页面观察只落实定位器和路径;输入值、前置和预期结果以交接块为准,不在写脚本时新编。

## 业务数据

- 不要把账号、密码硬编码进脚本。
- 可复用输入放 `tests/e2e/data/`。
- 环境地址和凭据放 `.env.testing`。

## charter 视角

文件头注释写明视角。取值固定为 `charter:persona`(角色代入)、`charter:edge-input`(边界输入)、`charter:numbers-copy`(数字与文案)、`charter:state-recovery`(状态恢复)、`charter:error-path`(错误路径)、`charter:inverse`(反向结果)。某视角在本需求不适用时不写。评审清单与报告的展示用「中文名(tag)」,脚本文件头只写 tag(lint 只认 tag)。反向测试点的类型写「反向」,断言成功结果没有发生。
