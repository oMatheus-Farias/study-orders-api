import { uuidv7 } from 'uuidv7';

import type { OrderStatus } from '../../../generated/prisma/enums';

export class Order {
  readonly id: string;
  readonly createdAt?: Date;
  updatedAt?: Date;
  customerName: string;
  productName: string;
  quantity: number;
  status: OrderStatus;

  constructor(attributes: Order.Attributes) {
    this.id = attributes.id ?? uuidv7();
    this.customerName = attributes.customerName;
    this.productName = attributes.productName;
    this.quantity = attributes.quantity;
    this.status = attributes.status;
    this.createdAt = attributes.createdAt ?? new Date();
    this.updatedAt = attributes.updatedAt ?? new Date();
  }
}

export namespace Order {
  export type Attributes = {
    id?: string;
    createdAt?: Date;
    updatedAt?: Date;
    customerName: string;
    productName: string;
    quantity: number;
    status: OrderStatus;
  };
}
