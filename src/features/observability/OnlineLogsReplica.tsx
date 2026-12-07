import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import './online-observability.css';

type LogRow = { title: string; account: string; channel: string; runs: number; succeeded: number; failed: number; tag: string; transferred: string; updated: string; created: string; id: string };
const rows: LogRow[] = [
  { title: '高级智能体拟人回复支持情况', account: '1cc97aab-deff-4bcf-aa42-e77735d33278', channel: 'Udesk3', runs: 3, succeeded: 3, failed: 0, tag: '多轮对话', transferred: '是', updated: '2026-12-04 15:43:05', created: '2026-12-04 15:37:03', id: '48251' },
  { title: '产品银行适用性与定制需求咨询', account: 'b44ca814-0f53-4886-9914-6c591ced4c34', channel: 'Udesk3', runs: 1, succeeded: 1, failed: 0, tag: '一轮对话', transferred: '否', updated: '2026-12-04 15:36:05', created: '2026-12-04 15:36:00', id: '48250' },
  { title: '采购系统IM渠道适配对接人咨询', account: 'b44ca814-0f53-4886-9914-6c591ced4c34', channel: 'Udesk3', runs: 1, succeeded: 1, failed: 0, tag: '一轮对话', transferred: '是', updated: '2026-12-04 15:35:57', created: '2026-12-04 15:35:44', id: '48248' },
  { title: '高级智能体异步任务处理支持', account: '08c945f2-e77e-4df2-bef4-0130ebf17e7d', channel: 'web', runs: 2, succeeded: 2, failed: 0, tag: '多轮对话', transferred: '是', updated: '2026-12-04 15:33:24', created: '2026-12-04 15:33:02', id: '48236' },
  { title: '高级智能体支持异步任务处理吗', account: '08c945f2-e77e-4df2-bef4-0130ebf17e7d', channel: 'web', runs: 8, succeeded: 6, failed: 2, tag: '多轮对话', transferred: '否', updated: '2026-12-04 14:41:59', created: '2026-12-04 14:10:10', id: '48050' },
  { title: '无法读取链接，请描述问题', account: '08c945f2-e77e-4df2-bef4-0130ebf17e7d', channel: 'web', runs: 3, succeeded: 3, failed: 0, tag: '多轮对话', transferred: '否', updated: '2026-12-04 14:05:46', created: '2026-12-04 14:05:28', id: '48046' },
  { title: '高级智能体异步任务处理支持', account: 'ffd456b0-a57c-47ba-b070-48fe3e15828e', channel: 'web', runs: 5, succeeded: 5, failed: 0, tag: '多轮对话', transferred: '是', updated: '2026-12-04 11:45:34', created: '2026-12-04 11:44:53', id: '47952' },
  { title: '用户输入“111”含义不明', account: 'ffd456b0-a57c-47ba-b070-48fe3e15828e', channel: 'web', runs: 1, succeeded: 1, failed: 0, tag: '一轮对话', transferred: '否', updated: '2026-12-03 14:11:08', created: '2026-12-03 14:11:04', id: '47546' },
];

export function OnlineLogsReplica({ version = '全部版本', onVersionChange }: { version?: string; onVersionChange?: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const [resolution, setResolution] = useState('解决状态');
  const [tag, setTag] = useState('标签');
  const [selected, setSelected] = useState<LogRow | null>(null);
  const visible = useMemo(() => rows.filter(row => row.title.includes(query) && (tag === '标签' || row.tag === tag)), [query, tag]);
  return <main className="online-observability online-logs">
    <p>查看应用运行情况，包括用户输入、模型回复和执行状态。</p>
    <div className="online-log-filters"><input type="date" aria-label="开始日期" defaultValue="2026-11-30" /><span>→</span><input type="date" aria-label="结束日期" defaultValue="2026-12-07" /><select aria-label="解决状态" value={resolution} onChange={event => setResolution(event.target.value)}><option>解决状态</option><option>已解决</option><option>未解决</option></select><select aria-label="标签组"><option>标签组</option><option>会话轮次</option></select><select aria-label="标签" value={tag} onChange={event => setTag(event.target.value)}><option>标签</option><option>多轮对话</option><option>一轮对话</option></select><label><input placeholder="搜索" value={query} onChange={event => setQuery(event.target.value)} /><Search size={15} /></label><span className="online-log-sort">排序方式：创建时间</span></div>
    {onVersionChange && <div className="online-log-version"><label>智能体版本 <select aria-label="智能体版本" value={version} onChange={event => onVersionChange(event.target.value)}><option>全部版本</option><option>v6 · 最新发布</option><option>v5 · 历史版本</option><option>v4 · 历史版本</option></select></label></div>}
    <div className="online-table-scroll online-log-table"><table className="online-table"><thead><tr>{['标题', '终端用户或账户', '渠道', '消息数', '运行数', '成功运行', '失败运行', '拦截运行', '运行终态', '标签', '解决状态', '是否转人工', '更新时间', '创建时间'].map(header => <th key={header}>{header}</th>)}</tr></thead><tbody>{visible.map(row => <tr key={row.id} onClick={() => setSelected(row)} tabIndex={0} onKeyDown={event => { if (event.key === 'Enter') setSelected(row); }}><td>{row.title}</td><td>{row.account}</td><td>{row.channel}</td><td>0</td><td>{row.runs}</td><td>{row.succeeded}</td><td>{row.failed}</td><td>0</td><td><span className="online-run-state">成功 {row.succeeded} · 失败 {row.failed} · 拦截 0</span></td><td>{row.tag}</td><td>已解决</td><td>{row.transferred}</td><td>{row.updated}</td><td>{row.created}</td></tr>)}</tbody></table></div>
    <div className="online-pagination"><span>共{visible.length}条</span><button disabled><ChevronLeft size={14} /></button>1<button disabled><ChevronRight size={14} /></button><select aria-label="每页条数"><option>10 条/页</option><option>20 条/页</option></select></div>
    {selected && <div className="online-log-overlay" onClick={() => setSelected(null)} role="presentation"><aside className="online-log-drawer" role="dialog" aria-label="会话详情" onClick={event => event.stopPropagation()}><header><div><strong>会话 ID</strong><small>{selected.id}</small></div><button aria-label="关闭会话详情" onClick={() => setSelected(null)}><X size={17} /></button></header><div className="online-log-conversation"><div className="online-log-customer">高级智能体支持拟人回复吗</div><article>高级智能体是支持拟人回复的，不过需要满足以下条件：<ol><li>需要在编排页开启拟人回复的开关，并设置相应的话术，最多可设置 50 条；</li><li>拟人回复与输出过程不会同时输出；</li><li>目前 IM 渠道端还未适配该功能。</li></ol>如果您希望在某个具体渠道使用拟人回复，建议先确认该渠道是否已支持。</article><div className="online-log-customer">我们公司需要采购这个功能，需要适配IM渠道；公司名称：豆丁；我的名字：豆苗</div><article>豆苗您好，感谢您提供的采购需求信息！已记录如下：<ul><li>公司名称：豆丁</li><li>联系人：豆苗</li><li>需求：采购高级智能体功能，并要求适配 IM 渠道的拟人回复</li></ul>关于功能采购与 IM 渠道适配的定制事宜，属于商务与产品定制范畴。</article></div></aside></div>}
  </main>;
}
