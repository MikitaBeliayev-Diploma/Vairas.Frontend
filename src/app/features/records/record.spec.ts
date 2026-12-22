import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { RecordPage } from './record';
import { LearningApi } from '../../domain/api/learning-api';
import { SchedulingApi } from '../../domain/api/scheduling-api';
import { SessionStore } from '../../core/session';
import { Feedback } from '../../core/feedback';
import { PracticalRecord } from '../../domain/models/learning-models';
const record: PracticalRecord = {
  recordId: 'record',
  enrollmentId: 'e',
  revision: 3,
  factVersion: 2,
  status: 'Pending',
  facts: {
    schoolId: 'school',
    enrollmentId: 'e',
    lessonId: 'lesson',
    programVersionId: 'programme',
    sourceSnapshotId: 'old',
    trainingMinutes: 45,
    distanceKm: 10,
    topicIds: ['topic'],
  },
  responses: [],
};
/** `render` keeps the real template; `catalogTopics` are the topics only an administrator's catalog has. */
function setup(render = false, catalogTopics: { id: string; name: string }[] = []) {
  const api = {
    record: vi.fn().mockResolvedValue(record),
    enrollmentTopics: vi.fn().mockResolvedValue([{ topicId: 'topic', name: 'Parking manoeuvres' }]),
    confirm: vi.fn().mockResolvedValue(undefined),
    dispute: vi.fn().mockResolvedValue(undefined),
    source: vi.fn().mockResolvedValue({ sourceSnapshotId: 'fresh' }),
    revise: vi.fn().mockResolvedValue(undefined),
  };
  const scheduling = {
    practicalLesson: vi.fn().mockResolvedValue({
      lessonId: 'lesson',
      startsAt: '2026-12-14T08:00:00Z',
      actualStart: '2026-12-14T08:05:00Z',
    }),
  };
  const feedback = { done: vi.fn() };
  TestBed.configureTestingModule({
    imports: [RecordPage],
    providers: [
      provideRouter([]),
      { provide: LearningApi, useValue: api },
      { provide: SchedulingApi, useValue: scheduling },
      {
        provide: SessionStore,
        useValue: {
          catalog: signal({ topics: catalogTopics }),
          session: signal({ role: 'Student' }),
          has: () => false,
        },
      },
      { provide: Feedback, useValue: feedback },
    ],
  });
  if (!render) TestBed.overrideComponent(RecordPage, { set: { template: '' } });
  const fixture = TestBed.createComponent(RecordPage);
  fixture.componentRef.setInput('recordId', 'record');
  return { page: fixture.componentInstance, api, scheduling, feedback, fixture };
}
describe('Practical record page', () => {
  it('confirms and disputes the exact current facts and reloads from the server', async () => {
    const { page, api } = setup();
    await page.load();
    await page.confirm();
    expect(api.confirm).toHaveBeenCalledWith(record);
    await page.dispute('Incorrect distance');
    expect(api.dispute).toHaveBeenCalledWith(record, 'Incorrect distance');
    expect(api.record).toHaveBeenCalledTimes(3);
  });
  it('requires a correction reason and submits a new authoritative source snapshot', async () => {
    const { page, api, feedback } = setup();
    await page.load();
    page.edit();
    expect(page.form.value.trainingMinutes).toBe(45);
    await page.revise();
    expect(api.revise).not.toHaveBeenCalled();
    page.form.patchValue({ reason: 'Corrected duration', trainingMinutes: 50 });
    await page.revise();
    expect(api.revise).toHaveBeenCalledWith(record, {
      ...record.facts,
      sourceSnapshotId: 'fresh',
      trainingMinutes: 50,
      correctionReason: 'Corrected duration',
    });
    expect(page.editing()).toBe(false);
    expect(feedback.done).toHaveBeenCalledWith(expect.stringContaining('Previous confirmations'));
  });
  it('does not report success for a failed operation and allows retry', async () => {
    const { page, api, feedback } = setup();
    await page.load();
    api.confirm.mockRejectedValueOnce(new Error('Conflict'));
    await page.confirm();
    expect(page.error()).toContain('could not be completed');
    expect(feedback.done).not.toHaveBeenCalled();
    expect(page.busy()).toBe(false);
    await page.confirm();
    expect(feedback.done).toHaveBeenCalled();
  });
  it('ignores obsolete loads and surfaces current read errors', async () => {
    const { page, api } = setup();
    let resolve!: (v: PracticalRecord) => void;
    api.record.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const pending = page.load('old');
    api.record.mockResolvedValueOnce({ ...record, revision: 4 });
    await page.load('new');
    resolve(record);
    await pending;
    expect(page.record()?.revision).toBe(4);
    api.record.mockRejectedValueOnce(new Error('Missing'));
    await page.load('new');
    expect(page.failed()).toBe(true);
    expect(page.record()).toBeNull();
  });
  it('names the topics and dates the lesson for a person without the administrator catalog', async () => {
    const { page, api, scheduling, fixture } = setup(true);
    fixture.detectChanges();
    await vi.waitFor(() => expect(page.lessonDate()).toBe('2026-12-14T08:05:00Z'));
    // Both are read for the record's own enrollment and lesson, with this person's authority.
    expect(api.enrollmentTopics).toHaveBeenCalledWith('e');
    expect(scheduling.practicalLesson).toHaveBeenCalledWith('lesson');
    expect(page.topics()).toEqual([{ id: 'topic', name: 'Parking manoeuvres' }]);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Parking manoeuvres');
    expect(text).toMatch(/Lesson date: 14 Dec, 10:05\s+·\s+Record revision 3/);
    expect(text).not.toContain('Not recorded');
  });
  it('shows the planned start when the lesson has no actual interval', async () => {
    const { page, scheduling } = setup();
    scheduling.practicalLesson.mockResolvedValue({
      lessonId: 'lesson',
      startsAt: '2026-12-14T08:00:00Z',
      actualStart: null,
    });
    await page.load();
    await vi.waitFor(() => expect(page.lessonDate()).toBe('2026-12-14T08:00:00Z'));
  });
  it('keeps the record usable when topic names and the lesson cannot be read', async () => {
    const { page, api, scheduling, fixture } = setup(true, [{ id: 'topic', name: 'From catalog' }]);
    api.enrollmentTopics.mockRejectedValue(new Error('Missing'));
    scheduling.practicalLesson.mockRejectedValue(new Error('Missing'));
    fixture.detectChanges();
    await vi.waitFor(() => expect(scheduling.practicalLesson).toHaveBeenCalled());
    await fixture.whenStable();
    fixture.detectChanges();
    expect(page.failed()).toBe(false);
    expect(page.record()).toEqual(record);
    // The administrator's catalog still names the topic; an unknown date is left out, not reported as missing.
    expect(page.topics()).toEqual([{ id: 'topic', name: 'From catalog' }]);
    expect(page.lessonDate()).toBeNull();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Record revision 3');
    expect(text).not.toContain('Lesson date');
  });
  it('does not read known topics and lesson again when the record is reloaded', async () => {
    const { page, api, scheduling } = setup();
    await page.load();
    await vi.waitFor(() => expect(page.lessonDate()).not.toBeNull());
    await page.confirm();
    expect(api.record).toHaveBeenCalledTimes(2);
    expect(api.enrollmentTopics).toHaveBeenCalledTimes(1);
    expect(scheduling.practicalLesson).toHaveBeenCalledTimes(1);
    expect(page.topics()).toEqual([{ id: 'topic', name: 'Parking manoeuvres' }]);
  });
});
