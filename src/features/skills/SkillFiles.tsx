import { useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Download, FileText, Folder, Pencil, Send } from 'lucide-react';
import type { ManagedSkill, SkillFile } from './skill.types';

export function SkillFiles({ skill, file, selectFile, changeFile, publish, download, history }: {
  skill: ManagedSkill;
  file: SkillFile;
  selectFile: (path: string) => void;
  changeFile: (content: string) => void;
  publish: () => void;
  download: () => void;
  history: () => void;
}) {
  const [rootOpen, setRootOpen] = useState(true);
  const [folded, setFolded] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const files = skill.versions[0].files;
  const folders = [...new Set(files.filter(item => item.path.includes('/')).map(item => item.path.split('/')[0]))];
  const fileButton = (item: SkillFile) => <button key={item.path} title={item.path}
    className={file.path === item.path ? 'active' : ''} onClick={() => { selectFile(item.path); setEditing(false); setCopied(false); }}>
    <FileText size={14} /><span>{item.path.split('/').at(-1)}</span>
  </button>;

  return <div className="skill-file-layout">
    <aside className="skill-file-sidebar">
      <button className="skill-file-history" onClick={history}>查看历史版本<ChevronDown size={14} /></button>
      <div className="skill-file-tree">
        <button className="skill-file-root" aria-expanded={rootOpen} onClick={() => setRootOpen(!rootOpen)}>
          {rootOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}<Folder size={16} /><span>{skill.name}</span>
        </button>
        {rootOpen && <div className="skill-file-branch">
          {folders.map(folder => <div key={folder}>
            <button aria-expanded={!folded.includes(folder)} onClick={() => setFolded(folded.includes(folder) ? folded.filter(item => item !== folder) : [...folded, folder])}>
              {folded.includes(folder) ? <ChevronRight size={13} /> : <ChevronDown size={13} />}<Folder size={15} /><span>{folder}</span>
            </button>
            {!folded.includes(folder) && <div className="skill-file-branch">{files.filter(item => item.path.startsWith(folder + '/')).map(fileButton)}</div>}
          </div>)}
          {files.filter(item => !item.path.includes('/')).map(fileButton)}
        </div>}
      </div>
    </aside>
    <div className="skill-file-content">
      <header className="skill-file-version">
        <span>版本: {skill.currentVersion}<i>/</i><b>{skill.status === 'published' ? 'Published' : 'Draft'}</b></span>
        <div><button className="secondary-button" onClick={download}><Download size={13} />下载</button>
          <button className="secondary-button" disabled={skill.status === 'published'} onClick={publish}><Send size={13} />发布</button></div>
      </header>
      <section className="skill-file-document">
        <header><span><FileText size={14} />/{file.path}</span><div>
          <button className="secondary-button" onClick={async () => { await navigator.clipboard.writeText(file.content); setCopied(true); }}><Copy size={13} />{copied ? '已复制' : '复制'}</button>
          <button className="secondary-button" disabled={!file.editable} onClick={() => setEditing(!editing)}><Pencil size={13} />{editing ? '预览' : '编辑'}</button>
        </div></header>
        {editing ? <textarea className="skill-file-edit" aria-label={`编辑 ${file.path}`} value={file.content} onChange={event => changeFile(event.target.value)} />
          : <div className="skill-file-preview">{file.language === 'markdown' ? file.content.trim().split(/\n\n+/).map((block, index) =>
            /^#+\s/.test(block) ? <h3 key={index}>{block.replace(/^#+\s/, '')}</h3> : <p key={index}>{block}</p>)
            : <pre>{file.content}</pre>}</div>}
      </section>
    </div>
  </div>;
}
