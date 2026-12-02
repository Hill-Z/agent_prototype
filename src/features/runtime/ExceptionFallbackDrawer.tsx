import { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { Switch } from '../../components/Switch';
import type { ExceptionFallbackRule, ExceptionType, FallbackAction } from '../agent/agent.types';
import {
  actionFields,
  allExceptionTypes,
  exceptionTypeHints,
  exceptionTypeLabels,
  fallbackActionHints,
  fallbackActionLabels
} from './exceptionFallback.catalog';

interface ExceptionFallbackDrawerProps {
  open: boolean;
  rule: ExceptionFallbackRule | null;
  /** 已被其它规则占用的异常类型，避免同一异常配出两条互相冲突的兜底 */
  takenTypes: ExceptionType[];
  onClose: () => void;
  onSave: (rule: ExceptionFallbackRule) => void;
}

export function ExceptionFallbackDrawer({ open, rule, takenTypes, onClose, onSave }: ExceptionFallbackDrawerProps) {
  const [draft, setDraft] = useState<ExceptionFallbackRule | null>(rule);
  useEffect(() => setDraft(rule ? structuredClone(rule) : null), [open, rule]);
  if (!open || !draft) return null;

  const set = (patch: Partial<ExceptionFallbackRule>) => setDraft(current => (current ? { ...current, ...patch } : current));
  const fields = actionFields[draft.action];
  const availableTypes = allExceptionTypes.filter(type => type === draft.type || !takenTypes.includes(type));

  return <div className="layer-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="exception-fallback-title">
      <header className="drawer-header">
        <h2 id="exception-fallback-title">异常兜底规则</h2>
        <button className="icon-button" onClick={onClose} aria-label="关闭异常兜底规则"><X size={18} /></button>
      </header>
      <div className="drawer-body exception-fallback-form">
        <label>异常类型
          <select value={draft.type} onChange={event => set({ type: event.target.value as ExceptionType })}>
            {availableTypes.map(type => <option key={type} value={type}>{exceptionTypeLabels[type]}</option>)}
          </select>
          <small>{exceptionTypeHints[draft.type]}</small>
        </label>

        <label>命中动作
          <select value={draft.action} onChange={event => set({ action: event.target.value as FallbackAction })}>
            {(Object.keys(fallbackActionLabels) as FallbackAction[]).map(action =>
              <option key={action} value={action}>{fallbackActionLabels[action]}</option>
            )}
          </select>
          <small>{fallbackActionHints[draft.action]}</small>
        </label>

        {fields.reply ? <label>兜底话术
          <textarea
            value={draft.reply}
            maxLength={200}
            placeholder="客户在这一步会看到的话"
            onChange={event => set({ reply: event.target.value })}
          />
          <small>{draft.action === 'RETRY' ? '重试次数用尽后回复这句话术' : '留空时按平台默认话术回复'}</small>
        </label> : null}

        {fields.retryCount ? <label>自动重试次数
          <input
            type="number"
            min={0}
            max={3}
            value={draft.retryCount}
            onChange={event => set({ retryCount: Number(event.target.value) })}
          />
          <small>范围 0-3，与模型池的「同模型重试次数」叠加生效</small>
        </label> : null}

        {fields.handoffQueue ? <label>转人工技能组
          <input
            value={draft.handoffQueue}
            placeholder="如：ETC 客服一线"
            onChange={event => set({ handoffQueue: event.target.value })}
          />
          <small>留空时进入默认技能组；客户所在渠道没有人工坐席则不转接，只回复话术</small>
        </label> : null}

        <div className="exception-fallback-switches">
          <div className="exception-fallback-switch-row">
            <div><strong>同时触发运行告警</strong><small>命中时记录一次告警事件，可在监控图表中按此对象配置通知</small></div>
            <Switch checked={draft.alert} onChange={alert => set({ alert })} label="同时触发运行告警" />
          </div>
          <div className="exception-fallback-switch-row">
            <div><strong>启用这条兜底</strong><small>停用后该异常不再走兜底，回到平台默认处理</small></div>
            <Switch checked={draft.enabled} onChange={enabled => set({ enabled })} label="启用这条兜底" />
          </div>
        </div>
      </div>
      <footer className="drawer-footer">
        <button className="secondary-button" onClick={onClose}>取消</button>
        <button className="primary-button" onClick={() => onSave(draft)}><Save size={15} />保存配置</button>
      </footer>
    </aside>
  </div>;
}
