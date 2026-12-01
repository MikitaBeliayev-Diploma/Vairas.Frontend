import { describe, expect, it } from 'vitest';
import { planningGap } from './planning-gap';

describe('planning gaps (AC-007, AC-009)', () => {
  it('names a missing input and an owner refusal in words', () => {
    expect(planningGap('Teachers')).toBe('Choose at least one instructor.');
    expect(planningGap('Planning:ENROLLMENT_PROGRAMME_MISMATCH')).toContain(
      'another programme version',
    );
    expect(planningGap('Planning:CATEGORY_MISMATCH')).not.toContain('CATEGORY_MISMATCH');
  });
  it('shows an unknown item unchanged instead of hiding it', () => {
    expect(planningGap('SomethingNew')).toBe('SomethingNew');
    expect(planningGap('Planning:BRAND_NEW_CODE')).toBe('BRAND_NEW_CODE');
  });
});
