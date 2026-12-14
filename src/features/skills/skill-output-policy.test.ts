import { describe, expect, it } from 'vitest';
import { gallerySkills } from './skill-gallery.examples';
import { initialOutputSelection, selectSkillOutput } from './skill-output-policy';

describe('skill output selection', () => {
  const tickets = gallerySkills.find(skill => skill.slug === 'ticket_query_card')!;
  const products = gallerySkills.find(skill => skill.slug === 'product_query_card')!;

  it('preserves the full original output by default and supports excluding it entirely', () => {
    const output = { data: ['message'], additional: 'extra' };
    expect(selectSkillOutput(output, tickets)).toBe(output);
    expect(selectSkillOutput('result text', { ...tickets, outputContext: { mode: 'none', paths: [] } })).toBeUndefined();
  });

  it('projects selected object and array fields without forwarding extra or incompatible data', () => {
    const skill = { ...tickets, outputContext: { mode: 'fields' as const, paths: [['data', 'status'], ['data', 'updates', null, 'description'], ['data', 'ticket_id']] } };
    const returned = { data: { status: 'open', ticket_id: { hidden: 'invalid shape' }, updates: [
      { description: 'first', internal_note: 'private' }, { description: 'second', internal_note: 'private' },
    ] }, trace_id: 'internal' };
    expect(selectSkillOutput(returned, skill)).toEqual({ data: { status: 'open', updates: [{ description: 'first' }, { description: 'second' }] } });
    expect(selectSkillOutput(['unexpected'], skill)).toBeUndefined();
    expect(selectSkillOutput(returned, { ...skill, outputSchema: undefined })).toBeUndefined();
  });

  it('applies selected root-list fields to each item', () => {
    const skill = { ...products, outputContext: { mode: 'fields' as const, paths: [[null, 'name']] } };
    expect(selectSkillOutput([{ name: 'A', price: 2 }, { name: 'B', tags: ['b'] }], skill)).toEqual([{ name: 'A' }, { name: 'B' }]);
  });

  it('keeps full mode for legacy settings without an enabled filter', () => {
    const outputContext = { sample: '{}', includedFields: ['data'] };
    expect(initialOutputSelection({ ...tickets, outputContext }).mode).toBe('full');
    expect(initialOutputSelection({ ...tickets, outputContext: { ...outputContext, filterEnabled: true } }).paths)
      .toContainEqual(['data', 'updates', null, 'description']);
  });
});
