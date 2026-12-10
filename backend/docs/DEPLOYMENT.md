# Deployment & Production Scalability

1. **Stateless API Tier:** Sessions & cache reside in Redis (`SESSION_DRIVER=redis`, `CACHE_STORE=redis`), allowing horizontal PHP-FPM + Nginx scaling behind an ALB.
2. **Queues & Horizon:** `myconnect_queue` runs `php artisan horizon` on Redis.
3. **WebSockets:** `myconnect_reverb` scales via Redis pub/sub (`REVERB_SCALING_ENABLED=true`).
4. **Storage:** Set `FILESYSTEM_DISK=s3` and `RECORDING_DISK=s3` with private bucket ACLs and KMS encryption in production.
5. **Demo Seeder Guard:** Set `ALLOW_DEMO_SEEDING=false` and `APP_ENV=production` so demo accounts and synthetic data are never seeded in production.
