import { Injectable } from '@nestjs/common';

import { OrdersRepository } from '../infra/database/prisma/repositories/OrdersRepository';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { UpdateOrderDto } from './dto/update-order.dto';
import { Order } from './entities/order.entity';

@Injectable()
export class OrdersService {
  constructor(private readonly orderRepository: OrdersRepository) {}

  async create(createOrderDto: CreateOrderDto): Promise<{ id: string }> {
    const order = new Order(createOrderDto);
    const { id } = await this.orderRepository.create(order);

    return { id };
  }

  findAll() {
    return `This action returns all orders`;
  }

  findOne(id: number) {
    return `This action returns a #${id} order`;
  }

  update(id: number, updateOrderDto: UpdateOrderDto) {
    return {
      id,
      ...updateOrderDto,
    };
  }

  remove(id: number) {
    return `This action removes a #${id} order`;
  }
}
