FROM serversideup/php:8.3-fpm-alpine

ARG UID=1000
ARG GID=1000

USER root

RUN docker-php-serversideup-set-id www-data "${UID}:${GID}" \
    && apk add --no-cache bash git

RUN apk add --no-cache nodejs npm

# Uncomment if you later add packages requiring GD/Intl/BCMath/EXIF:
# RUN install-php-extensions gd intl bcmath exif

COPY docker/php.ini /usr/local/etc/php/conf.d/99-sisarasa.ini

ENV COMPOSER_CACHE_DIR=/tmp/composer-cache

WORKDIR /var/www/html

USER www-data
