#!/bin/sh
# Loads the sample data into the running development stack: the rows of
# sample-data.sql, then the profile pictures in sample-photos/, which are
# files in the storage (ADR 019), not rows. Run it from the repository
# root after the setup. Running it again changes nothing.
set -eu

cd "$(dirname "$0")/../.."

# The database image ships either the mariadb or the mysql client.
client=$(docker compose exec -T database sh -c 'command -v mariadb || command -v mysql')
sql() {
    docker compose exec -T database sh -c "$client -ukcms -p\"\$MYSQL_PASSWORD\" kcms"
}

sql < docker/dev/sample-data.sql

# Named as ADR 019 names stored files: photos/<ab>/<cd>/<member ID>.
members=/var/www/html/storage/storage/core/members
ids=""
for file in docker/dev/sample-photos/*.png; do
    id=$(basename "$file" .png)
    shard=$members/photos/$(echo "$id" | cut -c1-2)/$(echo "$id" | cut -c3-4)
    docker compose exec -T php sh -c "mkdir -p $shard"
    docker compose cp "$file" "php:$shard/$id"
    ids="$ids${ids:+, }'$id'"
done
docker compose exec -T php sh -c "chown -R www-data:www-data $members"

# Marks the members as having a picture only now that the files exist,
# and leaves pictures someone uploaded in the app alone.
echo "UPDATE members_member SET photo_type = 'image/png' WHERE id IN ($ids) AND photo_type IS NULL;" | sql

echo "Sample data loaded."
