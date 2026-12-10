#!/usr/bin/env bash
set -e

cd /var/www/html

if [ -f composer.json ] && [ ! -f vendor/autoload.php ]; then
  echo "[MY CONNECT] Installing Composer dependencies into preserved vendor volume..."
  composer install --no-interaction --prefer-dist
fi

if [ -d storage ] && [ -d bootstrap/cache ]; then
  mkdir -p storage/app/private/recordings storage/app/private/exports storage/app/private/imports \
           storage/framework/cache storage/framework/sessions storage/framework/views storage/logs
  chown -R www-data:www-data storage bootstrap/cache
  chmod -R 775 storage bootstrap/cache
fi

exec "$@"
