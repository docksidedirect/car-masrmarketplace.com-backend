import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TenantContextMiddleware } from './middleware/tenant-context.middleware';
import { TenantModule } from './modules/tenant/tenant.module';
import { AuthModule } from './modules/auth/auth.module';
import { CarsModule } from './modules/cars/cars.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { InquiriesModule } from './modules/inquiries/inquiries.module';
import { AdminModule } from './modules/admin/admin.module';
import { PaypalModule } from './modules/paypal/paypal.module';
import { UploadModule } from './modules/upload/upload.module';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'carmaster-pro-secret-key-2026',
      signOptions: { expiresIn: '7d' },
    }),
    TenantModule,
    AuthModule,
    CarsModule,
    BookingsModule,
    TransactionsModule,
    InquiriesModule,
    AdminModule,
    PaypalModule,
    UploadModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantContextMiddleware).forRoutes('*');
  }
}
