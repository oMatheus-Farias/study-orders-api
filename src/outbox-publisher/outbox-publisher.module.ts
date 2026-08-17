import { Module } from '@nestjs/common';

import { PrismaModule } from '../infra/database/prisma/prisma.module';
import { RabbitmqModule } from '../infra/messaging/rabbitmq/rabbitmq.module';
import { OrderCreatedOutboxPublisherService } from './order-created-outbox-publisher.service';

@Module({
  imports: [PrismaModule, RabbitmqModule],
  providers: [OrderCreatedOutboxPublisherService],
})
export class OutboxPublisherModule {}
