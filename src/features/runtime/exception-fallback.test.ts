import { describe, expect, it } from 'vitest';
import { defaultAgentConfig } from '../agent/agent.types';
import { actionFields, allExceptionTypes, exceptionGroups, exceptionTypeLabels, fallbackActionLabels } from './exceptionFallback.catalog';

describe('exception fallback catalog', () => {
  it('groups every exception type exactly once', () => {
    const grouped = exceptionGroups.flatMap(group => group.types);

    expect(grouped).toEqual(allExceptionTypes);
    expect(new Set(grouped).size).toBe(grouped.length);
  });

  it('labels every exception type and action', () => {
    for (const type of allExceptionTypes) expect(exceptionTypeLabels[type]).toBeTruthy();
    for (const action of Object.keys(actionFields)) expect(fallbackActionLabels[action as keyof typeof fallbackActionLabels]).toBeTruthy();
  });

  it('only shows the extra fields an action actually uses', () => {
    expect(actionFields.CONTINUE).toEqual({ reply: false, retryCount: false, handoffQueue: false });
    expect(actionFields.RETRY.retryCount).toBe(true);
    expect(actionFields.HANDOFF.handoffQueue).toBe(true);
  });
});

describe('default exception fallback rules', () => {
  const rules = defaultAgentConfig.exceptionFallback.rules;

  it('configures every exception type exactly once', () => {
    expect(rules.map(rule => rule.type).sort()).toEqual([...allExceptionTypes].sort());
    expect(new Set(rules.map(rule => rule.id)).size).toBe(rules.length);
  });

  it('keeps replies only where the action reads them', () => {
    for (const rule of rules) {
      if (!actionFields[rule.action].reply) expect(rule.reply).toBe('');
      if (!actionFields[rule.action].retryCount) expect(rule.retryCount).toBe(0);
    }
  });

  it('alerts on the failures the customer only notices late', () => {
    const alerting = rules.filter(rule => rule.alert).map(rule => rule.type);

    expect(alerting).toContain('SKILL_FAILED');
    expect(alerting).toContain('MODEL_UNAVAILABLE');
    expect(alerting).toContain('REFLECTION_EXHAUSTED');
  });
});
