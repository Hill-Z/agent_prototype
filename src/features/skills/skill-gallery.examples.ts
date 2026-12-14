import type { ManagedSkill, SkillOutputSchema } from './skill.types';

const string = { type: 'string' } as const;
const number = { type: 'number' } as const;
const record = (properties: Record<string, SkillOutputSchema>): SkillOutputSchema => ({ type: 'object', properties });
const list = (items: SkillOutputSchema): SkillOutputSchema => ({ type: 'array', items });

const outputSchemas: Partial<Record<string, SkillOutputSchema>> = {
  sandbox_security_demo: record({
    summary: string, status: string, checks: list(record({ name: string, status: string })), elapsed_ms: number, trace_id: string,
  }),
  ticket_query_card: record({
    status: string, summary: string, data: record({
      matched: number, ticket_id: string, status: string, requester: record({ name: string, phone: string }),
      updates: list(record({ time: string, description: string, internal_note: string })),
    }), trace_id: string,
  }),
  product_query_card: list(record({
    name: string, price: number, stock: number, tags: list(string),
  })),
  text_helper: string,
  calc_helper: number,
  file_helper: { type: 'unknown' },
  skill: { type: 'unknown' },
};
const basicOutput = record({ status: string, summary: string, data: record({ matched: number }), trace_id: string });

const catalog = [
  ['沙箱安全演示', 'sandbox_security_demo', '沙箱安全演示：检查文件系统、网络权限和运行身份，逐项展示结果。', 'v2.0.0'],
  ['udesk-handoff-customer-info-kunapp.udesk.cn', 'udesk-ui-autotest-handoff-20261106', '对接客服系统 kunapp.udesk.cn', 'v3.0.0'],
  ['udesk-handoff-customer-info-bj-12.s4', 'udesk-handoff-customer-info', '对接客服系统 bj-12.s4.udesk.cn', 'v4.0.0'],
  ['沙箱文本处理技能', 'text_helper', '常规业务技能 · 文本处理：敏感信息脱敏、编码与摘要'],
  ['沙箱文件处理技能', 'file_helper', '常规业务技能 · 文件处理：合并日报 CSV、排序、去重和转换 JSON'],
  ['沙箱算数技能', 'calc_helper', '常规业务技能 · 算数：精确算术与描述统计'],
  ['购买数量', 'buy-quantity', '从用户消息提取购买数量并写入会话变量。'],
  ['analyzing-ticket-operations', 'analyzing-ticket-operations', '', 'v2.0.0'],
  ['RD7706对照-Inprocess', 'rd7706_echo_inprocess', 'RD7706对照-Inprocess'],
  ['RD7706对照-Sandbox', 'rd7706_echo_sandbox', 'RD7706对照-Sandbox'],
  ['创建800故障草稿B', 'create-800-draft-ticket', '遇到需要人工复核的问题时，创建故障草稿工单。'],
  ['商品查询卡片技能', 'product_query_card', '按客户需求查询商品并展示商品卡片。'],
  ['工单查询卡片技能', 'ticket_query_card', '展示工单、订单处理进度和售后状态。', 'v2.0.0'],
  ['模拟技能调用', 'skill', '模拟技能调用', 'v2.0.0'],
  ['create-ticket', 'create-ticket', ''],
];

export const gallerySkills: ManagedSkill[] = catalog.map(([name, slug, description, version = 'v1.0.0']) => ({
  id: `gallery-${slug}`, name, slug, description, category: '客户服务',
  tags: slug === 'product_query_card' ? ['poc'] : [], source: 'upload', status: 'published',
  currentVersion: version, updatedAt: '2026-12-14', references: [],
  outputSchema: outputSchemas[slug] ?? basicOutput,
  versions: [
    { version, status: 'published', createdAt: '2026-12-14', author: 'Alex', note: '本地示例', files: [
      { path: 'SKILL.md', language: 'markdown', editable: true, content: slug === 'sandbox_security_demo'
        ? 'Sandbox Security Demo（沙箱安全演示）\n\n本地示例展示沙箱检查报告的结构。\n\n1. 概述说明本次检查结果。\n2. 检查明细列出检查项与判定。\n3. 耗时与调用标识可用于排查。'
        : `# ${name}\n\n${description || '技能示例'}\n\n## 使用说明\n根据业务请求返回结构化结果。` },
      ...(slug === 'sandbox_security_demo' ? [{ path: 'scripts/sandbox_security_demo.py', language: 'python', editable: true,
        content: '# Local sample result\nresult = {"summary": "检查完成", "status": "completed"}\n' }] : []),
    ] },
  ],
}));
