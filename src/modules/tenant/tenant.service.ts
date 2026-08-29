import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class TenantService {
  async findBySlug(slug: string) {
    return prisma.tenant.findUnique({
      where: { slug },
      select: { id: true, slug: true, name: true, logoUrl: true, primaryColor: true, contactEmail: true, contactPhone: true, address: true, description: true },
    });
  }

  async create(data: { slug: string; name: string; primaryColor?: string; contactEmail?: string; contactPhone?: string; address?: string; description?: string }) {
    return prisma.tenant.create({ data });
  }
}
