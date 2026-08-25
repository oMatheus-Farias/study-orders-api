import { Test, TestingModule } from '@nestjs/testing';

import { EventHistoryRepository } from '../infra/database/mongodb/repositories/event-history.repository';
import { EventHistoryService } from './event-history.service';

describe('EventHistoryService', () => {
  let service: EventHistoryService;
  let repository: {
    append: jest.Mock;
    findMany: jest.Mock;
  };

  beforeEach(async () => {
    repository = {
      append: jest.fn(),
      findMany: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventHistoryService,
        {
          provide: EventHistoryRepository,
          useValue: repository,
        },
      ],
    }).compile();

    service = module.get<EventHistoryService>(EventHistoryService);
  });

  it('records a history entry through the repository', async () => {
    await service.record({
      eventId: 'event-1',
      eventType: 'order.created',
      aggregateId: 'order-1',
      payload: { eventId: 'event-1' },
      status: 'RECEIVED',
      receivedAt: new Date('2026-08-25T00:00:00.000Z'),
      processedAt: null,
      failureReason: null,
      retryCount: 0,
    });

    expect(repository.append).toHaveBeenCalledTimes(1);
  });

  it('returns the paginated history from the repository', async () => {
    repository.findMany.mockResolvedValue({
      data: [],
      page: 1,
      limit: 20,
      total: 0,
    });

    const result = await service.findMany({ page: 1, limit: 20 });

    expect(result).toEqual({
      data: [],
      page: 1,
      limit: 20,
      total: 0,
    });
    expect(repository.findMany).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });
});
