FROM httpd:2.4-alpine

RUN sed -i \
    -e 's/^#LoadModule proxy_module /LoadModule proxy_module /' \
    -e 's/^#LoadModule proxy_http_module /LoadModule proxy_http_module /' \
    -e 's/^#LoadModule proxy_wstunnel_module /LoadModule proxy_wstunnel_module /' \
    -e 's/^#LoadModule proxy_fcgi_module /LoadModule proxy_fcgi_module /' \
    -e 's/^#LoadModule rewrite_module /LoadModule rewrite_module /' \
    /usr/local/apache2/conf/httpd.conf \
    && printf '\nInclude conf/extra/kcms-vhost.conf\n' >> /usr/local/apache2/conf/httpd.conf

# A self-signed certificate for the HTTPS port of manual development:
# macOS Contacts connects to a CardDAV server over HTTPS only. Within the
# limits macOS sets for server certificates.
RUN apk add --no-cache openssl \
    && openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj '/CN=localhost' \
        -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -addext 'extendedKeyUsage=serverAuth' \
        -keyout /usr/local/apache2/conf/localhost.key -out /usr/local/apache2/conf/localhost.crt

ARG VHOST_CONFIG=kcms-vhost.conf
COPY ${VHOST_CONFIG} /usr/local/apache2/conf/extra/kcms-vhost.conf
