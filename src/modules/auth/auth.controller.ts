import { Controller, Post, Get, Patch, Body, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '../../middleware/auth-guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() body: { email: string; password: string; name: string; phone?: string }, @Req() req: any) {
    return this.authService.register(req.tenantSlug, body.email, body.password, body.name, body.phone);
  }

  @Post('login')
  async login(@Body() body: { email: string; password: string }, @Req() req: any) {
    return this.authService.login(req.tenantSlug, body.email, body.password);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  async me(@Req() req: any) {
    return this.authService.me(req.user.userId);
  }

  @Patch('profile')
  @UseGuards(AuthGuard)
  async updateProfile(@Body() body: { name?: string; phone?: string; avatarUrl?: string }, @Req() req: any) {
    return this.authService.updateProfile(req.user.userId, body);
  }

  @Patch('password')
  @UseGuards(AuthGuard)
  async changePassword(@Body() body: { currentPassword: string; newPassword: string }, @Req() req: any) {
    return this.authService.changePassword(req.user.userId, body.currentPassword, body.newPassword);
  }
}
