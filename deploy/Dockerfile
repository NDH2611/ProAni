FROM php:8.4-apache
RUN docker-php-ext-install pdo_mysql && a2enmod rewrite headers expires deflate \
 && php -r 'exit(extension_loaded("sodium") && extension_loaded("fileinfo") && in_array("argon2id",password_algos(),true) ? 0 : 1);'
WORKDIR /srv/xampp/htdocs/ProAni
COPY --chown=root:root index.html .htaccess ./
COPY --chown=root:root assets/ ./assets/
COPY --chown=root:root api/ ./api/
COPY deploy/apache.conf /etc/apache2/sites-available/000-default.conf
COPY deploy/php.ini /usr/local/etc/php/conf.d/proani.ini
RUN mkdir -p /srv/xampp/proani-private /srv/xampp/htdocs/ProAni/api/config \
 && chmod -R a-w /srv/xampp/htdocs/ProAni \
 && apache2ctl -t
