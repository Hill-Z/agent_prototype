import { managedVariables } from '../management/managedVariables';

export const triggerEvents = ['会话开始', '会话结束', '转人工'] as const;
export type TriggerEvent = typeof triggerEvents[number];

export type VariableType = 'text' | 'number' | 'boolean';
export type TriggerVariable = { key: string; label: string; type: VariableType };
export type EndMode = 'manual' | 'timeout';
export type Condition = { id: string; field: string; operator: string; value: string };
export type TriggerRule = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  event: TriggerEvent;
  idleMinutes: number;
  endModes: EndMode[];
  match: '全部满足' | '任一满足';
  conditions: Condition[];
  agentId: string;
  writeContext: boolean;
};

export const targets = [
  { id: 'agent-ticket', name: '工单跟进智能体', kind: '高级智能体', readOnly: false },
  { id: 'agent-summary', name: '会话总结智能体', kind: '高级智能体', readOnly: true },
  { id: 'agent-service', name: '售后服务智能体', kind: '高级智能体', readOnly: true },
  { id: 'workflow-order', name: '进线状态查询流程', kind: 'Workflow 智能体', readOnly: true },
  { id: 'workflow-qa', name: '会话信息提取流程', kind: 'Workflow 智能体', readOnly: true },
];

export const systemVariables: TriggerVariable[] = [
  ...managedVariables,
  { key: 'channel.source', label: '渠道来源', type: 'text' },
  { key: 'channel.touchpoint', label: '进线触点', type: 'text' },
  { key: 'system.conversation_id', label: '智能体会话 ID', type: 'text' },
  { key: 'system.message_count', label: '会话消息数', type: 'number' },
];

// Keep earlier saved conditions editable in the prototype.
export const legacyVariables: TriggerVariable[] = [
  { key: 'system.handoff_count', label: '转人工次数', type: 'number' },
  { key: 'channel.entry_page', label: '进线页面', type: 'text' },
  { key: 'system.im_chat_id', label: 'IM 会话 ID', type: 'text' },
  { key: 'customer.id', label: '客户 ID', type: 'text' },
  { key: 'customer.type', label: '客户类型', type: 'text' },
  { key: 'customer.vip_level', label: '会员等级', type: 'number' },
  { key: 'session.resolved', label: '问题已解决', type: 'boolean' },
  { key: 'session.handoff_reason', label: '转人工原因', type: 'text' },
  { key: 'external.order_no', label: '业务订单号', type: 'text' },
];

export const emptyOperators = ['为空', '不为空'];
const equalityOperators = ['等于', '不等于'];
const numericOperators = ['大于', '大于等于', '小于', '小于等于'];
export function operatorsFor(type: VariableType) {
  if (type === 'number') return [...equalityOperators, ...numericOperators, ...emptyOperators];
  if (type === 'boolean') return [...equalityOperators, ...emptyOperators];
  return [...equalityOperators, '包含', '不包含', '正则匹配', ...emptyOperators];
}

export function createCondition(field = '', value = ''): Condition {
  return { id: crypto.randomUUID(), field, value, operator: '等于' };
}

export function createRule(): TriggerRule {
  return {
    id: crypto.randomUUID(), name: '', description: '', enabled: false, event: '会话结束',
    idleMinutes: 30, endModes: ['manual'], match: '全部满足', conditions: [],
    agentId: '', writeContext: false,
  };
}

const examples: TriggerRule[] = [
  { ...createRule(), id: 'trigger-ticket', name: '会话结束后跟进', description: '分析完整对话，为仍需处理的问题创建工单', agentId: 'agent-ticket', enabled: true },
  { ...createRule(), id: 'trigger-prefetch', name: '进线状态预读取', description: '查询客户资料与近期服务记录，供首轮回复使用', event: '会话开始', agentId: 'workflow-order', conditions: [createCondition('channel.touchpoint', '售后页面')], writeContext: true, enabled: true },
  { ...createRule(), id: 'trigger-idle', name: '超时会话提取信息', description: '客户超时未回复时提取待跟进事项', endModes: ['timeout'], agentId: 'workflow-qa' },
];

export const storageKey = 'uagent-conversation-triggers-v3';
type LegacyRule = Omit<TriggerRule, 'event' | 'endModes' | 'writeContext' | 'conditions'> & {
  event: TriggerEvent | '会话空闲' | '客户无响应';
  closeReason?: string;
  writeContext?: boolean;
  action?: string;
  toolName?: string;
  contextMode?: string;
  resultVariable?: string;
  conditions: Array<Condition & { variableKey?: string }>;
};

function migrateEvent(item: LegacyRule): Pick<TriggerRule, 'event' | 'endModes'> {
  if (item.event === '会话空闲' || item.event === '客户无响应') {
    return { event: '会话结束', endModes: ['timeout'] };
  }
  if (item.event === '会话结束' && item.closeReason === '系统超时关闭') return { event: '会话结束', endModes: ['timeout'] };
  return { event: item.event, endModes: ['manual'] };
}

export function loadRules(): TriggerRule[] {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return JSON.parse(saved) as TriggerRule[];
    const previous = localStorage.getItem('uagent-conversation-triggers-v2');
    if (previous) {
      const old: LegacyRule[] = JSON.parse(previous);
      return old.map(({ closeReason, writeContext, ...item }) => ({
        ...item,
        ...migrateEvent({ ...item, closeReason }),
        writeContext: Boolean(writeContext),
      }));
    }
    const legacy = localStorage.getItem('uagent-conversation-triggers-v1');
    if (!legacy) return examples;
    const old: LegacyRule[] = JSON.parse(legacy);
    if (!Array.isArray(old)) return examples;
    const converted = old.map(item => {
      const originalPrefetch = item.id === 'trigger-prefetch' && item.toolName === 'vehicle_status_query';
      const agentAction = ['Agent', '调用智能体'].includes(item.action ?? '');
      let agentId = originalPrefetch ? 'workflow-order' : '';
      if (agentAction) {
        agentId = item.agentId || ({ 'trigger-ticket': 'agent-ticket', 'trigger-entry': 'agent-service' } as Record<string, string>)[item.id] || '';
      }
      const target = targets.find(option => option.id === agentId);
      const eventConfig = migrateEvent(item);
      return {
        ...createRule(),
        id: item.id,
        name: item.name,
        description: item.description,
        enabled: Boolean(target && item.enabled && !originalPrefetch),
        ...eventConfig,
        idleMinutes: item.idleMinutes,
        match: item.match,
        conditions: item.conditions.map(({ id, field, operator, value, variableKey }) => ({
          id,
          field: field === 'variable.custom' ? variableKey || '' : field.replace('session.message_count', 'system.message_count'),
          operator: operator === '存在' ? '不为空' : operator === '不存在' ? '为空' : operator,
          value,
        })),
        agentId,
        writeContext: Boolean(eventConfig.event === '会话开始' && target?.readOnly &&
          (originalPrefetch || item.resultVariable || (item.contextMode && item.contextMode !== '不写入'))),
      };
    });
    return converted;
  } catch {
    return examples;
  }
}

export function endModeLabel(rule: TriggerRule) {
  if (!rule.endModes.includes('timeout')) return '主动关闭';
  const timeout = `${rule.idleMinutes} 分钟未回复`;
  return rule.endModes.includes('manual') ? `主动关闭或${timeout}` : timeout;
}

export function validateRule(rule: TriggerRule, variables: TriggerVariable[]) {
  if (!rule.name.trim()) return '请输入触发器名称';
  if (rule.event === '会话结束') {
    if (!rule.endModes.length) return '请选择会话结束方式';
    if (rule.endModes.includes('timeout') && (!Number.isInteger(rule.idleMinutes) || rule.idleMinutes < 1 || rule.idleMinutes > 1440)) {
      return '未回复时长须为 1–1440 分钟';
    }
  }
  for (const [index, condition] of rule.conditions.entries()) {
    const variable = variables.find(option => option.key === condition.field);
    if (!variable) return `请选择第 ${index + 1} 条条件的变量`;
    if (!operatorsFor(variable.type).includes(condition.operator)) return `请更新第 ${index + 1} 条条件的运算符`;
    if (emptyOperators.includes(condition.operator)) continue;
    if (!condition.value.trim()) return `请输入第 ${index + 1} 条条件的值`;
    if (condition.operator === '正则匹配') {
      try { new RegExp(condition.value); }
      catch { return `第 ${index + 1} 条条件的正则表达式无效`; }
    }
  }
  const target = targets.find(option => option.id === rule.agentId);
  if (!target) return '请选择执行智能体';
  if (rule.writeContext && (rule.event !== '会话开始' || !target.readOnly)) {
    return '请选择支持首轮写入的智能体';
  }
  return '';
}
