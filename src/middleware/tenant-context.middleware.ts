import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
    const hostname = host.split(':')[0].toLowerCase(); // strip port: "localhost:3000" → "localhost"
    const parts = hostname.split('.');

    // Fallback tenant when no subdomain identifies one (configurable per environment)
    const defaultSlug = process.env.DEFAULT_TENANT_SLUG || 'demo';

    let tenantSlug: string;

    if (process.env.TENANT_SLUG) {
      // Hard-override: force every request to one tenant
      // (useful for review apps, staging, or single-tenant installs)
      tenantSlug = process.env.TENANT_SLUG;
    } else if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.herokuapp.com') // heroku app domains & review apps (any suffix)
    ) {
      // Local development AND any Heroku-hosted domain
      tenantSlug = defaultSlug; // → 'demo'
    } else if (parts.length < 3) {
      // Apex domain (yourdomain.com) with no subdomain
      tenantSlug = defaultSlug;
    } else {
      // Real multi-tenant subdomain: acme.yourdomain.com → 'acme'
      tenantSlug = parts[0] === 'www' ? defaultSlug : parts[0];
    }

    (req as any).tenantSlug = tenantSlug;
    next();
  }
}