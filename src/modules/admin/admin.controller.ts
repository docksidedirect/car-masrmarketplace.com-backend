import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AuthGuard } from '../../middleware/auth-guard';
import { Roles } from '../../middleware/roles.decorator';
import { RolesGuard } from '../../middleware/roles.guard';

@Controller('admin')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN', 'MANAGER')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  async dashboard(@Req() req: any) {
    return this.adminService.getDashboardStats(req.user.tenantId);
  }

  @Get('users')
  async getUsers(@Req() req: any, @Query('role') role?: string, @Query('search') search?: string) {
    return this.adminService.getUsers(req.user.tenantId, role, search);
  }

  @Post('users')
  async createUser(@Body() body: any, @Req() req: any) {
    return this.adminService.createUser(req.user.tenantId, body);
  }

  @Put('users/:id')
  async updateUser(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.adminService.updateUser(id, req.user.tenantId, body);
  }

  @Delete('users/:id')
  async deleteUser(@Param('id') id: string, @Req() req: any) {
    return this.adminService.deleteUser(id, req.user.tenantId);
  }

  @Get('categories')
  async getCategories(@Req() req: any) {
    return this.adminService.getCategories(req.user.tenantId);
  }

  @Post('categories')
  async createCategory(@Body() body: any, @Req() req: any) {
    return this.adminService.createCategory(req.user.tenantId, body);
  }

  @Put('categories/:id')
  async updateCategory(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.adminService.updateCategory(id, req.user.tenantId, body);
  }

  @Delete('categories/:id')
  async deleteCategory(@Param('id') id: string, @Req() req: any) {
    return this.adminService.deleteCategory(id, req.user.tenantId);
  }

  @Put('tenant')
  async updateTenant(@Body() body: any, @Req() req: any) {
    return this.adminService.updateTenant(req.user.tenantId, body);
  }
}
