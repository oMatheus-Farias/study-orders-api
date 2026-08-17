import 'dotenv/config';

import { NestFactory } from '@nestjs/core';

import { OutboxPublisherModule } from './outbox-publisher/outbox-publisher.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(OutboxPublisherModule);
  app.enableShutdownHooks();
}

void bootstrap();
