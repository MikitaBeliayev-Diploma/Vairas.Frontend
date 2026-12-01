import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, vi } from 'vitest';
import { AuditPage } from './audit';
import { ChatApi } from '../../domain/api/chat-api';
import { LessonAdminApi } from '../../domain/api/lesson-admin-api';
import { SchoolAdminApi } from '../../domain/api/school-admin-api';
import { SessionStore } from '../../core/session';

const entry = {
  operationId: '11111111-1111-4111-8111-111111111111',
  tool: 'preview_lesson_rescheduling',
  outcome: 'Succeeded',
  recordedAt: '2026-12-01T10:05:00Z',
  actorUserId: 'aaaaaaaa-0000-4000-8000-000000000001',
  channel: 'MCP',
  requestDigest: 'f'.repeat(64),
  requestedAt: '2026-12-01T10:00:00Z',
  confirmedByUserId: 'aaaaaaaa-0000-4000-8000-000000000001',
  confirmedAt: '2026-12-01T10:05:00Z',
  errorCode: null,
};

async function render(audit: unknown[]) {
  TestBed.configureTestingModule({
    imports: [AuditPage],
    providers: [
      { provide: ChatApi, useValue: { audit: vi.fn().mockResolvedValue(audit) } },
      { provide: LessonAdminApi, useValue: { lessonReviews: vi.fn().mockResolvedValue([]) } },
      { provide: SchoolAdminApi, useValue: { membershipReviews: vi.fn().mockResolvedValue([]) } },
      {
        provide: SessionStore,
        useValue: { session: signal({ schoolId: 'school' }), catalog: signal(null) },
      },
    ],
  });
  const fixture = TestBed.createComponent(AuditPage);
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve));
  await fixture.whenStable();
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
}

describe('Assistant audit (US-020)', () => {
  it('names who requested the action, the channel and who confirmed it', async () => {
    const text = await render([entry]);
    expect(text).toContain('Requested by');
    expect(text).toContain('User aaaaaaaa');
    expect(text).toContain('AI assistant');
    expect(text).toContain('by user aaaaaaaa');
    expect(text).toContain('preview_lesson_rescheduling');
  });

  it('shows an attempt that was never confirmed together with its refusal code', async () => {
    const text = await render([
      {
        ...entry,
        outcome: 'Expired',
        confirmedAt: null,
        confirmedByUserId: null,
        errorCode: 'PREVIEW_NOT_EXECUTABLE',
      },
    ]);
    expect(text).toContain('Not confirmed');
    expect(text).toContain('PREVIEW_NOT_EXECUTABLE');
  });
});

describe('Assistant audit filter and paging (AC-052)', () => {
  it('asks the server for the chosen outcome and for the page before the oldest entry', async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({
      ...entry,
      operationId: 'op-' + i,
      requestedAt: '2026-11-' + String(10 + (i % 20)).padStart(2, '0') + 'T08:00:00Z',
    }));
    const audit = vi.fn().mockResolvedValue(full);
    TestBed.configureTestingModule({
      imports: [AuditPage],
      providers: [
        { provide: ChatApi, useValue: { audit } },
        { provide: LessonAdminApi, useValue: { lessonReviews: vi.fn().mockResolvedValue([]) } },
        { provide: SchoolAdminApi, useValue: { membershipReviews: vi.fn().mockResolvedValue([]) } },
        {
          provide: SessionStore,
          useValue: { session: signal({ schoolId: 'school' }), catalog: signal(null) },
        },
      ],
    });
    const component = TestBed.createComponent(AuditPage).componentInstance;
    component.outcome.set('Rejected');
    component.operation.set('not-an-id');
    component.reload();
    await new Promise((resolve) => setTimeout(resolve));
    expect(audit).toHaveBeenLastCalledWith('school', {
      outcome: 'Rejected',
      tool: '',
      operationId: '',
    });
    expect(component.more()).toBe(true);
    audit.mockResolvedValue([
      { ...entry, operationId: 'older', requestedAt: '2026-10-01T08:00:00Z' },
    ]);
    await component.older();
    expect(audit).toHaveBeenLastCalledWith(
      'school',
      expect.objectContaining({
        outcome: 'Rejected',
        before: full[99].requestedAt,
        beforeOperationId: 'op-99',
      }),
    );
    expect(component.audit.value()).toHaveLength(101);
    expect(component.more()).toBe(false);
    expect(component.reason('IDENTITY_AMBIGUOUS')).toBe('Identity ambiguous');
    expect(component.explain('RESOURCE_UNAVAILABLE')).not.toBe('RESOURCE_UNAVAILABLE');
  });
});
