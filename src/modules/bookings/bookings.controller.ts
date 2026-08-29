import { Controller, Post, Get, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { AuthGuard } from '../../middleware/auth-guard';
import { Roles } from '../../middleware/roles.decorator';
import { RolesGuard } from '../../middleware/roles.guard';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @UseGuards(AuthGuard)
  async create(@Body() body: any, @Req() req: any) {
    return this.bookingsService.createBooking({
      ...body,
      userId: req.user.userId,
      tenantId: req.user.tenantId,
    });
  }

  @Get('my')
  @UseGuards(AuthGuard)
  async myBookings(@Req() req: any) {
    return this.bookingsService.getUserBookings(req.user.userId);
  }

  @Get('tenant')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async tenantBookings(@Req() req: any, @Query('status') status?: string) {
    return this.bookingsService.getTenantBookings(req.user.tenantId, status);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  async getById(@Param('id') id: string, @Req() req: any) {
    return this.bookingsService.getBookingById(id, req.user.tenantId);
  }

  @Put(':id/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async updateStatus(@Param('id') id: string, @Body() body: { status: string }, @Req() req: any) {
    return this.bookingsService.updateStatus(id, req.user.tenantId, body.status as any);
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  async cancel(@Param('id') id: string, @Req() req: any) {
    return this.bookingsService.cancelBooking(id, req.user.userId);
  }
}
