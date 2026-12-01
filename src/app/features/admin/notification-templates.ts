import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { NotificationTemplate, NotificationsApi } from '../../domain/api/notifications-api';
import { SessionStore } from '../../core/session';
import { PageHeader } from '../../shared/page-header';
import { AsyncState } from '../../shared/async-state';
import { SchoolDatePipe } from '../../shared/school-date';
import { Mutations, Resource } from '../../shared/resource';

const TYPES: { code: string; label: string }[] = [
  { code: 'LessonScheduled', label: 'Lesson scheduled' },
  { code: 'LessonRescheduled', label: 'Lesson time changed' },
  { code: 'LessonCancelled', label: 'Lesson cancelled' },
  { code: 'LessonReminder', label: 'Lesson reminder' },
  { code: 'AssessmentPassed', label: 'Assessment passed' },
  { code: 'AssessmentFailed', label: 'Assessment not passed' },
];

/** US-011 / AC-027: the school's own texts for the messages sent after a lesson or assessment change. */
@Component({
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    PageHeader,
    AsyncState,
    SchoolDatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      eyebrow="ADMINISTRATION"
      heading="Notification texts"
      description="What learners and instructors receive by e-mail when a lesson or an assessment result changes."
    />
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Texts in use</h2>
          <p class="muted">
            An event without its own text uses the standard one: the school name and a link to the
            application. A message never carries more than the placeholders below.
          </p>
        </div>
        <p-button label="Refresh" [text]="true" (onClick)="templates.load()" />
      </div>
      <app-async-state
        [loading]="templates.loading()"
        [error]="templates.failed()"
        (retry)="templates.load()"
      />
      <div class="record-list">
        @for (type of types; track type.code) {
          <div class="record-row">
            <div>
              <strong>{{ type.label }}</strong>
              @if (active()[type.code]; as t) {
                <small
                  >{{ t.subjectTemplate }} · revision {{ t.revision }} · changed
                  {{ t.updatedAt | schoolDate }}</small
                >
              } @else {
                <small>Standard text</small>
              }
            </div>
            <p-button
              [label]="active()[type.code] ? 'Edit' : 'Write own text'"
              size="small"
              [outlined]="true"
              (onClick)="edit(type.code)"
            />
            @if (active()[type.code]; as t) {
              <p-button
                label="Return to standard"
                size="small"
                [text]="true"
                [disabled]="m.busy()"
                (onClick)="archive(t)"
              />
            }
          </div>
        }
      </div>
    </section>
    @if (editing(); as code) {
      <section class="panel">
        <div class="panel-header">
          <h2>{{ label(code) }}</h2>
        </div>
        <form [formGroup]="form" (ngSubmit)="save(code)">
          <div class="field">
            <label for="template-subject">Subject</label
            ><input pInputText id="template-subject" formControlName="subjectTemplate" />
          </div>
          <div class="field">
            <label for="template-body">Text</label
            ><textarea
              pInputText
              id="template-body"
              rows="5"
              formControlName="bodyTemplate"
              aria-describedby="template-hint"
            ></textarea>
            <small id="template-hint" class="muted"
              >Placeholders: {{ placeholders }}. Times are written in UTC.</small
            >
          </div>
          <div class="actions">
            <p-button label="Cancel" [text]="true" (onClick)="editing.set('')" />
            <p-button type="submit" label="Save" [disabled]="form.invalid || m.busy()" />
          </div>
        </form>
      </section>
    }
  `,
})
export class NotificationTemplatesPage implements OnInit {
  private readonly auth = inject(SessionStore);
  private readonly api = inject(NotificationsApi);
  readonly m = new Mutations();
  readonly types = TYPES;
  readonly placeholders = '{{schoolName}}, {{appLink}}, {{startsAt}}, {{endsAt}}';
  private readonly schoolId = computed(() => this.auth.session()?.schoolId ?? '');
  readonly templates = new Resource<NotificationTemplate[]>([], () =>
    this.api.templates(this.schoolId()),
  );
  /** The one active text per event type. */
  readonly active = computed(() => {
    const byType: Partial<Record<string, NotificationTemplate>> = {};
    for (const t of this.templates.value()) if (t.status === 'Active') byType[t.type] = t;
    return byType;
  });
  readonly editing = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    subjectTemplate: ['', [Validators.required, Validators.maxLength(200)]],
    bodyTemplate: ['', [Validators.required, Validators.maxLength(2000)]],
  });
  ngOnInit() {
    void this.templates.load();
  }
  label(code: string) {
    return TYPES.find((t) => t.code === code)?.label ?? code;
  }
  edit(code: string) {
    const current = this.active()[code];
    this.form.reset({
      subjectTemplate: current?.subjectTemplate ?? '',
      bodyTemplate:
        current?.bodyTemplate ??
        '{{schoolName}}: open the Vairas application for details: {{appLink}}',
    });
    this.editing.set(code);
  }
  async save(code: string) {
    if (this.form.invalid) return;
    const input = this.form.getRawValue();
    const current = this.active()[code];
    const done = await this.m.run(
      () =>
        current
          ? this.api.update(this.schoolId(), current, input, this.m.key('template-' + code))
          : this.api.create(
              this.schoolId(),
              { type: code, ...input },
              this.m.key('template-' + code),
            ),
      'Notification text saved.',
      'template-' + code,
    );
    if (done !== undefined) {
      this.editing.set('');
      await this.templates.load();
    }
  }
  async archive(template: NotificationTemplate) {
    const scope = 'archive-' + template.templateId;
    const done = await this.m.run(
      () => this.api.archive(this.schoolId(), template, this.m.key(scope)),
      'The standard text is used again.',
      scope,
    );
    if (done !== undefined) await this.templates.load();
  }
}
