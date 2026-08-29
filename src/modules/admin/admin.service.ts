import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaClient, UserRole, BookingStatus, TransactionStatus, InquiryStatus, CarStatus } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

@Injectable()
export class AdminService {
  async getDashboardStats(tenantId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [
      totalCars, totalUsers, totalBookings, totalTransactions,
      monthlyBookings, monthlyTransactions, monthlyRevenue,
      lastMonthBookings, lastMonthRevenue, pendingInquiries,
      carsByStatus, recentActivity
    ] = await Promise.all([
      prisma.car.count({ where: { tenantId } }),
      prisma.user.count({ where: { tenantId } }),
      prisma.booking.count({ where: { tenantId } }),
      prisma.transaction.count({ where: { tenantId } }),
      prisma.booking.count({ where: { tenantId, createdAt: { gte: startOfMonth } } }),
      prisma.transaction.count({ where: { tenantId, createdAt: { gte: startOfMonth } } }),
      prisma.booking.aggregate({ where: { tenantId, createdAt: { gte: startOfMonth }, status: { notIn: ['CANCELLED', 'REFUNDED'] } }, _sum: { totalPrice: true } }),
      prisma.booking.count({ where: { tenantId, createdAt: { gte: startOfLastMonth, lt: startOfMonth } } }),
      prisma.booking.aggregate({ where: { tenantId, createdAt: { gte: startOfLastMonth, lt: startOfMonth }, status: { notIn: ['CANCELLED', 'REFUNDED'] } }, _sum: { totalPrice: true } }),
      prisma.inquiry.count({ where: { tenantId, status: 'NEW' } }),
      prisma.car.groupBy({ by: ['status'], where: { tenantId }, _count: true }),
      prisma.booking.findMany({
        where: { tenantId },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { car: { select: { make: true, model: true, imageUrl: true } }, user: { select: { name: true } } },
      }),
    ]);

    const revenue = Number(monthlyRevenue._sum.totalPrice || 0);
    const lastRevenue = Number(lastMonthRevenue._sum.totalPrice || 0);
    const revenueGrowth = lastRevenue > 0 ? ((revenue - lastRevenue) / lastRevenue * 100).toFixed(1) : '0';
    const bookingGrowth = lastMonthBookings > 0 ? ((monthlyBookings - lastMonthBookings) / lastMonthBookings * 100).toFixed(1) : '0';

    return {
      totalCars, totalUsers, totalBookings, totalTransactions,
      monthlyBookings, monthlyTransactions, monthlyRevenue: revenue,
      revenueGrowth, bookingGrowth, pendingInquiries,
      carsByStatus: Object.fromEntries(carsByStatus.map(s => [s.status, s._count])),
      recentActivity,
    };
  }

  async getUsers(tenantId: string, role?: string, search?: string) {
    const where: any = { tenantId };
    if (role) where.role = role;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    return prisma.user.findMany({
      where,
      select: { id: true, email: true, name: true, role: true, phone: true, avatarUrl: true, createdAt: true, _count: { select: { bookings: true, transactions: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createUser(tenantId: string, data: { email: string; password: string; name: string; role?: UserRole; phone?: string }) {
    const existing = await prisma.user.findFirst({ where: { email: data.email, tenantId } });
    if (existing) throw new ConflictException('Email already exists');
    return prisma.user.create({
      data: { ...data, password: hashPassword(data.password), tenantId },
      select: { id: true, email: true, name: true, role: true, phone: true, createdAt: true },
    });
  }

  async updateUser(id: string, tenantId: string, data: { name?: string; role?: UserRole; phone?: string; avatarUrl?: string }) {
    const user = await prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) throw new NotFoundException('User not found');
    return prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, name: true, role: true, phone: true, avatarUrl: true },
    });
  }

  async deleteUser(id: string, tenantId: string) {
    const user = await prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) throw new NotFoundException('User not found');
    await prisma.user.delete({ where: { id } });
    return { message: 'User deleted' };
  }

  async updateTenant(tenantId: string, data: any) {
    return prisma.tenant.update({
      where: { id: tenantId },
      data,
    });
  }

  async getCategories(tenantId: string) {
    return prisma.category.findMany({ where: { tenantId }, orderBy: { name: 'asc' } });
  }

  async createCategory(tenantId: string, data: { name: string; slug: string; icon?: string }) {
    return prisma.category.create({ data: { ...data, tenantId } });
  }

  async updateCategory(id: string, tenantId: string, data: { name?: string; icon?: string }) {
    const cat = await prisma.category.findFirst({ where: { id, tenantId } });
    if (!cat) throw new NotFoundException('Category not found');
    return prisma.category.update({ where: { id }, data });
  }

  async deleteCategory(id: string, tenantId: string) {
    const cat = await prisma.category.findFirst({ where: { id, tenantId } });
    if (!cat) throw new NotFoundException('Category not found');
    await prisma.car.updateMany({ where: { categoryId: id }, data: { categoryId: null } });
    await prisma.category.delete({ where: { id } });
    return { message: 'Category deleted' };
  }
}
