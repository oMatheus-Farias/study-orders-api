import { Module } from '@nestjs/common';

import { RabbitmqModule } from '../infra/messaging/rabbitmq/rabbitmq.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [RabbitmqModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
