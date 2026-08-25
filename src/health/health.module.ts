import { Module } from '@nestjs/common';

import { MongodbModule } from '../infra/database/mongodb/mongodb.module';
import { PrismaModule } from '../infra/database/prisma/prisma.module';
import { RedisModule } from '../infra/database/redis/redis.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [PrismaModule, RedisModule, MongodbModule],
  providers: [HealthService],
  controllers: [HealthController],
})
export class HealthModule {}
