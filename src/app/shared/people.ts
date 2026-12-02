import { Injectable, computed, inject } from '@angular/core';
import { SessionStore } from '../core/session';
import { SchoolPerson } from '../domain/models/school-models';
import { shortId } from '../domain/api/school-api';

/**
 * Names of the people of the active school for its administrator. School Management returns them only to a current
 * administrator; for anyone else, or when names are unavailable, every label falls back to the short identifier the
 * pages showed before.
 */
@Injectable({ providedIn: 'root' })
export class PeopleDirectory {
  private readonly session = inject(SessionStore);
  private readonly people = computed(() => this.session.catalog()?.people ?? []);
  private readonly byUser = computed(() => new Map(this.people().map((p) => [p.userId, p])));
  private readonly byStudent = computed(
    () =>
      new Map(
        this.people()
          .filter((p) => p.studentId)
          .map((p) => [p.studentId!, p]),
      ),
  );
  private readonly byTeacher = computed(
    () =>
      new Map(
        this.people()
          .filter((p) => p.teacherId)
          .map((p) => [p.teacherId!, p]),
      ),
  );

  /** Name of a user, or "User 1a2b3c4d". */
  user(userId: string | null | undefined, fallback = 'User') {
    return name(userId ? this.byUser().get(userId) : undefined) ?? fallback + ' ' + shortId(userId);
  }
  /** Name of a learner by student profile, or "Student 1a2b3c4d". */
  student(studentId: string | null | undefined, fallback = 'Student') {
    return (
      name(studentId ? this.byStudent().get(studentId) : undefined) ??
      fallback + ' ' + shortId(studentId)
    );
  }
  /** Name of an instructor by teacher profile, or "Teacher 1a2b3c4d". */
  teacher(teacherId: string | null | undefined, fallback = 'Teacher') {
    return (
      name(teacherId ? this.byTeacher().get(teacherId) : undefined) ??
      fallback + ' ' + shortId(teacherId)
    );
  }
}

function name(person: SchoolPerson | undefined) {
  return person ? (person.firstName + ' ' + person.lastName).trim() || undefined : undefined;
}
