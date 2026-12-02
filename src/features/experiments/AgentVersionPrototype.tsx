// Throwaway prototype on the existing agent route. A/B/C compare version-record layouts, not separate experiment pages.
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, History, RotateCcw, X } from 'lucide-react';
import './agent-version.css';
import './agent-version-history.css';
import './agent-version-switch.css';

type Variant = 'A' | 'B' | 'C';
const versions = [
  { id: 'v6', date: '2026-11-19 15:00:39', name: '最新发布' },
  { id: 'v5', date: '2026-11-19 14:57:34', name: '历史版本' },
  { id: 'v4', date: '2026-11-19 14:52:16', name: '历史版本' },
  { id: 'v3', date: '2026-11-19 14:36:27', name: '历史版本' },
];

export function AgentVersionPrototype({ split, setSplit, restore }: { split: number; setSplit: (value: number) => void; restore: () => void }) {
  const param = new URLSearchParams(location.search).get('variant');
  const [variant, setVariant] = useState<Variant>(param === 'B' || param === 'C' ? param : 'A');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [candidate, setCandidate] = useState('v5');
  const [draftSplit, setDraftSplit] = useState(split === 100 ? 70 : split);
  const [deployedCandidate, setDeployedCandidate] = useState('v5');
  const [message, setMessage] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState([{ when: '2026-11-19 15:00', person: 'Alex', before: 'v6 100%', after: 'v6 100%', action: '最新版本发布' }]);
  const toggleSplit = () => { const next = split === 100 ? 70 : 100; const before = split === 100 ? 'v6 100%' : `v6 ${split}% / ${deployedCandidate} ${100 - split}%`; const after = next === 100 ? 'v6 100%' : `v6 ${next}% / ${deployedCandidate} ${100 - next}%`; setHistoryEntries([{ when: new Date().toLocaleString('zh-CN', { hour12: false }), person: 'Alex', before, after, action: next === 100 ? '关闭分流' : '开启分流' }, ...historyEntries]); setSplit(next); setEditing(false); setMessage(next === 100 ? '已恢复最新发布版本 100%' : '已开启双版本分流'); };
  const changeVariant = (next: Variant) => { setVariant(next); const url = new URL(location.href); url.searchParams.set('variant', next); history.replaceState(null, '', url); };
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches('input,select,textarea')) return; const arr: Variant[] = ['A','B','C']; const i = arr.indexOf(variant); if (e.key === 'ArrowLeft') changeVariant(arr[(i + 2) % 3]); if (e.key === 'ArrowRight') changeVariant(arr[(i + 1) % 3]); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [variant]);
  const save = () => { const before = split === 100 ? 'v6 100%' : `v6 ${split}% / ${deployedCandidate} ${100 - split}%`; const after = `v6 ${draftSplit}% / ${candidate} ${100 - draftSplit}%`; setHistoryEntries([{ when: new Date().toLocaleString('zh-CN', { hour12: false }), person: 'Alex', before, after, action: '分流比例变更' }, ...historyEntries]); setSplit(draftSplit); setDeployedCandidate(candidate); setEditing(false); setMessage(`已将 ${after} 用于模拟分流`); };
  const allocation = <div className="av-allocation"><div className="av-allocation-top"><strong>线上版本分流</strong><button onClick={() => { setDraftSplit(split === 100 ? 70 : split); setEditing(!editing); }}>{editing ? '取消' : '编辑比例'}</button></div><div className="av-bar"><span style={{ width: `${split}%` }}>v6 {split}%</span>{split < 100 && <span style={{ width: `${100 - split}%` }}>{deployedCandidate} {100 - split}%</span>}</div>{editing && <div className="av-edit"><label>第二个发布版本<select value={candidate} onChange={e => setCandidate(e.target.value)}><option value="v5">v5 · 2026-11-19 14:57</option><option value="v4">v4 · 2026-11-19 14:52</option><option value="v3">v3 · 2026-11-19 14:36</option></select></label><label>最新发布 v6：{draftSplit}%<input type="range" min="10" max="90" step="10" value={draftSplit} onChange={e => setDraftSplit(Number(e.target.value))}/></label><p>另一版本 {candidate}：{100 - draftSplit}%。只对新会话分流；已开始的会话保持原版本。</p><button className="av-save" onClick={save}>保存分流比例</button></div>}<small>当前草稿不参与分流。仅支持两个已发布版本同时在线。</small></div>;
  const draft = <div className="av-version av-draft"><span><b>当前草稿</b><small>2026-11-19 18:11:32 · 作者 Alex</small></span><em>编辑中</em></div>;
  const list = versions.map(v => <div className="av-version" key={v.id}><span><b>{v.date}</b><small>作者 Alex</small></span><em>{v.name === '最新发布' ? '最新发布 · ' : ''}{v.id}</em></div>);
  const body = variant === 'A' ? <>{draft}{allocation}<div className="av-version-list">{list}</div></> : variant === 'B' ? <><div className="av-version-list">{draft}{list}</div>{allocation}</> : <><div className="av-two-col"><div><h4>版本记录</h4>{draft}{list}</div><div><h4>线上部署</h4>{allocation}</div></div></>;
  const historyPanel = historyOpen && <div className="av-history"><div className="av-history-head"><strong>分流历史</strong><button onClick={() => setHistoryOpen(false)} aria-label="关闭分流历史"><X size={15}/></button></div>{historyEntries.map((entry, index) => <article key={`${entry.when}-${index}`}><div><b>{entry.action}</b><time>{entry.when}</time></div><small>{entry.person} 调整分流</small><p>{entry.before} → {entry.after}</p><div className="av-history-bar"><i style={{width:`${Number(entry.after.match(/v6 (\d+)/)?.[1] ?? 100)}%`}}/><i/></div></article>)}</div>;
  return <div className="av-anchor"><button className="icon-button" aria-label="版本记录" title="版本记录" onClick={() => setOpen(!open)}><History size={17}/></button>{open && <><div className="av-dismiss" onClick={() => { setOpen(false); setHistoryOpen(false); }}/><section className={`av-pop av-${variant}`}><header><div><strong>版本记录</strong><small>高崇-智能体测试</small></div><button onClick={() => { setOpen(false); setHistoryOpen(false); }} aria-label="关闭"><X size={16}/></button></header><div className="av-tools"><label className="av-toggle-label">双版本分流 <button className={`av-toggle ${split < 100 ? 'on' : ''}`} role="switch" aria-checked={split < 100} aria-label="启用双版本分流" onClick={toggleSplit}><i/></button></label><button onClick={() => { setHistoryOpen(false); setDraftSplit(split === 100 ? 70 : split); setEditing(true); }}>流量分配</button><button onClick={() => setHistoryOpen(true)}>分流历史</button></div>{body}<footer><button onClick={() => { restore(); setMessage('已恢复最近保存的草稿配置'); }}><RotateCcw size={14}/>恢复已保存配置</button><span>{message}</span></footer>{(location.hostname === 'localhost' || location.hostname === '127.0.0.1') && <div className="av-switch"><button onClick={() => changeVariant(variant === 'A' ? 'C' : variant === 'B' ? 'A' : 'B')}><ArrowLeft size={14}/></button><span>{variant} · {variant === 'A' ? '分流优先' : variant === 'B' ? '记录优先' : '双栏视图'}</span><button onClick={() => changeVariant(variant === 'A' ? 'B' : variant === 'B' ? 'C' : 'A')}><ArrowRight size={14}/></button></div>}{historyPanel}</section></>}</div>;
}

export function VersionDataScopePrototype({ scope, setScope, kind, children }: { scope: string; setScope: (scope: string) => void; kind: string; children: ReactNode }) {
  return <div className="av-data"><div className="av-data-filter"><span>高崇-智能体测试 / {kind}</span><label>智能体版本 <select value={scope} onChange={e => setScope(e.target.value)}><option>全部版本</option><option>v6 · 最新发布</option><option>v5 · 历史版本</option><option>v4 · 历史版本</option></select><ChevronDown size={13}/></label><small>记录维度：智能体 ID + 版本号</small></div><div className="av-data-original">{children}</div></div>;
}
