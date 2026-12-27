export interface Problem {
  title: string;
  status: number;
  /** The kind of the refusal, the same for every reason of that kind. */
  code: string;
  /** What exactly was refused, when the service names it. A page that acts on a refusal reads this, not the title. */
  reason?: string;
  correlationId: string;
  errors?: Record<string, string[]>;
}

export interface MutationResponse<T> {
  operationId: string;
  resource: T | null;
  replayed: boolean;
}

export interface OperationReceipt {
  operationId: string;
  outcome: string;
  code: string;
  targetKind: string;
  targetId: string;
  resultingRevision: number | null;
  recordedAt: string;
}
