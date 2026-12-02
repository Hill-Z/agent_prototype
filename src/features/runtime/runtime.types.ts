import type { EvaluationResult } from '../guardrail/guardrail.types';

export type RuntimeStepKind = 'analysis' | 'guardrail' | 'skill' | 'knowledge' | 'tool' | 'generation' | 'vision' | 'asr';

export type RuntimeAttachmentKind = 'image' | 'audio';
/** 首批调试渠道必须与渠道工作台和渠道字典保持一致。 */
export type RuntimeChannel = 'webchat' | 'whatsapp' | 'facebook';
export type RuntimeStepStatus = 'pending' | 'running' | 'success' | 'degraded' | 'failed' | 'skipped' | 'waiting_user' | 'waiting_human' | 'timeout';
export type RuntimeRunStatus = 'queued' | 'running' | 'success' | 'partial_success' | 'failed' | 'cancelled' | 'timeout';

export interface RuntimeAttachment {
  id: string;
  kind: RuntimeAttachmentKind;
  name: string;
  size: number;
  previewUrl?: string;
}

export interface RecognitionResult {
  title: string;
  summary: string;
  detailLabel: string;
  detail: string;
  meta: string[];
}

export interface RuntimeStep {
  id: string;
  kind: RuntimeStepKind;
  title: string;
  detail: string;
  durationMs: number;
  status?: RuntimeStepStatus;
  errorCode?: string;
  errorMessage?: string;
}

export interface RuntimePlanStep {
  id: string;
  title: string;
  capability: string;
  runtimeStepId: string;
}

export interface RuntimePlan {
  goal: string;
  steps: RuntimePlanStep[];
}

export interface RuntimeAsyncTask {
  id: string;
  agentName: string;
  title: string;
  status: 'running' | 'success' | 'error' | 'cancelled';
  summary: string;
}

export interface RuntimeScenario {
  id: string;
  reply: string;
  messages?: string[];
  waitMessage?: string;
  steps: RuntimeStep[];
  plan?: RuntimePlan;
  recognition?: RecognitionResult;
  asyncTask?: RuntimeAsyncTask;
}

export interface RuntimeRun {
  id: string;
  channel: RuntimeChannel;
  input: string;
  attachments: RuntimeAttachment[];
  result: EvaluationResult;
  scenario: RuntimeScenario;
  replannedFrom?: string;
  completedSteps: number;
  visibleReplyMessages: number;
  waitNoticeVisible: boolean;
  typingVisible: boolean;
  completed: boolean;
  cancelled: boolean;
  status?: RuntimeRunStatus;
  queued?: boolean;
  /** 从已完成运行的某一步开始重放时，保留断点名称以便追溯。 */
  rerunFromStep?: string;
  /** 调试专用快照：随本次 Run 保存，绝不写入客户生产会话。 */
  variableSnapshot: Record<string, string>;
}
