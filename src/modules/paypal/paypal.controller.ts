import { Controller, Post, Body } from '@nestjs/common';
import { PaypalService } from './paypal.service';

@Controller('paypal')
export class PaypalController {
  constructor(private readonly paypalService: PaypalService) {}

  @Post('create-order')
  async createOrder(@Body() body: { amount: string }) {
    return this.paypalService.createOrder(body.amount);
  }

  @Post('capture-order')
  async captureOrder(@Body() body: { orderId: string }) {
    return this.paypalService.captureOrder(body.orderId);
  }
}
