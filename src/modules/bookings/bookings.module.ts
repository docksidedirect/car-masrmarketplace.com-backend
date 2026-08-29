import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module'; // Adjust relative path if needed
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  imports: [AuthModule], // 👈 This gives BookingsModule full access to JwtService!
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
