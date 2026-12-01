import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { ARRIVAL_GRACE_MS, neverArrived } from './never-arrived';

describe('lost command lookup (AC-102)', () => {
  const missing = new HttpErrorResponse({ status: 404 });
  it('keeps the outcome unknown while the request may still be in flight', () => {
    expect(neverArrived(missing, 1000, 1000 + ARRIVAL_GRACE_MS - 1)).toBe(false);
  });
  it('concludes that nothing was changed once the operation is still unknown after the grace period', () => {
    expect(neverArrived(missing, 1000, 1000 + ARRIVAL_GRACE_MS)).toBe(true);
  });
  it('never concludes that from an outage or a refusal', () => {
    expect(neverArrived(new HttpErrorResponse({ status: 503 }), 0, ARRIVAL_GRACE_MS * 10)).toBe(
      false,
    );
    expect(neverArrived(new Error('offline'), 0, ARRIVAL_GRACE_MS * 10)).toBe(false);
  });
});
