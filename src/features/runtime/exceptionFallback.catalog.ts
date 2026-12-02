import type { ExceptionType, FallbackAction } from '../agent/agent.types';

export const exceptionTypeLabels: Record<ExceptionType, string> = {
  SKILL_FAILED: '技能调用失败',
  SKILL_TIMEOUT: '技能调用超时',
  SKILL_EMPTY_RESULT: '技能返回为空',
  MODEL_UNAVAILABLE: '模型全部不可用',
  MODEL_OUTPUT_BLOCKED: '模型输出被拦截',
  KNOWLEDGE_NO_MATCH: '知识库无召回',
  CONTENT_BLOCKED: '内容被拦截',
  PRIVACY_HANDLED: '隐私信息已处理',
  REWRITE_FAILED: '安全改写失败',
  DETECTOR_UNAVAILABLE: '检测服务异常',
  REFLECTION_EXHAUSTED: '反思次数达上限',
  REVIEW_TIMEOUT: '人工审核超时',
  UNRESOLVED_TURNS: '多轮未解决'
};

/** 说清这个异常在什么时候发生，配置的人才知道该配哪一行 */
export const exceptionTypeHints: Record<ExceptionType, string> = {
  SKILL_FAILED: '技能返回报错，或调用链中途失败',
  SKILL_TIMEOUT: '技能超过超时时间仍未返回',
  SKILL_EMPTY_RESULT: '技能调用成功但结果为空，无法据此作答',
  MODEL_UNAVAILABLE: '主模型与全部备用模型都调用失败',
  MODEL_OUTPUT_BLOCKED: '模型生成的回复被安全策略拦截',
  KNOWLEDGE_NO_MATCH: '知识库召回为空或置信度低于阈值',
  CONTENT_BLOCKED: '用户输入命中护栏规则被阻断',
  PRIVACY_HANDLED: '输入或回复中的敏感信息已被脱敏处理',
  REWRITE_FAILED: '安全改写未能在限定次数内产出合规回复',
  DETECTOR_UNAVAILABLE: '第三方检测服务超时或不可用',
  REFLECTION_EXHAUSTED: '反思次数达到上限仍未得到可用结果',
  REVIEW_TIMEOUT: '人工审核在超时时间内未被处理',
  UNRESOLVED_TURNS: '连续多轮仍未解决客户问题'
};

export const fallbackActionLabels: Record<FallbackAction, string> = {
  REPLY: '回复兜底话术',
  HANDOFF: '转人工',
  RETRY: '自动重试',
  END: '结束会话',
  CONTINUE: '放行原回复'
};

export const fallbackActionHints: Record<FallbackAction, string> = {
  REPLY: '直接把下面的话术回复给客户',
  HANDOFF: '回复话术并转接到人工技能组',
  RETRY: '按次数自动重试，仍失败再回复话术',
  END: '回复话术后结束本次会话',
  CONTINUE: '忽略该异常，按原回复继续发送'
};

/** 哪些动作还需要额外字段，抽屉据此决定显示哪些输入 */
export const actionFields: Record<FallbackAction, { reply: boolean; retryCount: boolean; handoffQueue: boolean }> = {
  REPLY: { reply: true, retryCount: false, handoffQueue: false },
  HANDOFF: { reply: true, retryCount: false, handoffQueue: true },
  RETRY: { reply: true, retryCount: true, handoffQueue: false },
  END: { reply: true, retryCount: false, handoffQueue: false },
  CONTINUE: { reply: false, retryCount: false, handoffQueue: false }
};

/** 表格按异常发生的位置分组，和配置顺序无关 */
export const exceptionGroups: Array<{ title: string; types: ExceptionType[] }> = [
  { title: '技能与工具', types: ['SKILL_FAILED', 'SKILL_TIMEOUT', 'SKILL_EMPTY_RESULT'] },
  { title: '模型', types: ['MODEL_UNAVAILABLE', 'MODEL_OUTPUT_BLOCKED'] },
  { title: '知识', types: ['KNOWLEDGE_NO_MATCH'] },
  { title: '安全护栏', types: ['CONTENT_BLOCKED', 'PRIVACY_HANDLED', 'REWRITE_FAILED', 'DETECTOR_UNAVAILABLE'] },
  { title: '流程与人工', types: ['REFLECTION_EXHAUSTED', 'REVIEW_TIMEOUT', 'UNRESOLVED_TURNS'] }
];

export const allExceptionTypes: ExceptionType[] = exceptionGroups.flatMap(group => group.types);
