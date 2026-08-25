import { Injectable } from '@nestjs/common';

import type {
  AppendEventHistoryInput,
  ListEventHistoryQuery,
} from '../infra/database/mongodb/event-history.types';
import { EventHistoryRepository } from '../infra/database/mongodb/repositories/event-history.repository';

@Injectable()
export class EventHistoryService {
  constructor(private readonly eventHistoryRepository: EventHistoryRepository) {}

  async record(input: AppendEventHistoryInput): Promise<void> {
    await this.eventHistoryRepository.append(input);
  }

  async findMany(
    query: ListEventHistoryQuery,
  ): Promise<Awaited<ReturnType<EventHistoryRepository['findMany']>>> {
    return await this.eventHistoryRepository.findMany(query);
  }
}
