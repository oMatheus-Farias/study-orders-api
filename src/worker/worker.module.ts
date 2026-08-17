import { Module } from '@nestjs/common';

import { PrismaModule } from '../infra/database/prisma/prisma.module';
import { RabbitmqModule } from '../infra/messaging/rabbitmq/rabbitmq.module';
import { OrderCreatedConsumer } from './workers/order-created.consumer';
import { OrderCreatedProcessorService } from './workers/order-created-processor.service';

@Module({
  imports: [PrismaModule, RabbitmqModule],
  controllers: [OrderCreatedConsumer],
  providers: [OrderCreatedProcessorService],
})
export class WorkerModule {}
