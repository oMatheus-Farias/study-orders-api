import { Controller, Logger } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';

import type { OrderCreatedEvent } from '../../infra/messaging/rabbitmq/events/order-created.event';
import {
  RABBITMQ_ORDER_CREATED_EVENT,
  RABBITMQ_ORDER_CREATED_MAX_RETRIES,
} from '../../infra/messaging/rabbitmq/rabbitmq.constants';
import { RabbitmqService } from '../../infra/messaging/rabbitmq/rabbitmq.service';
import { OrderCreatedProcessorService } from './order-created-processor.service';

@Controller()
export class OrderCreatedConsumer {
  private readonly logger = new Logger(OrderCreatedConsumer.name);

  constructor(
    private readonly processor: OrderCreatedProcessorService,
    private readonly rabbitmqService: RabbitmqService,
  ) {}

  @EventPattern(RABBITMQ_ORDER_CREATED_EVENT)
  async handleOrderCreated(
    @Payload() event: OrderCreatedEvent,
    @Ctx() context: RmqContext,
  ): Promise<void> {
    const channel = context.getChannelRef();
    const message = context.getMessage();

    try {
      this.logger.log(`Received order.created for orderId=${event.orderId}`);
      const retryCount = this.getRetryCount(context);
      const processed = await this.processor.process(event, retryCount);
      channel.ack(message);

      if (!processed) {
        this.logger.log(`Duplicate order.created ignored for eventId=${event.eventId}`);
      }
    } catch (error) {
      const retryCount = this.getRetryCount(context);
      this.logger.error(
        `Failed to process orderId=${event.orderId} attempt=${retryCount + 1}`,
        error instanceof Error ? error.stack : undefined,
      );

      if (retryCount >= RABBITMQ_ORDER_CREATED_MAX_RETRIES) {
        await this.rabbitmqService.emitToDlq({
          ...event,
          failedAt: new Date().toISOString(),
          failureReason: error instanceof Error ? error.message : 'Unknown error',
          retryCount,
        });
        channel.ack(message);
        return;
      }

      channel.nack(message, false, false);
    }
  }

  private getRetryCount(context: RmqContext): number {
    const headers = context.getMessage().properties.headers as Record<string, unknown> | undefined;
    const deaths = headers?.['x-death'];

    if (!Array.isArray(deaths) || deaths.length === 0) {
      return 0;
    }

    const firstDeath = deaths[0] as Record<string, unknown>;
    const count = firstDeath['count'];

    return typeof count === 'number' ? count : Number(count ?? 0);
  }
}
