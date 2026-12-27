import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatApi } from './chat-api';
import { ApiContext } from '../../core/api-context';
import { APP_CONFIG } from '../../core/config';
const url = '/api/v1/chat/sessions?schoolId=school';
function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiBaseUrl: '' } },
    ],
  });
  TestBed.inject(ApiContext).schoolId.set('school');
  return { api: TestBed.inject(ChatApi), http: TestBed.inject(HttpTestingController) };
}
describe('Chat session contracts', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('opens a conversation that may execute confirmed actions when asked to', async () => {
    const { api, http } = setup();
    const created = api.session(true);
    const r = http.expectOne(url);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({
      schoolId: 'school',
      executionProfile: 'ConfirmedLessonActionsV1',
    });
    r.flush({ sessionId: 'c1', executionProfile: 'ConfirmedLessonActionsV1' });
    expect((await created).executionProfile).toBe('ConfirmedLessonActionsV1');
  });
  for (const [code, problem] of [
    [
      'LESSON_ACTIONS_DISABLED',
      {
        code: 'DEPENDENCY_UNAVAILABLE',
        reason: 'LESSON_ACTIONS_DISABLED',
        title: 'Carrying out assistant actions is switched off.',
      },
    ],
    ['ACCESS_DENIED', { code: 'ACCESS_DENIED' }],
  ] as const)
    it(`falls back to a preview-only conversation only when the server refuses with ${code}`, async () => {
      const { api, http } = setup();
      const created = api.session(true);
      http.expectOne(url).flush(problem, { status: 503, statusText: 'Refused' });
      const fallback = await vi.waitFor(() => http.expectOne(url));
      expect(fallback.request.body).toEqual({
        schoolId: 'school',
        executionProfile: 'PreviewOnlyV1',
      });
      fallback.flush({ sessionId: 'p1', executionProfile: 'PreviewOnlyV1' });
      expect((await created).executionProfile).toBe('PreviewOnlyV1');
    });
  it('does not fall back to preview-only on any other failure', async () => {
    const { api, http } = setup();
    const created = api.session(true);
    http
      .expectOne(url)
      .flush(
        {
          code: 'DEPENDENCY_UNAVAILABLE',
          reason: 'MODEL_DISABLED',
          title: 'The assistant is switched off.',
        },
        { status: 503, statusText: 'Unavailable' },
      );
    await expect(created).rejects.toMatchObject({ status: 503 });
    http.expectNone(url);
  });
  it('opens a preview-only conversation for other roles', async () => {
    const { api, http } = setup();
    const created = api.session();
    const r = http.expectOne(url);
    expect(r.request.body).toEqual({ schoolId: 'school', executionProfile: 'PreviewOnlyV1' });
    r.flush({ sessionId: 'p1', executionProfile: 'PreviewOnlyV1' });
    expect((await created).sessionId).toBe('p1');
  });
});
