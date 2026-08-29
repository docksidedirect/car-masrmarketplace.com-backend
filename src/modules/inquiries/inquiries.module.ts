import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module'; // Adjust relative path if needed
import { InquiriesController } from './inquiries.controller';
import { InquiriesService } from './inquiries.service';

@Module({
  imports: [AuthModule], // 👈 Bypasses the next crash block
  controllers: [InquiriesController],
  providers: [InquiriesService],
  exports: [InquiriesService],
})
export class InquiriesModule {}
