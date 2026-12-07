import { useEffect, useMemo, useState } from 'react';
import { Download, RotateCcw, Search, X } from 'lucide-react';

export type ToolCall = {
  id: string;
  conversationId: string;
  tool: string;
  time: string;
  result: '成功' | '失败';
  duration: string;
  version: string;
  input: string;
  output: string;
};

const demoTools = ['knowledge_search', 'vehicle_status_query', 'invoice_query', 'udesk_transfer_human', 'ticket_create'];
const demoQueries = ['查询ETC车辆状态', '电子发票开具记录', '注销申请进度', '钱包扣款顺序', '增值费处理流程'];
const stamp = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

export const seedCalls: ToolCall[] = Array.from({ length: 28 }, (_, index) => {
  const tool = demoTools[index % demoTools.length];
  const result: ToolCall['result'] = index % 7 === 3 || index % 11 === 5 || index % 13 === 9 ? '失败' : '成功';
  const time = new Date(Date.now() - (index * 5 + 1) * 60 * 60 * 1000);
  return {
    id: `call_demo_${String(28 - index).padStart(3, '0')}`,
    conversationId: String(48251 - Math.floor(index * 1.7)),
    tool,
    time: stamp(time),
    result,
    duration: result === '失败' ? '10.0s' : `${(0.5 + (index % 6) * 0.3).toFixed(1)}s`,
    version: index < 18 ? 'v6' : 'v5',
    input: JSON.stringify({ query: demoQueries[index % demoQueries.length], customer_id: `C${10080 + index}` }, null, 2),
    output: result === '失败' ? '调用失败：服务超时，请核对当前业务状态后再重试' : JSON.stringify({ success: true, message: '查询完成' }, null, 2),
  };
});

function downloadCsv(records: ToolCall[]) {
  const cells = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = [['调用ID', '会话ID', '工具名称', '调用时间', '调用结果', '智能体版本', '调用参数', '返回结果或错误信息'], ...records.map(record => [record.id, record.conversationId, record.tool, record.time, record.result, record.version, record.input, record.output])];
  const csv = '\uFEFF' + lines.map(row => row.map(cells).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '工具调用记录.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ToolCallRecords({ start, end, version, calls, setCalls }: { start: Date; end: Date; version: string; calls: ToolCall[]; setCalls: React.Dispatch<React.SetStateAction<ToolCall[]>> }) {
  const [tool, setTool] = useState('全部工具');
  const [result, setResult] = useState('全部结果');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<ToolCall | null>(null);
  const [pending, setPending] = useState<ToolCall | null>(null);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [start, end, version]);
  const tools = useMemo(() => [...new Set(calls.map(call => call.tool))], [calls]);
  const filtered = useMemo(() => calls.filter(call => {
    const time = new Date(call.time.replace(' ', 'T'));
    return time >= start && time <= end && (version === '全部版本' || call.version === version.slice(0, 2)) && (tool === '全部工具' || call.tool === tool) && (result === '全部结果' || call.result === result) && `${call.conversationId} ${call.tool} ${call.id}`.toLowerCase().includes(query.toLowerCase());
  }), [calls, start, end, version, tool, result, query]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((Math.min(page, pageCount) - 1) * pageSize, Math.min(page, pageCount) * pageSize);
  const setResultFilter = (value: string) => { setResult(value); setPage(1); };
  const retry = () => {
    if (!pending) return;
    // Front-end prototype: add an explicit simulation record; no external tool is invoked.
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    setCalls(previous => [{ ...pending, id: `retry_demo_${Date.now()}`, time: stamp, result: '成功' as const, duration: '—', output: '原型演示：已模拟重新执行，未调用实际工具。' }, ...previous]);
    setNotice('已模拟重新执行 1 条记录，未调用实际工具');
    setPending(null);
    setPage(1);
  };
  return <section className="online-card tool-records">
<header className="tool-records-heading"><div><h2>工具调用记录</h2><span>共 {filtered.length} 条 · 演示数据</span></div><div className="tool-records-actions"><button disabled={!filtered.length} onClick={() => { downloadCsv(filtered); setNotice(`已导出当前筛选的 ${filtered.length} 条记录（包含所有分页）`); }}><Download size={15} />导出全部记录</button></div></header>
<div className="tool-record-filters"><label><Search size={15} /><input aria-label="搜索会话ID或工具名称" placeholder="搜索会话 ID 或调用 ID" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} /></label><select aria-label="筛选工具名称" value={tool} onChange={event => { setTool(event.target.value); setPage(1); }}><option>全部工具</option>{tools.map(name => <option key={name}>{name}</option>)}</select><select aria-label="筛选调用结果" value={result} onChange={event => setResultFilter(event.target.value)}><option>全部结果</option><option>成功</option><option>失败</option></select></div>
    {notice && <div className="tool-record-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="关闭提示"><X size={13} /></button></div>}
<div className="online-table-scroll"><table className="online-table tool-record-table"><thead><tr><th>会话 ID</th><th>工具名称</th><th>调用时间</th><th>调用结果</th><th>操作</th></tr></thead><tbody>{visible.map(call => <tr key={call.id}><td>{call.conversationId}</td><td><strong>{call.tool}</strong><small>{call.id}</small></td><td>{call.time}</td><td><span className={`tool-result ${call.result === '成功' ? 'success' : 'failure'}`}>{call.result}</span></td><td><div className="tool-row-actions"><button className="tool-row-action" onClick={() => setDetail(call)}>查看详情</button></div></td></tr>)}</tbody></table>{!filtered.length && <div className="online-empty">当前筛选条件下没有调用记录</div>}</div>
<footer className="tool-record-footer"><span>导出当前筛选的全部记录，包含所有分页；仅失败记录可重新执行</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button><span>{Math.min(page, pageCount)} / {pageCount}</span><button disabled={page >= pageCount} onClick={() => setPage(page + 1)}>下一页</button></div></footer>
{detail && <div className="online-log-overlay" onClick={() => setDetail(null)} role="presentation"><aside className="online-log-drawer tool-detail-drawer" role="dialog" aria-label="工具调用详情" onClick={event => event.stopPropagation()}><header><div><strong>工具调用详情</strong><small>{detail.id}</small></div><button aria-label="关闭详情" onClick={() => setDetail(null)}><X size={17} /></button></header><div className="tool-detail-content"><dl><div><dt>会话 ID</dt><dd>{detail.conversationId}</dd></div><div><dt>工具名称</dt><dd>{detail.tool}</dd></div><div><dt>调用时间</dt><dd>{detail.time}</dd></div><div><dt>调用结果</dt><dd><span className={`tool-result ${detail.result === '成功' ? 'success' : 'failure'}`}>{detail.result}</span></dd></div><div><dt>智能体版本</dt><dd>{detail.version}</dd></div></dl><h3>调用参数</h3><pre>{detail.input}</pre><h3>{detail.result === '失败' ? '错误信息' : '返回结果'}</h3><pre>{detail.output}</pre>{detail.result === '失败' && <button className="tool-batch-retry" onClick={() => { setPending(detail); setDetail(null); }}><RotateCcw size={15} />重新执行</button>}</div></aside></div>}
{pending && <div className="online-modal-backdrop" role="presentation" onClick={() => setPending(null)}><section className="online-modal tool-retry-modal" role="alertdialog" aria-label="确认重新执行工具" onClick={event => event.stopPropagation()}><header><h2>确认重新执行工具？</h2><button aria-label="关闭确认弹窗" onClick={() => setPending(null)}><X size={18} /></button></header><p>将重新执行这条失败调用。工具可能再次读取数据或触发业务动作，请先核对参数和当前业务状态，避免重复提交。</p><div className="tool-review-list"><div className="tool-review-item"><strong>{pending.conversationId} · {pending.tool} · {pending.time}</strong><strong>调用参数</strong><pre>{pending.input}</pre><strong>失败原因</strong><p>{pending.output}</p></div></div><p className="tool-demo-note">当前为本地原型，确认后仅模拟执行，不会调用线上工具。</p><footer><button onClick={() => setPending(null)}>取消</button><button className="tool-confirm-retry" onClick={retry}>确认重新执行</button></footer></section></div>}
  </section>;
}
