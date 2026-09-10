import * as dotenv from 'dotenv';
import * as path from 'path';

// Force load the environment file early before NestJS bootstraps
dotenv.config({ path: path.join(__dirname, '..', '.env') });

import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: true,
    credentials: true,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Serve uploaded car images (upload.service.ts saves files here)
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // Set fallback explicitly to 5000 so it can never conflict with TiDB on 4000 again
  const port = process.env.PORT || 5000;
  await app.listen(port);
  console.log(`✅ Backend running on port ${port}`);
}
bootstrap();