import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { ChatApi } from '../../domain/api/chat-api';
import { Feedback } from '../../core/feedback';
import { ActionPreview } from '../../domain/models/chat-models';
import { Role } from '../../domain/models/session-models';
import { SessionStore } from '../../core/session';
import { AssistantPage } from './assistant';

const preview = {
  previewId: 'p1',
  operationId: 'o1',
  argumentsFingerprint: 'f'.repeat(64),
  expiresAt: '2099-01-01T00:00:00.000Z',
  kind: 'Booking',
  arguments: {},
  status: 'AwaitingConfirmation',
  // Record-only flag of the legacy confirmation contract: false even for executable sessions.
  executionAllowed: false,
} as unknown as ActionPreview;

function create(chat: Partial<ChatApi>, role: Role = 'Administrator') {
  TestBed.configureTestingModule({
    imports: [AssistantPage],
    providers: [
      provideRouter([]),
      {
        provide: SessionStore,
        useValue: {
          has: (...roles: Role[]) => roles.includes(role),
          session: signal({ schoolId: 's1', name: 'Admin' }),
          catalog: signal(null),
          role: signal(role),
          schoolName: signal('School'),
        },
      },
      { provide: ChatApi, useValue: { sessions: () => Promise.resolve([]), ...chat } },
      { provide: Feedback, useValue: { done: vi.fn(), fail: vi.fn() } },
    ],
  });
  return TestBed.createComponent(AssistantPage);
}

function setup(chat: Partial<ChatApi>) {
  const page = create(chat).componentInstance;
  page.preview.set(preview);
  return page;
}

const open = (sessionId: string, createdAt: string, executionProfile: string) => ({
  sessionId,
  status: 'Open',
  createdAt,
  executionProfile,
});

/** Chat double: the given open conversations, and a first message that opens `created`. */
function chatWith(sessions: ReturnType<typeof open>[], created = 'ConfirmedLessonActionsV1') {
  return {
    sessions: vi.fn(() => Promise.resolve(sessions)),
    history: vi.fn(() => Promise.resolve([])),
    session: vi.fn(() => Promise.resolve({ sessionId: 'created', executionProfile: created })),
    message: vi.fn(() => Promise.resolve({ messageId: 'm1', text: 'Done', previewId: null })),
  };
}

async function resumed(fixture: ReturnType<typeof create>) {
  fixture.detectChanges();
  await vi.waitFor(() => expect(fixture.componentInstance.historyLoading()).toBe(false));
  fixture.detectChanges();
}

describe('AssistantPage confirmed lesson actions', () => {
  it('executes a ConfirmedLessonActionsV1 preview directly through the execution command', async () => {
    const approve = vi.fn();
    const commit = vi.fn(() => Promise.resolve({ operationId: 'o1', status: 'Committed' }));
    const page = setup({ approve, commit } as unknown as Partial<ChatApi>);
    page.executionProfile.set('ConfirmedLessonActionsV1');
    expect(page.canExecute()).toBe(true);
    await page.approve();
    expect(approve).not.toHaveBeenCalled();
    expect(commit).toHaveBeenCalledWith(preview);
    expect(page.committed()).toBe(true);
  });

  it('keeps preview-only conversations non-executable in API mode', () => {
    const page = setup({});
    page.executionProfile.set('PreviewOnlyV1');
    expect(page.canExecute()).toBe(false);
  });
  it('resumes an executable conversation for an administrator even when a newer preview-only one is open', async () => {
    const history = vi.fn(() => Promise.resolve([]));
    const page = setup({
      sessions: () =>
        Promise.resolve([
          {
            sessionId: 'newer-preview',
            status: 'Open',
            createdAt: '2026-12-02T10:00:00Z',
            executionProfile: 'PreviewOnlyV1',
          },
          {
            sessionId: 'older-executable',
            status: 'Open',
            createdAt: '2026-12-01T10:00:00Z',
            executionProfile: 'ConfirmedLessonActionsV1',
          },
          {
            sessionId: 'archived',
            status: 'Archived',
            createdAt: '2026-12-03T10:00:00Z',
            executionProfile: 'ConfirmedLessonActionsV1',
          },
        ]),
      history,
    } as unknown as Partial<ChatApi>);
    page.ngOnInit();
    await vi.waitFor(() => expect(history).toHaveBeenCalled());
    expect(history).toHaveBeenCalledWith('older-executable');
    expect(page.canExecute()).toBe(true);
  });

  it('shows the history of a resumed conversation with the role names the Chat Backend sends', async () => {
    const page = setup({
      sessions: () =>
        Promise.resolve([
          {
            sessionId: 'executable',
            status: 'Open',
            createdAt: '2026-12-01T10:00:00Z',
            executionProfile: 'ConfirmedLessonActionsV1',
          },
        ]),
      history: () =>
        Promise.resolve([
          { messageId: 'm2', sequenceNo: 2, role: 'Assistant', text: 'One lesson.', createdAt: '' },
          { messageId: 'm1', sequenceNo: 1, role: 'User', text: 'Show my lessons', createdAt: '' },
          { messageId: 'm3', sequenceNo: 3, role: 'Tool', text: '{}', createdAt: '' },
        ]),
    } as unknown as Partial<ChatApi>);
    page.ngOnInit();
    await vi.waitFor(() => expect(page.historyLoading()).toBe(false));
    expect(page.messages().map((m) => m.role + ': ' + m.text)).toEqual([
      'user: Show my lessons',
      'assistant: One lesson.',
    ]);
  });

  it('starts fresh for an administrator who has only preview-only conversations open', async () => {
    const chat = chatWith([
      open('preview-2', '2026-12-02T10:00:00Z', 'PreviewOnlyV1'),
      open('preview-1', '2026-12-01T10:00:00Z', 'PreviewOnlyV1'),
    ]);
    const fixture = create(chat as unknown as Partial<ChatApi>);
    const page = fixture.componentInstance;
    await resumed(fixture);
    // No preview-only conversation is resumed: nothing is read from it and nothing is marked non-executable.
    expect(chat.history).not.toHaveBeenCalled();
    expect(page.executionProfile()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('What would you like to know?');

    await page.send('Book a lesson');
    // The first message asks for a conversation that may execute confirmed actions and goes into it.
    expect(chat.session).toHaveBeenCalledWith(true);
    expect(chat.message).toHaveBeenCalledWith('created', 'Book a lesson', 's1');
    expect(page.canExecute()).toBe(true);
  });

  it('lets an administrator leave a preview-only conversation the server fell back to', async () => {
    const chat = chatWith(
      [open('preview-1', '2026-12-01T10:00:00Z', 'PreviewOnlyV1')],
      'PreviewOnlyV1',
    );
    const fixture = create(chat as unknown as Partial<ChatApi>);
    const page = fixture.componentInstance;
    await resumed(fixture);
    expect(fixture.nativeElement.textContent).not.toContain('New conversation');

    await page.send('Book a lesson');
    fixture.detectChanges();
    expect(page.canExecute()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('New conversation');

    page.newConversation();
    expect(page.executionProfile()).toBe('');
    await page.send('Book a lesson');
    // The new conversation asks for the executable profile again instead of reusing the preview-only one.
    expect(chat.session).toHaveBeenCalledTimes(2);
    expect(chat.session).toHaveBeenLastCalledWith(true);
  });

  it('keeps resuming the latest open conversation for other roles', async () => {
    for (const role of ['Instructor', 'Student'] as const) {
      TestBed.resetTestingModule();
      const chat = chatWith(
        [
          open('older', '2026-12-01T10:00:00Z', 'PreviewOnlyV1'),
          open('latest', '2026-12-02T10:00:00Z', 'PreviewOnlyV1'),
        ],
        'PreviewOnlyV1',
      );
      const fixture = create(chat as unknown as Partial<ChatApi>, role);
      const page = fixture.componentInstance;
      await resumed(fixture);
      expect(chat.history).toHaveBeenCalledWith('latest');
      expect(page.executionProfile()).toBe('PreviewOnlyV1');

      await page.send('Show my lessons');
      // The resumed conversation is continued; no new one is opened.
      expect(chat.session).not.toHaveBeenCalled();
      expect(chat.message).toHaveBeenCalledWith('latest', 'Show my lessons', 's1');

      page.newConversation();
      await page.send('Show my progress');
      // Only administrators ask for the profile that executes confirmed actions.
      expect(chat.session).toHaveBeenCalledWith(false);
    }
  });
});
