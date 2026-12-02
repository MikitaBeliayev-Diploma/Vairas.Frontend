import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect } from 'vitest';
import { PeopleDirectory } from './people';
import { SessionStore } from '../core/session';
import { Catalog } from '../domain/models/school-models';

function directory(people: Catalog['people']) {
  TestBed.configureTestingModule({
    providers: [{ provide: SessionStore, useValue: { catalog: signal({ people } as Catalog) } }],
  });
  return TestBed.inject(PeopleDirectory);
}

describe('PeopleDirectory', () => {
  it('names people the administrator may see by user, student and teacher identifier', () => {
    const people = directory([
      {
        userId: 'u1',
        firstName: 'Saule',
        lastName: 'Student',
        roles: ['Student'],
        studentId: 's1',
        teacherId: null,
      },
      {
        userId: 'u2',
        firstName: 'Tomas',
        lastName: 'Teacher',
        roles: ['Teacher'],
        studentId: null,
        teacherId: 't2',
      },
    ]);
    expect(people.user('u1')).toBe('Saule Student');
    expect(people.student('s1')).toBe('Saule Student');
    expect(people.teacher('t2')).toBe('Tomas Teacher');
  });
  it('falls back to the short identifier when no name is known', () => {
    const people = directory(undefined);
    expect(people.student('12345678-aaaa')).toBe('Student 12345678');
    expect(people.teacher('abcdef12-bbbb')).toBe('Teacher abcdef12');
    expect(people.user('99999999-cccc', 'user')).toBe('user 99999999');
    expect(people.user(null)).toBe('User —');
  });
});
