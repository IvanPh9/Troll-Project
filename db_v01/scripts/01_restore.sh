#!/bin/sh
set -e

DUMP_FILE="/docker-init-dump/22.12.sql"

if [ -f "$DUMP_FILE" ]; then
  echo "[db-init] Restoring initial schema and seed from $DUMP_FILE into '$POSTGRES_DB'..."
  pg_restore \
    -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" \
    --no-owner \
    --no-acl \
    --exit-on-error \
    "$DUMP_FILE"
  echo "[db-init] Initial database restore completed."
else
  echo "[db-init] No dump file found at $DUMP_FILE, skipping initial restore."
fi
