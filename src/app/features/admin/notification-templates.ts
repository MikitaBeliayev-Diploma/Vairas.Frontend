import { PeopleDirectory } from '../../shared/people';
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
import {
  NotificationDeliveryItem,
  NotificationTemplate,
  NotificationsApi,
} from '../../domain/api/notifications-api';
import { SessionStore } from '../../core/session';
import { PageHeader } from '../../shared/page-header';
import { AsyncState } from '../../shared/async-state';
import { SchoolDatePipe } from '../../shared/school-date';
import { Mutations, Resource, shortId } from '../../shared/resource';
import { Status } from '../../shared/status';

const TYPES: { code: string; label: string }[] = [
  { code: 'LessonScheduled', label: 'Lesson scheduled' },
  { code: 'LessonRescheduled', label: 'Lesson time changed' },
  { code: 'LessonCancelled', label: 'Lesson cancelled' },
  { code: 'LessonReminder', label: 'Lesson reminder' },
  { code: 'AssessmentPassed', label: 'Assessment passed' },
  { code: 'AssessmentFailed', label: 'Assessment not passed' },
];

const AUDIENCES: { code: string; label: string }[] = [
  { code: 'All', label: 'Everybody' },
  { code: 'Student', label: 'Learners' },
  { code: 'Teacher', label: 'Instructors' },
];

/**
 * US-011 / AC-027: the texts a school sends after a lesson or assessment change, worded per audience where the
 * school wants that, and the delivery state of what was sent.
 */
@Component({
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    PageHeader,
    AsyncState,
    SchoolDatePipe,
    Status,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      eyebrow="ADMINISTRATION"
      heading="Notifications"
      description="What learners and instructors receive by e-mail when a lesson or an assessment result changes, and how delivery went."
    />
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Texts in use</h2>
          <p class="muted">
            An event without its own text uses the standard one: the school name and a link to the
            application. A text for learners or for instructors replaces the text for everybody for
            that audience. A message never carries more than the placeholders below.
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
              @for (audience of audiences; track audience.code) {
                @if (active()[type.code + '|' + audience.code]; as t) {
                  <small
                    >{{ audience.label }}: {{ t.subjectTemplate }} · revision {{ t.revision }} ·
                    changed {{ t.updatedAt | schoolDate }}</small
                  >
                }
              }
              @if (!hasOwn(type.code)) {
                <small>Standard text</small>
              }
            </div>
            @for (audience of audiences; track audience.code) {
              <p-button
                [label]="buttonLabel(type.code, audience)"
                size="small"
                [outlined]="audience.code === 'All'"
                [text]="audience.code !== 'All'"
                (onClick)="edit(type.code, audience.code)"
              />
            }
          </div>
        }
      </div>
    </section>
    @if (editing(); as key) {
      <section class="panel">
        <div class="panel-header">
          <h2>{{ label(key) }}</h2>
        </div>
        <form [formGroup]="form" (ngSubmit)="save(key)">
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
            @if (active()[key]; as current) {
              <p-button
                label="Remove this text"
                [text]="true"
                [disabled]="m.busy()"
                (onClick)="archive(current)"
              />
            }
            <p-button type="submit" label="Save" [disabled]="form.invalid || m.busy()" />
          </div>
        </form>
      </section>
    }
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Delivery</h2>
          <p class="muted">
            The latest notifications of the school and their delivery state. The text and the
            address are not shown.
          </p>
        </div>
        <p-button label="Refresh" [text]="true" (onClick)="deliveries.load()" />
      </div>
      <app-async-state
        [loading]="deliveries.loading()"
        [error]="deliveries.failed()"
        [empty]="!deliveries.loading() && !deliveries.failed() && !deliveries.value().length"
        title="Nothing was sent yet"
        description="Notifications appear here after a lesson or an assessment result changes."
        (retry)="deliveries.load()"
      />
      <div class="record-list">
        @for (n of deliveries.value(); track n.notificationId) {
          <div class="record-row">
            <div>
              <strong>{{ typeLabel(n.type) }}</strong>
              <small
                >to {{ people.user(n.recipientUserId, 'user') }} · planned
                {{ n.scheduledAt | schoolDate }}
                @if (n.sentAt) {
                  · sent {{ n.sentAt | schoolDate }}
                }
                · attempts {{ n.attemptCount }}
                @if (n.failureCode) {
                  · {{ n.failureCode }}
                }
              </small>
            </div>
            <app-status [value]="n.status" />
          </div>
        }
      </div>
    </section>
  `,
})
export class NotificationTemplatesPage implements OnInit {
  private readonly auth = inject(SessionStore);
  private readonly api = inject(NotificationsApi);
  readonly m = new Mutations();
  readonly types = TYPES;
  readonly audiences = AUDIENCES;
  readonly shortId = shortId;
  readonly people = inject(PeopleDirectory);
  readonly placeholders = '{{schoolName}}, {{appLink}}, {{startsAt}}, {{endsAt}}';
  private readonly schoolId = computed(() => this.auth.session()?.schoolId ?? '');
  readonly templates = new Resource<NotificationTemplate[]>([], () =>
    this.api.templates(this.schoolId()),
  );
  readonly deliveries = new Resource<NotificationDeliveryItem[]>([], () =>
    this.api.deliveries(this.schoolId()),
  );
  /** The one active text per event type and audience, keyed "type|audience". */
  readonly active = computed(() => {
    const byKey: Partial<Record<string, NotificationTemplate>> = {};
    for (const t of this.templates.value())
      if (t.status === 'Active') byKey[t.type + '|' + (t.audience ?? 'All')] = t;
    return byKey;
  });
  readonly editing = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    subjectTemplate: ['', [Validators.required, Validators.maxLength(200)]],
    bodyTemplate: ['', [Validators.required, Validators.maxLength(2000)]],
  });
  ngOnInit() {
    void this.templates.load();
    void this.deliveries.load();
  }
  hasOwn(type: string) {
    return AUDIENCES.some((a) => !!this.active()[type + '|' + a.code]);
  }
  buttonLabel(type: string, audience: { code: string; label: string }) {
    return (
      (this.active()[type + '|' + audience.code] ? 'Edit: ' : 'Write: ') +
      audience.label.toLowerCase()
    );
  }
  typeLabel(code: string) {
    return TYPES.find((t) => t.code === code)?.label ?? code;
  }
  label(key: string) {
    const [type, audience] = key.split('|');
    return (
      this.typeLabel(type) +
      ' — ' +
      (AUDIENCES.find((a) => a.code === audience)?.label ?? audience).toLowerCase()
    );
  }
  edit(type: string, audience = 'All') {
    const current = this.active()[type + '|' + audience];
    this.form.reset({
      subjectTemplate: current?.subjectTemplate ?? '',
      bodyTemplate:
        current?.bodyTemplate ??
        '{{schoolName}}: open the Vairas application for details: {{appLink}}',
    });
    this.editing.set(type + '|' + audience);
  }
  async save(key: string) {
    if (this.form.invalid) return;
    const input = this.form.getRawValue();
    const current = this.active()[key];
    const [type, audience] = key.split('|');
    const done = await this.m.run(
      () =>
        current
          ? this.api.update(this.schoolId(), current, input, this.m.key('template-' + key))
          : this.api.create(
              this.schoolId(),
              { type, audience, ...input },
              this.m.key('template-' + key),
            ),
      'Notification text saved.',
      'template-' + key,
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
      'The text was removed; the next closest text is used.',
      scope,
    );
    if (done !== undefined) {
      this.editing.set('');
      await this.templates.load();
    }
  }
}
