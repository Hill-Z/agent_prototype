import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, GitBranch, History, RotateCcw, X } from 'lucide-react';
import './split-traffic-prototype.css';

type SplitRecord = { id: number; date: string; action: string; from: string; to: string; by: string };
const initialHistory: SplitRecord[] = [{ id: 0, date: '2026-11-19 15:00', action: '发布版本', from: '—', to: 'v6 100%', by: 'Alex' }];
const now = () => new Date().toLocaleString('zh-CN', { hour12: false });

export function SimpleVersionHistoryPrototype({ restore }: { restore: () => void }) {
  const [open, setOpen] = useState(false);
  return <div className="st-history-anchor">
    <button className="icon-button" aria-label="版本记录" title="版本记录" onClick={() => setOpen(!open)}><History size={17}/></button>
    {open && <>
      <button className="st-close-layer" aria-label="关闭版本记录" onClick={() => setOpen(false)}/>
      <div className="st-history-pop">
        <div className="st-history-title"><strong>版本记录</strong><button aria-label="关闭" onClick={() => setOpen(false)}><X size={15}/></button></div>
        <div className="st-version-row current"><span><strong>当前草稿</strong><small>2026-11-19 18:11 · 作者 Alex</small></span><em>编辑中</em></div>
        {(['v6', 'v5', 'v4', 'v3'] as const).map((version, index) => <div className="st-version-row" key={version}><span><strong>{['2026-11-19 15:00', '2026-11-19 14:57', '2026-11-19 14:52', '2026-11-19 14:36'][index]}</strong><small>作者 Alex</small></span><em>{index === 0 ? '最新发布' : '已发布'} · {version}</em></div>)}
        <button className="st-restore" onClick={() => { restore(); setOpen(false); }}><RotateCcw size={14}/> 恢复已保存配置</button>
      </div>
    </>}
  </div>;
}

export function SplitTrafficPrototype({ split, setSplit }: { split: number; setSplit: (value: number) => void }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'configure' | 'history'>('configure');
  const [second, setSecond] = useState('v5');
  const [deployedSecond, setDeployedSecond] = useState('v5');
  const [draft, setDraft] = useState(split === 100 ? 70 : split);
  const [records, setRecords] = useState(initialHistory);
  const [saved, setSaved] = useState(false);
  const active = split < 100;
  const snapshot = active ? `v6 ${split}% / ${deployedSecond} ${100 - split}%` : 'v6 100%';
  const addRecord = (action: string, from: string, to: string) => setRecords(current => [{ id: Date.now(), date: now(), action, from, to, by: 'Alex' }, ...current]);
  const openModal = () => { setDraft(active ? split : 70); setSecond(deployedSecond); setSaved(false); setView('configure'); setOpen(true); };
  const save = () => {
    const to = `v6 ${draft}% / ${second} ${100 - draft}%`;
    if (to !== snapshot) addRecord(active ? '调整分流' : '开启分流', snapshot, to);
    setSplit(draft); setDeployedSecond(second); setSaved(true);
  };
  const stop = () => { if (!active) return; addRecord('关闭分流', snapshot, 'v6 100%'); setSplit(100); setSaved(false); };
  const editPercentage = (value: string) => {
    if (value === '') { setDraft(0); setSaved(false); return; }
    const number = Number(value);
    if (Number.isFinite(number)) { setDraft(Math.max(0, Math.min(100, number))); setSaved(false); }
  };

  return <>
    <button className={`st-trigger ${active ? 'active' : ''}`} onClick={openModal}><GitBranch size={15}/><span>分流测试</span>{active && <i/>}</button>
    {open && <div className="st-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="st-dialog" role="dialog" aria-modal="true" aria-label="分流测试">
        <header className="st-dialog-head">
          <div className="st-dialog-icon"><GitBranch size={18}/></div>
          <div className="st-dialog-heading"><h2>{view === 'configure' ? '分流测试' : '分流历史'}</h2><p>{view === 'configure' ? '为两个已发布版本分配会话流量' : '每次启停和比例调整都会留下记录'}</p></div>
          <button className="st-icon-button" aria-label="关闭" onClick={() => setOpen(false)}><X size={18}/></button>
        </header>
        {view === 'configure' ? <>
          <div className="st-body">
            <div className="st-live-head"><span><i className={active ? 'is-live' : ''}/>{active ? '分流中' : '当前仅 v6 在线'}</span><button onClick={() => setView('history')}><History size={14}/> 分流历史</button></div>
            {active && <div className="st-live-bar" aria-label={`当前分流：v6 ${split}%，${deployedSecond} ${100 - split}%`}><i style={{width: `${split}%`}}/><i style={{width: `${100 - split}%`}}/></div>}
            {active && <div className="st-live-label"><span>v6 · {split}%</span><span>{deployedSecond} · {100 - split}%</span></div>}
            <div className="st-config-label">分配新会话</div>
            <div className="st-rows">
              <div className="st-row"><span className="st-letter">A</span><div className="st-version"><strong>最新发布</strong><small>v6</small></div><div className="st-percent"><input type="number" aria-label="最新发布版本流量比例" min="1" max="99" step="1" value={draft || ''} onChange={event => editPercentage(event.target.value)} onBlur={() => { if (draft < 1) setDraft(1); if (draft > 99) setDraft(99); }}/><span>%</span><div className="st-stepper"><button type="button" aria-label="增加 1%" disabled={draft >= 99} onClick={() => editPercentage(String(draft + 1))}><ChevronUp size={11}/></button><button type="button" aria-label="减少 1%" disabled={draft <= 1} onClick={() => editPercentage(String(draft - 1))}><ChevronDown size={11}/></button></div></div></div>
              <div className="st-row"><span className="st-letter second">B</span><div className="st-version"><strong>对照版本</strong><select aria-label="选择对照版本" value={second} onChange={event => { setSecond(event.target.value); setSaved(false); }}><option value="v5">v5 · 上一发布版</option><option value="v4">v4 · 历史发布版</option><option value="v3">v3 · 历史发布版</option></select></div><div className="st-complement">{100 - draft}<span>%</span></div></div>
            </div>
            <p className="st-note">比例合计 100%，已有会话仍使用原版本。</p>
          </div>
          <footer className="st-footer"><div>{active && <button className="st-button subtle" onClick={stop}>关闭分流</button>}</div><div><button className="st-button secondary" onClick={() => setOpen(false)}>取消</button><button className="st-button primary" disabled={draft < 1 || draft > 99} onClick={save}>{saved ? '已保存' : active ? '保存比例' : '开启分流'}</button></div></footer>
        </> : <>
          <div className="st-history-body"><button className="st-back" onClick={() => setView('configure')}><ArrowLeft size={14}/> 返回设置</button>{records.map(item => <article key={item.id}><span className="st-history-dot"/><div><div className="st-record-head"><strong>{item.action}</strong><time>{item.date}</time></div><small>{item.by} 操作</small><p>{item.from} <span>→</span> {item.to}</p></div></article>)}</div>
          <footer className="st-footer"><small>仅在当前原型页面内保存</small><button className="st-button secondary" onClick={() => setView('configure')}>返回设置</button></footer>
        </>}
      </section>
    </div>}
  </>;
}
