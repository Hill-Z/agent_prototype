import { useState } from 'react';
import { BookText, Info, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { ConfigSection } from '../../components/ConfigSection';
import { Modal } from '../../components/Modal';
import { Switch } from '../../components/Switch';
import type { KnowledgeRetrievalConfig, KnowledgeSearchSettings } from './agent.types';
import './knowledge-section.css';

const strategies = [
  { value: 'smart', label: '智能选库', description: '智能体根据问题选择相关知识库进行检索。' },
  { value: 'all', label: '全库召回', description: '每次检索所有已添加的知识库，汇总召回结果。' },
] as const;

function SearchSettings({ base, initial, close, save }: {
  base: string | null;
  initial: KnowledgeSearchSettings;
  close: () => void;
  save: (value: KnowledgeSearchSettings) => void;
}) {
  const [draft, setDraft] = useState(initial);
  return <Modal title="检索设置" description={base ?? '知识库默认检索参数'} onClose={close} footer={<>
    <button className="secondary-button" onClick={close}>取消</button>
    <button className="primary-button" onClick={() => save(draft)}>保存</button>
  </>}>
    <div className="form-grid">
      <label>召回条数<select value={draft.topK} onChange={event => setDraft({ ...draft, topK: Number(event.target.value) })}>
        {[3, 5, 10, 20].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>相似度阈值<input type="range" min={0} max={1} step={0.05} value={draft.minScore}
        onChange={event => setDraft({ ...draft, minScore: Number(event.target.value) })} /><output>{draft.minScore.toFixed(2)}</output></label>
    </div>
  </Modal>;
}

export function KnowledgeSection({ bases, value, update, add, remove }: {
  bases: string[];
  value: KnowledgeRetrievalConfig;
  update: (value: KnowledgeRetrievalConfig) => void;
  add: () => void;
  remove: (name: string) => void;
}) {
  const [settings, setSettings] = useState<{ base: string | null }>();

  return <ConfigSection title="知识库" icon={BookText} className="knowledge-config" actions={<>
    <Switch label="RAG 增强检索" showLabel checked={value.enhanced} onChange={enhanced => update({ ...value, enhanced })} />
    <Switch label="FAQ缓存" showLabel checked={value.faqCache} onChange={faqCache => update({ ...value, faqCache })} />
    <button className="knowledge-text-button" onClick={() => setSettings({ base: null })}><SlidersHorizontal size={14} />检索设置</button>
    <button className="small-button" onClick={add}><Plus size={13} />添加</button>
  </>}>
    <div className="knowledge-config-body">
      {bases.map(name => <div className="knowledge-base-row" key={name}>
        <strong>{name}</strong><span className="knowledge-base-type">AI 知识库</span>
        <div className="knowledge-base-actions">
          <button className="knowledge-text-button" aria-label={`${name}检索设置`} onClick={() => setSettings({ base: name })}><SlidersHorizontal size={14} />检索设置</button>
          <button className="knowledge-text-button" aria-label={`移除知识库 ${name}`} onClick={() => remove(name)}><Trash2 size={14} /></button>
        </div>
      </div>)}
      {!bases.length && <p className="knowledge-empty">添加知识库后即可用于检索。</p>}
      <div className="knowledge-policy">
        <div className="knowledge-policy-heading">
          <h3>无知识命中策略 <Info size={13} aria-hidden="true" /></h3>
          <p>仅在知识检索无结果且没有其他工具结果时生效。</p>
          <Switch label="无知识命中策略" checked={value.noMatch} onChange={noMatch => update({ ...value, noMatch })} />
        </div>
      </div>
      <div className="knowledge-policy">
        <div className="knowledge-policy-heading knowledge-policy-multi">
          <div className="knowledge-policy-title">
            <h3>多知识库检索策略</h3>
            <span className="knowledge-policy-help">
              <button type="button" aria-label="多知识库检索策略说明" aria-describedby="knowledge-strategy-help"><Info size={13} /></button>
              <span id="knowledge-strategy-help" className="knowledge-policy-tooltip" role="tooltip">
                {strategies.map(({ value: strategy, label, description }) => <span key={strategy}><strong>{label}</strong>{description}</span>)}
              </span>
            </span>
          </div>
          {value.multiEnabled && <fieldset className="knowledge-strategies" aria-label="多知识库检索方式">
            {strategies.map(({ value: strategy, label }) => <label key={strategy}>
              <input type="radio" name="knowledge-retrieval-strategy" checked={value.strategy === strategy} onChange={() => update({ ...value, strategy })} />
              <span>{label}</span>
            </label>)}
          </fieldset>}
          <Switch label="多知识库检索策略" checked={value.multiEnabled} onChange={multiEnabled => update({ ...value, multiEnabled })} />
        </div>
      </div>
      <div className="knowledge-policy">
        <div className="knowledge-policy-heading">
          <div className="knowledge-policy-title">
            <h3>召回相关性校验</h3>
            <span className="knowledge-policy-help">
              <button type="button" aria-label="召回相关性校验说明" aria-describedby="knowledge-relevance-help"><Info size={13} /></button>
              <span id="knowledge-relevance-help" className="knowledge-policy-tooltip" role="tooltip">
                开启后，校验召回结果的标题与用户问题是否相关，丢弃不相关的结果。
              </span>
            </span>
          </div>
          <Switch label="召回相关性校验" checked={value.relevanceCheck} onChange={relevanceCheck => update({ ...value, relevanceCheck })} />
        </div>
      </div>
    </div>
    {settings && <SearchSettings base={settings.base} initial={settings.base ? value.perBase[settings.base] ?? value.search : value.search}
      close={() => setSettings(undefined)} save={search => {
        update(settings.base ? { ...value, perBase: { ...value.perBase, [settings.base]: search } } : { ...value, search });
        setSettings(undefined);
      }} />}
  </ConfigSection>;
}
