import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, vi } from 'vitest';
import { SchedulingApi } from '../domain/api/scheduling-api';
import { Lesson } from '../domain/models/scheduling-models';
import { SessionStore } from './session';
import { WorkspaceStore } from './workspace';

const lesson = (lessonId: string, startsAt: string) =>
  ({ lessonId, startsAt, kind: 'Practical', status: 'Scheduled' }) as Lesson;

function setup(roles: string[], schoolId = 's1') {
  const api = {
    lessons: vi.fn().mockResolvedValue([lesson('mine', '2099-01-02T08:00:00Z')]),
    schoolLessons: vi
      .fn()
      .mockResolvedValue([
        lesson('late', '2099-01-03T08:00:00Z'),
        lesson('early', '2099-01-01T08:00:00Z'),
      ]),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: SchedulingApi, useValue: api },
      {
        provide: SessionStore,
        useValue: {
          epoch: signal(1),
          catalog: signal(null),
          session: signal({ schoolId }),
          has: (...wanted: string[]) => wanted.some((r) => roles.includes(r)),
        },
      },
    ],
  });
  return { api, store: TestBed.inject(WorkspaceStore) };
}

describe('WorkspaceStore lessons', () => {
  it('loads every lesson of the school for an administrator, in time order', async () => {
    const { api, store } = setup(['Administrator']);
    await store.load();
    expect(api.schoolLessons).toHaveBeenCalledWith('s1', expect.any(String), expect.any(String));
    expect(api.lessons).not.toHaveBeenCalled();
    expect(store.lessons().map((l) => l.lessonId)).toEqual(['early', 'late']);
    expect(store.failed()).toBe(false);
  });

  it('keeps the query window within the 31 days Scheduling allows', async () => {
    const { api, store } = setup(['Administrator']);
    await store.load();
    const [, from, to] = api.schoolLessons.mock.calls[0];
    expect(Date.parse(to) - Date.parse(from)).toBeLessThanOrEqual(31 * 86400000);
  });

  it('loads only their own lessons for an instructor or a learner', async () => {
    for (const role of ['Instructor', 'Student']) {
      TestBed.resetTestingModule();
      const { api, store } = setup([role]);
      await store.load();
      expect(api.lessons).toHaveBeenCalledTimes(1);
      expect(api.schoolLessons).not.toHaveBeenCalled();
      expect(store.lessons().map((l) => l.lessonId)).toEqual(['mine']);
    }
  });

  it('falls back to own lessons while no school is selected', async () => {
    const { api, store } = setup(['Administrator'], '');
    await store.load();
    expect(api.schoolLessons).not.toHaveBeenCalled();
    expect(api.lessons).toHaveBeenCalledTimes(1);
  });

  it('reports a failed read without keeping stale lessons from another context', async () => {
    const { api, store } = setup(['Administrator']);
    api.schoolLessons.mockRejectedValue(new Error('offline'));
    await store.load();
    expect(store.failed()).toBe(true);
    expect(store.loading()).toBe(false);
    expect(store.lessons()).toEqual([]);
  });
});
