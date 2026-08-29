import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module'; // Adjust path if necessary
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    AuthModule, // 👈 Links the shared authentication context for admin guards
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
