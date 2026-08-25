import { Test, TestingModule } from '@nestjs/testing';

import { EventHistoryService } from '../../event-history/event-history.service';
import { PrismaService } from '../../infra/database/prisma/prisma.service';
import { OrderCreatedProcessorService } from './order-created-processor.service';

describe('OrderCreatedProcessorService', () => {
  let service: OrderCreatedProcessorService;
  let prismaService: {
    $transaction: jest.Mock;
  };
  let eventHistoryService: {
    record: jest.Mock;
  };

  beforeEach(async () => {
    prismaService = {
      $transaction: jest.fn(),
    };

    eventHistoryService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderCreatedProcessorService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: EventHistoryService,
          useValue: eventHistoryService,
        },
      ],
    }).compile();

    service = module.get<OrderCreatedProcessorService>(OrderCreatedProcessorService);
    jest.spyOn(service as any, 'simulateBackgroundWork').mockResolvedValue(undefined);
  });

  it('records received and processed history for a successful event', async () => {
    prismaService.$transaction.mockImplementation(async (callback: (tx: any) => Promise<void>) => {
      await callback({
        inboxEvent: {
          create: jest.fn(),
          update: jest.fn(),
        },
      });
    });

    const result = await service.process({
      eventId: 'event-1',
      orderId: 'order-1',
      occurredAt: '2026-08-25T00:00:00.000Z',
    });

    expect(result).toBe(true);
    expect(eventHistoryService.record).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ status: 'RECEIVED' }),
    );
    expect(eventHistoryService.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ status: 'PROCESSED' }),
    );
  });

  it('records duplicate history when inbox idempotency rejects the event', async () => {
    prismaService.$transaction.mockRejectedValue({
      code: 'P2002',
    });

    const result = await service.process(
      {
        eventId: 'event-2',
        orderId: 'order-2',
        occurredAt: '2026-08-25T00:00:00.000Z',
      },
      3,
    );

    expect(result).toBe(false);
    expect(eventHistoryService.record).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ status: 'RECEIVED' }),
    );
    expect(eventHistoryService.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ status: 'DUPLICATE', retryCount: 3 }),
    );
  });

  it('records failure history and rethrows unexpected errors', async () => {
    prismaService.$transaction.mockRejectedValue(new Error('boom'));

    await expect(
      service.process({
        eventId: 'event-3',
        orderId: 'order-3',
        occurredAt: '2026-08-25T00:00:00.000Z',
      }),
    ).rejects.toThrow('boom');

    expect(eventHistoryService.record).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ status: 'RECEIVED' }),
    );
    expect(eventHistoryService.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ status: 'FAILED', failureReason: 'boom' }),
    );
  });
});
