#!/bin/sh
set -e

echo "Running database migrations..."
# The Prisma CLI lives in its own self-contained directory (see the migrator
# stage in the Dockerfile). Invoked directly (not via node_modules/.bin/prisma):
# the symlink form makes Prisma's CLI resolve __dirname to .bin/ instead of
# prisma/build/, so it fails to find its sibling .wasm files.
node migrator/node_modules/prisma/build/index.js migrate deploy --config migrator/prisma.config.ts

echo "Starting LiveList..."
exec "$@"
