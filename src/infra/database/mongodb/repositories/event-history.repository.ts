import { Injectable } from '@nestjs/common';
import type { Filter } from 'mongodb';
import { uuidv7 } from 'uuidv7';

import type {
  AppendEventHistoryInput,
  EventHistoryDocument,
  ListEventHistoryQuery,
} from '../event-history.types';
import { MONGODB_EVENT_HISTORY_COLLECTION } from '../mongodb.constants';
import { MongodbService } from '../mongodb.service';

@Injectable()
export class EventHistoryRepository {
  constructor(private readonly mongodbService: MongodbService) {}

  async append(input: AppendEventHistoryInput): Promise<EventHistoryDocument> {
    const now = new Date();
    const document: EventHistoryDocument = {
      _id: uuidv7(),
      ...input,
      receivedAt: input.receivedAt ?? now,
      processedAt: input.processedAt ?? null,
      failureReason: input.failureReason ?? null,
      retryCount: input.retryCount ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await this.mongodbService
      .collection<EventHistoryDocument>(MONGODB_EVENT_HISTORY_COLLECTION)
      .insertOne(document);

    return document;
  }

  async findMany(query: ListEventHistoryQuery): Promise<{
    data: EventHistoryDocument[];
    page: number;
    limit: number;
    total: number;
  }> {
    const page = this.normalizePositiveInteger(query.page, 1);
    const limit = this.normalizePositiveInteger(query.limit, 20, 100);
    const filter = this.buildFilter(query);
    const collection = this.mongodbService.collection<EventHistoryDocument>(
      MONGODB_EVENT_HISTORY_COLLECTION,
    );
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      collection.countDocuments(filter),
    ]);

    return {
      data,
      page,
      limit,
      total,
    };
  }

  private buildFilter(query: ListEventHistoryQuery): Filter<EventHistoryDocument> {
    const filter: Filter<EventHistoryDocument> = {};

    if (query.eventId) {
      filter.eventId = query.eventId;
    }

    if (query.aggregateId) {
      filter.aggregateId = query.aggregateId;
    }

    if (query.eventType) {
      filter.eventType = query.eventType;
    }

    if (query.status) {
      filter.status = query.status;
    }

    return filter;
  }

  private normalizePositiveInteger(
    value: number | undefined,
    fallback: number,
    max?: number,
  ): number {
    const normalized = Number(value);

    if (!Number.isFinite(normalized) || normalized < 1) {
      return fallback;
    }

    if (max && normalized > max) {
      return max;
    }

    return Math.trunc(normalized);
  }
}
