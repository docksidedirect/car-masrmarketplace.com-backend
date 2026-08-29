import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient, InquiryStatus } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class InquiriesService {
  async create(data: { name: string; email: string; phone?: string; message: string; carId?: string; tenantId: string; userId?: string }) {
    return prisma.inquiry.create({
      data,
      include: { car: { select: { make: true, model: true, year: true } } },
    });
  }

  async getTenantInquiries(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status) where.status = status;
    return prisma.inquiry.findMany({
      where,
      include: { car: { select: { make: true, model: true, year: true, imageUrl: true } }, user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(id: string, tenantId: string) {
    const inquiry = await prisma.inquiry.findFirst({
      where: { id, tenantId },
      include: { car: { select: { make: true, model: true, year: true, imageUrl: true } }, user: { select: { name: true, email: true } } },
    });
    if (!inquiry) throw new NotFoundException('Inquiry not found');
    return inquiry;
  }

  async updateStatus(id: string, tenantId: string, status: InquiryStatus) {
    const inquiry = await prisma.inquiry.findFirst({ where: { id, tenantId } });
    if (!inquiry) throw new NotFoundException('Inquiry not found');
    return prisma.inquiry.update({
      where: { id },
      data: { status },
      include: { car: { select: { make: true, model: true } } },
    });
  }

  async delete(id: string, tenantId: string) {
    const inquiry = await prisma.inquiry.findFirst({ where: { id, tenantId } });
    if (!inquiry) throw new NotFoundException('Inquiry not found');
    await prisma.inquiry.delete({ where: { id } });
    return { message: 'Inquiry deleted' };
  }
}
