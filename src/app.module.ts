import { Module } from '@nestjs/common';

import { EventHistoryModule } from './event-history/event-history.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './infra/database/prisma/prisma.module';
import { RedisModule } from './infra/database/redis/redis.module';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [RedisModule, PrismaModule, OrdersModule, EventHistoryModule, HealthModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
