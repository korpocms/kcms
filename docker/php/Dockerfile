ARG PHP_VERSION=8.5
FROM php:${PHP_VERSION}-fpm-alpine

RUN apk add --no-cache libzip libzip-dev libjpeg-turbo libjpeg-turbo-dev libpng libpng-dev libwebp libwebp-dev \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install pdo_mysql zip gd \
    && apk del libzip-dev libjpeg-turbo-dev libpng-dev libwebp-dev
RUN mkdir -p /var/www/html/storage && chown www-data:www-data /var/www/html/storage

WORKDIR /var/www/html/backend

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer

COPY docker/php/dev-entrypoint.sh /usr/local/bin/kcms-dev-entrypoint
ENTRYPOINT ["kcms-dev-entrypoint"]
CMD ["php-fpm"]
