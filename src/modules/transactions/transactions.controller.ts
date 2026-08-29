import { Controller, Post, Get, Put, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { AuthGuard } from '../../middleware/auth-guard';
import { Roles } from '../../middleware/roles.decorator';
import { RolesGuard } from '../../middleware/roles.guard';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  @UseGuards(AuthGuard)
  async create(@Body() body: any, @Req() req: any) {
    return this.transactionsService.create({
      ...body,
      userId: req.user.userId,
      tenantId: req.user.tenantId,
    });
  }

  @Get('my')
  @UseGuards(AuthGuard)
  async myTransactions(@Req() req: any) {
    return this.transactionsService.getUserTransactions(req.user.userId);
  }

  @Get('tenant')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async tenantTransactions(@Req() req: any, @Query('status') status?: string) {
    return this.transactionsService.getTenantTransactions(req.user.tenantId, status);
  }

  @Put(':id/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async updateStatus(@Param('id') id: string, @Body() body: { status: string }, @Req() req: any) {
    return this.transactionsService.updateStatus(id, req.user.tenantId, body.status as any);
  }
}
