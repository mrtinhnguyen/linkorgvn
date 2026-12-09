#!/bin/sh
# Keep config.php (written by the web installer) on the persistent /data volume,
# so it survives image rebuilds.
set -eu

mkdir -p /data /var/www/html/content/uploads /var/www/html/content/cache
chown www-data:www-data /data /var/www/html/content/uploads /var/www/html/content/cache

if [ ! -L /var/www/html/config.php ]; then
	rm -f /var/www/html/config.php
	ln -s /data/config.php /var/www/html/config.php
fi

# The installer writes config.php into the web root, so the root must be writable
# until config.php exists. Lock it down afterwards.
if [ -f /data/config.php ]; then
	chown root:www-data /var/www/html
	chmod 755 /var/www/html
else
	chown www-data:www-data /var/www/html
fi

exec "$@"
