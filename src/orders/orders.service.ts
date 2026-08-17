import { Injectable, NotFoundException } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';

import { PrismaService } from '../infra/database/prisma/prisma.service';
import { OrdersRepository } from '../infra/database/prisma/repositories/OrdersRepository';
import { RedisService } from '../infra/database/redis/redis.service';
import type { OrderCreatedEvent } from '../infra/messaging/rabbitmq/events/order-created.event';
import {
  RABBITMQ_ORDER_CREATED_EVENT,
  RABBITMQ_ORDER_CREATED_ROUTING_KEY,
} from '../infra/messaging/rabbitmq/rabbitmq.constants';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { UpdateOrderDto } from './dto/update-order.dto';
import { Order } from './entities/order.entity';
@Injectable()
export class OrdersService {
  private readonly ordersListCacheKey = 'orders:list';
  private readonly orderByIdCacheKey = 'orders:byId:';
  private readonly ordersListCacheTtlSeconds = this.getOrdersListCacheTtlSeconds();
  private readonly orderByIdCacheTtlSeconds = this.getOrderByIdCacheTtlSeconds();

  constructor(
    private readonly prismaService: PrismaService,
    private readonly orderRepository: OrdersRepository,
    private readonly redisService: RedisService,
  ) {}

  async create(createOrderDto: CreateOrderDto): Promise<{ id: string }> {
    const order = new Order(createOrderDto);
    const event: OrderCreatedEvent = {
      eventId: uuidv7(),
      orderId: order.id,
      occurredAt: new Date().toISOString(),
    };

    await this.prismaService.$transaction(async (tx) => {
      await tx.order.create({
        data: order,
      });

      await tx.outboxEvent.create({
        data: {
          id: event.eventId,
          aggregateType: 'Order',
          aggregateId: order.id,
          eventType: RABBITMQ_ORDER_CREATED_EVENT,
          routingKey: RABBITMQ_ORDER_CREATED_ROUTING_KEY,
          payload: event,
        },
      });
    });

    await this.invalidateOrdersListCache();

    return { id: order.id };
  }

  async findAll(): Promise<OrdersService.OrdersListResponse<Order[]>> {
    const cachedOrders = await this.redisService.get<Order[]>(this.ordersListCacheKey);

    if (cachedOrders !== null) {
      return {
        source: 'cache',
        data: cachedOrders,
      };
    }

    const orders = await this.orderRepository.findAll();

    await this.redisService.set(this.ordersListCacheKey, orders, this.ordersListCacheTtlSeconds);

    return {
      source: 'database',
      data: orders,
    };
  }

  async findOne(id: string): Promise<OrdersService.OrdersListResponse<Order>> {
    const cacheKey = this.orderByIdCacheKey + id;
    const cachedOrder = await this.redisService.get<Order>(cacheKey);

    if (cachedOrder !== null) {
      return {
        source: 'cache',
        data: cachedOrder,
      };
    }

    const order = await this.orderRepository.findOne(id);

    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    await this.redisService.set(cacheKey, order, this.orderByIdCacheTtlSeconds);

    return {
      source: 'database',
      data: order,
    };
  }

  async update(id: string, updateOrderDto: UpdateOrderDto): Promise<{ id: string }> {
    const order = await this.orderRepository.findOne(id);
    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    await this.orderRepository.update(id, updateOrderDto);
    await this.invalidateOrdersListCache();
    await this.invalidateOrderByIdCache(id);

    return { id: order.id };
  }

  async remove(id: string): Promise<void> {
    const order = await this.orderRepository.findOne(id);
    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    await this.orderRepository.remove(id);
    await this.invalidateOrdersListCache();
    await this.invalidateOrderByIdCache(id);
  }

  private async invalidateOrdersListCache(): Promise<void> {
    await this.redisService.delete(this.ordersListCacheKey);
  }

  private async invalidateOrderByIdCache(id: string): Promise<void> {
    await this.redisService.delete(this.orderByIdCacheKey + id);
  }

  private getOrdersListCacheTtlSeconds(): number {
    const ttl = Number(process.env.REDIS_ORDERS_LIST_TTL_SECONDS ?? 60);

    return Number.isFinite(ttl) && ttl > 0 ? ttl : 60;
  }

  private getOrderByIdCacheTtlSeconds(): number {
    const ttl = Number(process.env.REDIS_ORDER_BY_ID_TTL_SECONDS ?? 60);

    return Number.isFinite(ttl) && ttl > 0 ? ttl : 60;
  }
}

export namespace OrdersService {
  export type OrdersSource = 'cache' | 'database';

  export type OrdersListResponse<T> = {
    source: OrdersSource;
    data: T;
  };
}
