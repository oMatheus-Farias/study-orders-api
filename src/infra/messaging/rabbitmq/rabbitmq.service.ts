import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

import type { OrderCreatedEvent } from './events/order-created.event';
import {
  RABBITMQ_CLIENT,
  RABBITMQ_DLQ_CLIENT,
  RABBITMQ_ORDER_CREATED_DLQ_EVENT,
} from './rabbitmq.constants';

@Injectable()
export class RabbitmqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqService.name);
  private clientConnected = false;
  private dlqClientConnected = false;

  constructor(
    @Inject(RABBITMQ_CLIENT) private readonly client: ClientProxy,
    @Inject(RABBITMQ_DLQ_CLIENT) private readonly dlqClient: ClientProxy,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.connectClient(this.client, 'main');
    await this.connectClient(this.dlqClient, 'dlq');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.clientConnected) {
      await this.client.close();
    }

    if (this.dlqClientConnected) {
      await this.dlqClient.close();
    }
  }

  async emit<TPayload extends OrderCreatedEvent | Record<string, unknown>>(
    pattern: string,
    payload: TPayload,
  ): Promise<void> {
    await this.connectClient(this.client, 'main');
    await firstValueFrom(this.client.emit(pattern, payload));
  }

  async emitToDlq<TPayload extends OrderCreatedEvent | Record<string, unknown>>(
    payload: TPayload,
  ): Promise<void> {
    await this.connectClient(this.dlqClient, 'dlq');
    await firstValueFrom(this.dlqClient.emit(RABBITMQ_ORDER_CREATED_DLQ_EVENT, payload));
  }

  private async connectClient(client: ClientProxy, label: 'main' | 'dlq'): Promise<void> {
    try {
      if (label === 'main' && this.clientConnected) {
        return;
      }

      if (label === 'dlq' && this.dlqClientConnected) {
        return;
      }

      await client.connect();

      if (label === 'main') {
        this.clientConnected = true;
      } else {
        this.dlqClientConnected = true;
      }

      this.logger.log(`RabbitMQ ${label} client connected`);
    } catch (error) {
      this.logger.error(
        `RabbitMQ ${label} client connection failed`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
