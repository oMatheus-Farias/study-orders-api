import { Module } from '@nestjs/common';

import { PrismaModule } from './infra/database/prisma/prisma.module';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [PrismaModule, OrdersModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
