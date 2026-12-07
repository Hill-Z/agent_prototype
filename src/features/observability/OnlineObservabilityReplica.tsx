import { useMemo, useRef, useState } from 'react';
import { Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Settings2, X } from 'lucide-react';
import { seedCalls, ToolCallRecords } from './ToolCallRecords';
import './online-observability.css';

const chartTabs = ['交互概览', '解决率与体验', '系统可用性', '工具调用', '合规与风控', '异常与失败', '会话分析'] as const;
type ChartTab = typeof chartTabs[number];
const periods = ['最近 1 天', '最近 7 天', '最近 30 天', '最近 90 天'];

function localDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function timeBounds(period: string, now = new Date()) {
  const end = new Date(now);
  const start = new Date(now);
  const days = period === '最近 90 天' ? 90 : period === '最近 30 天' ? 30 : period === '最近 7 天' ? 7 : 1;
  start.setDate(start.getDate() - days);
  return { start, end };
}

function Empty({ text = '该时间范围内暂无数据' }: { text?: string }) { return <div className="online-empty">{text}</div>; }

function Card({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={`online-card ${className}`}><h2>{title}</h2>{children}</section>;
}

function SimpleTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="online-table-scroll"><table className="online-table"><thead><tr>{headers.map(header => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={`${row[0]}-${index}`}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return <div className="online-stat"><span>{label}</span><strong className={tone || ''}>{value}</strong>{note && <small>{note}</small>}</div>;
}

export function OnlineMonitorReplica() {
  const [windowSize, setWindowSize] = useState('1 小时');
  const [channel, setChannel] = useState('全部渠道');
  const [alertFilter, setAlertFilter] = useState('全部');
  const [dialog, setDialog] = useState<'rules' | 'channels' | null>(null);
  const [page, setPage] = useState(1);
  const alerts = [
    ['2026-12-04 16:10', '平均响应时间', '响应时间升至 6.085s，超过阈值 5.0s', '警告', '管理员邮箱推送邮件 · 已推送'],
    ['2026-12-04 16:00', '平均响应时间', '响应时间升至 6.934s，超过阈值 5.0s', '警告', '管理员邮箱推送邮件 · 已推送'],
    ['2026-12-04 15:50', '平均响应时间', '响应时间升至 6.934s，超过阈值 5.0s', '警告', '管理员邮箱推送邮件 · 已推送'],
    ['2026-12-04 15:40', '平均响应时间', '响应时间升至 7.571s，超过阈值 5.0s', '警告', '管理员邮箱推送邮件 · 已推送'],
    ['2026-12-04 15:35', '平均响应时间', '响应时间升至 6.077s，超过阈值 5.0s', '警告', '管理员邮箱推送邮件 · 已推送'],
  ];
  return <main className="online-observability online-monitor">
    <h2 className="online-section-title">会话总览</h2>
    <div className="online-overview-grid">
      <Stat label="进行中会话" value="6" note="实时" /><Stat label="消息速率" value="0" note="近 5 分钟" /><Stat label="平均响应时间" value="—" note="较上一小时" /><Stat label="转人工率" value="—" note="较上一小时" />
    </div>
    <div className="online-two-columns online-monitor-top"><Card title="渠道会话分布（最近 1 小时）"><Empty text="暂无渠道数据" /></Card><Card title="审核队列"><Empty text="当前无待审核会话" /></Card></div>
    <Card title="流量趋势" className="online-flow-card"><div className="online-toolbar"><div className="online-segmented" role="group" aria-label="趋势时间范围">{['30 分钟', '1 小时', '2 小时', '4 小时'].map(item => <button key={item} className={windowSize === item ? 'selected' : ''} onClick={() => setWindowSize(item)}>{item}</button>)}</div><select aria-label="渠道" value={channel} onChange={event => setChannel(event.target.value)}><option>全部渠道</option><option>IM</option><option>Web</option></select></div><div className="online-two-columns online-trends"><div><h3>新建会话量趋势</h3><Empty /></div><div><h3>每分钟消息量</h3><Empty /></div></div></Card>
    <h2 className="online-section-title">工具监控</h2><div className="online-two-columns online-tool-monitor"><Card title="工具调用成功率"><Empty text="—" /></Card><Card title="调用平均耗时"><Empty text="—" /></Card></div>
    <Card title="调用量趋势"><Empty /></Card>
    <Card title="实时调用失败（最近 60 分钟）"><SimpleTable headers={['时间', '工具名', '错误信息', '操作']} rows={[]} /><Empty text="暂无数据" /></Card>
    <section className="online-card online-alert-card"><header className="online-card-header"><h2>告警列表</h2><div><select aria-label="告警筛选" value={alertFilter} onChange={event => setAlertFilter(event.target.value)}><option>全部</option><option>警告</option><option>严重</option></select><button onClick={() => setDialog('rules')}><Settings2 size={15} />告警规则配置</button><button onClick={() => setDialog('channels')}><Bell size={15} />推送渠道配置</button></div></header><SimpleTable headers={['时间', '告警类型', '告警内容', '严重程度', '推送状态']} rows={alerts.filter(row => alertFilter === '全部' || row[3] === alertFilter)} /><div className="online-pagination"><span>共5条</span><button disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={14} /></button>{page}<button disabled onClick={() => setPage(page + 1)}><ChevronRight size={14} /></button><select aria-label="每页条数"><option>10 条/页</option><option>20 条/页</option></select></div></section>
    {dialog && <div className="online-modal-backdrop" role="presentation" onClick={() => setDialog(null)}><section className="online-modal" role="dialog" aria-label={dialog === 'rules' ? '告警规则配置' : '推送渠道配置'} onClick={event => event.stopPropagation()}><header><h2>{dialog === 'rules' ? '告警规则配置' : '推送渠道配置'}</h2><button aria-label="关闭" onClick={() => setDialog(null)}><X size={18} /></button></header>{dialog === 'rules' ? <div><p>按指标设置触发阈值及通知方式。</p><label>监控指标<select><option>平均响应时间</option><option>工具调用失败率</option></select></label><label>阈值<input type="number" defaultValue="5" min="0" /> 秒</label></div> : <div><p>告警发送至已配置的渠道。</p><label>推送渠道<select><option>管理员邮箱推送邮件</option><option>企业微信</option></select></label></div>}<footer><button onClick={() => setDialog(null)}>关闭</button></footer></section></div>}
  </main>;
}

export function OnlineChartsReplica({ version = '全部版本', onVersionChange }: { version?: string; onVersionChange?: (value: string) => void }) {
  const [tab, setTab] = useState<ChartTab>('交互概览');
  const [period, setPeriod] = useState('最近 7 天');
  const [customStart, setCustomStart] = useState(() => localDateTime(timeBounds('最近 7 天').start));
  const [customEnd, setCustomEnd] = useState(() => localDateTime(new Date()));
  const [timeOpen, setTimeOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(customStart);
  const [draftEnd, setDraftEnd] = useState(customEnd);
  const startInput = useRef<HTMLInputElement>(null);
  const endInput = useRef<HTMLInputElement>(null);
  const [intent, setIntent] = useState('全部');
  const [toolCalls, setToolCalls] = useState(seedCalls);
  const range = useMemo(() => period === '指定时间范围' ? { start: new Date(customStart), end: new Date(customEnd) } : timeBounds(period), [period, customStart, customEnd]);
  const scopedCalls = useMemo(() => toolCalls.filter(call => { const time = new Date(call.time.replace(' ', 'T')); return time >= range.start && time <= range.end && (version === '全部版本' || call.version === version.slice(0, 2)); }), [toolCalls, range, version]);
const toolOverview = useMemo(() => [...new Set(scopedCalls.map(call => call.tool))].map(name => { const records = scopedCalls.filter(call => call.tool === name); const count = (result: string) => records.filter(call => call.result === result).length; const seconds = records.reduce((sum, call) => sum + (Number.parseFloat(call.duration) || 0), 0); return [name, String(records.length), String(count('成功')), String(count('失败')), `${(seconds / records.length).toFixed(1)}s`, `${(count('成功') / records.length * 100).toFixed(1)}%`]; }), [scopedCalls]);
  const failureRows = scopedCalls.filter(call => call.result === '失败' && (intent === '全部' || (intent === '转人工' ? call.tool.includes('transfer') : !call.tool.includes('transfer')))).map(call => [call.time, call.tool, call.output, call.conversationId]);
  const openTimePicker = () => { setDraftStart(period === '指定时间范围' ? customStart : localDateTime(timeBounds(period).start)); setDraftEnd(period === '指定时间范围' ? customEnd : localDateTime(timeBounds(period).end)); setTimeOpen(true); };
  const selectPreset = (value: string) => { setPeriod(value); setTimeOpen(false); };
  const customValid = Boolean(draftStart && draftEnd && new Date(draftStart) <= new Date(draftEnd));
  const applyCustomTime = () => { const start = startInput.current?.value || draftStart; const end = endInput.current?.value || draftEnd; if (!start || !end || new Date(start) > new Date(end)) return; setCustomStart(start); setCustomEnd(end); setPeriod('指定时间范围'); setTimeOpen(false); };
  const timeLabel = period === '指定时间范围' ? `${customStart.slice(0, 10)} 至 ${customEnd.slice(0, 10)}` : period;
return <main className="online-observability online-charts"><nav className="online-chart-tabs" aria-label="图表分类">{chartTabs.map(item => <button key={item} className={tab === item ? 'selected' : ''} onClick={() => setTab(item)}>{item}</button>)}</nav><div className="online-chart-time">{onVersionChange && <><span>智能体版本</span><select aria-label="智能体版本" value={version} onChange={event => onVersionChange(event.target.value)}><option>全部版本</option><option>v6 · 最新发布</option><option>v5 · 历史版本</option><option>v4 · 历史版本</option></select></>}<div className="online-time-picker"><button type="button" className={`online-time-trigger ${timeOpen ? 'active' : ''}`} aria-label="时间范围" aria-expanded={timeOpen} onClick={openTimePicker}><CalendarDays size={15} /><span>{timeLabel}</span><ChevronDown size={14} /></button>{timeOpen && <><div className="online-time-dismiss" role="presentation" onClick={() => setTimeOpen(false)} /><div className="online-time-popover" role="dialog" aria-label="选择时间范围"><div className="online-time-popover-title">选择时间范围</div><div className="online-time-popover-body"><div className="online-time-presets" aria-label="快捷时间范围">{periods.map(item => <button key={item} className={period === item ? 'selected' : ''} onClick={() => selectPreset(item)}>{item}</button>)}</div><div className="online-time-custom"><strong>指定时间范围</strong><label>开始时间<input ref={startInput} type="datetime-local" aria-label="开始时间" value={draftStart} max={draftEnd} onChange={event => { setDraftStart(event.target.value); }} /></label><label>结束时间<input ref={endInput} type="datetime-local" aria-label="结束时间" value={draftEnd} min={draftStart} onChange={event => { setDraftEnd(event.target.value); }} /></label><div className="online-time-popover-footer"><button onClick={() => setTimeOpen(false)}>取消</button><button className="primary" disabled={!customValid} onClick={applyCustomTime}>应用</button></div></div></div></div></>}</div></div>
    {tab === '交互概览' && <><Card title="交互量趋势"><div className="online-overview-grid"><Stat label="总交互量" value="7" note="↑ 250%" /></div><Empty /></Card><div className="online-two-columns online-report-panels"><Card title="AI 自主解决 vs 转人工"><div className="online-approval-grid"><Stat label="解决" value="4" note="↑ 100%" /><Stat label="转人工" value="3" note="↑ 100%" /></div><p>解决 57%　转人工 43%</p></Card><Card title="语言分布"><p>中文　7 次 · 87.5%</p><p>其他　1 次 · 12.5%</p></Card></div><Card title="每日解决与转人工趋势"><Empty /></Card></>}
    {tab === '解决率与体验' && <><Card title="各意图 AI 自主解决率"><Empty /></Card><Card title="转人工分析"><h3>转人工原因分布（一级标签）</h3><SimpleTable headers={['转人工原因', '次数', '占比']} rows={[["用户主动要求转人工", '1', '100.0%'], ['转人工', '1', '100.0%'], ['转人工-用户主动要求', '1', '100.0%'], ['转人工-ai能力', '0', '0.0%']]} /><h3 className="online-approval-title">转接前对话轮数分布</h3><Empty /></Card><Card title="体验指标"><div className="online-two-columns"><div><h3>响应时长</h3><div className="online-approval-grid"><Stat label="平均" value="5.3s" /><Stat label="P50" value="4.5s" /><Stat label="P90" value="7.9s" /><Stat label="P99" value="12.0s" /></div></div><div><h3>处理时长</h3><div className="online-approval-grid"><Stat label="平均" value="5.4s" /><Stat label="P50" value="4.5s" /><Stat label="P90" value="7.9s" /><Stat label="P99" value="12.1s" /></div></div></div><p>重复提问率　25.0% · 2 个会话存在重复提问</p></Card></>}
    {tab === '系统可用性' && <div className="online-two-columns online-report-panels"><Card title="系统可用率"><strong className="online-big-value">95.80%</strong><p>用户发消息 → Agent 正常响应</p></Card><Card title="工具调用可用率"><strong className="online-big-value">100.0%</strong><p>Agent 调用工具 → 正常完成</p></Card></div>}
{tab === '工具调用' && <><Card title="工具调用概览"><SimpleTable headers={['工具名称', '总调用', '成功', '失败', '平均耗时', '成功率']} rows={toolOverview} /></Card><ToolCallRecords start={range.start} end={range.end} version={version} calls={toolCalls} setCalls={setToolCalls} /><div className="online-two-columns online-chart-bottom"><Card title="调用失败列表"><div className="online-inline-filter"><span>意图</span><select aria-label="意图" value={intent} onChange={event => setIntent(event.target.value)}><option>全部</option><option>查询</option><option>转人工</option></select></div>{failureRows.length ? <SimpleTable headers={['调用时间', '工具名称', '错误信息', '会话 ID']} rows={failureRows} /> : <Empty />}</Card><Card title="审批监控"><div className="online-approval-grid"><Stat label="审批总量" value="0" /><Stat label="超时自动审核" value="0" note="占比 0.0%" /><Stat label="人工审批平均响应" value="0min" /><Stat label="审批通过率" value="0.0%" /></div><h3 className="online-approval-title">各工具审批情况</h3><Empty /></Card></div></>}
    {tab === '合规与风控' && <><Card title="护栏拦截统计"><div className="online-overview-grid"><Stat label="拦截总量" value="0" /><Stat label="输入护栏拦截" value="0" /><Stat label="输出护栏拦截" value="0" /><Stat label="拦截率" value="0.0%" note="占总交互量" /></div></Card><div className="online-two-columns online-report-panels"><Card title="输入护栏拦截"><Empty /></Card><Card title="输出护栏拦截"><Empty /></Card></div></>}
    {tab === '异常与失败' && <><Card title="异常状态统计"><div className="online-overview-grid"><Stat label="失败运行" value="2（8.3%）" /><Stat label="拦截运行" value="0（0%）" /><Stat label="运行总数" value="24" note="分母" /></div></Card><div className="online-two-columns online-report-panels"><Card title="失败节点分布"><p>end　1 次，占失败 100%</p></Card><Card title="失败工具分布"><Empty text="该时间范围内暂无失败记录" /></Card></div></>}
    {tab === '会话分析' && <><Card title="会话分析明细"><div className="online-inline-filter"><select aria-label="解决状态"><option>解决状态</option><option>已解决</option><option>未解决</option></select><select aria-label="未解决原因"><option>未解决原因</option><option>知识缺失</option><option>其它</option></select><select aria-label="是否创建工单"><option>是否创建工单</option><option>已创建</option><option>未创建</option></select></div><SimpleTable headers={['会话ID', '会话日期', '对话评分', '解决状态', '未解决原因', '是否创建工单', '工单信息完整度', '平均响应时长', '平均处理时长', '重复提问次数', '会话轮次', '用户语言', '分析依据']} rows={[["48251", '2026-12-04', '60', '未解决', '其它', '已创建', '60', '5.9s', '5.9s', '1', '3', '中文', '采购与 IM 渠道适配需求未得到实际处理'], ['48250', '2026-12-04', '60', '未解决', '知识缺失', '未创建', '-', '5.4s', '5.4s', '0', '1', '中文', '产品资料缺失，未能给出结论'], ['48050', '2026-12-04', '70', '已解决', '-', '未创建', '-', '3.5s', '3.5s', '1', '8', '中文', '产品功能咨询得到解答']]} /></Card><Card title="会话标签分析"><SimpleTable headers={['标签', '会话量', '会话数量', '会话占比']} rows={[["多轮对话", '', '5', '62.5%'], ['一轮对话', '', '3', '37.5%']]} /></Card><div className="online-two-columns online-report-panels"><Card title="会话评分分析"><Empty /></Card><Card title="会话解决率分析"><Empty /></Card></div><Card title="会话工单分析"><Empty /></Card></>}
  </main>;
}
