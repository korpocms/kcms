#!/bin/sh
# Loads the sample data into the running development stack: the rows of
# sample-data.sql, then the profile pictures in sample-photos/ and the
# event photos in sample-event-photos/, which are files in the storage
# (ADR 019), not rows. Run it from the repository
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
# The folders above it too, or the application could not add those of
# other features.
docker compose exec -T php chown www-data:www-data /var/www/html/storage/storage /var/www/html/storage/storage/core

# Marks the members as having a picture only now that the files exist,
# and leaves pictures someone uploaded in the app alone.
echo "UPDATE members_member SET photo_type = 'image/png' WHERE id IN ($ids) AND photo_type IS NULL;" | sql

# Named as ADR 048 names photo files: photos/<ab>/<cd>/<id>, -large, and
# -thumb. The originals are small enough to serve as the large size too.
# One tar stream instead of a copy per file, sorted into shards in there.
photos=/var/www/html/storage/storage/core/photos
COPYFILE_DISABLE=1 tar --no-xattrs -C docker/dev/sample-event-photos -cf - . | docker compose exec -T php sh -c "
    set -eu
    tmp=\$(mktemp -d)
    tar -C \$tmp -xf -
    for thumb in \$tmp/*-thumb.jpg; do
        id=\$(basename \$thumb -thumb.jpg)
        shard=$photos/\$(echo \$id | cut -c1-2)/\$(echo \$id | cut -c3-4)
        mkdir -p \$shard
        cp \$tmp/\$id.jpg \$shard/\$id
        cp \$tmp/\$id.jpg \$shard/\$id-large
        cp \$thumb \$shard/\$id-thumb
    done
    rm -r \$tmp
    chown -R www-data:www-data $photos
"

echo "Sample data loaded."
