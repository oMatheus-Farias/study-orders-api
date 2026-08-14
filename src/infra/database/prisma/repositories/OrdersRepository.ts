import { Injectable } from '@nestjs/common';

import { Order } from '../../../../orders/entities/order.entity';
import { PrismaService } from '../prisma.service';

@Injectable()
export class OrdersRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async create(order: Order): Promise<{ id: string }> {
    return await this.prismaService.order.create({
      data: order,
      select: { id: true },
    });
  }

  async findAll(): Promise<Order[]> {
    return await this.prismaService.order.findMany();
  }

  async findOne(id: string): Promise<Order | null> {
    return await this.prismaService.order.findUnique({
      where: { id },
    });
  }

  async update(id: string, order: Partial<Order>): Promise<{ id: string }> {
    return await this.prismaService.order.update({
      where: { id },
      data: order,
      select: { id: true },
    });
  }

  async remove(id: string): Promise<void> {
    await this.prismaService.order.delete({
      where: { id },
    });
  }
}
