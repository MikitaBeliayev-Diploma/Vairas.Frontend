import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, vi } from 'vitest';
import { RulesPage } from './rules';
import { LessonAdminApi } from '../../domain/api/lesson-admin-api';
import { SessionStore } from '../../core/session';

describe('School rule history', () => {
  it('loads historical rules from Scheduling without browser records', async () => {
    localStorage.clear();
    const api = {
      ruleHistory: vi.fn().mockResolvedValue([
        {
          ruleVersionId: 'v1',
          ruleId: 'r1',
          revision: 2,
          effectiveNow: true,
          superseded: false,
          verificationStatus: 'Verified',
        },
        {
          ruleVersionId: 'v0',
          ruleId: 'r1',
          revision: 1,
          effectiveNow: false,
          superseded: true,
          verificationStatus: 'Verified',
        },
      ]),
    };
    TestBed.configureTestingModule({
      imports: [RulesPage],
      providers: [
        { provide: LessonAdminApi, useValue: api },
        { provide: SessionStore, useValue: { session: signal({ schoolId: 'school' }) } },
      ],
    });
    const fixture = TestBed.createComponent(RulesPage);
    await fixture.componentInstance.loadHistory();
    expect(api.ruleHistory).toHaveBeenCalledWith('school');
    expect(fixture.componentInstance.published().map((r) => r.status)).toEqual([
      'Effective',
      'Superseded',
    ]);
    expect(localStorage.length).toBe(0);
  });
});

describe('School rule scope and period (AC-069)', () => {
  function page(api: Record<string, unknown>) {
    const catalog = {
      branches: [{ id: 'b1', name: 'Centre' }],
      groups: [{ id: 'g1', name: 'Evening B', categoryCode: 'B' }],
      teachers: [{ id: 't1', name: 'Instructor One' }],
      vehicles: [{ id: 'v1', label: 'ABC 123' }],
      enrollments: [
        { studentId: 's1', name: 'Learner One' },
        { studentId: 's1', name: 'Learner One' },
      ],
    };
    TestBed.configureTestingModule({
      imports: [RulesPage],
      providers: [
        { provide: LessonAdminApi, useValue: api },
        {
          provide: SessionStore,
          useValue: { session: signal({ schoolId: 'school' }), catalog: signal(catalog) },
        },
      ],
    });
    return TestBed.createComponent(RulesPage).componentInstance;
  }

  it('offers the resources of the chosen scope, each learner once', () => {
    const component = page({ ruleHistory: vi.fn().mockResolvedValue([]) });
    for (const [kind, name] of [
      ['Branch', 'Centre'],
      ['Group', 'Evening B'],
      ['Instructor', 'Instructor One'],
      ['Vehicle', 'ABC 123'],
      ['Student', 'Learner One'],
    ]) {
      component.form.patchValue({ scopeKind: kind });
      expect(component.scopeOptions().map((o) => o.name)).toEqual([name]);
    }
    component.form.patchValue({ scopeKind: 'School' });
    expect(component.scopeOptions()).toEqual([]);
    expect(
      component.scopeName({
        ruleVersionId: 'x',
        ruleId: 'r',
        revision: 1,
        status: 'Effective',
        scopeKind: 'Vehicle',
        scopeResourceId: 'v1',
      }),
    ).toBe('vehicle ABC 123');
  });

  it('publishes the scope and the end date, and refuses a scope without a resource', async () => {
    const api = {
      ruleHistory: vi.fn().mockResolvedValue([]),
      createRule: vi.fn().mockResolvedValue({ ruleVersionId: 'v', ruleId: 'r', revision: 1 }),
    };
    const component = page(api);
    component.form.patchValue({
      effectiveFrom: '2031-01-01T08:00',
      effectiveTo: '2031-02-01T08:00',
      scopeKind: 'Vehicle',
      sourceReference: 'Order 12',
      reason: 'Workshop days',
    });
    await component.publish();
    expect(api.createRule).not.toHaveBeenCalled();
    component.form.patchValue({ scopeResourceId: 'v1' });
    await component.publish();
    expect(api.createRule).toHaveBeenCalledWith(
      expect.objectContaining({
        scopeKind: 'Vehicle',
        scopeResourceId: 'v1',
        effectiveTo: expect.stringContaining('2031-02-01'),
      }),
      expect.any(String),
    );
    api.createRule.mockClear();
    component.form.patchValue({ effectiveTo: '2030-12-01T08:00' });
    await component.publish();
    expect(api.createRule).not.toHaveBeenCalled();
  });
});
