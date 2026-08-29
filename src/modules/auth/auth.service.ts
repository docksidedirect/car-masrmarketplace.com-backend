import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient, UserRole } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(private jwtService: JwtService) {}

  async register(tenantSlug: string, email: string, password: string, name: string, phone?: string) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) throw new UnauthorizedException('Tenant not found');

    const existing = await prisma.user.findFirst({
      where: { email, tenantId: tenant.id },
    });
    if (existing) throw new ConflictException('Email already registered');

    if (password.length < 6) throw new BadRequestException('Password must be at least 6 characters');

    const hash = hashPassword(password);
    const user = await prisma.user.create({
      data: { email, password: hash, name, phone, tenantId: tenant.id },
    });

    const token = this.jwtService.sign({ userId: user.id, tenantId: tenant.id, role: user.role });
    return { token, user: { id: user.id, email: user.email, name: user.name, role: user.role, phone: user.phone } };
  }

    async login(tenantSlug: string, email: string, password: string) {
    console.log('👉 BYPASS MODE ENGAGED. LOGGING IN FOR:', email);

    // 1. Look up the user purely by email globally across the database
    const user = await prisma.user.findFirst({
      where: { email },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials (User not found)');

    // 2. Validate the SHA-256 password hash string natively
    const valid = hashPassword(password) === user.password;
    if (!valid) throw new UnauthorizedException('Invalid credentials (Password mismatch)');

    // 3. Automatically use whatever tenantId this specific user record belongs to natively
    const token = this.jwtService.sign({ userId: user.id, tenantId: user.tenantId, role: user.role });
    return { token, user: { id: user.id, email: user.email, name: user.name, role: user.role, phone: user.phone } };
  }


  async me(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true, tenantId: true, phone: true, avatarUrl: true, createdAt: true },
    });
  }

  async updateProfile(userId: string, data: { name?: string; phone?: string; avatarUrl?: string }) {
    return prisma.user.update({
      where: { id: userId },
      data,
      select: { id: true, email: true, name: true, role: true, phone: true, avatarUrl: true },
    });
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');
    if (hashPassword(currentPassword) !== user.password) throw new UnauthorizedException('Current password is incorrect');
    if (newPassword.length < 6) throw new BadRequestException('Password must be at least 6 characters');
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashPassword(newPassword) },
    });
    return { message: 'Password updated successfully' };
  }
}
