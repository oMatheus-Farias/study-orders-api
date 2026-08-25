import { Module } from '@nestjs/common';

import { MongodbModule } from '../infra/database/mongodb/mongodb.module';
import { EventHistoryController } from './event-history.controller';
import { EventHistoryService } from './event-history.service';

@Module({
  imports: [MongodbModule],
  providers: [EventHistoryService],
  controllers: [EventHistoryController],
  exports: [EventHistoryService],
})
export class EventHistoryModule {}
