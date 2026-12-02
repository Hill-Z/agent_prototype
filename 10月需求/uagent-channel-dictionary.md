# 渠道字典

> **这是全系列渠道枚举的唯一权威来源。** 任何文档、代码、配置 API、报表、日志中出现的渠道标识，取值都必须来自本文件。新增或修改渠道枚举，先改本文件，再改代码。
>
> 版本：v1　最后更新：2026-09-19
>
> 引用本文件的文档：`uagent-channel-identity-prd.md`（渠道标识体系）、`uagent-channel-message-adaptation-prd.md`（渠道消息类型适配）、`uagent-multichannel-adaptation-prd.md`（多渠道消息适配）、`uagent-skill-context-prd.md`（`ctx.channel.type`）、`uagent-monitoring-alerting-prd.md`（监控对象）、`uagent-preview-debug-prd.md`（调试面板渠道选择）、`uagent-multi-model-config-prd.md`（角色 × 渠道覆盖的预留取值）、`uagent-suggested-questions-prd.md`（卡片 `buttons` 能力与埋点 `channel`）。

## 1. 渠道枚举 `channel_type`

| 枚举值        | 中文名                | 首发范围   | 说明                                               |
| ---------- | ------------------ | ------ | ------------------------------------------------ |
| `udesk_im` | Udesk IM           | 第二批    | 租户的在线客服 IM 会话通道。自家渠道，理由见下方「首发范围调整说明」             |
| `webchat`  | 网页插件               | **首批** | 官网/页面嵌入的 Web SDK 会话。**与 `udesk_im` 是两个渠道**，见下方说明 |
| `whatsapp` | WhatsApp           | **首批** | WhatsApp Cloud API                               |
| `x_dm`     | X 私信               | 第二批    | X Direct Messages，理由见下方「首发范围调整说明」                |
| `facebook` | Facebook Messenger | **首批** | 各渠道能力与硬限制见 RD-6856《渠道消息类型适配》                 |
| `telegram` | Telegram           | 第二批    | Bot API                                          |
| `line`     | LINE               | 第二批    | Messaging API                                    |
| `wechat`   | 微信公众号              | 第二批    | 公众号客服消息                                          |
| `email`    | 邮件                 | 第二批    | 收发信通道                                            |
| `sms`      | 短信                 | 第二批    | 短信网关                                             |

**`udesk_im` 与 `webchat` 是两个渠道，不合并。** 依据：①接入通道不同（IM 走租户客服账号通道，网页插件走站点嵌入的 Web SDK）；②能力不同（`webchat` 支持 Markdown 与受控卡片，`udesk_im` 不支持，见 `channels.mock.json` 的两份能力清单）；③账号实体不同（IM 是客服账号，网页插件是站点账号）；④统计口径不同。现有 mock 数据中二者 ID 分别是 `udesk_im` 与 `udesk_web`，可佐证这是两个实体。

**首发范围依据**：产品 2026-09-19 确认的首发清单为 **WhatsApp / Facebook / 网页插件（`webchat`）三个**，即上表首批三个；以下理由保留。《高级智能体多渠道消息适配与差异化回复》§3 原写的「首批支持：Udesk IM、网页插件、WhatsApp、X Direct Messages」已按本次决定同步调整（改为「WhatsApp、Facebook Messenger、网页插件」），两处说法以本文件首发清单为准。RD-6856《渠道消息类型适配》§2.1 的能力矩阵覆盖的正是 WhatsApp / Facebook / 网页三渠道，与本首发清单一致。`udesk_im` 与 `x_dm` 移至第二批，原因见下方「首发范围调整说明」。

**首发范围调整说明（2026-09-19）**：

- 首发渠道由**产品在 2026-09-19 确认**：`whatsapp` / `facebook` / `webchat`（网页插件），就这三个。其余渠道（含 `udesk_im` / `x_dm` / `telegram` / `line` / `wechat` / `email` / `sms`）均为第二批。
- **Udesk IM 是自家渠道，仍放在第二批**，原因不是"先做容易的"，而是首发的目标是**把跨渠道体系跑通**。WhatsApp / Facebook 是渠道约束最复杂的一档：24 小时回复窗口、模板消息需提前审批、按钮与卡片有数量/标题长度硬限制、窗口外只能发已审批模板。这些正是统一消息模型、能力档案、降级链和回复窗口建模最容易被打穿的地方，先用约束最严的渠道验证体系，跑通了后面的渠道才是填配置。
- Udesk IM 能力已知且受控（自家通道，没有外部窗口、模板审批和资质约束），体系跑通后接入成本最低，因此排在第二批而非首批。
- `x_dm` 同理放在第二批。

**已废弃取值（不得再出现）**：

| 废弃值         | 替代值       | 出现位置                                                                          |
| ----------- | --------- | ----------------------------------------------------------------------------- |
| `web`       | `webchat` | 运行时枚举 `RuntimeChannel`（`src/features/runtime/runtime.types.ts`）、调试面板渠道选择、报表筛选 |
| `udesk_web` | `webchat` | `prototype-content/channels.mock.json`、渠道列表页                                  |

## 2. 渠道状态枚举 `channel_status`

唯一权威版本。前四个状态的 UI 中文名取自 `uagent-multichannel-adaptation-prd.md` §4.1（该文件只列了这四个）；`inactive` 的中文名「未启用」由本文件定义。

| 枚举值        | UI 中文 | 进入条件                     | 转换方式                         |
| ---------- | ----- | ------------------------ | ---------------------------- |
| `active`   | 已连接   | 鉴权通过，且最近一次健康检查成功         | 自动（健康检查成功）/ 手动启用             |
| `pending`  | 待授权   | 账号已创建，鉴权未完成或等待用户完成 OAuth | 手动（完成授权）。授权完成后自动转 `active`   |
| `error`    | 异常    | 鉴权失效、连续发送失败达阈值、配额耗尽      | 自动置入；重授权或健康检查恢复后自动回 `active` |
| `blocked`  | 已停用   | 渠道侧封禁，或运营主动停用            | 手动；收到渠道封禁 webhook 时自动置入      |
| `inactive` | 未启用   | 账号创建后未启用，或临时关停           | 手动                           |

状态为 `error` / `blocked` / `inactive` 时停止收发消息，并进入告警（对齐 monitoring PRD）。

> 历史不一致已收敛：`channel-identity` 旧 §2.1 竞品枚举 4 个（少 `error`）、旧 §4.5 表结构 5 个（多 `error`）、旧 §4.3 UI 中文 4 个（`blocked` 无对应）。上表为最终版本。

## 3. 每渠道鉴权凭据清单

`auth_config` 是 JSONB，每个渠道一套字段；真正的密钥放密钥服务，DB 只存 `credential_refs[]` 引用。

| channel_type | `auth_config` 字段                             | `credential_refs[]` 条数 | 凭据项                                           |
| ------------ | -------------------------------------------- | ---------------------- | --------------------------------------------- |
| `udesk_im`   | `im_account_id`                              | 1                      | 租户 Udesk API Key（可用平台级凭据）                     |
| `webchat`    | `site_id`, `allowed_origins[]`               | 1                      | 插件密钥                                          |
| `whatsapp`   | `waba_id`, `phone_number_id`, `verify_token` | **2**                  | WABA access token、app secret                  |
| `x_dm`       | `x_account_id`, `consumer_key`               | **2**                  | OAuth1.0a consumer secret、access token secret |
| `facebook`   | `page_id`, `app_id`, `verify_token`          | **2**                  | page access token、app secret                  |
| `telegram`   | `bot_id`, `webhook_secret`                   | 1                      | bot token                                     |
| `line`       | `channel_id`, `channel_secret`               | 1                      | channel access token                          |
| `wechat`     | `appid`, `original_id`, `token`              | **2**                  | app secret、encoding AES key                   |
| `email`      | `inbound_address`, `dkim_selector`           | **2**                  | SMTP 凭据、IMAP 凭据                               |
| `sms`        | `provider`, `sender_id`                      | 1                      | 供应商 API key                                   |

**这就是为什么不能用单值 `auth_type` 枚举**：WhatsApp / Facebook / 微信 / 邮件 / X 都需要两个及以上的凭据。模型必须支持 `auth_config`（每渠道 schema）+ `credential_refs[]`（数组）。

**鉴权方式只有两种交互**：OAuth 授权跳转，或粘贴 Token 表单。UI 里不要出现"选 auth_type"这种让用户做技术选择的控件。

## 4. 每渠道能力档案的引用位置

> 下面这些文档都是**需求文档**，只描述要做什么，不含字段规格。本节只给"去哪篇找"，不给章节号（章节会变）。

| 内容 | 位置 |
| --- | --- |
| 各渠道的**具体能力与硬限制**（消息类型、媒体大小、按钮数、标题长度、模板分类与计费、回复窗口） | `uagent-channel-message-adaptation-prd.md` |
| 出站消息模型 `AgentOutputMessage`（字段名、必填性、枚举） | `uagent-multichannel-adaptation-prd.md` §5.2（权威定义） |
| 渠道实体、渠道来源标识、渠道管理配置页、按渠道统计 | `uagent-channel-identity-prd.md` |
| 渠道维度上的监控与告警 | `uagent-monitoring-alerting-prd.md` |
