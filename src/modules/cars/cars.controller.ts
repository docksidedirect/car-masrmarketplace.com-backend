import { Controller, Get, Post, Put, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { CarsService } from './cars.service';
import { AuthGuard } from '../../middleware/auth-guard';
import { Roles } from '../../middleware/roles.decorator';
import { RolesGuard } from '../../middleware/roles.guard';

@Controller('cars')
export class CarsController {
  constructor(private readonly carsService: CarsService) {}

  @Get()
  async findAll(@Req() req: any, @Query() query: any) {
    return this.carsService.findAll(req.tenantSlug, query);
  }

  @Get('filters')
  async getFilters(@Req() req: any) {
    return this.carsService.getFilters(req.tenantSlug);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: any) {
    return this.carsService.findOne(id, req.tenantSlug);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async create(@Body() body: any, @Req() req: any) {
    return this.carsService.create(req.user.tenantId, body);
  }

  @Put(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.carsService.update(id, req.user.tenantId, body);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async delete(@Param('id') id: string, @Req() req: any) {
    return this.carsService.delete(id, req.user.tenantId);
  }
}
