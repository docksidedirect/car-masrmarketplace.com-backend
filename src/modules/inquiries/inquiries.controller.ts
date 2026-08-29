import { Controller, Post, Get, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { InquiriesService } from './inquiries.service';
import { AuthGuard } from '../../middleware/auth-guard';
import { Roles } from '../../middleware/roles.decorator';
import { RolesGuard } from '../../middleware/roles.guard';

@Controller('inquiries')
export class InquiriesController {
  constructor(private readonly inquiriesService: InquiriesService) {}

  @Post()
  async create(@Body() body: any, @Req() req: any) {
    return this.inquiriesService.create({
      ...body,
      tenantId: req.user?.tenantId || (await this.getTenantId(req.tenantSlug)),
      userId: req.user?.userId,
    });
  }

  private async getTenantId(slug: string) {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    return tenant?.id || '';
  }

  @Get('tenant')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async tenantInquiries(@Req() req: any, @Query('status') status?: string) {
    return this.inquiriesService.getTenantInquiries(req.user.tenantId, status);
  }

  @Get(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async getById(@Param('id') id: string, @Req() req: any) {
    return this.inquiriesService.getById(id, req.user.tenantId);
  }

  @Put(':id/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async updateStatus(@Param('id') id: string, @Body() body: { status: string }, @Req() req: any) {
    return this.inquiriesService.updateStatus(id, req.user.tenantId, body.status as any);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGER')
  async delete(@Param('id') id: string, @Req() req: any) {
    return this.inquiriesService.delete(id, req.user.tenantId);
  }
}
