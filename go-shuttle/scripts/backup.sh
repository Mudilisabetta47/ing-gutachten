#!/usr/bin/env bash
# Encrypted database dump with rotation. Also back up the file storage and ENCRYPTION_KEY separately.
set -euo pipefail
: "${DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
dir="${BACKUP_DIR:-backups}"
keep="${BACKUP_KEEP_DAYS:-30}"
mkdir -p "$dir"
file="$dir/goshuttle-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
pg_dump --format=custom --no-owner "$DATABASE_URL" \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$file.partial"
mv "$file.partial" "$file"
find "$dir" -name 'goshuttle-*.dump.enc' -mtime +"$keep" -delete
echo "backup written: $file"
