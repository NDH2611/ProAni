FROM php:8.4-apache
ENV PROANI_MEDIA_LOCK_FILE=/run/proani-locks/media.lock
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/* \
 && docker-php-ext-install pdo_mysql && a2enmod rewrite headers expires deflate \
 && php -r 'exit(extension_loaded("sodium") && extension_loaded("fileinfo") && in_array("argon2id",password_algos(),true) ? 0 : 1);'
WORKDIR /srv/xampp/htdocs/ProAni
COPY --chown=root:root index.html .htaccess ./
COPY --chown=root:root assets/ ./assets/
COPY --chown=root:root api/ ./api/
COPY deploy/apache.conf /etc/apache2/sites-available/000-default.conf
COPY database/005_tet.sql /usr/local/share/proani/005_tet.sql
COPY database/006_tet_countdown.sql /usr/local/share/proani/006_tet_countdown.sql
COPY database/007_tet_claim_window.sql /usr/local/share/proani/007_tet_claim_window.sql
COPY deploy/php.ini /usr/local/etc/php/conf.d/proani.ini
RUN mkdir -p /srv/xampp/proani-private /srv/xampp/htdocs/ProAni/api/config \
 && install -d -m 0750 -o root -g www-data /run/proani-locks \
 && install -m 0660 -o www-data -g www-data /dev/null "$PROANI_MEDIA_LOCK_FILE" \
 && chmod -R a-w /srv/xampp/htdocs/ProAni \
 && apache2ctl -t
