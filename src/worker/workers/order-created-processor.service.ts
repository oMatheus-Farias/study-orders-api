import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../infra/database/prisma/prisma.service';
import type { OrderCreatedEvent } from '../../infra/messaging/rabbitmq/events/order-created.event';
import { RABBITMQ_ORDER_CREATED_EVENT } from '../../infra/messaging/rabbitmq/rabbitmq.constants';

@Injectable()
export class OrderCreatedProcessorService {
  private readonly logger = new Logger(OrderCreatedProcessorService.name);

  constructor(private readonly prismaService: PrismaService) {}

  async process(event: OrderCreatedEvent): Promise<boolean> {
    this.logger.log(`Processing order.created for orderId=${event.orderId}`);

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
    } catch (error) {
      if (this.isDuplicateEvent(error)) {
        this.logger.warn(`Skipping duplicate eventId=${event.eventId}`);
        return false;
      }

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
}
