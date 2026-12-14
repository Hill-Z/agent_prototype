import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Switch } from '../../components/Switch';
import { getLeafPaths, getOutputFields, outputPathKey, type OutputField, type OutputSelection } from './skill-output-policy';
import type { SkillOutputPath, SkillOutputSchema } from './skill.types';

function FieldCheckbox({ paths, selected, label, children, toggle, header = false }: {
  paths: SkillOutputPath[];
  selected: Set<string>;
  label: string;
  children: React.ReactNode;
  toggle: (paths: SkillOutputPath[], checked: boolean) => void;
  header?: boolean;
}) {
  const count = paths.filter(path => selected.has(outputPathKey(path))).length;
  const all = paths.length > 0 && count === paths.length;
  return <label className={header ? 'skill-output-all' : undefined}>
    <input type="checkbox" aria-label={label} checked={all} disabled={!paths.length}
      ref={element => { if (element) element.indeterminate = count > 0 && !all; }}
      onChange={event => toggle(paths, event.target.checked)} />
    {children}
  </label>;
}

function OutputFieldRow({ field, selected, toggle }: {
  field: OutputField;
  selected: Set<string>;
  toggle: (paths: SkillOutputPath[], checked: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const nested = field.children.length > 0;
  const paths = nested ? getLeafPaths(field.children) : [field.path];
  const pathLabel = field.path.reduce<string>((label, step) => step === null ? label + '[]' : [label, step].filter(Boolean).join('.'), '');

  return <div className="skill-output-branch">
    <div className="skill-output-field">
      {nested && <button type="button" className="skill-output-expand" aria-expanded={expanded}
        aria-label={`${expanded ? '收起' : '展开'} ${pathLabel}`} onClick={() => setExpanded(!expanded)}>
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>}
      <FieldCheckbox paths={paths} selected={selected} label={`加入上下文 ${pathLabel}`} toggle={toggle}>
        <code>{field.name}{field.list && <span className="skill-output-array">[]</span>}</code>
      </FieldCheckbox>
    </div>
    {nested && expanded && <div className="skill-output-children">
      {field.children.map(child => <OutputFieldRow key={child.name} field={child} selected={selected} toggle={toggle} />)}
    </div>}
  </div>;
}

export function SkillOutputFields({ schema, settings, change }: {
  schema?: SkillOutputSchema;
  settings: OutputSelection;
  change: (settings: OutputSelection) => void;
}) {
  const fields = getOutputFields(schema);
  const paths = getLeafPaths(fields);
  const activePaths = settings.mode === 'none' ? [] : settings.paths;
  const selected = new Set(activePaths.map(outputPathKey));
  const canFilter = fields.length > 0;
  const filtered = settings.mode !== 'full';
  const toggle = (affected: SkillOutputPath[], checked: boolean) => {
    const next = new Map(activePaths.map(path => [outputPathKey(path), path]));
    for (const path of affected) {
      const key = outputPathKey(path);
      if (checked) next.set(key, path);
      else next.delete(key);
    }
    change({ mode: 'fields', paths: [...next.values()] });
  };

  return <section className="skill-output" aria-label="输出字段">
    <div className="skill-output-mode">
      <div>
        <strong>输出字段</strong>
        <p>{!filtered ? '默认将技能的全部返回值加入模型上下文，供模型生成回复。' :
          canFilter ? '仅将勾选的字段加入模型上下文。' : '技能输出不加入上下文。'}</p>
        {!canFilter && <p>{schema?.type === 'string' ? '纯文本返回值按整段处理。' : '当前返回值没有可筛选的字段。'}</p>}
      </div>
      <div className="skill-output-switch">
        {canFilter ? <Switch label="按字段筛选" showLabel checked={filtered}
          onChange={checked => change({ mode: checked ? 'fields' : 'full', paths: activePaths })} />
          : <Switch label="加入模型上下文" showLabel checked={!filtered}
            onChange={checked => change({ ...settings, mode: checked ? 'full' : 'none' })} />}
      </div>
    </div>
    {filtered && canFilter && <div className="skill-output-fields" role="group" aria-label="选择输出字段">
      <FieldCheckbox header paths={paths} selected={selected} label="全选返回字段" toggle={toggle}>全选</FieldCheckbox>
      {fields.map(field => <OutputFieldRow key={field.name} field={field} selected={selected} toggle={toggle} />)}
    </div>}
  </section>;
}
