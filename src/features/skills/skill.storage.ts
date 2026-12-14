import { defaultSkills, type ManagedSkill } from './skill.types';
import { inferSkillTools } from '../tools/tool.storage';
import { gallerySkills } from './skill-gallery.examples';

const KEY = 'uagent-managed-skills-v1';
const GALLERY_KEY = 'uagent-managed-skills-gallery';
const migratePrototypeSkill = (skill: ManagedSkill): ManagedSkill => {
  if (skill.id === 'gallery-sandbox_security_demo') {
    const obsoleteHelp = '\n\n可在「返回值上下文」中选择提供给模型的字段，并预览过滤结果。';
    return { ...skill, versions: skill.versions.map(version => ({
      ...version,
      files: version.files.map(file => file.path === 'SKILL.md' ? { ...file, content: file.content.replace(obsoleteHelp, '') } : file)
    })) };
  }
  if (skill.id !== 'skill-account-update') return skill;

  const template = defaultSkills.find(item => item.id === skill.id);
  const templateFiles = template?.versions.find(version => version.version === template.currentVersion)?.files ?? [];
  const toolFile = templateFiles.find(file => file.path === 'scripts/tool.py');
  const toolDeclaration = '\n## Tools\n- Read the profile with `get_customer_update_profile(account_no, language)`.\n- Submit changes with `submit_account_update(account_no, update_type, new_value, language)`.\n';

  return {
    ...skill,
    versions: skill.versions.map(version => {
      const hasToolFile = version.files.some(file => file.path === 'scripts/tool.py');
      return {
        ...version,
        files: version.files
          .map(file => file.path === 'SKILL.md' && !file.content.includes('get_customer_update_profile(')
            ? { ...file, content: `${file.content.trimEnd()}\n${toolDeclaration}` }
            : file)
          .concat(!hasToolFile && toolFile ? [{ ...toolFile }] : [])
      };
    })
  };
};

const normalize = (skills: ManagedSkill[]) => skills.map(savedSkill => {
  const skill = migratePrototypeSkill(savedSkill);
  const declaredTools = inferSkillTools(skill);
  const toolBindings = (skill.toolBindings ?? []).map(binding => ({ ...binding, enabled: binding.enabled ?? true, timeoutSeconds: binding.timeoutSeconds ?? 30, toolId: binding.toolId.startsWith('tool-') && declaredTools[0] ? declaredTools[0].id : binding.toolId }));
  const outputSchema = skill.outputSchema ?? gallerySkills.find(example => example.id === skill.id)?.outputSchema;
  return { ...skill, declaredTools, toolBindings, outputSchema };
});
export function loadManagedSkills(): ManagedSkill[] {
  const initial = () => structuredClone([...gallerySkills, ...defaultSkills]);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!Array.isArray(saved)) return normalize(initial());
    if (localStorage.getItem(GALLERY_KEY)) return normalize(saved);
    const ids = new Set(saved.map(skill => skill.id));
    return normalize([...gallerySkills.filter(skill => !ids.has(skill.id)), ...saved]);
  } catch { return normalize(initial()); }
}
export function persistManagedSkills(skills: ManagedSkill[]) {
  localStorage.setItem(KEY, JSON.stringify(skills));
  localStorage.setItem(GALLERY_KEY, '1');
}
