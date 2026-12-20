ARG PHP_VERSION=8.5
FROM php:${PHP_VERSION}-fpm-alpine

RUN apk add --no-cache libzip libzip-dev \
    && docker-php-ext-install pdo_mysql zip \
    && apk del libzip-dev
RUN mkdir -p /var/www/html/storage && chown www-data:www-data /var/www/html/storage

WORKDIR /var/www/html/backend

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer

COPY docker/php/dev-entrypoint.sh /usr/local/bin/kcms-dev-entrypoint
ENTRYPOINT ["kcms-dev-entrypoint"]
CMD ["php-fpm"]
