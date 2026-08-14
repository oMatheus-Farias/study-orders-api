import { Module } from '@nestjs/common';

import { PrismaModule } from './infra/database/prisma/prisma.module';
import { RedisModule } from './infra/database/redis/redis.module';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [RedisModule, PrismaModule, OrdersModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
