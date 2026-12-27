#!/usr/bin/env bash
# Restores a dump made by backup.sh into the database at DATABASE_URL (which should be empty).
set -euo pipefail
: "${DATABASE_URL:?}" "${BACKUP_PASSPHRASE:?}"
file="${1:?usage: restore.sh <file.dump.enc>}"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in "$file" \
  | pg_restore --no-owner --clean --if-exists --single-transaction --dbname "$DATABASE_URL"
echo "restored: $file"
