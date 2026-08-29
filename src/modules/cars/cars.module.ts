import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module'; // Adjust relative path if needed
import { CarsController } from './cars.controller';
import { CarsService } from './cars.service';

@Module({
  imports: [AuthModule], // 👈 Connects the shared authentication system cleanly
  controllers: [CarsController],
  providers: [CarsService],
  exports: [CarsService],
})
export class CarsModule {}
