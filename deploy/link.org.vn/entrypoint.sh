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
# The php image ships the web root as 1777 (sticky, world-writable). With the kernel's
# fs.protected_symlinks, www-data may not follow a root-owned link in such a directory,
# so PHP would see config.php as missing. Own the link as www-data and drop the sticky bit.
chown -h www-data:www-data /var/www/html/config.php

# The installer checks that the web root is writable before it writes config.php
# (through the link, into /data). Lock the root down once config.php exists.
if [ -f /data/config.php ]; then
	chown root:www-data /var/www/html
else
	chown www-data:www-data /var/www/html
fi
chmod 0755 /var/www/html

exec "$@"
