import { useState } from 'react';
import { LifeBuoy, Plus, Trash2 } from 'lucide-react';
import { ConfigSection } from '../../components/ConfigSection';
import { Switch } from '../../components/Switch';
import { createId, type AgentConfig, type ExceptionFallbackRule } from '../agent/agent.types';
import { ExceptionFallbackDrawer } from './ExceptionFallbackDrawer';
import { allExceptionTypes, exceptionGroups, exceptionTypeHints, exceptionTypeLabels, fallbackActionLabels } from './exceptionFallback.catalog';
import './exception-fallback.css';

/** 一轮对话可能同时命中多个异常，按这个顺序取第一条启用规则 */
const priorityOrder = '安全护栏 → 模型 → 技能与工具 → 知识 → 流程与人工';

export function ExceptionFallbackSection({ config, update }: {
  config: AgentConfig;
  update: <K extends keyof AgentConfig>(key: K, value: AgentConfig[K]) => void;
}) {
  const fallback = config.exceptionFallback;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ExceptionFallbackRule | null>(null);

  const setRules = (rules: ExceptionFallbackRule[]) => update('exceptionFallback', { ...fallback, rules });
  const setRule = (id: string, patch: Partial<ExceptionFallbackRule>) =>
    setRules(fallback.rules.map(rule => (rule.id === id ? { ...rule, ...patch } : rule)));

  const edit = (rule: ExceptionFallbackRule) => {
    setDraft(rule);
    setOpen(true);
  };

  const add = () => {
    const free = allExceptionTypes.find(type => !fallback.rules.some(rule => rule.type === type));
    if (!free) return;
    setDraft({ id: createId('fallback'), type: free, enabled: true, action: 'HANDOFF', reply: '', retryCount: 0, handoffQueue: '', alert: false });
    setOpen(true);
  };

  const save = (rule: ExceptionFallbackRule) => {
    setRules(fallback.rules.some(item => item.id === rule.id)
      ? fallback.rules.map(item => (item.id === rule.id ? rule : item))
      : [...fallback.rules, rule]);
    setOpen(false);
  };

  const handoffCount = fallback.rules.filter(rule => rule.enabled && rule.action === 'HANDOFF').length;
  const alertCount = fallback.rules.filter(rule => rule.enabled && rule.alert).length;
  const missing = allExceptionTypes.filter(type => !fallback.rules.some(rule => rule.type === type));

  return <ConfigSection
    title="异常兜底"
    icon={LifeBuoy}
    actions={<>
      <span className="exfb-summary">{fallback.rules.length} 条规则 · {handoffCount} 条转人工 · {alertCount} 条告警</span>
      <button className="secondary-button" onClick={add} disabled={!missing.length}><Plus size={14} />添加兜底</button>
    </>}
  >
    <div className="conversation-policy-row">
      <div><strong>启用异常兜底</strong><small>智能体走不到正常答复时，按异常类型执行兜底动作；关闭后所有异常都回到平台默认处理</small></div>
      <Switch checked={fallback.enabled} onChange={enabled => update('exceptionFallback', { ...fallback, enabled })} label="启用异常兜底" />
    </div>

    <p className="exfb-note">
      一轮对话可能同时命中多个异常，按 <b>{priorityOrder}</b> 的顺序取第一条已启用的规则；同一异常类型只能配一条兜底。
      {missing.length
        ? <> 未配置的异常类型：{missing.map(type => exceptionTypeLabels[type]).join('、')}。</>
        : ' 13 类异常都已配置。'}
    </p>

    <div className={`exfb-table${fallback.enabled ? '' : ' is-disabled'}`}>
      <div className="exfb-head">
        <span>异常类型</span><span>命中动作</span><span>兜底话术</span><span>告警</span><span>状态</span><span>操作</span>
      </div>
      {exceptionGroups.map(group => {
        const rows = group.types
          .map(type => fallback.rules.find(rule => rule.type === type))
          .filter((rule): rule is ExceptionFallbackRule => Boolean(rule));
        if (!rows.length) return null;
        return <div className="exfb-group" key={group.title}>
          <p className="exfb-group-title">{group.title}</p>
          {rows.map(rule => <div className={`exfb-row${rule.enabled ? '' : ' is-off'}`} key={rule.id}>
            <span className="exfb-type">
              <strong>{exceptionTypeLabels[rule.type]}</strong>
              <small>{exceptionTypeHints[rule.type]}</small>
            </span>
            <span className={`action-tag exfb-action-${rule.action.toLowerCase()}`}>{fallbackActionLabels[rule.action]}</span>
            <span className="exfb-reply" title={rule.reply}>
              {rule.action === 'CONTINUE' ? <em className="exfb-muted">放行原回复，不需要话术</em>
                : rule.reply ? rule.reply
                  : <em className="exfb-muted">未填写，按平台默认话术回复</em>}
              {rule.action === 'RETRY' && <small>重试 {rule.retryCount} 次后回复</small>}
              {rule.action === 'HANDOFF' && <small>{rule.handoffQueue ? `转接至 ${rule.handoffQueue}` : '转接至默认技能组'}</small>}
            </span>
            <span>{rule.alert ? <i className="exfb-alert">告警</i> : <i className="exfb-muted">—</i>}</span>
            <span><Switch checked={rule.enabled} onChange={enabled => setRule(rule.id, { enabled })} label={`启用${exceptionTypeLabels[rule.type]}兜底`} /></span>
            <span className="exfb-actions">
              <button className="link-button" onClick={() => edit(rule)}>配置</button>
              <button className="icon-button compact" aria-label={`删除${exceptionTypeLabels[rule.type]}兜底`} onClick={() => setRules(fallback.rules.filter(item => item.id !== rule.id))}><Trash2 size={14} /></button>
            </span>
          </div>)}
        </div>;
      })}
    </div>

    <ExceptionFallbackDrawer
      open={open}
      rule={draft}
      takenTypes={fallback.rules.filter(rule => rule.id !== draft?.id).map(rule => rule.type)}
      onClose={() => setOpen(false)}
      onSave={save}
    />
  </ConfigSection>;
}
