# 2026 年 10 月需求工作台

本目录是可编辑的需求工作版本；原始 Markdown 与 Word 资料在 [source-archive/2026-10](source-archive/2026-10/MANIFEST.md) 中保留快照，不在原目录修改。

## 文档清单与原型映射

| # | 工作文档 | 任务号 | 原型入口 | 当前校验重点 |
| --- | --- | --- | --- | --- |
| 1 | `advanced-agent-km-context-handoff-prd.md` | — | 无独立页 | KM 与高级智能体的上下文交接协议、失败兜底 |
| 2 | `uagent-async-subagent-prd.md` | RD-6880 | `?view=agent` / 调试日志 | 异步任务树与客户侧回流 |
| 3 | `uagent-channel-dictionary.md` | — | `?view=channels` | 枚举与能力档案唯一来源 |
| 4 | `uagent-channel-identity-prd.md` | RD-6855 | `?view=channels` | 渠道账号、鉴权与状态 |
| 5 | `uagent-channel-message-adaptation-prd.md` | RD-6856 | `?view=channels` | 入站/出站能力及降级 |
| 6 | `uagent-context-compression-prd.md` | RD-6889 | `?view=agent` | 压缩开关与运行可观测性 |
| 7 | `uagent-guardrail-prd.md` | — | `?view=agent` | 输入、工具、输出护栏配置 |
| 8 | `uagent-knowledge-discovery-prd.md` | RD-6849 | `?view=discovery` | 审核生命周期、来源溯源、入库 |
| 9 | `uagent-monitoring-alerting-prd.md` | RD-6890 | `?view=agent` / 监控图表 | 指标、阈值、告警与排障链路 |
| 10 | `uagent-multi-model-config-prd.md` | RD-6896 | `?view=agent` | 角色级模型策略与回退 |
| 11 | `uagent-multichannel-adaptation-prd.md` | RD-6857 | `?view=channels` | 跨渠道消息适配总方案 |
| 12 | `uagent-preview-debug-prd.md` | RD-6905 | `?view=agent` | 变量、历史、执行追踪、测试用例 |
| 13 | `uagent-skill-context-prd.md` | RD-6894 | `?view=skills` | Skill 上下文声明、授权、调用审计 |
| 14 | `uagent-suggested-questions-prd.md` | RD-6878 | `?view=agent` / 客户预览 | 可答问题池与渠道降级 |

## 统一交付标准

每份需求文档在进入评审前须明确：

1. 用户/业务问题与本期边界；
2. 前端页面、交互状态、权限或开关；若有 UI 改动，插入对应原型截图；
3. 后端领域对象、状态机、接口/事件、幂等与失败兜底；
4. 埋点、日志、权限和验收用例；
5. 与其他需求共享的枚举、对象和依赖关系。

## 处理规则

- `10月需求/` 仅作为来源，不编辑。
- 需求中涉及渠道的标识必须引用 `uagent-channel-dictionary.md`。
- 原型只用于说明交互；没有原型的前端需求需先补齐页面再在文档中截图。

## 已归档截图

- `agent-debug.png`：预览与调试入口；
- `guardrail-config.png`：护栏配置锚点页；
- `skills-runtime-context.png`：Skill 运行时上下文、权限和审计；
- `channels-workspace.png`：渠道账号、能力档案与消息预览。
- 每次截图放在 `docs/screenshots/october/`，文件名与需求文档对应。
