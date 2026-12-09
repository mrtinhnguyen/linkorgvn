# syntax=docker/dockerfile:1
#
# Production image for link.org.vn (Vietnamese build of PeakURL).
# Build from the repository root:
#   docker compose -f deploy/link.org.vn/docker-compose.yml build

FROM node:26-bookworm AS node

# ---- Build stage: compile the React dashboard, catalogs and the PHP release tree.
FROM php:8.4-cli-bookworm AS build

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
	&& ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

RUN echo 'Acquire::Retries "8"; Acquire::http::Timeout "30";' > /etc/apt/apt.conf.d/80-retries
RUN apt-get update \
	&& apt-get install -y --no-install-recommends git zip unzip rsync libicu-dev libzip-dev \
	&& docker-php-ext-install intl zip pdo_mysql \
	&& rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY server/composer.json server/composer.lock server/
RUN composer --working-dir=server install --no-interaction --no-progress --no-scripts --no-autoloader
COPY . .
# Sources copied from a Windows checkout may carry CRLF endings, which break sh.
RUN find scripts deploy -type f \( -name '*.sh' -o -name '*.php' \) -exec sed -i 's/\r$//' {} + \
	&& sh scripts/build-release.sh

# ---- Runtime stage: Apache + PHP serving the release tree.
FROM php:8.4-apache-bookworm

RUN echo 'Acquire::Retries "8"; Acquire::http::Timeout "30";' > /etc/apt/apt.conf.d/80-retries
RUN apt-get update \
	&& apt-get install -y --no-install-recommends libicu-dev libzip-dev \
	&& docker-php-ext-install pdo_mysql intl zip opcache \
	&& pecl install redis apcu \
	&& docker-php-ext-enable redis apcu \
	&& a2enmod rewrite headers remoteip \
	&& rm -rf /var/lib/apt/lists/* /tmp/pear

COPY deploy/link.org.vn/php.ini /usr/local/etc/php/conf.d/zz-linkorgvn.ini
COPY deploy/link.org.vn/apache-remoteip.conf /etc/apache2/conf-enabled/remoteip.conf
COPY --from=build --chown=www-data:www-data /src/release/peakurl/ /var/www/html/
COPY deploy/link.org.vn/entrypoint.sh /usr/local/bin/linkorgvn-entrypoint
RUN chmod +x /usr/local/bin/linkorgvn-entrypoint

ENV TZ=Asia/Ho_Chi_Minh
VOLUME ["/data", "/var/www/html/content/uploads"]
ENTRYPOINT ["linkorgvn-entrypoint"]
CMD ["apache2-foreground"]
