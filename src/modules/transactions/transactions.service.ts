import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaClient, TransactionStatus, CarStatus, ListingType } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class TransactionsService {
  async create(data: {
    userId: string; carId: string; tenantId: string;
    type: 'SALE' | 'PURCHASE'; amount: number; paypalOrderId?: string; notes?: string;
  }) {
    const car = await prisma.car.findFirst({ where: { id: data.carId, tenantId: data.tenantId } });
    if (!car) throw new NotFoundException('Car not found');
    if (car.listingType === 'RENT') throw new BadRequestException('This car is only for rent, not sale');
    if (car.status === 'SOLD' || car.status === 'UNAVAILABLE') throw new BadRequestException('This car is no longer available');

    const existing = await prisma.transaction.findFirst({
      where: { carId: data.carId, status: { in: ['PENDING', 'COMPLETED'] } },
    });
    if (existing) throw new ConflictException('This car already has an active transaction');

    const transaction = await prisma.transaction.create({
      data: {
        userId: data.userId,
        carId: data.carId,
        tenantId: data.tenantId,
        type: data.type,
        amount: data.amount,
        paypalOrderId: data.paypalOrderId,
        notes: data.notes,
      },
      include: { car: true, user: { select: { name: true, email: true } } },
    });

    await prisma.car.update({ where: { id: data.carId }, data: { status: CarStatus.RESERVED } });
    return transaction;
  }

  async getUserTransactions(userId: string) {
    return prisma.transaction.findMany({
      where: { userId },
      include: { car: { include: { images: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getTenantTransactions(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status) where.status = status;
    return prisma.transaction.findMany({
      where,
      include: { car: { include: { images: true } }, user: { select: { id: true, name: true, email: true, phone: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(id: string, tenantId: string, status: TransactionStatus) {
    const tx = await prisma.transaction.findFirst({ where: { id, tenantId } });
    if (!tx) throw new NotFoundException('Transaction not found');

    const updated = await prisma.transaction.update({
      where: { id },
      data: { status },
      include: { car: true, user: { select: { id: true, name: true, email: true } } },
    });

    if (status === 'COMPLETED') {
      await prisma.car.update({ where: { id: tx.carId }, data: { status: CarStatus.SOLD } });
    } else if (status === 'CANCELLED' || status === 'REFUNDED') {
      await prisma.car.update({ where: { id: tx.carId }, data: { status: CarStatus.AVAILABLE } });
    }

    return updated;
  }
}
