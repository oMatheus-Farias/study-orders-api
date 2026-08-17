jest.mock('../infra/database/prisma/prisma.service', () => ({
  PrismaService: class PrismaServiceMock {
    $transaction = jest.fn();
  },
}));

jest.mock('../infra/database/prisma/repositories/OrdersRepository', () => ({
  OrdersRepository: class OrdersRepositoryMock {
    create = jest.fn();
    findAll = jest.fn();
    findOne = jest.fn();
    update = jest.fn();
    remove = jest.fn();
  },
}));

jest.mock('../infra/database/redis/redis.service', () => ({
  RedisService: class RedisServiceMock {
    get = jest.fn();
    set = jest.fn();
    delete = jest.fn();
  },
}));

import { Test, TestingModule } from '@nestjs/testing';

import { PrismaService } from '../infra/database/prisma/prisma.service';
import { OrdersRepository } from '../infra/database/prisma/repositories/OrdersRepository';
import { RedisService } from '../infra/database/redis/redis.service';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let service: OrdersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: jest.fn(),
          },
        },
        {
          provide: OrdersRepository,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findOne: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
