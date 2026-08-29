import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const subdomain = (host as string).split('.')[0];
    const tenantSlug = subdomain === 'localhost' || subdomain === 'www' ? 'demo' : subdomain;
    (req as any).tenantSlug = tenantSlug;
    next();
  }
}
