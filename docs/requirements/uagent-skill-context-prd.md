# 【UAgent】Skill 能力限制优化

任务号：RD-6894

## 一、背景

Skill 脚本跑起来的时候，拿不到当前运行态的信息。

它不知道自己正在哪个会话里、对面是谁、会话变量现在是什么值、这是第几轮。脚本能拿到的只有调用方传进来的入参。结果是 **Skill 只能做纯计算和纯外部查询**——凡是需要"知道现在在跟谁聊、聊到哪一步"的功能，一概写不了。

PLDT demo 就卡在这里：demo 里想做的几件事，都因为信息获取不到而做不成，Skill 的使用被限制在很窄的范围里。同理，Skill 想主动做点事情（把结果写回会话、发一条消息、判断搞不定就转人工）也没有任何接口可用。

### 竞品怎么做的

调研 9 个平台的公开文档和 API 参考，结论是：**把运行态上下文注入给脚本是行业标准做法，但只给一个安全集**。各家给的具体字段：

**会话 ID——所有平台都给了，只是命名不同**

- **Salesforce Agentforce**：`$Context.RoutableId`（来自 MessagingSession Id），另外还有 `$Context.EndUserId`、`$Context.ContactId`、`$Context.EndUserLanguage`（[Agent 上下文变量](https://developer.salesforce.com/docs/einstein/genai/guide/agent-api-variables.html)）
- **Microsoft Copilot Studio**：`System.Conversation.Id`（[变量文档](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-variables)）
- **Dify**：`sys.conversation_id`，同一命名空间下还有 `sys.user_id`、`sys.dialogue_count`（轮次）、`sys.query`、`sys.files`、`sys.workflow_run_id`（[系统变量与会话变量](https://docs.dify.ai/en/guides/workflow/variables)）
- **Botpress**：事件对象上直接带 `event.conversationId`、`event.userId`、`event.messageId`（[Event Properties](https://botpress.com/docs/studio/guides/advanced/event-properties)）
- **Voiceflow**：内置变量 `vf_transcript_id`，官方文档写明它"可以传给 Get transcript API 取回完整会话历史"；同批内置变量还有 `locale` 和 `platform`（[Variables](https://www.voiceflow.com/docs/documentation/build/data/variables)）
- **Flowise**：自定义工具里能读 `$flow.sessionId`、`$flow.chatId`、`$flow.chatflowId`、`$flow.input`、`$flow.state`（[Tools & MCP](https://docs.flowiseai.com/tutorials/tools-and-mcp)）
- **LangGraph**：把图状态注入工具函数（`InjectedState` / `ToolRuntime`），脚本拿到的是完整运行态（[Tools](https://docs.langchain.com/oss/python/langchain/tools#toolruntime)）

**用户的渠道身份也普遍给**：Copilot Studio 有 `System.User.DisplayName`，渠道侧发送者 ID 在隐藏变量 `System.Activity.From.Id`；Botpress 是 `event.userId`；Dify 是 `sys.user_id`。

**两条行业共识**

**① 注入的上下文对模型不可见，只有脚本代码读得到。** LangGraph 的 `InjectedState` 在传给模型的工具 schema 里是被摘掉的，由系统在工具执行前填入；OpenAI Agents SDK 的 `RunContextWrapper` 文档直接写明 "The context object is **not** sent to the LLM"（[Context management](https://openai.github.io/openai-agents-python/context/)）。好处是脚本能拿 ID 去查库，但模型不会把这段信息复述给客户。

**② 只给 ID，不给资料。** 这批平台里没有一家把客户画像、标签、会员等级直接塞进运行态上下文；脚本要客户资料，标准做法是拿 `customerId` 自己回查 CRM 或业务系统。上下文里放 ID 是"指路"，放资料就是"泄露"。

**可写能力：能做，但都要求显式声明**

- 转人工：Agentforce 有内置工具 `@utils.escalate`（需接 Omni-Channel）；Copilot Studio 有 `Transfer conversation` 节点
- 写变量：Agentforce 用 `@utils.setVariables` / `set @variables.x = ...`；Copilot Studio 有 "Set a variable value" 动作；Dify 的会话变量在会话内可读写
- 读写的标杆是 LangGraph 的 `Command(update={...})`——脚本返回一个显式的状态更新指令，由框架落库，而不是拿一个可写句柄
- 值得学的是 Agentforce 的门控：`available when @variables.verified == True` 控制转人工这个能力什么时候才对模型可见，避免模型在不该转人工的时候转（[Agent Script Reference](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-reference.html)）

**两个反面案例**

- **CrewAI**：工具权限过滤只发生在创建 Agent 的时候，运行时没有强制校验；社区 issue 里明确说，要真正拦住只能逐个包 `_run`，而且 `before_tool_call` 返回 `False` 并不阻止执行（[crewAI#5888](https://github.com/crewAIInc/crewAI/issues/5888)）。**教训：一旦给了写权限，创建时过滤守不住，必须每次调用都校验。**
- **Flowise**：曾把用户可控的 `overrideConfig` 无门禁地展开进 `$flow.*` 模板命名空间，未登录调用方就能注入任意 key，甚至覆盖 `chatId` 读写别人的会话记忆（CVE-2026-69258，[PR #6279](https://github.com/FlowiseAI/Flowise/pull/6279)）。**教训：注入进脚本命名空间的必须是白名单字段，不能是用户可控的 map。**

### 对我们意味着什么

1. **会话 ID 是必须给的第一样东西。** 9 个平台无一例外都给，我们一个都没给。有了它，Skill 才能自己去查会话历史、工单、订单，很多需求不用我们再单独开接口。
2. **只给 ID 不给资料，既合行业共识，也省成本。** 客户画像类数据不进上下文，脚本拿 ID 自己查，我们不用为它做字段脱敏和白名单评审。
3. **上下文只对脚本可见、不进模型，是我们敢开放的前提。** 脚本知道会话 ID，不等于模型会把它告诉客户。
4. **产品想开放的三件事，竞品都有对应物，代价是显式声明 + 逐次校验。** 写会话变量、发消息、转人工在 Agentforce / Copilot Studio / LangGraph 上都能做，但没有一家是默认敞开的。
5. **我们缺一个前置：Skill 没有声明式契约。** 现在 Skill 是"文件包 + 版本"，脚本不声明自己需要什么，平台也就无从按需注入。

## 二、详情

### 2.1 前端

Skill 编辑页和调用详情要能看到并使用上下文：

- **声明"我需要哪些上下文"**：Skill 作者能看到平台提供哪些运行态字段、勾选需要哪些。默认只给只读的会话/客户/渠道标识；写能力和更敏感的数据要单独申请、走审核。
- **生成 Skill 时把字段清单给模型看**：AI 生成 / 在线编辑 Skill 时，平台要把可用字段的文档片段放进生成提示词，否则模型写出来的代码不会用这些字段。
- **调用详情要能看到这次调用拿到的上下文快照**，方便排查"脚本为什么没查到东西"。

**原型对应**：`/?view=skills` → 任一 Skill →「运行时上下文」。

- 左侧声明只读上下文：会话 ID、客户 ID、渠道、轮次、当前消息和会话变量；页面明确提示这些字段**只注入 Skill 沙箱，不进入模型提示词**。
- 右侧声明写能力：写会话变量、发送消息、转人工；启用后展示“待审核”，避免“勾选即生效”的误解。
- 下方放同一次调用的上下文快照和审计样例，用于解释 Skill 实际读了什么、是否发生了写操作。原型仅为本地模拟，不触发真实消息或转人工。

![Skill 运行时上下文原型](../screenshots/october/skills-runtime-context.png)

### 2.2 后端 / 业务流程

```
① 一次技能调用开始
        ↓
② 平台取当前运行态：会话 ID、客户 ID、渠道、会话变量、轮次
        ↓
③ 注入给脚本（平台内沙箱是对象；外部 HTTP 服务是请求体字段）——只读快照
        ↓
④ 脚本读上下文 → 自己查业务系统 / 调平台开放的写接口
        ↓
⑤ 写操作由平台执行：校验这次调用有没有被授权、逐次校验、带幂等键落库
        ↓
⑥ 调用结束，记录这次调用读了什么、写了什么
```

三件事必须兜住：

- **注入的上下文是只读快照**，脚本改了不影响平台状态，避免脚本误以为写成功了。
- **写能力逐次校验，不是创建时校验一次**（CrewAI 的教训），且写操作一律走显式接口，不给可写句柄。
- **注入字段是白名单**，不能把用户可控的 map 展开进脚本命名空间（Flowise 的教训）。

### 2.3 方案方向

**要开放的读能力**

把平台的运行态开放给脚本读，至少包括：会话 ID、客户 ID、渠道、会话变量、当前轮次、当前消息。这是竞品的共同底集，也是 PLDT demo 卡住的直接原因。

**要开放的写能力**

产品希望这次一并开放三件事——只读的话，很多场景还是得绕回编排层：

- **写会话变量**：脚本把自己算出来的结果（比如"已核身通过"）写回会话，后续节点和 Prompt 才能用上
- **发消息**：脚本自己把结果发给客户，不用再绕一层
- **转人工**：脚本判断搞不定时直接转，这是客服场景最高频的一条

**为什么可以开放**：竞品都开放了这三项，说明动作本身不危险，关键在配套——每项能力都要在 Skill 里显式声明、上线时审核、运行时逐次校验。

**安全底线**

- 默认只给 ID，不给客户资料；要资料用 ID 自己查
- 上下文不进模型上下文，只给脚本代码
- 写能力默认关闭，声明 + 审核后才开
- 注入字段是白名单，不是用户可控 map

**需要研发确认的实现细节**

- 三种 Skill 形态（平台内 Python 沙箱、平台内 Node 沙箱、外部 HTTP 服务）分别怎么注入；HTTP 形态是协议变更，存量集成方要通知
- 写能力的具体接口、限流、幂等键由谁生成——`sendMessage` 重试不能重复发消息
- 上下文字段的版本兼容策略（新增不改名，老脚本能继续跑）
- 存量 Skill 里若有脚本自定义了同名顶层变量怎么兼容
- 审计：谁在什么时候写了什么，要能查

## 三、本期不做

- **不给客户资料**。客户画像、标签、会员等级不进上下文；脚本要资料自己拿 ID 查业务系统。
- **不做"声明即生效"**。写能力必须人工审核后开启。
- **不给脚本任意网络出口**。要调外部服务走平台凭据代理，脚本拿不到明文密钥。
- **不做调试态的写能力放开**。调试环境下的写操作怎么降级，归预览调试模块定义。

## 附：需求原文（Word）

> **背景**：技能的脚本不能获取到当前运行态的信息（比如 conversationId，用户 id 等），有些功能脚本有局限。PLDT demo 中，各种信息获取不到，限制了 Skill 的使用。
>
> **详情**：（原文为空）

> 需求方口述补充：Skill 在编写的时候，想获取 UAgent 的主要能力——conversation ID、状态、变量这些——现在都拿不到。希望调研竞品 API 文档，看 Skill 编写时能用到智能体的哪些 API、应该开放哪些。倾向开放：可以写会话变量、可以转人工、可以发消息；"技能嘛，可以开放一点"。
