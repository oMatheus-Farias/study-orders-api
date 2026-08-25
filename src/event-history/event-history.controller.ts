import { Controller, Get, Query } from '@nestjs/common';

import { ListEventHistoryQueryDto } from './dto/list-event-history-query.dto';
import { EventHistoryService } from './event-history.service';

@Controller('event-history')
export class EventHistoryController {
  constructor(private readonly eventHistoryService: EventHistoryService) {}

  @Get()
  async findMany(@Query() query: ListEventHistoryQueryDto) {
    return await this.eventHistoryService.findMany(query);
  }
}
