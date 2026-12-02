import { AudioLines, Beaker, Braces, Check, CheckCircle2, ChevronDown, ChevronRight, Circle, Clock3, Copy, FileClock, FileMusic, History, Image, LoaderCircle, Mic, Paperclip, RefreshCw, RotateCcw, Search, Send, Square, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { evaluateGuardrail } from '../guardrail/guardrail.evaluator';
import type { GuardrailConfig } from '../guardrail/guardrail.types';
import type { AgentConfig } from '../agent/agent.types';
import { createRuntimeScenario, getMockAsrTranscript } from './runtime.mock';
import type { RuntimeAttachment, RuntimeChannel, RuntimeRun, RuntimeScenario } from './runtime.types';

interface RuntimePreviewProps {
  guardrail: GuardrailConfig;
  responseExperience: AgentConfig['responseExperience'];
  conversationBehavior: AgentConfig['conversationBehavior'];
  proactiveService: AgentConfig['proactiveService'];
  multimodal: AgentConfig['multimodal'];
  planning: AgentConfig['planning'];
  session: AgentConfig['session'];
  modelId: string;
}

const formatBytes = (size: number) => size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`;
const PLATFORM_MAX_DEBUG_IMAGES = 4;
const CHANNEL_OPTIONS: Array<{ value: RuntimeChannel; label: string }> = [
  { value: 'webchat', label: '网页插件' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'facebook', label: 'Facebook Messenger' }
];
const channelLabel = (channel: RuntimeChannel) => CHANNEL_OPTIONS.find(item => item.value === channel)?.label ?? channel;

const getReplyMessages = (scenario: RuntimeScenario, experience: AgentConfig['responseExperience']) => experience.splitLongRepliesEnabled && scenario.messages?.length ? scenario.messages.slice(0, experience.maxReplyMessages) : [scenario.reply];

export function RuntimePreviewPanel({ guardrail, responseExperience, conversationBehavior, proactiveService, multimodal, planning, session, modelId }: RuntimePreviewProps) {
  const variableDefinitions = useMemo<VariableRow[]>(() => {
    if (!session.enabled || !session.fields.filter(field => field.name.trim()).length) return defaultVariableRows;
    const samples: Record<string, string> = { customer_name: '张女士', order_id: 'SO202609190086', current_intent: '查询订单进度', vip_level: '金卡会员' };
    return session.fields.filter(field => field.name.trim()).map((field, index) => ({ name: field.name, value: samples[field.name] ?? '', source: index % 2 ? '工具或模型写入' : '模拟客户', updated: index % 2 ? '运行中' : '会话开始', changed: index % 2 === 1, type: field.type, required: field.required, description: field.description }));
  }, [session]);
  const [mode, setMode] = useState<'debug' | 'customer'>('debug');
  const [channel, setChannel] = useState<RuntimeChannel>('webchat');
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<RuntimeAttachment[]>([]);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [runs, setRuns] = useState<RuntimeRun[]>([]);
  const [debugVariables, setDebugVariables] = useState<Record<string, string>>(() => Object.fromEntries(variableDefinitions.map(item => [item.name, item.value])));
  const [logOpen, setLogOpen] = useState(false);
  const [selectedRun, setSelectedRun] = useState<RuntimeRun | undefined>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [variablesOpen, setVariablesOpen] = useState(false);
  const [logTab, setLogTab] = useState<'detail' | 'trace' | 'variables' | 'events'>('detail');
  const imageInput = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const previewUrls = useRef(new Set<string>());
  const runsRef = useRef<RuntimeRun[]>([]);
  useEffect(() => { runsRef.current = runs; }, [runs]);
  useEffect(() => setDebugVariables(current => Object.fromEntries(variableDefinitions.map(item => [item.name, current[item.name] ?? item.value]))), [variableDefinitions]);
  useEffect(() => () => {
    timers.current.forEach(timer => window.clearTimeout(timer));
    previewUrls.current.forEach(url => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecordingSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);
  const clear = () => {
    timers.current.forEach(timer => window.clearTimeout(timer));
    timers.current = [];
    runs.flatMap(item => item.attachments).forEach(item => {
      if (item.previewUrl) { URL.revokeObjectURL(item.previewUrl); previewUrls.current.delete(item.previewUrl); }
    });
    setRuns([]);
    setSelectedRun(undefined);
  };
  const addFiles = (files: FileList | null, kind: RuntimeAttachment['kind']) => {
    if (!files?.length) return;
    const additions = Array.from(files).map(file => {
      const previewUrl = kind === 'image' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined;
      if (previewUrl) previewUrls.current.add(previewUrl);
      return { id: `attachment-${Date.now()}-${Math.random().toString(16).slice(2)}`, kind, name: file.name, size: file.size, previewUrl };
    });
    setAttachments(current => {
      if (kind === 'image') {
        const remaining = Math.max(0, PLATFORM_MAX_DEBUG_IMAGES - current.filter(item => item.kind === 'image').length);
        additions.slice(remaining).forEach(item => {
          if (item.previewUrl) { URL.revokeObjectURL(item.previewUrl); previewUrls.current.delete(item.previewUrl); }
        });
        return [...current, ...additions.slice(0, remaining)];
      }
      return [...current.filter(item => item.kind !== 'audio'), additions[0]];
    });
  };
  const startRecording = () => { setRecordingSeconds(0); setRecording(true); };
  const cancelRecording = () => { setRecording(false); setRecordingSeconds(0); };
  const finishRecording = () => {
    setRecording(false);
    setTranscribing(true);
    setRecordingSeconds(0);
    timers.current.push(window.setTimeout(() => {
      setText(getMockAsrTranscript());
      setTranscribing(false);
    }, 720));
  };
  const run = (value: string, selectedAttachments = attachments, selectedChannel = channel, variableSnapshot = debugVariables, rerunFromStep?: string) => {
    const input = value.trim();
    if (!input && !selectedAttachments.length) return;
    const displayInput = input || (selectedAttachments.some(item => item.kind === 'image') ? '请识别这张图片' : '请识别这段语音');
    const activeRun = [...runsRef.current].reverse().find(item => !item.cancelled && (!item.completed || item.visibleReplyMessages < getReplyMessages(item.scenario, responseExperience).length));
    const outputStarted = Boolean(activeRun && activeRun.visibleReplyMessages > 0);
    const shouldReplan = Boolean(activeRun && !outputStarted && conversationBehavior.mergeConsecutiveMessagesEnabled);
    const shouldQueue = Boolean(activeRun && outputStarted);
    const scenarioInput = shouldReplan && activeRun ? `${activeRun.input}\n${displayInput}` : displayInput;
    const result = evaluateGuardrail(scenarioInput, guardrail, 'INPUT');
    const baseScenario = createRuntimeScenario(scenarioInput, result, guardrail.fallbackReplies.contentBlocked, selectedAttachments, planning);
    const fullScenario = baseScenario.waitMessage ? { ...baseScenario, waitMessage: proactiveService.longTaskNoticeMessage } : baseScenario;
    const rerunIndex = rerunFromStep ? Math.max(0, fullScenario.steps.findIndex(step => step.title === rerunFromStep)) : 0;
    const scenario = rerunFromStep ? { ...fullScenario, steps: fullScenario.steps.slice(rerunIndex) } : fullScenario;
    const id = `run-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const replyMessages = getReplyMessages(scenario, responseExperience);
    const remainingCurrentMessages = activeRun ? getReplyMessages(activeRun.scenario, responseExperience).length - activeRun.visibleReplyMessages : 0;
    const startDelay = shouldQueue ? Math.max(700, remainingCurrentMessages * responseExperience.messageIntervalMs + 300) : 0;
    setRuns(current => [...current.map(item => item.id === activeRun?.id && shouldReplan ? { ...item, cancelled: true, typingVisible: false } : item), { id, channel: selectedChannel, input: displayInput, attachments: selectedAttachments, result, scenario, replannedFrom: shouldReplan ? activeRun?.input : undefined, rerunFromStep, completedSteps: 0, visibleReplyMessages: 0, waitNoticeVisible: false, typingVisible: false, completed: false, cancelled: false, queued: shouldQueue, variableSnapshot: { ...variableSnapshot } }]);
    setText('');
    setAttachments([]);
    if (shouldQueue) timers.current.push(window.setTimeout(() => setRuns(current => current.map(item => item.id === id && !item.cancelled ? { ...item, queued: false } : item)), startDelay));
    if (responseExperience.humanizedTimingEnabled) timers.current.push(window.setTimeout(() => setRuns(current => current.map(item => item.id === id && !item.cancelled ? { ...item, queued: false, typingVisible: true } : item)), startDelay + responseExperience.initialDelayMs));
    if (scenario.waitMessage && proactiveService.longTaskNoticeEnabled) {
      const mockThreshold = Math.min(1200, Math.max(520, proactiveService.longTaskThresholdSeconds * 70));
      timers.current.push(window.setTimeout(() => setRuns(current => current.map(item => item.id === id && !item.cancelled && !item.completed ? { ...item, waitNoticeVisible: true } : item)), startDelay + mockThreshold));
    }
    let elapsed = 220;
    scenario.steps.forEach((step, index) => {
      elapsed += Math.min(step.durationMs, 520);
      if (index + 1 === scenario.steps.length && responseExperience.humanizedTimingEnabled) elapsed = Math.max(elapsed, responseExperience.initialDelayMs + responseExperience.minTypingMs);
      timers.current.push(window.setTimeout(() => setRuns(current => current.map(item => item.id === id && !item.cancelled ? { ...item, queued: false, completedSteps: index + 1, completed: index + 1 === scenario.steps.length, typingVisible: index + 1 === scenario.steps.length ? false : item.typingVisible } : item)), startDelay + elapsed));
    });
    replyMessages.forEach((_, index) => timers.current.push(window.setTimeout(() => setRuns(current => current.map(item => item.id === id && !item.cancelled ? { ...item, visibleReplyMessages: index + 1, waitNoticeVisible: false, typingVisible: index + 1 < replyMessages.length } : item)), startDelay + elapsed + index * responseExperience.messageIntervalMs)));
  };

  const openRunLog = (item?: RuntimeRun) => { setSelectedRun(item); setLogTab('detail'); setHistoryOpen(false); setVariablesOpen(false); setLogOpen(true); };
  return <aside className="preview-panel runtime-preview online-preview-clone">
    <header><strong>预览与调试</strong><div className="preview-header-actions"><div className="preview-mode-switch prototype-hidden-controls" aria-label="预览视图"><button className={mode === 'debug' ? 'active' : ''} onClick={() => setMode('debug')}>调试视图</button><button className={mode === 'customer' ? 'active' : ''} onClick={() => setMode('customer')}>客户视图</button></div><button className="preview-debug-entry" onClick={() => { setHistoryOpen(true); setVariablesOpen(false); setLogOpen(false); }}><History size={15} />历史记录</button><button className="preview-debug-entry" onClick={() => { setVariablesOpen(true); setHistoryOpen(false); setLogOpen(false); }}><Braces size={15} />会话变量</button><button className="icon-button" onClick={clear} aria-label="清空调试记录"><RotateCcw size={18} /></button></div></header>
    <div className={`preview-content ${mode === 'customer' ? 'customer-preview-content' : ''}`} aria-live="polite">
      {runs.length === 0 ? <OnlinePreviewSample onOpenLog={() => openRunLog()} /> : runs.map(item => mode === 'debug' ? <DebugRun key={item.id} run={item} responseExperience={responseExperience} onOpenLog={() => openRunLog(item)} onRegenerate={() => run(item.input, item.attachments, item.channel)} /> : <CustomerRun key={item.id} run={item} responseExperience={responseExperience} />)}
    </div>
    <div className="chat-composer multimodal-composer">
      <div className="debug-context-bar"><label>渠道<select value={channel} onChange={event => setChannel(event.target.value as RuntimeChannel)}>{CHANNEL_OPTIONS.map(item => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label><label>模拟客户<select defaultValue="vip"><option value="vip">张女士 · 金卡会员</option><option value="new">新客户 · 未登录</option><option value="anonymous">匿名访客</option></select></label></div>
      {attachments.length ? <div className="composer-attachments">{attachments.map(item => <AttachmentChip key={item.id} attachment={item} onRemove={() => {
        if (item.previewUrl) { URL.revokeObjectURL(item.previewUrl); previewUrls.current.delete(item.previewUrl); }
        setAttachments(current => current.filter(file => file.id !== item.id));
      }} />)}</div> : null}
      <textarea placeholder="和机器人聊一聊吧" value={text} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); run(text); } }} />
      <div className="composer-toolbar">
        <div className="attachment-actions">
          <button className="composer-tool-button" disabled={!multimodal.imageEnabled} onClick={() => imageInput.current?.click()} aria-label="上传图片" title={multimodal.imageEnabled ? '上传图片' : '图片识别未启用'}><Image size={17} /></button>
          <button className="composer-tool-button" disabled={!multimodal.audioEnabled} onClick={startRecording} aria-label="开始录音" title={multimodal.audioEnabled ? '录制语音' : '音频识别未启用'}><Mic size={17} /></button>
          <input ref={imageInput} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={event => { addFiles(event.target.files, 'image'); event.target.value = ''; }} />
        </div>
        <button className="composer-send" onClick={() => run(text)} aria-label="发送消息" disabled={!text.trim() && !attachments.length}><Send size={16} /></button>
      </div>
      {recording || transcribing ? <div className="voice-recording-popover" role="dialog" aria-label={recording ? '语音录制' : '语音识别'}>
        {recording ? <button className="recording-close" onClick={cancelRecording} aria-label="取消录音"><X size={15} /></button> : null}
        <div className={`recording-orb ${transcribing ? 'transcribing' : ''}`}>{transcribing ? <LoaderCircle size={22} /> : <AudioLines size={22} />}</div>
        <strong>{transcribing ? '正在识别语音' : '录音中'}</strong>
        <time>{transcribing ? '识别完成后将自动填入输入框' : `${String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:${String(recordingSeconds % 60).padStart(2, '0')}`}</time>
        <div className={`recording-wave ${transcribing ? 'is-processing' : ''}`} aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index} style={{ animationDelay: `${index * 60}ms` }} />)}</div>
        {recording ? <button className="finish-recording" onClick={finishRecording}><Square size={12} fill="currentColor" />完成录音</button> : null}
      </div> : null}
    </div>
    {logOpen ? <ConversationLogDrawer modelId={modelId} rows={variableDefinitions} run={selectedRun} tab={logTab} setTab={setLogTab} onRerun={(values, step) => { if (!selectedRun) return; setDebugVariables(values); run(selectedRun.input, selectedRun.attachments, selectedRun.channel, values, step); setLogOpen(false); }} close={() => setLogOpen(false)} /> : null}
    {historyOpen ? <DebugHistoryDrawer runs={runs} openLog={openRunLog} close={() => setHistoryOpen(false)} /> : null}
    {variablesOpen ? <SessionVariablesDrawer rows={variableDefinitions} values={debugVariables} setValues={setDebugVariables} close={() => setVariablesOpen(false)} /> : null}
  </aside>;
}

function OnlinePreviewSample({ onOpenLog }: { onOpenLog: () => void }) {
  return <div className="online-preview-sample">
    <div className="chat-message user">你好</div>
    <div className="sample-agent-response">
      <div className="chat-message agent">您好呀！有什么问题都可以跟我说，我会尽力为您解决。</div>
      <div className="response-hover-actions always-visible"><button aria-label="复制回复"><Copy size={15} /></button><button aria-label="Agent 日志" onClick={onOpenLog}><FileClock size={15} /><span>智能体日志</span></button><button aria-label="重新运行"><RefreshCw size={15} /></button></div>
    </div>
  </div>;
}

interface VariableRow { name: string; value: string; source: string; updated: string; changed: boolean; type: string; required: boolean; description: string; }

const defaultVariableRows: VariableRow[] = [
  { name: 'customer_name', value: '张女士', source: '模拟客户', updated: '会话开始', changed: false, type: '字符串', required: true, description: '客户姓名' },
  { name: 'order_id', value: 'SO202609190086', source: '订单查询工具', updated: '第 3 轮', changed: true, type: '字符串', required: false, description: '当前订单号' },
  { name: 'current_intent', value: '查询订单进度', source: '模型识别', updated: '第 3 轮', changed: true, type: '字符串', required: false, description: '当前咨询意图' },
  { name: 'vip_level', value: '金卡会员', source: '客户资料', updated: '会话开始', changed: false, type: '字符串', required: false, description: '客户会员等级' }
];

const historyRows = [
  { time: '15:42:08', input: '你好', status: '成功', duration: '1.50s', tokens: '134', channel: 'webchat' as RuntimeChannel },
  { time: '15:38:26', input: '帮我查询订单 SO202609190086', status: '成功', duration: '2.31s', tokens: '286', channel: 'webchat' as RuntimeChannel },
  { time: '15:31:04', input: '我的退款为什么还没到账？', status: '失败', duration: '4.82s', tokens: '198', channel: 'whatsapp' as RuntimeChannel },
  { time: '14:56:19', input: '转人工客服', status: '成功', duration: '0.86s', tokens: '72', channel: 'facebook' as RuntimeChannel }
];

function ConversationLogDrawer({ modelId, rows, run, tab, setTab, onRerun, close }: { modelId: string; rows: VariableRow[]; run?: RuntimeRun; tab: 'detail' | 'trace' | 'variables' | 'events'; setTab: (tab: 'detail' | 'trace' | 'variables' | 'events') => void; onRerun: (values: Record<string, string>, step: string) => void; close: () => void }) {
  const [saved, setSaved] = useState(false);
  const completed = run?.completed ?? true;
  const totalDuration = run ? `${(run.scenario.steps.reduce((total, step) => total + step.durationMs, 0) / 1000).toFixed(2)}s` : '1.50s';
  const totalTokens = run ? Math.max(64, run.scenario.steps.length * 46) : 134;
  const status = run?.cancelled ? '已取消' : completed ? 'SUCCESS' : 'RUNNING';
  const output = run?.scenario.reply ?? '您好呀！有什么问题都可以跟我说，我会尽力为您解决。';
  return <div className="conversation-log-drawer" role="dialog" aria-label="对话日志">
    <header><strong>对话日志</strong><div className="log-header-actions"><button className="save-test-case" onClick={() => setSaved(true)}>{saved ? <Check size={14} /> : <Beaker size={14} />}{saved ? '已存为测试用例' : '存为测试用例'}</button><button onClick={close} aria-label="关闭对话日志"><X size={18} /></button></div></header>
    <nav><button className={tab === 'detail' ? 'active' : ''} onClick={() => setTab('detail')}>概览</button><button className={tab === 'trace' ? 'active' : ''} onClick={() => setTab('trace')}>执行追踪</button><button className={tab === 'variables' ? 'active' : ''} onClick={() => setTab('variables')}>变量</button><button className={tab === 'events' ? 'active' : ''} onClick={() => setTab('events')}>原始事件</button></nav>
    {tab === 'detail' ? <div className="conversation-log-scroll">
      <section className="run-success-summary"><div><small>状态</small><strong><i />{status}</strong></div><div><small>运行时长</small><strong>{totalDuration}</strong></div><div><small>TOKEN 总数</small><strong>{totalTokens} Tokens</strong></div></section>
      <section className="readable-log-section"><header><strong>本轮输入</strong><button><Copy size={14} />复制</button></header><dl><div><dt>用户消息</dt><dd>{run?.input ?? '你好'}</dd></div><div><dt>会话上下文</dt><dd>最近 6 轮 · 1,248 Tokens</dd></div><div><dt>渠道</dt><dd>{run ? channelLabel(run.channel) : '网页调试'}</dd></div><div><dt>会话 ID</dt><dd>{run?.id.replace('run-', 'debug-session-') ?? 'debug-session-demo-001'}</dd></div><div><dt>运行 ID</dt><dd>{run?.id ?? 'run-demo-001'}</dd></div></dl></section>
      <section className="readable-log-section"><header><strong>模型调用</strong></header><dl><div><dt>模型</dt><dd>{modelId}</dd></div><div><dt>首字耗时</dt><dd>0.42s</dd></div><div><dt>Token</dt><dd>输入 {Math.round(totalTokens * .62)} / 输出 {Math.round(totalTokens * .38)}</dd></div><div><dt>结束原因</dt><dd>{run?.cancelled ? '被补充消息取消' : completed ? '正常完成' : '执行中'}</dd></div></dl></section>
      <section className="readable-log-section"><header><strong>最终输出</strong><button><Copy size={14} />复制</button></header><p>{output}</p><footer><span><CheckCircle2 size={13} />{run?.result.decision === 'BLOCK' ? '已被输入护栏拦截' : '安全检测通过'}</span><span>{run?.scenario.steps.some(step => step.kind === 'tool') ? '已调用业务工具' : '未调用工具'}</span></footer></section>
    </div> : tab === 'trace' ? <TraceDetailView run={run} modelId={modelId} /> : tab === 'variables' ? <RunVariableInspector rows={rows} values={run?.variableSnapshot} run={run} onRerun={onRerun} /> : <RawEventsView run={run} modelId={modelId} />}
  </div>;
}

function TraceDetailView({ run, modelId }: { run?: RuntimeRun; modelId: string }) {
  const [active, setActive] = useState(2);
  const steps = run?.scenario.steps.map(step => ({ title: step.title, meta: `${step.durationMs} ms`, detail: step.detail })) ?? [
    { title: '接收用户消息', meta: '12 ms', detail: '用户输入：你好' }, { title: '组装上下文', meta: '84 ms · 6 轮对话', detail: '系统提示词、最近 6 轮对话、4 个会话变量' }, { title: '模型推理', meta: '1.32 s · 134 Tokens', detail: `模型：${modelId} · 输入 82 / 输出 52 Tokens` }, { title: '输出检查与回复', meta: '88 ms', detail: '安全检测通过 · 无敏感信息 · 正常返回' }
  ];
  return <div className="trace-clone-view"><div className="trace-caption">Trace ID：{run?.id.replace('run-', 'trace-') ?? 'trace-demo-001'} · 仅显示实际执行步骤</div>{steps.map((step, index) => <button className={`trace-step-card ${active === index ? 'active' : ''}`} key={step.title} onClick={() => setActive(index)}><span><CheckCircle2 size={15} /></span><div><strong>{step.title}</strong><small>{step.meta}</small>{active === index ? <p>{step.detail}</p> : null}</div><ChevronRight size={15} /></button>)}</div>;
}

function RunVariableInspector({ rows, values, run, onRerun }: { rows: VariableRow[]; values?: Record<string, string>; run?: RuntimeRun; onRerun: (values: Record<string, string>, step: string) => void }) {
  const [draft, setDraft] = useState(values ?? Object.fromEntries(rows.map(item => [item.name, item.value])));
  const lastStep = run?.scenario.steps[run.scenario.steps.length - 1]?.title ?? '模型推理';
  return <div className="run-variable-inspector"><div className="variable-inspector-note"><strong>变量快照</strong><span>修改只用于新的调试重跑，原运行快照保持不变。</span></div><VariableSnapshot rows={rows} compact editable values={draft} onChange={setDraft} /><footer className="variable-drawer-footer"><span>将从“{lastStep}”开始重新执行下游步骤</span><button onClick={() => onRerun(draft, lastStep)}><RefreshCw size={14} />从此处重跑</button></footer></div>;
}

function RawEventsView({ run, modelId }: { run?: RuntimeRun; modelId: string }) {
  const steps = run?.scenario.steps ?? [];
  return <div className="raw-events-view"><div className="raw-events-note">仅展示脱敏后的结构化事件；密钥、系统提示词和思维链不采集。</div><pre>{JSON.stringify({ source: 'debug', sessionId: run?.id.replace('run-', 'debug-session-') ?? 'debug-session-demo-001', traceId: run?.id.replace('run-', 'trace-') ?? 'trace-demo-001', model: modelId, events: steps.map((step, index) => ({ spanId: `span-${index + 1}`, parentSpanId: index ? `span-${index}` : undefined, type: step.kind, name: step.title, durationMs: step.durationMs, status: 'success', summary: step.detail })) }, null, 2)}</pre></div>;
}

function AsyncTaskStatus({ run }: { run: RuntimeRun }) {
  const task = run.scenario.asyncTask;
  if (!task) return null;
  const finished = run.completed && task.status === 'success';
  return <details className="async-task-status"><summary><span>{finished ? <CheckCircle2 size={15} /> : <LoaderCircle size={15} />}异步子任务</span><strong>{finished ? '已回流主智能体' : '后台执行中'}</strong><ChevronDown size={14} /></summary><div><header><span>{task.agentName}</span><code>{task.id}</code></header><strong>{task.title}</strong><p>{finished ? task.summary : '主智能体已先向客户发送等待提示，仍可继续处理其他消息。'}</p><footer>客户侧不展示子智能体过程；只有主智能体决定是否发送最终结果。</footer></div></details>;
}

function VariableSnapshot({ rows, compact = false, editable = false, values: suppliedValues, onChange }: { rows: VariableRow[]; compact?: boolean; editable?: boolean; values?: Record<string, string>; onChange?: (values: Record<string, string>) => void }) {
  const [query, setQuery] = useState('');
  const [localValues, setLocalValues] = useState(() => Object.fromEntries(rows.map(item => [item.name, item.value])));
  const values = suppliedValues ?? localValues;
  const updateValue = (name: string, value: string) => { const next = { ...values, [name]: value }; if (onChange) onChange(next); else setLocalValues(next); };
  const shown = rows.filter(item => `${item.name}${values[item.name] ?? ''}${item.source}${item.description}`.toLowerCase().includes(query.toLowerCase()));
  return <div className={`variable-snapshot ${compact ? 'compact' : ''}`}><div className="debug-search"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索变量名或值" /></div><div className="variable-snapshot-summary"><span>{editable ? '本次调试输入' : '本次运行快照'}</span><strong>{rows.length} 个变量</strong><small>{editable ? '变量定义与编排页同步；每次运行单独保存快照' : '更新于本次运行'}</small></div><div className="variable-table"><div className="variable-row head"><span>变量</span><span>当前值</span><span>来源 / 更新时间</span></div>{shown.map(item => <div className="variable-row" key={item.name}><code title={`${item.description} · ${item.type}`}>{item.name}{item.required ? <b>*</b> : null}</code>{editable ? <input className="variable-value-input" aria-label={`修改变量 ${item.name}`} value={values[item.name] ?? ''} onChange={event => updateValue(item.name, event.target.value)} /> : <strong className={item.changed ? 'changed' : ''}>{values[item.name] ?? '—'}{item.changed ? <i>本轮更新</i> : null}</strong>}<span>{item.source}<small>{item.updated}</small></span></div>)}</div></div>;
}

function DebugHistoryDrawer({ runs, openLog, close }: { runs: RuntimeRun[]; openLog: (run?: RuntimeRun) => void; close: () => void }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [channelFilter, setChannelFilter] = useState('全部渠道');
  const runtimeRows = [...runs].reverse().map((run, index) => ({ run, time: `刚刚 · ${index + 1}`, input: run.input, status: run.cancelled ? '已取消' : run.completed ? '成功' : '运行中', duration: `${(run.scenario.steps.reduce((total, step) => total + step.durationMs, 0) / 1000).toFixed(2)}s`, tokens: String(Math.max(64, run.scenario.steps.length * 46)), channel: run.channel }));
  const rows = runtimeRows.length ? runtimeRows : historyRows.map(item => ({ ...item, run: undefined }));
  const shown = rows.filter(item => item.input.includes(query) && (statusFilter === '全部状态' || item.status === statusFilter) && (channelFilter === '全部渠道' || item.channel === channelFilter));
  return <div className="conversation-log-drawer debug-history-drawer" role="dialog" aria-label="历史调试记录"><header><div><strong>历史调试记录</strong><small>当前草稿下的调试会话；不与生产监控混用</small></div><button onClick={close} aria-label="关闭历史调试记录"><X size={18} /></button></header><div className="history-toolbar"><div className="debug-search"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索用户问题或会话 ID" /></div><select aria-label="筛选运行状态" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option>全部状态</option><option>成功</option><option>失败</option><option>运行中</option><option>已取消</option></select><select aria-label="筛选渠道" value={channelFilter} onChange={event => setChannelFilter(event.target.value)}><option>全部渠道</option>{CHANNEL_OPTIONS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div><div className="history-list"><strong className="history-date">今天 · {shown.length} 条运行</strong>{shown.map(item => <button key={`${item.time}-${item.input}`} onClick={() => openLog(item.run)}><span className={`history-status ${item.status === '失败' ? 'failed' : ''}`}><CheckCircle2 size={15} /></span><div><strong>{item.input}</strong><small><Clock3 size={12} />{item.time} · {channelLabel(item.channel)} · {item.duration} · {item.tokens} Tokens</small></div><em className={item.status === '失败' ? 'failed' : ''}>{item.status}</em><ChevronRight size={16} /></button>)}</div></div>;
}

function SessionVariablesDrawer({ rows, values, setValues, close }: { rows: VariableRow[]; values: Record<string, string>; setValues: (values: Record<string, string>) => void; close: () => void }) {
  const [rerun, setRerun] = useState(false);
  return <div className="conversation-log-drawer session-variables-drawer" role="dialog" aria-label="调试变量"><header><div><strong>调试变量</strong><small>变量定义来自编排页；发送前可覆盖本次调试值</small></div><button onClick={close} aria-label="关闭调试变量"><X size={18} /></button></header><div className="variable-turn-switch"><button className="active">本次运行</button><button disabled>本轮开始</button><button disabled>仅看变化</button></div><VariableSnapshot rows={rows} editable values={values} onChange={setValues} /><footer className="variable-drawer-footer"><span>仅用于调试，不影响线上会话或真实渠道</span><button onClick={() => setRerun(true)}><RefreshCw size={14} />{rerun ? '变量已应用' : '应用变量'}</button></footer></div>;
}

function AttachmentChip({ attachment, onRemove }: { attachment: RuntimeAttachment; onRemove: () => void }) {
  return <div className={`attachment-chip ${attachment.kind}`}>
    <span className="attachment-thumbnail">{attachment.previewUrl ? <img src={attachment.previewUrl} alt="" /> : attachment.kind === 'image' ? <Image size={18} /> : <FileMusic size={18} />}</span>
    <span className="attachment-copy"><strong>{attachment.name}</strong><small>{attachment.kind === 'image' ? '图片' : '音频'} · {formatBytes(attachment.size)}</small></span>
    <button onClick={onRemove} aria-label={`删除附件 ${attachment.name}`}><Trash2 size={13} /></button>
  </div>;
}

function MessageAttachments({ attachments }: { attachments: RuntimeAttachment[] }) {
  if (!attachments.length) return null;
  return <div className="message-attachments">{attachments.map(item => <div key={item.id} className={`message-attachment ${item.kind}`}>{item.previewUrl ? <img src={item.previewUrl} alt={item.name} /> : item.kind === 'image' ? <Image size={20} /> : <><FileMusic size={20} /><span>{item.name}</span></>}</div>)}</div>;
}

function DebugRun({ run, responseExperience, onOpenLog, onRegenerate }: { run: RuntimeRun; responseExperience: AgentConfig['responseExperience']; onOpenLog: () => void; onRegenerate: () => void }) {
  const [copied, setCopied] = useState(false);
  const currentStep = run.scenario.steps[Math.min(run.completedSteps, run.scenario.steps.length - 1)];
  const totalDurationMs = run.scenario.steps.reduce((total, step) => total + step.durationMs, 0);
  const replyMessages = getReplyMessages(run.scenario, responseExperience);
  const copyReply = async () => { await navigator.clipboard?.writeText(run.scenario.reply); setCopied(true); window.setTimeout(() => setCopied(false), 1200); };
  return <div className="preview-run debug-run"><div className="user-message-group"><div className="runtime-channel">{channelLabel(run.channel)}</div><MessageAttachments attachments={run.attachments} /><div className="chat-message user">{run.input}</div></div>{run.queued ? <div className="compact-runtime-status queued" role="status"><FileClock size={15} /><strong>已进入下一轮队列</strong></div> : run.cancelled ? <div className="compact-runtime-status cancelled" role="status"><RefreshCw size={15} /><strong>收到补充消息，已停止并重新规划</strong></div> : <>{run.scenario.plan ? <ExecutionPlanStatus run={run} currentTitle={run.completed ? `已处理 ${(totalDurationMs / 1000).toFixed(1)}s` : currentStep.title} /> : <div className={`compact-runtime-status ${run.completed ? 'completed' : 'running'}`} role="status">{run.completed ? <CheckCircle2 size={15} /> : <LoaderCircle size={15} />}<strong>{run.completed ? `已处理 ${(totalDurationMs / 1000).toFixed(1)}s` : currentStep.title}</strong>{!run.completed ? <span className="status-pulse" /> : null}</div>}{run.rerunFromStep ? <div className="replan-context">已使用修改后的变量，从“{run.rerunFromStep}”重跑</div> : null}{run.scenario.asyncTask ? <AsyncTaskStatus run={run} /> : null}{run.replannedFrom ? <div className="replan-context">已合并上一条消息：{run.replannedFrom}</div> : null}{run.completed && replyMessages.length > 1 ? <div className="message-plan-summary"><strong>回复规划</strong><span>已生成 {replyMessages.length} 条消息</span></div> : null}{run.completed && run.scenario.recognition ? <details className="recognition-result"><summary><span><Paperclip size={14} />{run.scenario.recognition.title}</span><small>查看识别结果</small></summary><div><strong>{run.scenario.recognition.summary}</strong><label>{run.scenario.recognition.detailLabel}</label><pre>{run.scenario.recognition.detail}</pre><footer>{run.scenario.recognition.meta.map(item => <span key={item}>{item}</span>)}</footer></div></details> : null}{run.completed ? <div className="agent-response-wrap"><div className="debug-message-stack">{replyMessages.map((message, index) => <div className="chat-message agent" key={index}>{message}</div>)}</div><div className="response-hover-actions"><button onClick={copyReply} aria-label="复制回复" title="复制回复">{copied ? <Check size={14} /> : <Copy size={14} />}</button><button onClick={onOpenLog} aria-label="Agent 日志" title="Agent 日志"><FileClock size={14} /><span>Agent 日志</span></button><button onClick={onRegenerate} aria-label="重新运行" title="重新运行"><RefreshCw size={14} /></button></div></div> : null}</>}</div>;
}

function ExecutionPlanStatus({ run, currentTitle }: { run: RuntimeRun; currentTitle: string }) {
  const plan = run.scenario.plan!;
  const runtimeIndex = new Map(run.scenario.steps.map((item, index) => [item.id, index]));
  const statusFor = (runtimeStepId: string) => {
    if (run.completed) return 'completed';
    const index = runtimeIndex.get(runtimeStepId) ?? Number.MAX_SAFE_INTEGER;
    if (run.completedSteps > index) return 'completed';
    if (run.completedSteps === index) return 'running';
    return 'pending';
  };
  return <details className="execution-plan"><summary aria-label="查看执行计划"><div className={`compact-runtime-status ${run.completed ? 'completed' : 'running'}`} role="status">{run.completed ? <CheckCircle2 size={15} /> : <LoaderCircle size={15} />}<strong>{currentTitle}</strong><span className="plan-count">{plan.steps.length} 项计划</span><ChevronDown className="plan-chevron" size={14} /></div></summary><div className="execution-plan-body"><header><strong>{plan.goal}</strong></header>{plan.steps.map((item, index) => { const status = statusFor(item.runtimeStepId); return <div className={`execution-plan-step ${status}`} key={item.id}>{status === 'completed' ? <CheckCircle2 size={15} /> : status === 'running' ? <LoaderCircle size={15} /> : <Circle size={15} />}<span>{index + 1}</span><div><strong>{item.title}</strong><em>{item.capability}</em></div></div>; })}</div></details>;
}

function CustomerRun({ run, responseExperience }: { run: RuntimeRun; responseExperience: AgentConfig['responseExperience'] }) {
  const streamedLength = Math.max(1, Math.floor(run.scenario.reply.length * run.completedSteps / run.scenario.steps.length));
  const replyMessages = getReplyMessages(run.scenario, responseExperience);
  return <div className="preview-run customer-run"><div className="user-message-group"><MessageAttachments attachments={run.attachments} /><div className="chat-message user">{run.input}</div></div>{run.cancelled || run.queued ? null : <>{run.waitNoticeVisible && run.scenario.waitMessage ? <div className="chat-message agent wait-message">{run.scenario.waitMessage}</div> : null}{run.completed ? <>{replyMessages.slice(0, run.visibleReplyMessages).map((message, index) => <div className="chat-message agent" key={index}>{message}</div>)}{run.visibleReplyMessages < replyMessages.length && responseExperience.humanizedTimingEnabled ? <div className={`typing-indicator ${responseExperience.typingStyle}`} aria-label="对方正在输入"><i /><i /><i /><span>正在输入</span></div> : null}</> : responseExperience.humanizedTimingEnabled || responseExperience.splitLongRepliesEnabled ? run.typingVisible ? <div className={`typing-indicator ${responseExperience.typingStyle}`} aria-label="对方正在输入"><i /><i /><i /><span>正在输入</span></div> : null : <div className="chat-message agent streaming-message">{run.scenario.reply.slice(0, streamedLength)}<b /></div>}</>}</div>;
}
