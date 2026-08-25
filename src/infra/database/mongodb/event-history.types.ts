export const EVENT_HISTORY_STATUSES = ['RECEIVED', 'PROCESSED', 'FAILED', 'DUPLICATE'] as const;

export type EventHistoryStatus = (typeof EVENT_HISTORY_STATUSES)[number];

export type EventHistoryDocument = {
  _id: string;
  eventId: string;
  eventType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  status: EventHistoryStatus;
  receivedAt: Date;
  processedAt: Date | null;
  failureReason: string | null;
  retryCount: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AppendEventHistoryInput = Omit<EventHistoryDocument, '_id' | 'createdAt' | 'updatedAt'>;

export type ListEventHistoryQuery = {
  eventId?: string;
  aggregateId?: string;
  eventType?: string;
  status?: EventHistoryStatus;
  page?: number;
  limit?: number;
};
