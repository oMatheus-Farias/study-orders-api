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

  async update(id: string, updateOrderDto: UpdateOrderDto) {
    const order = await this.orderRepository.findOne(id);
    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    await this.orderRepository.update(id, updateOrderDto);
    return { id: order.id };
  }

  async remove(id: string) {
    const order = await this.orderRepository.findOne(id);
    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    await this.orderRepository.remove(id);
  }
}
