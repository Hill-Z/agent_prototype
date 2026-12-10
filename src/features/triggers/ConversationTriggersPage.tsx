import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ChevronDown, Pencil, Plus, Search, Trash2, X, Zap } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Switch } from '../../components/Switch';
import type { SessionField, VariableDefinition } from '../agent/agent.types';
import {
  createCondition, createRule, emptyOperators, endModeLabel, legacyVariables, loadRules, operatorsFor,
  storageKey, systemVariables, targets, triggerEvents, validateRule,
  type Condition, type EndMode, type TriggerRule, type TriggerVariable,
} from './triggerRules';
import './conversation-triggers.css';

const endOptions: { value: EndMode; label: string }[] = [
  { value: 'manual', label: '主动关闭' },
  { value: 'timeout', label: '超时未回复' },
];

const runs = [
  { id: 'R-1032', time: '12-10 14:28:19', rule: '会话结束后跟进', event: '会话结束', conversation: 'conv_943582', result: '成功', detail: '工单跟进智能体创建了工单 #6382。' },
  { id: 'R-1031', time: '12-10 14:16:03', rule: '进线状态预读取', event: '会话开始', conversation: 'conv_943571', result: '成功', detail: 'Workflow 返回查询结果，已加入首轮上下文。' },
  { id: 'R-1029', time: '12-10 13:12:08', rule: '进线状态预读取', event: '会话开始', conversation: 'conv_943475', result: '失败', detail: '目标智能体超时，当前会话继续接待。' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ct-section">
      <h2>{title}</h2>
      <div className="ct-section-body">{children}</div>
    </section>
  );
}

function ConditionRow({ item, index, variables, onChange, onRemove }: {
  item: Condition;
  index: number;
  variables: TriggerVariable[];
  onChange: (patch: Partial<Condition>) => void;
  onRemove: () => void;
}) {
  const variable = variables.find(option => option.key === item.field);
  const type = variable?.type ?? 'text';
  return (
    <div className="ct-condition">
      <select aria-label={`条件 ${index + 1} 变量`} value={item.field}
        onChange={event => onChange({ field: event.target.value, operator: '等于', value: '' })}>
        <option value="">选择变量</option>
        {item.field && !variable && <option value={item.field} disabled>{item.field}（已不可用）</option>}
        {variables.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
      </select>
      <select aria-label={`条件 ${index + 1} 运算符`} value={item.operator} disabled={!variable}
        onChange={event => onChange({ operator: event.target.value, value: '' })}>
        {!operatorsFor(type).includes(item.operator) && <option value={item.operator} disabled>{item.operator}</option>}
        {operatorsFor(type).map(operator => <option key={operator}>{operator}</option>)}
      </select>
      {emptyOperators.includes(item.operator) ? <span className="ct-no-value">—</span> : type === 'boolean' ? (
        <select aria-label={`条件 ${index + 1} 值`} value={item.value} onChange={event => onChange({ value: event.target.value })}>
          <option value="">选择值</option><option>是</option><option>否</option>
        </select>
      ) : (
        <input aria-label={`条件 ${index + 1} 值`} type={type === 'number' ? 'number' : 'text'} step="any"
          disabled={!variable} value={item.value} placeholder={item.operator === '正则匹配' ? '例如 ^VIP' : '输入比较值'}
          onChange={event => onChange({ value: event.target.value })} />
      )}
      <button type="button" className="ct-icon" aria-label={`删除条件 ${index + 1}`} onClick={onRemove}>
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export function ConversationTriggersPage({ sessionFields, externalFields }: {
  sessionFields: SessionField[];
  externalFields: VariableDefinition[];
}) {
  const [rules, setRules] = useState(loadRules);
  const [tab, setTab] = useState<'rules' | 'runs'>('rules');
  const [draft, setDraft] = useState<TriggerRule | null>(null);
  const [query, setQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [run, setRun] = useState<typeof runs[number] | null>(null);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(rules)); }, [rules]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const variables = [...new Map([
    ...systemVariables,
    ...legacyVariables.filter(variable => rules.some(rule => rule.conditions.some(condition => condition.field === variable.key))),
    ...sessionFields.filter(field => field.name.trim()).map<TriggerVariable>(field => ({
      key: `session.${field.name}`, label: field.description || field.name,
      type: field.type === '数字' ? 'number' : field.type === '布尔' ? 'boolean' : 'text',
    })),
    ...externalFields.filter(field => field.key.trim()).map<TriggerVariable>(field => ({
      key: `external.${field.key}`, label: field.name || field.key,
      type: field.type === '数字' ? 'number' : 'text',
    })),
  ].map(variable => [variable.key, variable])).values()];
  const target = targets.find(option => option.id === draft?.agentId);
  const canWriteContext = draft?.event === '会话开始' && target?.readOnly === true;
  let contextHint = '会话开始时可将结果用于首轮回复。';
  if (draft?.event === '会话开始') {
    if (!target) contextHint = '请选择支持上下文回写的智能体。';
    else if (!target.readOnly) contextHint = '当前智能体仅支持后台执行。';
    else contextHint = '首轮回复等待执行结果，超时后继续接待。';
  }
  const existing = draft && rules.some(rule => rule.id === draft.id);
  const visible = rules.filter(rule => (!eventFilter || rule.event === eventFilter) &&
    `${rule.name} ${rule.description}`.toLowerCase().includes(query.trim().toLowerCase()));

  function edit(rule = createRule()) {
    setDraft(rule);
    setError('');
    page.current?.scrollTo(0, 0);
  }

  function patch(changes: Partial<TriggerRule>) {
    setDraft(current => current && { ...current, ...changes });
    setError('');
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const problem = validateRule(draft, variables);
    if (problem) { setError(problem); return; }
    const saved = { ...draft, name: draft.name.trim(), description: draft.description.trim() };
    setRules(current => existing ? current.map(rule => rule.id === saved.id ? saved : rule) : [saved, ...current]);
    setDraft(null);
    setQuery('');
    setEventFilter('');
    setNotice('触发器已保存');
  }

  function toggle(rule: TriggerRule, enabled: boolean) {
    if (enabled) {
      const problem = validateRule(rule, variables);
      if (problem) { edit(rule); setError(problem); return; }
    }
    setRules(current => current.map(item => item.id === rule.id ? { ...item, enabled } : item));
  }

  return (
    <div className="ct-page" ref={page}>
      {notice && <div className="ct-toast" role="status">{notice}</div>}
      {draft ? (
        <form className="ct-editor" onSubmit={save} noValidate>
          <button className="ct-back" type="button" onClick={() => setDraft(null)}><ArrowLeft size={15} />会话触发器</button>
          <h1>{existing ? '编辑触发器' : '新建触发器'}</h1>
          <div className="ct-panel">
            <Section title="基本信息">
              <div className="ct-fields">
                <label>名称 <em>*</em><input value={draft.name} maxLength={60} required
                  placeholder="例如：会话结束后跟进" onChange={event => patch({ name: event.target.value })} /></label>
                <label>描述<input value={draft.description} maxLength={180}
                  placeholder="说明这条规则的用途" onChange={event => patch({ description: event.target.value })} /></label>
              </div>
            </Section>
            <Section title="触发规则">
              <fieldset className="ct-event-picker">
                <legend>触发事件</legend>
                <div className="ct-event-options">
                  {triggerEvents.map(event => (
                    <label className="ct-event-option" key={event}>
                      <input type="radio" name="trigger-event" checked={draft.event === event}
                        onChange={() => patch({ event, writeContext: event === '会话开始' && draft.writeContext })} />
                      <span>{event}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {draft.event === '会话结束' && (
                <div className="ct-end-settings" role="group" aria-label="结束方式">
                  <strong>结束方式</strong>
                  {endOptions.map(({ value, label }) => (
                    <label className="ct-end-option" key={value}>
                      <input type="checkbox" checked={draft.endModes.includes(value)} onChange={event => patch({
                        endModes: event.target.checked ? [...draft.endModes, value] : draft.endModes.filter(mode => mode !== value),
                      })} />
                      {label}
                    </label>
                  ))}
                  {draft.endModes.includes('timeout') && <div className="ct-timeout">
                    <input type="number" aria-label="未回复时长（分钟）" min={1} max={1440} value={draft.idleMinutes || ''}
                      onChange={event => patch({ idleMinutes: Number(event.target.value) })} />
                    <span>分钟</span>
                  </div>}
                </div>
              )}
              <div className="ct-conditions">
                <div className="ct-condition-heading">
                  <strong>执行条件</strong>
                  {draft.conditions.length > 0 ? <select aria-label="条件关系" value={draft.match}
                    onChange={event => patch({ match: event.target.value as TriggerRule['match'] })}>
                    <option>全部满足</option><option>任一满足</option>
                  </select> : <span>所有会话</span>}
                </div>
                {draft.conditions.map((item, index) => (
                  <ConditionRow key={item.id} item={item} index={index} variables={variables}
                    onChange={changes => patch({ conditions: draft.conditions.map(condition => condition.id === item.id ? { ...condition, ...changes } : condition) })}
                    onRemove={() => patch({ conditions: draft.conditions.filter(condition => condition.id !== item.id) })} />
                ))}
                <button type="button" className="ct-text-button" onClick={() => patch({ conditions: [...draft.conditions, createCondition()] })}>
                  <Plus size={15} />添加条件
                </button>
              </div>
            </Section>
            <Section title="执行动作">
              <label className="ct-target-field">执行智能体 <em>*</em><select value={draft.agentId} required
                onChange={event => {
                  const agentId = event.target.value;
                  patch({ agentId, writeContext: draft.writeContext && Boolean(targets.find(option => option.id === agentId)?.readOnly) });
                }}>
                <option value="">选择智能体</option>
                {targets.map(option => <option key={option.id} value={option.id}>{option.name} · {option.kind}</option>)}
              </select></label>
              <div className="ct-context-row">
                <div>
                  <strong>将返回值添加到上下文</strong>
                  <p>{contextHint}</p>
                </div>
                <Switch label="将返回值添加到上下文" checked={canWriteContext && draft.writeContext}
                  disabled={!canWriteContext} onChange={writeContext => patch({ writeContext })} />
              </div>
            </Section>
            <footer className="ct-editor-footer">
              {existing && <button className="ct-text-button ct-danger" type="button" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} />删除
              </button>}
              {error && <span role="alert" className="ct-error">{error}</span>}
              <div className="ct-footer-actions">
                <button className="ct-button" type="button" onClick={() => setDraft(null)}>取消</button>
                <button className="ct-button ct-primary" type="submit">保存</button>
              </div>
            </footer>
          </div>
        </form>
      ) : (
        <div className="ct-workspace">
          <header className="ct-heading">
            <div className="ct-heading-title"><span className="ct-heading-icon"><Zap size={19} /></span><h1>会话触发器</h1></div>
            {tab === 'rules' && <button className="ct-button ct-primary" onClick={() => edit()}><Plus size={16} />新建触发器</button>}
          </header>
          <div className="ct-panel">
            <nav className="ct-tabs" aria-label="触发器管理">
              <button className={tab === 'rules' ? 'active' : ''} aria-current={tab === 'rules' ? 'page' : undefined} onClick={() => setTab('rules')}>触发器</button>
              <button className={tab === 'runs' ? 'active' : ''} aria-current={tab === 'runs' ? 'page' : undefined} onClick={() => setTab('runs')}>执行记录</button>
            </nav>
            {tab === 'rules' ? <>
              <div className="ct-toolbar">
                <label className="ct-search"><Search size={15} />
                  <input aria-label="搜索触发器" placeholder="搜索名称或描述" value={query} onChange={event => setQuery(event.target.value)} />
                  {query && <button className="ct-icon" aria-label="清空搜索" onClick={() => setQuery('')}><X size={14} /></button>}
                </label>
                <div className="ct-filter"><select aria-label="筛选事件" value={eventFilter} onChange={event => setEventFilter(event.target.value)}>
                  <option value="">全部事件</option>{triggerEvents.map(event => <option key={event}>{event}</option>)}
                </select><ChevronDown size={14} /></div>
                <span className="ct-count">{visible.length} 条</span>
              </div>
              <div className="ct-table-wrap"><table className="ct-table">
                <thead><tr><th>名称</th><th>触发事件</th><th>执行智能体</th><th>状态</th><th>操作</th></tr></thead>
                <tbody>{visible.map(rule => {
                  const agent = targets.find(option => option.id === rule.agentId);
                  return <tr key={rule.id}>
                    <td><strong className="ct-rule-name">{rule.name}</strong><small>{rule.description}</small></td>
                    <td><span className="ct-event-label">{rule.event}</span>
                      {rule.event === '会话结束' && <small>{endModeLabel(rule)}</small>}
                    </td>
                    <td>{agent?.name || '待选择'}{agent && <small>{agent.kind}</small>}</td>
                    <td><Switch label={`${rule.name}启用`} checked={rule.enabled} onChange={enabled => toggle(rule, enabled)} /></td>
                    <td><button className="ct-button ct-edit" onClick={() => edit(rule)} aria-label={`编辑 ${rule.name}`}><Pencil size={13} />编辑</button></td>
                  </tr>;
                })}</tbody>
              </table></div>
              {!visible.length && <p className="ct-empty">{rules.length ? '没有符合条件的触发器' : '暂无触发器'}</p>}
            </> : (
              <div className="ct-table-wrap"><table className="ct-table">
                <thead><tr><th>执行时间</th><th>触发器</th><th>会话 ID</th><th>结果</th><th>操作</th></tr></thead>
                <tbody>{runs.map(item => <tr key={item.id}>
                  <td>{item.time}</td><td>{item.rule}</td><td>{item.conversation}</td>
                  <td><span className={`ct-result ${item.result === '成功' ? 'success' : 'failure'}`}>{item.result}</span></td>
                  <td><button className="ct-text-button" onClick={() => setRun(item)}>详情</button></td>
                </tr>)}</tbody>
              </table></div>
            )}
          </div>
        </div>
      )}
      {confirmDelete && draft && (
        <Modal title="删除触发器" onClose={() => setConfirmDelete(false)} footer={<>
          <button className="ct-button" onClick={() => setConfirmDelete(false)}>取消</button>
          <button className="ct-button ct-destructive" onClick={() => {
            setRules(current => current.filter(rule => rule.id !== draft.id));
            setConfirmDelete(false);
            setDraft(null);
            setNotice('触发器已删除');
          }}>确认删除</button>
        </>}>
          <p>确定删除「{draft.name}」？历史执行记录仍可查看。</p>
        </Modal>
      )}
      {run && <Modal title="执行详情" onClose={() => setRun(null)}>
        <dl className="ct-run-detail">
          <dt>触发器</dt><dd>{run.rule}</dd><dt>触发事件</dt><dd>{run.event}</dd>
          <dt>会话 ID</dt><dd>{run.conversation}</dd><dt>结果</dt><dd>{run.result}</dd>
          <dt>说明</dt><dd>{run.detail}</dd>
        </dl>
      </Modal>}
    </div>
  );
}
