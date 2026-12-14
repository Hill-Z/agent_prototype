import type { ManagedSkill, SkillOutputPath, SkillOutputSchema, SkillOutputSettings } from './skill.types';

export type OutputSelection = Extract<SkillOutputSettings, { mode: string }>;

export interface OutputField {
  name: string;
  path: SkillOutputPath;
  children: OutputField[];
  list: boolean;
}

export function getOutputFields(schema?: SkillOutputSchema, path: SkillOutputPath = []): OutputField[] {
  if (schema?.type === 'array') return getOutputFields(schema.items, [...path, null]);
  if (schema?.type !== 'object') return [];
  return Object.entries(schema.properties ?? {}).map(([name, property]) => {
    const fieldPath = [...path, name];
    return { name, path: fieldPath, list: property.type === 'array', children: getOutputFields(property, fieldPath) };
  });
}

export function getLeafPaths(fields: OutputField[]): SkillOutputPath[] {
  return fields.flatMap(field => field.children.length ? getLeafPaths(field.children) : [field.path]);
}

export function initialOutputSelection(skill: ManagedSkill): OutputSelection {
  const saved = skill.outputContext;
  if (saved && 'mode' in saved) return saved;
  const paths = getLeafPaths(getOutputFields(skill.outputSchema));
  return {
    mode: saved?.filterEnabled ? 'fields' : 'full',
    paths: saved ? paths.filter(path => typeof path[0] === 'string' && saved.includedFields.includes(path[0])) : paths,
  };
}

export const outputPathKey = (path: SkillOutputPath) => JSON.stringify(path);

function projectOutput(value: unknown, schema: SkillOutputSchema, paths: SkillOutputPath[]): unknown {
  if (!paths.length) return undefined;
  const whole = paths.some(path => path.length === 0);
  if (schema.type === 'array') {
    if (!Array.isArray(value)) return undefined;
    if (!schema.items) return whole ? value : undefined;
    const itemSchema = schema.items;
    const itemPaths = whole ? [[]] : paths.filter(path => path[0] === null).map(path => path.slice(1));
    return itemPaths.length ? value.map(item => projectOutput(item, itemSchema, itemPaths) ?? null) : undefined;
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const source = value as Record<string, unknown>;
    const properties = Object.entries(schema.properties ?? {});
    if (!properties.length) return whole ? source : undefined;
    return Object.fromEntries(properties.flatMap(([key, childSchema]) => {
      if (!Object.prototype.hasOwnProperty.call(source, key)) return [];
      const childPaths = whole ? [[]] : paths.filter(path => path[0] === key).map(path => path.slice(1));
      const projected = projectOutput(source[key], childSchema, childPaths);
      return projected === undefined ? [] : [[key, projected]];
    }));
  }
  const matches = schema.type === 'unknown' || (schema.type === 'null' ? value === null : typeof value === schema.type);
  return whole && matches ? value : undefined;
}

export function selectSkillOutput(value: unknown, skill: ManagedSkill): unknown {
  const selection = initialOutputSelection(skill);
  if (selection.mode === 'full') return value;
  if (selection.mode === 'none') return undefined;
  const configured = new Set(selection.paths.map(outputPathKey));
  const allowed = getLeafPaths(getOutputFields(skill.outputSchema)).filter(path => configured.has(outputPathKey(path)));
  return skill.outputSchema && allowed.length ? projectOutput(value, skill.outputSchema, allowed) : undefined;
}
