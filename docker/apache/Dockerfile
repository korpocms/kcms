FROM httpd:2.4-alpine

RUN sed -i \
    -e 's/^#LoadModule proxy_module /LoadModule proxy_module /' \
    -e 's/^#LoadModule proxy_http_module /LoadModule proxy_http_module /' \
    -e 's/^#LoadModule proxy_wstunnel_module /LoadModule proxy_wstunnel_module /' \
    -e 's/^#LoadModule proxy_fcgi_module /LoadModule proxy_fcgi_module /' \
    -e 's/^#LoadModule rewrite_module /LoadModule rewrite_module /' \
    /usr/local/apache2/conf/httpd.conf \
    && printf '\nInclude conf/extra/kcms-vhost.conf\n' >> /usr/local/apache2/conf/httpd.conf

COPY kcms-vhost.conf /usr/local/apache2/conf/extra/kcms-vhost.conf
