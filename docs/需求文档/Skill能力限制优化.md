# 【UAgent】Skill 能力限制优化

任务号：RD-6894

## 一、背景与价值

Skill 脚本运行起来拿不到任何运行态信息：它不知道自己正在哪个会话里、对面是谁、会话变量现在是什么值、这是第几轮，能拿到的只有调用方传进来的入参。结果是 **Skill 只能做纯计算和纯外部查询**——凡是需要"知道现在在跟谁聊、聊到哪一步"的功能，一概写不了。PLDT demo 就卡在这里。同理，Skill 想主动做点事（把结果写回会话、发一条消息、判断搞不定就转人工）也没有任何接口可用。

本需求调研 9 个平台的公开文档后确认：**把运行态上下文注入给脚本是行业标准做法，但只给一个安全集**；写能力各家都开放，代价是显式声明加逐次校验。方案参考 Agentforce、Copilot Studio、LangGraph 的上下文注入与写能力模型。**本次是纯后端需求，前端无需改动。**

## 二、竞品怎么做的

### 2.1 上下文读取（各家能拿到什么）

| 平台                       | 能拿到的字段                                                                                  | 链接                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Salesforce Agentforce    | `$Context.RoutableId`（会话）、`$Context.EndUserId`、`$Context.ContactId`                     | [Agent API variables](https://developer.salesforce.com/docs/ai/agentforce/guide/agent-api-variables.html) |
| Microsoft Copilot Studio | `System.Conversation.Id`、`System.User.DisplayName`、`System.Activity.From.Id`（渠道侧发送者 ID） | [Authoring variables](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-variables)     |
| Dify                     | `sys.conversation_id`、`sys.user_id`、`sys.dialogue_count`、`sys.workflow_run_id`          | [system_variables.py](https://github.com/langgenius/dify/blob/main/api/core/workflow/system_variables.py) |
| Botpress                 | `event.conversationId`、`event.userId`、`event.messageId`                                 | [Event Properties](https://botpress.com/docs/studio/guides/advanced/event-properties)                     |
| Voiceflow                | `vf_transcript_id`（可据此调 API 取完整历史）、`locale`、`platform`                                  | [Variables](https://www.voiceflow.com/docs/documentation/build/data/variables)                            |
| Flowise                  | `$flow.sessionId`、`$flow.chatId`、`$flow.chatflowId`、`$flow.input`、`$flow.state`         | [Tools & MCP](https://docs.flowiseai.com/tutorials/tools-and-mcp)                                         |
| LangGraph                | `InjectedState` / `ToolRuntime`，官方明确**对模型隐藏**                                           | [Tools](https://docs.langchain.com/oss/python/langchain/tools#toolruntime)                                |
| OpenAI Agents SDK        | `RunContextWrapper`，官方原文 "not sent to the LLM"                                          | [Context management](https://openai.github.io/openai-agents-python/context/)                              |

### 2.2 写入能力（各家能给脚本开什么）

| 平台             | 能力                                                                                                                                  | 链接                                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Agentforce     | `@utils.escalate`（转人工）、`@utils.setVariables`（写变量）、`set @variables.x = ...`；并用 `available when @variables.x == True` **门控**这些能力的暴露时机 | [Agent Script Reference · Tools](https://developer.salesforce.com/docs/ai/agentforce/guide/ascript-ref-tools.html) |
| Copilot Studio | `Transfer conversation`（转人工）、`SetVariable` 节点                                                                                       | [Authoring variables](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-variables)              |
| LangGraph      | `Command(update=...)` 改图状态、`goto=` 跳转节点                                                                                             | [Tools](https://docs.langchain.com/oss/python/langchain/tools#toolruntime)                                         |

### 2.3 两条行业共识

1. **注入的上下文对模型不可见，只有脚本代码读得到**（LangGraph、OpenAI 官方文档都明确）——防止脚本拿到的信息被模型复述给客户。
2. **只给 ID，不给资料**：没有一家把客户画像/标签塞进上下文，脚本要资料就拿 `customerId` 自己查 CRM。

### 2.4 两个反面案例

- **CrewAI**（0.40–0.70）：**运行时没有权限强制**，工具过滤只发生在创建时——一旦给了写权限就守不住（[crewAI#5888](https://github.com/crewAIInc/crewAI/issues/5888)）。
- **Flowise**：曾把用户可控的 `overrideConfig` 无门禁地展开进模板命名空间，调用方可注入任意 key（CVE-2026-69258，[PR #6279](https://github.com/FlowiseAI/Flowise/pull/6279)）。

## 三、我们要开放的能力

### 3.1 读取类（Skill 脚本能读到的上下文）

| 能力/字段              | 类型      | 说明                               |
| ------------------ | ------- | -------------------------------- |
| `conversationId`   | string  | 当前会话 ID，只读快照，脚本不可覆盖              |
| `customerId`       | string  | 渠道映射后的客户 ID；匿名访客为空               |
| `channel`          | object  | 渠道类型与账号标识，不含凭据与原始报文              |
| `turn`             | integer | 当前用户轮次，从 1 开始                    |
| `message`          | object  | 当前消息文本、附件元数据与 messageId          |
| `sessionVariables` | object  | 仅含 Agent 已定义且 Skill 已声明的变量，敏感值脱敏 |

### 3.2 写入类（Skill 脚本能做的动作）

| 能力/字段                | 类型  | 说明                              |
| -------------------- | --- | ------------------------------- |
| `setSessionVariable` | 动作  | 写回会话变量，仅限 Agent 已定义且标记可写的变量     |
| `sendMessage`        | 动作  | 代表 Skill 向客户发消息，受渠道能力、输出护栏与频控约束 |
| `escalate`           | 动作  | 转人工，校验会话仍可转接                    |

写能力的安全约束（缺一不可）：

1. **显式声明**：Skill 版本中声明所需上下文与写能力；未声明不注入、不可用。
2. **上线审核**：写能力默认关闭，审核通过后才生效；编辑者不能自审。
3. **逐次校验**：每次调用都校验该版本是否被授权（CrewAI 的教训：创建时过滤守不住）。
4. **写操作记审计**：记录调用方、会话、动作、时间与结果，可查。
5. **幂等键由平台生成**：重试不重复执行；写操作走显式接口，不给可写句柄。

## 四、后端任务

本需求为**纯后端改造，前端无需改动**。

- 按 Skill 版本保存权限声明与审核记录，发布后不可原地修改。
- 为平台内 Python / Node 沙箱与外部 HTTP Skill 实现同一语义的上下文注入。
- 上下文为只读快照、白名单字段，不展开用户可控 map（Flowise 的教训），且不进入模型 Prompt。
- 实现三个写接口的逐次鉴权、会话状态校验、限流、幂等与审计；撤销实时生效。

## 五、边界与异常

- 匿名访客 `customerId` 为空，脚本自行降级，平台不伪造 ID。
- 会话已结束：只读计算可完成；发消息/转人工返回会话已关闭。
- 未声明、未审核、已拒绝或已撤销的写调用，一律由后端拒绝。
- 外部 HTTP Skill 不支持新协议时，按存量协议调用且不注入。
- 存量 Skill 未声明时行为与现状一致，不受影响。

## 六、验收标准

1. 不声明字段时调用不携带上下文；声明后仅注入所选字段。
2. 注入内容不进入模型 Prompt、模型日志与客户回复。
3. 未审核、已拒绝或已撤销的写调用由后端拒绝，不能仅靠前端隐藏。
4. 同一发消息/转人工请求重试 3 次只产生一次业务动作。
5. 每次写操作可在审计中查到调用方、会话、动作与结果。
6. 新增字段向后兼容，存量 Skill 不受影响。

---

## 附：需求原文

> 任务号：RD-6894　**背景**：技能的脚本不能获取到当前运行态的信息（比如 coversationId，用户 id 等），有些功能脚本有局限；PLDT demo 中，各种信息获取不到，限制了 Skill 的使用。　**详情**：
