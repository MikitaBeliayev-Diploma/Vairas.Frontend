import { describe, it, expect } from 'vitest';
import { outcomeUnknown, problemMessages, statedReason } from './problem-messages';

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
  it('takes the reason from the title when the code names only the kind of refusal', () => {
    expect(
      statedReason(
        409,
        'RESOURCE_CONFLICT',
        'The training evidence has changed. Prepare the document again.',
      ),
    ).toBe('The training evidence has changed. Prepare the document again.');
    expect(statedReason(422, 'BUSINESS_RULE_REJECTED', ' The contract is cancelled. ')).toBe(
      'The contract is cancelled.',
    );
    expect(statedReason(400, 'VALIDATION_FAILED', 'x'.repeat(300))).toHaveLength(240);
  });
  it('finds no reason in a title that repeats the kind of refusal, in a specific code or in a server failure', () => {
    expect(
      statedReason(409, 'BUSINESS_RULE_REJECTED', 'The operation could not be completed.'),
    ).toBe(null);
    expect(
      statedReason(422, 'BUSINESS_RULE_REJECTED', 'The command violates a business rule.'),
    ).toBe(null);
    expect(statedReason(403, 'ACCESS_DENIED', 'Permission denied for user 42.')).toBe(null);
    expect(statedReason(409, 'RESOURCE_UNAVAILABLE', 'The teacher is booked.')).toBe(null);
    expect(statedReason(503, 'DEPENDENCY_UNAVAILABLE', 'Host db-7 refused the connection.')).toBe(
      null,
    );
    expect(statedReason(422, 'BUSINESS_RULE_REJECTED', undefined)).toBe(null);
    expect(statedReason(422, null, 'The contract is cancelled.')).toBe(null);
  });
  it('keeps no text for the reasons Document Management now states itself', () => {
    for (const code of ['EVIDENCE_STALE', 'READY_EVIDENCE_REQUIRED', 'CLEAN_FILE_REQUIRED'])
      expect(problemMessages[code]).toBeUndefined();
  });
});
