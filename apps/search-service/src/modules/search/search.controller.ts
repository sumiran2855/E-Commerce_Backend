import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Search')
@Controller('api/v1/search')
export class SearchController {
  @Get()
  @ApiOperation({ summary: 'Search catalog products (MongoDB / OpenSearch abstraction)' })
  search(@Query('q') query = '') {
    return createSuccessResponse({ query, engine: 'mongodb-index', results: [] });
  }
}
