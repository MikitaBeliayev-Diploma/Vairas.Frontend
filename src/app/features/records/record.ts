import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { LearningApi } from '../../domain/api/learning-api';
import { SchedulingApi } from '../../domain/api/scheduling-api';
import { SessionStore } from '../../core/session';
import { Feedback } from '../../core/feedback';
import { PracticalRecord } from '../../domain/models/learning-models';
import { PageHeader } from '../../shared/page-header';
import { AsyncState } from '../../shared/async-state';
import { SchoolDatePipe } from '../../shared/school-date';
import { RecordReview } from './record-review';
/** A problem found in the form before anything is sent; its text is shown as is. */
class FormProblem extends Error {}
@Component({
  imports: [
    RouterLink,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    PageHeader,
    AsyncState,
    SchoolDatePipe,
    RecordReview,
  ],
  templateUrl: './record.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordPage {
  readonly recordId = input.required<string>();
  readonly auth = inject(SessionStore);
  private readonly api = inject(LearningApi);
  private readonly scheduling = inject(SchedulingApi);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  private generation = 0;
  private described = '';
  readonly record = signal<PracticalRecord | null>(null);
  /** Topics of the enrollment's programme as Learning Tracking returns them to this person. */
  private readonly enrollmentTopics = signal<{ id: string; name: string }[]>([]);
  /** Topic names for the record: the enrollment's own, else the administrator's catalog. */
  readonly topics = computed(() =>
    this.enrollmentTopics().length ? this.enrollmentTopics() : (this.auth.catalog()?.topics ?? []),
  );
  /** When the lesson took place; the record carries the lesson identifier only, the time is read from Scheduling. */
  readonly lessonDate = signal<string | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly editing = signal(false);
  readonly error = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    trainingMinutes: [50, [Validators.required, Validators.min(1)]],
    distanceKm: [0, [Validators.required, Validators.min(0)]],
    durationExplanation: ['', Validators.maxLength(1000)],
    reason: ['', [Validators.required, Validators.maxLength(1000)]],
  });
  constructor() {
    effect(() => {
      void this.load(this.recordId());
    });
  }
  async load(id = this.recordId()) {
    const generation = ++this.generation;
    this.loading.set(true);
    this.failed.set(false);
    this.record.set(null);
    if (id !== this.described) {
      this.described = id;
      this.enrollmentTopics.set([]);
      this.lessonDate.set(null);
    }
    try {
      const record = await this.api.record(id);
      if (!this.destroy.destroyed && generation === this.generation) {
        this.record.set(record);
        this.describe(record, id);
      }
    } catch {
      if (!this.destroy.destroyed && generation === this.generation) this.failed.set(true);
    } finally {
      if (!this.destroy.destroyed && generation === this.generation) this.loading.set(false);
    }
  }
  /**
   * Reads what the record names by identifier only: its topics and its lesson. Both reads are optional, so a
   * refusal leaves the record usable; what is already known is not read again when the record is reloaded.
   */
  private describe(record: PracticalRecord, id: string) {
    const current = () => !this.destroy.destroyed && id === this.described;
    if (!this.enrollmentTopics().length)
      void this.api
        .enrollmentTopics(record.enrollmentId)
        .then(
          (rows) =>
            current() &&
            this.enrollmentTopics.set(rows.map((t) => ({ id: t.topicId, name: t.name }))),
        )
        .catch(() => undefined);
    if (!this.lessonDate())
      void this.scheduling
        .practicalLesson(record.facts.lessonId)
        .then((lesson) => current() && this.lessonDate.set(lesson.actualStart ?? lesson.startsAt))
        .catch(() => undefined);
  }
  async confirm() {
    await this.perform(async () => {
      await this.api.confirm(this.record()!);
      this.feedback.done('Your confirmation was recorded for the exact fact version.');
      await this.load();
    });
  }
  async dispute(reason: string) {
    await this.perform(async () => {
      await this.api.dispute(this.record()!, reason);
      this.feedback.done(
        'Dispute recorded. These minutes do not count until corrected and reconfirmed.',
      );
      await this.load();
    });
  }
  edit() {
    this.form.patchValue({
      trainingMinutes: this.record()!.facts.trainingMinutes,
      distanceKm: this.record()!.facts.distanceKm,
      durationExplanation: this.record()!.facts.durationExplanation ?? '',
      reason: '',
    });
    this.editing.set(true);
  }
  async revise() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    await this.perform(async () => {
      const record = this.record()!;
      const source = await this.api.source(record.facts.lessonId);
      const v = this.form.getRawValue();
      const explanation = v.durationExplanation.trim();
      // The owner compares with the exact interval, seconds included.
      if (source.actualStart && source.actualEnd) {
        const actual = (Date.parse(source.actualEnd) - Date.parse(source.actualStart)) / 60000;
        if (v.trainingMinutes > actual)
          throw new FormProblem(
            `Teaching minutes cannot exceed the actual lesson interval (${Math.floor(actual)} minutes).`,
          );
        if (v.trainingMinutes < actual && !explanation)
          throw new FormProblem(
            'Explain why fewer teaching minutes than the lesson interval are recorded.',
          );
      }
      await this.api.revise(record, {
        ...record.facts,
        sourceSnapshotId: source.sourceSnapshotId,
        trainingMinutes: v.trainingMinutes,
        distanceKm: v.distanceKm,
        durationExplanation: explanation || undefined,
        correctionReason: v.reason,
      });
      this.editing.set(false);
      this.feedback.done('A new fact version was created. Previous confirmations no longer count.');
      await this.load();
    });
  }
  private async perform(task: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await task();
    } catch (error) {
      // A local check explains itself; a server refusal is explained by the global message.
      this.error.set(
        error instanceof FormProblem
          ? error.message
          : 'The action could not be completed. Reload the record before reviewing it again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
