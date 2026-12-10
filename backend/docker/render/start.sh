#!/usr/bin/env bash
set -euo pipefail

cd /var/www/html

export PORT="${PORT:-10000}"
export SERVICE_ROLE="${SERVICE_ROLE:-web}"

mkdir -p storage/app/private/recordings storage/app/private/exports storage/app/private/imports \
         storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
         bootstrap/cache /run/nginx
chown -R www-data:www-data storage bootstrap/cache
chmod -R 775 storage bootstrap/cache

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "[MY CONNECT] Running database migrations..."
  php artisan migrate --force
fi

echo "[MY CONNECT] Caching Laravel configuration, routes, and views..."
php artisan config:cache
php artisan route:cache
php artisan view:cache

case "$SERVICE_ROLE" in
  web)
    echo "[MY CONNECT] Starting PHP-FPM + Nginx on 0.0.0.0:${PORT}..."
    envsubst '${PORT}' < /etc/nginx/templates/default.conf.template > /etc/nginx/http.d/default.conf
    php-fpm -D
    exec nginx -g 'daemon off;'
    ;;
  reverb)
    echo "[MY CONNECT] Starting Laravel Reverb WebSocket server on 0.0.0.0:${PORT}..."
    exec php artisan reverb:start --host=0.0.0.0 --port="${PORT}"
    ;;
  queue)
    echo "[MY CONNECT] Starting Laravel Redis queue worker..."
    exec php artisan queue:work redis --sleep=3 --tries=3 --max-time=3600 --verbose
    ;;
  scheduler)
    echo "[MY CONNECT] Starting Laravel Scheduler..."
    exec php artisan schedule:work
    ;;
  *)
    exec "$@"
    ;;
esac
