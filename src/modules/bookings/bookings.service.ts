import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaClient, BookingStatus, CarStatus } from '@prisma/client';
import { createClient } from 'redis';

const prisma = new PrismaClient();
const redis = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redis.connect().catch(() => {});

@Injectable()
export class BookingsService {
  async createBooking(data: {
    userId: string; carId: string; tenantId: string;
    startDate: string; endDate: string; totalPrice: number; paypalOrderId?: string; notes?: string;
  }) {
    const car = await prisma.car.findFirst({ where: { id: data.carId, tenantId: data.tenantId } });
    if (!car) throw new NotFoundException('Car not found');
    if (car.listingType === 'SALE') throw new BadRequestException('This car is only for sale, not rent');
    if (car.status === 'RENTED' || car.status === 'MAINTENANCE' || car.status === 'UNAVAILABLE') {
      throw new BadRequestException('This car is not available for rent');
    }

    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (start >= end) throw new BadRequestException('End date must be after start date');

    const lockKey = `booking:lock:${data.carId}:${data.startDate}`;
    const lock = await redis.set(lockKey, '1', { NX: true, EX: 30 });
    if (!lock) throw new ConflictException('Car is being booked by another user');

    try {
      const overlapping = await prisma.booking.findFirst({
        where: {
          carId: data.carId,
          status: { notIn: ['CANCELLED', 'REFUNDED'] },
          OR: [
            { startDate: { lte: end }, endDate: { gte: start } },
          ],
        },
      });
      if (overlapping) throw new ConflictException('Car is not available for selected dates');

      const booking = await prisma.booking.create({
        data: {
          userId: data.userId,
          carId: data.carId,
          tenantId: data.tenantId,
          startDate: start,
          endDate: end,
          totalPrice: data.totalPrice,
          paypalOrderId: data.paypalOrderId,
          notes: data.notes,
        },
        include: { car: true, user: { select: { name: true, email: true } } },
      });

      await prisma.car.update({ where: { id: data.carId }, data: { status: CarStatus.RESERVED } });
      return booking;
    } finally {
      await redis.del(lockKey);
    }
  }

  async getUserBookings(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: { car: { include: { images: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getTenantBookings(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status) where.status = status;
    return prisma.booking.findMany({
      where,
      include: { car: { include: { images: true } }, user: { select: { id: true, name: true, email: true, phone: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getBookingById(id: string, tenantId: string) {
    const booking = await prisma.booking.findFirst({
      where: { id, tenantId },
      include: { car: true, user: { select: { id: true, name: true, email: true, phone: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  async updateStatus(id: string, tenantId: string, status: BookingStatus) {
    const booking = await prisma.booking.findFirst({ where: { id, tenantId } });
    if (!booking) throw new NotFoundException('Booking not found');

    const updated = await prisma.booking.update({
      where: { id },
      data: { status },
      include: { car: true, user: { select: { id: true, name: true, email: true } } },
    });

    if (status === 'CANCELLED' || status === 'REFUNDED') {
      await prisma.car.update({ where: { id: booking.carId }, data: { status: CarStatus.AVAILABLE } });
    } else if (status === 'ACTIVE') {
      await prisma.car.update({ where: { id: booking.carId }, data: { status: CarStatus.RENTED } });
    } else if (status === 'COMPLETED') {
      await prisma.car.update({ where: { id: booking.carId }, data: { status: CarStatus.AVAILABLE } });
    }

    return updated;
  }

  async cancelBooking(id: string, userId: string) {
    const booking = await prisma.booking.findFirst({ where: { id, userId } });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status === 'ACTIVE' || booking.status === 'COMPLETED') {
      throw new BadRequestException('Cannot cancel an active or completed booking');
    }
    await prisma.booking.update({ where: { id }, data: { status: BookingStatus.CANCELLED } });
    await prisma.car.update({ where: { id: booking.carId }, data: { status: CarStatus.AVAILABLE } });
    return { message: 'Booking cancelled successfully' };
  }
}
