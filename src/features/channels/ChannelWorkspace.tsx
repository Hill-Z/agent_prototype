import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { CheckCheck, CircleAlert, Eye, FileText, Image as ImageIcon, Link2, List, MessageSquareText, MoreVertical, Paperclip, Pencil, Phone, Plus, Power, RefreshCw, Send, Settings2, ShieldCheck, Trash2, TriangleAlert, Unplug, Video } from 'lucide-react';
import { Modal } from '../../components/Modal';

type ChannelStatus = 'active' | 'pending' | 'error' | 'blocked' | 'inactive';
type ChannelType = 'webchat' | 'whatsapp' | 'facebook';
/* 界面按「一个渠道账号 + 一个智能体」一一对应呈现；底层仍是渠道与智能体的绑定关系，可后续扩展为多对多。 */
type Channel = { id: string; type: ChannelType; name: string; key: string; channelId: string; experienceUrl?: string; status: ChannelStatus; agentId: string | null };
type ChannelDraft = { type: ChannelType; name: string; key: string; channelId: string; experienceUrl: string; agentId: string | null };

const AGENT_OPTIONS = ['售后服务助手', '订单助手', '业务办理助手', '商品导购助手', '工单服务助手'];
const channelTypeLabel: Record<ChannelType, string> = { webchat: '网页插件', whatsapp: 'WhatsApp', facebook: 'Facebook' };
const statusLabel: Record<ChannelStatus, string> = { active: '已连接', pending: '待授权', error: '异常', blocked: '已停用', inactive: '未启用' };
const statusClass: Record<ChannelStatus, string> = { active: 'connected', pending: 'authorization', error: 'error', blocked: 'blocked', inactive: 'inactive' };

const initialChannels: Channel[] = [
  { id: 'webchat_001', type: 'webchat', name: '网页插件', key: 'whsec_9f3a...', channelId: 'web_001', experienceUrl: 'https://demo.udesk.cn/chat/web_001', status: 'active', agentId: '售后服务助手' },
  { id: 'whatsapp_sg_001', type: 'whatsapp', name: 'WhatsApp', key: 'whsec_4b8d...', channelId: 'wa_sg_01', status: 'active', agentId: '订单助手' },
  { id: 'facebook_apac_001', type: 'facebook', name: 'Facebook Messenger', key: 'whsec_2e5c...', channelId: 'fb_page_08', status: 'pending', agentId: '业务办理助手' }
];

function ChannelIcon({ id }: { id: ChannelType }) { return <span className={`channel-logo ${id}`}>{id === 'facebook' ? <strong>f</strong> : <MessageSquareText size={17} />}</span>; }

function ChannelCard({ channel, testing, onRename, onEdit, onTest, onToggleStatus, onPreview }: { channel: Channel; testing: boolean; onRename: (name: string) => void; onEdit: () => void; onTest: () => void; onToggleStatus: () => void; onPreview: () => void }) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(channel.name);
  const stopped = channel.status === 'blocked' || channel.status === 'inactive';
  const startRename = () => { setDraft(channel.name); setRenaming(true); };
  const commitRename = () => { setRenaming(false); const next = draft.trim(); if (next && next !== channel.name) onRename(next); };
  return <article className="channel-card">
    <header className="channel-card-head"><ChannelIcon id={channel.type} /><div>{renaming ? <input className="channel-card-rename" autoFocus value={draft} onChange={event => setDraft(event.target.value)} onBlur={commitRename} onKeyDown={event => { if (event.key === 'Enter') commitRename(); if (event.key === 'Escape') setRenaming(false); }} /> : <span className="channel-card-title"><strong>{channel.name}</strong><button title="重命名" onClick={startRename}><Pencil size={12} /></button></span>}<em className={`channel-card-status ${statusClass[channel.status]}`}>{statusLabel[channel.status]}</em></div></header>
    <div className="channel-card-meta">
      <span><em>渠道 Key</em><code>{channel.key}</code></span>
      <span><em>渠道 ID</em><code>{channel.channelId}</code></span>
      <span><em>体验链接</em>{channel.experienceUrl ? <a href={channel.experienceUrl} target="_blank" rel="noreferrer"><Link2 size={12} />{channel.experienceUrl}</a> : <i className="empty">未配置</i>}</span>
    </div>
    <div className="channel-card-agents">
      <em>绑定智能体</em>
      {channel.agentId ? <i className="bound">{channel.agentId}</i> : <><i className="empty">未绑定智能体</i><small>可在编辑里补充</small></>}
    </div>
    {channel.type === 'whatsapp' ? <button className="channel-card-preview-entry" onClick={onPreview}><Eye size={13} />消息能力与预览<em>2.2 全部 7 种类型</em></button> : null}
    <div className="channel-card-actions"><button onClick={onEdit}><Settings2 size={13} />编辑</button><button onClick={onTest} disabled={testing}><RefreshCw className={testing ? 'spin' : ''} size={13} />{testing ? '测试中' : '测试连接'}</button><button className={stopped ? 'enable' : 'danger'} onClick={onToggleStatus}>{stopped ? <Power size={13} /> : <Unplug size={13} />}{stopped ? '启用' : '停用'}</button></div>
  </article>;
}

/* ---------------------------------------------------------------------------
 * WhatsApp 卡片消息预览（需求文档 2.2 卡片类型 / 2.3 卡片消息预览 / 2.4 24 小时窗口）
 * 预览按当前编辑中的草稿实时渲染；超限项就地标注，标注内容与发送前校验的 violations[] 同源。
 * ------------------------------------------------------------------------- */

type WaCardKind = 'text' | 'image' | 'file' | 'buttons' | 'list' | 'cta' | 'template';
type WaButton = { id: string; title: string };
type WaRow = { id: string; title: string; description: string };
type WaSection = { title: string; rows: WaRow[] };
type WaTemplate = { name: string; language: string; category: 'utility' | 'marketing'; status: 'Approved' | 'Pending' | 'Rejected' | 'Paused'; header: string; body: string; footer: string; buttons: string[]; variables: string[] };
type WaViolation = { field: string; rule: string; limit: string; actual: string; index?: number; unit?: string };
type WaDraft = {
  header: string;
  body: string;
  footer: string;
  buttons: WaButton[];
  listButton: string;
  sections: WaSection[];
  cta: { displayText: string; url: string };
  media: { imageLink: string; imageMime: string; imageSizeMb: number; imageCaption: string; fileName: string; fileMime: string; fileSizeMb: number; fileCaption: string };
  templateName: string;
  variables: string[];
};

const WA_IMAGE_MIME = ['image/jpeg', 'image/png'];
const WA_FILE_MIME = ['text/plain', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'];
const WA_FALLBACK_TEMPLATE_ID = 'order_shipped_zh';

const WA_TEMPLATES: WaTemplate[] = [
  { name: 'order_shipped_zh', language: 'zh_CN', category: 'utility', status: 'Approved', header: '订单更新通知', body: '您好 {{1}}，您的订单 {{2}} 已于 {{3}} 发出，预计 {{4}} 前送达。', footer: 'Udesk 商家服务 · 回复「退订」不再接收通知', buttons: ['查看订单', '联系客服'], variables: ['客户姓名', '订单号', '发货时间', '预计送达时间'] },
  { name: 'delivery_reminder_zh', language: 'zh_CN', category: 'utility', status: 'Pending', header: '预约提醒', body: '您好 {{1}}，您的预约 {{2}} 将于 {{3}} 开始，请提前 10 分钟到达门店。', footer: 'Udesk 商家服务', buttons: [], variables: ['客户姓名', '预约单号', '预约时间'] },
  { name: 'spring_promo_zh', language: 'zh_CN', category: 'marketing', status: 'Rejected', header: '春季大促', body: '{{1}}，春季大促已经开始，全场 {{2}} 折起，活动截止 {{3}}。', footer: '回复「退订」不再接收营销消息', buttons: ['立即选购'], variables: ['客户姓名', '折扣', '截止时间'] }
];

const WA_KINDS: Record<WaCardKind, { label: string; official: string; limit: string; usage: string; note: string }> = {
  text: {
    label: '文本',
    official: 'text',
    limit: 'body ≤4096 字符',
    usage: '不指定形态时的默认发送方式，卡片原有类型继续可用。',
    note: '文本、图片、文件是基础气泡，下面四种形态都建立在文本气泡之上。'
  },
  image: {
    label: '图片',
    official: 'image',
    limit: '仅 image/jpeg、image/png，image/webp 一律拒绝（131053）；≤5 MB，caption ≤1024 字符',
    usage: '需要把商品图、打包照、凭证图直接发到会话里时使用。',
    note: 'image.link 与 image.id 二选一，示例用 link。'
  },
  file: {
    label: '文件',
    official: 'document',
    limit: 'txt / pdf / word / excel / ppt；≤100 MB，caption ≤1024 字符',
    usage: '发票、合同、对账单等需要留档的附件走文件气泡。',
    note: 'document.link 与 document.id 二选一，文件名由 document.filename 指定。'
  },
  buttons: {
    label: '文本 + 回复按钮',
    official: 'interactive · type = "button"',
    limit: '最多 3 个，标题 ≤20 字符（不可空、不可重复、支持 emoji 不支持 markdown），id ≤256；body ≤1024、header / footer ≤60',
    usage: '选项在 3 个以内时使用，客户点一下按钮，按钮标题就作为一条用户消息回传。',
    note: 'interactive.type 是 button，每个按钮自己的 type 才是 reply；button_reply 是入站回传值。'
  },
  list: {
    label: '文本 + 列表',
    official: 'interactive · type = "list"',
    limit: '全部 section 合计 ≤10 行；row.title ≤24、row.description ≤72、row.id ≤200、section.title ≤24、菜单按钮 ≤20；body ≤1024',
    usage: '选项超过 3 个时使用，客户点「选择」后从底部面板里挑一行，同样以文字回传。',
    note: '每个 section 的 rows 合计计入 10 行上限，示例当前行数在下方实时计算。'
  },
  cta: {
    label: 'CTA 链接按钮',
    official: 'interactive · type = "cta_url"',
    limit: '只有 1 个按钮，display_text ≤20 字符，URL 必须 HTTPS 且仅 Latin 字符；body ≤1024',
    usage: '需要客户跳转到外部页面（订单详情、支付、官网）时使用，点击不回传任何消息。',
    note: 'cta_url 未查到 Meta 官方 beta / GA 公告，上线前必须确认目标 WABA 是否被灰度。'
  },
  template: {
    label: '模板消息',
    official: 'template',
    limit: '需提前提交审批，不能临场生成；变量个数 / 顺序 / 类型必须与模板定义完全一致（否则 132000）；窗口外唯一可发的形态',
    usage: '用于订单更新、发货提醒、预约确认等系统主动触发的通知。',
    note: '模板正文不落库，也不在这里编辑——审批过的模板才能选，正文按 template.name + components[] 传值。'
  }
};

const WA_KIND_ORDER: WaCardKind[] = ['text', 'image', 'file', 'buttons', 'list', 'cta', 'template'];

const WA_DEFAULT_DRAFT: WaDraft = {
  header: '',
  body: '您好，您的订单 #A10086 已发货，预计明天 18:00 前送达。需要我帮您做什么？',
  footer: '',
  buttons: [
    { id: 'track_order', title: '查询物流' },
    { id: 'change_address', title: '修改收货地址' },
    { id: 'handoff_agent', title: '修改收货地址并指定配送时间段与配送员联系方式及发票抬头信息并提醒签收' }
  ],
  listButton: '选择',
  sections: [{
    title: '请选择您要办理的业务',
    rows: [
      { id: 'order_query', title: '订单查询', description: '查看订单状态与物流进度' },
      { id: 'change_address', title: '修改收货地址', description: '发货前可自助修改，发货后需转人工' },
      { id: 'refund', title: '申请退款', description: '提交退款申请并查看处理进度' },
      { id: 'invoice', title: '发票与报销', description: '补开发票、下载电子发票' },
      { id: 'handoff', title: '转人工客服', description: '工作日 9:00–21:00 人工在线' }
    ]
  }],
  cta: { displayText: '查看订单详情', url: 'https://demo.udesk.cn/orders/A10086' },
  media: {
    imageLink: 'https://cdn.udesk.cn/orders/A10086/packing.jpg',
    imageMime: 'image/jpeg',
    imageSizeMb: 1.2,
    imageCaption: '这是您订单的打包照片',
    fileName: 'invoice_A10086.pdf',
    fileMime: 'application/pdf',
    fileSizeMb: 0.4,
    fileCaption: '电子发票已开具，请查收'
  },
  templateName: 'order_shipped_zh',
  variables: ['王女士', '#A10086', '今天 14:20', '明天 18:00']
};

/* 内置示例带一处超限：第 3 个按钮标题 34 / 20 字符，用来演示「就地标注」而不是发出去才报错。 */
const WA_OVER_DRAFT: WaDraft = {
  ...WA_DEFAULT_DRAFT,
  buttons: [
    { id: 'track_order', title: '查询物流' },
    { id: 'change_address', title: '修改收货地址' },
    { id: 'handoff_agent', title: '修改收货地址并指定配送时间段与配送员联系方式及发票抬头信息并提醒签收' },
    { id: 'retry_delivery', title: '改约配送时间' }
  ],
  sections: [{
    title: '请选择您要办理的业务',
    rows: [
      { id: 'order_query', title: '订单查询', description: '查看订单状态与物流进度' },
      { id: 'change_address', title: '修改收货地址', description: '发货前可自助修改，发货后需转人工' },
      { id: 'refund', title: '申请退款', description: '提交退款申请并查看处理进度' },
      { id: 'invoice', title: '发票与报销', description: '补开发票、下载电子发票' },
      { id: 'handoff', title: '转人工客服', description: '工作日 9:00–21:00 人工在线' },
      { id: 'reschedule', title: '改约配送时间', description: '选择新的送达时间段' },
      { id: 'packing', title: '换包装', description: '礼品包装、去价格标签' },
      { id: 'gift_note', title: '代写贺卡', description: '最多 50 字，随包裹寄出' },
      { id: 'subscribe', title: '订阅到货提醒', description: '缺货商品到货后通知' },
      { id: 'coupon', title: '领取优惠券', description: '查看当前可用的满减券' },
      { id: 'repair', title: '申请维修', description: '提交维修申请并预约上门' }
    ]
  }],
  cta: { displayText: '查看订单详情并核对收货信息', url: 'http://demo.udesk.cn/orders/A10086' },
  variables: ['王女士', '#A10086', '今天 14:20']
};

const WA_FIELD_LABEL: Record<string, string> = {
  'text.body': '正文',
  'image.link': '图片 link',
  'image.mime_type': '图片格式',
  'image.caption': '图片 caption',
  'document.link': '文件 link',
  'document.filename': '文件名',
  'document.caption': '文件 caption',
  'interactive.header': 'header',
  'interactive.body': 'body',
  'interactive.footer': 'footer',
  'interactive.action.buttons': '按钮个数',
  'interactive.action.buttons[].reply.title': '按钮标题',
  'interactive.action.buttons[].reply.id': '按钮 id',
  'interactive.action.button': '菜单按钮',
  'interactive.action.sections[].title': 'section 标题',
  'interactive.action.sections[].rows': '列表合计行数',
  'interactive.action.sections[].rows[].title': 'row 标题',
  'interactive.action.sections[].rows[].description': 'row 描述',
  'interactive.action.sections[].rows[].id': 'row id',
  'interactive.action.parameters.display_text': 'display_text',
  'interactive.action.parameters.url': 'URL',
  'template.name': '模板名',
  'template.language.code': '模板语言',
  'template.status': '模板审批状态',
  'template.components': '模板变量个数'
};

const charLen = (value: string) => [...value].length;

function violationText(item: WaViolation) {
  const at = item.index === undefined ? '' : `第 ${item.index + 1} 个`;
  const label = WA_FIELD_LABEL[item.field] ?? item.field;
  const unit = item.unit ? ` ${item.unit}` : '';
  return `${at}${label} ${item.actual} / ${item.limit}${unit}`;
}

/* 与发送前校验同源：同一个校验器、同一份限制值，逐项给出 field / rule / limit / actual / index。 */
function collectViolations(kind: WaCardKind, draft: WaDraft, template: WaTemplate): WaViolation[] {
  const items: WaViolation[] = [];
  const add = (field: string, rule: string, limit: string, actual: string, index?: number, unit?: string) => items.push({ field, rule, limit, actual, index, unit });
  const over = (value: string, limit: number) => charLen(value) > limit;
  if (kind === 'text' && over(draft.body, 4096)) add('text.body', 'max_length', '4096', String(charLen(draft.body)), undefined, '字符');
  if (kind === 'image') {
    if (!WA_IMAGE_MIME.includes(draft.media.imageMime)) add('image.mime_type', 'allowed_types', 'image/jpeg、image/png', draft.media.imageMime);
    if (draft.media.imageSizeMb > 5) add('image.link', 'max_size', '5', String(draft.media.imageSizeMb), undefined, 'MB');
    if (over(draft.media.imageCaption, 1024)) add('image.caption', 'max_length', '1024', String(charLen(draft.media.imageCaption)), undefined, '字符');
  }
  if (kind === 'file') {
    if (!WA_FILE_MIME.includes(draft.media.fileMime)) add('document.filename', 'allowed_types', 'txt / pdf / word / excel / ppt', draft.media.fileMime);
    if (draft.media.fileSizeMb > 100) add('document.link', 'max_size', '100', String(draft.media.fileSizeMb), undefined, 'MB');
    if (over(draft.media.fileCaption, 1024)) add('document.caption', 'max_length', '1024', String(charLen(draft.media.fileCaption)), undefined, '字符');
  }
  if (kind === 'buttons') {
    if (draft.buttons.length > 3) add('interactive.action.buttons', 'max_items', '3', String(draft.buttons.length), undefined, '个');
    const seen = new Set<string>();
    draft.buttons.forEach((button, index) => {
      if (!button.title.trim()) add('interactive.action.buttons[].reply.title', 'required', '1', '0', index, '字符');
      if (over(button.title, 20)) add('interactive.action.buttons[].reply.title', 'max_length', '20', String(charLen(button.title)), index, '字符');
      const key = button.title.trim();
      if (key && seen.has(key)) add('interactive.action.buttons[].reply.title', 'unique', '1', '2', index, '次');
      if (key) seen.add(key);
      if (over(button.id, 256)) add('interactive.action.buttons[].reply.id', 'max_length', '256', String(charLen(button.id)), index, '字符');
    });
    if (over(draft.body, 1024)) add('interactive.body', 'max_length', '1024', String(charLen(draft.body)), undefined, '字符');
    if (over(draft.header, 60)) add('interactive.header', 'max_length', '60', String(charLen(draft.header)), undefined, '字符');
    if (over(draft.footer, 60)) add('interactive.footer', 'max_length', '60', String(charLen(draft.footer)), undefined, '字符');
  }
  if (kind === 'list') {
    const rows = draft.sections.reduce((sum, section) => sum + section.rows.length, 0);
    if (rows > 10) add('interactive.action.sections[].rows', 'max_total_items', '10', String(rows), undefined, '行');
    if (over(draft.listButton, 20)) add('interactive.action.button', 'max_length', '20', String(charLen(draft.listButton)), undefined, '字符');
    if (over(draft.body, 1024)) add('interactive.body', 'max_length', '1024', String(charLen(draft.body)), undefined, '字符');
    draft.sections.forEach((section, sectionIndex) => {
      if (over(section.title, 24)) add('interactive.action.sections[].title', 'max_length', '24', String(charLen(section.title)), sectionIndex, '字符');
      section.rows.forEach((row, index) => {
        if (over(row.title, 24)) add('interactive.action.sections[].rows[].title', 'max_length', '24', String(charLen(row.title)), index, '字符');
        if (over(row.description, 72)) add('interactive.action.sections[].rows[].description', 'max_length', '72', String(charLen(row.description)), index, '字符');
        if (over(row.id, 200)) add('interactive.action.sections[].rows[].id', 'max_length', '200', String(charLen(row.id)), index, '字符');
      });
    });
  }
  if (kind === 'cta') {
    if (charLen(draft.cta.displayText) > 20) add('interactive.action.parameters.display_text', 'max_length', '20', String(charLen(draft.cta.displayText)), undefined, '字符');
    if (!/^https:\/\//.test(draft.cta.url)) add('interactive.action.parameters.url', 'https_required', 'HTTPS', draft.cta.url || '空');
    else if (!/^[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+$/.test(draft.cta.url)) add('interactive.action.parameters.url', 'latin_only', 'Latin 字符', '含非 Latin 字符');
    if (over(draft.body, 1024)) add('interactive.body', 'max_length', '1024', String(charLen(draft.body)), undefined, '字符');
  }
  if (kind === 'template') {
    if (template.status !== 'Approved') add('template.status', 'must_be_approved', 'Approved', template.status);
    if (draft.variables.length !== template.variables.length) add('template.components', 'variable_match', String(template.variables.length), String(draft.variables.length), undefined, '个');
  }
  return items;
}

function WaCounter({ used, limit, unit, over }: { used: number; limit: number; unit: string; over: boolean }) {
  return <em className={over ? 'over' : undefined}>已用 {used} / {limit} {unit}</em>;
}

function WaOverMark({ item }: { item?: WaViolation }) {
  if (!item) return null;
  return <em className="wa-preview-over"><TriangleAlert size={11} />{violationText(item)}</em>;
}

function WaChat({ children, note }: { children: ReactNode; note?: string }) {
  return <section className="wa-preview-phone">
    <header className="wa-preview-phone-head">
      <span className="wa-preview-avatar"><MessageSquareText size={15} /></span>
      <div><strong>Udesk 商家服务</strong><small>企业账号 · 在线</small></div>
      <span className="wa-preview-head-tools"><Video size={15} /><Phone size={14} /><MoreVertical size={15} /></span>
    </header>
    <div className="wa-preview-chat">{children}</div>
    <footer className="wa-preview-composer"><span className="wa-preview-composer-input">输入消息</span><Paperclip size={14} /><span className="wa-preview-send"><Send size={13} /></span></footer>
    {note ? <p className="wa-preview-composer-note"><ShieldCheck size={11} />{note}</p> : null}
  </section>;
}

const WA_PREVIEW_DISCLAIMER = '裁剪示意：预览不发起真实发送、不消耗回复窗口、不落发送记录；输入框与发送按钮仅用于还原真机版式，不可操作。';

function WaTemplateMeta({ template }: { template: WaTemplate }) {
  return <div className="wa-preview-template-meta">
    <div><em>模板名</em><code>{template.name}</code></div>
    <div><em>语言</em><code>{template.language}</code></div>
    <div><em>分类</em><span className={`wa-preview-tag ${template.category === 'utility' ? 'ok' : 'warn'}`}>{template.category}</span><small>{template.category === 'utility' ? '窗口内免费' : '始终计费'}</small></div>
    <div><em>审批状态</em><span className={`wa-preview-tag ${template.status === 'Approved' ? 'ok' : 'blocked'}`}>{template.status}</span>{template.status === 'Approved' ? null : <small className="wa-preview-blocked">不可发</small>}</div>
    <div className="wa-preview-tags"><span className="wa-preview-tag info">窗口外唯一可发的形态</span><span className="wa-preview-tag warn">需要提前审批</span></div>
  </div>;
}

function WaMessagePreview({ kind, draft, template, violations, rejected, fallback }: { kind: WaCardKind; draft: WaDraft; template: WaTemplate; violations: WaViolation[]; rejected: boolean; fallback: WaTemplate }) {
  const at = (field: string, index?: number) => violations.find(item => item.field === field && item.index === index);
  if (rejected) return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <em className="wa-preview-window-badge closed">客服窗口已关闭 · 131047 自由格式被拒收</em>
    <div className="wa-preview-blocked-card">
      <header><TriangleAlert size={13} />拒绝并转人工</header>
      <p>卡片未配置 <code>template_fallback_id</code>，没有可换发的已审批模板，按 <code>TEMPLATE_FALLBACK_MISSING</code> 拒绝并转人工。</p>
      <footer>{WA_KINDS[kind].label} · 不降级成纯文本，类型与超限项照常展示</footer>
    </div>
  </WaChat>;
  if (kind === 'buttons') return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <div className="wa-preview-bubble in">
      {draft.header ? <header className="wa-preview-bubble-head">{draft.header}</header> : null}
      <p>{draft.body}</p>
      <WaOverMark item={at('interactive.body')} />
      <div className="wa-preview-buttons">
        {draft.buttons.map((button, index) => <span className="wa-preview-button-slot" key={index}>
          <span className={`wa-preview-button${at('interactive.action.buttons[].reply.title', index) ? ' over' : ''}`}>{button.title || '（标题不可空）'}</span>
          <WaOverMark item={at('interactive.action.buttons[].reply.title', index)} />
        </span>)}
        <WaOverMark item={at('interactive.action.buttons')} />
      </div>
      {draft.footer ? <span className="wa-preview-template-footer">{draft.footer}</span> : null}
      <WaOverMark item={at('interactive.footer')} />
      <span className="wa-preview-meta">10:24</span>
    </div>
    <div className="wa-preview-bubble out"><p>查询物流</p><span className="wa-preview-meta">10:25<CheckCheck size={12} /></span></div>
  </WaChat>;
  if (kind === 'list') {
    const rows = draft.sections.reduce((sum, section) => sum + section.rows.length, 0);
    return <WaChat note={WA_PREVIEW_DISCLAIMER}>
      <div className="wa-preview-bubble in">
        <p>{draft.body}</p>
        <div className="wa-preview-buttons"><span className={`wa-preview-button${at('interactive.action.button') ? ' over' : ''}`}><List size={12} />{draft.listButton || '（菜单按钮不可空）'}</span><WaOverMark item={at('interactive.action.button')} /></div>
        <WaOverMark item={at('interactive.body')} />
        <span className="wa-preview-meta">10:24</span>
      </div>
      <em className="wa-preview-sheet-hint">点「{draft.listButton || '选择'}」后展开的列表面板</em>
      <div className="wa-preview-sheet">
        {draft.sections.map((section, sectionIndex) => <div key={sectionIndex}>
          <header className={at('interactive.action.sections[].title', sectionIndex) ? 'over' : undefined}>{section.title || '（section 标题不可空）'}</header>
          <WaOverMark item={at('interactive.action.sections[].title', sectionIndex)} />
          <ul>
            {section.rows.map((row, index) => <li className={at('interactive.action.sections[].rows[].title', index) || at('interactive.action.sections[].rows[].description', index) ? 'over' : undefined} key={index}>
              <strong>{row.title || '（row.title 不可空）'}</strong>
              <small>{row.description}</small>
              <WaOverMark item={at('interactive.action.sections[].rows[].title', index)} />
              <WaOverMark item={at('interactive.action.sections[].rows[].description', index)} />
            </li>)}
          </ul>
        </div>)}
        <footer className={rows > 10 ? 'over' : undefined}>共 {rows} 行 · 合计上限 10 行{rows > 10 ? ` · 超出 ${rows - 10} 行` : ''}</footer>
        <WaOverMark item={at('interactive.action.sections[].rows')} />
      </div>
    </WaChat>;
  }
  if (kind === 'cta') return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <div className="wa-preview-bubble in">
      <p>{draft.body}</p>
      <WaOverMark item={at('interactive.body')} />
      <div className="wa-preview-buttons"><span className={`wa-preview-button${at('interactive.action.parameters.display_text') || at('interactive.action.parameters.url') ? ' over' : ''}`}><Link2 size={12} />{draft.cta.displayText || '（display_text 不可空）'}</span><small className="wa-preview-url">{draft.cta.url}</small><WaOverMark item={at('interactive.action.parameters.display_text')} /><WaOverMark item={at('interactive.action.parameters.url')} /></div>
      <span className="wa-preview-meta">10:24</span>
    </div>
  </WaChat>;
  if (kind === 'image') return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <div className="wa-preview-bubble in">
      <div className="wa-preview-media-thumb"><ImageIcon size={20} /><span>{draft.media.imageMime} · {draft.media.imageSizeMb} MB</span></div>
      <WaOverMark item={at('image.mime_type')} />
      <WaOverMark item={at('image.link')} />
      {draft.media.imageCaption ? <p className="wa-preview-media-caption">{draft.media.imageCaption}</p> : null}
      <WaOverMark item={at('image.caption')} />
      <span className="wa-preview-url-line">{draft.media.imageLink}</span>
      <span className="wa-preview-meta">10:24</span>
    </div>
  </WaChat>;
  if (kind === 'file') return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <div className="wa-preview-bubble in">
      <div className="wa-preview-file"><span className="wa-preview-file-icon"><FileText size={15} /></span><div><strong>{draft.media.fileName}</strong><small>{draft.media.fileMime} · {draft.media.fileSizeMb} MB</small></div></div>
      <WaOverMark item={at('document.filename')} />
      <WaOverMark item={at('document.link')} />
      {draft.media.fileCaption ? <p className="wa-preview-media-caption">{draft.media.fileCaption}</p> : null}
      <WaOverMark item={at('document.caption')} />
      <span className="wa-preview-meta">10:24</span>
    </div>
  </WaChat>;
  if (kind === 'template') return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <em className="wa-preview-window-badge">模板消息 · 窗口外唯一可发送的形态</em>
    <WaTemplateMeta template={template} />
    {template.status === 'Approved' ? null : <em className="wa-preview-blocked-banner">审批状态为 {template.status} · 不可发（只进同步列表，不进「窗口外可用列表」）</em>}
    <div className="wa-preview-bubble in template">
      <header className="wa-preview-template-head">{template.header}</header>
      <p>{template.body}</p>
      <span className="wa-preview-template-footer">{template.footer}</span>
      {template.buttons.length ? <div className="wa-preview-buttons">{template.buttons.map(button => <span className="wa-preview-button" key={button}>{button}</span>)}</div> : null}
      <span className="wa-preview-meta">10:24</span>
    </div>
    {violations.length ? <div className="wa-preview-var-list">{violations.map((item, index) => <WaOverMark item={item} key={index} />)}</div> : null}
  </WaChat>;
  return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <div className="wa-preview-bubble in"><p>{draft.body}</p><WaOverMark item={at('text.body')} /><span className="wa-preview-meta">10:24</span></div>
  </WaChat>;
}

function WaFallbackPreview({ template }: { template: WaTemplate }) {
  return <WaChat note={WA_PREVIEW_DISCLAIMER}>
    <em className="wa-preview-window-badge closed">客服窗口已关闭 · 131047 自由格式被拒收</em>
    <em className="wa-preview-window-badge">已换发 template_fallback_id = {template.name}（{template.status}）</em>
    <div className="wa-preview-bubble in template">
      <header className="wa-preview-template-head">{template.header}</header>
      <p>{template.body}</p>
      <span className="wa-preview-template-footer">{template.footer}</span>
      {template.buttons.length ? <div className="wa-preview-buttons">{template.buttons.map(button => <span className="wa-preview-button" key={button}>{button}</span>)}</div> : null}
      <span className="wa-preview-meta">10:24</span>
    </div>
  </WaChat>;
}

function WhatsAppPreviewModal({ close }: { close: () => void }) {
  const [kind, setKind] = useState<WaCardKind>('buttons');
  const [draft, setDraft] = useState<WaDraft>(WA_DEFAULT_DRAFT);
  const [windowState, setWindowState] = useState<'open' | 'closed'>('open');
  const [fallbackReady, setFallbackReady] = useState(true);
  const meta = WA_KINDS[kind];
  const template = WA_TEMPLATES.find(item => item.name === draft.templateName) ?? WA_TEMPLATES[0];
  const fallback = WA_TEMPLATES.find(item => item.name === WA_FALLBACK_TEMPLATE_ID) ?? WA_TEMPLATES[0];
  const violations = useMemo(() => collectViolations(kind, draft, template), [kind, draft, template]);
  const patch = (changes: Partial<WaDraft>) => setDraft(current => ({ ...current, ...changes }));
  const outside = windowState === 'closed';
  const degraded = outside && kind !== 'template';
  const rejected = degraded && !fallbackReady;
  const at = (field: string, index?: number) => violations.find(item => item.field === field && item.index === index);
  const blocked = template.status !== 'Approved';
  const listRows = draft.sections.reduce((sum, section) => sum + section.rows.length, 0);

  const editor = () => {
    if (kind === 'text') return <div className="wa-preview-field">
      <span>text.body<WaCounter used={charLen(draft.body)} limit={4096} unit="字符" over={charLen(draft.body) > 4096} /></span>
      <textarea value={draft.body} onChange={event => patch({ body: event.target.value })} />
    </div>;
    if (kind === 'image' || kind === 'file') {
      const isImage = kind === 'image';
      const mime = isImage ? draft.media.imageMime : draft.media.fileMime;
      const size = isImage ? draft.media.imageSizeMb : draft.media.fileSizeMb;
      const caption = isImage ? draft.media.imageCaption : draft.media.fileCaption;
      const mimeOptions = isImage ? ['image/jpeg', 'image/png', 'image/webp'] : ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint', 'video/mp4'];
      const setMedia = (changes: Partial<WaDraft['media']>) => patch({ media: { ...draft.media, ...changes } });
      return <>
        <div className="wa-preview-field">
          <span>{isImage ? 'image.link' : 'document.filename'}</span>
          {isImage
            ? <input value={draft.media.imageLink} onChange={event => setMedia({ imageLink: event.target.value })} placeholder="https://" />
            : <input value={draft.media.fileName} onChange={event => setMedia({ fileName: event.target.value })} placeholder="invoice_A10086.pdf" />}
        </div>
        <div className="wa-preview-grid2">
          <div className="wa-preview-field">
            <span>{isImage ? 'image.mime_type' : 'document.mime_type'}</span>
            <select value={mime} onChange={event => setMedia(isImage ? { imageMime: event.target.value } : { fileMime: event.target.value })}>{mimeOptions.map(option => <option key={option} value={option}>{option}</option>)}</select>
          </div>
          <div className="wa-preview-field">
            <span>文件大小 (MB)<WaCounter used={size} limit={isImage ? 5 : 100} unit="MB" over={size > (isImage ? 5 : 100)} /></span>
            <input type="number" min={0} step={0.1} value={size} onChange={event => setMedia(isImage ? { imageSizeMb: Number(event.target.value) } : { fileSizeMb: Number(event.target.value) })} />
          </div>
        </div>
        <div className="wa-preview-field">
          <span>caption<WaCounter used={charLen(caption)} limit={1024} unit="字符" over={charLen(caption) > 1024} /></span>
          <textarea value={caption} onChange={event => setMedia(isImage ? { imageCaption: event.target.value } : { fileCaption: event.target.value })} />
        </div>
      </>;
    }
    if (kind === 'buttons') return <>
      {['header', 'footer'].map(field => <div className="wa-preview-field" key={field}>
        <span>interactive.{field}<WaCounter used={charLen(field === 'header' ? draft.header : draft.footer)} limit={60} unit="字符" over={charLen(field === 'header' ? draft.header : draft.footer) > 60} /></span>
        <input value={field === 'header' ? draft.header : draft.footer} onChange={event => patch(field === 'header' ? { header: event.target.value } : { footer: event.target.value })} placeholder="可留空；header / footer 单独占位" />
      </div>)}
      <div className="wa-preview-field">
        <span>interactive.body<WaCounter used={charLen(draft.body)} limit={1024} unit="字符" over={charLen(draft.body) > 1024} /></span>
        <textarea value={draft.body} onChange={event => patch({ body: event.target.value })} />
      </div>
      <div className="wa-preview-rows">
        {draft.buttons.map((button, index) => <div className={`wa-preview-row${at('interactive.action.buttons[].reply.title', index) ? ' over' : ''}`} key={index}>
          <div className="wa-preview-row-head">
            <span>按钮 {index + 1}</span>
            <WaOverMark item={at('interactive.action.buttons[].reply.title', index)} />
            <button onClick={() => patch({ buttons: draft.buttons.filter((_, position) => position !== index) })} title="删除按钮"><Trash2 size={12} /></button>
          </div>
          <div className="wa-preview-grid2">
            <div className="wa-preview-field">
              <span>reply.title<WaCounter used={charLen(button.title)} limit={20} unit="字符" over={charLen(button.title) > 20} /></span>
              <input value={button.title} onChange={event => patch({ buttons: draft.buttons.map((item, position) => position === index ? { ...item, title: event.target.value } : item) })} />
            </div>
            <div className="wa-preview-field">
              <span>reply.id<WaCounter used={charLen(button.id)} limit={256} unit="字符" over={charLen(button.id) > 256} /></span>
              <input value={button.id} onChange={event => patch({ buttons: draft.buttons.map((item, position) => position === index ? { ...item, id: event.target.value } : item) })} />
            </div>
          </div>
        </div>)}
        <button className="wa-preview-add" onClick={() => patch({ buttons: [...draft.buttons, { id: `button_${draft.buttons.length + 1}`, title: '' }] })}>+ 添加按钮</button>
        <em className={`wa-preview-rows-note${draft.buttons.length > 3 ? ' over' : ''}`}>当前 {draft.buttons.length} 个 · 上限 3 个 · id 不可重复、标题不可空</em>
      </div>
    </>;
    if (kind === 'list') return <>
      <div className="wa-preview-field">
        <span>interactive.body<WaCounter used={charLen(draft.body)} limit={1024} unit="字符" over={charLen(draft.body) > 1024} /></span>
        <textarea value={draft.body} onChange={event => patch({ body: event.target.value })} />
      </div>
      <div className="wa-preview-field">
        <span>action.button（菜单按钮）<WaCounter used={charLen(draft.listButton)} limit={20} unit="字符" over={charLen(draft.listButton) > 20} /></span>
        <input value={draft.listButton} onChange={event => patch({ listButton: event.target.value })} />
      </div>
      <div className="wa-preview-rows">
        {draft.sections.map((section, sectionIndex) => <div className={`wa-preview-row${at('interactive.action.sections[].title', sectionIndex) ? ' over' : ''}`} key={sectionIndex}>
          <div className="wa-preview-row-head">
            <span>section {sectionIndex + 1}</span>
            <WaOverMark item={at('interactive.action.sections[].title', sectionIndex)} />
            <button onClick={() => patch({ sections: draft.sections.filter((_, position) => position !== sectionIndex) })} title="删除 section"><Trash2 size={12} /></button>
          </div>
          <div className="wa-preview-field">
            <span>section.title<WaCounter used={charLen(section.title)} limit={24} unit="字符" over={charLen(section.title) > 24} /></span>
            <input value={section.title} onChange={event => patch({ sections: draft.sections.map((item, position) => position === sectionIndex ? { ...item, title: event.target.value } : item) })} />
          </div>
          {section.rows.map((row, index) => <div className={`wa-preview-row${at('interactive.action.sections[].rows[].title', index) ? ' over' : ''}`} key={index}>
            <div className="wa-preview-row-head">
              <span>row {index + 1}</span>
              <WaOverMark item={at('interactive.action.sections[].rows[].title', index)} />
              <button onClick={() => patch({ sections: draft.sections.map((item, position) => position === sectionIndex ? { ...item, rows: item.rows.filter((_, rowPosition) => rowPosition !== index) } : item) })} title="删除行"><Trash2 size={12} /></button>
            </div>
            <div className="wa-preview-grid2">
              <div className="wa-preview-field">
                <span>row.title<WaCounter used={charLen(row.title)} limit={24} unit="字符" over={charLen(row.title) > 24} /></span>
                <input value={row.title} onChange={event => patch({ sections: draft.sections.map((item, position) => position === sectionIndex ? { ...item, rows: item.rows.map((target, rowPosition) => rowPosition === index ? { ...target, title: event.target.value } : target) } : item) })} />
              </div>
              <div className="wa-preview-field">
                <span>row.description<WaCounter used={charLen(row.description)} limit={72} unit="字符" over={charLen(row.description) > 72} /></span>
                <input value={row.description} onChange={event => patch({ sections: draft.sections.map((item, position) => position === sectionIndex ? { ...item, rows: item.rows.map((target, rowPosition) => rowPosition === index ? { ...target, description: event.target.value } : target) } : item) })} />
              </div>
            </div>
          </div>)}
          <button className="wa-preview-add" onClick={() => patch({ sections: draft.sections.map((item, position) => position === sectionIndex ? { ...item, rows: [...item.rows, { id: `row_${item.rows.length + 1}`, title: '', description: '' }] } : item) })}>+ 添加行</button>
        </div>)}
        <button className="wa-preview-add" onClick={() => patch({ sections: [...draft.sections, { title: '', rows: [] }] })}>+ 添加 section</button>
        <em className={`wa-preview-rows-note${listRows > 10 ? ' over' : ''}`}>全部 section 合计 {listRows} 行 · 上限 10 行{listRows > 10 ? ` · 超出 ${listRows - 10} 行` : ''}</em>
      </div>
    </>;
    if (kind === 'cta') return <>
      <div className="wa-preview-field">
        <span>interactive.body<WaCounter used={charLen(draft.body)} limit={1024} unit="字符" over={charLen(draft.body) > 1024} /></span>
        <textarea value={draft.body} onChange={event => patch({ body: event.target.value })} />
      </div>
      <div className="wa-preview-field">
        <span>action.parameters.display_text<WaCounter used={charLen(draft.cta.displayText)} limit={20} unit="字符" over={charLen(draft.cta.displayText) > 20} /></span>
        <input value={draft.cta.displayText} onChange={event => patch({ cta: { ...draft.cta, displayText: event.target.value } })} />
      </div>
      <div className="wa-preview-field">
        <span>action.parameters.url<em className={/^https:\/\//.test(draft.cta.url) ? undefined : 'over'}>{/^https:\/\//.test(draft.cta.url) ? 'HTTPS 已满足' : '必须是 HTTPS'}</em></span>
        <input value={draft.cta.url} onChange={event => patch({ cta: { ...draft.cta, url: event.target.value } })} placeholder="https://" />
      </div>
      <div className="wa-preview-rows">
        <em className="wa-preview-rows-note">CTA 只有 1 个按钮，不可增删；混用 postback 与 open_url 会被直接拒绝，超限不截断。</em>
      </div>
    </>;
    return <>
      <div className="wa-preview-field">
        <span>template.name（只能选已同步的模板）</span>
        <select value={draft.templateName} onChange={event => { const next = WA_TEMPLATES.find(item => item.name === event.target.value) ?? WA_TEMPLATES[0]; patch({ templateName: next.name, variables: next.variables.map((_, index) => draft.variables[index] ?? '') }); }}>
          {WA_TEMPLATES.map(item => <option key={item.name} value={item.name}>{item.name} · {item.language} · {item.category} · {item.status}{item.status === 'Approved' ? '' : '（不可发）'}</option>)}
        </select>
      </div>
      <div className="wa-preview-field">
        <span>template.language.code</span>
        <input value={template.language} readOnly />
      </div>
      <div className="wa-preview-rows">
        {template.variables.map((label, index) => <div className="wa-preview-row" key={index}>
          <div className="wa-preview-row-head"><span>{'{{'}{index + 1}{'}}'} · {label}</span><em>{draft.variables[index] ? '' : '未填'}</em></div>
          <input value={draft.variables[index] ?? ''} onChange={event => patch({ variables: template.variables.map((_, position) => position === index ? event.target.value : (draft.variables[position] ?? '')) })} placeholder={`变量 ${index + 1} 的值`} />
        </div>)}
        <em className={`wa-preview-rows-note${draft.variables.length === template.variables.length ? '' : ' over'}`}>填写 {draft.variables.length} 个 · 模板定义 {template.variables.length} 个 · 个数 / 顺序 / 类型必须与定义完全一致</em>
      </div>
      <div className="wa-preview-rows"><em className="wa-preview-rows-note">模板正文不落库、也不在本页编辑；要改文案请走「去 Meta 创建」，审批通过后同步回来。</em></div>
    </>;
  };

  return <Modal wide xl title="WhatsApp 卡片消息预览" description="选中卡片类型、填好内容，编辑区旁即时渲染真实形态，并就地标出限制边界。" onClose={close} footer={<><em className="wa-preview-footer-note">预览不发起真实发送、不消耗回复窗口、不落发送记录</em><button className="secondary-button" onClick={close}>关闭</button></>}>
    <p className="wa-preview-note"><ShieldCheck size={12} />{WA_PREVIEW_DISCLAIMER}</p>
    <div className="modal-tabs wa-preview-tabs">{WA_KIND_ORDER.map(id => <button key={id} className={id === kind ? 'active' : ''} onClick={() => setKind(id)}>{WA_KINDS[id].label}</button>)}</div>
    <div className="wa-preview-layout">
      <div className="wa-preview-editor">
        <div className="wa-preview-editor-head">
          <strong>{meta.label}</strong>
          <code>{meta.official}</code>
        </div>
        <div className="wa-preview-presets">
          <button onClick={() => setDraft(WA_DEFAULT_DRAFT)}>内置示例</button>
          <button onClick={() => setDraft(WA_OVER_DRAFT)}>超限示例</button>
          <button onClick={() => setDraft({ ...WA_DEFAULT_DRAFT, body: '', header: '', footer: '', buttons: [], sections: [], variables: [], templateName: 'order_shipped_zh' })}>清空编辑</button>
        </div>
        {editor()}
        <em className="wa-preview-rows-note">预览只标注、不拦截编辑：超限也能继续改，校验结果在右侧同源输出。</em>
      </div>
      <div className="wa-preview-side">
        <div className="wa-preview-scenario">
          <div><span>conversation.reply_window</span><div className="segmented-control"><button className={windowState === 'open' ? 'active' : ''} onClick={() => setWindowState('open')}>窗口内</button><button className={windowState === 'closed' ? 'active' : ''} onClick={() => setWindowState('closed')}>窗口外</button></div></div>
          <div><span>template_fallback_id</span><div className="segmented-control"><button className={fallbackReady ? 'active' : ''} onClick={() => setFallbackReady(true)}>已配置</button><button className={fallbackReady ? '' : 'active'} onClick={() => setFallbackReady(false)}>未配置</button></div></div>
        </div>
        {degraded ? <em className={`wa-preview-degrade${rejected ? ' blocked' : ''}`}>{rejected
          ? <>窗口外 · 131047 自由格式被拒收，且未配置 <code>template_fallback_id</code> → 拒绝并转人工（<code>TEMPLATE_FALLBACK_MISSING</code>），不降级成纯文本。</>
          : <>窗口外 · 131047 自由格式被拒收 → 已换发 <code>template_fallback_id</code> = {fallback.name}（{fallback.status}）的模板形态，不把类型藏起来。</>}</em> : null}
        {outside && kind === 'template' ? <em className="wa-preview-degrade">窗口外 · 模板消息是唯一可发的形态，本例可正常发出。</em> : null}
        {outside && kind === 'template' && blocked ? <em className="wa-preview-degrade blocked">当前模板 {template.status}，不进「窗口外可用列表」，发送前即拦截。</em> : null}
        {rejected ? <WaMessagePreview kind={kind} draft={draft} template={template} violations={violations} rejected fallback={fallback} /> : degraded ? <WaFallbackPreview template={fallback} /> : <WaMessagePreview kind={kind} draft={draft} template={template} violations={violations} rejected={false} fallback={fallback} />}
        <div className="wa-preview-limit">
          <strong>硬限制（与 2.2 逐字一致）</strong>
          <p>{meta.limit}</p>
          <p className="wa-preview-limit-usage"><b>适用</b>{meta.usage}</p>
          <p className="wa-preview-limit-usage"><b>提示</b>{meta.note}</p>
        </div>
        <div className="wa-preview-check">
          <header><strong>发送前校验</strong><em className={violations.length ? 'failed' : 'passed'}>{violations.length ? `SEND_PRECHECK_FAILED · violations[${violations.length}]` : '通过 · 无超限项'}</em></header>
          {violations.length ? <ul>{violations.map((item, index) => <li key={index}>
            <code>{item.rule}</code>
            <span>{violationText(item)}</span>
            <small>field: {item.field}{item.index === undefined ? '' : ` · index: ${item.index}`} · limit: {item.limit} · actual: {item.actual}</small>
          </li>)}</ul> : <p>预览就地标出的项与 violations[] 逐项相同；一次返回全部超限项，不在第一个错误处短路。</p>}
          {degraded || (outside && kind === 'template') ? <ul className="wa-preview-envelope"><li><code>{rejected ? 'TEMPLATE_FALLBACK_MISSING' : outside && kind === 'template' ? '—' : 'REPLY_WINDOW_CLOSED'}</code><span>{rejected ? '窗口外且未配 template_fallback_id → 拒绝并转人工' : outside && kind === 'template' ? '模板在窗口外正常可发' : '窗口外自由格式拦截，换发已审批模板'}</span></li></ul> : null}
        </div>
        <div className="wa-preview-check">
          <header><strong>漏网降级（131051 / 131053）</strong><em>文本 + 链接</em></header>
          <p>不重试或只重试 1 次；只有 131051 / 131053 的漏网降级才是「文本 + 链接」，其余错误码按 2.5 换模板或转人工。</p>
          <div className="wa-preview-bubble in"><p>订单 #A10086 已发货，物流详情：https://demo.udesk.cn/orders/A10086</p><span className="wa-preview-meta">10:24</span></div>
        </div>
      </div>
    </div>
  </Modal>;
}

function ChannelFormModal({ channel, close, submit }: { channel: Channel | null; close: () => void; submit: (draft: ChannelDraft) => void }) {
  const editing = Boolean(channel);
  const [type, setType] = useState<ChannelType>(channel?.type ?? 'whatsapp');
  const [name, setName] = useState(channel?.name ?? channelTypeLabel.whatsapp);
  const [key, setKey] = useState('');
  const [channelId, setChannelId] = useState(channel?.channelId ?? '');
  const [experienceUrl, setExperienceUrl] = useState(channel?.experienceUrl ?? '');
  const [agentId, setAgentId] = useState<string | null>(channel?.agentId ?? null);
  const ready = Boolean(name.trim() && channelId.trim() && (editing || key.trim()));
  const changeType = (next: ChannelType) => { if (!editing && name === channelTypeLabel[type]) setName(channelTypeLabel[next]); setType(next); };
  const options = agentId && !AGENT_OPTIONS.includes(agentId) ? [agentId, ...AGENT_OPTIONS] : AGENT_OPTIONS;
  return <Modal title={editing ? '编辑渠道账号' : '接入渠道账号'} description={editing ? '渠道 Key 不会回显，留空表示保持不变。' : '填写名字、渠道 Key 和渠道 ID 即可接入。'} onClose={close} footer={<><button className="secondary-button" onClick={close}>取消</button><button className="primary-button" disabled={!ready} onClick={() => { if (!ready) return; submit({ type, name: name.trim(), key: key.trim(), channelId: channelId.trim(), experienceUrl: experienceUrl.trim(), agentId }); }}>{editing ? '保存' : '创建渠道账号'}</button></>}>
    <div className="form-grid">
      <label>渠道类型<select value={type} disabled={editing} className={editing ? 'channel-locked-field' : undefined} onChange={event => changeType(event.target.value as ChannelType)}>{Object.entries(channelTypeLabel).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label>渠道名字<input value={name} onChange={event => setName(event.target.value)} placeholder="例如 WhatsApp 客服" /></label>
      <label>渠道 Key<input value={key} onChange={event => setKey(event.target.value)} placeholder={editing ? `已配置 ${channel!.key}，留空不修改` : 'whsec_...'} /></label>
      <label>渠道 ID<input value={channelId} readOnly={editing} className={editing ? 'channel-locked-field' : undefined} onChange={event => setChannelId(event.target.value)} placeholder={type === 'whatsapp' ? 'wa_sg_01' : 'web_001'} /></label>
      <label>体验链接（选填）<input value={experienceUrl} onChange={event => setExperienceUrl(event.target.value)} placeholder="https://" /></label>
    </div>
    {editing ? <p className="channel-field-note" id="channel-locked-note">渠道类型与渠道 ID（渠道侧账号地址）是账号身份，创建后不可修改；两者决定绑定关系、会话与报表的归属，改了等于换一个账号。如需更换，请新建账号并停用旧账号。</p> : null}
    <div className="form-section channel-card-binding">
      <span className="field-label">绑定智能体（单选）</span>
      <p className="channel-card-binding-hint">一个渠道账号只对应一个智能体，由它接收并回复该渠道的全部客户消息。现在可以不选，后续在渠道详情的「绑定关系」里补充。</p>
      <div className="check-grid channel-card-agent-options">
        <label className={`check-option${agentId === null ? ' selected' : ''}`}><input type="radio" name="channel-agent" checked={agentId === null} onChange={() => setAgentId(null)} /><span className="channel-card-unbound">暂不绑定</span></label>
        {options.map(agent => <label className={`check-option${agentId === agent ? ' selected' : ''}`} key={agent}><input type="radio" name="channel-agent" checked={agentId === agent} onChange={() => setAgentId(agent)} />{agent}</label>)}
      </div>
    </div>
  </Modal>;
}

export function ChannelWorkspace({ notify }: { notify: (message: string) => void }) {
  const [channels, setChannels] = useState(initialChannels);
  const [typeFilter, setTypeFilter] = useState<'all' | ChannelType>('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [formTarget, setFormTarget] = useState<Channel | 'new' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const visibleChannels = useMemo(() => channels.filter(item => (typeFilter === 'all' || item.type === typeFilter) && (agentFilter === 'all' || item.agentId === agentFilter)), [channels, typeFilter, agentFilter]);
  const patch = (id: string, changes: Partial<Channel>) => setChannels(current => current.map(item => item.id === id ? { ...item, ...changes } : item));
  const testConnection = (channel: Channel) => { setTestingId(channel.id); window.setTimeout(() => { setTestingId(null); patch(channel.id, { status: 'active' }); notify(`${channel.name} 连接测试通过`); }, 650); };
  const submit = (draft: ChannelDraft) => { if (formTarget === 'new') { setChannels(current => [...current, { id: `channel_${Date.now()}`, type: draft.type, name: draft.name, key: draft.key, channelId: draft.channelId, experienceUrl: draft.experienceUrl || undefined, status: 'pending', agentId: draft.agentId }]); notify(`已创建 ${draft.name}，等待完成授权`); } else if (formTarget) { patch(formTarget.id, { name: draft.name, experienceUrl: draft.experienceUrl || undefined, agentId: draft.agentId, ...(draft.key ? { key: draft.key } : {}) }); notify(draft.agentId ? `已保存 ${draft.name} 的配置，绑定到 ${draft.agentId}` : `已保存 ${draft.name} 的配置，暂未绑定智能体`); } setFormTarget(null); };
  return <div className="channel-page">
    <header className="channel-page-header"><div><h1>渠道发布</h1><p>{typeFilter === 'all' && agentFilter === 'all' ? `${channels.length} 个渠道账号` : `${visibleChannels.length} / ${channels.length} 个渠道账号`}</p></div><button className="primary-button" onClick={() => setFormTarget('new')}><Plus size={15} />接入渠道</button></header>
    <div className="channel-page-filters">
      <label htmlFor="channel-type-filter">渠道类型<select id="channel-type-filter" value={typeFilter} onChange={event => setTypeFilter(event.target.value as 'all' | ChannelType)}><option value="all">全部</option>{Object.entries(channelTypeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label htmlFor="channel-agent-filter">智能体<select id="channel-agent-filter" value={agentFilter} onChange={event => setAgentFilter(event.target.value)}><option value="all">全部智能体</option>{AGENT_OPTIONS.map(agent => <option key={agent} value={agent}>{agent}</option>)}</select></label>
    </div>
    {visibleChannels.length ? <div className="channel-card-grid">{visibleChannels.map(item => <ChannelCard key={item.id} channel={item} testing={testingId === item.id} onRename={name => { patch(item.id, { name }); notify(`渠道名字已更新为「${name}」`); }} onEdit={() => setFormTarget(item)} onPreview={() => setPreviewOpen(true)} onTest={() => testConnection(item)} onToggleStatus={() => { const stopped = item.status === 'blocked' || item.status === 'inactive'; patch(item.id, { status: stopped ? 'active' : 'blocked' }); notify(stopped ? `${item.name} 已启用，按原绑定关系继续收发消息` : `${item.name} 已停用，不再接收或发送消息，绑定关系保留`); }} />)}</div> : <div className="channel-card-empty"><CircleAlert size={18} /><strong>没有符合条件的渠道账号</strong><p>换个渠道类型或智能体，或者直接接入新账号。</p><button className="secondary-button" onClick={() => { setTypeFilter('all'); setAgentFilter('all'); }}>清除筛选</button></div>}
    {formTarget ? <ChannelFormModal channel={formTarget === 'new' ? null : formTarget} close={() => setFormTarget(null)} submit={submit} /> : null}
    {previewOpen ? <WhatsAppPreviewModal close={() => setPreviewOpen(false)} /> : null}
  </div>;
}
