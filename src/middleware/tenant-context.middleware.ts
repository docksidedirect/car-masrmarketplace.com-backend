import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
    const hostname = host.split(':')[0];        // strip port: "localhost:3000" → "localhost"
    const subdomain = hostname.split('.')[0];   // first label
    const tenantSlug =
      subdomain === 'localhost' || subdomain === '127.0.0.1' || subdomain === 'www'
        ? 'demo'
        : subdomain;
    (req as any).tenantSlug = tenantSlug;
    next();
  }
}