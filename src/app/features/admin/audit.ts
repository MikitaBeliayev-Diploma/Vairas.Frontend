import { PeopleDirectory } from '../../shared/people';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { ChatApi } from '../../domain/api/chat-api';
import { LessonAdminApi } from '../../domain/api/lesson-admin-api';
import { SchoolAdminApi } from '../../domain/api/school-admin-api';
import { SessionStore } from '../../core/session';
import { AssistantAuditEntry } from '../../domain/models/chat-models';
import { ReviewItem } from '../../domain/models/school-models';
import { PageHeader } from '../../shared/page-header';
import { AsyncState } from '../../shared/async-state';
import { Status } from '../../shared/status';
import { SchoolDatePipe } from '../../shared/school-date';
import { Mutations, Resource, shortId } from '../../shared/resource';
import { problemMessages } from '../../core/problem-messages';

/** US-020 assistant audit, plus lesson and membership reviews raised by background processes. */
@Component({
  imports: [
    FormsModule,
    ButtonModule,
    InputTextModule,
    TableModule,
    PageHeader,
    AsyncState,
    Status,
    SchoolDatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      eyebrow="ADMINISTRATION"
      heading="Reviews & audit"
      description="Items that need a human decision, and every assistant write attempt."
    />
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Open reviews</h2>
          <p class="muted">
            Raised when memberships end, lessons lose a required participant, or the identity of a
            learner is put on hold. Resolving an identity hold records the correction and lets the
            enrollment be planned again.
          </p>
        </div>
        <p-button label="Refresh" [text]="true" (onClick)="reviews.load()" />
      </div>
      <app-async-state
        [loading]="reviews.loading()"
        [error]="reviews.failed()"
        [empty]="!reviews.loading() && !reviews.failed() && !reviews.value().length"
        title="Nothing to review"
        description="New review items appear here."
        (retry)="reviews.load()"
      />
      <div class="record-list">
        @for (r of reviews.value(); track r.reviewId) {
          <div class="record-row">
            <div>
              <strong>{{ reason(r.reasonCode) }}</strong
              ><small
                >{{ r.targetKind }} {{ shortId(r.targetId) }} · {{ r.subjectRole }}
                {{ people.user(r.subjectUserId, 'user') }} · raised
                {{ r.raisedAt | schoolDate }}</small
              >
            </div>
            <label class="sr-only" [for]="'note-' + r.reviewId">Resolution note</label>
            <input
              pInputText
              [id]="'note-' + r.reviewId"
              placeholder="Resolution note"
              [ngModel]="notes()[r.reviewId] ?? ''"
              (ngModelChange)="setNote(r.reviewId, $event)"
            />
            <p-button
              label="Resolve"
              size="small"
              [disabled]="!(notes()[r.reviewId] ?? '').trim() || m.busy()"
              (onClick)="resolve(r)"
            />
          </div>
        }
      </div>
    </section>
    <section class="panel">
      <div class="panel-header">
        <div>
          <h2>Assistant audit</h2>
          <p class="muted">
            Every lesson action prepared through the assistant: who requested it, who confirmed it
            and how it ended.
          </p>
        </div>
        <p-button label="Refresh" [text]="true" (onClick)="reload()" />
      </div>
      <div class="form-grid panel-filters">
        <div class="field">
          <label for="audit-outcome">Outcome</label
          ><select
            id="audit-outcome"
            class="native-select"
            [ngModel]="outcome()"
            (ngModelChange)="outcome.set($event); reload()"
          >
            <option value="">Any outcome</option>
            @for (o of outcomes; track o) {
              <option [value]="o">{{ o }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="audit-tool">Action</label
          ><select
            id="audit-tool"
            class="native-select"
            [ngModel]="tool()"
            (ngModelChange)="tool.set($event); reload()"
          >
            <option value="">Any action</option>
            <option value="preview_lesson_booking">Lesson booking</option>
            <option value="preview_lesson_rescheduling">Lesson rescheduling</option>
          </select>
        </div>
        <div class="field">
          <label for="audit-operation">Operation ID</label
          ><input
            pInputText
            id="audit-operation"
            placeholder="One attempt"
            [ngModel]="operation()"
            (ngModelChange)="operation.set($event)"
            (keyup.enter)="reload()"
            (blur)="reload()"
          />
        </div>
      </div>
      <app-async-state
        [loading]="audit.loading()"
        [error]="audit.failed()"
        (retry)="audit.load()"
      />
      @if (!audit.loading() && !audit.failed()) {
        <p-table [value]="sortedAudit()" [paginator]="sortedAudit().length > 15" [rows]="15">
          <ng-template #header>
            <tr>
              <th>Requested</th>
              <th>Requested by</th>
              <th>Channel</th>
              <th>Tool</th>
              <th>Confirmation</th>
              <th>Outcome</th>
              <th>Operation</th>
            </tr>
          </ng-template>
          <ng-template #body let-a>
            <tr>
              <td>{{ a.requestedAt | schoolDate }}</td>
              <td>{{ people.user(a.actorUserId) }}</td>
              <td>{{ a.channel === 'MCP' ? 'AI assistant' : a.channel }}</td>
              <td>{{ a.tool }}</td>
              <td>
                @if (a.confirmedAt) {
                  {{ a.confirmedAt | schoolDate
                  }}<small>by {{ people.user(a.confirmedByUserId, 'user') }}</small>
                } @else {
                  <span class="muted">Not confirmed</span>
                }
              </td>
              <td>
                <app-status [value]="a.outcome" />
                @if (a.errorCode) {
                  <small>{{ a.errorCode }}</small>
                }
              </td>
              <td>
                <code>{{ a.operationId }}</code>
                <p-button
                  [label]="opened() === a.operationId ? 'Hide' : 'Details'"
                  size="small"
                  [text]="true"
                  (onClick)="opened.set(opened() === a.operationId ? '' : a.operationId)"
                />
              </td>
            </tr>
            @if (opened() === a.operationId) {
              <tr>
                <td colspan="7">
                  <dl class="detail-list">
                    <dt>Requested</dt>
                    <dd>{{ a.requestedAt | schoolDate }} by user {{ a.actorUserId }}</dd>
                    <dt>Request fingerprint</dt>
                    <dd>
                      <code>{{ a.requestDigest ?? 'not recorded' }}</code>
                    </dd>
                    <dt>Confirmation</dt>
                    <dd>
                      @if (a.confirmedAt) {
                        {{ a.confirmedAt | schoolDate }} by user {{ a.confirmedByUserId }}
                      } @else {
                        Not confirmed
                      }
                    </dd>
                    <dt>Outcome</dt>
                    <dd>
                      {{ a.outcome }}{{ a.errorCode ? ' — ' + explain(a.errorCode) : '' }}, recorded
                      {{ a.recordedAt | schoolDate }}
                    </dd>
                  </dl>
                </td>
              </tr>
            }
          </ng-template>
          <ng-template #emptymessage>
            <tr>
              <td colspan="7">No assistant actions recorded.</td>
            </tr>
          </ng-template>
        </p-table>
        @if (more()) {
          <p-button
            label="Load older entries"
            [text]="true"
            [disabled]="loadingMore()"
            (onClick)="older()"
          />
        }
      }
    </section>
  `,
})
export class AuditPage implements OnInit {
  readonly auth = inject(SessionStore);
  private readonly chat = inject(ChatApi);
  private readonly lessons = inject(LessonAdminApi);
  private readonly school = inject(SchoolAdminApi);
  readonly m = new Mutations();
  readonly shortId = shortId;
  readonly people = inject(PeopleDirectory);
  private readonly schoolId = computed(() => this.auth.session()?.schoolId ?? '');
  readonly outcomes = [
    'AwaitingConfirmation',
    'Confirmed',
    'Executing',
    'Succeeded',
    'Rejected',
    'Failed',
    'Unknown',
    'Expired',
    'Cancelled',
  ];
  readonly outcome = signal('');
  readonly tool = signal('');
  readonly operation = signal('');
  /** The attempt whose full record is shown. */
  readonly opened = signal('');
  /** A full page came back, so earlier entries may exist. */
  readonly more = signal(false);
  readonly loadingMore = signal(false);
  private applied = '';
  private filter() {
    const operation = this.operation().trim();
    return {
      outcome: this.outcome(),
      tool: this.tool(),
      operationId: /^[0-9a-f-]{36}$/i.test(operation) ? operation : '',
    };
  }
  readonly audit = new Resource<AssistantAuditEntry[]>([], async () => {
    const rows = await this.chat.audit(this.schoolId(), this.filter());
    this.more.set(rows.length === 100);
    return rows;
  });
  reason(code: string) {
    return (
      {
        IDENTITY_UNVERIFIED: 'Identity not verified',
        IDENTITY_AMBIGUOUS: 'Identity ambiguous',
        IDENTITY_DUPLICATE_SUSPECTED: 'Possible duplicate person',
      }[code] ?? code
    );
  }
  explain(code: string) {
    return problemMessages[code] ?? code;
  }
  reload() {
    const next = JSON.stringify(this.filter());
    if (next === this.applied && this.audit.value().length) return;
    this.applied = next;
    void this.audit.load();
  }
  /** AC-052: the page before the oldest entry shown. */
  async older() {
    // The server returns newest first, so the last row received is the page boundary.
    const last = this.audit.value().at(-1);
    if (!last) return;
    this.loadingMore.set(true);
    try {
      const rows = await this.chat.audit(this.schoolId(), {
        ...this.filter(),
        before: last.requestedAt,
        beforeOperationId: last.operationId,
      });
      this.more.set(rows.length === 100);
      this.audit.value.set([...this.audit.value(), ...rows]);
    } catch {
      this.more.set(true);
    } finally {
      this.loadingMore.set(false);
    }
  }
  readonly reviews = new Resource<(ReviewItem & { source: 'lesson' | 'membership' })[]>(
    [],
    async () => {
      const [lessons, members] = await Promise.all([
        this.lessons.lessonReviews(this.schoolId()),
        this.school.membershipReviews(this.schoolId()),
      ]);
      return [
        ...lessons.map((r) => ({ ...r, source: 'lesson' as const })),
        ...members.map((r) => ({ ...r, source: 'membership' as const })),
      ].filter((r) => !r.resolvedAt);
    },
  );
  readonly sortedAudit = computed(() =>
    [...this.audit.value()].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
  );
  readonly notes = signal<Partial<Record<string, string>>>({});
  ngOnInit() {
    void this.audit.load();
    void this.reviews.load();
  }
  setNote(id: string, value: string) {
    this.notes.update((n) => ({ ...n, [id]: value }));
  }
  async resolve(r: ReviewItem & { source: 'lesson' | 'membership' }) {
    const note = (this.notes()[r.reviewId] ?? '').trim();
    if (
      await this.m.run(
        () =>
          r.source === 'lesson'
            ? this.lessons.resolveLessonReview(this.schoolId(), r.reviewId, note)
            : this.school.resolveMembershipReview(this.schoolId(), r.reviewId, note),
        'Review resolved.',
      )
    )
      await this.reviews.load();
  }
}
