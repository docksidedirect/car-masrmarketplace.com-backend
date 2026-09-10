import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaClient, CarStatus } from '@prisma/client';

const prisma = new PrismaClient();

// Fields that must never be written from a client payload:
// relation objects, computed counts, and server-managed timestamps.
const STRIP_FIELDS = ['images', 'category', '_count', 'reviews', 'createdAt', 'updatedAt'];

// Decimal columns: empty string is not parseable — coerce to null.
const DECIMAL_FIELDS = ['pricePerDay', 'salePrice'];

@Injectable()
export class CarsService {
  /**
   * Returns a Prisma-safe data object from a raw client payload.
   */
  private sanitizeCarData(data: any): any {
    const clean: any = { ...data };
    for (const field of STRIP_FIELDS) delete clean[field];
    for (const field of DECIMAL_FIELDS) {
      if (clean[field] === '' || clean[field] === undefined) clean[field] = null;
    }
    // Empty category select means "no category" (schema allows null)
    if (clean.categoryId === '') clean.categoryId = null;
    // Coerce numeric strings defensively
    if (clean.year !== undefined) clean.year = Number(clean.year);
    if (clean.seats !== undefined) clean.seats = Number(clean.seats);
    if (clean.latitude === '') clean.latitude = null;
    if (clean.longitude === '') clean.longitude = null;
    return clean;
  }

  /**
   * Accepts images as string[] or {url, isPrimary}[] — normalizes to {url,isPrimary}[]
   */
  private normalizeImages(images: any[]): { url: string; isPrimary: boolean }[] {
    return (images || []).map((img: any, i: number) =>
      typeof img === 'string'
        ? { url: img, isPrimary: i === 0 }
        : { url: img.url, isPrimary: img.isPrimary ?? i === 0 },
    );
  }

  async findAll(tenantSlug: string, filters: any = {}) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return { cars: [], total: 0 };

    const where: any = { tenantId: tenant.id };
    const and: any[] = [];

    if (filters.search) {
      // NOTE: no mode:'insensitive' — MySQL doesn't support it and throws.
      // Default MySQL collations are already case-insensitive.
      where.OR = [
        { make: { contains: filters.search } },
        { model: { contains: filters.search } },
        { description: { contains: filters.search } },
      ];
    }

    if (filters.listingType && filters.listingType !== 'all') {
      where.listingType = filters.listingType;
    }

    if (filters.status) where.status = filters.status;
    else where.status = { not: CarStatus.UNAVAILABLE };

    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.fuelType) where.fuelType = filters.fuelType;
    if (filters.transmission) where.transmission = filters.transmission;
    if (filters.year) where.year = Number(filters.year);
    if (filters.condition) where.condition = filters.condition;

    // Min/max price: a car matches if EITHER price column fits — combined with AND
    // so they stack with search instead of overwriting each other.
    if (filters.minPrice) {
      and.push({
        OR: [
          { pricePerDay: { gte: Number(filters.minPrice) } },
          { salePrice: { gte: Number(filters.minPrice) } },
        ],
      });
    }
    if (filters.maxPrice) {
      and.push({
        OR: [
          { pricePerDay: { lte: Number(filters.maxPrice) } },
          { salePrice: { lte: Number(filters.maxPrice) } },
        ],
      });
    }
    if (and.length > 0) where.AND = and;

    // Support both `take` and `limit` param names from different frontend pages
    const take = Number(filters.take || filters.limit || 24);
    const skip = Number(filters.skip || ((Number(filters.page) - 1) * take) || 0);

    const [cars, total] = await Promise.all([
      prisma.car.findMany({
        where,
        include: { category: true, images: true, _count: { select: { reviews: true } } },
        orderBy:
          filters.sortBy === 'price_asc' ? { salePrice: 'asc' } :
          filters.sortBy === 'price_desc' ? { salePrice: 'desc' } :
          filters.sortBy === 'newest' ? { createdAt: 'desc' } :
          filters.sortBy === 'year_desc' ? { year: 'desc' } :
          { createdAt: 'desc' },
        skip,
        take,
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
      include: {
        category: true,
        images: true,
        reviews: {
          include: { user: { select: { name: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!car) throw new NotFoundException('Car not found');
    return car;
  }

  async create(tenantId: string, data: any) {
    const { images, ...rest } = data;
    const carData = this.sanitizeCarData(rest);

    const car = await prisma.car.create({
      data: { ...carData, tenantId },
      include: { category: true, images: true },
    });

    const normalized = this.normalizeImages(images);
    if (normalized.length > 0) {
      await prisma.carImage.createMany({
        data: normalized.map((img) => ({ ...img, carId: car.id })),
      });
    }
    return prisma.car.findUnique({ where: { id: car.id }, include: { category: true, images: true } });
  }

  async update(id: string, tenantId: string, data: any) {
    const { images, ...rest } = data;
    const carData = this.sanitizeCarData(rest);

    const car = await prisma.car.findFirst({ where: { id, tenantId } });
    if (!car) throw new NotFoundException('Car not found');

    await prisma.car.update({
      where: { id },
      data: carData,
      include: { category: true, images: true },
    });

    // Only touch CarImage rows if the payload explicitly includes an images array
    if (Array.isArray(images)) {
      await prisma.carImage.deleteMany({ where: { carId: id } });
      const normalized = this.normalizeImages(images);
      if (normalized.length > 0) {
        await prisma.carImage.createMany({
          data: normalized.map((img) => ({ ...img, carId: id })),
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

    return {
      makes: makes.map((m) => m.make),
      years: years.map((y) => y.year),
      fuelTypes: fuelTypes.map((f) => f.fuelType),
      transmissions: transmissions.map((t) => t.transmission),
      conditions: conditions.map((c) => c.condition),
      categories,
    };
  }
}