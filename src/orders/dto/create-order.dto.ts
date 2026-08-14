import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator';

import { OrderStatus } from '../../../generated/prisma/enums';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  customerName!: string;

  @IsString()
  @IsNotEmpty()
  productName!: string;

  @IsNotEmpty()
  @IsNumber()
  quantity!: number;

  @IsNotEmpty()
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}
