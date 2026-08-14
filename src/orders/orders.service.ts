import { Injectable, NotFoundException } from '@nestjs/common';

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

  async findAll() {
    return await this.orderRepository.findAll();
  }

  async findOne(id: string) {
    const user = await this.orderRepository.findOne(id);

    if (!user) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    return user;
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
