import type { Booking } from './scheduling-models';

export interface ChatMessage {
  messageId: string;
  role: 'user' | 'assistant';
  text: string;
  previewId?: string;
}

export interface ActionPreview {
  previewId: string;
  operationId: string;
  argumentsFingerprint: string;
  expiresAt: string;
  arguments: Booking;
  kind: 'Booking' | 'Rescheduling';
  lessonId?: string;
  expectedVersion?: number;
  reason?: string;
  display?: Record<string, unknown>;
  status?: string;
  executionAllowed?: boolean;
}

export interface AssistantAuditEntry {
  operationId: string;
  tool: string;
  outcome: string;
  recordedAt: string;
  /** US-020: who requested the write, through which channel, and who confirmed it. */
  actorUserId: string;
  channel: string;
  requestDigest?: string | null;
  requestedAt: string;
  confirmedByUserId?: string | null;
  confirmedAt?: string | null;
  errorCode?: string | null;
}

export interface ChatSessionInfo {
  sessionId: string;
  schoolId: string;
  status: string;
  revision: number;
  createdAt: string;
}

export interface ChatHistoryMessage {
  messageId: string;
  sequenceNo: number;
  role: string;
  text: string;
  createdAt: string;
}
