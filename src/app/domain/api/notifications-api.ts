import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../../core/api-client';

/** A school-owned notification text for one kind of event. */
export interface NotificationTemplate {
  templateId: string;
  type: string;
  subjectTemplate: string;
  bodyTemplate: string;
  status: 'Active' | 'Archived';
  revision: number;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly api = inject(ApiClient);
  private base(schoolId: string) {
    return '/api/v1/schools/' + schoolId + '/notification-templates';
  }
  templates(schoolId: string) {
    return this.api.get<NotificationTemplate[]>(this.base(schoolId));
  }
  create(
    schoolId: string,
    input: { type: string; subjectTemplate: string; bodyTemplate: string },
    key: string,
  ) {
    return this.api.send<unknown>('POST', this.base(schoolId), input, key);
  }
  update(
    schoolId: string,
    template: NotificationTemplate,
    input: { subjectTemplate: string; bodyTemplate: string },
    key: string,
  ) {
    return this.api.send<unknown>(
      'PUT',
      this.base(schoolId) + '/' + template.templateId,
      { ...input, expectedRevision: template.revision },
      key,
    );
  }
  archive(schoolId: string, template: NotificationTemplate, key: string) {
    return this.api.send<unknown>(
      'POST',
      this.base(schoolId) + '/' + template.templateId + '/archive',
      { expectedRevision: template.revision },
      key,
    );
  }
}
