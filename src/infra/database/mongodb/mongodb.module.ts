import { Global, Module } from '@nestjs/common';

import { MongodbService } from './mongodb.service';
import { EventHistoryRepository } from './repositories/event-history.repository';

@Global()
@Module({
  providers: [MongodbService, EventHistoryRepository],
  exports: [MongodbService, EventHistoryRepository],
})
export class MongodbModule {}
