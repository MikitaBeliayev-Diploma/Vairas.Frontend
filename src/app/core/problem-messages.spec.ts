import { describe, it, expect } from 'vitest';
import { outcomeUnknown, problemMessages } from './problem-messages';

describe('Refusals and unknown outcomes', () => {
  it('treats a refusal with its own code as definite, whatever the status', () => {
    expect(outcomeUnknown(503, 'RULE_VERIFICATION_REQUIRED')).toBe(false);
    expect(outcomeUnknown(503, 'VEHICLE_GATE_REQUIRED')).toBe(false);
    expect(outcomeUnknown(503, 'DEPENDENCY_UNAVAILABLE')).toBe(false);
    expect(outcomeUnknown(409, 'RESOURCE_UNAVAILABLE')).toBe(false);
    expect(outcomeUnknown(422, 'BUSINESS_RULE_REJECTED')).toBe(false);
  });
  it('treats a lost answer or a storage failure as an outcome to look up', () => {
    expect(outcomeUnknown(0)).toBe(true);
    expect(outcomeUnknown(500, 'INTERNAL_ERROR')).toBe(true);
    expect(outcomeUnknown(502)).toBe(true);
    expect(outcomeUnknown(504)).toBe(true);
    expect(outcomeUnknown(503)).toBe(true);
    expect(outcomeUnknown(503, 'DATABASE_UNAVAILABLE')).toBe(true);
    expect(outcomeUnknown(503, 'RETRY_REQUIRED')).toBe(true);
  });
  it('explains the refusals a person meets most often in words', () => {
    for (const code of [
      'RESOURCE_UNAVAILABLE',
      'BUSINESS_RULE_REJECTED',
      'RULE_VERIFICATION_REQUIRED',
      'REQUEST_STALE',
      'DRAFT_INCOMPLETE',
      'PREVIEW_STALE',
      'HARD_CONSTRAINTS_UNSATISFIED',
    ])
      expect(problemMessages[code]?.length).toBeGreaterThan(20);
  });
});
