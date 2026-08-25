import { Test, TestingModule } from '@nestjs/testing';

import { MongodbService } from '../infra/database/mongodb/mongodb.service';
import { PrismaService } from '../infra/database/prisma/prisma.service';
import { RedisService } from '../infra/database/redis/redis.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;
  let prismaService: {
    $queryRaw: jest.Mock;
  };
  let redisService: {
    ping: jest.Mock;
  };
  let mongodbService: {
    ping: jest.Mock;
  };

  beforeEach(async () => {
    process.env.DATABASE_URL =
      'postgresql://root:password@localhost:5432/dev-study-orders?schema=public';

    prismaService = {
      $queryRaw: jest.fn(),
    };

    redisService = {
      ping: jest.fn(),
    };

    mongodbService = {
      ping: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: RedisService,
          useValue: redisService,
        },
        {
          provide: MongodbService,
          useValue: mongodbService,
        },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  afterEach(() => {
    delete process.env.DATABASE_URL;
  });

  it('returns a lightweight liveness response', () => {
    expect(service.healthcheck()).toMatchObject({
      status: 'ok',
    });
  });

  it('returns an ok status when all dependencies are healthy', async () => {
    prismaService.$queryRaw
      .mockResolvedValueOnce([{ server_version: '16.0' }])
      .mockResolvedValueOnce([{ max_connections: '100' }])
      .mockResolvedValueOnce([{ opened_connections: '2' }]);
    redisService.ping.mockResolvedValue('PONG');
    mongodbService.ping.mockResolvedValue(undefined);

    const result = await service.status();

    expect(result.status).toBe('ok');
    expect(result.dependencies.postgres.status).toBe('up');
    expect(result.dependencies.redis.status).toBe('up');
    expect(result.dependencies.mongodb.status).toBe('up');
  });

  it('returns degraded status when a dependency fails', async () => {
    prismaService.$queryRaw
      .mockRejectedValueOnce(new Error('postgres down'))
      .mockResolvedValueOnce([{ max_connections: '100' }])
      .mockResolvedValueOnce([{ opened_connections: '2' }]);
    redisService.ping.mockResolvedValue('PONG');
    mongodbService.ping.mockResolvedValue(undefined);

    const result = await service.status();

    expect(result.status).toBe('degraded');
    expect(result.dependencies.postgres.status).toBe('down');
  });
});
