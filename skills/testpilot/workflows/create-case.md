# Workflow:创建测试脚本

输入:用户需求,或 `test-requirements-review` 产出的**测试点清单**(推荐先做需求评审)。

1. 尚无测试点清单时,先执行 `workflows/test-requirements-review.md`;已有清单则直接使用。写脚本前逐条读取 Given、When、Then、数据和证据。任一字段缺失,或证据没有需求章节、已有用例、代码位置,先回到评审补齐,不在这一步推断。
2. 阅读 `rules/case-design.md` 和 `rules/native.md`。按测试点的平台选择该端自己的测试框架,不要写 YAML,也不要经过 csspilot DSL。
3. 分析项目结构:确定被测端(miniapp / web / api)与业务入口。
4. 用当前端的 MCP 对着真实界面收集证据,确定从入口到业务结果的完整路径。
   - web:用 Playwright MCP 打开被测页。定位取自 accessibility snapshot,或 MCP 生成的 locator。脚本里写成 Playwright 自己的 `getByRole` / `getByTestId` 等调用。
   - miniapp:优先经 wechatide-skill 的页面自动化工具观察。工具不可用时写一次性探路脚本(`automator.connect` 边走边记:节点、console、截图与每个动作的路由和定位记入日志),探路脚本与日志放 `tests/e2e/` 之外(如 `.testpilot/probe/`),不进用例目录,日志是转录段的路径真源;最后才是读源码,且读码方案的 P0 一律等确认。
   - api:读接口实现或现有调用,确定路径、方法和响应字段。这一端没有页面 MCP。
   - 观察即录制:边走边记**动作台账**——每个动作(打开路由 / 点击 / 输入 / 读取断言点)带所用定位与当时观察到的结果。台账是第 5 步操作路径的唯一来源,不靠事后回忆
   - 动手前先查 `tests/e2e/app-map.md`(App 地图,模板见文末):已确认的页面与定位直接复用;观察或探路结束后把本次新确认条目增量写入
   - 当前环境没有对应 MCP 时,改为读项目里的页面、组件或接口代码。定位和路径必须能在这些材料里对上。
   - 完成标准:脚本里每个定位、路径和预期结果都能指回这次 MCP 观察,或指回项目源码。
5. **先方案后转录**:落代码前,把每条测试点的落地方案在回复里过一遍(这一步不写代码):
   - 每条 TP 一节,固定五项:平台与脚本文件名、入口、操作路径(有序步骤,逐字取自动作台账 / 探路日志 / App 地图,不靠回忆补步骤)、断言点(预期文案、数值、状态照抄 Then 原文)、不确定点(没观察到、走不通或待澄清的;没有写「无」)
   - P0 测试点和含不确定点的方案,呈现后**停下等用户确认**;其余默认直接转录,用户可要求全量审
   - 方案阶段发现清单本身走不通(When 路径不成立、Then 无法判定)时,回到 `test-requirements-review` 修清单,不在方案里硬编
6. 按方案逐条转录脚本,一条测试点走完第 7-9 步的对拍、validate 与 run、红灯当场修完,再开始下一条;**不批量生成所有脚本后统一跑**。用该端框架写原生脚本,一个文件一条测试点:
   - web → `tests/e2e/web/<id>.spec.ts`,使用 `@playwright/test`
   - miniapp → `tests/e2e/miniapp/<id>.test.ts`,使用 `miniprogram-automator` 与 `node:test`
   - api → `tests/e2e/api/<id>.test.ts`,使用 `node:test` 与 `fetch`
   - 文件头注释写明 `测试点: TP-001` 和 charter 视角
   - 前置、操作、输入值和断言按该测试点的 Given、When、Then、数据编写。预期文案、数值、状态,以及反向时不出现的结果,只使用 Then 里已经写出的内容
   - 定位器、选择器和接口路径按方案落实 When / Then,不用来改写预期或补一个评审没写的输入
   - 多个测试点步骤相同、只有数据和预期不同时,用该框架自己的参数化写法(Playwright `test` 循环或 `node:test` 循环),不要合成一份跨端 YAML
   - 发现 `.env.testing` 缺少地址或凭据时,向用户索取后写入 `.env.testing`,不写进脚本
   - 公共测试数据放 `tests/e2e/data/`,由脚本自己读取
7. **对拍**:转录完成后立即执行 `workflows/review-fidelity.md`,逐条核对脚本与交接块(路径符合、断言照抄 Then、无发明输入、反向断言为否定式)。对拍只出报告不改脚本,全部通过才进入下一步。
8. 先校验刚写好的脚本:`npx csspilot validate tests/e2e/<端>/<id>.spec.ts` 或对应的 `.test.ts`。三道卡是文件头 evidence、测试点 ID 与 `tests/e2e/reviews/` 解析出的 `TP-<数字>` 全字匹配、env 引用已声明。清单目录不存在、为空或解析不出 ID 时不得通过。不过就改脚本,不要执行。CI 跑同一道卡。
9. 校验通过后再执行 `npx csspilot run tests/e2e/<端>/<id>.spec.ts` 或对应的 `.test.ts`。Web 需要项目已安装 `@playwright/test`。`run` 启动框架前会再做同一道轻量预检,不过则不调用 `npx playwright test` 或 `node --test`。这次跑的是脚本本身,不重放 MCP 会话。run 红灯当场修复后重跑;修复只改实现方式(定位、等待、路径细节),**不得改断言预期迁就红灯**——预期本身有问题的回流 `test-requirements-review` 修清单。

禁止:把测试点翻译成 `tests/e2e/cases/*.yaml`。禁止凭空编写定位器;定位来自第 4 步的 MCP 观察或项目源码。禁止在脚本里补评审交接块没有的前置、输入或预期。禁止为让红灯变绿改写断言预期。

## App 地图模板(观察资产累积)

观察与探路的确认结果落 `tests/e2e/app-map.md`,跨需求复用,只增不删(确认被推翻时改值并注明原因)。第 4 步动手前先查地图,已确认的页面与定位直接复用;观察 / 探路结束时把新确认条目增量写入。

```markdown
# App 地图

> 只记确认过的(能指回 MCP 观察、探路日志或源码);不确定的不进地图。不写 TP 编号,保持需求无关。

## web

| 页面 | 路由 | 入口 | 关键定位 | 确认来源 |
| --- | --- | --- | --- | --- |
| 下单页 | /order | 首页导航 | getByTestId('product-card-1001');提交订单 getByRole('button', { name: '提交订单' }) | 2026-12-08 Playwright MCP |

## miniapp

| 页面 | 路由(app.json) | 入口 | 关键定位(css) | 确认来源 |
| --- | --- | --- | --- | --- |
| 订单列表 | pages/orders/index | 我的页入口 | .order-card;.order-submit | 2026-12-08 探路日志 |

## api

| 系统 | 方法与路径 | 用途 | 关键字段 | 确认来源 |
| --- | --- | --- | --- | --- |
| web | GET /orders/{id} | 核对订单 | amount,status | 2026-12-08 源码 src/order/api.ts |
```

地图是观察缓存,不是用例格式:`validate` 与 `run` 不读取它,脚本的定位仍以方案与转录为准。
