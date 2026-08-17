import { Global, Module } from '@nestjs/common';

import { PrismaService } from './prisma.service';
import { OrdersRepository } from './repositories/OrdersRepository';

@Global()
@Module({
  providers: [PrismaService, OrdersRepository],
  exports: [PrismaService, OrdersRepository],
})
export class PrismaModule {}
