import { Injectable, Logger } from '@nestjs/common';

import { EventHistoryService } from '../../event-history/event-history.service';
import type { EventHistoryStatus } from '../../infra/database/mongodb/event-history.types';
import { PrismaService } from '../../infra/database/prisma/prisma.service';
import type { OrderCreatedEvent } from '../../infra/messaging/rabbitmq/events/order-created.event';
import { RABBITMQ_ORDER_CREATED_EVENT } from '../../infra/messaging/rabbitmq/rabbitmq.constants';

@Injectable()
export class OrderCreatedProcessorService {
  private readonly logger = new Logger(OrderCreatedProcessorService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly eventHistoryService: EventHistoryService,
  ) {}

  async process(event: OrderCreatedEvent, retryCount = 0): Promise<boolean> {
    this.logger.log(`Processing order.created for orderId=${event.orderId}`);
    await this.safeRecordHistory(event, 'RECEIVED', retryCount);

    try {
      await this.prismaService.$transaction(async (tx) => {
        await tx.inboxEvent.create({
          data: {
            id: event.eventId,
            eventId: event.eventId,
            eventType: RABBITMQ_ORDER_CREATED_EVENT,
            aggregateId: event.orderId,
            status: 'RECEIVED',
            receivedAt: new Date(event.occurredAt),
          },
        });

        await this.simulateBackgroundWork();

        await tx.inboxEvent.update({
          where: { eventId: event.eventId },
          data: {
            status: 'PROCESSED',
            processedAt: new Date(),
          },
        });
      });

      await this.safeRecordHistory(event, 'PROCESSED', retryCount);
    } catch (error) {
      if (this.isDuplicateEvent(error)) {
        this.logger.warn(`Skipping duplicate eventId=${event.eventId}`);
        await this.safeRecordHistory(event, 'DUPLICATE', retryCount);
        return false;
      }

      await this.safeRecordHistory(event, 'FAILED', retryCount, error);
      throw error;
    }

    this.logger.log(`Finished processing orderId=${event.orderId}`);
    return true;
  }

  private async simulateBackgroundWork(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  private isDuplicateEvent(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === 'P2002'
    );
  }

  private async safeRecordHistory(
    event: OrderCreatedEvent,
    status: EventHistoryStatus,
    retryCount: number,
    error?: unknown,
  ): Promise<void> {
    try {
      await this.eventHistoryService.record({
        eventId: event.eventId,
        eventType: RABBITMQ_ORDER_CREATED_EVENT,
        aggregateId: event.orderId,
        payload: event,
        status,
        receivedAt: new Date(event.occurredAt),
        processedAt: status === 'PROCESSED' ? new Date() : null,
        failureReason: error instanceof Error ? error.message : null,
        retryCount,
      });
    } catch (historyError) {
      this.logger.warn(
        `Failed to persist event history for eventId=${event.eventId} status=${status}`,
        historyError instanceof Error ? historyError.stack : undefined,
      );
    }
  }
}
