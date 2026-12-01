import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { NotificationTemplatesPage } from './notification-templates';
import { NotificationsApi } from '../../domain/api/notifications-api';
import { SessionStore } from '../../core/session';
import { Feedback } from '../../core/feedback';

const template = {
  templateId: 't1',
  type: 'LessonCancelled',
  subjectTemplate: 'Lesson cancelled by the school',
  bodyTemplate: '{{schoolName}}: {{appLink}}',
  status: 'Active',
  revision: 3,
  updatedAt: '2026-12-01T09:00:00Z',
};

async function page(api: Record<string, unknown>) {
  TestBed.configureTestingModule({
    imports: [NotificationTemplatesPage],
    providers: [
      { provide: NotificationsApi, useValue: api },
      { provide: SessionStore, useValue: { session: signal({ schoolId: 'school' }) } },
      { provide: Feedback, useValue: { ok: vi.fn(), fail: vi.fn(), problem: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(NotificationTemplatesPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('Notification texts (US-011, AC-027)', () => {
  it('shows the school text where one exists and the standard text elsewhere', async () => {
    const fixture = await page({ templates: vi.fn().mockResolvedValue([template]) });
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Lesson cancelled by the school');
    expect(text).toContain('revision 3');
    expect(text.match(/Standard text/g)?.length).toBe(5);
  });

  it('updates the existing text with its revision and creates a missing one', async () => {
    const api = {
      templates: vi.fn().mockResolvedValue([template]),
      update: vi.fn().mockResolvedValue({}),
      create: vi.fn().mockResolvedValue({}),
    };
    const fixture = await page(api);
    const component = fixture.componentInstance;
    component.edit('LessonCancelled');
    component.form.patchValue({ subjectTemplate: 'Changed' });
    await component.save('LessonCancelled');
    expect(api.update).toHaveBeenCalledWith(
      'school',
      template,
      { subjectTemplate: 'Changed', bodyTemplate: '{{schoolName}}: {{appLink}}' },
      expect.any(String),
    );
    component.edit('LessonReminder');
    component.form.patchValue({ subjectTemplate: 'Reminder' });
    await component.save('LessonReminder');
    expect(api.create).toHaveBeenCalledWith(
      'school',
      expect.objectContaining({ type: 'LessonReminder', subjectTemplate: 'Reminder' }),
      expect.any(String),
    );
  });
});
