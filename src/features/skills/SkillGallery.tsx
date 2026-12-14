import { useState } from 'react';
import { Download, MoreHorizontal, Pencil, Plus, Search, Sparkles, Tag, Trash2 } from 'lucide-react';
import type { ManagedSkill } from './skill.types';

export const skillStatusLabels = { published: '已发布', draft: '草稿', validating: '校验中', failed: '校验失败' };

export function SkillGallery({ skills, open, create, edit, optimize, download, remove, tagSkill }: {
  skills: ManagedSkill[];
  open: (skill: ManagedSkill) => void;
  create: (mode: 'upload' | 'ai') => void;
  edit: (skill: ManagedSkill) => void;
  optimize: (skill: ManagedSkill) => void;
  download: (skill: ManagedSkill) => void;
  remove: (skill: ManagedSkill) => void;
  tagSkill: (skill: ManagedSkill) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [tag, setTag] = useState('');
  const [menu, setMenu] = useState<string>();
  const search = query.trim().toLowerCase();
  const filtered = skills.filter(skill =>
    (!tag || skill.tags.includes(tag)) && (!status || skill.status === status) &&
    `${skill.name} ${skill.slug} ${skill.description}`.toLowerCase().includes(search));

  return <main className="skill-gallery" onClick={() => setMenu(undefined)}>
    <h1 className="skill-screen-reader">技能</h1>
    <div className="skill-gallery-filters">
      <select aria-label="选择标签" value={tag} onChange={event => setTag(event.target.value)}>
        <option value="">选择标签</option>{[...new Set(skills.flatMap(skill => skill.tags))].map(item => <option key={item}>{item}</option>)}
      </select>
      <select aria-label="状态" value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">状态</option>{Object.entries(skillStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <label><input aria-label="搜索技能" placeholder="输入内容" value={query} onChange={event => setQuery(event.target.value)} /><Search size={16} /></label>
    </div>
    <div className="skill-gallery-grid">
      <section className="skill-create-card">
        <header><span><Plus size={16} /></span><div><strong>创建技能</strong><small>手动创建技能，或使用技能生成器快速生成。</small></div></header>
        <button aria-label="创建技能" onClick={() => create('upload')}>手动创建</button>
        <button onClick={() => create('ai')}>技能生成器</button>
      </section>
      {filtered.map(skill => <article className="skill-gallery-card" key={skill.id}>
        <button className="skill-gallery-open" onClick={() => open(skill)}>
          <strong title={skill.name}>{skill.name}</strong><small>{skill.slug}</small><p>{skill.description}</p>
        </button>
        <button className="skill-card-tag" onClick={() => tagSkill(skill)}><Tag size={14} />{skill.tags.join(' · ') || '添加标签'}</button>
        <footer>{skill.currentVersion}<span>/</span>{skillStatusLabels[skill.status]}</footer>
        <button className="skill-card-more" aria-label={`${skill.name}的操作`} aria-expanded={menu === skill.id}
          onClick={event => { event.stopPropagation(); setMenu(menu === skill.id ? undefined : skill.id); }}>
          <MoreHorizontal size={17} />
        </button>
        {menu === skill.id && <div className="skill-card-menu" onKeyDown={event => { if (event.key === 'Escape') setMenu(undefined); }}>
          <button onClick={() => edit(skill)}><Pencil size={14} />编辑</button>
          <button onClick={() => optimize(skill)}><Sparkles size={14} />AI优化</button>
          <button onClick={() => download(skill)}><Download size={14} />下载</button>
          <button onClick={() => remove(skill)}><Trash2 size={14} />删除</button>
        </div>}
      </article>)}
    </div>
    {!filtered.length && <div className="skills-empty">没有符合条件的技能</div>}
  </main>;
}
