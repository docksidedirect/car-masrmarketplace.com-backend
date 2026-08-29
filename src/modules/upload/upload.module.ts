import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module'; // Adjust path if necessary
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

@Module({
  imports: [
    AuthModule, // 👈 Links the shared authentication context for secure file uploads
  ],
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
