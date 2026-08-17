import 'dotenv/config';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';

import {
  RABBITMQ_EVENTS_EXCHANGE,
  RABBITMQ_ORDER_CREATED_QUEUE,
  RABBITMQ_ORDER_CREATED_ROUTING_KEY,
} from '../infra/messaging/rabbitmq/rabbitmq.constants';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const logger = new Logger('WorkerBootstrap');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(WorkerModule, {
    transport: Transport.RMQ,
    options: {
      urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
      exchange: RABBITMQ_EVENTS_EXCHANGE,
      exchangeType: 'direct',
      queue: process.env.RABBITMQ_QUEUE ?? RABBITMQ_ORDER_CREATED_QUEUE,
      routingKey: process.env.RABBITMQ_ROUTING_KEY ?? RABBITMQ_ORDER_CREATED_ROUTING_KEY,
      noAssert: true,
      noAck: false,
      prefetchCount: 1,
    },
  });

  app.enableShutdownHooks();

  await app.listen();
  logger.log('Worker listening for RabbitMQ events');
}

void bootstrap();
