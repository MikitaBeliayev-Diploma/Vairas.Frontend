import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { apiInterceptor } from './http';
import { SessionStore } from './session';
import { Feedback } from './feedback';
function setup() {
  const auth = {
    session: signal(null),
    cancelled: new Subject<void>(),
    refresh: vi.fn().mockRejectedValue(new Error('refresh unavailable')),
    reset: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: Router, useValue: { navigateByUrl: vi.fn().mockResolvedValue(true) } },
      provideHttpClient(withInterceptors([apiInterceptor])),
      provideHttpClientTesting(),
      { provide: SessionStore, useValue: auth },
    ],
  });
  return {
    http: TestBed.inject(HttpClient),
    controller: TestBed.inject(HttpTestingController),
    feedback: TestBed.inject(Feedback),
    auth,
  };
}
describe('API request boundary', () => {
  it.each([
    [401, 'Sign in again'],
    [404, 'not found'],
    [500, 'could not complete'],
    [503, 'unavailable'],
  ] as const)('handles HTTP %s with the appropriate recovery message', async (status, message) => {
    const { http, controller, feedback, auth } = setup();
    http.get('/api/v1/anything').subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/anything').flush(
      {
        title: 'Unexpected backend details',
        code: 'HTTP_ERROR',
        correlationId: 'test-reference',
      },
      { status, statusText: 'Rejected' },
    );
    await vi.waitFor(() => expect(feedback.error()).toContain(message));
    if (status >= 500) expect(feedback.error()).not.toContain('Unexpected backend details');
    if (status === 401) expect(auth.reset).toHaveBeenCalledOnce();
    controller.verify();
  });
  it('adds a correlation ID and displays a safe permission error', () => {
    const { http, controller, feedback } = setup();
    http.get('/api/v1/anything').subscribe({ error: () => undefined });
    const req = controller.expectOne('/api/v1/anything');
    expect(req.request.headers.get('X-Correlation-ID')).toMatch(/^[0-9a-f-]{36}$/);
    req.flush(
      { title: 'Permission denied', code: 'ACCESS_DENIED', correlationId: 'test-reference' },
      { status: 403, statusText: 'Forbidden' },
    );
    expect(feedback.error()).toContain('permission');
    expect(feedback.error()).toContain('test-reference');
    controller.verify();
  });
  it.each([
    [409, 'RESOURCE_UNAVAILABLE', 'not available'],
    [503, 'RULE_VERIFICATION_REQUIRED', 'not verified'],
    [422, 'READINESS_REQUIREMENTS_NOT_SATISFIED', 'prerequisites'],
  ])('explains a refusal by its code instead of its status (%s %s)', (status, code, text) => {
    const { http, controller, feedback } = setup();
    http.post('/api/v1/anything', {}).subscribe({ error: () => undefined });
    controller
      .expectOne('/api/v1/anything')
      .flush(
        { title: 'Rejected', code, correlationId: 'test-reference' },
        { status, statusText: 'Rejected' },
      );
    expect(feedback.error()).toContain(text);
    expect(feedback.error()).not.toContain('service is unavailable');
    expect(feedback.error()).not.toContain('information changed');
    controller.verify();
  });
  it.each([
    [422, 'BUSINESS_RULE_REJECTED', 'The contract is cancelled.'],
    [409, 'RESOURCE_CONFLICT', 'The training evidence has changed. Prepare the document again.'],
    [400, 'VALIDATION_FAILED', 'A signed copy must be a PDF file.'],
  ])(
    'shows the reason a service states with a code of a kind of refusal (%s %s)',
    (status, code, title) => {
      const { http, controller, feedback } = setup();
      http.post('/api/v1/anything', {}).subscribe({ error: () => undefined });
      controller
        .expectOne('/api/v1/anything')
        .flush(
          { title, code, correlationId: 'test-reference' },
          { status, statusText: 'Rejected' },
        );
      expect(feedback.error()).toContain(title);
      expect(feedback.error()).not.toContain('scheduling rule');
      expect(feedback.error()).not.toContain('Code: ');
      expect(feedback.error()).toContain('test-reference');
      controller.verify();
    },
  );
  it('says the reason a service names beside the kind of refusal in the text of that reason', () => {
    const { http, controller, feedback } = setup();
    http.post('/api/v1/anything', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/anything').flush(
      {
        title: 'The invitation is no longer pending.',
        code: 'RESOURCE_GONE',
        reason: 'INVITATION_TERMINAL',
        correlationId: 'test-reference',
      },
      { status: 410, statusText: 'Gone' },
    );
    expect(feedback.error()).toContain('already accepted, revoked or has expired');
    expect(feedback.error()).not.toContain('no longer pending');
    controller.verify();
  });
  it('says a reason it has no text for in the sentence of the service', () => {
    const { http, controller, feedback } = setup();
    http.post('/api/v1/anything', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/anything').flush(
      {
        title: 'The invitation has expired.',
        code: 'RESOURCE_GONE',
        reason: 'INVITATION_EXPIRED',
        correlationId: 'test-reference',
      },
      { status: 410, statusText: 'Gone' },
    );
    expect(feedback.error()).toContain('The invitation has expired.');
    controller.verify();
  });
  it('keeps the sentence of the service when the reason only repeats the kind of refusal', () => {
    const { http, controller, feedback } = setup();
    http.post('/api/v1/anything', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/anything').flush(
      {
        title: 'A group needs a name.',
        code: 'BUSINESS_RULE_REJECTED',
        reason: 'BUSINESS_RULE_REJECTED',
        correlationId: 'test-reference',
      },
      { status: 422, statusText: 'Rejected' },
    );
    expect(feedback.error()).toContain('A group needs a name.');
    expect(feedback.error()).not.toContain('scheduling rule');
    controller.verify();
  });
  it('keeps the text of the code when the title repeats the kind of refusal', () => {
    const { http, controller, feedback } = setup();
    http.post('/api/v1/anything', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/anything').flush(
      {
        title: 'The operation could not be completed.',
        code: 'BUSINESS_RULE_REJECTED',
        correlationId: 'test-reference',
      },
      { status: 409, statusText: 'Conflict' },
    );
    expect(feedback.error()).toContain('scheduling rule');
    controller.verify();
  });
  it('cancels an outstanding request when the actor or school context changes', () => {
    const { http, controller, auth } = setup();
    const next = vi.fn();
    http.get('/api/v1/anything').subscribe(next);
    const req = controller.expectOne('/api/v1/anything');
    auth.cancelled.next();
    expect(req.cancelled).toBe(true);
    expect(next).not.toHaveBeenCalled();
    controller.verify();
  });
});
