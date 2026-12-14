import { useEffect, useState } from 'react';
import { Bot, CheckCircle2, ChevronLeft, CircleAlert, Clock3, Download, History, MoreHorizontal, Paperclip, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { ManagementSidebar, type ManagementArea } from '../management/ManagementSidebar';
import { SkillToolConfiguration } from './SkillToolConfiguration';
import { loadManagedSkills, persistManagedSkills } from './skill.storage';
import { defaultSkills, type ManagedSkill } from './skill.types';

import { SkillGallery } from './SkillGallery';
import { SkillFiles } from './SkillFiles';
import { SkillOutputFields } from './SkillOutputContext';
import { initialOutputSelection } from './skill-output-policy';
import './skill-gallery.css';

function SkillCreateModal({ initialMode, close, create }: { initialMode: 'upload' | 'ai'; close: () => void; create: (skill: ManagedSkill) => void }) {
  const [mode, setMode] = useState(initialMode); const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [category, setCategory] = useState('客户服务'); const [tags, setTags] = useState<string[]>([]); const [request, setRequest] = useState(''); const [generated, setGenerated] = useState(''); const [fileName, setFileName] = useState('');
  const submit = () => { const base = structuredClone(defaultSkills[0]); const version = mode === 'ai' ? 'v0.1.0' : 'v1.0.0'; create({ ...base, id: `skill-${Date.now()}`, name, slug: name.toLowerCase().replace(/\s+/g, '_') || `skill_${Date.now()}`, description, category, tags, source: mode, status: 'draft', currentVersion: version, updatedAt: '刚刚', references: [], versions: [{ version, status: 'draft', createdAt: '刚刚', author: 'Alex', note: mode === 'ai' ? 'AI 创建草稿' : `上传 ${fileName}`, files: base.versions[0].files.map(file => file.path === 'SKILL.md' && generated ? { ...file, content: generated } : file) }] }); };
  return <Modal title="创建技能" description="上传现有 Skill 包，或通过 AI 生成可在线编辑的草稿。" wide onClose={close} footer={<><button className="secondary-button" onClick={close}>取消</button><button className="primary-button" disabled={!name || !description || (mode === 'upload' ? !fileName : !generated)} onClick={submit}>创建草稿</button></>}><div className="create-mode"><button className={mode === 'upload' ? 'active' : ''} onClick={() => setMode('upload')}><Upload size={18} /><strong>上传 ZIP</strong><small>导入已有技能目录</small></button><button className={mode === 'ai' ? 'active' : ''} onClick={() => setMode('ai')}><Sparkles size={18} /><strong>AI 创建</strong><small>从业务描述生成技能</small></button></div><div className="form-grid"><label>技能名称<input value={name} onChange={e => setName(e.target.value)} placeholder="输入 Skills 显示名称" /></label><label>分类<select value={category} onChange={e => setCategory(e.target.value)}><option>客户服务</option><option>售后服务</option><option>效率工具</option><option>数据查询</option></select></label></div><label className="stacked-field">技能描述<textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="说明技能解决的问题及使用边界" /></label><div className="tag-picker"><span>标签</span>{['高频', '含工具', '风险操作', '只读'].map(tag => <button className={tags.includes(tag) ? 'active' : ''} key={tag} onClick={() => setTags(current => current.includes(tag) ? current.filter(x => x !== tag) : [...current, tag])}>{tag}</button>)}</div>{mode === 'upload' ? <label className="upload-zone"><Upload size={22} /><strong>{fileName || '选择 ZIP 文件'}</strong><small>根目录必须包含 SKILL.md，上传后进入沙箱解包和合规校验</small><input type="file" accept=".zip" onChange={e => setFileName(e.target.files?.[0]?.name ?? '')} /></label> : <div className="ai-create-grid"><div><label className="stacked-field">业务需求<textarea value={request} onChange={e => setRequest(e.target.value)} placeholder="描述场景、输入、输出、工具和风险边界" /></label><button className="secondary-button" onClick={() => setGenerated(`# ${name || '新技能'}\n\n## 目标\n${request || description}\n\n## 使用条件\n仅在用户意图明确且具备必要参数时运行。\n\n## 执行步骤\n1. 校验输入参数。\n2. 查询必要业务数据。\n3. 对副作用操作请求确认。\n4. 返回结构化结果。\n\n## 安全边界\n不得访问未授权数据，不得绕过工具权限。`)}><Bot size={15} />生成技能</button></div><textarea className="skill-code-editor" value={generated} onChange={e => setGenerated(e.target.value)} placeholder="生成结果可在创建前编辑" /></div>}</Modal>;
}

function downloadSkill(skill: ManagedSkill) { const files = skill.versions[0].files.map(file => `--- ${file.path} ---\n${file.content}`).join('\n\n'); const url = URL.createObjectURL(new Blob([files], { type: 'text/plain' })); const link = document.createElement('a'); link.href = url; link.download = `${skill.slug}-${skill.currentVersion}.txt`; link.click(); URL.revokeObjectURL(url); }

const runtimeReadOptions = [
  ['conversationId', '会话 ID', '定位当前会话；不包含历史原文'],
  ['customerId', '客户 ID', '供 Skill 回查 CRM 或业务系统'],
  ['channel', '渠道标识', '识别 Web、WhatsApp、Facebook 等来源'],
  ['turn', '当前轮次', '判断当前会话处于第几轮'],
  ['message', '当前消息', '本轮用户输入的只读副本'],
  ['sessionVariables', '会话变量', '仅注入已声明变量的只读快照']
] as const;
const runtimeWriteOptions = [
  ['setSessionVariable', '写会话变量', '写入必须带幂等键，并记录变量变更审计'],
  ['sendMessage', '发送消息', '仅允许平台代发；调试环境只展示模拟结果'],
  ['handoff', '转人工', '按渠道和会话状态校验后才执行']
] as const;

function SkillRuntimeContext({ access, update }: { access: NonNullable<ManagedSkill['runtimeAccess']>; update: (access: NonNullable<ManagedSkill['runtimeAccess']>) => void }) {
  const toggle = (group: 'read' | 'write', key: string) => update({ ...access, [group]: access[group].includes(key as never) ? access[group].filter(item => item !== key) : [...access[group], key as never] });
  return <section className="skill-runtime-context"><header><div><h2>运行时上下文</h2><p>只向 Skill 沙箱注入声明过的字段；不会出现在模型提示词中。</p></div><span className="runtime-context-badge"><ShieldCheck size={14} />最小权限</span></header><div className="runtime-context-grid"><section><h3>可读取上下文</h3><p>默认只提供标识与本轮状态，不直接注入客户资料。</p>{runtimeReadOptions.map(([key, title, description]) => <label className="runtime-access-row" key={key}><input type="checkbox" checked={access.read.includes(key)} onChange={() => toggle('read', key)} /><span><strong>{title}</strong><small>{description}</small></span><em>只读</em></label>)}</section><section><h3>写能力</h3><p>发布后仍需审核；每次调用由运行时再次校验。</p>{runtimeWriteOptions.map(([key, title, description]) => <label className="runtime-access-row write" key={key}><input type="checkbox" checked={access.write.includes(key)} onChange={() => toggle('write', key)} /><span><strong>{title}</strong><small>{description}</small></span><em>{access.write.includes(key) ? '待审核' : '未申请'}</em></label>)}</section></div><div className="runtime-context-lower"><section><header><strong>本次调用快照</strong><small>仅调试可见，生产按权限脱敏</small></header><dl><div><dt>conversationId</dt><dd>c_9f92e8e4…</dd></div><div><dt>customerId</dt><dd>cus_2b714…</dd></div><div><dt>channel / turn</dt><dd>webchat · 第 3 轮</dd></div><div><dt>sessionVariables</dt><dd>order_id, vip_level</dd></div></dl></section><section><header><strong>最近一次审计</strong><small>每个写操作单独记录</small></header><p><CheckCircle2 size={15} />读取 <code>conversationId</code>、<code>customerId</code></p><p><CheckCircle2 size={15} />写入 <code>verified=true</code>（幂等键已校验）</p><p><Clock3 size={15} />转人工权限：等待发布审核</p></section></div></section>;
}

function SkillDetail({ skill, optimize, save, back }: { skill: ManagedSkill; optimize: boolean; save: (skill: ManagedSkill) => void; back: () => void }) {
  const [draft, setDraft] = useState(() => structuredClone(skill));
  const [tab, setTab] = useState<'files' | 'versions' | 'validation' | 'references' | 'tools' | 'runtime'>(() => new URLSearchParams(window.location.search).get('skillTab') === 'runtime' ? 'runtime' : 'files');
  const [selectedPath, setSelectedPath] = useState(skill.versions[0].files[0].path);
  const [menuOpen, setMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(optimize);
  const [aiRequest, setAiRequest] = useState('补充异常处理、最小权限与工具调用失败时的降级逻辑');
  const [validationRun, setValidationRun] = useState(false);
  const current = draft.versions[0]; const file = current.files.find(item => item.path === selectedPath) ?? current.files[0];
  const updateFile = (content: string) => setDraft(value => ({ ...value, status: 'draft', versions: value.versions.map((version, index) => index === 0 ? { ...version, status: 'draft', files: version.files.map(item => item.path === file.path ? { ...item, content } : item) } : version) }));
  const publish = () => { const now = '刚刚'; const next = { ...draft, status: 'published' as const, updatedAt: now, versions: draft.versions.map((version, index) => index === 0 ? { ...version, status: 'published' as const, createdAt: now } : version) }; setDraft(next); save(next); };
  const restore = (versionIndex: number) => { const source = draft.versions[versionIndex]; const restored = { ...source, version: `${source.version}-restored`, status: 'draft' as const, createdAt: '刚刚', note: `从 ${source.version} 恢复` }; setDraft(value => ({ ...value, status: 'draft', currentVersion: restored.version, versions: [restored, ...value.versions] })); setTab('files'); setSelectedPath(restored.files[0].path); };
  const runtimeAccess = draft.runtimeAccess ?? { read: ['conversationId', 'customerId', 'channel', 'turn', 'message', 'sessionVariables'] as const, write: [] as Array<'setSessionVariable' | 'sendMessage' | 'handoff'> };
  return <main className="skill-detail skill-replica-detail">
    <header className="skill-replica-heading">
      <button className="icon-button" aria-label="返回技能列表" onClick={back}><ChevronLeft size={18} /></button>
      <h1>{draft.name}</h1>
      {tab !== 'files' && <button className="secondary-button" onClick={() => setTab('files')}>返回文件</button>}
      {(draft.status === 'draft' || tab === 'tools' || tab === 'runtime') && <button className="secondary-button" onClick={() => save(draft)}>保存草稿</button>}
      <button className="icon-button" aria-label="更多技能设置" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal size={16} /></button>
      {menuOpen && <div className="skill-card-menu">
        {([['versions', '版本记录'], ['validation', '合规校验'], ['references', '引用关系'], ['tools', '工具配置'], ['runtime', '运行时上下文']] as const).map(([value, label]) =>
          <button key={value} onClick={() => { setTab(value); setMenuOpen(false); }}>{label}</button>)}
        <button onClick={() => { setAiOpen(true); setMenuOpen(false); }}>AI优化</button>
      </div>}
    </header>
    {tab === 'files' ? <SkillFiles skill={draft} file={file} selectFile={setSelectedPath} changeFile={updateFile}
      publish={publish} download={() => downloadSkill(draft)} history={() => setTab('versions')} /> : tab === 'tools' ? <SkillToolConfiguration tools={draft.declaredTools ?? []} bindings={draft.toolBindings ?? []} update={toolBindings => setDraft(value => ({ ...value, status: 'draft', toolBindings }))} /> : tab === 'runtime' ? <SkillRuntimeContext access={runtimeAccess} update={runtimeAccess => setDraft(value => ({ ...value, status: 'draft', runtimeAccess }))} /> : tab === 'versions' ? <div className="version-list">{draft.versions.map((version, index) => <div key={`${version.version}-${index}`}><span className="version-icon"><History size={16} /></span><div><strong>{version.version}</strong><p>{version.note}</p><small>{version.author} · {version.createdAt}</small></div><span className={`skill-status ${version.status === 'published' ? 'published' : 'draft'}`}>{version.status === 'published' ? '已发布' : '草稿'}</span><button className="secondary-button" onClick={() => restore(index)}>恢复为草稿</button></div>)}</div> : tab === 'validation' ? <div className="validation-page"><header><div><h2>沙箱合规校验</h2><p>发布前检查目录结构、脚本语法、方法调用和非法操作。</p></div><button className="primary-button" onClick={() => setValidationRun(true)}><ShieldCheck size={15} />运行校验</button></header>{['Skill 格式与 SKILL.md', 'Scripts 语法', 'Scripts 方法合规', '文件与系统非法操作'].map((item, index) => <div className="validation-row" key={item}>{validationRun ? <CheckCircle2 size={18} /> : <Clock3 size={18} />}<div><strong>{item}</strong><p>{validationRun ? (index === 3 ? '未发现越权文件访问、危险命令或未授权网络请求' : '检查通过') : '等待运行'}</p></div><span>{validationRun ? '通过' : '未运行'}</span></div>)}</div> : <div className="references-page"><header><h2>Agent 引用</h2><p>查看正在使用此技能的 Agent、固定版本与自动更新策略。</p></header>{draft.references.length ? draft.references.map(ref => <div key={ref.agent}><Bot size={18} /><strong>{ref.agent}</strong><span>{ref.version}</span><span>{ref.autoUpdate ? '自动更新' : '固定版本'}</span></div>) : <div className="skills-empty">当前没有 Agent 引用此技能</div>}</div>}{aiOpen ? <Modal title="AI 优化技能" description="在沙箱中加载当前版本，生成可审阅的文件修改建议。" wide onClose={() => setAiOpen(false)} footer={<><button className="secondary-button" onClick={() => setAiOpen(false)}>取消</button><button className="primary-button" onClick={() => { updateFile(`${file.content}\n\n## 异常与降级\n- 工具调用失败时记录 Trace，并返回可重试提示。\n- 写操作必须校验权限、幂等键并请求确认。\n- 不得访问技能目录之外的文件。\n`); setAiOpen(false); }}>应用修改</button></>}><div className="ai-optimize"><label>优化目标<textarea value={aiRequest} onChange={e => setAiRequest(e.target.value)} /></label><div><h3>建议修改</h3><p><CheckCircle2 size={15} />补充工具失败降级路径</p><p><CheckCircle2 size={15} />增加最小权限与幂等约束</p><p><CircleAlert size={15} />发布前重新运行沙箱合规校验</p></div></div></Modal> : null}</main>;
}

function EditSkillModal({ skill, close, save }: { skill: ManagedSkill; close: () => void; save: (skill: ManagedSkill) => void }) {
  const [name, setName] = useState(skill.name);
  const [description, setDescription] = useState(skill.description);
  const [fileName, setFileName] = useState('');
  const [outputContext, setOutputContext] = useState(() => initialOutputSelection(skill));
  return <Modal title="编辑技能" onClose={close} footer={<>
    <button className="secondary-button" onClick={close}>取消</button>
    <button className="primary-button" disabled={!name.trim()} onClick={() => save({ ...skill, name: name.trim(), description, outputContext, updatedAt: '刚刚' })}>保存</button>
  </>}><div className="skill-metadata-form">
    <label>技能名称<input autoFocus value={name} onChange={event => setName(event.target.value)} /></label>
    <label>技能描述<textarea value={description} onChange={event => setDescription(event.target.value)} /></label>
    <div><span>ZIP 文件</span><div className="skill-zip-row">
      <label className="secondary-button"><Paperclip size={14} />选择文件<input type="file" accept=".zip" aria-label="选择 ZIP 文件" onChange={event => setFileName(event.target.files?.[0]?.name ?? '')} /></label>
      <span>{fileName || '未选择文件'}</span></div>
      <small>{fileName ? '本地原型仅预览文件选择。' : '如需更新包内容，可重新上传 ZIP 文件'}</small>
    </div>
    <SkillOutputFields schema={skill.outputSchema} settings={outputContext} change={setOutputContext} />
  </div></Modal>;
}

function SkillTagsModal({ skill, close, save }: { skill: ManagedSkill; close: () => void; save: (skill: ManagedSkill) => void }) {
  const [labels, setLabels] = useState(skill.tags.join('，'));
  return <Modal title="技能标签" onClose={close} footer={<>
    <button className="secondary-button" onClick={close}>取消</button>
    <button className="primary-button" onClick={() => save({ ...skill, tags: [...new Set(labels.split(/[,，]/).map(label => label.trim()).filter(Boolean))] })}>保存</button>
  </>}><label className="stacked-field">标签<input value={labels} placeholder="多个标签用逗号分隔" onChange={event => setLabels(event.target.value)} /></label></Modal>;
}

export function SkillManagementPage({ navigate }: { navigate: (area: ManagementArea) => void }) {
  const [skills, setSkills] = useState(loadManagedSkills);
  const [selectedId, setSelectedId] = useState(() => {
    const slug = new URLSearchParams(window.location.search).get('skill');
    return skills.find(skill => skill.slug === slug)?.id;
  });
  const [createMode, setCreateMode] = useState<'upload' | 'ai'>();
  const [editSkill, setEditSkill] = useState<ManagedSkill>();
  const [tagSkill, setTagSkill] = useState<ManagedSkill>();
  const [deleteSkill, setDeleteSkill] = useState<ManagedSkill>();
  const [optimize, setOptimize] = useState(false);
  useEffect(() => persistManagedSkills(skills), [skills]);

  const selected = skills.find(skill => skill.id === selectedId);
  const save = (skill: ManagedSkill) => setSkills(current => current.map(item => item.id === skill.id ? skill : item));
  const open = (skill: ManagedSkill, withOptimization = false) => {
    setOptimize(withOptimization);
    setSelectedId(skill.id);
  };

  return <div className="management-body skill-replica">
    <ManagementSidebar active="技能" navigate={navigate} />
    {selected ? <SkillDetail key={selected.id} skill={selected} optimize={optimize} save={save} back={() => setSelectedId(undefined)} />
      : <SkillGallery skills={skills} open={open} create={setCreateMode} edit={setEditSkill} optimize={skill => open(skill, true)}
        download={downloadSkill} remove={setDeleteSkill} tagSkill={setTagSkill} />}
    {createMode && <SkillCreateModal initialMode={createMode} close={() => setCreateMode(undefined)} create={skill => {
      setSkills(current => [skill, ...current]);
      setCreateMode(undefined);
      open(skill);
    }} />}
    {editSkill && <EditSkillModal skill={editSkill} close={() => setEditSkill(undefined)} save={skill => { save(skill); setEditSkill(undefined); }} />}
    {tagSkill && <SkillTagsModal skill={tagSkill} close={() => setTagSkill(undefined)} save={skill => { save(skill); setTagSkill(undefined); }} />}
    {deleteSkill && <Modal title="删除技能" onClose={() => setDeleteSkill(undefined)} footer={<>
      <button className="secondary-button" onClick={() => setDeleteSkill(undefined)}>取消</button>
      <button className="primary-button" onClick={() => { setSkills(current => current.filter(skill => skill.id !== deleteSkill.id)); setDeleteSkill(undefined); }}>删除</button>
    </>}><p>删除本地技能「{deleteSkill.name}」？</p></Modal>}
  </div>;
}
