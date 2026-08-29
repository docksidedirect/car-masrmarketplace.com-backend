import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient, ListingType, CarStatus } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class CarsService {
  async findAll(tenantSlug: string, filters: any = {}) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return { cars: [], total: 0 };

    const where: any = { tenantId: tenant.id };

    if (filters.search) {
      where.OR = [
        { make: { contains: filters.search, mode: 'insensitive' } },
        { model: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    if (filters.listingType && filters.listingType !== 'all') {
      where.listingType = filters.listingType;
    }

    if (filters.status) where.status = filters.status;
    else where.status = { not: CarStatus.UNAVAILABLE };

    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.minPrice) where.OR = [
      { pricePerDay: { gte: Number(filters.minPrice) } },
      { salePrice: { gte: Number(filters.minPrice) } },
    ];
    if (filters.maxPrice) where.AND = where.AND || [];
    // Simplified price filtering

    if (filters.fuelType) where.fuelType = filters.fuelType;
    if (filters.transmission) where.transmission = filters.transmission;
    if (filters.year) where.year = Number(filters.year);
    if (filters.condition) where.condition = filters.condition;

    const [cars, total] = await Promise.all([
      prisma.car.findMany({
        where,
        include: { category: true, images: true, _count: { select: { reviews: true } } },
        orderBy: filters.sortBy === 'price_asc' ? { salePrice: 'asc' } :
                 filters.sortBy === 'price_desc' ? { salePrice: 'desc' } :
                 filters.sortBy === 'newest' ? { createdAt: 'desc' } :
                 filters.sortBy === 'year_desc' ? { year: 'desc' } :
                 { createdAt: 'desc' },
        skip: filters.skip ? Number(filters.skip) : 0,
        take: filters.take ? Number(filters.take) : 24,
      }),
      prisma.car.count({ where }),
    ]);

    return { cars, total };
  }

  async findOne(id: string, tenantSlug: string) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) throw new NotFoundException('Tenant not found');
    const car = await prisma.car.findFirst({
      where: { id, tenantId: tenant.id },
      include: { category: true, images: true, reviews: { include: { user: { select: { name: true, avatarUrl: true } } }, orderBy: { createdAt: 'desc' } } },
    });
    if (!car) throw new NotFoundException('Car not found');
    return car;
  }

  async create(tenantId: string, data: any) {
    const { images, ...carData } = data;
    const car = await prisma.car.create({
      data: { ...carData, tenantId },
      include: { category: true, images: true },
    });
    if (images && images.length > 0) {
      await prisma.carImage.createMany({
        data: images.map((url: string, i: number) => ({ url, carId: car.id, isPrimary: i === 0 })),
      });
    }
    return prisma.car.findUnique({ where: { id: car.id }, include: { category: true, images: true } });
  }

  async update(id: string, tenantId: string, data: any) {
    const { images, ...carData } = data;
    const car = await prisma.car.findFirst({ where: { id, tenantId } });
    if (!car) throw new NotFoundException('Car not found');

    const updated = await prisma.car.update({
      where: { id },
      data: carData,
      include: { category: true, images: true },
    });

    if (images) {
      await prisma.carImage.deleteMany({ where: { carId: id } });
      if (images.length > 0) {
        await prisma.carImage.createMany({
          data: images.map((url: string, i: number) => ({ url, carId: id, isPrimary: i === 0 })),
        });
      }
    }

    return prisma.car.findUnique({ where: { id }, include: { category: true, images: true } });
  }

  async delete(id: string, tenantId: string) {
    const car = await prisma.car.findFirst({ where: { id, tenantId } });
    if (!car) throw new NotFoundException('Car not found');
    await prisma.carImage.deleteMany({ where: { carId: id } });
    await prisma.car.delete({ where: { id } });
    return { message: 'Car deleted successfully' };
  }

  async getFilters(tenantSlug: string) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return {};

    const [makes, years, fuelTypes, transmissions, conditions, categories] = await Promise.all([
      prisma.car.findMany({ where: { tenantId: tenant.id }, distinct: ['make'], select: { make: true } }),
      prisma.car.findMany({ where: { tenantId: tenant.id }, distinct: ['year'], select: { year: true }, orderBy: { year: 'desc' } }),
      prisma.car.findMany({ where: { tenantId: tenant.id }, distinct: ['fuelType'], select: { fuelType: true } }),
      prisma.car.findMany({ where: { tenantId: tenant.id }, distinct: ['transmission'], select: { transmission: true } }),
      prisma.car.findMany({ where: { tenantId: tenant.id }, distinct: ['condition'], select: { condition: true } }),
      prisma.category.findMany({ where: { tenantId: tenant.id }, select: { id: true, name: true, slug: true } }),
    ]);

    return { makes: makes.map(m => m.make), years: years.map(y => y.year), fuelTypes: fuelTypes.map(f => f.fuelType), transmissions: transmissions.map(t => t.transmission), conditions: conditions.map(c => c.condition), categories };
  }
}
