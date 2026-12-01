import { HttpErrorResponse } from '@angular/common/http';

/** How long after a lost request the server may still be working on it. */
export const ARRIVAL_GRACE_MS = 60_000;

/**
 * AC-102: a command whose answer was lost is looked up by its operation. The owner records the operation in the same
 * transaction as the change, so "no such operation" long enough after the request means the request never reached the
 * owner and nothing was changed. Earlier than that the request may still be in flight, so the outcome stays unknown.
 */
export function neverArrived(error: unknown, lostAt: number, now = Date.now()): boolean {
  return (
    error instanceof HttpErrorResponse && error.status === 404 && now - lostAt >= ARRIVAL_GRACE_MS
  );
}
