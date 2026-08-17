import { Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';

import {
  RABBITMQ_CLIENT,
  RABBITMQ_DLQ_CLIENT,
  RABBITMQ_EVENTS_DLQ_EXCHANGE,
  RABBITMQ_EVENTS_EXCHANGE,
  RABBITMQ_ORDER_CREATED_DLQ_QUEUE,
  RABBITMQ_ORDER_CREATED_QUEUE,
} from './rabbitmq.constants';
import { RabbitmqService } from './rabbitmq.service';

@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: RABBITMQ_CLIENT,
        useFactory: () => ({
          transport: Transport.RMQ,
          options: {
            urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
            exchange: RABBITMQ_EVENTS_EXCHANGE,
            exchangeType: 'direct',
            queue: process.env.RABBITMQ_QUEUE ?? RABBITMQ_ORDER_CREATED_QUEUE,
            routingKey: process.env.RABBITMQ_ROUTING_KEY ?? 'order.created',
            noAssert: true,
          },
        }),
      },
      {
        name: RABBITMQ_DLQ_CLIENT,
        useFactory: () => ({
          transport: Transport.RMQ,
          options: {
            urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
            exchange: RABBITMQ_EVENTS_DLQ_EXCHANGE,
            exchangeType: 'direct',
            queue: RABBITMQ_ORDER_CREATED_DLQ_QUEUE,
            routingKey: process.env.RABBITMQ_DLQ_ROUTING_KEY ?? 'order.created.dlq',
            noAssert: true,
          },
        }),
      },
    ]),
  ],
  providers: [RabbitmqService],
  exports: [RabbitmqService],
})
export class RabbitmqModule {}
