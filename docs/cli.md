# csspilot CLI 使用文档

安装后(`npm i -g csspilot` 或业务项目内 `npm i -D csspilot`),通过 `npx csspilot <command>` 使用;monorepo 内开发用 `pnpm --filter csspilot dev <command>`(源码)或 `node apps/cli/dist/bin.js`(打包产物)。

## 命令总览

| 命令                                    | 作用                                           |
| --------------------------------------- | ---------------------------------------------- |
| `csspilot init`                         | 把 csspilot 接入当前业务项目(项目测试基础设施初始化) |
| `csspilot validate [paths...]`          | 原生脚本 lint(evidence 头注释 / reviews 清单出处 / env 引用) |
| `csspilot run [paths...] [--env <name>]` | 原生执行:交给各端框架,ingest 归一落 result.json(blocked 退出码 2) |
| `csspilot report [--run <id>] [--open]` | 生成交互式单文件 HTML 报告(步骤树 / 失败分类 / 历史趋势)+ report.json |
| `csspilot sync-metadata`                | 同步 Case Metadata 到 Server(CI / git push 后) |
| `csspilot doctor`                       | 健康检查(分组报告:error / warning)          |
| `csspilot update [--force]`             | 同步接入物到当前 CLI 版本(Skill / .env.testing;不触碰 .env 与用例) |
| `csspilot ci init`                      | 生成 csspilot CI 工作流模板(不改动已有 CI)   |

全局:`-V` 查看版本,`-h` 查看帮助。

### update —— 同步接入物

`.agents/skills/testpilot/manifest.yaml` 的 `version` 记录已安装的 Skill 版本。CLI 升级后(内置接入物更新),两种方式拿到最新能力:

```bash
npx csspilot init    # 重新接入时自动同步(版本一致则跳过)
npx csspilot update  # 只做同步;--force 版本一致时也强制覆盖 Skill
```

同步范围:Skill 主体(SKILL.md、manifest.yaml、rules/、workflows/)、`.env.testing`(已存在则保留用户内容,只提示模板新增变量)、`.gitignore` 忽略 `.env.testing`;`references/` 是项目级上下文,不会被覆盖。**绝不触碰用户资产**:`.env.testing`(真实凭据)、前端项目自身的 `.env`、`tests/e2e/`(用例与数据)、`.testpilot/`、`testpilot.yaml`。`doctor` 的 Agent 段会显示 Skill 版本并提示可更新。

**发布护栏**:`update` 按 manifest 版本判等——版本相等即判定"已是最新"并跳过同步。因此 **skill 内容(含 capabilities / workflows / rules)发生任何变更,都必须 bump `skills/testpilot/manifest.yaml` 的 `version`**,否则已接入的项目永远拿不到新内容;发 npm 时 CLI 版本与 manifest 版本保持一致(0.9.0 发布时 manifest 漏 bump 停在 0.8.0,导致一轮内容失效,0.9.1 起修正)。

## init —— 接入业务项目

```bash
npx csspilot init [--server <url>]
```

项目测试基础设施初始化,按 Golden Path 执行(全部幂等,已有文件一律保留,不重置 projectId):

1. **项目识别**:名称 / 类型(web / wechat-miniapp / hybrid / unknown)/ 语言 / 包管理器 / Git / 已有测试目录
2. **Adapter 检测**:Playwright 依赖、微信开发者工具;不可用仅提示 warning,不阻塞
3. **配置初始化**:生成 `testpilot.yaml`(baseUrl 用 `${VAR}` 引用)+ `.testpilot/{project.json,artifacts/}`;project.json 含 `version / projectId / testDir`;Server 可达时注册项目,不可达时生成本地 ID
4. **测试目录**:`tests/e2e/{web,miniapp,api,data,reviews}`(已有直接复用;检测到其他 E2E 目录只提示不迁移)
5. **Agent Skill**:安装到 `.agents/skills/testpilot/`,并生成项目级上下文 `references/{project,test-conventions,adapters}.md`
6. **环境配置**:生成 `.env.testing`(`DEVELOP_BASE_URL` / `UAT_BASE_URL` / `PREPROD_BASE_URL` / `API_BASE_URL` / `MINIAPP_PROJECT_PATH` 等),确保 `.gitignore` 忽略 `.env.testing`;**直接在该文件填真实值**,CLI 运行时自动加载(刻意不读前端项目自身的 `.env`,互不影响);也可设为环境变量,配置中的 `${VAR}` 引用加载时自动注入
7. **CI 准备**:只检测已有 CI 并提示,可用 `csspilot ci init` 生成模板
8. **自动 Doctor**:结束时执行一次健康检查

## doctor —— 健康检查

```bash
npx csspilot doctor
```

分组输出 Runtime / Project / Test / Agent / Adapters / Miniapp IDE / Environment / Server,末尾汇总 errors 与 warnings;有 error 时退出码 1。Adapter 缺失是 warning;配置缺失、用例校验失败、环境变量缺失是 error;未配置 Server 时跳过 Server 段。

配置了 `miniapp.projectPath` 时会额外检查 **Miniapp IDE** 段(均为 warning,不阻塞):开发者工具 CLI 可发现性、`cli islogin` 登录态、`project.config.json` 的 appid(缺失或 `touristappid` 游客模式会受限)。CI 无人值守的登录态维护见 [miniapp-testing.md](miniapp-testing.md)。

## ci init —— CI 工作流模板

```bash
npx csspilot ci init
```

生成 `.github/workflows/testpilot.yml`(已有则跳过):git push 后执行 `csspilot validate` 与 `csspilot sync-metadata`(需在仓库 Secret 配置 `TESTPILOT_SERVER_URL`)。sync-metadata 是 Git Push → Server 的正式同步边界。

## sync-metadata —— 同步 Case Metadata(CI 专用)

```bash
npx csspilot sync-metadata
```

把**当前 Git Commit 的完整 Case 列表**作为快照同步到 csspilot Server(`POST /api/projects/:id/cases/sync`):快照中消失的 Case 会被标记为 deleted(历史 Run 仍可引用)。

- Git Push 是 Case Metadata 进入团队共享 Server 的正式同步边界,建议只在 CI 中运行;开发者本地未 push 的 Case 不应进入团队视图
- Server 地址取值顺序:`--server` > 环境变量 `TESTPILOT_SERVER_URL` > `.testpilot/project.json` 的 `serverUrl` > 项目配置的 `server.baseUrl`

## validate —— 校验用例

```bash
npx csspilot validate                                     # 原生脚本 lint(tests/e2e 全量收集)
npx csspilot validate tests/e2e/web/order-create.spec.ts  # 指定脚本/目录
```

原生脚本 lint 三道卡:

1. **头注释 evidence 链**:`// 测试点: <ID>` 必填,`// 视角: charter:*` 取值在 6 个枚举内。文件头只写 tag:`charter:persona`(角色代入)、`charter:edge-input`(边界输入)、`charter:numbers-copy`(数字与文案)、`charter:state-recovery`(状态恢复)、`charter:error-path`(错误路径)、`charter:inverse`(反向结果)。清单与报告展示用「中文名(tag)」
2. **清单出处**:`tests/e2e/reviews/` 必须存在,并从清单中解析出精确的 `TP-<数字>`。测试点 ID 与解析结果全字匹配;目录不存在、清单为空或没有 ID 时直接报错。`TP-001` 不会命中 `TP-0010`
3. **env 声明**:脚本引用的 `process.env.*` 必须在 `.env.testing`(`KEY=`)、`testpilot.yaml`(`${VAR}`)或白名单中已声明。白名单含 `NODE_ENV`、`CI`,以及 `run` 保证注入子进程的 `TESTPILOT_ENV`、`TESTPILOT_BASE_URL`、`TEST_BASE_URL`(父进程里没有也算已声明)。其余 `TESTPILOT_*` 须已在父进程、`.env.testing` 或 yaml 中出现

任何失败以退出码 1 结束。AI 生成脚本后的自查与 CI 卡点跑同一道卡。

## run —— 执行用例

```bash
npx csspilot run                                      # tests/e2e/web、miniapp、api 下的原生脚本
npx csspilot run tests/e2e/web/order-create.spec.ts   # 指定 Playwright 脚本
npx csspilot run tests/e2e/miniapp/list.test.ts       # 指定 miniprogram-automator 脚本
npx csspilot run --env uat                           # 选择 testpilot.yaml 中的 uat 环境
```

`run` 启动框架前做与 `validate` 相同的轻量预检(文件头测试点与视角、reviews 清单出处、env 已声明)。不过则退出码 1,不调用 Playwright 或 `node --test`。

`run` 按目录把脚本交给该端框架:`tests/e2e/web` 运行 `npx playwright test`,`tests/e2e/miniapp` 与 `tests/e2e/api` 运行 `node --test`(逐文件 spawn,单文件崩溃不拖垮其他文件)。csspilot 不翻译脚本——脚本本身就是各端框架的原生代码。run 结束后 **ingest 归一**:读取各端结构化输出(Playwright `--reporter=json` / node:test 内置 TAP),连同头注释元数据与 `[TESTPILOT:*]` 三态标记,写成 run 目录 `result.json`——`report` 与跨 run 汇总基于它直接可用。脚本抛 `blocked('环境不可达')` / `inconclusive('前置缺失')`(或零依赖手写 `[TESTPILOT:ENVIRONMENT_UNAVAILABLE]` / `[TESTPILOT:PREREQ_VARIABLE_MISSING]` 错误前缀)时按三态归类,未标记的失败一律按产品失败(宁红勿漏)。

`--env` 显式选择 `testpilot.yaml` 的环境名(模板示例为 `develop`、`uat`、`preprod`);省略时使用 `environment.default`。所选环境的 `baseUrl` 注入测试进程的 `TESTPILOT_BASE_URL`,并同步设置 `TEST_BASE_URL`。未设置的 `${VAR}` 引用会在启动前报错;Server 触发的运行仍由 Workspace 绑定决定环境。

退出码(三态判定,环境问题不污染产品缺陷统计):

| 退出码 | 含义 | 触发(run 状态) |
| --- | --- | --- |
| 0 | 全部通过 / 跳过 | `passed`、`skipped` |
| 1 | 产品回归或证据不足 | `failed`(产品 bug)、`inconclusive`(前置变量缺失,没测到) |
| 2 | 环境/前置阻塞,非产品回归 | `blocked`(服务不可达、凭据缺失) |

输出行 `⊘` = blocked 计数,`?` = inconclusive 计数;规则:未知错误码一律按产品失败(宁红勿漏)。CI 判定:0 通过,**1 与 2 都必须判失败**(2 只是分流到环境排查,不代表运行成功);fixture 缺失的用例按 blocked 阻塞,同一 run 中其余用例照常执行。

## report —— 生成报告

```bash
npx csspilot report                     # 最近一次运行
npx csspilot report --run 20260910-001  # 指定运行
npx csspilot report --open              # 生成后在浏览器打开
npx csspilot report --summary           # 跨 run 汇总报告(summary.html + summary.json)
npx csspilot report --summary --last 50 # 汇总统计窗口改为最近 50 次
```

在 run 目录内生成 `report.json`(结构化,供 AI 分析)与 `report.html`(人类可读,含状态徽章、步骤表、变量值、截图链接)。`--summary` 额外生成跨 run 汇总报告,统计最近 N 次(默认 30)运行的整体通过率与趋势,按「模板 × 数据行」分组展示数据驱动用例的结果。

## 项目配置(testpilot.yaml)

`csspilot init` 生成的形态:

```yaml
version: 1

project:
  name: my-project            # 项目名(识别/注册用)

test:
  directory: tests/e2e        # 原生脚本根目录(web / miniapp / api / data / reviews)

# 环境配置:baseUrl 由环境变量注入,禁止写明文
environment:
  default: develop
  develop:
    baseUrl: ${DEVELOP_BASE_URL}
  uat:
    baseUrl: ${UAT_BASE_URL}
  preprod:
    baseUrl: ${PREPROD_BASE_URL}

# 项目声明的执行端(可用性以 doctor 为准)
adapters:
  - playwright

# workspace:
#   default: my-workspace     # 默认 Workspace(多系统环境组合;Server 触发运行时指定)

# server:
#   baseUrl: http://127.0.0.1:3000  # csspilot Server(Control Plane)

web:
  baseUrl: ${DEVELOP_BASE_URL}   # 默认 develop 的地址备忘;运行时以 --env 注入的 TESTPILOT_BASE_URL 为准

api:
  baseUrl: ${API_BASE_URL}

# miniapp:
#   projectPath: ${MINIAPP_PROJECT_PATH}
#   cliPath: ${MINIAPP_CLI_PATH}    # 可省略:自动探测

systems: {}                   # 额外业务系统(需求跨系统时登记,doctor 逐系统探测可达性)
```

### 账号凭据

按角色登记引用名(如 `test-user`),真实凭据走环境变量或 Server Secrets,脚本不写明文:

- **本地运行**:`TESTPILOT_ACCOUNT_TEST_USER='{"username":"a","password":"b"}'`(ref 的 `-` 转 `_` 并大写),脚本用 `process.env.TESTPILOT_ACCOUNT_TEST_USER` 读取
- **Server Secrets**(团队共享,值只写不回显):

```bash
# 写入 TEST 环境的 test-user 凭据(幂等;列表只返回 key)
curl -X POST $SERVER/api/projects/1/environments/1/secrets \
  -H 'content-type: application/json' \
  -d '{"key":"test-user","value":"{\"username\":\"a\",\"password\":\"b\"}"}'
```

## 环境变量

| 变量                                   | 作用                                                |
| -------------------------------------- | --------------------------------------------------- |
| `TESTPILOT_SERVER_URL`                 | csspilot Server 地址(init / sync-metadata)        |
| `TESTPILOT_ENV` / `TESTPILOT_BASE_URL` | `run` 启动的测试进程中注入所选环境名与 baseUrl |
| `DEVELOP_BASE_URL` / `UAT_BASE_URL` / `PREPROD_BASE_URL` | develop、uat、preprod 的被测系统根地址;加载配置时注入 `${VAR}`,未设置的保持原样并由 doctor 标记缺失 |
| `WECHAT_DEVTOOLS_CLI`                  | 指定开发者工具 cli 路径(探测优先级最高)             |
| `TESTPILOT_MINIPROGRAM_PROJECT_PATH`   | 小程序项目路径(可被 testpilot.yaml 覆盖)            |
| `TESTPILOT_MINIPROGRAM_AUTO_PORT`      | 自动化端口,默认 9420                                |
| `TESTPILOT_MINIPROGRAM_CLOSE_IDE`      | `true` 时运行结束直接关闭开发者工具(默认仅断开连接) |
| `TESTPILOT_HEADLESS`                   | `false` 时 Chromium 有头运行                        |
| `TESTPILOT_STEP_TIMEOUT`               | 单步操作超时毫秒,默认 15000                         |
| `TESTPILOT_SKILL_DIR`                  | init 安装 Skill 的自定义源目录                      |

除上表外,项目根目录的 **`.env.testing` 文件会自动加载**(Node 内建 `process.loadEnvFile`),适合放测试环境的本地敏感值;优先级为 **真实环境变量 > `.env.testing` 文件**。刻意**不加载前端项目自身的 `.env`**(已被 Vite / Next 等构建工具占用,混用互相污染)。`.env.testing` 含测试凭据,务必加入 `.gitignore`(init 自动写入)。旧版本生成的 `.env`(csspilot 变量)请迁移为 `.env.testing`。

## 产物目录

```text
.testpilot/artifacts/runs/<runId>/
├── result.json      # 运行结果。小程序和 API 的 node:test 输出直接归一进这里,不另存 TAP 文件
├── playwright.json  # 仅 web:Playwright JSON reporter 的原始输出
├── logs/run.log     # 文本日志
├── videos/          # 用例录屏(webm,仅 Web 端)
├── traces/          # Playwright trace 包(zip,仅 Web 端)
├── report.json      # report 命令生成
└── report.html      # report 命令生成,通过/失败用例内嵌截图

.testpilot/artifacts/shots/<runId>/
└── <用例>.png        # 仅 passed / failed。blocked、inconclusive、skipped 不留
```

runId 格式 `yyyymmdd-NNN`,同日递增。视频与 trace 为用例级(每用例独立 context 录制),trace 用 `npx playwright show-trace traces/<file>` 查看。截图在报告和运行详情里按用例打开。API 用例没有界面,不截图。

## 与 AI 协作(让 Skill 生效)

AI 不会自动知道 Skill 的存在 —— 让它生效的方式 = **让 AI 读到对应文件**。三种方式,可靠性从高到低:

1. **提示词直接给文件路径**(任何 AI 工具都有效):

   ```text
   请阅读 .agents/skills/testpilot/workflows/test-requirements-review.md,
   严格按该流程对以下需求做测试需求评审,输出测试点清单、系统盘点、流程图和澄清问题:
   <粘贴需求内容>
   ```

2. **项目级常驻**:在仓库根的 `AGENTS.md`(或 CLAUDE.md / .cursorrules)加入:

   ```text
   涉及测试需求或测试用例时,先读 .agents/skills/testpilot/SKILL.md,
   严格遵循其 workflows/ 对应流程(test-requirements-review / create-case / validate / run-case / analyze-result)。
   ```

   之后一句话即可触发:"对 XX 需求做测试需求评审" / "按 TP-001~TP-003 生成用例并 validate"。

3. **完整流程示例**(需求 → 上线一轮):

   ```text
   评审:按 test-requirements-review 评审「XX 需求」,输出测试点清单、系统盘点和流程图
   建用例:按 create-case 基于 TP-001/TP-002 生成 Case,缺的 .env.testing 变量问我
   执行:npx csspilot run
   分析:按 analyze-result 分析最新 run,失败给出结论(改脚本还是产品 bug)
   ```

Skill 已安装并提交进仓库后,团队里每个人(和每个人的 AI)共享同一套规范。

## 常见问题

- **开发者工具 cli 找不到**:设置环境变量 `WECHAT_DEVTOOLS_CLI`,或在 testpilot.yaml 配置 `miniapp.cliPath`;不配置时会按 常见安装位置 → 各盘符 Tencent 目录 → 注册表 自动探测。
- **cli auto 报"服务端口未开启"**:开发者工具 设置 → 安全设置 → 服务端口 开启后重试。
- **小程序项目打不开/模拟器空白**:确认 IDE 已登录、首次打开时处理项目导入与信任提示,必要时点工具栏"编译"。
- **Chromium 未安装**:`pnpm exec playwright install chromium`。
